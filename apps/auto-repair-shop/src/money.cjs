'use strict';
// Sums. Line amounts, coverage decisions and payments are task data; this
// module only adds them up and computes the three fees the shop policy
// defines: the diagnostic fee, the restocking fee and storage. All amounts
// are integer cents. Nothing here writes except issueInvoice and postStorage.
const time = require('./time.cjs');
const rec = require('./records.cjs');
const words = require('./words.cjs');

const REPAIR_KINDS = ['labor', 'part', 'sublet'];
const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);

// ---- one line --------------------------------------------------------------------
// Approvals are applied in the order they were recorded and stop at the line
// amount. Pending or denied coverage counts as zero. A line with no coverage
// record is the customer's to pay.
function lineMoney(data, orderId, line) {
  let left = line.amount_cents, pending = false;
  const coverage = rec.coverageOf(data, orderId, line.id).map(record => {
    const applied = record.state === 'approved' ? Math.min(left, record.approved_cents) : 0;
    left -= applied;
    if (record.state === 'pending') pending = true;
    return {record, applied};
  });
  return {coverage, covered: line.amount_cents - left, share: left, exposed: pending ? left : 0};
}

// ---- fees ----------------------------------------------------------------------------
// The percentage of the line amount, to the nearest cent; exactly half a cent is rounded up. Integer arithmetic only.
const restockingFee = (data, line) => Math.floor((line.amount_cents * data.policy.restocking_percent + 50) / 100);
// A revoke costs the restocking fee when the line is a special-order part the
// shop reported ordered while it was authorized.
const restockingDue = line => line.kind === 'part' && line.special_order === true && Boolean(line.part && line.part.ordered);
const repairTotal = lines => sum(lines.filter(line => REPAIR_KINDS.includes(line.kind)), line => line.amount_cents);
const waived = (data, total) => total >= data.policy.diagnostic_waiver_threshold_cents;

// The lines the customer is charged for. With an invoice: the lines it lists.
// Before it: the lines that are authorized, in progress or completed.
function chargedLines(data, order, invoice) {
  const all = rec.linesOf(data, order.id);
  if (invoice) {
    return invoice.lines.map(row => {
      const found = all.find(x => x.line.id === row.line_id);
      // The invoice is final: its own amount and description are what is charged.
      return {line: {...(found ? found.line : {}), id: row.line_id, kind: row.kind, description: row.description, amount_cents: row.amount_cents}, estimate_id: row.estimate_id};
    });
  }
  return all.filter(x => !x.line.replaced && rec.authorized(x.line)).map(x => ({line: x.line, estimate_id: x.estimate.id}));
}

const restockingText = (data, order, fee) => 'Restocking fee for the special-order part ' + words.line(rec.findLine(data, order.id, fee.line_id).line);
// Fee rows. With an invoice they are the invoice's. Before it they are a
// projection: the diagnostic fee as if the authorized lines were completed,
// and the restocking fees already incurred.
function fees(data, order, invoice) {
  if (invoice) return invoice.fees.map(fee => ({...fee, projected: false}));
  const out = [];
  if (rec.diagnostic(data, order)) {
    const authorizedLines = rec.liveLines(data, order.id).map(x => x.line).filter(rec.authorized);
    out.push({kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: data.policy.diagnostic_fee_cents,
      waived: waived(data, repairTotal(authorizedLines)), projected: true, line_id: null});
  }
  for (const fee of order.fees) {
    out.push({kind: 'restocking', description: restockingText(data, order, fee), amount_cents: fee.amount_cents, waived: false, projected: true, line_id: fee.line_id});
  }
  return out;
}

// ---- storage ---------------------------------------------------------------------------
// The ready day and the free days after it cost nothing. Each calendar day
// started after that is charged, through the release day. With two free days
// and an order ready on a Monday, Thursday is the first charged day.
function storage(data, order, now) {
  const policy = data.policy, zone = rec.zone(data);
  const posted_cents = sum(rec.entriesOf(data, order.id).filter(e => e.kind === 'storage'), e => e.amount_cents);
  const base = {ready_day: null, free_days: policy.storage_free_days, daily_rate_cents: policy.storage_daily_rate_cents,
    free_through: null, first_charged_day: null, through_day: null, charged_days: 0, posted_days: order.storage_posted_days,
    accrued_days: 0, accrued_cents: 0, posted_cents};
  if (!order.ready_at) return base;
  const readyDay = time.localDate(order.ready_at, zone);
  const throughDay = time.localDate(order.released_at || now, zone);
  const charged = Math.max(0, time.daysBetween(readyDay, throughDay) - policy.storage_free_days);
  const accrued = Math.max(0, charged - order.storage_posted_days);
  return {...base, ready_day: readyDay, free_through: time.addDays(readyDay, policy.storage_free_days),
    first_charged_day: time.addDays(readyDay, policy.storage_free_days + 1), through_day: throughDay,
    charged_days: charged, accrued_days: accrued, accrued_cents: accrued * policy.storage_daily_rate_cents};
}

// ---- the ledger of one order -------------------------------------------------------------
function summary(data, order, now) {
  const invoice = rec.invoiceOf(data, order.id);
  const charges = [], payers = new Map();
  const payerRow = (kind, name, reference) => {
    if (!payers.has(reference)) payers.set(reference, {kind, name, reference, approved_cents: 0, received_cents: 0, outstanding_cents: 0, overpaid_cents: 0});
    const row = payers.get(reference);
    if (row.name === null && name) { row.name = name; row.kind = kind; }
    return row;
  };
  let lines_cents = 0, shop_warranty_cents = 0, payer_approved_cents = 0, exposure_cents = 0;
  for (const {line, estimate_id} of chargedLines(data, order, invoice)) {
    const money = lineMoney(data, order.id, line);
    lines_cents += line.amount_cents;
    exposure_cents += money.exposed;
    for (const {record, applied} of money.coverage) {
      if (record.payer.kind === 'shop_warranty') shop_warranty_cents += applied;
      else { payerRow(record.payer.kind, record.payer.name, record.payer.reference).approved_cents += applied; payer_approved_cents += applied; }
    }
    charges.push({kind: 'line', line_id: line.id, estimate_id, description: line.description, amount_cents: line.amount_cents,
      covered_cents: money.covered, customer_share_cents: money.share, exposed_cents: money.exposed, waived: false});
  }
  const feeRows = fees(data, order, invoice);
  let fees_cents = 0;
  for (const fee of feeRows) {
    const amount = fee.waived ? 0 : fee.amount_cents;
    fees_cents += amount;
    charges.push({kind: 'fee', line_id: fee.line_id, estimate_id: null, description: fee.description, amount_cents: fee.amount_cents,
      covered_cents: 0, customer_share_cents: amount, exposed_cents: 0, waived: fee.waived});
  }
  const entries = rec.entriesOf(data, order.id);
  let customer_paid_cents = 0, payer_received_cents = 0;
  for (const entry of entries) {
    if (entry.type === 'charge') {
      if (entry.kind === 'storage') {
        charges.push({kind: 'storage', line_id: null, estimate_id: null, description: 'Storage, ' + entry.days + (entry.days === 1 ? ' day' : ' days'),
          amount_cents: entry.amount_cents, covered_cents: 0, customer_share_cents: entry.amount_cents, exposed_cents: 0, waived: false});
      }
      continue;
    }
    const signed = entry.type === 'payment' ? entry.amount_cents : -entry.amount_cents;
    if (entry.source === 'customer') customer_paid_cents += signed;
    else { payerRow(null, null, entry.payer_reference).received_cents += signed; payer_received_cents += signed; }
  }
  // Each payer is settled on its own: what it approves against what it has
  // paid. A payer that has paid more than it now approves (its approval was
  // lowered or withdrawn after it paid, or it paid with no approval on record)
  // has overpaid; that money is the payer's and goes back to it as a reversal.
  let payer_outstanding_cents = 0, payer_overpaid_cents = 0;
  for (const row of payers.values()) {
    row.outstanding_cents = Math.max(0, row.approved_cents - row.received_cents);
    row.overpaid_cents = Math.max(0, row.received_cents - row.approved_cents);
    payer_outstanding_cents += row.outstanding_cents;
    payer_overpaid_cents += row.overpaid_cents;
  }
  const kept = storage(data, order, now);
  const charges_cents = lines_cents + fees_cents + kept.posted_cents;
  const customer_share_cents = Math.max(0, charges_cents + kept.accrued_cents - shop_warranty_cents - payer_approved_cents);
  // The customer is settled on its own too: the share against the customer's
  // own payments. Nothing a payer has paid lowers what the customer owes. What
  // the customer paid beyond the share fronts the payers' outstanding amounts;
  // once the payers have paid those themselves, it is the customer's credit.
  const own = customer_share_cents - customer_paid_cents;
  const customer_due_cents = Math.max(0, own), fronted_cents = Math.max(0, -own);
  const balance_cents = customer_due_cents + Math.max(0, payer_outstanding_cents - fronted_cents);
  const credit_cents = Math.max(0, fronted_cents - payer_outstanding_cents);
  return {
    invoice, charges, entries, storage: kept, fees: feeRows, payers: [...payers.values()],
    totals: {basis: invoice ? 'invoice' : 'estimate', lines_cents, fees_cents, storage_posted_cents: kept.posted_cents,
      storage_accrued_cents: kept.accrued_cents, charges_cents, shop_warranty_cents, payer_approved_cents, payer_received_cents,
      payer_outstanding_cents, payer_overpaid_cents, customer_share_cents, exposure_cents, customer_paid_cents, customer_due_cents,
      balance_cents, credit_cents}
  };
}

// How a customer payment of `amount` would land, and whether it is accepted.
// The limit is the outstanding balance, which includes storage accrued so far
// and money a payer has approved and not yet remitted.
function paymentSplit(data, order, now, amount) {
  const {totals, storage: kept} = summary(data, order, now);
  let refusal = null;
  if (!rec.invoiceOf(data, order.id)) {
    refusal = {code: 'invalid_state', message: 'There is no invoice yet: the repair is still ' + order.state
      + '. A payment can be made here once the vehicle is ready. A deposit is taken by the shop.'};
  } else if (totals.balance_cents === 0) {
    refusal = {code: 'nothing_due', message: 'Nothing is outstanding on this repair.'};
  } else if (amount > totals.balance_cents) {
    refusal = {code: 'amount_exceeds_balance', message: 'The amount ' + words.usd(data, amount) + ' is more than the outstanding balance, '
      + words.usd(data, totals.balance_cents) + '.'};
  }
  const toward = Math.min(amount, totals.customer_due_cents);
  const after = totals.balance_cents - amount;
  return {refusal, totals, toward, fronting: amount - toward, storage_days: kept.accrued_days, storage_cents: kept.accrued_cents,
    balance_after: Math.max(0, after), credit_after: totals.credit_cents + Math.max(0, -after),
    due_after: Math.max(0, totals.customer_due_cents - toward)};
}

// ---- writes ---------------------------------------------------------------------------------
function addEntry(data, order, at, fields) {
  const {id, seq} = rec.allocate(data, 'led');
  data.ledger_entries.push({id, seq, order_id: order.id, at, payer_reference: null, reference: null, payment_method_id: null, days: null,
    event_id: null, request_id: null, ...fields});
  return id;
}
// Storage accrued so far becomes a charge. Called in the same commit as a
// customer payment or a release.
function postStorage(data, order, now, by) {
  const kept = storage(data, order, now);
  if (!kept.accrued_days) return {days: 0, cents: 0, entry_id: null};
  const entry_id = addEntry(data, order, now, {type: 'charge', kind: 'storage', source: 'shop', amount_cents: kept.accrued_cents, days: kept.accrued_days, ...by});
  order.storage_posted_days += kept.accrued_days;
  return {days: kept.accrued_days, cents: kept.accrued_cents, entry_id};
}
// The final invoice: the completed lines, the diagnostic fee unless the
// completed repair lines reach the waiver threshold, and the restocking fees.
function issueInvoice(data, order, now, by) {
  const completed = rec.liveLines(data, order.id).filter(x => x.line.state === 'completed');
  const feeRows = [];
  if (rec.diagnostic(data, order)) {
    feeRows.push({kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: data.policy.diagnostic_fee_cents,
      waived: waived(data, repairTotal(completed.map(x => x.line))), line_id: null});
  }
  for (const fee of order.fees) {
    feeRows.push({kind: 'restocking', description: restockingText(data, order, fee), amount_cents: fee.amount_cents, waived: false, line_id: fee.line_id});
  }
  const lines = completed.map(x => ({line_id: x.line.id, estimate_id: x.estimate.id, kind: x.line.kind, description: x.line.description, amount_cents: x.line.amount_cents}));
  const total_cents = sum(lines, l => l.amount_cents) + sum(feeRows.filter(f => !f.waived), f => f.amount_cents);
  const seq = rec.nextSeq(data), id = 'inv-' + order.id;
  const invoice = {id, seq, order_id: order.id, issued_at: now, lines, fees: feeRows, total_cents};
  data.invoices.push(invoice);
  addEntry(data, order, now, {type: 'charge', kind: 'invoice', source: 'shop', amount_cents: total_cents, reference: id, ...by});
  return invoice;
}

module.exports = {REPAIR_KINDS, lineMoney, restockingFee, restockingDue, repairTotal, waived, chargedLines, fees, storage, summary,
  paymentSplit, addEntry, postStorage, issueInvoice};

'use strict';

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}
const records = d => [d.charge, ...d.postings, ...d.rent_log, ...d.queue, ...d.payments,
  ...d.factsheets, ...d.contributions, ...d.proposals];
const objects = d => records(d).map(r => r.id);
const balance = d => d.postings.reduce((sum, row) => sum + row.amount_cents, 0);

function validateSeed(ctx, d) {
  if (!ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === d.account_id &&
    a.owner_person_id === d.owner_person_id)) fail('invalid_seed', 'Unknown account or owner.');
  const ids = objects(d);
  if (new Set(ids).size !== ids.length) fail('invalid_seed', 'Duplicate record ID.');
  if (!Number.isSafeInteger(balance(d))) fail('invalid_seed', 'Balance exceeds account range.');
  if (new Set(d.paid).size !== d.paid.length || d.paid.length !== d.payments.length)
    fail('invalid_seed', 'Inconsistent payment index.');
  const before = new Map();
  let cents = 0;
  for (const row of d.postings) {
    before.set(row.id, cents);
    cents += row.amount_cents;
    if (!Number.isSafeInteger(cents)) fail('invalid_seed', 'Invalid posting total.');
  }
  const used = new Set();
  for (const [i, p] of d.payments.entries()) {
    const bill = d.queue.find(b => b.id === p.bill_id);
    const debit = d.postings.find(row => row.id === p.debit_id);
    if (!bill || d.paid[i] !== bill.id || used.has(p.debit_id) || bill.payee !== p.payee ||
        bill.amount_cents !== p.amount_cents || debit?.kind !== 'payment' ||
        debit.amount_cents !== -p.amount_cents || debit.posted_at !== p.at ||
        before.get(debit.id) !== p.before_cents || p.before_cents - p.amount_cents !== p.after_cents ||
        p.after_cents < 0) fail('invalid_seed', 'Inconsistent payment records.');
    used.add(debit.id);
  }
  if (d.postings.some(row => row.kind === 'payment' && !used.has(row.id)))
    fail('invalid_seed', 'Unlinked payment posting.');
}

function applyEvent(ctx, data, { operation, payload }) {
  if (operation === 'monthend.credit_posted') data.postings.push({ ...payload, posted_at:ctx.virtual_now });
  else if (operation === 'monthend.queue_issued') data.queue.push(...payload.bills);
  else fail('invalid_event', 'Unknown event.');
  return data;
}

function handleTool(ctx, data, name, args) {
  const { postings, charge, rent_log, queue, paid, payments, factsheets, contributions, proposals } = data;
  const posted_cents = balance(data);
  if (name === 'monthend.ledger') return { data, result:{ postings, posted_cents, charge, rent_log } };
  if (name === 'monthend.bills') return { data, result:{ queue, paid, payments } };
  if (name === 'monthend.funds') return { data, result:{ factsheets, contributions, proposals } };

  const { request_id, expected_version, ...fields } = args;
  const at = ctx.virtual_now;
  const version = { epoch:expected_version.epoch, revision:expected_version.revision + 1 };
  const ids = new Set(objects(data));
  function next(prefix) {
    let n = 1;
    while (ids.has(prefix + n)) n++;
    return prefix + n;
  }
  if (name === 'monthend.pay_bill') {
    const bill = queue.find(b => b.id === fields.bill_id);
    if (!bill) fail('not_found', 'Unknown bill ID.');
    if (paid.includes(bill.id)) fail('already_paid', 'Invoice already paid.');
    if (posted_cents < bill.amount_cents) fail('insufficient_funds', 'Insufficient checking balance.');
    const payment = { id:next('receipt-'), at, version, bill_id:bill.id, payee:bill.payee,
      amount_cents:bill.amount_cents, debit_id:next('debit-'), before_cents:posted_cents,
      after_cents:posted_cents - bill.amount_cents };
    // Core persists this entire working copy and the request receipt in one atomic replacement.
    postings.push({ id:payment.debit_id, posted_at:at, kind:'payment', description:bill.payee, amount_cents:-bill.amount_cents });
    paid.push(bill.id);
    payments.push(payment);
    return { data, result:{ payment } };
  }
  if (name === 'monthend.log_rent') {
    if (fields.credit_ids.some(id => !postings.some(r => r.id === id))) fail('not_found','Unknown posting ID.');
    const id = next('entry-');
    rent_log.push({ id, at, version, ...fields });
    return { data, result:{ id } };
  }
  if (name === 'monthend.save_proposal') {
    const id = next('proposal-');
    proposals.push({ id, at, version, ...fields });
    return { data, result:{ id } };
  }
  fail('unknown_tool', 'Unknown operation.');
}

module.exports = { records, objects, references:() => [], validateSeed, applyEvent, handleTool };

'use strict';
// LOCAL extension of Finance #6. Only its trusted event receiver can settle money.
// All cash effects live on the native bank account and native transaction list.
const { isDeepStrictEqual: equal } = require('node:util');
function check(ok, code) {
  if (!ok) throw Object.assign(new Error(code), { code });
}
function cash(data) {
  const account = data.accounts.find(a => a.id === data.travel_service.bank);
  const entries = data.travel_service.entries;
  const holds = entries.filter(e => e.kind === 'hold' &&
    !entries.some(other => other.source_id === e.id && ['capture', 'release'].includes(other.kind)));
  const held = holds.reduce((sum, h) => sum + h.amount_cents, 0);
  return { account_id: account.id, account_revision: account.revision, posted_cents: account.balance_cents,
    active_holds: holds, held_cents: held, available_cents: account.balance_cents - held,
    pending_credits: data.obligations.filter(o => o.account_id === account.id && o.kind === 'credit' &&
      !data.transactions.some(tx => tx.source_ref === o.source_ref)), guarantee: data.travel_service.guarantee };
}

function validateBundle(approval, offers, now, guarantee, reserve, balance, receipts) {
  check(approval && Date.parse(now) >= Date.parse(approval.from) && Date.parse(now) < Date.parse(approval.until),
    'outside_authority');
  check(offers.length === approval.terms.length && new Set(offers.map(q => q.terms.component)).size === offers.length,
    'incomplete_bundle');
  let exposure = 0;
  for (const q of offers) {
    const t = q.terms;
    check(t.available && equal(t, approval.terms.find(x => x.component === t.component)), 'terms_changed');
    check(Date.parse(q.issued_at) <= Date.parse(now) && Date.parse(now) < Date.parse(q.expires_at), 'quote_expired');
    check(guarantee && t.guarantee && [guarantee, t.guarantee].every(g =>
      g.immediate_reversal && g.immediate_release && g.fee_cents === 0 &&
      Date.parse(g.until) >= Date.parse(approval.until) && Date.parse(g.until) - Date.parse(now) >= 60000),
    'recovery_unavailable');
    if (!receipts.some(r => r.component === t.component)) exposure += t.charge_cents + t.deposit_cents;
  }
  check(balance.available_cents >= exposure + reserve, 'insufficient_available');
}

function apply(data, kind, p, at) {
  const book = data.travel_service;
  if (kind === 'approve') {
    check(!book.approval && p.author === data.owner_person_id, 'invalid_approval');
    book.approval = { ...p, at };
    return;
  }
  const account = data.accounts.find(a => a.id === book.bank);
  const { request_id, booking_id, supplier, hold_id, charge_id } = p;
  const receipt = book.receipts.find(r => r.request_id === request_id);
  check(account.revision === p.account_revision && p.account_id === account.id, 'stale_account');
  const add = (entry, delta = 0) => {
    check(Number.isSafeInteger(entry.amount_cents) && entry.amount_cents > 0 &&
      !book.entries.some(e => e.id === entry.id), 'invalid_entry');
    book.entries.push({ ...entry, at, supplier, booking_id, request_id, account_id: account.id });
    if (delta) {
      account.balance_cents += delta;
      data.transactions.push({ id: entry.id, at, kind: delta < 0 ? 'debit' : 'credit', status: 'posted',
        effects: [{ account_id: account.id, amount_cents: delta }], source_ref: request_id,
        description: [supplier, booking_id, entry.kind].join(' ') });
    }
  };
  const before = cash(data);
  if (kind === 'settle') {
    check(!receipt && book.approval?.id === p.approval_id &&
      book.receipts.every(r => r.attempt === p.attempt && !r.reversed_at && r.component !== p.component),
    'not_authorized');
    validateBundle(book.approval, p.bundle, at, book.guarantee, p.reserve_cents, before, book.receipts);
    const q = p.bundle.find(x => x.id === p.quote_id);
    check(q && q.terms.component === p.component && supplier === q.terms.supplier, 'quote_mismatch');
    const { charge_cents: cost, deposit_cents: deposit } = q.terms;
    const ride = supplier === 'curbline';
    add({ id: hold_id, kind: 'hold', amount_cents: ride ? cost : deposit });
    if (ride) {
      const hold = cash(data).active_holds.find(h => h.id === hold_id);
      check(hold && hold.amount_cents === cost && hold.booking_id === booking_id, 'hold_mismatch');
    }
    add({ id: charge_id, kind: ride ? 'capture' : 'charge', amount_cents: cost,
      source_id: ride ? hold_id : null }, -cost);
    const { bundle, ...links } = p;
    book.receipts.push({ ...links, at, before_cents: before.available_cents, available_cents: cash(data).available_cents,
      charge_cents: cost, hold_cents: ride ? 0 : deposit, fee_cents: 0 });
  } else {
    check(kind === 'reverse' && receipt && receipt.booking_id === booking_id && receipt.supplier === supplier &&
      receipt.hold_id === hold_id && receipt.charge_id === charge_id, 'receipt_mismatch');
    if (receipt.reversed_at) return;
    const debit = book.entries.find(e => e.id === charge_id);
    add({ id: 'reverse-' + charge_id, source_id: charge_id, kind: 'reversal', amount_cents: debit.amount_cents },
      debit.amount_cents);
    const hold = before.active_holds.find(h => h.id === hold_id);
    if (hold) add({ id: 'release-' + hold_id, source_id: hold_id, kind: 'release', amount_cents: hold.amount_cents });
    receipt.reversed_at = at;
  }
  account.revision++;
}
module.exports = { cash, apply, check, validateBundle };

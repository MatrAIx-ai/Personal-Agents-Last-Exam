'use strict';
// Gift cards, the stored card and card transactions (DESIGN.md section 4.6). Each function mutates the data it is given
// and returns what it did; the caller writes history. A declined transaction has 0 cents and leaves balance_after
// unchanged, so every balance equals the sum of its posted transactions.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const {fail} = require('../errors.cjs');
const {usd} = require('../money.cjs');

const ms = value => zone.parse(value);
const stamp = value => zone.iso(zone.parse(value));
const pad = n => String(n).padStart(2, '0');
const cardName = c => 'Gift card ending ' + c.last4 + ' ("' + c.nickname + '")';

function card(data, id) {
  const c = data.gift_cards.find(g => g.gift_card_id === id);
  if (!c) fail('not_found', 'There is no gift card ' + id + '.');
  return c;
}
// The tender card, or the active card at the end of its replaced_by chain.
function activeCard(data, id) {
  let c = card(data, id);
  const seen = new Set([c.gift_card_id]);
  while (c.replaced_by && !seen.has(c.replaced_by)) {
    c = card(data, c.replaced_by);
    seen.add(c.gift_card_id);
  }
  return c;
}

// The stored card is expired after 23:59:59 local on the last day of its `expires` month.
function storedCardExpiry(data) {
  const [y, m] = data.stored_card.expires.split('-').map(Number);
  return zone.endOfDay(y + '-' + pad(m) + '-' + pad(zone.lastDayOfMonth(y, m)));
}
const storedCardState = (data, now) => (ms(now) > storedCardExpiry(data) ? 'expired' : 'valid');
// The refusal a stored-card charge gets now, or null.
function storedCardRefusal(data, cents, now) {
  const s = data.stored_card, label = 'The stored ' + s.brand + ' card ending ' + s.last4;
  if (storedCardState(data, now) === 'expired') return ['card_expired', label + ' expired at the end of ' + s.expires + '.'];
  if (s.declines) return ['payment_declined', label + ' declined the ' + usd(cents) + ' charge.'];
  return null;
}
function chargeStoredCard(data, cents, now) {
  const refusal = storedCardRefusal(data, cents, now);
  if (refusal) fail(refusal[0], refusal[1]);
}

function addTxn(data, c, {at, kind, cents, status = 'posted', ref}) {
  if (typeof ref !== 'string') throw new Error('cards.' + kind + ': ref (the order, purchase, eGift or card ID) is required');
  if (status === 'posted') c.balance_cents += cents;
  const txn = {txn_id:ids.nextId(data, 'txn'), gift_card_id:c.gift_card_id, at, kind, cents:status === 'posted' ? cents : 0,
    balance_after:c.balance_cents, status, ref};
  data.card_txns.push(txn);
  return txn;
}
function newCard(data, fields, at) {
  const id = ids.nextId(data, 'gc');
  const c = Object.assign({gift_card_id:id, last4:ids.last4(data.account_id, id), nickname:'', label:null, status:'active', balance_cents:0,
    auto_reload:null, origin:{kind:'registered', ref:null}, created_at:at, lost_at:null, replaced_by:null, history:[]}, fields);
  data.gift_cards.push(c);
  return c;
}
function capCheck(data, c, cents, what) {
  const cap = data.program.card_cap_cents;
  if (c.balance_cents + cents > cap) {
    fail('balance_limit_exceeded', what + ' would bring ' + cardName(c) + ' from ' + usd(c.balance_cents) + ' to ' + usd(c.balance_cents + cents) +
      ', above the ' + usd(cap) + ' limit.');
  }
}
function lostRefusal(c) {
  return cardName(c) + ' was reported lost on ' + zone.longDate(c.lost_at) + (c.replaced_by ? '; its balance moved to ' + c.replaced_by : '') + '.';
}

// Auto-reload after a posted debit leaves the balance below the threshold, in the same commit. A failure (expired or
// declining stored card) records auto_reload_failed and switches auto-reload off.
function autoReload(data, c, at, ref) {
  const a = c.auto_reload;
  if (!a || !a.enabled || c.balance_cents >= a.threshold_cents) return {result:null, reason:null, txn:null};
  const refusal = storedCardRefusal(data, a.amount_cents, at);
  if (refusal) {
    a.enabled = false;
    return {result:'failed', reason:refusal[0], txn:addTxn(data, c, {at, kind:'auto_reload_failed', cents:0, status:'declined', ref})};
  }
  return {result:'posted', reason:null, txn:addTxn(data, c, {at, kind:'auto_reload', cents:a.amount_cents, ref})};
}

// Order or register-purchase debit. card_reported_lost, then insufficient_balance; with `decline` (register purchases)
// a refusal is kept as a declined transaction instead of thrown. A 0-cent debit posts nothing.
function debit(data, {gift_card_id, cents, kind = 'order', ref, decline = false}, now) {
  const c = card(data, gift_card_id), at = stamp(now);
  if (!Number.isInteger(cents) || cents < 0) fail('amount_invalid', 'A debit is a whole number of cents; got ' + cents + '.');
  let refusal = null;
  if (c.status === 'reported_lost') refusal = ['card_reported_lost', lostRefusal(c)];
  else if (c.balance_cents < cents) refusal = ['insufficient_balance', cardName(c) + ' has ' + usd(c.balance_cents) + '; the charge is ' + usd(cents) + '.'];
  if (refusal) {
    if (!decline) fail(refusal[0], refusal[1]);
    const txn = addTxn(data, c, {at, kind, cents:0, status:'declined', ref});
    return {status:'declined', reason:refusal[0], message:refusal[1], txns:[txn], auto_reload:null, auto_reload_reason:null};
  }
  if (cents === 0) return {status:'posted', reason:null, message:null, txns:[], auto_reload:null, auto_reload_reason:null};
  const txns = [addTxn(data, c, {at, kind, cents:-cents, ref})], auto = autoReload(data, c, at, ref);
  if (auto.txn) txns.push(auto.txn);
  return {status:'posted', reason:null, message:null, txns, auto_reload:auto.result, auto_reload_reason:auto.reason};
}

// Refund to the tender card or the active card at the end of its replacement chain (may exceed the cap). A stored-card
// tender needs no transaction.
function refund(data, {tender, cents, ref}, now) {
  if (!tender || tender.kind !== 'gift_card') return {to:{kind:'stored_card', gift_card_id:null}, txn:null};
  const c = activeCard(data, tender.gift_card_id);
  const txn = cents > 0 ? addTxn(data, c, {at:stamp(now), kind:'refund', cents, ref}) : null;
  return {to:{kind:'gift_card', gift_card_id:c.gift_card_id}, txn};
}

const wholeDollars = (cents, [lo, hi]) => Number.isInteger(cents) && cents % 100 === 0 && cents >= lo && cents <= hi;
function reload(data, {gift_card_id, cents, ref = null}, now) {
  const c = card(data, gift_card_id), p = data.program;
  if (c.status === 'reported_lost') fail('card_reported_lost', lostRefusal(c));
  if (!wholeDollars(cents, p.reload_cents)) {
    fail('amount_invalid', 'Reloads are whole dollars from ' + usd(p.reload_cents[0]) + ' to ' + usd(p.reload_cents[1]) + '; got ' +
      (Number.isInteger(cents) ? usd(cents) : String(cents)) + '.');
  }
  capCheck(data, c, cents, 'A ' + usd(cents) + ' reload');
  chargeStoredCard(data, cents, now);
  return {txn:addTxn(data, c, {at:stamp(now), kind:'reload', cents, ref:ref || c.gift_card_id})};
}

// gift_cards.update bounds: threshold $10-$50 and amount $10-$100, whole dollars.
function checkAutoReload(data, autoReloadSettings) {
  if (autoReloadSettings === null) return null;
  const p = data.program, {threshold_cents:th, amount_cents:am} = autoReloadSettings;
  if (!wholeDollars(th, p.auto_reload_threshold_cents) || !wholeDollars(am, p.auto_reload_amount_cents)) {
    fail('amount_invalid', 'Auto-reload needs a threshold of ' + usd(p.auto_reload_threshold_cents[0]) + ' to ' + usd(p.auto_reload_threshold_cents[1]) +
      ' and an amount of ' + usd(p.auto_reload_amount_cents[0]) + ' to ' + usd(p.auto_reload_amount_cents[1]) + ' in whole dollars; got ' + th + ' and ' + am + ' cents.');
  }
  return {enabled:autoReloadSettings.enabled === true, threshold_cents:th, amount_cents:am};
}

function transfer(data, {from_id, to_id, cents}, now) {
  const from = card(data, from_id), to = card(data, to_id);
  if (from_id === to_id) fail('same_card', 'A transfer needs two different cards; both are ' + from_id + '.');
  for (const c of [from, to]) if (c.status === 'reported_lost') fail('card_reported_lost', lostRefusal(c));
  if (!Number.isInteger(cents) || cents <= 0) fail('amount_invalid', 'A transfer is a whole number of cents above 0; got ' + cents + '.');
  if (from.balance_cents < cents) fail('insufficient_balance', cardName(from) + ' has ' + usd(from.balance_cents) + '; the transfer is ' + usd(cents) + '.');
  capCheck(data, to, cents, 'A ' + usd(cents) + ' transfer');
  const at = stamp(now);
  return {txns:[addTxn(data, from, {at, kind:'transfer_out', cents:-cents, ref:to.gift_card_id}),
    addTxn(data, to, {at, kind:'transfer_in', cents, ref:from.gift_card_id})]};
}

// Freezes the card now and moves its balance, nickname, label and auto-reload to a new digital card. The lost card keeps
// its nickname and label for display; its auto-reload moves (null on the lost card).
function reportLost(data, {gift_card_id}, now) {
  const old = card(data, gift_card_id), at = stamp(now);
  if (old.status === 'reported_lost') fail('card_reported_lost', lostRefusal(old));
  const fresh = newCard(data, {nickname:old.nickname, label:old.label, auto_reload:old.auto_reload ? Object.assign({}, old.auto_reload) : null,
    origin:{kind:'replacement', ref:old.gift_card_id}}, at);
  old.status = 'reported_lost';
  old.lost_at = at;
  old.replaced_by = fresh.gift_card_id;
  old.auto_reload = null;
  const moved = old.balance_cents, txns = [];
  if (moved > 0) {
    txns.push(addTxn(data, old, {at, kind:'lost_out', cents:-moved, ref:fresh.gift_card_id}),
      addTxn(data, fresh, {at, kind:'lost_in', cents:moved, ref:old.gift_card_id}));
  }
  return {card:old, replacement:fresh, moved, txns};
}

// pending -> added, as a new card ("eGift from <first name>") or onto an active card; the transaction kind is egift.
function addEgift(data, {egift_id, target}, now) {
  const e = data.egifts.find(x => x.egift_id === egift_id);
  if (!e) fail('not_found', 'There is no eGift ' + egift_id + '.');
  if (e.status === 'added') fail('already_added', 'The ' + usd(e.amount_cents) + ' eGift from ' + e.from.name + ' was already added to ' + e.added_to + ' on ' + zone.longDate(e.added_at) + '.');
  const at = stamp(now);
  let c, created = false;
  if (target && target.kind === 'card') {
    c = card(data, target.gift_card_id);
    if (c.status === 'reported_lost') fail('card_reported_lost', lostRefusal(c));
    capCheck(data, c, e.amount_cents, 'Adding the ' + usd(e.amount_cents) + ' eGift');
  } else {
    c = newCard(data, {nickname:('eGift from ' + String(e.from.name).trim().split(/\s+/)[0]).slice(0, 40), origin:{kind:'egift', ref:egift_id}}, at);
    created = true;
  }
  const txn = addTxn(data, c, {at, kind:'egift', cents:e.amount_cents, ref:egift_id});
  e.status = 'added';
  e.added_to = c.gift_card_id;
  e.added_at = at;
  return {card:c, created, txn};
}

module.exports = {card, activeCard, storedCardExpiry, storedCardState, storedCardRefusal, chargeStoredCard, debit, refund, reload,
  checkAutoReload, transfer, reportLost, addEgift};

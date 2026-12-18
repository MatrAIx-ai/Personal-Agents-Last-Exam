'use strict';
// Area: gift cards, eGifts and register purchases (DESIGN.md sections 4.6, 5 and 6). engines/cards.cjs moves the money and
// keeps the refusal order; the handlers write App history on every record they change and project the views.
const c = require('../common.cjs');
const engine = require('../engines/cards.cjs');
const points = require('../engines/points.cjs');

const desc = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
const named = g => 'Gift card ending ' + g.last4 + ' ("' + g.nickname + '")';
const lostMessage = g => named(g) + ' was reported lost at ' + c.clock(g.lost_at) + ' on ' + c.longDate(g.lost_at) +
  (g.replaced_by ? '; its balance moved to ' + g.replaced_by : '') + '.';

function cardView(g) {
  return {gift_card_id:g.gift_card_id, last4:g.last4, nickname:g.nickname, label:g.label, card_status:g.status, balance_cents:g.balance_cents,
    auto_reload:g.auto_reload && {enabled:g.auto_reload.enabled, threshold_cents:g.auto_reload.threshold_cents, amount_cents:g.auto_reload.amount_cents},
    origin:{kind:g.origin.kind, ref:g.origin.ref}, created_at:g.created_at, lost_at:g.lost_at, replaced_by:g.replaced_by};
}
const txnView = t => ({txn_id:t.txn_id, at:t.at, kind:t.kind, cents:t.cents, balance_after:t.balance_after, txn_status:t.status, ref:t.ref});
// The publisher builds the egift_received notice from this row (DESIGN.md section 7).
const egiftView = e => ({egift_id:e.egift_id, from:{name:e.from.name, email:e.from.email, person_ref:e.from.person_ref}, amount_cents:e.amount_cents,
  message:e.message, received_at:e.received_at, egift_status:e.status, added_to:e.added_to});

// Cards in creation order; eGifts pending first, then newest received first.
function list(ctx, data) {
  const rank = e => (e.status === 'pending' ? 0 : 1);
  const egifts = data.egifts.slice().sort((a, b) => rank(a) - rank(b) || c.parse(b.received_at) - c.parse(a.received_at) || desc(a.egift_id, b.egift_id));
  return {cards:data.gift_cards.map(cardView), egifts:egifts.map(egiftView)};
}
function get(ctx, data, args) {
  const g = c.giftCard(data, args.id);
  const txns = data.card_txns.filter(t => t.gift_card_id === g.gift_card_id).sort((a, b) => c.parse(b.at) - c.parse(a.at) || desc(a.txn_id, b.txn_id));
  return {card:cardView(g), transactions:txns.slice(0, args.limit || 50).map(txnView), matched:txns.length};
}

function reload(ctx, data, args, actedBy) {
  const g = c.giftCard(data, args.id);
  const {txn} = engine.reload(data, {gift_card_id:g.gift_card_id, cents:args.amount_cents}, c.now(ctx));
  c.record(g, txn.at, 'reloaded', actedBy, {amount_cents:txn.cents});
  return {card:cardView(g), transaction:txnView(txn)};
}

// Nickname, label and auto-reload; labels are shown, never enforced. Auto-reload bounds: engines/cards.cjs checkAutoReload.
function update(ctx, data, args, actedBy) {
  const g = c.giftCard(data, args.id), patch = args.patch;
  if (g.status === 'reported_lost') c.fail('card_reported_lost', lostMessage(g));
  const auto = patch.auto_reload === undefined ? undefined : engine.checkAutoReload(data, patch.auto_reload);
  const detail = {};
  if (patch.nickname !== undefined) g.nickname = detail.nickname = patch.nickname;
  if (patch.label !== undefined) g.label = detail.label = patch.label;
  if (auto !== undefined) {
    g.auto_reload = auto;
    detail.auto_reload = {...auto};
  }
  c.record(g, c.nowIso(ctx), 'updated', actedBy, detail);
  return {card:cardView(g)};
}

function transfer(ctx, data, args, actedBy) {
  const from = c.giftCard(data, args.id), to = c.giftCard(data, args.to_gift_card_id);
  const {txns} = engine.transfer(data, {from_id:from.gift_card_id, to_id:to.gift_card_id, cents:args.amount_cents}, c.now(ctx));
  c.record(from, txns[0].at, 'transfer_out', actedBy, {to:to.gift_card_id, amount_cents:args.amount_cents});
  c.record(to, txns[1].at, 'transfer_in', actedBy, {from:from.gift_card_id, amount_cents:args.amount_cents});
  return {card:cardView(from), to_card:cardView(to), transactions:txns.map(txnView)};
}

// Frozen now; balance, nickname, label and auto-reload move to a new digital card gc-NNNN; earlier debits stand.
function reportLost(ctx, data, args, actedBy) {
  const g = c.giftCard(data, args.id);
  const r = engine.reportLost(data, {gift_card_id:g.gift_card_id}, c.now(ctx));
  c.record(r.card, r.card.lost_at, 'reported_lost', actedBy, {replaced_by:r.replacement.gift_card_id, moved_cents:r.moved});
  c.record(r.replacement, r.replacement.created_at, 'created', actedBy, {replaces:r.card.gift_card_id, moved_cents:r.moved});
  return {card:cardView(r.card), replacement:cardView(r.replacement), transactions:r.txns.map(txnView)};
}

// pending -> added, as a new card ("eGift from <first name>") or onto an active card.
function addEgift(ctx, data, args, actedBy) {
  const e = c.egift(data, args.id);
  const r = engine.addEgift(data, {egift_id:e.egift_id, target:args.target}, c.now(ctx));
  c.record(e, e.added_at, 'added', actedBy, {gift_card_id:r.card.gift_card_id});
  c.record(r.card, e.added_at, r.created ? 'created' : 'egift_added', actedBy, {egift_id:e.egift_id, amount_cents:e.amount_cents});
  return {egift:egiftView(e), card:cardView(r.card), created:r.created};
}

// A pending eGift for gift_cards.add_egift. The egift_received notice is built later by the publisher from gift_cards.list;
// the App stores no notice.
function received(ctx, data, p, actedBy) {
  if (data.egifts.some(e => e.egift_id === p.egift_id)) c.fail('duplicate_egift', 'eGift ' + p.egift_id + ' was already received.');
  const [lo, hi] = data.program.egift_cents;
  if (p.amount_cents < lo || p.amount_cents > hi) c.fail('amount_invalid', 'An eGift is ' + c.usd(lo) + ' to ' + c.usd(hi) + '; ' + p.egift_id + ' is ' + c.usd(p.amount_cents) + '.');
  const at = c.nowIso(ctx);
  const egift = {egift_id:p.egift_id, from:{name:p.from.name, email:p.from.email, person_ref:p.from.person_ref === undefined ? null : p.from.person_ref},
    amount_cents:p.amount_cents, message:p.message === undefined ? null : p.message, received_at:at, status:'pending', added_to:null, added_at:null, history:[]};
  c.record(egift, at, 'received', actedBy, {amount_cents:p.amount_cents});
  data.egifts.push(egift);
  c.raiseMark(data, p.egift_id);
}

// A register purchase: the gift card pays amount + tax (auto-reload may follow in the same commit); a debit on a lost card
// or beyond the balance is kept as a declined purchase; a scanned posted purchase earns points on the pre-tax amount.
// presented_by is only the history actor (the dispatcher puts it in actedBy).
function purchase(ctx, data, p, actedBy) {
  const prior = c.find(data.purchases, 'purchase_id', p.purchase_id);
  if (prior) c.fail('duplicate_purchase', 'Register purchase ' + p.purchase_id + ' was already recorded at ' + c.clock(prior.at) + ' on ' + c.longDate(prior.at) + ' (' + prior.status + ').');
  c.store(data, p.store_id);
  const g = p.tender.gift_card_id === undefined ? null : c.giftCard(data, p.tender.gift_card_id);
  if (!g && !p.scanned) c.fail('invalid_event', 'Register purchase ' + p.purchase_id + ' has no gift card and was not scanned, so the App cannot know of it.');
  const at = c.nowIso(ctx), cents = p.amount_cents + p.tax_cents;
  const debit = g ? engine.debit(data, {gift_card_id:g.gift_card_id, cents, kind:'purchase', ref:p.purchase_id, decline:true}, at) : null;
  const status = debit ? debit.status : 'posted';
  const earned = status === 'posted' && p.scanned ? Math.floor(p.amount_cents / data.program.earn_cents_per_point) : 0;
  if (earned > 0) points.earn(data, {points:earned, ref:p.purchase_id}, at);
  const rec = {purchase_id:p.purchase_id, store_id:p.store_id, at, amount_cents:p.amount_cents, tax_cents:p.tax_cents,
    tender:g ? {gift_card_id:g.gift_card_id} : {kind:'other'}, scanned:p.scanned, presented_by:p.presented_by, points:earned, status, history:[]};
  if (status === 'posted') c.record(rec, at, 'purchased', actedBy, {gift_card_id:g ? g.gift_card_id : null, points:earned});
  else c.record(rec, at, 'declined', actedBy, {gift_card_id:g.gift_card_id, reason:debit.reason, cents});
  data.purchases.push(rec);
  c.raiseMark(data, p.purchase_id);
  if (!g) return;
  if (status !== 'posted') {
    c.record(g, at, 'charge_declined', actedBy, {purchase_id:p.purchase_id, cents, reason:debit.reason});
    return;
  }
  c.record(g, at, 'charged', actedBy, {purchase_id:p.purchase_id, cents});
  if (debit.auto_reload === 'posted') c.record(g, at, 'auto_reloaded', actedBy, {purchase_id:p.purchase_id, amount_cents:g.auto_reload.amount_cents});
  if (debit.auto_reload === 'failed') c.record(g, at, 'auto_reload_failed', actedBy, {purchase_id:p.purchase_id, reason:debit.auto_reload_reason, enabled:false});
}

module.exports = {
  tools:{'gift_cards.list':list, 'gift_cards.get':get, 'gift_cards.reload':reload, 'gift_cards.update':update, 'gift_cards.transfer':transfer,
    'gift_cards.report_lost':reportLost, 'gift_cards.add_egift':addEgift},
  events:{'gift_card.received':received, 'in_store.purchase':purchase},
  views:{cardView, txnView, egiftView}
};

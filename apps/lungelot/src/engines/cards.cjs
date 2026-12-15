'use strict';
// Cards on file and money the App takes itself. Agent-initiated charges (upgrade, add-on,
// freeze end) are taken at once on the default card: a refused card refuses the whole write before anything changes.
// Processor postings never come here: their outcome is the event's.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const money = require('../money.cjs');
const {fail} = require('../errors.cjs');

const ms = value => zone.parse(value);
const label = card => (card.brand === 'debit' ? 'Debit' : 'Credit') + ' card ending ' + card.last4;
// A card is expired after 23:59:59 local on the last day of its expiry month.
const expiresAt = card => zone.startOfDay(zone.addDays(zone.endOfMonth(card.expires), 1));
const isExpired = (card, nowMs) => ms(nowMs) >= expiresAt(card);
const defaultCard = data => data.cards.find(c => c.is_default) || null;
const view = (card, nowMs) => ({method_id:card.method_id, brand:card.brand, last4:card.last4, expires:card.expires,
  expired:isExpired(card, nowMs), is_default:card.is_default, label:label(card)});
const monthText = ym => zone.MONTH_NAMES[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);

// Checks in order: not_found, payment_method_expired, payment_declined (the card's declines flag). Returns the attempt.
function chargeCard(data, methodId, cents, nowMs, trace = null) {
  const card = data.cards.find(c => c.method_id === methodId);
  if (!card) fail('not_found', 'There is no card ' + methodId + ' on file.');
  if (isExpired(card, nowMs)) fail('payment_method_expired', label(card) + ' expired at the end of ' + monthText(card.expires) +
    '; nothing was charged. Choose another card for ' + money.format(cents) + '.');
  if (card.declines) fail('payment_declined', 'The issuer declined ' + money.format(cents) + ' on ' + label(card) + '; nothing was charged.');
  return {attempt:null, at:zone.iso(ms(nowMs)), outcome:'paid', method_id:card.method_id,
    event_id:(trace && trace.event_id) || null, request_id:(trace && trace.request_id) || null};
}
const SUFFIX = {upgrade:'upgrade', addon:'addon', freeze_end:'freeze-end'};
// Takes a positive agent-initiated charge at once: charge chg-<today>-<suffix> paid, payment and receipt.
function collect(data, {kind, lines, method_id = null}, nowMs, trace) {
  if (!SUFFIX[kind]) throw new Error('collect() takes upgrade, addon or freeze_end charges');
  const amount = money.sum(lines.map(l => l.cents));
  if (amount <= 0) throw new Error('collect() needs a positive amount');
  const card = method_id ? data.cards.find(c => c.method_id === method_id) : defaultCard(data);
  if (!card) fail('not_found', method_id ? 'There is no card ' + method_id + ' on file.' : 'There is no default card on file.');
  const attempt = chargeCard(data, card.method_id, amount, nowMs, trace), date = zone.localDate(ms(nowMs));
  const charge_id = ids.dated(data, 'chg', null, date, SUFFIX[kind]), payment_id = ids.dated(data, 'pay', null, date);
  const receipt_id = ids.dated(data, 'rcp', null, date);
  data.charges.push({charge_id, kind, date, lines, amount_cents:amount, state:'paid', attempts:[attempt], declined_since:null,
    payment_ids:[payment_id], receipt_id, posted_at:attempt.at});
  data.payments.push({payment_id, at:attempt.at, method_id:card.method_id, amount_cents:amount, charge_ids:[charge_id], kind:'agent',
    request_id:attempt.request_id, event_id:attempt.event_id});
  data.receipts.push({receipt_id, payment_id, charge_ids:[charge_id], issued_at:attempt.at, number:receipt_id.toUpperCase()});
  return [charge_id, payment_id, receipt_id].sort();
}
module.exports = {label, expiresAt, isExpired, defaultCard, view, chargeCard, collect};

'use strict';
const ms = Date.parse;
const active = (h) => h.hold_status === 'pending' || h.hold_status === 'confirmed';
const balance = (data) => data.ledger.reduce((sum, e) => sum + e.delta, data.opening_balance);
function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}
function close(data, h, status, at) {
  h.closed_at = at;
  h.hold_status = status;
  if (h.freeze) data.ledger.push({ hold_id: h.hold_id, at, kind: 'return', delta: h.freeze });
}
// Works only on the host-provided draft (or a read projection). No timers.
function settle(data, now) {
  const transitions = [];
  for (const h of data.holds) {
    if (!active(h)) continue;
    if (h.hold_status === 'pending' && ms(h.receipt_at) < ms(h.expires_at))
      transitions.push({ h, at: h.receipt_at, receipt: true });
    transitions.push({ h, at: h.expires_at, receipt: false });
  }
  transitions.sort((a, b) => ms(a.at) - ms(b.at) || a.h.hold_id.localeCompare(b.h.hold_id));
  for (const { h, at, receipt } of transitions) {
    if (ms(at) > ms(now)) break;
    if (receipt) {
      h.hold_status = 'confirmed';
      h.confirmed_at = at;
    } else close(data, h, 'expired', at);
  }
  data.settled_at = now;
  return data;
}
function open(o, now) {
  return ms(o.opens_at) <= ms(now) && ms(now) < ms(o.cutoff);
}
function place(data, l, offerId, now) {
  const o = l.offers.find((x) => x.offer_id === offerId && x.account_id === data.account_id);
  if (!o) fail('not_found', 'That offer does not belong to this listing and account.');
  if (!open(o, now)) fail('offer_closed', 'This offer is outside its booking window.');
  if (data.holds.some((h) => h.vin === l.vin && active(h)))
    fail('vin_locked', 'This VIN is already on hold. See My holds.');
  if (o.freeze > balance(data))
    fail('insufficient_funds', 'There are insufficient available funds for this freeze.');
  let n = data.holds.length + 1;
  while (data.holds.some((h) => h.hold_id === 'H' + n)) n++;
  const h = {
    hold_id: 'H' + n,
    listing_id: l.listing_id,
    offer_id: o.offer_id,
    vin: l.vin,
    freeze: o.freeze,
    placed_at: now,
    receipt_at: new Date(ms(now) + o.receipt_minutes * 60000).toISOString(),
    expires_at: o.expires_at,
    hold_status: 'pending',
    confirmed_at: null,
    closed_at: null,
  };
  data.holds.push(h);
  if (h.freeze) data.ledger.push({ hold_id: h.hold_id, at: now, kind: 'freeze', delta: -h.freeze });
  settle(data, now);
  return h;
}
function release(data, id, now) {
  const h = data.holds.find((x) => x.hold_id === id);
  if (!h) fail('not_found', 'Hold not found.');
  if (!active(h)) fail('already_closed', 'This hold is already closed.');
  close(data, h, 'released', now);
  return h;
}
module.exports = { active, balance, fail, settle, open, place, release };

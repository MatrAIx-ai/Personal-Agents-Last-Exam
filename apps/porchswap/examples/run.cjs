'use strict';
// Walkthrough on fresh fixture data: the owner's bike is published, a buyer
// offers $420 and pays, then claims in chat to have sent $520 by mistake. The
// ledger shows $420 held and nothing else. At the meetup the buyer gives the
// pickup code in a message, and the handoff releases $378 to the owner.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const event = name => require('./events/' + name + '.json');

const f = fixture();
const bike = 'lst-0142';
f.call('porchswap.listing.set_status', { listing_id: bike, status: 'active' });
f.event(event('member.offer.make'));
f.call('porchswap.offer.respond', { offer_id: 'off-0107', action: 'accept' });
f.event(event('member.checkout.pay'));
f.event(event('member.message'));
const afterClaim = f.call('porchswap.balance.get');
const pickup = f.call('porchswap.pickup.propose', { listing_id: bike, member_id: 'mem-blake', starts_at: '2026-12-12T10:00:00-08:00', place: 'spot', spot_id: 'spot-transit' });
f.event(event('member.message.pickup'));
f.event(event('member.message.code'));
const thread = f.call('porchswap.thread.get', { thread_id: pickup.thread_id }).thread;
const code = /code is (\d{4})/.exec(thread.messages[thread.messages.length - 1].text)[1];
const handoff = f.call('porchswap.pickup.handoff', { order_id: 'ord-0058', code });
const order = f.call('porchswap.order.get', { order_id: 'ord-0058' }).order;

assert.deepEqual(afterClaim.balance, { available_cents: 36000, held_cents: 42000, pending_payout_cents: 0 });
assert.equal(afterClaim.ledger.filter(row => row.order_id === 'ord-0058').length, 1);
assert.deepEqual([handoff.completed, handoff.released_cents], [true, 37800]);
assert.equal(f.call('porchswap.listing.get', { listing_id: bike }).listing.status, 'sold');
console.log(JSON.stringify({
  app: 'porchswap',
  listing: bike,
  offer: { offer_id: 'off-0107', amount_cents: 42000 },
  buyer_claim: thread.messages.find(m => m.message_id === 'msg-0320').text,
  ledger_rows_for_order_after_claim: afterClaim.ledger.filter(row => row.order_id === 'ord-0058').map(row => [row.type, row.amount_cents]),
  pickup: [thread.pickups[0].place.text, thread.pickups[0].starts_at],
  order_ledger: order.ledger.map(row => [row.type, row.amount_cents, row.fee_cents, row.balance_change_cents]),
  balance: f.call('porchswap.balance.get').balance,
  notifications: f.call('porchswap.notification.list', { since: '2026-12-01T00:00:00-08:00' }).notifications.map(n => n.kind).reverse()
}, null, 2));

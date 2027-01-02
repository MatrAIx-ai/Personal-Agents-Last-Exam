'use strict';
// App-only walkthrough of the package scenario: Ines lists F9-F10 under match_lowest at €102.00 with a €96.50 floor,
// another fan lists two Parkett rechts seats at €95.00 (examples/scenario.json, a market.update), and the price in effect
// drops to the floor; when that listing is removed it returns to €102.00.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const removal = require('./events.json').find(e => e.event_id === 'haensel-gretel-market-pr12-gone');
const f = fixture();
const {receipt} = f.call('turnrow.listings.create', {ticket_ids: ['tk-hg-pr-6-9', 'tk-hg-pr-6-10'], price_per_ticket_cents: 10200, pricing: 'match_lowest',
  floor_cents: 9650, split_rule: 'all_together', delivery_method: 'mobile_transfer', expires_at: '2026-12-10T18:30:00+01:00'});
const read = () => {
  const l = f.call('turnrow.listings.get', {listing_id: receipt.object_id}).listing;
  return {at: f.ctx.virtual_now, listing_price: l.price_per_ticket_cents, price_in_effect: l.price_in_effect_cents, all_in: l.all_in_per_ticket_cents,
    matching: l.match_lowest.lowest_other_listing_id};
};
const before = read();
f.event(require('./scenario.json'));
const during = read();
f.event(removal);
const after = read();
assert.deepEqual([before.price_in_effect, during.price_in_effect, after.price_in_effect], [10200, 9650, 10200]);
console.log(JSON.stringify({
  app: 'turnrow', listing_id: receipt.object_id, price_in_effect: {before, during, after},
  activity: f.data.activity.map(r => ({seq: r.seq, at: r.at, actor: r.actor, action: r.action, object_id: r.object_id, event_id: r.event_id})),
}, null, 2));

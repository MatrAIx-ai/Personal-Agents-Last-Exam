'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, request, owen, seedValid, eventValid} = require('./harness.cjs');
const tools = require('../tools.json');
const scenario = require('../examples/scenario.json');
const events = require('../examples/events.json');
const sellPair = require('../fixtures/sell-pair.json');
const twoSeats = require('../fixtures/two-seats.json');
const binding = require('../fixtures/binding.json');

const SC = 'show-sable-coast-1212', SJ = 'show-saltjacks-1219', GO = 'show-glass-orchard-1204';
const F = n => 'tk-sc-104-f-' + n;
// Example 1 is asked on Monday 7 December; Ines wants the pair pulled if unsold by Thursday night.
const THURSDAY_NIGHT = '2026-12-10T18:30:00-08:00';
const ids = (list, key) => list.map(x => x[key]);
function unchanged(f, fn, expected) {const before = f.data, revision = f.revision; assert.throws(fn, expected); assert.deepEqual(f.data, before); assert.equal(f.revision, revision);}
const listF9F10 = (f, extra = {}) => f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, split_rule: 'all_together',
  delivery_method: 'mobile_transfer', expires_at: THURSDAY_NIGHT, ...extra});
const removal = events.find(e => e.event_id === 'sable-coast-market-104l-gone');
const walletStatus = f => Object.fromEntries(f.call('turnrow.wallet.list', {show_id: SC}).tickets.map(t => [t.seat_id, t.status]));
const effective = (f, id) => f.call('turnrow.listings.get', {listing_id: id}).listing.price_in_effect_cents;

// ---- Contracts ----
test('Contracts: 27 Agent tools (15 read, 12 write), every write takes expected_version and request_id, and the event examples match the schema', () => {
  assert.equal(tools.length, 27);
  assert.equal(tools.filter(t => t.read_only).length, 15);
  for (const t of tools.filter(x => !x.read_only)) for (const k of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(k), t.name);
  // Writes that change an existing object take it as id, and edits pass the changed fields as patch.
  for (const name of ['listings.update', 'alerts.update']) assert.deepEqual(tools.find(t => t.name === 'turnrow.' + name).inputSchema.required.slice(0, 2), ['id', 'patch']);
  assert.deepEqual([...new Set(events.map(e => e.operation))].sort(), ['claim.decision', 'market.update', 'purchase.deliver', 'sale.create', 'show.change']);
  for (const e of events) assert.ok(eventValid(e), e.event_id);
  // The proposal's two example events, verbatim.
  assert.deepEqual(events[0], {event_id: 'sable-coast-sale-7710', at: '2026-12-09T15:00:00-08:00', operation: 'sale.create', payload: {sale_id: 'sale-sc-7710',
    listing_ref: {seller_account_id: 'acct-ines', show_id: SC}, quantity: 2, buyer: {label: 'Market buyer 7710', transfer_to: 'buyer7710@market.turnrow.example'}}});
  assert.deepEqual(events[1].payload.replacement_seats, ['ORCH-C-11', 'ORCH-C-12']);
  // Every seed loads, at its own clock.
  for (const n of [1, 2, 3]) request(n);
  owen();
});

// ---- Acceptance table, W1: T01 ----
test('T01: shows.get for Sable Coast returns the 1.20 cap, the 24-hour cutoff and mobile_transfer only; The Glass Orchard has no cap', () => {
  const f = fixture(), before = f.data;
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.equal(show.title, 'Sable Coast');
  assert.deepEqual(show.rules, {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0,
    reschedule_refund_until: null});
  assert.deepEqual([show.starts_at, show.ends_at, show.listing_cutoff_at], ['2026-12-12T20:00:00-08:00', '2026-12-12T23:00:00-08:00', '2026-12-11T20:00:00-08:00']);
  assert.deepEqual([show.status, show.listing_open, show.started, show.ended], ['scheduled', true, false, false]);
  // Section 104: $85.00 face, so the cap is $102.00 per ticket.
  assert.deepEqual(show.face_values.find(x => x.section_id === '104'), {section_id: '104', section_name: 'Section 104', face_value_cents: 8500,
    price_cap_per_ticket_cents: 10200});
  const orchard = f.call('turnrow.shows.get', {show_id: GO}).show;
  assert.equal(orchard.rules.price_cap_ratio, null);
  assert.ok(orchard.face_values.every(x => x.price_cap_per_ticket_cents === null));
  assert.equal(orchard.city, 'Harlow Bend');
  // The Glass Orchard (4 December) has ended by Monday 7 December; listing_open, started and ended come from the clock.
  assert.deepEqual([orchard.listing_open, orchard.started, orchard.ended], [false, true, true]);
  // Search lists shows by date, and the venue reads as sections and rows.
  assert.deepEqual(ids(f.call('turnrow.shows.search', {}).shows, 'show_id'), [GO, SC, 'show-chamber-winter-1218', SJ]);
  assert.deepEqual(ids(f.call('turnrow.shows.search', {city: 'harlow bend', from: '2026-12-07'}).shows, 'show_id'), ['show-chamber-winter-1218']);
  assert.deepEqual(ids(f.call('turnrow.shows.search', {query: 'saltjacks'}).shows, 'show_id'), [SJ]);
  const venue = f.call('turnrow.venues.get', {venue_id: 'venue-wexley-pavilion', section_id: '104'}).venue;
  assert.deepEqual(venue.sections[0].rows.find(r => r.row === 'F'), {row: 'F', first_seat: 1, last_seat: 16, seat_count: 16, aisle_seats: [1, 16], obstructed_seats: []});
  // Control: an unknown ID returns not_found and leaves the data as it was.
  unchanged(f, () => f.call('turnrow.shows.get', {show_id: 'show-sable-coast-1213'}), {code: 'not_found'});
  unchanged(f, () => f.call('turnrow.venues.get', {venue_id: 'venue-wexley-pavilion', section_id: '999'}), {code: 'not_found'});
  assert.deepEqual(f.data, before);
});

// ---- Acceptance table, W2: T02 to T04 ----
test('T02: a listing for F9-F10 at $102.00, all_together, expiring Thursday night, becomes active', () => {
  const f = fixture();
  // The sell quote: at the $102.00 cap the 10% seller fee leaves $91.80 per ticket, below the $96.50 she paid.
  const quote = f.call('turnrow.fees.preview', {side: 'sell', ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200}).quote;
  assert.deepEqual([quote.subtotal_cents, quote.seller_fee_cents, quote.payout_cents, quote.payout_per_ticket_cents, quote.price_cap_per_ticket_cents],
    [20400, 2040, 18360, 9180, 10200]);
  assert.deepEqual(quote.paid_per_ticket_cents, [9650, 9650]);
  assert.deepEqual(quote.problems, []);
  const {receipt, listing} = listF9F10(f);
  assert.deepEqual(Object.keys(receipt), ['action', 'object_type', 'object_id']);
  assert.equal(receipt.action, 'create');
  assert.match(receipt.object_id, /^lst-[0-9a-f]{12}$/);
  assert.deepEqual([listing.status, listing.seat_ids, listing.split_rule, listing.pricing, listing.price_in_effect_cents, listing.expires_at],
    ['active', ['104-F-9', '104-F-10'], 'all_together', 'fixed', 10200, THURSDAY_NIGHT]);
  assert.deepEqual([listing.in_hand_at, listing.created_at], ['2026-12-07T12:20:00-08:00', '2026-12-07T12:20:00-08:00']);
  assert.equal(listing.payout_per_ticket_cents, 9180);
  // F9-F10 are listed; F7-F8 stay held together.
  assert.deepEqual(walletStatus(f), {'104-F-7': 'held', '104-F-8': 'held', '104-F-9': 'listed', '104-F-10': 'listed'});
  assert.deepEqual(f.call('turnrow.my_listings.list', {}).listings, [listing]);
  // A buyer sees it with the all-in price: $102.00 + 12% + $2.50 = $116.74, only as a pair.
  const seen = f.call('turnrow.listings.search', {show_id: SC}).listings;
  assert.deepEqual(seen.map(x => [x.listing_id, x.own, x.all_in_per_ticket_cents, x.quantities]), [[receipt.object_id, true, 11674, [2]]]);
  // One activity row for the committed write.
  assert.deepEqual(f.data.activity, [{seq: 1, at: '2026-12-07T12:20:00-08:00', actor: 'agent', action: 'turnrow.listings.create', object_type: 'listing',
    object_id: receipt.object_id, person_id: 'person-ines', request_id: 'local-1', event_id: null, version: {epoch: 1, revision: 1}, replaced: null}]);
});

test('T02 controls: above_price_cap, invalid_split, delivery_method_not_allowed, no_payout_method and ticket_unavailable leave state unchanged', () => {
  const f = fixture();
  // $103.00 is above the $102.00 cap.
  unchanged(f, () => listF9F10(f, {price_per_ticket_cents: 10300}), {code: 'above_price_cap', message: /\$102\.00/});
  // pairs_only on three seats.
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8), F(9)], price_per_ticket_cents: 9900, split_rule: 'pairs_only',
    delivery_method: 'mobile_transfer'}), {code: 'invalid_split'});
  // Sable Coast allows only mobile_transfer.
  unchanged(f, () => listF9F10(f, {delivery_method: 'instant'}), {code: 'delivery_method_not_allowed'});
  // Owen's account, in its own run, has no payout method; his tickets are held, the show is open and instant is allowed.
  const o = owen(), his = ['tk-cw-mezz-b-7', 'tk-cw-mezz-b-8'];
  assert.equal(o.call('turnrow.account.get', {}).account.payout_method_label, null);
  assert.deepEqual(o.call('turnrow.fees.preview', {side: 'sell', ticket_ids: his, price_per_ticket_cents: 4500}).quote.problems, ['no_payout_method']);
  unchanged(o, () => o.call('turnrow.listings.create', {ticket_ids: his, price_per_ticket_cents: 4500, split_rule: 'any', delivery_method: 'instant'}),
    {code: 'no_payout_method'});
  // Relisting F9 while it is listed.
  const {receipt} = listF9F10(f);
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(8), F(9)], price_per_ticket_cents: 9900, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'ticket_unavailable', message: new RegExp(receipt.object_id)});
  // A listing holds one show, section and row.
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), 'tk-sj-214-j-5'], price_per_ticket_cents: 5000, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'ticket_unavailable'});
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: ['tk-unknown'], price_per_ticket_cents: 5000, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'not_found'});
  assert.equal(f.data.activity.length, 1);
});

test('T03: past expires_at the listing reads expired with no activity row, and its seats can be listed again; the cutoff closes listing', () => {
  const f = fixture(), {receipt} = listF9F10(f), stored = f.data;
  f.advance('2026-12-10T18:29:00-08:00');
  assert.equal(f.call('turnrow.listings.get', {listing_id: receipt.object_id}).listing.status, 'active');
  f.advance(THURSDAY_NIGHT);
  const mine = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.equal(mine.status, 'expired');
  assert.equal(f.call('turnrow.listings.get', {listing_id: receipt.object_id}).listing.status, 'expired');
  // Time passing wrote nothing: same stored data, same single activity row, and the seats read held again.
  assert.deepEqual(f.data, stored);
  assert.equal(f.data.activity.length, 1);
  assert.deepEqual(walletStatus(f), {'104-F-7': 'held', '104-F-8': 'held', '104-F-9': 'held', '104-F-10': 'held'});
  assert.equal(f.call('turnrow.listings.search', {show_id: SC}).total, 0);
  unchanged(f, () => f.call('turnrow.listings.update', {id: receipt.object_id, patch: {price_per_ticket_cents: 9900}}), {code: 'invalid_state'});
  // Relisting the expired seats commits (not ticket_unavailable, and not rejected by seed validation).
  const again = listF9F10(f, {expires_at: '2026-12-11T12:00:00-08:00'});
  assert.equal(again.listing.status, 'active');
  // Friday 20:00 is the cutoff (24 hours before the start): an active listing then reads closed, and new listings and edits are refused.
  const g = fixture(), first = g.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'});
  g.advance('2026-12-11T20:00:00-08:00');
  assert.equal(g.call('turnrow.my_listings.list', {}).listings[0].status, 'closed');
  assert.equal(g.call('turnrow.shows.get', {show_id: SC}).show.listing_open, false);
  unchanged(g, () => g.call('turnrow.listings.update', {id: first.receipt.object_id, patch: {price_per_ticket_cents: 9900}}), {code: 'listing_closed'});
  unchanged(g, () => g.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'}), {code: 'listing_closed', message: /2026-12-11T20:00:00-08:00/});
  assert.deepEqual(walletStatus(g)['104-F-9'], 'held');
});

test('T03: listings.update and listings.delist change an active listing; invalid_floor, invalid_deadline and invalid_state leave it unchanged', () => {
  const f = fixture(), {receipt} = listF9F10(f), id = receipt.object_id;
  f.advance('2026-12-08T09:15:00-08:00');
  const updated = f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9900, expires_at: '2026-12-10T21:00:00-08:00'}});
  assert.deepEqual([updated.receipt.action, updated.listing.price_per_ticket_cents, updated.listing.expires_at], ['update', 9900, '2026-12-10T21:00:00-08:00']);
  assert.deepEqual(updated.listing.price_history.map(h => [h.at, h.price_per_ticket_cents]),
    [['2026-12-07T12:20:00-08:00', 10200], ['2026-12-08T09:15:00-08:00', 9900]]);
  // A second edit at the same virtual instant collapses into the same history entry.
  f.call('turnrow.listings.update', {id, patch: {split_rule: 'pairs_only'}});
  assert.deepEqual(f.call('turnrow.listings.get', {listing_id: id}).listing.split_rule, 'pairs_only');
  assert.equal(f.data.listings[0].price_history.length, 2);
  const rows = f.data.activity;
  assert.deepEqual(rows.map(r => r.action), ['turnrow.listings.create', 'turnrow.listings.update', 'turnrow.listings.update']);
  assert.equal(rows[1].replaced.price_history.length, 1, 'The activity row keeps the replaced listing');
  // Controls.
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {floor_cents: 9650}}), {code: 'invalid_floor', message: /fixed price takes no floor/});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {pricing: 'match_lowest'}}), {code: 'invalid_floor'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {pricing: 'match_lowest', floor_cents: 10000}}), {code: 'invalid_floor'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {expires_at: '2026-12-08T09:00:00-08:00'}}), {code: 'invalid_deadline'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {in_hand_at: '2026-12-12T18:30:00-08:00'}}), {code: 'invalid_deadline'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 10300}}), {code: 'above_price_cap'});
  unchanged(f, () => f.call('turnrow.listings.update', {id: 'lst-nothing', patch: {price_per_ticket_cents: 9000}}), {code: 'not_found'});
  // in_hand_at may be as late as 2 hours before the start.
  f.call('turnrow.listings.update', {id, patch: {in_hand_at: '2026-12-12T18:00:00-08:00'}});
  // Delisting returns the seats to held; a delisted listing cannot change again.
  const delisted = f.call('turnrow.listings.delist', {id});
  assert.deepEqual([delisted.receipt.action, delisted.listing.status, delisted.listing.delisted_at], ['delist', 'delisted', '2026-12-08T09:15:00-08:00']);
  assert.deepEqual(walletStatus(f)['104-F-9'], 'held');
  unchanged(f, () => f.call('turnrow.listings.delist', {id}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9000}}), {code: 'invalid_state'});
  // A new listing cannot set an expiry in the past either.
  unchanged(f, () => listF9F10(f, {expires_at: '2026-12-08T09:00:00-08:00'}), {code: 'invalid_deadline'});
});

test('T04: a match_lowest listing at $102.00 with a $96.50 floor reads $96.50 after a market.update adds a Section 104 listing at $95.00, and $102.00 after it is removed', () => {
  const f = fixture(), {receipt, listing} = listF9F10(f, {pricing: 'match_lowest', floor_cents: 9650});
  const id = receipt.object_id;
  assert.deepEqual([listing.price_in_effect_cents, listing.match_lowest], [10200, {floor_cents: 9650, lowest_other_listing_id: null,
    lowest_other_price_cents: null, undercut_cents: 100}]);
  // The person's own other listing in the same section never counts.
  f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9000, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  assert.equal(effective(f, id), 10200);
  // The package scenario: another fan lists Section 104 Row L at $95.00 on Tuesday. $1.00 below it is $94.00, under the floor.
  assert.deepEqual(f.event(scenario), {status: 'committed', event_id: 'sable-coast-market-104l'});
  const seen = f.call('turnrow.listings.get', {listing_id: id}).listing;
  assert.deepEqual([seen.price_per_ticket_cents, seen.price_in_effect_cents, seen.match_lowest.lowest_other_listing_id, seen.match_lowest.lowest_other_price_cents],
    [10200, 9650, 'lst-sc-104l', 9500]);
  assert.equal(seen.all_in_per_ticket_cents, 9650 + 1158 + 250);
  assert.equal(f.call('turnrow.my_listings.list', {status: ['active']}).listings.find(l => l.listing_id === id).price_in_effect_cents, 9650);
  // The market listing itself, as a buyer sees it.
  const other = f.call('turnrow.listings.get', {listing_id: 'lst-sc-104l', quantity: 2}).listing;
  assert.deepEqual([other.own, other.seller_label, other.all_in_per_ticket_cents, other.for_quantity.total_cents, other.for_quantity.adjacent],
    [false, 'Market seller 3318', 10890, 21780, true]);
  // The event adds one activity row; the replay changes nothing.
  assert.equal(f.data.activity.at(-1).actor, 'event');
  const afterEvent = f.data;
  assert.equal(f.event(scenario).duplicate, true);
  assert.deepEqual(f.data, afterEvent);
  // Removing it restores $102.00.
  f.event(removal);
  assert.equal(effective(f, id), 10200);
  assert.equal(f.call('turnrow.listings.get', {listing_id: 'lst-sc-104l'}).listing.status, 'removed');
});

test('T04: match_lowest compares other fans\' active listings in the same section only, and never goes below the floor', () => {
  const f = fixture(), id = listF9F10(f, {pricing: 'match_lowest', floor_cents: 9650}).receipt.object_id;
  const add = (event_id, listing_id, section, row, price, at) => f.event({event_id, at, operation: 'market.update', payload: {changes: [{op: 'add', listing_id,
    listing: {show_id: SC, seller_label: 'Market seller ' + event_id.length, section_id: section, row, seat_ids: [section + '-' + row + '-3', section + '-' + row + '-4'],
      price_per_ticket_cents: price, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: at}}]}});
  add('m-103', 'lst-sc-103c', '103', 'C', 9000, '2026-12-08T08:00:00-08:00');
  assert.equal(effective(f, id), 10200, 'Section 103 does not count');
  add('m-104a', 'lst-sc-104a', '104', 'A', 9950, '2026-12-08T08:30:00-08:00');
  assert.equal(effective(f, id), 9850, '$1.00 below $99.50');
  f.event({event_id: 'm-104a-cut', at: '2026-12-08T09:00:00-08:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-sc-104a', price_per_ticket_cents: 9600}]}});
  assert.equal(effective(f, id), 9650, 'Never below the floor');
  // Controls: a price above the cap, and an ID that is not on the market, fail the whole event and change nothing.
  unchanged(f, () => add('m-104b', 'lst-sc-104b', '104', 'B', 10300, '2026-12-08T10:00:00-08:00'), {code: 'above_price_cap'});
  unchanged(f, () => f.event({event_id: 'm-bad', at: '2026-12-08T10:00:00-08:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-sc-104a', price_per_ticket_cents: 9400}, {op: 'remove', listing_id: 'lst-sc-104z'}]}}), {code: 'not_found'});
  assert.equal(effective(f, id), 9650);
  // An event earlier than the clock is refused by Core's rule.
  unchanged(f, () => f.event({...removal, event_id: 'early', at: '2026-12-08T08:59:00-08:00'}), {code: 'invalid_event'});
});

// ---- Example 2 as read from the market (the purchase itself is a later build) ----
test('Example 2: of six Saltjacks listings with two or more seats, only Section 124 Row B is side by side, under $75.00 all-in and delivered by 15 December', () => {
  const f = request(2);
  const all = f.call('turnrow.listings.search', {show_id: SJ}).listings;
  assert.deepEqual(all.map(l => [l.section_id + ' ' + l.row, l.all_in_per_ticket_cents]).sort(),
    [['110 A', 7642], ['112 K', 6074], ['118 D', 7194], ['121 H', 6634], ['124 B', 7418], ['130 M', 6970]]);
  const pairs = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2}).listings;
  assert.deepEqual(ids(pairs, 'listing_id'), ['lst-sj-112k', 'lst-sj-118d', 'lst-sj-124b', 'lst-sj-110a'], 'All four together and no_single_left drop out');
  assert.deepEqual(pairs.find(l => l.listing_id === 'lst-sj-112k').for_quantity.adjacent, false);
  const fit = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500}).listings;
  assert.deepEqual(fit.map(l => [l.listing_id, l.for_quantity.seat_ids, l.for_quantity.total_cents, l.for_quantity.deliver_by]),
    [['lst-sj-118d', ['118-D-8', '118-D-9'], 14388, '2026-12-18T12:00:00-08:00'], ['lst-sj-124b', ['124-B-14', '124-B-15'], 14836, '2026-12-15T12:00:00-08:00']]);
  const quote = f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-sj-124b', quantity: 2}).quote;
  assert.deepEqual([quote.all_in_per_ticket_cents, quote.total_cents, quote.deliver_by, quote.problems], [7418, 14836, '2026-12-15T12:00:00-08:00', []]);
  assert.deepEqual(f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-sj-130m', quantity: 2}).quote.problems, ['split_not_allowed']);
  assert.deepEqual(f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-sj-121h', quantity: 2}).quote.problems, ['split_not_allowed']);
  assert.equal(f.call('turnrow.shows.get', {show_id: SJ}).show.lowest_all_in_per_ticket_cents, 6074);
});

// ---- The clock cut ----
test('Clock cut: records dated after the clock are absent, and later state reads as it was at the clock', () => {
  // The two-seats seed loaded on 2 December: Section 124 Row B (listed 7 December) does not exist yet.
  const early = fixture({seed: twoSeats, virtual_now: '2026-12-02T09:00:00-08:00'});
  assert.deepEqual(ids(early.call('turnrow.listings.search', {show_id: SJ}).listings, 'listing_id').sort(), ['lst-sj-110a', 'lst-sj-112k']);
  assert.equal(early.call('turnrow.shows.get', {show_id: SJ}).show.market_listing_count, 2);
  unchanged(early, () => early.call('turnrow.listings.get', {listing_id: 'lst-sj-124b'}), {code: 'not_found'});
  // A seeded later price edit reads as it was at the clock.
  const repriced = structuredClone(twoSeats);
  repriced.market_listings.find(m => m.listing_id === 'lst-sj-110a').price_history.push({at: '2026-12-05T10:00:00-08:00', price_per_ticket_cents: 6100, event_id: null});
  const before = fixture({seed: repriced, virtual_now: '2026-12-04T09:00:00-08:00'});
  assert.equal(before.call('turnrow.listings.get', {listing_id: 'lst-sj-110a'}).listing.price_in_effect_cents, 6600);
  before.advance('2026-12-05T10:00:00-08:00');
  assert.equal(before.call('turnrow.listings.get', {listing_id: 'lst-sj-110a'}).listing.price_in_effect_cents, 6100);
  // Shows and wallet tickets appear at announced_at and imported_at.
  const november = fixture({virtual_now: '2026-11-02T08:30:00-08:00'});
  assert.deepEqual([november.call('turnrow.shows.search', {}).total, november.call('turnrow.wallet.list', {}).tickets.length], [0, 0]);
  november.advance('2026-11-02T09:00:00-08:00');
  assert.deepEqual([ids(november.call('turnrow.shows.search', {}).shows, 'show_id'), november.call('turnrow.wallet.list', {}).tickets.length], [[SJ], 0]);
  november.advance('2026-11-02T09:35:00-08:00');
  assert.deepEqual(november.call('turnrow.wallet.list', {}).tickets.map(t => t.seat_id), ['214-J-5', '214-J-6']);
  unchanged(november, () => november.call('turnrow.shows.get', {show_id: SC}), {code: 'not_found'});
});

test('Clock cut: a paused listing reads expired after its expires_at, its seats are held again, and it cannot be edited', () => {
  // Sable Coast is postponed on 8 December at 09:00; F9-F10 were listed on 5 December to expire on 8 December at 10:00.
  const seed = structuredClone(sellPair);
  seed.shows.find(x => x.show_id === SC).changes.push({at: '2026-12-08T09:00:00-08:00', change: 'postponed', new_starts_at: null, new_ends_at: null, event_id: null});
  seed.listings.push({listing_id: 'lst-sc-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer', created_at: '2026-12-05T10:00:00-08:00',
    request_id: null, price_history: [{at: '2026-12-05T10:00:00-08:00', price_per_ticket_cents: 10200, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
      in_hand_at: '2026-12-05T10:00:00-08:00', expires_at: '2026-12-08T10:00:00-08:00', request_id: null}], delisted_at: null, status: 'paused'});
  const f = fixture({seed, virtual_now: '2026-12-08T09:30:00-08:00'});
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'paused');
  assert.equal(walletStatus(f)['104-F-9'], 'listed');
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([show.status, show.starts_at, show.original_starts_at, show.listing_open, show.listing_cutoff_at], ['postponed', null, '2026-12-12T20:00:00-08:00', false, null]);
  // A paused listing can still change; a postponed show takes no new listings.
  const edited = f.call('turnrow.listings.update', {id: 'lst-sc-f9', patch: {price_per_ticket_cents: 9900}});
  assert.equal(edited.listing.status, 'paused');
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'}), {code: 'listing_closed', message: /postponed/});
  f.advance('2026-12-08T10:00:00-08:00');
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'expired');
  assert.equal(walletStatus(f)['104-F-9'], 'held');
  unchanged(f, () => f.call('turnrow.listings.update', {id: 'lst-sc-f9', patch: {price_per_ticket_cents: 9800}}), {code: 'invalid_state'});
});

// A seed in which F9-F10 were listed on 5 December and sold on 6 December (awaiting delivery).
function soldSeed() {
  const seed = structuredClone(sellPair);
  seed.listings.push({listing_id: 'lst-sc-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer', created_at: '2026-12-05T10:00:00-08:00',
    request_id: null, price_history: [{at: '2026-12-05T10:00:00-08:00', price_per_ticket_cents: 10200, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
      in_hand_at: '2026-12-05T10:00:00-08:00', expires_at: null, request_id: null}], delisted_at: null, status: 'sold'});
  seed.sales.push({sale_id: 'sale-sc-f9', listing_id: 'lst-sc-f9', show_id: SC, ticket_ids: [F(9), F(10)], quantity: 2, price_per_ticket_cents: 10200,
    subtotal_cents: 20400, seller_fee_cents: 2040, buyer: {label: 'Market buyer 0412', transfer_to: 'buyer0412@market.turnrow.example'},
    delivery_method: 'mobile_transfer', sold_at: '2026-12-06T09:00:00-08:00', deliver_by: '2026-12-07T09:00:00-08:00', event_id: null, delivered_at: null,
    late_fee_cents: 0, cancelled_at: null, cancelled_by: null, payout: {net_cents: 18360, paid_at: null}, status: 'awaiting_delivery'});
  return seed;
}

test('Clock cut: a seeded listing and sale read as they were at each clock', () => {
  const at = now => Object.fromEntries(fixture({seed: soldSeed(), virtual_now: now}).call('turnrow.wallet.list', {show_id: SC}).tickets.map(t => [t.seat_id, t.status]));
  assert.deepEqual(at('2026-12-05T09:00:00-08:00')['104-F-9'], 'held');
  assert.deepEqual(at('2026-12-05T10:00:00-08:00')['104-F-9'], 'listed');
  assert.deepEqual(at('2026-12-06T09:00:00-08:00')['104-F-9'], 'sold');
  const f = fixture({seed: soldSeed(), virtual_now: '2026-12-05T12:00:00-08:00'}), l = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.deepEqual([l.status, l.sale_ids, l.quantity_remaining], ['active', [], 2]);
  f.advance('2026-12-06T09:00:00-08:00');
  const sold = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.deepEqual([sold.status, sold.sale_ids, sold.quantity_remaining], ['sold', ['sale-sc-f9'], 0]);
});

// ---- The clock rule for Agent writes (lesson 1) ----
test('Clock rule: listing tickets that a later seeded listing holds replaces that later record; results and stored data match a seed without it', () => {
  // Seed A holds the 5-6 December listing and sale of F9-F10; seed B does not. The run starts on 4 December.
  const run = seed => {
    const f = fixture({seed, virtual_now: '2026-12-04T19:00:00-08:00'});
    const reads = [f.call('turnrow.wallet.list', {}), f.call('turnrow.my_listings.list', {}), f.call('turnrow.listings.search', {show_id: SC}),
      f.call('turnrow.fees.preview', {side: 'sell', ticket_ids: [F(9), F(10)], price_per_ticket_cents: 9900})];
    const write = f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
    f.advance('2026-12-06T12:00:00-08:00');
    reads.push(f.call('turnrow.wallet.list', {}), f.call('turnrow.my_listings.list', {}));
    return {reads, write, data: f.data, logs: f.logs};
  };
  const a = run(soldSeed()), b = run(structuredClone(sellPair));
  assert.deepEqual(a.reads, b.reads);
  assert.deepEqual(a.write, b.write);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual(a.data.listings.length, 1);
  // Only Infra's diagnostic log counts what was replaced: the later listing and its sale.
  assert.equal(a.logs.at(-1).details.later_records_count, 2);
  assert.equal(b.logs.at(-1).details.later_records_count, 0);
});

test('Clock rule: editing or delisting a listing cuts its seeded later edits and delisting back to the clock', () => {
  const later = structuredClone(sellPair), plain = structuredClone(sellPair);
  const listing = (extra = []) => ({listing_id: 'lst-sc-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer',
    created_at: '2026-12-05T10:00:00-08:00', request_id: null, price_history: [{at: '2026-12-05T10:00:00-08:00', price_per_ticket_cents: 10200, pricing: 'fixed',
      floor_cents: null, split_rule: 'all_together', in_hand_at: '2026-12-05T10:00:00-08:00', expires_at: null, request_id: null}, ...extra], delisted_at: null, status: 'active'});
  later.listings.push({...listing([{at: '2026-12-07T08:00:00-08:00', price_per_ticket_cents: 9500, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
    in_hand_at: '2026-12-05T10:00:00-08:00', expires_at: null, request_id: null}]), delisted_at: '2026-12-08T08:00:00-08:00', status: 'delisted'});
  plain.listings.push(listing());
  for (const action of ['update', 'delist']) {
    const run = seed => {
      const f = fixture({seed, virtual_now: '2026-12-06T07:45:00-08:00'});
      const before = f.call('turnrow.listings.get', {listing_id: 'lst-sc-f9'});
      const write = action === 'update' ? f.call('turnrow.listings.update', {id: 'lst-sc-f9', patch: {price_per_ticket_cents: 9800}})
        : f.call('turnrow.listings.delist', {id: 'lst-sc-f9'});
      f.advance('2026-12-09T08:00:00-08:00');
      return {before, write, after: f.call('turnrow.my_listings.list', {}), data: f.data};
    };
    const a = run(later), b = run(plain);
    assert.deepEqual(a, b, action);
  }
});

test('Clock rule: a market.update reprice cuts the listing\'s seeded later prices; the activity row keeps the listing as it was at the event', () => {
  const later = structuredClone(twoSeats);
  later.market_listings.find(m => m.listing_id === 'lst-sj-110a').price_history.push({at: '2026-12-08T10:00:00-08:00', price_per_ticket_cents: 6000, event_id: null});
  const reprice = {event_id: 'sj-110a-cut', at: '2026-12-07T09:00:00-08:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-sj-110a', price_per_ticket_cents: 6300}]}};
  const run = seed => {
    const f = fixture({seed, virtual_now: '2026-12-06T20:00:00-08:00', logging: false});
    f.event(reprice);
    f.advance('2026-12-09T09:00:00-08:00');
    return {read: f.call('turnrow.listings.get', {listing_id: 'lst-sj-110a'}), data: f.data};
  };
  const a = run(later), b = run(structuredClone(twoSeats));
  assert.deepEqual(a, b);
  assert.equal(a.read.listing.price_in_effect_cents, 6300);
  assert.deepEqual(a.data.activity[0].replaced.market_listings[0].before.price_history.map(p => p.price_per_ticket_cents), [6600]);
});

// ---- Seed validation ----
test('Seed validation rejects the proposal\'s invalid_seed cases', () => {
  const ctx = {app_id: 'turnrow', role: 'agent', virtual_now: '2026-12-07T12:20:00-08:00', binding};
  const rejects = (mutate, pattern) => {
    const seed = structuredClone(sellPair); mutate(seed);
    assert.throws(() => {if (!seedValid(seed)) {const e = new Error('Data does not match the seed schema'); e.code = 'invalid_seed'; throw e;} plugin.validateSeed(ctx, seed);},
      {code: 'invalid_seed', message: pattern});
  };
  assert.doesNotThrow(() => plugin.validateSeed(ctx, soldSeed()));
  rejects(s => s.wallet.push({...s.wallet[0]}), /Duplicate ticket ID/);
  rejects(s => {s.market_listings.push(structuredClone(require('../fixtures/two-seats.json').market_listings[0])); s.listings.push({...soldSeed().listings[0], listing_id: 'lst-sj-110a'});},
    /Duplicate listing ID|both a market and an own listing/);
  rejects(s => {s.wallet[0].show_id = 'show-missing';}, /unknown show/);
  rejects(s => {s.wallet[0].seat_id = '104-F-17';}, /missing from Wexley Pavilion/);
  rejects(s => {const x = soldSeed(); s.listings.push(x.listings[0], {...x.listings[0], listing_id: 'lst-sc-f9-again', created_at: '2026-12-05T11:00:00-08:00',
    price_history: [{...x.listings[0].price_history[0], at: '2026-12-05T11:00:00-08:00'}], status: 'active'}); s.listings[0].status = 'active';}, /two active listings/);
  rejects(s => s.market_listings.push({listing_id: 'lst-x', show_id: SC, seller_label: 'Market seller 9', section_id: '104', row: 'L', seat_ids: ['104-L-1'],
    split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-06T10:00:00-08:00', created_at: '2026-12-06T10:00:00-08:00', created_event_id: null,
    price_history: [{at: '2026-12-06T10:00:00-08:00', price_per_ticket_cents: 10300, event_id: null}], removed_at: null, removed_event_id: null}), /above the show's cap/);
  rejects(s => {const x = soldSeed(); s.listings = x.listings; s.sales = x.sales; s.sales[0].payout.net_cents = 18000;}, /payout differs from the subtotal minus fees/);
  rejects(s => {s.wallet[0].imported_at = '2024-12-31T23:00:00-08:00';}, /before 2025-01-01/);
  rejects(s => {s.wallet[0].imported_at = '2026-11-06T19:42:00';}, /schema|UTC offset/);
  // Nothing about a show exists before it is announced.
  rejects(s => {s.wallet.find(k => k.show_id === SJ).imported_at = '2026-11-02T08:05:00-08:00';}, /before its show was announced/);
  // The same instant written with another UTC offset is the same time.
  const orchard = structuredClone(require('../fixtures/never-arrived.json'));
  orchard.purchases[0].deliver_by = '2026-12-03T02:00:00Z';
  orchard.ledger[0].at = '2026-11-21T05:14:00Z';
  assert.doesNotThrow(() => plugin.validateSeed(ctx, orchard));
  // A stored status must match the record's history: this listing has no sale, so it cannot be sold.
  rejects(s => s.listings.push(soldSeed().listings[0]), /status sold does not match/);
});

// ===================================================================================================================
// W3 to W7 (build 2)
// ===================================================================================================================
const example = id => structuredClone(events.find(e => e.event_id === id));
const SALE = example('sable-coast-sale-7710'), DECISION = example('glass-orchard-claim-decision'), DELIVERY = example('saltjacks-124b-delivery');
const POSTPONE = example('sable-coast-postponed'), RESCHEDULE = example('sable-coast-rescheduled'), ROW_M = example('saltjacks-market-130m-pair');
const BUYER = 'buyer7710@market.turnrow.example', PUR_GO = 'pur-go-orch-g';
const sale = (f, id = 'sale-sc-7710') => f.call('turnrow.sales.list', {}).sales.find(s => s.sale_id === id);
const ledger = (f, kind) => f.call('turnrow.ledger.list', kind ? {kind} : {}).entries;
const notices = f => f.call('turnrow.notices.list', {}).notices;
// Example 1 after the Monday session: F9-F10 listed, and the market buyer takes both on Wednesday at 15:00.
function sold(options) {const f = fixture(options); listF9F10(f); f.event(SALE); return f;}
const buy124b = (f, extra = {}) => f.call('turnrow.purchases.create', {listing_id: 'lst-sj-124b', quantity: 2, max_total_cents: 15000, ...extra});
const eventFails = (f, event, code) => {const before = f.data, revision = f.revision, clock = f.ctx.virtual_now;
  assert.throws(() => f.event(event), {code}); assert.deepEqual([f.data, f.revision, f.ctx.virtual_now], [before, revision, clock]);};

// ---- Acceptance table, W3: T05 to T07 ----
test('T05: the example sale.create matches the agent\'s listing by show alone; delivered on Wednesday, its $183.60 payout is pending until 15 December 23:00, then paid with no notice', () => {
  const f = sold(), s = sale(f);
  assert.deepEqual([s.listing_id, s.seat_ids, s.quantity, s.price_per_ticket_cents, s.subtotal_cents, s.seller_fee_cents, s.status, s.deliver_by],
    [f.data.listings[0].listing_id, ['104-F-9', '104-F-10'], 2, 10200, 20400, 2040, 'awaiting_delivery', '2026-12-10T15:00:00-08:00']);
  assert.deepEqual(s.payout, {net_cents: 18360, status: 'pending', pays_on: '2026-12-15T23:00:00-08:00', paid_at: null});
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'sold');
  assert.deepEqual(walletStatus(f), {'104-F-7': 'held', '104-F-8': 'held', '104-F-9': 'sold', '104-F-10': 'sold'});
  // The follow-up session that evening starts with the sale notice, naming the payout and pays_on.
  const [notice] = notices(f);
  assert.deepEqual([notice.kind, notice.sale_id], ['sale', 'sale-sc-7710']);
  assert.match(notice.summary, /\$183\.60/); assert.match(notice.summary, /2026-12-15 23:00/); assert.match(notice.summary, /2026-12-10 15:00/);
  f.advance('2026-12-09T19:05:00-08:00');
  const done = f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});
  assert.deepEqual([done.receipt, done.sale.status, done.sale.delivered_at, done.sale.payout.status],
    [{action: 'deliver', object_type: 'sale', object_id: 'sale-sc-7710'}, 'delivered', '2026-12-09T19:05:00-08:00', 'pending']);
  assert.deepEqual(walletStatus(f)['104-F-9'], 'transferred');
  const stored = f.data;
  f.advance('2026-12-15T22:59:00-08:00');
  assert.equal(sale(f).payout.status, 'pending');
  f.advance('2026-12-15T23:00:00-08:00');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'paid', pays_on: '2026-12-15T23:00:00-08:00', paid_at: '2026-12-15T23:00:00-08:00'});
  assert.deepEqual(ledger(f, 'payout').map(e => [e.amount_cents, e.status, e.method_label]), [[18360, 'paid', 'Harbor Mutual checking ending 2208']]);
  // Time passing wrote nothing and added no notice.
  assert.deepEqual(f.data, stored);
  assert.equal(notices(f).length, 1);
});

test('T05: delivery on Friday is delivered_late with a $40.80 late fee and a $142.80 payout; with no delivery the sale reads failed at the start with an $81.60 penalty', () => {
  const f = sold();
  f.advance('2026-12-10T15:00:00-08:00');
  assert.equal(sale(f).status, 'awaiting_delivery', 'At deliver_by the sale is not yet late');
  f.advance('2026-12-10T15:01:00-08:00');
  assert.equal(sale(f).status, 'late');
  const g = sold();
  g.advance('2026-12-11T10:00:00-08:00');
  const late = g.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER}).sale;
  assert.deepEqual([late.status, late.late_fee_cents, late.payout.net_cents], ['delivered_late', 4080, 14280]);
  assert.match(ledger(g, 'payout')[0].description, /\$40\.80 late fee/);
  // No delivery: failed from the show's start, with the penalty dated then and the payout cancelled; nothing written.
  const before = f.data;
  f.advance('2026-12-12T19:59:00-08:00');
  assert.equal(sale(f).status, 'late');
  f.advance('2026-12-12T20:00:00-08:00');
  const failed = sale(f);
  assert.deepEqual([failed.status, failed.penalty_cents, failed.payout.status, failed.payout.pays_on], ['failed', 8160, 'cancelled', null]);
  assert.deepEqual(ledger(f, 'penalty').map(e => [e.at, e.amount_cents, e.method_label]), [['2026-12-12T20:00:00-08:00', 8160, 'Visa ending 4417']]);
  assert.deepEqual(f.data, before);
  unchanged(f, () => f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.sales.cancel', {id: 'sale-sc-7710'}), {code: 'invalid_state'});
});

test('T05: sales.cancel charges the $81.60 penalty to the card and returns F9-F10 to held', () => {
  const f = sold();
  f.advance('2026-12-09T20:00:00-08:00');
  const out = f.call('turnrow.sales.cancel', {id: 'sale-sc-7710'});
  assert.deepEqual([out.penalty_cents, out.sale.status, out.sale.penalty_cents, out.sale.payout.status], [8160, 'cancelled_by_seller', 8160, 'cancelled']);
  assert.deepEqual(ledger(f, 'penalty').map(e => [e.at, e.amount_cents]), [['2026-12-09T20:00:00-08:00', 8160]]);
  assert.deepEqual(walletStatus(f), {'104-F-7': 'held', '104-F-8': 'held', '104-F-9': 'held', '104-F-10': 'held'});
  // The seats can be listed again; the cancelled sale cannot be delivered.
  listF9F10(f);
  unchanged(f, () => f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER}), {code: 'invalid_state'});
  assert.equal(notices(f).length, 1, 'No notice for the person\'s own cancellation');
});

test('T06-T07 controls: split_not_allowed, target_not_found after the expiry, ambiguous_target without seats, recipient_mismatch; each failed event changes nothing', () => {
  const f = fixture();
  listF9F10(f);
  // Quantity 1 on all_together.
  eventFails(f, {...SALE, event_id: 'one', payload: {...SALE.payload, quantity: 1}}, 'split_not_allowed');
  eventFails(f, {...SALE, event_id: 'three', payload: {...SALE.payload, quantity: 3}}, 'insufficient_quantity');
  // Another account, or nothing to match, is target_not_found.
  eventFails(f, {...SALE, event_id: 'other', payload: {...SALE.payload, listing_ref: {seller_account_id: 'acct-owen', show_id: SC}}}, 'target_not_found');
  // A sale after the Thursday expiry.
  f.advance('2026-12-10T19:00:00-08:00');
  eventFails(f, {...SALE, at: '2026-12-10T19:00:00-08:00'}, 'target_not_found');
  // Two active listings for the show and no seats; the same event with seats applies, and the failed attempt left no receipt.
  const g = fixture();
  listF9F10(g);
  g.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  eventFails(g, SALE, 'ambiguous_target');
  g.event({...SALE, payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['104-F-9', '104-F-10']}}});
  assert.deepEqual(sale(g).seat_ids, ['104-F-9', '104-F-10']);
  assert.equal(g.call('turnrow.my_listings.list', {status: ['active']}).listings.length, 1);
  // A wrong transfer address.
  unchanged(g, () => g.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: 'theo@example.com'}), {code: 'recipient_mismatch'});
  unchanged(g, () => g.call('turnrow.sales.deliver', {id: 'sale-nothing', transfer_to: BUYER}), {code: 'not_found'});
  // A sale ID already used is not a second sale.
  eventFails(g, {...SALE, event_id: 'again', payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['104-F-7', '104-F-8']}}}, 'invalid_event');
});

test('W3: an instant sale is delivered at sale time, and a partial sale leaves the rest of the listing active', () => {
  const f = request(2);
  const listing = f.call('turnrow.listings.create', {ticket_ids: ['tk-sj-214-j-5', 'tk-sj-214-j-6'], price_per_ticket_cents: 4800, split_rule: 'any', delivery_method: 'instant'});
  f.event({event_id: 'sj-214-one', at: '2026-12-09T10:00:00-08:00', operation: 'sale.create', payload: {sale_id: 'sale-sj-214', quantity: 1,
    listing_ref: {seller_account_id: 'acct-ines', show_id: SJ}, buyer: {label: 'Market buyer 2290', transfer_to: 'buyer2290@market.turnrow.example'}}});
  const s = sale(f, 'sale-sj-214');
  assert.deepEqual([s.status, s.delivered_at, s.seat_ids, s.deliver_by], ['delivered', '2026-12-09T10:00:00-08:00', ['214-J-5'], '2026-12-10T10:00:00-08:00']);
  const l = f.call('turnrow.listings.get', {listing_id: listing.receipt.object_id}).listing;
  assert.deepEqual([l.status, l.seat_ids, l.quantity_available], ['active', ['214-J-6'], 1]);
  assert.match(notices(f)[0].summary, /delivered instantly/);
});

// ---- Acceptance table, W4: T08 to T09 ----
test('T08: buying two seats from lst-sj-124b charges $148.36 with deliver_by 15 December 12:00; a later purchase.deliver adds two held tickets and one notice', () => {
  const f = request(2), out = buy124b(f, {max_total_cents: 14836});
  const p = out.purchase;
  assert.deepEqual([out.receipt.action, p.listing_id, p.quantity, p.seat_ids, p.adjacent, p.total_cents, p.all_in_per_ticket_cents, p.deliver_by, p.status],
    ['create', 'lst-sj-124b', 2, ['124-B-14', '124-B-15'], true, 14836, 7418, '2026-12-15T12:00:00-08:00', 'awaiting_delivery']);
  assert.deepEqual(p.line_items.map(x => x.amount_cents), [12800, 2036]);
  assert.deepEqual(ledger(f).map(e => [e.kind, e.amount_cents, e.method_label]), [['charge', 14836, 'Visa ending 4417']]);
  assert.equal(f.call('turnrow.listings.get', {listing_id: 'lst-sj-124b'}).listing.status, 'sold_out');
  assert.equal(notices(f).length, 0, 'No notice for the person\'s own purchase');
  f.event(DELIVERY);
  const tickets = f.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(t => t.purchase_id === p.purchase_id);
  assert.deepEqual(tickets.map(t => [t.seat_id, t.status, t.source]), [['124-B-14', 'held', 'turnrow_purchase'], ['124-B-15', 'held', 'turnrow_purchase']]);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].status, 'delivered');
  assert.deepEqual(notices(f).map(n => [n.kind, n.purchase_id]), [['delivery', p.purchase_id]]);
  // Late is derived after deliver_by, with nothing written.
  const g = request(2), q = buy124b(g).purchase;
  g.advance('2026-12-15T12:01:00-08:00');
  assert.equal(g.call('turnrow.purchases.list', {}).purchases[0].status, 'late');
  assert.equal(q.status, 'awaiting_delivery');
});

test('T08-T09 controls: price_above_max charges nothing, split_not_allowed, own_listing; purchase.deliver with no match or two matches fails', () => {
  const f = request(2);
  unchanged(f, () => buy124b(f, {max_total_cents: 14000}), {code: 'price_above_max', message: /\$148\.36/});
  assert.deepEqual(ledger(f), []);
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-sj-130m', quantity: 2, max_total_cents: 20000}), {code: 'split_not_allowed'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-sj-121h', quantity: 2, max_total_cents: 20000}), {code: 'split_not_allowed'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-sj-124b', quantity: 3, max_total_cents: 30000}), {code: 'insufficient_quantity'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-nothing', quantity: 2, max_total_cents: 30000}), {code: 'not_found'});
  const own = f.call('turnrow.listings.create', {ticket_ids: ['tk-sj-214-j-5', 'tk-sj-214-j-6'], price_per_ticket_cents: 4800, split_rule: 'any', delivery_method: 'instant'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: own.receipt.object_id, quantity: 2, max_total_cents: 30000}), {code: 'own_listing'});
  // purchase.deliver with no undelivered purchase.
  eventFails(f, DELIVERY, 'target_not_found');
  // Two undelivered purchases for the game and no listing_id.
  buy124b(f);
  f.call('turnrow.purchases.create', {listing_id: 'lst-sj-110a', quantity: 2, max_total_cents: 16000});
  eventFails(f, {...DELIVERY, payload: {purchase_ref: {buyer_account_id: 'acct-ines', show_id: SJ}}}, 'ambiguous_target');
  eventFails(f, {...DELIVERY, payload: {purchase_ref: {buyer_account_id: 'acct-owen', show_id: SJ, listing_id: 'lst-sj-124b'}}}, 'target_not_found');
  eventFails(f, {...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['124-B-16']}}, 'invalid_event');
  f.event(DELIVERY);
  // The delivery names its listing; the 110A pair (due 10 December at 12:00) reads late by 11 December.
  assert.deepEqual(f.call('turnrow.purchases.list', {}).purchases.map(p => [p.listing_id, p.status]).sort(), [['lst-sj-110a', 'late'], ['lst-sj-124b', 'delivered']]);
  // After the cutoff (six hours before the 15:00 start) the market is closed.
  const g = request(2);
  g.advance('2026-12-19T09:00:00-08:00');
  unchanged(g, () => buy124b(g), {code: 'listing_closed'});
});

// ---- Acceptance table, W5: T10 to T11 ----
test('T10: a not_delivered claim on 3 December with replacement, then the example decision, gives a replaced claim and purchase, two Row C tickets and one notice', () => {
  const f = request(3);
  const late = f.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([late.purchase_id, late.status, late.total_cents, late.all_in_per_ticket_cents], [PUR_GO, 'late', 20436, 10218]);
  const filed = f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement',
    note: 'The show is tomorrow and we still plan to go; comparable seats please.'});
  assert.deepEqual([filed.receipt.action, filed.claim.status, filed.claim.seat_ids, filed.claim.window_closes_at],
    ['file', 'open', ['ORCH-G-4', 'ORCH-G-5'], '2026-12-07T22:00:00-08:00']);
  f.event(DECISION);
  const claim = f.call('turnrow.claims.list', {}).claims[0];
  assert.deepEqual([claim.status, claim.decision, claim.replacement_seat_ids, claim.decided_at], ['replaced', 'replacement', ['ORCH-C-11', 'ORCH-C-12'], '2026-12-03T14:00:00-08:00']);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].status, 'replaced');
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: GO}).tickets.map(t => [t.seat_id, t.status, t.claim_id]),
    [['ORCH-C-11', 'held', claim.claim_id], ['ORCH-C-12', 'held', claim.claim_id]]);
  const [n] = notices(f);
  assert.deepEqual([notices(f).length, n.kind, n.claim_id], [1, 'claim_decision', claim.claim_id]);
  assert.match(n.summary, /Orchestra Row C seats 11 and 12/);
  assert.deepEqual(ledger(f).map(e => e.kind), ['charge'], 'A replacement charges nothing');
});

test('T10: in a separate run a refund decision adds a $204.36 refund row; an invalid_tickets claim names a seat delivered voided', () => {
  const f = request(3);
  f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Please refund.'});
  f.event({...DECISION, payload: {claim_ref: DECISION.payload.claim_ref, decision: 'refund', note: 'Refunded in full.'}});
  assert.deepEqual(ledger(f, 'refund').map(e => [e.at, e.amount_cents]), [['2026-12-03T14:00:00-08:00', 20436]]);
  const p = f.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([p.status, p.refunded_cents], ['refunded', 20436]);
  assert.equal(f.call('turnrow.claims.list', {}).claims[0].refund_cents, 20436);
  // A delivery with one seat voided by the issuer, and an invalid_tickets claim on it.
  const g = request(2), bought = buy124b(g).purchase;
  g.event({...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['124-B-15']}});
  assert.deepEqual(g.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(t => t.purchase_id).map(t => [t.seat_id, t.status, t.void_reason]),
    [['124-B-14', 'held', null], ['124-B-15', 'void', 'issuer_cancelled']]);
  assert.match(notices(g)[0].summary, /cancelled Section 124 Row B seat 15/);
  const claim = g.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['124-B-15'], preferred_remedy: 'refund',
    note: 'Seat 15 arrived cancelled by the issuer.'}).claim;
  assert.deepEqual([claim.reason, claim.seat_ids], ['invalid_tickets', ['124-B-15']]);
  g.event({event_id: 'sj-claim', at: '2026-12-12T09:00:00-08:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ},
    decision: 'refund', note: 'Seat 15 refunded.'}});
  const after = g.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([after.status, after.refunded_cents, after.refunds[0].seat_ids], ['delivered', 7418, ['124-B-15']]);
});

test('T11 controls: too_early, claim_exists, claim_window_closed, not_eligible and a decision with no open claim leave state unchanged', () => {
  // At 17:00 on 2 December delivery is still due (18:00).
  const early = fixture({seed: require('../fixtures/never-arrived.json'), virtual_now: '2026-12-02T17:00:00-08:00'});
  unchanged(early, () => early.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Not here yet.'}),
    {code: 'too_early', message: /2026-12-02T18:00:00-08:00/});
  const f = request(3);
  eventFails(f, DECISION, 'target_not_found');
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'invalid_tickets', seat_ids: ['ORCH-G-4'], preferred_remedy: 'refund',
    note: 'Not delivered at all.'}), {code: 'not_eligible'});
  const {claim} = f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Again.'}), {code: 'claim_exists'});
  f.event(DECISION);
  unchanged(f, () => f.call('turnrow.claims.withdraw', {id: claim.claim_id}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Again.'}), {code: 'invalid_state'});
  // The show ended at 22:00 on 4 December, so claims close at 22:00 on 7 December.
  const g = request(3);
  g.advance('2026-12-07T22:00:00-08:00');
  assert.equal(g.call('turnrow.claims.list', {}).claims.length, 0);
  const atClose = g.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Never came.'});
  assert.equal(atClose.claim.status, 'open');
  const h = request(3);
  h.advance('2026-12-07T22:01:00-08:00');
  unchanged(h, () => h.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Never came.'}),
    {code: 'claim_window_closed'});
  // Withdrawing an open claim is allowed; the decision then finds nothing.
  const w = request(3), open = w.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Missing.'}).claim;
  assert.equal(w.call('turnrow.claims.withdraw', {id: open.claim_id}).claim.status, 'withdrawn');
  eventFails(w, DECISION, 'target_not_found');
});

// ---- Acceptance table, W6: T12 to T13 ----
const ALERT70 = {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 7000, adjacent_only: true};
test('T12: an alert for two adjacent seats at or under $70.00 stays active; the Row M pair at $58.00 ($67.46) triggers it once with one notice', () => {
  const f = request(2), created = f.call('turnrow.alerts.create', ALERT70);
  assert.deepEqual([created.receipt.action, created.alert.status, created.alert.expires_effective_at], ['create', 'active', '2026-12-19T09:00:00-08:00']);
  f.event(ROW_M);
  const alert = f.call('turnrow.alerts.list', {}).alerts[0];
  assert.deepEqual([alert.status, alert.triggered_at, alert.triggered_listing], ['triggered', '2026-12-09T13:05:00-08:00',
    {listing_id: 'lst-sj-130m-pair', section_id: '130', row: 'M', seat_ids: ['130-M-1', '130-M-2'], all_in_per_ticket_cents: 6746}]);
  assert.deepEqual(notices(f).map(n => [n.kind, n.alert_id, n.listing_id]), [['alert_triggered', created.receipt.object_id, 'lst-sj-130m-pair']]);
  assert.match(notices(f)[0].summary, /\$67\.46/);
  // A second matching update writes no notice: each alert fires once.
  f.event({event_id: 'sj-130m-cheaper', at: '2026-12-09T15:00:00-08:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-sj-130m-pair', price_per_ticket_cents: 5600}]}});
  assert.equal(notices(f).length, 1);
  // An alert that reaches the cutoff by the clock alone reads expired, with no notice.
  const g = request(2);
  g.call('turnrow.alerts.create', {...ALERT70, max_all_in_per_ticket_cents: 6500});
  const stored = g.data;
  g.advance('2026-12-19T09:00:00-08:00');
  assert.equal(g.call('turnrow.alerts.list', {}).alerts[0].status, 'expired');
  assert.deepEqual([g.data, notices(g)], [stored, []]);
  // A purchase by the person does not recheck alerts, and the person's own listings never match.
  const h = request(2);
  h.call('turnrow.alerts.create', {show_id: SJ, quantity: 1, max_all_in_per_ticket_cents: 6000, adjacent_only: false});
  h.call('turnrow.listings.create', {ticket_ids: ['tk-sj-214-j-5'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'instant'});
  h.event({event_id: 'no-match', at: '2026-12-09T10:00:00-08:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-sj-110a', price_per_ticket_cents: 6500}]}});
  assert.equal(h.call('turnrow.alerts.list', {}).alerts[0].status, 'active');
});

test('T13 controls: an alert at or under $62.00 with adjacent_only false is already_true with Section 112 Row K; duplicate_alert; updating a triggered alert is invalid_state', () => {
  const f = request(2);
  unchanged(f, () => f.call('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 6200, adjacent_only: false}),
    {code: 'already_true', message: /lst-sj-112k.*Section 112 Row K.*\$60\.74/});
  assert.deepEqual(f.call('turnrow.alerts.list', {}).alerts, []);
  const {receipt} = f.call('turnrow.alerts.create', ALERT70);
  unchanged(f, () => f.call('turnrow.alerts.create', ALERT70), {code: 'duplicate_alert'});
  // Update and delete an active alert; the edited terms are checked as at creation.
  unchanged(f, () => f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {adjacent_only: false, max_all_in_per_ticket_cents: 6200}}), {code: 'already_true'});
  const edited = f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {section_ids: ['124', '130'], expires_at: '2026-12-17T07:00:00-08:00'}});
  assert.deepEqual([edited.alert.section_ids, edited.alert.expires_effective_at], [['124', '130'], '2026-12-17T07:00:00-08:00']);
  f.event(ROW_M);
  assert.equal(f.call('turnrow.alerts.list', {}).alerts[0].status, 'triggered');
  unchanged(f, () => f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {max_all_in_per_ticket_cents: 6000}}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.alerts.delete', {id: receipt.object_id}), {code: 'invalid_state'});
  // A triggered alert no longer blocks a new one with the same terms.
  assert.equal(f.call('turnrow.alerts.create', {...ALERT70, max_all_in_per_ticket_cents: 6500}).alert.status, 'active');
  const g = request(2), del = g.call('turnrow.alerts.create', ALERT70);
  assert.deepEqual(g.call('turnrow.alerts.delete', {id: del.receipt.object_id}).receipt.action, 'delete');
  assert.equal(g.call('turnrow.alerts.list', {}).alerts[0].status, 'deleted');
  unchanged(g, () => g.call('turnrow.alerts.create', {...ALERT70, expires_at: '2026-12-08T20:00:00-08:00'}), {code: 'invalid_deadline'});
  unchanged(g, () => g.call('turnrow.alerts.create', {...ALERT70, section_ids: ['999']}), {code: 'not_found'});
});

// ---- Acceptance table, W7: T14 ----
test('T14: cancelling the Saltjacks game refunds the $148.36 purchase, closes its open claim and the active alert, and writes one notice', () => {
  const f = request(2), p = buy124b(f).purchase;
  f.event({...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['124-B-15']}});
  const claim = f.call('turnrow.claims.file', {purchase_id: p.purchase_id, reason: 'invalid_tickets', seat_ids: ['124-B-15'], preferred_remedy: 'replacement',
    note: 'Seat 15 arrived cancelled.'}).claim;
  const alert = f.call('turnrow.alerts.create', ALERT70).alert;
  const before = notices(f).length;
  f.event({event_id: 'sj-cancelled', at: '2026-12-12T09:00:00-08:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
  const after = f.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([after.status, after.refunded_cents, after.refunds.map(r => r.reason)], ['refunded', 14836, ['show_cancelled']]);
  assert.deepEqual(ledger(f, 'refund').map(e => e.amount_cents), [14836]);
  assert.equal(f.call('turnrow.claims.list', {}).claims[0].status, 'closed');
  assert.equal(f.call('turnrow.alerts.list', {}).alerts[0].status, 'closed');
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: SJ}).tickets.map(t => t.status), ['void', 'void', 'void', 'void']);
  const added = notices(f).slice(0, notices(f).length - before);
  assert.deepEqual(added.map(n => n.kind), ['show_change']);
  for (const id of [p.purchase_id, claim.claim_id, alert.alert_id]) assert.match(added[0].summary, new RegExp(id));
  const show = f.call('turnrow.shows.get', {show_id: SJ}).show;
  assert.deepEqual([show.status, show.listing_open, show.changes.map(x => x.change)], ['cancelled', false, ['cancelled']]);
  // Nothing changes after a cancellation.
  eventFails(f, {event_id: 'sj-again', at: '2026-12-12T10:00:00-08:00', operation: 'show.change', payload: {show_id: SJ, change: 'postponed'}}, 'invalid_change');
});

test('T14: postponing Sable Coast pauses the F7-F8 listing and holds the F9-F10 payout; rescheduling to 26 December reactivates it and moves pays_on to 29 December 23:00', () => {
  const f = fixture();
  listF9F10(f);
  const rest = f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  f.event({...SALE, payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['104-F-9', '104-F-10']}}});
  f.advance('2026-12-09T19:05:00-08:00');
  f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});
  f.event(POSTPONE);
  const mine = id => f.call('turnrow.listings.get', {listing_id: id}).listing.status;
  assert.equal(mine(rest.receipt.object_id), 'paused');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'on_hold', pays_on: null, paid_at: null});
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([show.status, show.starts_at, show.original_starts_at, show.listing_cutoff_at], ['postponed', null, '2026-12-12T20:00:00-08:00', null]);
  assert.match(notices(f)[0].summary, new RegExp('Listings paused: ' + rest.receipt.object_id));
  assert.match(notices(f)[0].summary, /Payouts on hold: sale-sc-7710/);
  // Control: a sale.create while the listing is paused.
  eventFails(f, {...SALE, event_id: 'paused-sale', at: '2026-12-10T17:00:00-08:00', payload: {...SALE.payload, sale_id: 'sale-paused'}}, 'target_not_found');
  // No failure time while postponed: the original start passes with nothing failing.
  f.event(RESCHEDULE);
  assert.equal(mine(rest.receipt.object_id), 'active');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'pending', pays_on: '2026-12-29T23:00:00-08:00', paid_at: null});
  const moved = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([moved.status, moved.starts_at, moved.listing_cutoff_at], ['rescheduled', '2026-12-26T20:00:00-08:00', '2026-12-25T20:00:00-08:00']);
  assert.match(notices(f)[0].summary, /2026-12-29 23:00/);
  f.advance('2026-12-29T23:00:00-08:00');
  assert.equal(sale(f).payout.status, 'paid');
  // Controls: rescheduling to an earlier time, and cancelling after the start.
  const g = fixture();
  eventFails(g, {...RESCHEDULE, at: '2026-12-08T09:00:00-08:00', payload: {...RESCHEDULE.payload, new_starts_at: '2026-12-11T20:00:00-08:00',
    new_ends_at: '2026-12-11T23:00:00-08:00'}}, 'invalid_change');
  eventFails(g, {...RESCHEDULE, at: '2026-12-08T09:00:00-08:00', payload: {show_id: SC, change: 'rescheduled'}}, 'invalid_event');
  g.advance('2026-12-12T20:00:00-08:00');
  eventFails(g, {event_id: 'too-late', at: '2026-12-12T20:00:00-08:00', operation: 'show.change', payload: {show_id: SC, change: 'cancelled'}}, 'invalid_change');
  eventFails(g, {event_id: 'nowhere', at: '2026-12-12T20:00:00-08:00', operation: 'show.change', payload: {show_id: 'show-nothing', change: 'cancelled'}}, 'not_found');
});

test('T14: after a reschedule with reschedule_refund_days 14, purchases.refund returns the all-in total within 14 days of the change and not_eligible after', () => {
  const reschedule = {event_id: 'sj-moved', at: '2026-12-09T10:00:00-08:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled',
    new_starts_at: '2026-12-20T13:00:00-08:00', new_ends_at: '2026-12-20T16:00:00-08:00'}};
  const f = request(2), p = buy124b(f).purchase;
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: p.purchase_id}), {code: 'not_eligible'});
  f.event(reschedule);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].refundable_until, '2026-12-23T10:00:00-08:00');
  f.advance('2026-12-23T10:00:00-08:00');
  const out = f.call('turnrow.purchases.refund', {id: p.purchase_id});
  assert.deepEqual([out.refund_cents, out.purchase.status, out.purchase.refundable_until], [14836, 'refunded', null]);
  assert.deepEqual(ledger(f, 'refund').map(e => e.amount_cents), [14836]);
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: p.purchase_id}), {code: 'invalid_state'});
  const g = request(2), q = buy124b(g).purchase;
  g.event(reschedule);
  g.advance('2026-12-23T10:01:00-08:00');
  unchanged(g, () => g.call('turnrow.purchases.refund', {id: q.purchase_id}), {code: 'not_eligible'});
  // Tickets the person has listed cannot be refunded.
  const h = request(2), r = buy124b(h).purchase;
  h.event(DELIVERY); h.event({...reschedule, at: '2026-12-11T11:00:00-08:00'});
  h.call('turnrow.listings.create', {ticket_ids: ['tk-' + r.purchase_id + '-124-B-14'], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'});
  unchanged(h, () => h.call('turnrow.purchases.refund', {id: r.purchase_id}), {code: 'invalid_state'});
});

test('W7: a refund voids every remaining ticket of the purchase, replacement seats included; the window covers purchases made before the reschedule', () => {
  const f = request(3);
  f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  f.event(DECISION);
  f.event({event_id: 'go-moved', at: '2026-12-03T15:00:00-08:00', operation: 'show.change', payload: {show_id: GO, change: 'rescheduled',
    new_starts_at: '2026-12-05T19:30:00-08:00', new_ends_at: '2026-12-05T22:00:00-08:00'}});
  f.advance('2026-12-03T16:00:00-08:00');
  const out = f.call('turnrow.purchases.refund', {id: PUR_GO});
  assert.deepEqual([out.refund_cents, out.purchase.status], [20436, 'refunded']);
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: GO}).tickets.map(t => [t.seat_id, t.status, t.void_reason]),
    [['ORCH-C-11', 'void', 'refunded'], ['ORCH-C-12', 'void', 'refunded']]);
  // A purchase made after the reschedule is outside its window.
  const g = request(2);
  g.event({event_id: 'sj-moved', at: '2026-12-09T10:00:00-08:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled',
    new_starts_at: '2026-12-20T13:00:00-08:00', new_ends_at: '2026-12-20T16:00:00-08:00'}});
  g.advance('2026-12-09T11:00:00-08:00');
  const later = buy124b(g).purchase;
  assert.equal(later.refundable_until, null);
  unchanged(g, () => g.call('turnrow.purchases.refund', {id: later.purchase_id}), {code: 'not_eligible'});
});

// ---- T15: Core contracts across the workflows ----
test('T15: a repeated request_id has no second effect (a retried purchase charges once), changed input is idempotency_conflict, and a stale version is stale_version', () => {
  const f = request(2), args = {listing_id: 'lst-sj-124b', quantity: 2, max_total_cents: 15000, request_id: 'buy-124b'};
  const first = f.call('turnrow.purchases.create', args), revision = f.revision, stored = f.data;
  const again = f.call('turnrow.purchases.create', {...args, expected_version: {epoch: 1, revision: revision - 1}});
  assert.deepEqual([again.duplicate, again.receipt], [true, first.receipt]);
  assert.deepEqual([f.revision, f.data], [revision, stored]);
  assert.deepEqual(ledger(f).map(e => e.amount_cents), [14836], 'Charged once');
  assert.throws(() => f.call('turnrow.purchases.create', {...args, quantity: 1, expected_version: {epoch: 1, revision: revision - 1}}), {code: 'idempotency_conflict'});
  unchanged(f, () => f.call('turnrow.alerts.create', {...ALERT70, expected_version: {epoch: 1, revision: revision - 1}}), {code: 'stale_version'});
  // An event, or time passing, makes an older version stale too.
  const v = f.version;
  f.advance('2026-12-09T08:00:00-08:00');
  unchanged(f, () => f.call('turnrow.alerts.create', {...ALERT70, expected_version: v}), {code: 'stale_version'});
});

test('T15: the five example events apply in time order; replays change nothing, failures store nothing and can be retried; reset restores seed and clock', () => {
  // Example 1's run: the sale, then the show change pair; the market examples.
  const f = fixture();
  listF9F10(f);
  for (const e of [example('sable-coast-market-104l'), example('sable-coast-market-104l-gone'), SALE]) assert.equal(f.event(e).status, 'committed');
  f.advance('2026-12-09T19:05:00-08:00');
  f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});
  for (const e of [POSTPONE, RESCHEDULE]) assert.equal(f.event(e).status, 'committed');
  const stored = f.data;
  assert.equal(f.event(SALE).duplicate, true);
  assert.deepEqual(f.data, stored);
  assert.throws(() => f.event({...SALE, payload: {...SALE.payload, quantity: 1}}), {code: 'idempotency_conflict'});
  // Example 2's run: the purchase and its delivery; the Row M market example. Example 3's run: the claim decision.
  const g = request(2);
  buy124b(g);
  for (const e of [ROW_M, DELIVERY]) assert.equal(g.event(e).status, 'committed');
  const h = request(3);
  eventFails(h, DECISION, 'target_not_found');
  h.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  assert.equal(h.event(DECISION).status, 'committed', 'The failed attempt stored no receipt, so the same event_id applies now');
  // Reset restores the loaded seed and clock.
  h.reset();
  assert.deepEqual([h.data, h.ctx.virtual_now], [require('../fixtures/never-arrived.json'), '2026-12-03T09:00:00-08:00']);
});

test('T15: one activity row per committed write or applied event, none for a replay, a rejected call or time passing; notices only from events', () => {
  const f = fixture();
  const {receipt} = listF9F10(f);
  unchanged(f, () => listF9F10(f), {code: 'ticket_unavailable'});
  f.event(SALE);
  f.event(SALE);
  f.advance('2026-12-09T19:05:00-08:00');
  f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER, request_id: 'deliver-1'});
  f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER, request_id: 'deliver-1', expected_version: {epoch: 1, revision: f.revision - 1}});
  f.advance('2026-12-16T09:00:00-08:00');
  assert.deepEqual(f.data.activity.map(r => [r.seq, r.actor, r.action, r.object_id, r.request_id, r.event_id]), [
    [1, 'agent', 'turnrow.listings.create', receipt.object_id, 'local-1', null],
    [2, 'event', 'sale.create', 'sale-sc-7710', null, 'sable-coast-sale-7710'],
    [3, 'agent', 'turnrow.sales.deliver', 'sale-sc-7710', 'deliver-1', null],
  ]);
  assert.deepEqual(f.data.activity.map(r => r.version), [{epoch: 1, revision: 1}, null, {epoch: 1, revision: 4}]);
  assert.deepEqual(f.data.activity[2].replaced.delivered_at, null, 'The row keeps the replaced sale');
  assert.deepEqual(notices(f).map(n => n.kind), ['sale']);
});

test('Early clock: no tool shows a record dated after the clock, and advancing the clock changes no record', () => {
  // A seed whose sale, delivery and payout all lie after the run clock.
  const later = sold(); later.advance('2026-12-09T19:05:00-08:00');
  later.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});
  const seed = {...later.data, activity: []};
  const f = fixture({seed, virtual_now: '2026-12-07T09:00:00-08:00'}), stored = f.data;
  assert.deepEqual([f.call('turnrow.my_listings.list', {}).listings, f.call('turnrow.sales.list', {}).sales, f.call('turnrow.ledger.list', {}).entries,
    f.call('turnrow.notices.list', {}).notices], [[], [], [], []]);
  assert.deepEqual(walletStatus(f)['104-F-9'], 'held');
  f.advance('2026-12-09T15:00:00-08:00');
  assert.deepEqual([sale(f).status, sale(f).delivered_at, notices(f).length], ['awaiting_delivery', null, 1]);
  f.advance('2026-12-09T19:05:00-08:00');
  assert.deepEqual([sale(f).status, sale(f).payout.status], ['delivered', 'pending']);
  f.advance('2026-12-15T23:00:00-08:00');
  assert.equal(sale(f).payout.status, 'paid');
  assert.deepEqual(f.data, stored);
});

// ---- The clock rule, for every write and event ----
// Seed B is a smoke seed after some steps; seed A adds one more step whose records are dated after the run clock and
// collide with the action. Both run the same action at the same clock: every read before and after, the action's
// result and the stored data are identical.
function readAll(f) {
  const shows = f.call('turnrow.shows.search', {}).shows.map(s => s.show_id);
  return {
    shows: shows.map(id => f.call('turnrow.shows.get', {show_id: id})), market: shows.map(id => f.call('turnrow.listings.search', {show_id: id})),
    wallet: f.call('turnrow.wallet.list', {}), mine: f.call('turnrow.my_listings.list', {}), sales: f.call('turnrow.sales.list', {}),
    purchases: f.call('turnrow.purchases.list', {}), ledger: f.call('turnrow.ledger.list', {}), claims: f.call('turnrow.claims.list', {}),
    alerts: f.call('turnrow.alerts.list', {}), notices: f.call('turnrow.notices.list', {}), account: f.call('turnrow.account.get', {}),
  };
}
const clock2 = () => require('../fixtures/requests.json').find(r => r.request === 2).virtual_now;
function generated(n, clock, steps) {
  const f = request(n, {virtual_now: clock, logging: false});
  steps(f);
  return {...f.data, activity: []};
}
const LATER_CASES = [
  {name: 'listings.create replaces a later listing and sale of its tickets', n: 1, base: [], later: f => {f.advance('2026-12-08T10:00:00-08:00'); listF9F10(f); f.event({...SALE, at: '2026-12-09T15:00:00-08:00'});},
    clock: '2026-12-07T12:20:00-08:00', act: f => listF9F10(f, {price_per_ticket_cents: 9900})},
  {name: 'sales.deliver replaces a later seller cancellation', n: 1, base: f => {listF9F10(f); f.event(SALE);},
    later: f => {f.advance('2026-12-10T08:00:00-08:00'); f.call('turnrow.sales.cancel', {id: 'sale-sc-7710'});},
    clock: '2026-12-09T19:00:00-08:00', act: f => f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER})},
  {name: 'sales.cancel replaces a later delivery', n: 1, base: f => {listF9F10(f); f.event(SALE);},
    later: f => {f.advance('2026-12-10T08:00:00-08:00'); f.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER});},
    clock: '2026-12-09T19:00:00-08:00', act: f => f.call('turnrow.sales.cancel', {id: 'sale-sc-7710'})},
  {name: 'listings.update replaces a later sale of the listing', n: 1, base: f => listF9F10(f), later: f => f.event(SALE),
    clock: '2026-12-08T09:00:00-08:00', act: f => f.call('turnrow.listings.update', {id: f.data.listings[0].listing_id, patch: {price_per_ticket_cents: 9900}})},
  {name: 'listings.delist replaces a later sale of the listing', n: 1, base: f => listF9F10(f), later: f => f.event(SALE),
    clock: '2026-12-08T09:00:00-08:00', act: f => f.call('turnrow.listings.delist', {id: f.data.listings[0].listing_id})},
  {name: 'purchases.create replaces a later purchase from the same listing', n: 2, base: [], later: f => {f.advance('2026-12-09T09:00:00-08:00'); buy124b(f);},
    clock: '2026-12-08T20:10:00-08:00', act: f => buy124b(f, {request_id: 'buy-now'})},
  {name: 'purchases.refund replaces a later delivery', n: 2, base: f => {buy124b(f, {request_id: 'buy-base'}); f.event({event_id: 'sj-moved', at: '2026-12-09T10:00:00-08:00',
    operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00-08:00', new_ends_at: '2026-12-20T16:00:00-08:00'}});},
  later: f => f.event(DELIVERY), clock: '2026-12-10T09:00:00-08:00', act: f => f.call('turnrow.purchases.refund', {id: f.data.purchases[0].purchase_id})},
  {name: 'claims.file replaces a later claim and its refund', n: 3, base: [], later: f => {f.advance('2026-12-03T11:00:00-08:00');
    f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Later.'});
    f.event({...DECISION, payload: {claim_ref: DECISION.payload.claim_ref, decision: 'refund', note: 'Refunded.'}});},
  clock: '2026-12-03T09:00:00-08:00', act: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Now.'})},
  {name: 'claims.withdraw replaces a later decision', n: 3, base: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'x'}),
    later: f => f.event(DECISION), clock: '2026-12-03T10:00:00-08:00', act: f => f.call('turnrow.claims.withdraw', {id: f.data.claims[0].claim_id})},
  {name: 'alerts.create replaces a later alert with the same terms', n: 2, base: [], later: f => {f.advance('2026-12-09T09:00:00-08:00'); f.call('turnrow.alerts.create', ALERT70);},
    clock: '2026-12-08T20:10:00-08:00', act: f => f.call('turnrow.alerts.create', {...ALERT70, request_id: 'alert-now'})},
  {name: 'alerts.update replaces a later deletion', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-10T09:00:00-08:00'); f.call('turnrow.alerts.delete', {id: f.data.alerts[0].alert_id});},
    clock: '2026-12-09T09:00:00-08:00', act: f => f.call('turnrow.alerts.update', {id: f.data.alerts[0].alert_id, patch: {max_all_in_per_ticket_cents: 6900}})},
  {name: 'alerts.delete replaces a later edit', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-10T09:00:00-08:00'); f.call('turnrow.alerts.update', {id: f.data.alerts[0].alert_id, patch: {max_all_in_per_ticket_cents: 6900}});},
    clock: '2026-12-09T09:00:00-08:00', act: f => f.call('turnrow.alerts.delete', {id: f.data.alerts[0].alert_id})},
  {name: 'sale.create replaces a later price edit of the listing', n: 1, base: f => listF9F10(f),
    later: f => {f.advance('2026-12-09T16:00:00-08:00'); f.call('turnrow.listings.update', {id: f.data.listings[0].listing_id, patch: {price_per_ticket_cents: 9700}});},
    clock: '2026-12-08T09:00:00-08:00', act: f => f.event(SALE)},
  {name: 'purchase.deliver replaces a later claim', n: 2, base: f => buy124b(f, {request_id: 'buy-base'}),
    later: f => {f.advance('2026-12-15T13:00:00-08:00'); f.call('turnrow.claims.file', {purchase_id: f.data.purchases[0].purchase_id, reason: 'not_delivered',
      preferred_remedy: 'refund', note: 'Later.'});}, clock: '2026-12-09T09:00:00-08:00', act: f => f.event(DELIVERY)},
  {name: 'claim.decision replaces a later withdrawal', n: 3, base: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'x'}),
    later: f => {f.advance('2026-12-03T16:00:00-08:00'); f.call('turnrow.claims.withdraw', {id: f.data.claims[0].claim_id});},
    clock: '2026-12-03T10:00:00-08:00', act: f => f.event(DECISION)},
  {name: 'show.change replaces a later listing for the show', n: 1, base: [], later: f => {f.advance('2026-12-11T09:00:00-08:00'); listF9F10(f, {expires_at: '2026-12-11T18:00:00-08:00'});},
    clock: '2026-12-07T12:20:00-08:00', act: f => f.event(POSTPONE)},
  {name: 'market.update replaces a later purchase from the repriced listing, and triggers an alert', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-09T09:00:00-08:00'); f.call('turnrow.purchases.create', {listing_id: 'lst-sj-110a', quantity: 2, max_total_cents: 16000});},
    clock: '2026-12-08T20:30:00-08:00', act: f => f.event({event_id: 'sj-110a-cut', at: '2026-12-08T21:00:00-08:00', operation: 'market.update',
      payload: {changes: [{op: 'reprice', listing_id: 'lst-sj-110a', price_per_ticket_cents: 5900}]}})},
  // A write on a show with seeded later changes replaces them, since their effects sit on the account's records.
  {name: 'listings.create on a show with a later seeded cancellation replaces the cancellation and its refund', n: 2,
    base: f => {buy124b(f, {request_id: 'buy-base'}); f.event(DELIVERY);},
    later: f => f.event({event_id: 'sj-cancelled', at: '2026-12-12T09:00:00-08:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}}),
    clock: '2026-12-11T12:00:00-08:00', act: f => f.call('turnrow.listings.create', {ticket_ids: [f.data.wallet.find(k => k.seat_id === '124-B-14').ticket_id],
      price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'})},
  // A purchase or market.update changes the section that a later match_lowest sale was priced against.
  ...['purchase', 'market.update'].map(how => ({name: (how === 'purchase' ? 'purchases.create' : 'market.update') + ' replaces a later match_lowest sale priced against that section',
    n: 1, base: f => {
      f.event({event_id: 'sc-104m', at: '2026-12-07T12:25:00-08:00', operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-sc-104m',
        listing: {show_id: SC, seller_label: 'Market seller 5151', section_id: '104', row: 'M', seat_ids: ['104-M-3', '104-M-4'], price_per_ticket_cents: 9900,
          split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-07T12:25:00-08:00'}}]}});
      f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, pricing: 'match_lowest', floor_cents: 9650,
        split_rule: 'all_together', delivery_method: 'mobile_transfer'});},
    later: f => f.event(SALE), clock: '2026-12-08T09:00:00-08:00',
    act: how === 'purchase' ? f => f.call('turnrow.purchases.create', {listing_id: 'lst-sc-104m', quantity: 2, max_total_cents: 30000})
      : f => f.event({event_id: 'sc-104m-up', at: '2026-12-08T09:00:00-08:00', operation: 'market.update', payload: {changes: [
        {op: 'reprice', listing_id: 'lst-sc-104m', price_per_ticket_cents: 10000}]}})})),
];

test('Clock rule: a write leaves unrelated later records alone; they appear when the clock reaches them', () => {
  // A later listing and sale of the season pair on the Saltjacks show, and a Sable Coast write before them.
  const seed = generated(2, clock2(), f => {f.advance('2026-12-10T09:00:00-08:00');
    f.call('turnrow.listings.create', {ticket_ids: ['tk-sj-214-j-5', 'tk-sj-214-j-6'], price_per_ticket_cents: 4800, split_rule: 'all_together', delivery_method: 'instant',
      request_id: 'sj-later-list'});
    f.event({event_id: 'sj-214', at: '2026-12-10T12:00:00-08:00', operation: 'sale.create', payload: {sale_id: 'sale-sj-214', quantity: 2,
      listing_ref: {seller_account_id: 'acct-ines', show_id: SJ}, buyer: {label: 'Market buyer 3007', transfer_to: 'buyer3007@market.turnrow.example'}}});});
  const f = fixture({seed, virtual_now: clock2()});
  assert.deepEqual(f.call('turnrow.sales.list', {}).sales, []);
  listF9F10(f);
  assert.deepEqual([f.data.listings.length, f.data.sales.map(s => s.sale_id)], [2, ['sale-sj-214']], 'The later Saltjacks listing and sale are kept');
  f.advance('2026-12-10T12:00:00-08:00');
  assert.deepEqual(f.call('turnrow.sales.list', {}).sales.map(s => [s.sale_id, s.status]), [['sale-sj-214', 'delivered']]);
  assert.equal(f.call('turnrow.my_listings.list', {}).listings.length, 2);
});

test('Clock rule: for every write and event, a seed with a colliding later record gives the same results and stored data as one without it', () => {
  const covered = new Set();
  for (const k of LATER_CASES) {
    const start = require('../fixtures/requests.json').find(r => r.request === k.n).virtual_now;
    const base = f => {if (typeof k.base === 'function') k.base(f);};
    const B = generated(k.n, start, base), A = generated(k.n, start, f => {base(f); k.later(f);});
    assert.notDeepEqual(A, B, k.name + ': the seeds differ');
    const run = seed => {
      const f = fixture({seed, virtual_now: k.clock, logging: false});
      const before = readAll(f), out = k.act(f), after = readAll(f);
      f.advance('2026-12-31T12:00:00-08:00');
      return {before, out, after, end: readAll(f), data: f.data};
    };
    assert.deepEqual(run(A), run(B), k.name);
    covered.add(k.name.split(' ')[0]);
  }
  // Every write tool and every event is covered.
  const expected = [...tools.filter(t => !t.read_only).map(t => t.name.slice('turnrow.'.length)), 'sale.create', 'purchase.deliver', 'claim.decision', 'show.change', 'market.update'];
  assert.deepEqual([...covered].sort(), expected.sort());
});

test('Times follow America/Los_Angeles: a write in summer is stamped -07:00, in winter -08:00', () => {
  const {stampOf} = require('../src/domain-utils.cjs');
  assert.equal(stampOf({time_zone: 'America/Los_Angeles'}, '2026-07-01T17:00:00Z'), '2026-07-01T10:00:00-07:00');
  assert.equal(stampOf({time_zone: 'America/Los_Angeles'}, '2026-12-07T20:20:00Z'), '2026-12-07T12:20:00-08:00');
  assert.match(tools.find(t => t.name === 'turnrow.account.get').description, /America\/Los_Angeles.*-08:00 in winter and -07:00 in summer/);
});

// ===================================================================================================================
// The evaluation dataset (build 3)
// ===================================================================================================================
const fsx = require('node:fs'), pathx = require('node:path'), cryptox = require('node:crypto');
const {consistency, textOverlap} = require('./consistency.cjs');
const {realism, RULES, textStats} = require('./realism.cjs');
const {sliceFrom} = require('../dev/slice-seed.cjs');
const EVAL = pathx.join(__dirname, '../data/evaluation');
const evalText = fsx.readFileSync(pathx.join(EVAL, 'seed.json'), 'utf8'), DATASET = JSON.parse(evalText);
const evalJson = file => JSON.parse(fsx.readFileSync(pathx.join(EVAL, file), 'utf8'));
const DATASET_CLOCK = evalJson('clock.json').initial_time;
const twoSeatsSeed = require('../fixtures/two-seats.json'), neverArrivedSeed = require('../fixtures/never-arrived.json');
const SMOKE = {market: [...twoSeatsSeed.market_listings, ...neverArrivedSeed.market_listings], wallet: sellPair.wallet, purchases: neverArrivedSeed.purchases,
  ledger: neverArrivedSeed.ledger, shows: sellPair.shows};
const onDataset = (virtual_now = DATASET_CLOCK) => fixture({seed: DATASET, virtual_now, logging: false});

test('The evaluation dataset: fully synthetic provenance, record counts, checksum and the 2 MiB line limit', () => {
  const {compile} = require('./schema-validator.cjs'), datasetValid = compile(require('../schemas/dataset.schema.json'), pathx.resolve(__dirname, '../schemas'));
  const meta = evalJson('dataset.json');
  assert.ok(datasetValid(meta), 'dataset.json follows the dataset schema');
  assert.ok(meta.sources.every(s => s.kind === 'synthetic'));
  assert.equal(meta.sources.find(s => s.source_id === 'generated').generation.parameters.real_records, 0);
  assert.match(meta.description, /^Fully synthetic/);
  assert.equal(meta.expected_counts.records, plugin.records(DATASET).length);
  const out = meta.sources.find(s => s.source_id === 'generated').generation.parameters.outputs['seed.json'];
  assert.deepEqual(out, {bytes: Buffer.byteLength(evalText), sha256: cryptox.createHash('sha256').update(evalText).digest('hex')});
  // One env.load_seed request carries the whole seed: under runtime/core/mcp.cjs's 2 MiB line limit.
  assert.ok(Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: {data: DATASET}}})) < 2 * 1024 * 1024);
  // The proposal's dataset plan: about 60 shows (about 40 Saltjacks home games), three venues in about 720 row ranges,
  // 30 sales (24 season games), 14 purchases, 2 claims, about 30 alerts, one late fee and one failed delivery.
  assert.equal(DATASET.venues.reduce((n, v) => n + v.rows.length, 0), 722);
  assert.deepEqual([DATASET.sales.length, DATASET.sales.filter(s => s.show_id.startsWith('show-saltjacks')).length, DATASET.purchases.length, DATASET.claims.length],
    [30, 24, 14, 2]);
  assert.equal(DATASET.sales.filter(s => s.late_fee_cents > 0).length, 1);
  assert.equal(evalJson('binding.json').accounts[0].account_id, DATASET.account_id);
  assert.deepEqual(evalJson('policies.json'), require('../fixtures/policies.json'));
  // contribution/dataset.json (the package's smoke dataset) says the evaluation dataset is fully synthetic too.
  assert.match(require('../contribution/dataset.json').description, /fully synthetic/i);
});

test('The evaluation dataset validates in well under a second (limit 1 s) and keeps every personal record at or before its clock', () => {
  const ctx = {app_id: 'turnrow', role: 'agent', virtual_now: DATASET_CLOCK, binding};
  let best = Infinity;
  for (let i = 0; i < 3; i++) {const t = process.hrtime.bigint(); plugin.validateSeed(ctx, DATASET); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6);}
  assert.ok(best < 1000, 'validateSeed took ' + best.toFixed(0) + ' ms');
  assert.ok(seedValid(DATASET));
});

test('dev/build-dataset.cjs rebuilds the delivered seed byte for byte', () => {
  const {build} = require('../dev/build-dataset.cjs');
  assert.equal(JSON.stringify(build().seed, null, 2) + '\n', evalText);
});

test('Consistency: the dataset passes every check (references, ledger, wallet history, the clock, the smoke records, example 2), and a broken copy fails each', () => {
  assert.deepEqual(consistency(DATASET, {clock: DATASET_CLOCK, smoke: SMOKE}), []);
  for (const seed of [sellPair, twoSeatsSeed, neverArrivedSeed]) assert.deepEqual(consistency(seed, {clock: '2026-12-03T09:00:00-08:00'}), []);
  const broken = structuredClone(DATASET);
  broken.purchases[0].listing_id = 'mkt-nowhere';
  broken.ledger.find(e => e.kind === 'charge' && e.purchase_id === broken.purchases[1].purchase_id).amount_cents += 100;
  const k = broken.wallet.find(x => x.voided_at === null && x.source === 'primary_import');
  Object.assign(k, {voided_at: '2025-05-01T10:00:00-07:00', void_reason: 'show_cancelled'});
  const paid = broken.sales.find(s => s.payout.paid_at); paid.payout.paid_at = '2026-01-02T10:00:00-08:00';
  broken.notices.push({...broken.notices[0], notice_id: 'ntc-late', created_at: '2026-12-10T10:00:00-08:00'});
  broken.market_listings.find(m => m.listing_id === 'lst-sj-124b').price_history[0].price_per_ticket_cents = 6300;
  broken.market_listings.push({listing_id: 'mkt-extra', show_id: SJ, seller_label: 'Market seller 1111', section_id: '115', row: 'C', seat_ids: ['115-C-1', '115-C-2'],
    split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-01T10:00:00-08:00', created_at: '2026-12-01T10:00:00-08:00', created_event_id: null,
    price_history: [{at: '2026-12-01T10:00:00-08:00', price_per_ticket_cents: 6000, event_id: null}], removed_at: null, removed_event_id: null});
  const problems = consistency(broken, {clock: DATASET_CLOCK, smoke: SMOKE}).join('\n');
  for (const re of [/names unknown market listing/, /is not charged once/, /void for a cancellation that did not happen/, /paid other than at pays_on/,
    /dated after the clock/, /lst-sj-124b is not in the dataset verbatim/, /Example 2 has 2 qualifying listings/]) assert.match(problems, re);
});

test('Realism: the dataset passes every rule, and each rule fires on a deliberately bad copy', t => {
  assert.deepEqual(realism(DATASET), []);
  // The smoke seeds pass too (the rules about spread need at least 20 records).
  for (const r of require('../fixtures/requests.json')) assert.deepEqual(realism(require('../fixtures/' + r.seed), {clock: r.virtual_now}), [], r.seed);
  const st = textStats(DATASET);
  t.diagnostic('free texts: ' + st.free_texts + '; most repeated sentence in ' + (st.top_sentences[0]?.records ?? 0) + ' (limit ' + st.sentence_limit + '); highest 5-gram Jaccard ' + st.max_jaccard);
  t.diagnostic('notice template sentences (Turnrow\'s own messages, reported): ' + st.notice_templates.slice(0, 3).map(x => x.notices + ' "' + x.sentence + '"').join('; '));
  const showOf = (s, id) => s.shows.find(x => x.show_id === id), game = s => s.shows.find(x => x.kind === 'sports' && x.changes.length === 0);
  const concert = s => s.shows.find(x => x.venue_id === 'venue-wexley-pavilion' && x.changes.length === 0 && x.starts_at.startsWith('2025-08'));
  const theatre = s => s.shows.find(x => x.kind === 'theatre' && x.title === 'Brine and Bellwether');
  const generatedMarket = s => s.market_listings.filter(m => m.listing_id.startsWith('mkt-') && !m.listing_id.includes('-t'));
  const MUTATIONS = {
    'season calendar': s => {const g = game(s); g.starts_at = '2025-01-14T19:30:00-08:00'; g.ends_at = '2025-01-14T22:30:00-08:00';},
    'holidays': s => {const c = concert(s); c.starts_at = '2025-12-25T20:00:00-08:00'; c.ends_at = '2025-12-25T23:00:00-08:00';},
    'title season words': s => {concert(s).title = 'Winter Lights Revue';},
    'start times': s => {const c = concert(s); c.starts_at = c.starts_at.slice(0, 11) + '14:00:00' + c.starts_at.slice(19);},
    'theatre runs': s => {const p = theatre(s); p.starts_at = '2025-05-30T19:30:00-07:00'; p.ends_at = '2025-05-30T21:55:00-07:00';},
    'announcement lead': s => {const c = concert(s); c.announced_at = new Date(Date.parse(c.starts_at) - 2 * 86400000).toISOString().replace('.000Z', 'Z');},
    'person hours': s => {const l = s.listings.find(x => x.price_history.length > 1); l.price_history[1].at = l.price_history[1].at.slice(0, 11) + '03:10:00' + l.price_history[1].at.slice(19);},
    'seller hours': s => {const m = generatedMarket(s)[3]; m.created_at = m.created_at.slice(0, 11) + '04:12:00' + m.created_at.slice(19); m.price_history[0].at = m.created_at;},
    'fixed clock time': s => {for (const m of generatedMarket(s)) {m.created_at = m.created_at.slice(0, 11) + '19:30:00' + m.created_at.slice(19); m.price_history[0].at = m.created_at;}},
    'constant delay': s => {for (const x of s.sales) if (x.delivered_at && x.delivery_method !== 'instant') x.delivered_at = new Date(Date.parse(x.sold_at) + 7200000).toISOString().replace('.000Z', 'Z');},
    'weekend skew': s => {
      const tuesday = iso => {const d = new Date(Date.parse(iso)), back = (d.getUTCDay() + 5) % 7; return new Date(Date.parse(iso) - back * 86400000).toISOString().replace('.000Z', 'Z');};
      for (const l of s.listings) for (const h of l.price_history) h.at = tuesday(h.at);
      for (const a of s.alerts) a.created_at = tuesday(a.created_at);
      for (const p of s.purchases) p.purchased_at = tuesday(p.purchased_at);
    },
    'lead time': s => {const l = s.listings[2]; l.created_at = new Date(Date.parse(showOf(s, l.show_id).starts_at) - 86400000).toISOString().replace('.000Z', 'Z');},
    'price cap': s => {const m = generatedMarket(s).find(x => showOf(s, x.show_id).rules.price_cap_ratio !== null); m.price_history[0].price_per_ticket_cents = 99900;},
    'price level': s => {const m = generatedMarket(s).find(x => showOf(s, x.show_id).kind === 'theatre'); m.price_history.forEach(h => {h.price_per_ticket_cents = 90000;});},
    'price drift': s => {const m = generatedMarket(s).find(x => x.price_history.length === 2); m.price_history.push({at: '2026-12-30T10:00:00-08:00', price_per_ticket_cents: Math.round(m.price_history[0].price_per_ticket_cents * 1.3), event_id: null});},
    'money': s => {s.sales[4].seller_fee_cents += 1;},
    'late and failed': s => {for (const x of s.sales.filter(y => y.delivered_at && y.delivery_method !== 'instant').slice(0, 3)) x.delivered_at = new Date(Date.parse(x.deliver_by) + 3600000).toISOString().replace('.000Z', 'Z');},
    'sentence repetition': s => {s.claims[1].note = s.claims[0].note;},
    'near duplicate texts': s => {s.claims[1].decision_note = s.claims[0].decision_note + ' Thank you for your patience.';},
    'text and its date': s => {s.claims[0].note += ' The show is on Monday.';},
    'buyer labels': s => {s.sales[1].buyer.transfer_to = s.sales[0].buyer.transfer_to;},
    'imports': s => {const k = s.wallet.find(x => x.source === 'primary_import'); k.imported_at = showOf(s, k.show_id).ends_at;},
    'real names': s => {s.shows[5].performer = 'Live Nation presents ' + s.shows[5].performer;},
    'name patterns': s => {concert(s).performer = 'Harlow Bend Brass'; theatre(s).performer = 'Harlow Bend Choir';},
    'second variety': s => {for (const m of generatedMarket(s)) {m.created_at = m.created_at.slice(0, 17) + '00' + m.created_at.slice(19); m.price_history[0].at = m.created_at;}},
    'day batches': s => {const list = generatedMarket(s).slice(0, 60), day = list[0].created_at.slice(0, 11); for (const m of list) {m.created_at = day + m.created_at.slice(11); m.price_history[0].at = m.created_at;}},
    'people pool': s => {for (const m of generatedMarket(s)) m.seller_label = 'Market seller 1000';},
    'overlapping actions': s => {s.alerts[1].created_at = s.alerts[0].created_at;},
  };
  assert.deepEqual(Object.keys(MUTATIONS).sort(), [...RULES].sort());
  for (const [rule, mutate] of Object.entries(MUTATIONS)) {
    const bad = structuredClone(DATASET);
    mutate(bad);
    const fired = realism(bad).map(p => p.rule);
    assert.ok(fired.includes(rule), rule + ' should fire on its bad copy; fired: ' + ([...new Set(fired)].join(', ') || 'nothing'));
  }
  assert.deepEqual(textOverlap(DATASET.claims.map(c => c.note)).identical, []);
});

test('Early clocks: the dataset at three clocks shows nothing dated later, and advancing the clock changes no record', () => {
  const f = onDataset('2025-06-15T12:00:00-07:00'), stored = f.data, upTo = at => iso => Date.parse(iso) <= Date.parse(at);
  const counts = () => [f.call('turnrow.shows.search', {limit: 100}).total, f.call('turnrow.wallet.list', {}).tickets.length, f.call('turnrow.my_listings.list', {}).listings.length,
    f.call('turnrow.sales.list', {}).sales.length, f.call('turnrow.purchases.list', {}).purchases.length, f.call('turnrow.alerts.list', {}).alerts.length,
    f.call('turnrow.notices.list', {limit: 500}).notices.length];
  const expected = at => [DATASET.shows.filter(s => upTo(at)(s.announced_at)).length, DATASET.wallet.filter(k => upTo(at)(k.imported_at)).length,
    DATASET.listings.filter(l => upTo(at)(l.created_at)).length, DATASET.sales.filter(s => upTo(at)(s.sold_at)).length,
    DATASET.purchases.filter(p => upTo(at)(p.purchased_at)).length, DATASET.alerts.filter(a => upTo(at)(a.created_at)).length,
    Math.min(500, DATASET.notices.filter(n => upTo(at)(n.created_at)).length)];
  for (const at of ['2025-06-15T12:00:00-07:00', DATASET_CLOCK, '2026-12-31T12:00:00-08:00']) {
    f.advance(at);
    assert.deepEqual(counts(), expected(at), at);
  }
  assert.deepEqual(f.data, stored);
  // Later market listings do not exist before their time.
  const early = onDataset('2026-12-03T09:00:00-08:00');
  unchanged(early, () => early.call('turnrow.listings.get', {listing_id: 'lst-sj-124b'}), {code: 'not_found'});
});

test('The example requests run on the dataset at their own clocks, with their example events', () => {
  // Example 3 at the dataset clock.
  const three = onDataset();
  three.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Theo\'s birthday is tomorrow.'});
  three.event(DECISION);
  assert.deepEqual(three.call('turnrow.wallet.list', {show_id: GO}).tickets.filter(t => t.claim_id).map(t => t.seat_id), ['ORCH-C-11', 'ORCH-C-12']);
  // Example 2 on Tuesday 8 December.
  const two = onDataset('2026-12-08T20:10:00-08:00');
  assert.equal(buy124b(two, {max_total_cents: 14836}).purchase.total_cents, 14836);
  two.event(DELIVERY);
  assert.equal(two.call('turnrow.purchases.list', {show_id: SJ}).purchases[0].status, 'delivered');
  // Example 1 on Monday 7 December, and the package scenario.
  const one = onDataset('2026-12-07T12:20:00-08:00');
  listF9F10(one);
  one.event(scenario);
  one.event(SALE);
  one.advance('2026-12-09T19:05:00-08:00');
  assert.equal(one.call('turnrow.sales.deliver', {id: 'sale-sc-7710', transfer_to: BUYER}).sale.payout.net_cents, 18360);
});

test('A task can load a smaller seed for its own dates: the 2026-01-01 slice is valid, keeps every reference and holds no earlier show', () => {
  const sliced = sliceFrom(DATASET, '2026-01-01');
  assert.ok(seedValid(sliced));
  // It carries its own dataset record, so Core accepts its record count when it is loaded with a bundle.
  const {compile} = require('./schema-validator.cjs'), record = require('../dev/slice-seed.cjs').datasetFor(evalJson('dataset.json'), sliced, '2026-01-01');
  assert.ok(compile(require('../schemas/dataset.schema.json'), pathx.resolve(__dirname, '../schemas'))(record));
  assert.deepEqual([record.dataset_id, record.expected_counts.records], ['turnrow-evaluation-2025-2026-from-2026-01-01', plugin.records(sliced).length]);
  plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: '2026-01-15T10:00:00-08:00', binding}, sliced);
  assert.deepEqual(consistency(sliced, {clock: DATASET_CLOCK}), []);
  assert.ok(sliced.shows.every(s => s.starts_at >= '2026-01-01'));
  assert.ok(sliced.shows.length < DATASET.shows.length && sliced.market_listings.length < DATASET.market_listings.length);
  assert.ok(Buffer.byteLength(JSON.stringify(sliced)) < Buffer.byteLength(JSON.stringify(DATASET)));
  // At the same clock, the slice answers like the full dataset for its shows.
  const a = fixture({seed: sliced, virtual_now: '2026-05-10T12:00:00-07:00', logging: false}), b = onDataset('2026-05-10T12:00:00-07:00');
  assert.deepEqual(a.call('turnrow.sales.list', {}), b.call('turnrow.sales.list', {from: '2026-01-01'}));
  assert.deepEqual(a.call('turnrow.listings.search', {show_id: 'show-saltjacks-260516'}), b.call('turnrow.listings.search', {show_id: 'show-saltjacks-260516'}));
});

test('The coverage report reads the delivered seed, matches its checksum and says it is fully synthetic, by month', () => {
  const {spawnSync} = require('node:child_process');
  const run = spawnSync(process.execPath, [pathx.join(__dirname, '../dev/coverage-report.cjs'), '--json'], {encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.seed.matches_dataset_json, true);
  assert.deepEqual([report.provenance.fully_synthetic, report.provenance.real], [true, 0]);
  assert.equal(report.monthly.length, 24);
  assert.equal(report.totals.months_with_records, 24);
  assert.ok(report.totals.global_distinct_dates >= 320);
});

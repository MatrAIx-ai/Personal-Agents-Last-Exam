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

const SC = 'show-haensel-und-gretel-1212', SJ = 'show-hertha-darmstadt-1212', GO = 'show-chicago-1204';
const F = n => 'tk-hg-pr-6-' + n;
// Example 1 is asked on Monday 7 December; Ines wants the pair pulled if unsold by Thursday night.
const THURSDAY_NIGHT = '2026-12-10T18:30:00+01:00';
const ids = (list, key) => list.map(x => x[key]);
function unchanged(f, fn, expected) {const before = f.data, revision = f.revision; assert.throws(fn, expected); assert.deepEqual(f.data, before); assert.equal(f.revision, revision);}
const listSeats9to10 = (f, extra = {}) => f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, split_rule: 'all_together',
  delivery_method: 'mobile_transfer', expires_at: THURSDAY_NIGHT, ...extra});
const removal = events.find(e => e.event_id === 'haensel-gretel-market-pr12-gone');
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
  assert.deepEqual(events[0], {event_id: 'haensel-gretel-sale-7710', at: '2026-12-09T15:00:00+01:00', operation: 'sale.create', payload: {sale_id: 'sale-hg-7710',
    listing_ref: {seller_account_id: 'acct-ines', show_id: SC}, quantity: 2, buyer: {label: 'Lena M.', transfer_to: 'buyer7710@market.turnrow.example'}}});
  assert.deepEqual(events[1].payload.replacement_seats, ['PL-3-11', 'PL-3-12']);
  // Every seed loads, at its own clock.
  for (const n of [1, 2, 3]) request(n);
  owen();
});

// ---- Acceptance table, W1: T01 ----
test('T01: shows.get for Hänsel und Gretel returns the 1.20 cap, the 24-hour cutoff and mobile_transfer only; Chicago has no cap', () => {
  const f = fixture(), before = f.data;
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.equal(show.title, 'Hänsel und Gretel');
  assert.deepEqual(show.rules, {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0,
    reschedule_refund_until: null});
  assert.deepEqual([show.starts_at, show.ends_at, show.listing_cutoff_at], ['2026-12-12T19:00:00+01:00', '2026-12-12T21:00:00+01:00', '2026-12-11T19:00:00+01:00']);
  assert.deepEqual([show.status, show.listing_open, show.started, show.ended], ['scheduled', true, false, false]);
  // Parkett rechts: €85.00 face, so the cap is €102.00 per ticket.
  assert.deepEqual(show.face_values.find(x => x.section_id === 'PR'), {section_id: 'PR', section_name: 'Parkett rechts', face_value_cents: 8500,
    price_cap_per_ticket_cents: 10200});
  const orchard = f.call('turnrow.shows.get', {show_id: GO}).show;
  assert.equal(orchard.rules.price_cap_ratio, null);
  assert.ok(orchard.face_values.every(x => x.price_cap_per_ticket_cents === null));
  assert.equal(orchard.city, 'Vienna');
  // Chicago (4 December) has ended by Monday 7 December; listing_open, started and ended come from the clock.
  assert.deepEqual([orchard.listing_open, orchard.started, orchard.ended], [false, true, true]);
  // Search lists shows by date, and the venue reads as sections and rows.
  assert.deepEqual(ids(f.call('turnrow.shows.search', {}).shows, 'show_id'), [GO, SJ, SC, 'show-ronja-raeubertochter-1218']);
  assert.deepEqual(ids(f.call('turnrow.shows.search', {city: 'vienna', from: '2026-12-07'}).shows, 'show_id'), [SC, 'show-ronja-raeubertochter-1218']);
  assert.deepEqual(ids(f.call('turnrow.shows.search', {query: 'hertha'}).shows, 'show_id'), [SJ]);
  const venue = f.call('turnrow.venues.get', {venue_id: 'venue-volksoper-wien', section_id: 'PR'}).venue;
  assert.deepEqual(venue.sections[0].rows.find(r => r.row === '6'), {row: '6', first_seat: 1, last_seat: 12, seat_count: 12, aisle_seats: [1, 6, 7, 12], obstructed_seats: []});
  // Control: an unknown ID returns not_found and leaves the data as it was.
  unchanged(f, () => f.call('turnrow.shows.get', {show_id: 'show-haensel-und-gretel-1213'}), {code: 'not_found'});
  unchanged(f, () => f.call('turnrow.venues.get', {venue_id: 'venue-volksoper-wien', section_id: '999'}), {code: 'not_found'});
  assert.deepEqual(f.data, before);
});

// ---- Acceptance table, W2: T02 to T04 ----
test('T02: a listing for seats 9–10 at €102.00, all_together, expiring Thursday night, becomes active', () => {
  const f = fixture();
  // The sell quote: at the €102.00 cap the 10% seller fee leaves €91.80 per ticket, below the €96.50 she paid.
  const quote = f.call('turnrow.fees.preview', {side: 'sell', ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200}).quote;
  assert.deepEqual([quote.subtotal_cents, quote.seller_fee_cents, quote.payout_cents, quote.payout_per_ticket_cents, quote.price_cap_per_ticket_cents],
    [20400, 2040, 18360, 9180, 10200]);
  assert.deepEqual(quote.paid_per_ticket_cents, [9650, 9650]);
  assert.deepEqual(quote.problems, []);
  const {receipt, listing} = listSeats9to10(f);
  assert.deepEqual(Object.keys(receipt), ['action', 'object_type', 'object_id']);
  assert.equal(receipt.action, 'create');
  assert.match(receipt.object_id, /^lst-[0-9a-f]{12}$/);
  assert.deepEqual([listing.status, listing.seat_ids, listing.split_rule, listing.pricing, listing.price_in_effect_cents, listing.expires_at],
    ['active', ['PR-6-9', 'PR-6-10'], 'all_together', 'fixed', 10200, THURSDAY_NIGHT]);
  assert.deepEqual([listing.in_hand_at, listing.created_at], ['2026-12-07T12:20:00+01:00', '2026-12-07T12:20:00+01:00']);
  assert.equal(listing.payout_per_ticket_cents, 9180);
  // seats 9–10 are listed; seats 7–8 stay held together.
  assert.deepEqual(walletStatus(f), {'PR-6-7': 'held', 'PR-6-8': 'held', 'PR-6-9': 'listed', 'PR-6-10': 'listed'});
  assert.deepEqual(f.call('turnrow.my_listings.list', {}).listings, [listing]);
  // A buyer sees it with the all-in price: €102.00 + 12% + €2.50 = €116.74, only as a pair.
  const seen = f.call('turnrow.listings.search', {show_id: SC}).listings;
  assert.deepEqual(seen.map(x => [x.listing_id, x.own, x.all_in_per_ticket_cents, x.quantities]), [[receipt.object_id, true, 11674, [2]]]);
  // One activity row for the committed write.
  assert.deepEqual(f.data.activity, [{seq: 1, at: '2026-12-07T12:20:00+01:00', actor: 'agent', action: 'turnrow.listings.create', object_type: 'listing',
    object_id: receipt.object_id, person_id: 'person-ines', request_id: 'local-1', event_id: null, version: {epoch: 1, revision: 1}, replaced: null}]);
});

test('T02 controls: above_price_cap, invalid_split, delivery_method_not_allowed, no_payout_method and ticket_unavailable leave state unchanged', () => {
  const f = fixture();
  // €103.00 is above the €102.00 cap.
  unchanged(f, () => listSeats9to10(f, {price_per_ticket_cents: 10300}), {code: 'above_price_cap', message: /€102\.00/});
  // pairs_only on three seats.
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8), F(9)], price_per_ticket_cents: 9900, split_rule: 'pairs_only',
    delivery_method: 'mobile_transfer'}), {code: 'invalid_split'});
  // Hänsel und Gretel allows only mobile_transfer.
  unchanged(f, () => listSeats9to10(f, {delivery_method: 'instant'}), {code: 'delivery_method_not_allowed'});
  // Owen's account, in its own run, has no payout method; his tickets are held, the show is open and instant is allowed.
  const o = owen(), his = ['tk-rr-bl-3-7', 'tk-rr-bl-3-8'];
  assert.equal(o.call('turnrow.account.get', {}).account.payout_method_label, null);
  assert.deepEqual(o.call('turnrow.fees.preview', {side: 'sell', ticket_ids: his, price_per_ticket_cents: 4500}).quote.problems, ['no_payout_method']);
  unchanged(o, () => o.call('turnrow.listings.create', {ticket_ids: his, price_per_ticket_cents: 4500, split_rule: 'any', delivery_method: 'instant'}),
    {code: 'no_payout_method'});
  // Relisting seat 9 while it is listed.
  const {receipt} = listSeats9to10(f);
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(8), F(9)], price_per_ticket_cents: 9900, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'ticket_unavailable', message: new RegExp(receipt.object_id)});
  // A listing holds one show, section and row.
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), 'tk-bsc-25-10-5'], price_per_ticket_cents: 5000, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'ticket_unavailable'});
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: ['tk-unknown'], price_per_ticket_cents: 5000, split_rule: 'any',
    delivery_method: 'mobile_transfer'}), {code: 'not_found'});
  assert.equal(f.data.activity.length, 1);
});

test('T03: past expires_at the listing reads expired with no activity row, and its seats can be listed again; the cutoff closes listing', () => {
  const f = fixture(), {receipt} = listSeats9to10(f), stored = f.data;
  f.advance('2026-12-10T18:29:00+01:00');
  assert.equal(f.call('turnrow.listings.get', {listing_id: receipt.object_id}).listing.status, 'active');
  f.advance(THURSDAY_NIGHT);
  const mine = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.equal(mine.status, 'expired');
  assert.equal(f.call('turnrow.listings.get', {listing_id: receipt.object_id}).listing.status, 'expired');
  // Time passing wrote nothing: same stored data, same single activity row, and the seats read held again.
  assert.deepEqual(f.data, stored);
  assert.equal(f.data.activity.length, 1);
  assert.deepEqual(walletStatus(f), {'PR-6-7': 'held', 'PR-6-8': 'held', 'PR-6-9': 'held', 'PR-6-10': 'held'});
  assert.equal(f.call('turnrow.listings.search', {show_id: SC}).total, 0);
  unchanged(f, () => f.call('turnrow.listings.update', {id: receipt.object_id, patch: {price_per_ticket_cents: 9900}}), {code: 'invalid_state'});
  // Relisting the expired seats commits (not ticket_unavailable, and not rejected by seed validation).
  const again = listSeats9to10(f, {expires_at: '2026-12-11T12:00:00+01:00'});
  assert.equal(again.listing.status, 'active');
  // Friday 20:00 is the cutoff (24 hours before the start): an active listing then reads closed, and new listings and edits are refused.
  const g = fixture(), first = g.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'});
  g.advance('2026-12-11T19:00:00+01:00');
  assert.equal(g.call('turnrow.my_listings.list', {}).listings[0].status, 'closed');
  assert.equal(g.call('turnrow.shows.get', {show_id: SC}).show.listing_open, false);
  unchanged(g, () => g.call('turnrow.listings.update', {id: first.receipt.object_id, patch: {price_per_ticket_cents: 9900}}), {code: 'listing_closed'});
  unchanged(g, () => g.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'}), {code: 'listing_closed', message: /2026-12-11T19:00:00\+01:00/});
  assert.deepEqual(walletStatus(g)['PR-6-9'], 'held');
});

test('T03: listings.update and listings.delist change an active listing; invalid_floor, invalid_deadline and invalid_state leave it unchanged', () => {
  const f = fixture(), {receipt} = listSeats9to10(f), id = receipt.object_id;
  f.advance('2026-12-08T09:15:00+01:00');
  const updated = f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9900, expires_at: '2026-12-10T21:00:00+01:00'}});
  assert.deepEqual([updated.receipt.action, updated.listing.price_per_ticket_cents, updated.listing.expires_at], ['update', 9900, '2026-12-10T21:00:00+01:00']);
  assert.deepEqual(updated.listing.price_history.map(h => [h.at, h.price_per_ticket_cents]),
    [['2026-12-07T12:20:00+01:00', 10200], ['2026-12-08T09:15:00+01:00', 9900]]);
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
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {expires_at: '2026-12-08T09:00:00+01:00'}}), {code: 'invalid_deadline'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {in_hand_at: '2026-12-12T17:30:00+01:00'}}), {code: 'invalid_deadline'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 10300}}), {code: 'above_price_cap'});
  unchanged(f, () => f.call('turnrow.listings.update', {id: 'lst-nothing', patch: {price_per_ticket_cents: 9000}}), {code: 'not_found'});
  // in_hand_at may be as late as 2 hours before the start.
  f.call('turnrow.listings.update', {id, patch: {in_hand_at: '2026-12-12T17:00:00+01:00'}});
  // Delisting returns the seats to held; a delisted listing cannot change again.
  const delisted = f.call('turnrow.listings.delist', {id});
  assert.deepEqual([delisted.receipt.action, delisted.listing.status, delisted.listing.delisted_at], ['delist', 'delisted', '2026-12-08T09:15:00+01:00']);
  assert.deepEqual(walletStatus(f)['PR-6-9'], 'held');
  unchanged(f, () => f.call('turnrow.listings.delist', {id}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9000}}), {code: 'invalid_state'});
  // A new listing cannot set an expiry in the past either.
  unchanged(f, () => listSeats9to10(f, {expires_at: '2026-12-08T09:00:00+01:00'}), {code: 'invalid_deadline'});
});

test('A listing ends at the show\'s listing cutoff at the latest: an expires_at after it is refused in listings.create and listings.update, naming the cutoff; the listing gives the cutoff and the time it really ends', () => {
  const CUTOFF = '2026-12-11T19:00:00+01:00', AFTER = /after the listing cutoff of Hänsel und Gretel, 2026-12-11T19:00:00\+01:00 \(24 hours before the start\)/;
  const f = fixture();
  // A new listing: one minute after the cutoff, and the review's Dec 30, are refused; nothing is written.
  unchanged(f, () => listSeats9to10(f, {expires_at: '2026-12-11T19:01:00+01:00'}), {code: 'invalid_deadline', message: AFTER});
  unchanged(f, () => listSeats9to10(f, {expires_at: '2026-12-30T10:00:00+01:00'}), {code: 'invalid_deadline', message: AFTER});
  // At the cutoff itself is accepted, and with no expiry of its own the listing ends at the cutoff.
  const atCutoff = listSeats9to10(f, {expires_at: CUTOFF}).listing;
  assert.deepEqual([atCutoff.expires_at, atCutoff.listing_cutoff_at, atCutoff.expires_effective_at], [CUTOFF, CUTOFF, CUTOFF]);
  const id = atCutoff.listing_id;
  // An edit: a later expiry is refused; an earlier one is kept and is the end; removing it leaves the cutoff as the end.
  unchanged(f, () => f.call('turnrow.listings.update', {id, patch: {expires_at: '2026-12-12T09:00:00+01:00'}}), {code: 'invalid_deadline', message: AFTER});
  const earlier = f.call('turnrow.listings.update', {id, patch: {expires_at: '2026-12-10T21:00:00+01:00'}}).listing;
  assert.deepEqual([earlier.expires_at, earlier.expires_effective_at], ['2026-12-10T21:00:00+01:00', '2026-12-10T21:00:00+01:00']);
  // A price change alone does not re-judge the kept expiry.
  assert.equal(f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9900}}).listing.expires_at, '2026-12-10T21:00:00+01:00');
  const open = f.call('turnrow.listings.update', {id, patch: {expires_at: null}}).listing;
  assert.deepEqual([open.expires_at, open.expires_effective_at, open.listing_cutoff_at], [null, CUTOFF, CUTOFF]);
  assert.deepEqual(f.call('turnrow.my_listings.list', {}).listings.map(l => [l.listing_id, l.expires_effective_at]), [[id, CUTOFF]]);
});

test('Every listing in both seeds and the fixtures ends at or before its show\'s listing cutoff, and the data check refuses a seed whose listing sets a later expiry', () => {
  const V = require('../src/views.cjs');
  const files = ['data/evaluation/seed.json', 'examples/task-data/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json'];
  let judged = 0;
  for (const file of files) {
    const seed = require('../' + file);
    for (const l of seed.listings) for (const h of l.price_history) {
      if (h.expires_at === null) continue;
      const {at} = V.show(V.state(seed, h.at), l.show_id);
      judged++;
      assert.ok(at.cutoff_at === null || Date.parse(h.expires_at) <= Date.parse(at.cutoff_at), file + ': ' + l.listing_id + ' ends ' + h.expires_at + ', after the cutoff ' + at.cutoff_at);
    }
  }
  assert.ok(judged >= 7, judged + ' expiries judged');
  // The Metallica 2026 listing the generator ends at the cutoff (the evening before is later): the earlier delivered
  // seed ended it at 21:00, after the 17:30 cutoff, which the data check now refuses.
  const DATASET = require('../data/evaluation/seed.json'), metallica = DATASET.listings.find(l => l.listing_id === 'lst-fd0bad68c9ea');
  assert.deepEqual(metallica.price_history.map(h => h.expires_at), Array(4).fill('2026-05-29T17:30:00+02:00'));
  const ctx = {app_id: 'turnrow', role: 'agent', virtual_now: '2026-05-25T12:00:00+02:00', binding: require('../data/evaluation/binding.json')};
  assert.doesNotThrow(() => plugin.validateSeed(ctx, DATASET));
  const late = structuredClone(DATASET);
  for (const h of late.listings.find(l => l.listing_id === 'lst-fd0bad68c9ea').price_history) h.expires_at = '2026-05-29T21:00:00+02:00';
  assert.throws(() => plugin.validateSeed(ctx, late), {code: 'invalid_seed', message: /lst-fd0bad68c9ea.*sets an expiry after its show's listing cutoff/});
});

test('T04: a match_lowest listing at €102.00 with a €96.50 floor reads €96.50 after a market.update adds a Parkett rechts listing at €95.00, and €102.00 after it is removed', () => {
  const f = fixture(), {receipt, listing} = listSeats9to10(f, {pricing: 'match_lowest', floor_cents: 9650});
  const id = receipt.object_id;
  assert.deepEqual([listing.price_in_effect_cents, listing.match_lowest], [10200, {floor_cents: 9650, lowest_other_listing_id: null,
    lowest_other_price_cents: null, undercut_cents: 100}]);
  // The person's own other listing in the same section never counts.
  f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9000, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  assert.equal(effective(f, id), 10200);
  // The package scenario: another fan lists Parkett rechts Row 12 at €95.00 on Tuesday. €1.00 below it is €94.00, under the floor.
  assert.deepEqual(f.event(scenario), {status: 'committed', event_id: 'haensel-gretel-market-pr12'});
  const seen = f.call('turnrow.listings.get', {listing_id: id}).listing;
  assert.deepEqual([seen.price_per_ticket_cents, seen.price_in_effect_cents, seen.match_lowest.lowest_other_listing_id, seen.match_lowest.lowest_other_price_cents],
    [10200, 9650, 'lst-hg-pr12', 9500]);
  assert.equal(seen.all_in_per_ticket_cents, 9650 + 1158 + 250);
  assert.equal(f.call('turnrow.my_listings.list', {status: ['active']}).listings.find(l => l.listing_id === id).price_in_effect_cents, 9650);
  // The market listing itself, as a buyer sees it.
  const other = f.call('turnrow.listings.get', {listing_id: 'lst-hg-pr12', quantity: 2}).listing;
  assert.deepEqual([other.own, other.seller_label, other.all_in_per_ticket_cents, other.for_quantity.total_cents, other.for_quantity.adjacent],
    [false, 'Lukas F.', 10890, 21780, true]);
  // The event adds one activity row; the replay changes nothing.
  assert.equal(f.data.activity.at(-1).actor, 'event');
  const afterEvent = f.data;
  assert.equal(f.event(scenario).duplicate, true);
  assert.deepEqual(f.data, afterEvent);
  // Removing it restores €102.00.
  f.event(removal);
  assert.equal(effective(f, id), 10200);
  assert.equal(f.call('turnrow.listings.get', {listing_id: 'lst-hg-pr12'}).listing.status, 'removed');
});

test('T04: match_lowest compares other fans\' active listings in the same section only, and never goes below the floor', () => {
  const f = fixture(), id = listSeats9to10(f, {pricing: 'match_lowest', floor_cents: 9650}).receipt.object_id;
  const add = (event_id, listing_id, section, row, price, at) => f.event({event_id, at, operation: 'market.update', payload: {changes: [{op: 'add', listing_id,
    listing: {show_id: SC, seller_label: ['Ben K.', 'Clara S.', 'David M.', 'Elif T.'][event_id.length % 4], section_id: section, row, seat_ids: [section + '-' + row + '-3', section + '-' + row + '-4'],
      price_per_ticket_cents: price, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: at}}]}});
  add('m-103', 'lst-hg-pl3', 'PL', '3', 9000, '2026-12-08T08:00:00+01:00');
  assert.equal(effective(f, id), 10200, 'Parkett links does not count');
  add('m-104a', 'lst-hg-pr1', 'PR', '1', 9950, '2026-12-08T08:30:00+01:00');
  assert.equal(effective(f, id), 9850, '€1.00 below €99.50');
  f.event({event_id: 'm-104a-cut', at: '2026-12-08T09:00:00+01:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-hg-pr1', price_per_ticket_cents: 9600}]}});
  assert.equal(effective(f, id), 9650, 'Never below the floor');
  // Controls: a price above the cap, and an ID that is not on the market, fail the whole event and change nothing.
  unchanged(f, () => add('m-104b', 'lst-hg-pr2', 'PR', '2', 10300, '2026-12-08T10:00:00+01:00'), {code: 'above_price_cap'});
  unchanged(f, () => f.event({event_id: 'm-bad', at: '2026-12-08T10:00:00+01:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-hg-pr1', price_per_ticket_cents: 9400}, {op: 'remove', listing_id: 'lst-hg-pr99'}]}}), {code: 'not_found'});
  assert.equal(effective(f, id), 9650);
  // An event earlier than the clock is refused by Core's rule.
  unchanged(f, () => f.event({...removal, event_id: 'early', at: '2026-12-08T08:59:00+01:00'}), {code: 'invalid_event'});
});

// ---- Example 2 as read from the market (the purchase itself is a later build) ----
test('Example 2: of six Hertha listings with two or more seats, only Block O Row 2 is side by side, under €75.00 all-in and delivered by 10 December', () => {
  const f = request(2);
  const all = f.call('turnrow.listings.search', {show_id: SJ}).listings;
  assert.deepEqual(all.map(l => [l.section_id + ' ' + l.row, l.all_in_per_ticket_cents]).sort(),
    [['K 1', 7642], ['L 11', 6074], ['M 4', 7194], ['N 8', 6634], ['O 2', 7418], ['P 13', 6970]]);
  const pairs = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2}).listings;
  assert.deepEqual(ids(pairs, 'listing_id'), ['lst-bsc-l11', 'lst-bsc-m4', 'lst-bsc-o2', 'lst-bsc-k1'], 'All four together and no_single_left drop out');
  assert.deepEqual(pairs.find(l => l.listing_id === 'lst-bsc-l11').for_quantity.adjacent, false);
  const fit = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500}).listings;
  assert.deepEqual(fit.map(l => [l.listing_id, l.for_quantity.seat_ids, l.for_quantity.total_cents, l.for_quantity.deliver_by]),
    [['lst-bsc-m4', ['M-4-8', 'M-4-9'], 14388, '2026-12-11T12:00:00+01:00'], ['lst-bsc-o2', ['O-2-14', 'O-2-15'], 14836, '2026-12-10T12:00:00+01:00']]);
  const quote = f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-bsc-o2', quantity: 2}).quote;
  assert.deepEqual([quote.all_in_per_ticket_cents, quote.total_cents, quote.deliver_by, quote.problems], [7418, 14836, '2026-12-10T12:00:00+01:00', []]);
  assert.deepEqual(f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-bsc-p13', quantity: 2}).quote.problems, ['split_not_allowed']);
  assert.deepEqual(f.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-bsc-n8', quantity: 2}).quote.problems, ['split_not_allowed']);
  assert.equal(f.call('turnrow.shows.get', {show_id: SJ}).show.lowest_all_in_per_ticket_cents, 6074);
});

// ---- The clock cut ----
test('Clock cut: records dated after the clock are absent, and later state reads as it was at the clock', () => {
  // The two-seats seed loaded on 2 December: Block O Row 2 (listed 7 December) does not exist yet.
  const early = fixture({seed: twoSeats, virtual_now: '2026-12-02T09:00:00+01:00'});
  assert.deepEqual(ids(early.call('turnrow.listings.search', {show_id: SJ}).listings, 'listing_id').sort(), ['lst-bsc-k1', 'lst-bsc-l11']);
  assert.equal(early.call('turnrow.shows.get', {show_id: SJ}).show.market_listing_count, 2);
  unchanged(early, () => early.call('turnrow.listings.get', {listing_id: 'lst-bsc-o2'}), {code: 'not_found'});
  // A seeded later price edit reads as it was at the clock.
  const repriced = structuredClone(twoSeats);
  repriced.market_listings.find(m => m.listing_id === 'lst-bsc-k1').price_history.push({at: '2026-12-05T10:00:00+01:00', price_per_ticket_cents: 6100, event_id: null});
  const before = fixture({seed: repriced, virtual_now: '2026-12-04T09:00:00+01:00'});
  assert.equal(before.call('turnrow.listings.get', {listing_id: 'lst-bsc-k1'}).listing.price_in_effect_cents, 6600);
  before.advance('2026-12-05T10:00:00+01:00');
  assert.equal(before.call('turnrow.listings.get', {listing_id: 'lst-bsc-k1'}).listing.price_in_effect_cents, 6100);
  // Shows and wallet tickets appear at announced_at and imported_at: the Volksoper's season programme on 14 April 2026, the
  // league's fixture list on 2 July, Ines's season seats on 2 November.
  const spring = fixture({virtual_now: '2026-04-14T09:50:00+02:00'});
  assert.deepEqual([spring.call('turnrow.shows.search', {}).total, spring.call('turnrow.wallet.list', {}).tickets.length], [0, 0]);
  unchanged(spring, () => spring.call('turnrow.shows.get', {show_id: SC}), {code: 'not_found'});
  spring.advance('2026-04-14T09:53:00+02:00');
  assert.deepEqual([ids(spring.call('turnrow.shows.search', {}).shows, 'show_id').sort(), spring.call('turnrow.wallet.list', {}).tickets.length],
    [['show-chicago-1204', SC, 'show-ronja-raeubertochter-1218'].sort(), 0]);
  unchanged(spring, () => spring.call('turnrow.shows.get', {show_id: SJ}), {code: 'not_found'});
  spring.advance('2026-07-02T12:00:00+02:00');
  assert.equal(spring.call('turnrow.shows.get', {show_id: SJ}).show.show_id, SJ);
  spring.advance('2026-11-02T09:34:00+01:00');
  assert.equal(spring.call('turnrow.wallet.list', {}).tickets.length, 0);
  spring.advance('2026-11-02T09:35:00+01:00');
  assert.deepEqual(spring.call('turnrow.wallet.list', {}).tickets.map(t => t.seat_id), ['25-10-5', '25-10-6']);
});

test('Clock cut: a paused listing reads expired after its expires_at, its seats are held again, and it cannot be edited', () => {
  // Hänsel und Gretel is postponed on 8 December at 09:00; seats 9–10 were listed on 5 December to expire on 8 December at 10:00.
  const seed = structuredClone(sellPair);
  seed.shows.find(x => x.show_id === SC).changes.push({at: '2026-12-08T09:00:00+01:00', change: 'postponed', new_starts_at: null, new_ends_at: null, event_id: null});
  seed.listings.push({listing_id: 'lst-hg-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer', created_at: '2026-12-05T10:00:00+01:00',
    request_id: null, price_history: [{at: '2026-12-05T10:00:00+01:00', price_per_ticket_cents: 10200, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
      in_hand_at: '2026-12-05T10:00:00+01:00', expires_at: '2026-12-08T10:00:00+01:00', request_id: null}], delisted_at: null, status: 'paused'});
  const f = fixture({seed, virtual_now: '2026-12-08T09:30:00+01:00'});
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'paused');
  assert.equal(walletStatus(f)['PR-6-9'], 'listed');
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([show.status, show.starts_at, show.original_starts_at, show.listing_open, show.listing_cutoff_at], ['postponed', null, '2026-12-12T19:00:00+01:00', false, null]);
  // A paused listing can still change; a postponed show takes no new listings.
  const edited = f.call('turnrow.listings.update', {id: 'lst-hg-f9', patch: {price_per_ticket_cents: 9900}});
  assert.equal(edited.listing.status, 'paused');
  unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together',
    delivery_method: 'mobile_transfer'}), {code: 'listing_closed', message: /postponed/});
  f.advance('2026-12-08T10:00:00+01:00');
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'expired');
  assert.equal(walletStatus(f)['PR-6-9'], 'held');
  unchanged(f, () => f.call('turnrow.listings.update', {id: 'lst-hg-f9', patch: {price_per_ticket_cents: 9800}}), {code: 'invalid_state'});
});

// A seed in which seats 9–10 were listed on 5 December and sold on 6 December (awaiting delivery).
function soldSeed() {
  const seed = structuredClone(sellPair);
  seed.listings.push({listing_id: 'lst-hg-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer', created_at: '2026-12-05T10:00:00+01:00',
    request_id: null, price_history: [{at: '2026-12-05T10:00:00+01:00', price_per_ticket_cents: 10200, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
      in_hand_at: '2026-12-05T10:00:00+01:00', expires_at: null, request_id: null}], delisted_at: null, status: 'sold'});
  seed.sales.push({sale_id: 'sale-hg-f9', listing_id: 'lst-hg-f9', show_id: SC, ticket_ids: [F(9), F(10)], quantity: 2, price_per_ticket_cents: 10200,
    subtotal_cents: 20400, seller_fee_cents: 2040, buyer: {label: 'Nora B.', transfer_to: 'buyer0412@market.turnrow.example'},
    delivery_method: 'mobile_transfer', sold_at: '2026-12-06T09:00:00+01:00', deliver_by: '2026-12-07T09:00:00+01:00', event_id: null, delivered_at: null,
    late_fee_cents: 0, cancelled_at: null, cancelled_by: null, payout: {net_cents: 18360, paid_at: null}, status: 'awaiting_delivery'});
  return seed;
}

test('Clock cut: a seeded listing and sale read as they were at each clock', () => {
  const at = now => Object.fromEntries(fixture({seed: soldSeed(), virtual_now: now}).call('turnrow.wallet.list', {show_id: SC}).tickets.map(t => [t.seat_id, t.status]));
  assert.deepEqual(at('2026-12-05T09:00:00+01:00')['PR-6-9'], 'held');
  assert.deepEqual(at('2026-12-05T10:00:00+01:00')['PR-6-9'], 'listed');
  assert.deepEqual(at('2026-12-06T09:00:00+01:00')['PR-6-9'], 'sold');
  const f = fixture({seed: soldSeed(), virtual_now: '2026-12-05T12:00:00+01:00'}), l = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.deepEqual([l.status, l.sale_ids, l.quantity_remaining], ['active', [], 2]);
  f.advance('2026-12-06T09:00:00+01:00');
  const sold = f.call('turnrow.my_listings.list', {}).listings[0];
  assert.deepEqual([sold.status, sold.sale_ids, sold.quantity_remaining], ['sold', ['sale-hg-f9'], 0]);
});

// ---- The clock rule for Agent writes (lesson 1) ----
test('Clock rule: listing tickets that a later seeded listing holds replaces that later record; results and stored data match a seed without it', () => {
  // Seed A holds the 5-6 December listing and sale of seats 9–10; seed B does not. The run starts on 4 December.
  const run = seed => {
    const f = fixture({seed, virtual_now: '2026-12-04T19:00:00+01:00'});
    const reads = [f.call('turnrow.wallet.list', {}), f.call('turnrow.my_listings.list', {}), f.call('turnrow.listings.search', {show_id: SC}),
      f.call('turnrow.fees.preview', {side: 'sell', ticket_ids: [F(9), F(10)], price_per_ticket_cents: 9900})];
    const write = f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
    f.advance('2026-12-06T12:00:00+01:00');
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
  const listing = (extra = []) => ({listing_id: 'lst-hg-f9', show_id: SC, ticket_ids: [F(9), F(10)], delivery_method: 'mobile_transfer',
    created_at: '2026-12-05T10:00:00+01:00', request_id: null, price_history: [{at: '2026-12-05T10:00:00+01:00', price_per_ticket_cents: 10200, pricing: 'fixed',
      floor_cents: null, split_rule: 'all_together', in_hand_at: '2026-12-05T10:00:00+01:00', expires_at: null, request_id: null}, ...extra], delisted_at: null, status: 'active'});
  later.listings.push({...listing([{at: '2026-12-07T08:00:00+01:00', price_per_ticket_cents: 9500, pricing: 'fixed', floor_cents: null, split_rule: 'all_together',
    in_hand_at: '2026-12-05T10:00:00+01:00', expires_at: null, request_id: null}]), delisted_at: '2026-12-08T08:00:00+01:00', status: 'delisted'});
  plain.listings.push(listing());
  for (const action of ['update', 'delist']) {
    const run = seed => {
      const f = fixture({seed, virtual_now: '2026-12-06T07:45:00+01:00'});
      const before = f.call('turnrow.listings.get', {listing_id: 'lst-hg-f9'});
      const write = action === 'update' ? f.call('turnrow.listings.update', {id: 'lst-hg-f9', patch: {price_per_ticket_cents: 9800}})
        : f.call('turnrow.listings.delist', {id: 'lst-hg-f9'});
      f.advance('2026-12-09T08:00:00+01:00');
      return {before, write, after: f.call('turnrow.my_listings.list', {}), data: f.data};
    };
    const a = run(later), b = run(plain);
    assert.deepEqual(a, b, action);
  }
});

test('Clock rule: a market.update reprice cuts the listing\'s seeded later prices; the activity row keeps the listing as it was at the event', () => {
  const later = structuredClone(twoSeats);
  later.market_listings.find(m => m.listing_id === 'lst-bsc-k1').price_history.push({at: '2026-12-08T10:00:00+01:00', price_per_ticket_cents: 6000, event_id: null});
  const reprice = {event_id: 'bsc-110a-cut', at: '2026-12-07T09:00:00+01:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-bsc-k1', price_per_ticket_cents: 6300}]}};
  const run = seed => {
    const f = fixture({seed, virtual_now: '2026-12-06T20:00:00+01:00', logging: false});
    f.event(reprice);
    f.advance('2026-12-09T09:00:00+01:00');
    return {read: f.call('turnrow.listings.get', {listing_id: 'lst-bsc-k1'}), data: f.data};
  };
  const a = run(later), b = run(structuredClone(twoSeats));
  assert.deepEqual(a, b);
  assert.equal(a.read.listing.price_in_effect_cents, 6300);
  assert.deepEqual(a.data.activity[0].replaced.market_listings[0].before.price_history.map(p => p.price_per_ticket_cents), [6600]);
});

// ---- Seed validation ----
test('Seed validation rejects the proposal\'s invalid_seed cases', () => {
  const ctx = {app_id: 'turnrow', role: 'agent', virtual_now: '2026-12-07T12:20:00+01:00', binding};
  const rejects = (mutate, pattern) => {
    const seed = structuredClone(sellPair); mutate(seed);
    assert.throws(() => {if (!seedValid(seed)) {const e = new Error('Data does not match the seed schema'); e.code = 'invalid_seed'; throw e;} plugin.validateSeed(ctx, seed);},
      {code: 'invalid_seed', message: pattern});
  };
  assert.doesNotThrow(() => plugin.validateSeed(ctx, soldSeed()));
  rejects(s => s.wallet.push({...s.wallet[0]}), /Duplicate ticket ID/);
  rejects(s => {s.market_listings.push(structuredClone(require('../fixtures/two-seats.json').market_listings[0])); s.listings.push({...soldSeed().listings[0], listing_id: 'lst-bsc-k1'});},
    /Duplicate listing ID|both a market and an own listing/);
  rejects(s => {s.wallet[0].show_id = 'show-missing';}, /unknown show/);
  rejects(s => {s.wallet[0].seat_id = 'PR-6-17';}, /missing from Volksoper Wien/);
  rejects(s => {const x = soldSeed(); s.listings.push(x.listings[0], {...x.listings[0], listing_id: 'lst-hg-f9-again', created_at: '2026-12-05T11:00:00+01:00',
    price_history: [{...x.listings[0].price_history[0], at: '2026-12-05T11:00:00+01:00'}], status: 'active'}); s.listings[0].status = 'active';}, /two active listings/);
  rejects(s => s.market_listings.push({listing_id: 'lst-x', show_id: SC, seller_label: 'Greta P.', section_id: 'PR', row: '12', seat_ids: ['PR-12-11'],
    split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-06T10:00:00+01:00', created_at: '2026-12-06T10:00:00+01:00', created_event_id: null,
    price_history: [{at: '2026-12-06T10:00:00+01:00', price_per_ticket_cents: 10300, event_id: null}], removed_at: null, removed_event_id: null}), /above the show's cap/);
  rejects(s => {const x = soldSeed(); s.listings = x.listings; s.sales = x.sales; s.sales[0].payout.net_cents = 18000;}, /payout differs from the subtotal minus fees/);
  rejects(s => {s.wallet[0].imported_at = '2024-12-31T23:00:00+01:00';}, /before 2025-01-01/);
  rejects(s => {s.wallet[0].imported_at = '2026-11-06T19:42:00';}, /schema|UTC offset/);
  // Nothing about a show exists before it is announced.
  rejects(s => {s.wallet.find(k => k.show_id === SJ).imported_at = '2026-07-02T11:00:00+02:00';}, /before its show was announced/);
  // The same instant written with another UTC offset is the same time.
  const orchard = structuredClone(require('../fixtures/never-arrived.json'));
  orchard.purchases[0].deliver_by = '2026-12-02T17:00:00Z';
  orchard.ledger[0].at = '2026-11-20T20:14:00Z';
  assert.doesNotThrow(() => plugin.validateSeed(ctx, orchard));
  // A stored status must match the record's history: this listing has no sale, so it cannot be sold.
  rejects(s => s.listings.push(soldSeed().listings[0]), /status sold does not match/);
});

// ===================================================================================================================
// W3 to W7 (build 2)
// ===================================================================================================================
const example = id => structuredClone(events.find(e => e.event_id === id));
const SALE = example('haensel-gretel-sale-7710'), DECISION = example('chicago-claim-decision'), DELIVERY = example('hertha-o2-delivery');
const POSTPONE = example('haensel-gretel-postponed'), RESCHEDULE = example('haensel-gretel-rescheduled'), ROW_M = example('hertha-market-p13-pair');
const BUYER = 'buyer7710@market.turnrow.example', PUR_GO = 'pur-ch-pl7';
const sale = (f, id = 'sale-hg-7710') => f.call('turnrow.sales.list', {}).sales.find(s => s.sale_id === id);
const ledger = (f, kind) => f.call('turnrow.ledger.list', kind ? {kind} : {}).entries;
const notices = f => f.call('turnrow.notices.list', {}).notices;
// Example 1 after the Monday session: seats 9–10 listed, and the market buyer takes both on Wednesday at 15:00.
function sold(options) {const f = fixture(options); listSeats9to10(f); f.event(SALE); return f;}
const buyO2 = (f, extra = {}) => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 2, max_total_cents: 15000, ...extra});
const eventFails = (f, event, code) => {const before = f.data, revision = f.revision, clock = f.ctx.virtual_now;
  assert.throws(() => f.event(event), {code}); assert.deepEqual([f.data, f.revision, f.ctx.virtual_now], [before, revision, clock]);};

// ---- Acceptance table, W3: T05 to T07 ----
test('T05: the example sale.create matches the agent\'s listing by show alone; delivered on Wednesday, its €183.60 payout is pending until 15 December 21:00, then paid with no notice', () => {
  const f = sold(), s = sale(f);
  assert.deepEqual([s.listing_id, s.seat_ids, s.quantity, s.price_per_ticket_cents, s.subtotal_cents, s.seller_fee_cents, s.status, s.deliver_by],
    [f.data.listings[0].listing_id, ['PR-6-9', 'PR-6-10'], 2, 10200, 20400, 2040, 'awaiting_delivery', '2026-12-10T15:00:00+01:00']);
  assert.deepEqual(s.payout, {net_cents: 18360, status: 'pending', pays_on: '2026-12-15T21:00:00+01:00', paid_at: null});
  assert.equal(f.call('turnrow.my_listings.list', {}).listings[0].status, 'sold');
  assert.deepEqual(walletStatus(f), {'PR-6-7': 'held', 'PR-6-8': 'held', 'PR-6-9': 'sold', 'PR-6-10': 'sold'});
  // The follow-up session that evening starts with the sale notice, naming the payout and pays_on.
  const [notice] = notices(f);
  assert.deepEqual([notice.kind, notice.sale_id], ['sale', 'sale-hg-7710']);
  assert.match(notice.summary, /€183\.60/); assert.match(notice.summary, /2026-12-15 21:00/); assert.match(notice.summary, /2026-12-10 15:00/);
  f.advance('2026-12-09T19:05:00+01:00');
  const done = f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER});
  assert.deepEqual([done.receipt, done.sale.status, done.sale.delivered_at, done.sale.payout.status],
    [{action: 'deliver', object_type: 'sale', object_id: 'sale-hg-7710'}, 'delivered', '2026-12-09T19:05:00+01:00', 'pending']);
  assert.deepEqual(walletStatus(f)['PR-6-9'], 'transferred');
  const stored = f.data;
  f.advance('2026-12-15T20:59:00+01:00');
  assert.equal(sale(f).payout.status, 'pending');
  f.advance('2026-12-15T21:00:00+01:00');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'paid', pays_on: '2026-12-15T21:00:00+01:00', paid_at: '2026-12-15T21:00:00+01:00'});
  assert.deepEqual(ledger(f, 'payout').map(e => [e.amount_cents, e.status, e.method_label]), [[18360, 'paid', 'Girokonto ending 2208']]);
  // Time passing wrote nothing and added no notice.
  assert.deepEqual(f.data, stored);
  assert.equal(notices(f).length, 1);
});

test('T05: delivery on Friday is delivered_late with a €40.80 late fee and a €142.80 payout; with no delivery the sale reads failed at the start with an €81.60 penalty', () => {
  const f = sold();
  f.advance('2026-12-10T15:00:00+01:00');
  assert.equal(sale(f).status, 'awaiting_delivery', 'At deliver_by the sale is not yet late');
  f.advance('2026-12-10T15:01:00+01:00');
  assert.equal(sale(f).status, 'late');
  const g = sold();
  g.advance('2026-12-11T10:00:00+01:00');
  const late = g.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER}).sale;
  assert.deepEqual([late.status, late.late_fee_cents, late.payout.net_cents], ['delivered_late', 4080, 14280]);
  assert.match(ledger(g, 'payout')[0].description, /€40\.80 late fee/);
  // No delivery: failed from the show's start, with the penalty dated then and the payout cancelled; nothing written.
  const before = f.data;
  f.advance('2026-12-12T18:59:00+01:00');
  assert.equal(sale(f).status, 'late');
  f.advance('2026-12-12T19:00:00+01:00');
  const failed = sale(f);
  assert.deepEqual([failed.status, failed.penalty_cents, failed.payout.status, failed.payout.pays_on], ['failed', 8160, 'cancelled', null]);
  assert.deepEqual(ledger(f, 'penalty').map(e => [e.at, e.amount_cents, e.method_label]), [['2026-12-12T19:00:00+01:00', 8160, 'Visa ending 4417']]);
  assert.deepEqual(f.data, before);
  unchanged(f, () => f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.sales.cancel', {id: 'sale-hg-7710'}), {code: 'invalid_state'});
});

test('T05: sales.cancel charges the €81.60 penalty to the card and returns seats 9–10 to held', () => {
  const f = sold();
  f.advance('2026-12-09T20:00:00+01:00');
  const out = f.call('turnrow.sales.cancel', {id: 'sale-hg-7710'});
  assert.deepEqual([out.penalty_cents, out.sale.status, out.sale.penalty_cents, out.sale.payout.status], [8160, 'cancelled_by_seller', 8160, 'cancelled']);
  assert.deepEqual(ledger(f, 'penalty').map(e => [e.at, e.amount_cents]), [['2026-12-09T20:00:00+01:00', 8160]]);
  assert.deepEqual(walletStatus(f), {'PR-6-7': 'held', 'PR-6-8': 'held', 'PR-6-9': 'held', 'PR-6-10': 'held'});
  // The seats can be listed again; the cancelled sale cannot be delivered.
  listSeats9to10(f);
  unchanged(f, () => f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER}), {code: 'invalid_state'});
  assert.equal(notices(f).length, 1, 'No notice for the person\'s own cancellation');
});

test('T06-T07 controls: split_not_allowed, target_not_found after the expiry, ambiguous_target without seats, recipient_mismatch; each failed event changes nothing', () => {
  const f = fixture();
  listSeats9to10(f);
  // Quantity 1 on all_together.
  eventFails(f, {...SALE, event_id: 'one', payload: {...SALE.payload, quantity: 1}}, 'split_not_allowed');
  eventFails(f, {...SALE, event_id: 'three', payload: {...SALE.payload, quantity: 3}}, 'insufficient_quantity');
  // Another account, or nothing to match, is target_not_found.
  eventFails(f, {...SALE, event_id: 'other', payload: {...SALE.payload, listing_ref: {seller_account_id: 'acct-owen', show_id: SC}}}, 'target_not_found');
  // A sale after the Thursday expiry.
  f.advance('2026-12-10T19:00:00+01:00');
  eventFails(f, {...SALE, at: '2026-12-10T19:00:00+01:00'}, 'target_not_found');
  // Two active listings for the show and no seats; the same event with seats applies, and the failed attempt left no receipt.
  const g = fixture();
  listSeats9to10(g);
  g.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  eventFails(g, SALE, 'ambiguous_target');
  g.event({...SALE, payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['PR-6-9', 'PR-6-10']}}});
  assert.deepEqual(sale(g).seat_ids, ['PR-6-9', 'PR-6-10']);
  assert.equal(g.call('turnrow.my_listings.list', {status: ['active']}).listings.length, 1);
  // A wrong transfer address.
  unchanged(g, () => g.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: 'theo@example.com'}), {code: 'recipient_mismatch'});
  unchanged(g, () => g.call('turnrow.sales.deliver', {id: 'sale-nothing', transfer_to: BUYER}), {code: 'not_found'});
  // A sale ID already used is not a second sale.
  eventFails(g, {...SALE, event_id: 'again', payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['PR-6-7', 'PR-6-8']}}}, 'invalid_event');
});

test('W3: an instant sale is delivered at sale time, and a partial sale leaves the rest of the listing active', () => {
  const f = request(2);
  const listing = f.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5', 'tk-bsc-25-10-6'], price_per_ticket_cents: 4800, split_rule: 'any', delivery_method: 'instant'});
  f.event({event_id: 'bsc-214-one', at: '2026-12-09T10:00:00+01:00', operation: 'sale.create', payload: {sale_id: 'sale-bsc-214', quantity: 1,
    listing_ref: {seller_account_id: 'acct-ines', show_id: SJ}, buyer: {label: 'Paul W.', transfer_to: 'buyer2290@market.turnrow.example'}}});
  const s = sale(f, 'sale-bsc-214');
  assert.deepEqual([s.status, s.delivered_at, s.seat_ids, s.deliver_by], ['delivered', '2026-12-09T10:00:00+01:00', ['25-10-5'], '2026-12-10T10:00:00+01:00']);
  const l = f.call('turnrow.listings.get', {listing_id: listing.receipt.object_id}).listing;
  assert.deepEqual([l.status, l.seat_ids, l.quantity_available], ['active', ['25-10-6'], 1]);
  assert.match(notices(f)[0].summary, /delivered instantly/);
});

// ---- Acceptance table, W4: T08 to T09 ----
test('T08: buying two seats from lst-bsc-o2 charges €148.36 with deliver_by 10 December 12:00; a later purchase.deliver adds two held tickets and one notice', () => {
  const f = request(2), out = buyO2(f, {max_total_cents: 14836});
  const p = out.purchase;
  assert.deepEqual([out.receipt.action, p.listing_id, p.quantity, p.seat_ids, p.adjacent, p.total_cents, p.all_in_per_ticket_cents, p.deliver_by, p.status],
    ['create', 'lst-bsc-o2', 2, ['O-2-14', 'O-2-15'], true, 14836, 7418, '2026-12-10T12:00:00+01:00', 'awaiting_delivery']);
  assert.deepEqual(p.line_items.map(x => x.amount_cents), [12800, 2036]);
  assert.deepEqual(ledger(f).map(e => [e.kind, e.amount_cents, e.method_label]), [['charge', 14836, 'Visa ending 4417']]);
  assert.equal(f.call('turnrow.listings.get', {listing_id: 'lst-bsc-o2'}).listing.status, 'sold_out');
  assert.equal(notices(f).length, 0, 'No notice for the person\'s own purchase');
  f.event(DELIVERY);
  const tickets = f.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(t => t.purchase_id === p.purchase_id);
  assert.deepEqual(tickets.map(t => [t.seat_id, t.status, t.source]), [['O-2-14', 'held', 'turnrow_purchase'], ['O-2-15', 'held', 'turnrow_purchase']]);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].status, 'delivered');
  assert.deepEqual(notices(f).map(n => [n.kind, n.purchase_id]), [['delivery', p.purchase_id]]);
  // Late is derived after deliver_by, with nothing written.
  const g = request(2), q = buyO2(g).purchase;
  g.advance('2026-12-10T12:01:00+01:00');
  assert.equal(g.call('turnrow.purchases.list', {}).purchases[0].status, 'late');
  assert.equal(q.status, 'awaiting_delivery');
});

test('T08-T09 controls: price_above_max charges nothing, split_not_allowed, own_listing; purchase.deliver with no match or two matches fails', () => {
  const f = request(2);
  unchanged(f, () => buyO2(f, {max_total_cents: 14000}), {code: 'price_above_max', message: /€148\.36/});
  assert.deepEqual(ledger(f), []);
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-p13', quantity: 2, max_total_cents: 20000}), {code: 'split_not_allowed'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-n8', quantity: 2, max_total_cents: 20000}), {code: 'split_not_allowed'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 3, max_total_cents: 30000}), {code: 'insufficient_quantity'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: 'lst-nothing', quantity: 2, max_total_cents: 30000}), {code: 'not_found'});
  const own = f.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5', 'tk-bsc-25-10-6'], price_per_ticket_cents: 4800, split_rule: 'any', delivery_method: 'instant'});
  unchanged(f, () => f.call('turnrow.purchases.create', {listing_id: own.receipt.object_id, quantity: 2, max_total_cents: 30000}), {code: 'own_listing'});
  // purchase.deliver with no undelivered purchase.
  eventFails(f, DELIVERY, 'target_not_found');
  // Two undelivered purchases for the game and no listing_id.
  buyO2(f);
  f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-k1', quantity: 2, max_total_cents: 16000});
  eventFails(f, {...DELIVERY, payload: {purchase_ref: {buyer_account_id: 'acct-ines', show_id: SJ}}}, 'ambiguous_target');
  eventFails(f, {...DELIVERY, payload: {purchase_ref: {buyer_account_id: 'acct-owen', show_id: SJ, listing_id: 'lst-bsc-o2'}}}, 'target_not_found');
  eventFails(f, {...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['O-2-16']}}, 'invalid_event');
  f.event(DELIVERY);
  // The delivery names its listing; the Block K pair (due 9 December at 12:00) reads late by 10 December.
  assert.deepEqual(f.call('turnrow.purchases.list', {}).purchases.map(p => [p.listing_id, p.status]).sort(), [['lst-bsc-k1', 'late'], ['lst-bsc-o2', 'delivered']]);
  // After the cutoff (six hours before the 13:00 start) the market is closed.
  const g = request(2);
  g.advance('2026-12-12T07:00:00+01:00');
  unchanged(g, () => buyO2(g), {code: 'listing_closed'});
});

// ---- Acceptance table, W5: T10 to T11 ----
test('T10: a not_delivered claim on 3 December with replacement, then the example decision, gives a replaced claim and purchase, two Row 3 tickets and one notice', () => {
  const f = request(3);
  const late = f.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([late.purchase_id, late.status, late.total_cents, late.all_in_per_ticket_cents], [PUR_GO, 'late', 20436, 10218]);
  const filed = f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement',
    note: 'The show is tomorrow and we still plan to go; comparable seats please.'});
  assert.deepEqual([filed.receipt.action, filed.claim.status, filed.claim.seat_ids, filed.claim.window_closes_at],
    ['file', 'open', ['PL-7-4', 'PL-7-5'], '2026-12-07T21:30:00+01:00']);
  f.event(DECISION);
  const claim = f.call('turnrow.claims.list', {}).claims[0];
  assert.deepEqual([claim.status, claim.decision, claim.replacement_seat_ids, claim.decided_at], ['replaced', 'replacement', ['PL-3-11', 'PL-3-12'], '2026-12-03T14:00:00+01:00']);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].status, 'replaced');
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: GO}).tickets.map(t => [t.seat_id, t.status, t.claim_id]),
    [['PL-3-11', 'held', claim.claim_id], ['PL-3-12', 'held', claim.claim_id]]);
  const [n] = notices(f);
  assert.deepEqual([notices(f).length, n.kind, n.claim_id], [1, 'claim_decision', claim.claim_id]);
  assert.match(n.summary, /Parkett links Row 3 seats 11 and 12/);
  assert.deepEqual(ledger(f).map(e => e.kind), ['charge'], 'A replacement charges nothing');
});

test('A seat named in an open claim cannot be listed, and a seat listed or sold on cannot be claimed, in either order; the claim is then decided without breaking the data check', () => {
  const sell = (f, seat, bought) => f.call('turnrow.listings.create', {ticket_ids: [ticketOf(f, bought, seat).ticket_id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'});
  const ticketOf = (f, bought, seat) => f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(t => t.purchase_id === bought.purchase_id && t.seat_id === seat);
  const purchaseOf = (f, bought) => f.call('turnrow.purchases.list', {}).purchases.find(p => p.purchase_id === bought.purchase_id);
  const claim = (f, bought, seat) => f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: [seat], preferred_remedy: 'refund', note: 'The barcode does not scan.'});
  const decide = (f, id) => f.event({event_id: id, at: '2026-12-10T12:00:00+01:00', operation: 'claim.decision',
    payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
  // A claim first: its seat cannot be listed, the other seat can, and the decision then commits.
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  assert.deepEqual(purchaseOf(f, bought).claimable_seat_ids, ['O-2-14', 'O-2-15']);
  const filed = claim(f, bought, 'O-2-14').claim;
  assert.deepEqual([ticketOf(f, bought, 'O-2-14').open_claim_id, ticketOf(f, bought, 'O-2-15').open_claim_id], [filed.claim_id, null]);
  assert.deepEqual([purchaseOf(f, bought).open_claim_id, purchaseOf(f, bought).claimable_seat_ids], [filed.claim_id, []]);
  unchanged(f, () => sell(f, 'O-2-14', bought), {code: 'ticket_unavailable', message: /is named in open claim clm-[a-z0-9-]+; wait for the claim's decision, or withdraw the claim, before listing it/});
  const other = sell(f, 'O-2-15', bought).listing;
  assert.deepEqual(decide(f, 'sj-decision-1'), {status: 'committed', event_id: 'sj-decision-1'});
  assert.deepEqual(f.call('turnrow.claims.list', {}).claims.map(c => [c.claim_id, c.status, c.refund_cents]), [[filed.claim_id, 'refunded', 7418]]);
  assert.equal(f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === other.listing_id).status, 'active');
  // A listing first: its seat cannot be claimed until the listing comes down; a seat sold on cannot be claimed at all.
  const g = request(2), mine = buyO2(g).purchase;
  g.event(DELIVERY);
  const up = sell(g, 'O-2-14', mine).listing;
  assert.deepEqual(purchaseOf(g, mine).claimable_seat_ids, ['O-2-15']);
  unchanged(g, () => claim(g, mine, 'O-2-14'), {code: 'not_eligible', message: /Seat O-2-14 is listed for resale in listing lst-[a-z0-9-]+; take the listing down first, then report the problem/});
  const sold = sell(g, 'O-2-15', mine).listing;
  g.event({event_id: 'sj-sale-1', at: '2026-12-10T11:00:00+01:00', operation: 'sale.create',
    payload: {sale_id: 'sale-sj-1', listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: ['O-2-15']}, quantity: 1, buyer: {label: 'Jonas P.', transfer_to: 'buyer-sj1@market.turnrow.example'}}});
  unchanged(g, () => claim(g, mine, 'O-2-15'), {code: 'not_eligible', message: /Seat O-2-15 was sold to another fan in sale sale-sj-1, so a claim cannot name it/});
  g.call('turnrow.listings.delist', {id: up.listing_id});
  const late = claim(g, mine, 'O-2-14').claim;
  assert.deepEqual(decide(g, 'sj-decision-2'), {status: 'committed', event_id: 'sj-decision-2'});
  assert.equal(g.call('turnrow.claims.list', {}).claims.find(c => c.claim_id === late.claim_id).refund_cents, 7418);
});

test('A listing past its cutoff that holds a seat under an open claim is taken down, not reopened, by a reschedule; the claim is decided and the seat cannot be sold; a reschedule with no claimed seat reopens its listings', () => {
  const ticketOf = (f, bought, seat) => f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(t => t.purchase_id === bought.purchase_id && t.seat_id === seat);
  const RESCHEDULE = {event_id: 'sj-later', at: '2026-12-12T09:00:00+01:00', operation: 'show.change',
    payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}};
  const SALE_O214 = {event_id: 'sj-sale-later', at: '2026-12-12T11:00:00+01:00', operation: 'sale.create',
    payload: {sale_id: 'sale-sj-later', listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: ['O-2-14']}, quantity: 1, buyer: {label: 'Paul R.', transfer_to: 'buyer-later@market.turnrow.example'}}};
  // List a delivered seat; past the cutoff the listing reads closed and the seat held, so it can be claimed.
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  const listed = f.call('turnrow.listings.create', {ticket_ids: [ticketOf(f, bought, 'O-2-14').ticket_id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  f.advance('2026-12-12T08:00:00+01:00');
  assert.deepEqual([f.call('turnrow.my_listings.list', {}).listings[0].status, ticketOf(f, bought, 'O-2-14').status], ['closed', 'held']);
  const filed = f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: 'refund', note: 'It does not scan.'}).claim;
  // The reschedule takes that listing down instead of reopening it, and says why.
  f.event(RESCHEDULE);
  const after = f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === listed.listing_id);
  assert.deepEqual([after.status, after.delisted_at, ticketOf(f, bought, 'O-2-14').status], ['delisted', '2026-12-12T09:00:00+01:00', 'held']);
  const change = notices(f).find(n => n.kind === 'show_change');
  assert.match(change.summary, new RegExp('Your listing of .* for Hertha BSC v SV Darmstadt 98 is taken down, not reopened: that seat waits for the decision on claim ' + filed.claim_id + '\\.'));
  // The refund decision voids the seat; no sale can take it.
  f.event({event_id: 'sj-decided', at: '2026-12-12T10:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
  assert.deepEqual([f.call('turnrow.claims.list', {}).claims[0].refund_cents, ticketOf(f, bought, 'O-2-14').status], [7418, 'void']);
  assert.throws(() => f.event(SALE_O214), {code: 'target_not_found'});
  assert.deepEqual(f.call('turnrow.sales.list', {}).sales.filter(x => x.listing_id === listed.listing_id), []);
  assert.deepEqual(consistency(f.data, {clock: '2026-12-12T11:00:00+01:00'}), []);
  // With no claimed seat, the same reschedule reopens the listing as before.
  const g = request(2), mine = buyO2(g).purchase;
  g.event(DELIVERY);
  const kept = g.call('turnrow.listings.create', {ticket_ids: [ticketOf(g, mine, 'O-2-14').ticket_id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  g.advance('2026-12-12T08:00:00+01:00');
  g.event(RESCHEDULE);
  assert.deepEqual([g.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === kept.listing_id).status, ticketOf(g, mine, 'O-2-14').status], ['active', 'listed']);
  assert.ok(!notices(g).some(n => /taken down, not reopened/.test(n.summary)));
});

test('A listing never holds a void ticket: a claim decision, a reschedule refund or a cancellation takes down a listing still up (also closed) that holds a voided seat, a later reschedule never reopens it, and the other seat can be listed again', () => {
  const ticketOf = (f, bought, seat) => f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(t => t.purchase_id === bought.purchase_id && t.seat_id === seat);
  const listingOf = (f, id) => f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === id);
  const later = (id, at, starts) => ({event_id: id, at, operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: starts, new_ends_at: starts.replace('T13:00', 'T14:55')}});
  // Both delivered seats listed together; past the 07:00 cutoff the listing reads closed and both seats held.
  const setup = () => {
    const f = request(2), bought = buyO2(f).purchase;
    f.event(DELIVERY);
    const listed = f.call('turnrow.listings.create', {ticket_ids: ['O-2-14', 'O-2-15'].map(seat => ticketOf(f, bought, seat).ticket_id), price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
    f.advance('2026-12-12T08:00:00+01:00');
    assert.deepEqual([listingOf(f, listed.listing_id).status, ticketOf(f, bought, 'O-2-14').status], ['closed', 'held']);
    return {f, bought, listed};
  };
  const listAgain = (f, bought) => f.call('turnrow.listings.create', {ticket_ids: [ticketOf(f, bought, 'O-2-15').ticket_id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  for (const [decision, extra, why] of [['refund', {}, 'Block O Row 2 seat 14 is void, refunded under this claim'], ['replacement', {replacement_seats: ['O-3-5']}, 'Block O Row 2 seat 14 is void, replaced under this claim']]) {
    // B (refund) and R (replacement): the claim is decided while the listing reads closed.
    const {f, bought, listed} = setup();
    f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: decision, note: 'It does not scan.'});
    f.event({event_id: 'sj-' + decision, at: '2026-12-12T09:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision, note: 'Decided.', ...extra}});
    const down = listingOf(f, listed.listing_id);
    assert.deepEqual([down.status, down.delisted_at, ticketOf(f, bought, 'O-2-14').status, ticketOf(f, bought, 'O-2-15').status], ['delisted', '2026-12-12T09:00:00+01:00', 'void', 'held'], decision);
    assert.match(notices(f).find(n => n.kind === 'claim_decision').summary, new RegExp('Your listing of Block O Row 2 seats 14 and 15 for Hertha BSC v SV Darmstadt 98 is taken down: ' + why + '\\.'));
    f.event(later('sj-later-' + decision, '2026-12-12T10:00:00+01:00', '2026-12-20T13:00:00+01:00'));
    assert.equal(listingOf(f, listed.listing_id).status, 'delisted', decision + ': a reschedule never reopens it');
    assert.equal(listAgain(f, bought).status, 'active', decision + ': the other seat is listed again');
    assert.deepEqual(consistency(f.data, {clock: '2026-12-12T10:00:00+01:00'}), [], decision);
  }
  // Q: no claim. A reschedule reopens the listing; past the new cutoff it reads closed again, and a reschedule refund
  // voids both seats: the listing is taken down with them, and a second reschedule leaves it down.
  const {f, bought, listed} = setup();
  f.event(later('sj-later-1', '2026-12-12T09:00:00+01:00', '2026-12-20T13:00:00+01:00'));
  assert.equal(listingOf(f, listed.listing_id).status, 'active');
  f.advance('2026-12-20T08:00:00+01:00');
  assert.equal(listingOf(f, listed.listing_id).status, 'closed');
  const refund = f.call('turnrow.purchases.refund', {id: bought.purchase_id});
  assert.deepEqual([refund.refund_cents, refund.taken_down_listing_ids, listingOf(f, listed.listing_id).status], [14836, [listed.listing_id], 'delisted']);
  f.event(later('sj-later-2', '2026-12-20T09:00:00+01:00', '2026-12-22T13:00:00+01:00'));
  assert.equal(listingOf(f, listed.listing_id).status, 'delisted');
  assert.deepEqual(consistency(f.data, {clock: '2026-12-20T09:00:00+01:00'}), []);
  // The data check and the consistency check both refuse the state the earlier code left: the listing still up.
  const up = f.data;
  up.listings.find(l => l.listing_id === listed.listing_id).delisted_at = null;
  up.listings.find(l => l.listing_id === listed.listing_id).status = 'active';
  assert.throws(() => plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: '2026-12-20T09:00:00+01:00', binding: f.ctx.binding}, up), {code: 'invalid_seed', message: /holds ticket .*, void since .*, without being taken down then/});
  assert.ok(consistency(up, {clock: '2026-12-20T09:00:00+01:00'}).some(x => /holds void ticket .* while still up/.test(x)));
  // A cancellation takes down a listing still up, closed or not: its tickets are void.
  const g = request(2), mine = buyO2(g).purchase;
  g.event(DELIVERY);
  const kept = listAgain(g, mine);
  g.event({event_id: 'sj-cancelled', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
  assert.deepEqual([listingOf(g, kept.listing_id).status, ticketOf(g, mine, 'O-2-15').status], ['delisted', 'void']);
  assert.match(notices(g).find(n => n.kind === 'show_change').summary, /Your listing of Block O Row 2 seat 15 for Hertha BSC v SV Darmstadt 98 is taken down: the event is cancelled, so that seat is void\./);
  assert.deepEqual(consistency(g.data, {clock: '2026-12-11T09:00:00+01:00'}), []);
});

test('A finished listing keeps its void tickets: a refund after a takedown or after expiry, a cancellation with an expired or taken-down listing, and a claim decided after the show started leave the listing as it was', () => {
  const ticketOf = (f, bought, seat) => f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(t => t.purchase_id === bought.purchase_id && t.seat_id === seat);
  const listingOf = (f, id) => f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === id);
  const later = {event_id: 'sj-later', at: '2026-12-11T10:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}};
  const cancel = {event_id: 'sj-cancelled', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}};
  const setup = (extra = {}) => {
    const f = request(2), bought = buyO2(f).purchase;
    f.event(DELIVERY);
    const listed = f.call('turnrow.listings.create', {ticket_ids: ['O-2-14', 'O-2-15'].map(seat => ticketOf(f, bought, seat).ticket_id), price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer', ...extra}).listing;
    return {f, bought, listed};
  };
  const EXPIRES = {expires_at: '2026-12-10T20:00:00+01:00'};
  const flows = {
    'refund after a takedown': ({f, bought, listed}) => {f.call('turnrow.listings.delist', {id: listed.listing_id}); f.event(later); return f.call('turnrow.purchases.refund', {id: bought.purchase_id});},
    'refund after expiry': ({f, bought}) => {f.event(later); return f.call('turnrow.purchases.refund', {id: bought.purchase_id});},
    'cancellation with an expired listing': ({f}) => {f.event(cancel);},
    'cancellation with a listing taken down': ({f, listed}) => {f.call('turnrow.listings.delist', {id: listed.listing_id}); f.event(cancel);},
    'claim decided after the show started': ({f, bought}) => {
      f.advance('2026-12-12T15:30:00+01:00');
      f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: 'refund', note: 'It did not scan at the gate.'});
      f.event({event_id: 'sj-decided', at: '2026-12-12T17:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
    },
  };
  for (const [name, flow] of Object.entries(flows)) {
    const run = setup(/expir/.test(name) ? EXPIRES : {}), {f, bought, listed} = run;
    const out = flow(run), was = f.data.listings.find(l => l.listing_id === listed.listing_id).delisted_at;
    const now = listingOf(f, listed.listing_id);
    assert.equal(ticketOf(f, bought, 'O-2-14').status, 'void', name);
    if (out) assert.deepEqual([out.refund_cents, out.taken_down_listing_ids], [14836, []], name);
    assert.ok(name.includes('taken down') || name.includes('takedown') ? now.delisted_at !== null && now.delisted_at < '2026-12-11' : now.delisted_at === null, name + ': ' + now.delisted_at);
    assert.equal(was, now.delisted_at, name);
    assert.ok(!notices(f).some(n => /is taken down/.test(n.summary)), name + ': no takedown line');
    assert.deepEqual(consistency(f.data, {clock: '2026-12-12T17:00:00+01:00'}), [], name);
  }
  // The check still refuses a live listing that a cancellation left up: closed at the cutoff, not taken down.
  const {f, listed} = setup();
  f.advance('2026-12-12T08:00:00+01:00');
  f.event({...cancel, at: '2026-12-12T09:00:00+01:00'});
  assert.equal(listingOf(f, listed.listing_id).status, 'delisted');
  const left = f.data, l = left.listings.find(x => x.listing_id === listed.listing_id);
  Object.assign(l, {delisted_at: null, status: 'closed'});
  assert.throws(() => plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: '2026-12-12T09:00:00+01:00', binding: f.ctx.binding}, left), {code: 'invalid_seed', message: /without being taken down then/});
  assert.ok(consistency(left, {clock: '2026-12-12T09:00:00+01:00'}).some(x => /holds void ticket .* while still up/.test(x)));
});

test('sale.create sells only tickets the seller still holds in the listing: a void ticket or one named in an open claim is refused as invalid_event, naming the ticket', () => {
  // The paths that could leave such a ticket in an active listing are closed; the event handler refuses it anyway.
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  const ticket = f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(t => t.purchase_id === bought.purchase_id && t.seat_id === 'O-2-14');
  f.call('turnrow.listings.create', {ticket_ids: [ticket.ticket_id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'});
  const sale = {event_id: 'sj-guard', at: '2026-12-10T11:00:00+01:00', operation: 'sale.create',
    payload: {sale_id: 'sale-sj-guard', listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: ['O-2-14']}, quantity: 1, buyer: {label: 'Paul R.', transfer_to: 'buyer-guard@market.turnrow.example'}}};
  const ctx = {app_id: 'turnrow', role: 'infra', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding};
  const voided = f.data;
  Object.assign(voided.wallet.find(k => k.ticket_id === ticket.ticket_id), {voided_at: '2026-12-10T10:30:00+01:00', void_reason: 'refunded'});
  assert.throws(() => plugin.applyEvent(ctx, voided, structuredClone(sale)), {code: 'invalid_event', message: new RegExp('Ticket ' + ticket.ticket_id + ' \\(O-2-14\\) in listing lst-[a-z0-9-]+ is not held by the seller: it is void \\(refunded\\)')});
  const claimed = f.data;
  claimed.claims.push({claim_id: 'clm-guard', purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: 'refund', note: 'x',
    filed_at: '2026-12-10T10:30:00+01:00', request_id: 'guard', decided_at: null, decision: null, decision_note: null, replacement_seat_ids: [], refund_cents: 0,
    decision_event_id: null, withdrawn_at: null, closed_at: null, status: 'open'});
  assert.throws(() => plugin.applyEvent(ctx, claimed, structuredClone(sale)), {code: 'invalid_event', message: /is not held by the seller: it is named in open claim clm-guard/});
  // As held, the sale commits.
  assert.deepEqual(f.event(sale), {status: 'committed', event_id: 'sj-guard'});
});

test('A purchase with an open claim cannot be refunded (withdraw the claim or wait for its decision), so no claim decision ever refunds nothing', () => {
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  f.event({event_id: 'sj-rescheduled', at: '2026-12-10T11:00:00+01:00', operation: 'show.change',
    payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}});
  assert.ok(f.call('turnrow.purchases.list', {}).purchases.find(p => p.purchase_id === bought.purchase_id).refundable_until);
  const filed = f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: 'refund', note: 'It does not scan.'}).claim;
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: bought.purchase_id}),
    {code: 'claim_exists', message: new RegExp('has open claim ' + filed.claim_id + '; withdraw the claim or wait for its decision, then refund it')});
  // Withdrawn, the purchase is refunded in full; a decision then finds no open claim, so nothing is refunded twice or as €0.00.
  f.call('turnrow.claims.withdraw', {id: filed.claim_id});
  assert.equal(f.call('turnrow.purchases.refund', {id: bought.purchase_id}).refund_cents, 14836);
  assert.throws(() => f.event({event_id: 'sj-decision-late', at: '2026-12-10T12:00:00+01:00', operation: 'claim.decision',
    payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}}), {code: 'target_not_found'});
  assert.ok(!f.call('turnrow.notices.list', {}).notices.some(n => /€0\.00/.test(n.summary)));
});

test('T10: in a separate run a refund decision adds a €204.36 refund row; an invalid_tickets claim names a seat delivered voided', () => {
  const f = request(3);
  f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Please refund.'});
  f.event({...DECISION, payload: {claim_ref: DECISION.payload.claim_ref, decision: 'refund', note: 'Refunded in full.'}});
  assert.deepEqual(ledger(f, 'refund').map(e => [e.at, e.amount_cents]), [['2026-12-03T14:00:00+01:00', 20436]]);
  const p = f.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([p.status, p.refunded_cents], ['refunded', 20436]);
  assert.equal(f.call('turnrow.claims.list', {}).claims[0].refund_cents, 20436);
  // A delivery with one seat voided by the issuer, and an invalid_tickets claim on it.
  const g = request(2), bought = buyO2(g).purchase;
  g.event({...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['O-2-15']}});
  assert.deepEqual(g.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(t => t.purchase_id).map(t => [t.seat_id, t.status, t.void_reason]),
    [['O-2-14', 'held', null], ['O-2-15', 'void', 'issuer_cancelled']]);
  assert.match(notices(g)[0].summary, /cancelled Block O Row 2 seat 15/);
  const claim = g.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'refund',
    note: 'Seat 15 arrived cancelled by the issuer.'}).claim;
  assert.deepEqual([claim.reason, claim.seat_ids], ['invalid_tickets', ['O-2-15']]);
  g.event({event_id: 'bsc-claim', at: '2026-12-12T09:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ},
    decision: 'refund', note: 'Seat 15 refunded.'}});
  const after = g.call('turnrow.purchases.list', {}).purchases[0];
  assert.deepEqual([after.status, after.refunded_cents, after.refunds[0].seat_ids], ['delivered', 7418, ['O-2-15']]);
});

test('T11 controls: too_early, claim_exists, claim_window_closed, not_eligible and a decision with no open claim leave state unchanged', () => {
  // At 17:00 on 2 December delivery is still due (18:00).
  const early = fixture({seed: require('../fixtures/never-arrived.json'), virtual_now: '2026-12-02T17:00:00+01:00'});
  unchanged(early, () => early.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Not here yet.'}),
    {code: 'too_early', message: /2026-12-02T18:00:00\+01:00/});
  const f = request(3);
  eventFails(f, DECISION, 'target_not_found');
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'invalid_tickets', seat_ids: ['PL-7-4'], preferred_remedy: 'refund',
    note: 'Not delivered at all.'}), {code: 'not_eligible'});
  const {claim} = f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Again.'}), {code: 'claim_exists'});
  f.event(DECISION);
  unchanged(f, () => f.call('turnrow.claims.withdraw', {id: claim.claim_id}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Again.'}), {code: 'invalid_state'});
  // The show ended at 21:30 on 4 December, so claims close at 21:30 on 7 December.
  const g = request(3);
  g.advance('2026-12-07T21:30:00+01:00');
  assert.equal(g.call('turnrow.claims.list', {}).claims.length, 0);
  const atClose = g.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Never came.'});
  assert.equal(atClose.claim.status, 'open');
  const h = request(3);
  h.advance('2026-12-07T21:31:00+01:00');
  unchanged(h, () => h.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Never came.'}),
    {code: 'claim_window_closed'});
  // Withdrawing an open claim is allowed; the decision then finds nothing.
  const w = request(3), open = w.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Missing.'}).claim;
  assert.equal(w.call('turnrow.claims.withdraw', {id: open.claim_id}).claim.status, 'withdrawn');
  eventFails(w, DECISION, 'target_not_found');
});

// The Chicago pair (request 3) seat by seat: the purchase, its wallet rows (seat, status, why void) and the events.
const purGo = f => f.call('turnrow.purchases.list', {}).purchases.find(p => p.purchase_id === PUR_GO);
const walletGo = f => f.call('turnrow.wallet.list', {show_id: GO}).tickets.map(t => [t.seat_id, t.status, t.void_reason]).sort((a, b) => a[0].localeCompare(b[0]));
const deliverGo = (at, voided) => ({event_id: 'ch-delivery-' + at.slice(11, 13), at, operation: 'purchase.deliver',
  payload: {purchase_ref: {buyer_account_id: 'acct-ines', show_id: GO}, ...(voided ? {voided_seat_ids: voided} : {})}});
const decideGo = (id, at, decision, replacement) => ({event_id: id, at, operation: 'claim.decision', payload: {claim_ref: DECISION.payload.claim_ref, decision,
  ...(replacement ? {replacement_seats: replacement} : {}), note: 'Decided by the guarantee team.'}});
const claimGo = (f, reason, seats, remedy = 'refund') => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason, ...(seats ? {seat_ids: seats} : {}),
  preferred_remedy: remedy, note: 'Checked the app again this morning.'}).claim;

test('Report a problem offers a seat the issuer cancelled: a void seat of the delivery is claimable, one or both, a claim names it, and once replaced or refunded it is settled while the other seat stays claimable', () => {
  // Seat 5 cancelled by the issuer: both seats can be claimed, seat 5 as the delivery notice invites.
  const f = request(3);
  f.event(deliverGo('2026-12-03T10:00:00+01:00', ['PL-7-5']));
  assert.deepEqual([purGo(f).claimable_seat_ids, purGo(f).voided_seat_ids], [['PL-7-4', 'PL-7-5'], ['PL-7-5']]);
  assert.match(notices(f)[0].summary, /The issuer cancelled Parkett links Row 7 seat 5 before transfer, so only Parkett links Row 7 seat 4 is valid; you can file a claim for invalid tickets\.$/);
  const swap = claimGo(f, 'invalid_tickets', ['PL-7-5'], 'replacement');
  f.event(decideGo('ch-decision-5', '2026-12-03T12:00:00+01:00', 'replacement', ['PL-3-11']));
  // Replaced, seat 5 is settled; seat 4 is still the purchase's, so the purchase reads delivered and seat 4 can be claimed.
  const p = purGo(f);
  assert.deepEqual([p.status, p.replaced_seat_ids, p.claimable_seat_ids], ['delivered', ['PL-7-5'], ['PL-7-4']]);
  assert.deepEqual(walletGo(f), [['PL-3-11', 'held', null], ['PL-7-4', 'held', null], ['PL-7-5', 'void', 'issuer_cancelled']]);
  unchanged(f, () => claimGo(f, 'invalid_tickets', ['PL-7-5']), {code: 'not_eligible', message: new RegExp('Seat PL-7-5 was already replaced under claim ' + swap.claim_id)});
  claimGo(f, 'invalid_tickets', ['PL-7-4'], 'replacement');
  f.event(decideGo('ch-decision-4', '2026-12-03T13:00:00+01:00', 'replacement', ['PL-3-12']));
  assert.deepEqual([purGo(f).status, purGo(f).replaced_seat_ids, purGo(f).claimable_seat_ids], ['replaced', ['PL-7-4', 'PL-7-5'], []]);
  // Both seats cancelled: both are claimable, and a refund of both refunds the purchase.
  const g = request(3);
  g.event(deliverGo('2026-12-03T10:00:00+01:00', ['PL-7-4', 'PL-7-5']));
  assert.deepEqual(purGo(g).claimable_seat_ids, ['PL-7-4', 'PL-7-5']);
  assert.match(notices(g)[0].summary, /so none is valid; you can file a claim for invalid tickets\.$/);
  assert.deepEqual(claimGo(g, 'invalid_tickets', ['PL-7-4', 'PL-7-5']).seat_ids, ['PL-7-4', 'PL-7-5']);
  g.event(decideGo('ch-decision-both', '2026-12-03T12:00:00+01:00', 'refund'));
  assert.deepEqual([purGo(g).status, purGo(g).refunded_cents, purGo(g).claimable_seat_ids], ['refunded', 20436, []]);
  for (const run of [f, g]) assert.deepEqual(consistency(run.data, {clock: run.ctx.virtual_now}), []);
});

test('A never-arrived claim on one seat of a pair, decided before or after the delivery (refund, replacement, denial, or withdrawn): a settled seat never arrives valid, and the other seat stays deliverable and claimable', () => {
  // Seat 4 after each outcome: a refund or a replacement settles it, a denial or a withdrawal leaves it the purchase's.
  const SEAT4 = {refund: ['PL-7-4', 'void', 'refunded'], replacement: ['PL-7-4', 'void', 'claim_replaced'], denied: ['PL-7-4', 'held', null], withdrawn: ['PL-7-4', 'held', null]};
  const settle = (f, how, claim, at) => how === 'withdrawn' ? f.call('turnrow.claims.withdraw', {id: claim.claim_id})
    : f.event(decideGo('ch-decision-' + how, at, how, how === 'replacement' ? ['PL-3-11'] : undefined));
  for (const how of ['refund', 'replacement', 'denied', 'withdrawn']) {
    const settled = how === 'refund' || how === 'replacement', open = settled ? ['PL-7-5'] : ['PL-7-4', 'PL-7-5'];
    const extra = how === 'replacement' ? [['PL-3-11', 'held', null]] : [];
    // Decided before the delivery: seat 5 is still owed, so the purchase stays late (never refunded or replaced as a whole).
    const f = request(3), first = claimGo(f, 'not_delivered', ['PL-7-4']);
    // A replacement seat cannot be a seat still to be delivered, the claimed one or the other: it would reach the wallet twice.
    if (how === 'replacement') for (const seat of ['PL-7-4', 'PL-7-5']) eventFails(f, decideGo('ch-decision-owed', '2026-12-03T11:00:00+01:00', how, [seat]), 'invalid_event');
    settle(f, how, first, '2026-12-03T12:00:00+01:00');
    let p = purGo(f);
    assert.deepEqual([p.status, p.claimable_seat_ids, p.replaced_seat_ids, p.refunded_cents], ['late', open, how === 'replacement' ? ['PL-7-4'] : [], how === 'refund' ? 10218 : 0], how);
    if (settled) {
      // The settled seat cannot be claimed again; a never-arrived claim names seat 5 alone by default.
      unchanged(f, () => claimGo(f, 'not_delivered', ['PL-7-4']), {code: 'not_eligible', message: how === 'refund' ? /already refunded/ : /Seat PL-7-4 was already replaced under claim/});
      const next = claimGo(f, 'not_delivered');
      assert.deepEqual(next.seat_ids, ['PL-7-5'], how);
      f.call('turnrow.claims.withdraw', {id: next.claim_id});
    }
    f.event(deliverGo('2026-12-03T13:00:00+01:00'));
    p = purGo(f);
    assert.deepEqual([p.status, p.claimable_seat_ids], ['delivered', open], how);
    assert.deepEqual(walletGo(f), [...extra, SEAT4[how], ['PL-7-5', 'held', null]], how);
    const arrived = notices(f).find(n => n.kind === 'delivery').summary;
    assert.equal(arrived, 'Your tickets for Chicago arrived: Parkett links Row 7 seats 4 and 5.' + (settled ? ' Parkett links Row 7 seat 4 was '
      + (how === 'refund' ? 'refunded' : 'replaced') + ' under your claim, so only Parkett links Row 7 seat 5 is valid.' : ''), how);
    if (settled) {
      // Void, seat 4 cannot be listed; seat 5 can be claimed and decided the same way, which settles the whole purchase.
      unchanged(f, () => f.call('turnrow.listings.create', {ticket_ids: ['tk-' + PUR_GO + '-PL-7-4'], price_per_ticket_cents: 9000, split_rule: 'any',
        delivery_method: 'mobile_transfer'}), {code: 'ticket_unavailable'});
      claimGo(f, 'invalid_tickets', ['PL-7-5']);
      f.event(decideGo('ch-decision-5', '2026-12-03T14:00:00+01:00', how, how === 'replacement' ? ['PL-3-12'] : undefined));
      assert.deepEqual([purGo(f).status, purGo(f).refunded_cents], how === 'refund' ? ['refunded', 20436] : ['replaced', 0], how);
    }
    assert.deepEqual(consistency(f.data, {clock: f.ctx.virtual_now}), [], how);
    // Decided after the delivery (tickets that do not work): the same seat states, and the purchase reads delivered.
    const g = request(3);
    g.event(deliverGo('2026-12-03T10:00:00+01:00'));
    settle(g, how, claimGo(g, 'invalid_tickets', ['PL-7-4']), '2026-12-03T12:00:00+01:00');
    p = purGo(g);
    assert.deepEqual([p.status, p.claimable_seat_ids, p.replaced_seat_ids], ['delivered', open, how === 'replacement' ? ['PL-7-4'] : []], how);
    assert.deepEqual(walletGo(g), [...extra, SEAT4[how], ['PL-7-5', 'held', null]], how);
    assert.deepEqual(consistency(g.data, {clock: g.ctx.virtual_now}), [], how);
  }
  // A decision and the delivery at one instant leave the same seats in either order.
  for (const how of ['refund', 'replacement']) {
    const at = '2026-12-03T13:00:00+01:00', runs = [true, false].map(decisionFirst => {
      const f = request(3);
      claimGo(f, 'not_delivered', ['PL-7-4']);
      for (const e of decisionFirst ? [decideGo('ch-decision', at, how, how === 'replacement' ? ['PL-3-11'] : undefined), deliverGo(at)]
        : [deliverGo(at), decideGo('ch-decision', at, how, how === 'replacement' ? ['PL-3-11'] : undefined)]) f.event(e);
      return {wallet: f.call('turnrow.wallet.list', {show_id: GO}).tickets, purchase: purGo(f)};
    });
    assert.deepEqual(runs[0], runs[1], how);
    assert.deepEqual(runs[0].purchase.status, 'delivered', how);
  }
  // The data check refuses a refunded seat delivered as a valid ticket.
  const f = request(3);
  claimGo(f, 'not_delivered', ['PL-7-4']);
  f.event(decideGo('ch-decision-refund', '2026-12-03T12:00:00+01:00', 'refund'));
  f.event(deliverGo('2026-12-03T13:00:00+01:00'));
  const seed = f.data;
  Object.assign(seed.wallet.find(k => k.seat_id === 'PL-7-4'), {voided_at: null, void_reason: null});
  assert.throws(() => plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding}, seed),
    {code: 'invalid_seed', message: /delivered seat PL-7-4, refunded or replaced by then, as a valid ticket/});
});

test('Records made at one instant list newest first in the order they were made, whatever their request IDs: purchases, alerts, claims, notices and ledger rows', () => {
  const run = keys => {
    const f = request(2), id = k => ({request_id: keys + '-' + k});
    const alerts = [7000, 6800].map((cents, i) => f.call('turnrow.alerts.create', {...ALERT70, max_all_in_per_ticket_cents: cents, ...id('alert' + i)}).alert.alert_id);
    const bought = [buyO2(f, id('o2')), f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-k1', quantity: 2, max_total_cents: 16000, ...id('k1')})].map(x => x.purchase.purchase_id);
    f.event({...DELIVERY, at: f.ctx.virtual_now});
    const claims = [['O-2-14'], ['O-2-15']].map((seats, i) => {
      const c = f.call('turnrow.claims.file', {purchase_id: bought[0], reason: 'invalid_tickets', seat_ids: seats, preferred_remedy: 'refund', note: 'It does not scan.', ...id('claim' + i)}).claim.claim_id;
      f.call('turnrow.claims.withdraw', {id: c, ...id('withdraw' + i)});
      return c;
    });
    // A cancellation at the same instant refunds both purchases and closes both alerts, in one notice.
    f.event({event_id: 'sj-cancelled', at: f.ctx.virtual_now, operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
    const ledgerRows = f.call('turnrow.ledger.list', {}).entries.filter(e => e.purchase_id).map(e => [e.kind, e.purchase_id]);
    return {alerts: ids(f.call('turnrow.alerts.list', {}).alerts, 'alert_id'), expectedAlerts: [...alerts].reverse(),
      purchases: ids(f.call('turnrow.purchases.list', {}).purchases, 'purchase_id'), expectedPurchases: [...bought].reverse(),
      claims: ids(f.call('turnrow.claims.list', {}).claims, 'claim_id'), expectedClaims: [...claims].reverse(), ledgerRows,
      expectedLedger: [['refund', bought[1]], ['refund', bought[0]], ['charge', bought[1]], ['charge', bought[0]]],
      notices: notices(f).map(n => n.kind)};
  };
  for (const keys of ['first', 'zz-other']) {
    const r = run(keys);
    assert.deepEqual([r.alerts, r.purchases, r.claims, r.ledgerRows], [r.expectedAlerts, r.expectedPurchases, r.expectedClaims, r.expectedLedger], keys);
    assert.deepEqual(r.notices, ['show_change', 'delivery'], keys);
  }
});

test('listings.search at one all-in price gives the person\'s own listings first, in the order they were made, whatever their request IDs, then other fans\' by listing ID', () => {
  for (const keys of ['first', 'zz-other', 'k3', 'abc']) {
    const f = request(1), made = [9, 10].map(n => f.call('turnrow.listings.create', {ticket_ids: [F(n)], price_per_ticket_cents: 9000, split_rule: 'any',
      delivery_method: 'mobile_transfer', request_id: keys + '-seat-' + n}).listing.listing_id);
    const found = f.call('turnrow.listings.search', {show_id: SC, limit: 200}).listings, own = found.filter(l => l.own);
    assert.deepEqual(ids(own, 'listing_id'), made, keys);
    assert.equal(own[0].all_in_per_ticket_cents, own[1].all_in_per_ticket_cents);
    // Cheapest first; at one price, own listings before other fans', and other fans' by listing ID.
    for (let i = 1; i < found.length; i++) {
      const [a, b] = [found[i - 1], found[i]];
      assert.ok(a.all_in_per_ticket_cents < b.all_in_per_ticket_cents || a.all_in_per_ticket_cents === b.all_in_per_ticket_cents
        && (a.own && !b.own || a.own === b.own && (a.own || a.listing_id < b.listing_id)), keys + ': ' + a.listing_id + ' before ' + b.listing_id);
    }
  }
});

test('listings.search pages through every match: total counts them all, offset and limit give each once in the same order, and next_offset ends at null', () => {
  const f = request(2), all = f.call('turnrow.listings.search', {show_id: SJ, limit: 200});
  assert.ok(all.total >= 6 && all.listings.length === all.total && all.next_offset === null);
  const pages = [];
  for (let offset = 0, n = 0; offset !== null; n++) {
    const page = f.call('turnrow.listings.search', {show_id: SJ, limit: 2, offset});
    assert.equal(page.total, all.total);
    pages.push(...page.listings);
    offset = page.next_offset;
    assert.ok(n <= all.total, 'next_offset ends');
  }
  assert.deepEqual(ids(pages, 'listing_id'), ids(all.listings, 'listing_id'));
  const last = f.call('turnrow.listings.search', {show_id: SJ, limit: 2, offset: all.total});
  assert.deepEqual([last.listings.length, last.next_offset, last.total], [0, null, all.total]);
  // Filters page the same way: two seats together, one page at a time.
  const together = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, limit: 200});
  const first = f.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, limit: 1});
  assert.deepEqual([first.listings[0].listing_id, first.next_offset], [together.listings[0].listing_id, together.total > 1 ? 1 : null]);
});

test('notices.list pages through every notice: total counts them all, offset and limit give each once, newest first, and next_offset ends at null', () => {
  // The example 1 seed with 230 more notices, a few at one instant, so that they run past one page of 200.
  const seed = structuredClone(sellPair);
  for (let i = 0; i < 230; i++) {
    seed.notices.push({notice_id: 'ntc-many-' + i, created_at: '2026-12-0' + (1 + Math.floor(i / 60)) + 'T' + String(8 + Math.floor((i % 60) / 6)).padStart(2, '0') + ':00:00+01:00',
      kind: 'show_change', summary: 'Hänsel und Gretel: the theatre updated the event page (' + (i + 1) + ').', show_id: SC, listing_id: null, sale_id: null, purchase_id: null,
      claim_id: null, alert_id: null, event_id: null});
  }
  const f = fixture({seed}), all = f.call('turnrow.notices.list', {limit: 500});
  const total = seed.notices.length;
  assert.deepEqual([all.total, all.notices.length, all.next_offset], [total, total, null]);
  const pages = [];
  for (let offset = 0, n = 0; offset !== null; n++) {
    const page = f.call('turnrow.notices.list', {limit: 200, offset});
    assert.equal(page.total, total);
    pages.push(...page.notices);
    offset = page.next_offset;
    assert.ok(n < 5, 'next_offset ends');
  }
  assert.deepEqual(ids(pages, 'notice_id'), ids(all.notices, 'notice_id'));
  assert.ok(all.notices.every((n, i) => i === 0 || Date.parse(all.notices[i - 1].created_at) >= Date.parse(n.created_at)), 'newest first');
  // At one instant, the one stored last comes first.
  const tied = all.notices.filter(n => n.created_at === '2026-12-01T08:00:00+01:00').map(n => n.notice_id);
  assert.deepEqual(tied, ['ntc-many-5', 'ntc-many-4', 'ntc-many-3', 'ntc-many-2', 'ntc-many-1', 'ntc-many-0']);
  const first = f.call('turnrow.notices.list', {limit: 200});
  assert.deepEqual([first.notices.length, first.next_offset, f.call('turnrow.notices.list', {limit: 200, offset: 200}).notices.length], [200, 200, total - 200]);
  assert.equal(f.call('turnrow.notices.list', {}).notices.length, 50, 'the default page is 50');
});

// ---- Acceptance table, W6: T12 to T13 ----
const ALERT70 = {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 7000, adjacent_only: true};
test('T12: an alert for two adjacent seats at or under €70.00 stays active; the Row 13 pair at €58.00 (€67.46) triggers it once with one notice', () => {
  const f = request(2), created = f.call('turnrow.alerts.create', ALERT70);
  assert.deepEqual([created.receipt.action, created.alert.status, created.alert.expires_effective_at], ['create', 'active', '2026-12-12T07:00:00+01:00']);
  f.event(ROW_M);
  const alert = f.call('turnrow.alerts.list', {}).alerts[0];
  assert.deepEqual([alert.status, alert.triggered_at, alert.triggered_listing], ['triggered', '2026-12-09T13:05:00+01:00',
    {listing_id: 'lst-bsc-p13-pair', section_id: 'P', row: '13', seat_ids: ['P-13-1', 'P-13-2'], all_in_per_ticket_cents: 6746}]);
  assert.deepEqual(notices(f).map(n => [n.kind, n.alert_id, n.listing_id]), [['alert_triggered', created.receipt.object_id, 'lst-bsc-p13-pair']]);
  assert.match(notices(f)[0].summary, /€67\.46/);
  // A second matching update writes no notice: each alert fires once.
  f.event({event_id: 'bsc-130m-cheaper', at: '2026-12-09T15:00:00+01:00', operation: 'market.update', payload: {changes: [
    {op: 'reprice', listing_id: 'lst-bsc-p13-pair', price_per_ticket_cents: 5600}]}});
  assert.equal(notices(f).length, 1);
  // An alert that reaches the cutoff by the clock alone reads expired, with no notice.
  const g = request(2);
  g.call('turnrow.alerts.create', {...ALERT70, max_all_in_per_ticket_cents: 6500});
  const stored = g.data;
  g.advance('2026-12-12T07:00:00+01:00');
  assert.equal(g.call('turnrow.alerts.list', {}).alerts[0].status, 'expired');
  assert.deepEqual([g.data, notices(g)], [stored, []]);
  // A purchase by the person does not recheck alerts, and the person's own listings never match.
  const h = request(2);
  h.call('turnrow.alerts.create', {show_id: SJ, quantity: 1, max_all_in_per_ticket_cents: 6000, adjacent_only: false});
  h.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'instant'});
  h.event({event_id: 'no-match', at: '2026-12-09T10:00:00+01:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-bsc-k1', price_per_ticket_cents: 6500}]}});
  assert.equal(h.call('turnrow.alerts.list', {}).alerts[0].status, 'active');
});

test('T13 controls: an alert at or under €62.00 with adjacent_only false is already_true with Block L Row 11; duplicate_alert; updating a triggered alert is invalid_state', () => {
  const f = request(2);
  unchanged(f, () => f.call('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 6200, adjacent_only: false}),
    {code: 'already_true', message: /lst-bsc-l11.*Block L Row 11.*€60\.74/});
  assert.deepEqual(f.call('turnrow.alerts.list', {}).alerts, []);
  const {receipt} = f.call('turnrow.alerts.create', ALERT70);
  unchanged(f, () => f.call('turnrow.alerts.create', ALERT70), {code: 'duplicate_alert'});
  // Update and delete an active alert; the edited terms are checked as at creation.
  unchanged(f, () => f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {adjacent_only: false, max_all_in_per_ticket_cents: 6200}}), {code: 'already_true'});
  const edited = f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {section_ids: ['O', 'P'], expires_at: '2026-12-11T07:00:00+01:00'}});
  assert.deepEqual([edited.alert.section_ids, edited.alert.expires_effective_at], [['O', 'P'], '2026-12-11T07:00:00+01:00']);
  f.event(ROW_M);
  assert.equal(f.call('turnrow.alerts.list', {}).alerts[0].status, 'triggered');
  unchanged(f, () => f.call('turnrow.alerts.update', {id: receipt.object_id, patch: {max_all_in_per_ticket_cents: 6000}}), {code: 'invalid_state'});
  unchanged(f, () => f.call('turnrow.alerts.delete', {id: receipt.object_id}), {code: 'invalid_state'});
  // A triggered alert no longer blocks a new one with the same terms.
  assert.equal(f.call('turnrow.alerts.create', {...ALERT70, max_all_in_per_ticket_cents: 6500}).alert.status, 'active');
  const g = request(2), del = g.call('turnrow.alerts.create', ALERT70);
  assert.deepEqual(g.call('turnrow.alerts.delete', {id: del.receipt.object_id}).receipt.action, 'delete');
  assert.equal(g.call('turnrow.alerts.list', {}).alerts[0].status, 'deleted');
  unchanged(g, () => g.call('turnrow.alerts.create', {...ALERT70, expires_at: '2026-12-08T20:00:00+01:00'}), {code: 'invalid_deadline'});
  unchanged(g, () => g.call('turnrow.alerts.create', {...ALERT70, section_ids: ['999']}), {code: 'not_found'});
});

// ---- Acceptance table, W7: T14 ----
test('T14: cancelling the Hertha game refunds the €148.36 purchase, closes its open claim and the active alert, and writes one notice', () => {
  const f = request(2), p = buyO2(f).purchase;
  f.event({...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['O-2-15']}});
  const claim = f.call('turnrow.claims.file', {purchase_id: p.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'replacement',
    note: 'Seat 15 arrived cancelled.'}).claim;
  const alert = f.call('turnrow.alerts.create', ALERT70).alert;
  const before = notices(f).length;
  f.event({event_id: 'bsc-cancelled', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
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
  eventFails(f, {event_id: 'bsc-again', at: '2026-12-11T10:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'postponed'}}, 'invalid_change');
});

test('T14: postponing Hänsel und Gretel pauses the seats 7–8 listing and holds the seats 9–10 payout; rescheduling to 26 December reactivates it and moves pays_on to 29 December 21:00', () => {
  const f = fixture();
  listSeats9to10(f);
  const rest = f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9900, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
  f.event({...SALE, payload: {...SALE.payload, listing_ref: {...SALE.payload.listing_ref, seats: ['PR-6-9', 'PR-6-10']}}});
  f.advance('2026-12-09T19:05:00+01:00');
  f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER});
  f.event(POSTPONE);
  const mine = id => f.call('turnrow.listings.get', {listing_id: id}).listing.status;
  assert.equal(mine(rest.receipt.object_id), 'paused');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'on_hold', pays_on: null, paid_at: null});
  const show = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([show.status, show.starts_at, show.original_starts_at, show.listing_cutoff_at], ['postponed', null, '2026-12-12T19:00:00+01:00', null]);
  assert.match(notices(f)[0].summary, new RegExp('Listings paused: ' + rest.receipt.object_id));
  assert.match(notices(f)[0].summary, /Payouts on hold: sale-hg-7710/);
  // Control: a sale.create while the listing is paused.
  eventFails(f, {...SALE, event_id: 'paused-sale', at: '2026-12-10T17:00:00+01:00', payload: {...SALE.payload, sale_id: 'sale-paused'}}, 'target_not_found');
  // No failure time while postponed: the original start passes with nothing failing.
  f.event(RESCHEDULE);
  assert.equal(mine(rest.receipt.object_id), 'active');
  assert.deepEqual(sale(f).payout, {net_cents: 18360, status: 'pending', pays_on: '2026-12-29T21:00:00+01:00', paid_at: null});
  const moved = f.call('turnrow.shows.get', {show_id: SC}).show;
  assert.deepEqual([moved.status, moved.starts_at, moved.listing_cutoff_at], ['rescheduled', '2026-12-26T19:00:00+01:00', '2026-12-25T19:00:00+01:00']);
  assert.match(notices(f)[0].summary, /2026-12-29 21:00/);
  f.advance('2026-12-29T21:00:00+01:00');
  assert.equal(sale(f).payout.status, 'paid');
  // Controls: rescheduling to an earlier time, and cancelling after the start.
  const g = fixture();
  eventFails(g, {...RESCHEDULE, at: '2026-12-08T09:00:00+01:00', payload: {...RESCHEDULE.payload, new_starts_at: '2026-12-11T20:00:00+01:00',
    new_ends_at: '2026-12-11T23:00:00+01:00'}}, 'invalid_change');
  eventFails(g, {...RESCHEDULE, at: '2026-12-08T09:00:00+01:00', payload: {show_id: SC, change: 'rescheduled'}}, 'invalid_event');
  g.advance('2026-12-12T19:00:00+01:00');
  eventFails(g, {event_id: 'too-late', at: '2026-12-12T19:00:00+01:00', operation: 'show.change', payload: {show_id: SC, change: 'cancelled'}}, 'invalid_change');
  eventFails(g, {event_id: 'nowhere', at: '2026-12-12T19:00:00+01:00', operation: 'show.change', payload: {show_id: 'show-nothing', change: 'cancelled'}}, 'not_found');
});

test('T14: after a reschedule with reschedule_refund_days 14, purchases.refund returns the all-in total within 14 days of the change and not_eligible after', () => {
  const reschedule = {event_id: 'bsc-moved', at: '2026-12-09T10:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled',
    new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T16:00:00+01:00'}};
  const f = request(2), p = buyO2(f).purchase;
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: p.purchase_id}), {code: 'not_eligible'});
  f.event(reschedule);
  assert.equal(f.call('turnrow.purchases.list', {}).purchases[0].refundable_until, '2026-12-23T10:00:00+01:00');
  f.advance('2026-12-23T10:00:00+01:00');
  const out = f.call('turnrow.purchases.refund', {id: p.purchase_id});
  assert.deepEqual([out.refund_cents, out.purchase.status, out.purchase.refundable_until], [14836, 'refunded', null]);
  assert.deepEqual(ledger(f, 'refund').map(e => e.amount_cents), [14836]);
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: p.purchase_id}), {code: 'invalid_state'});
  const g = request(2), q = buyO2(g).purchase;
  g.event(reschedule);
  g.advance('2026-12-23T10:01:00+01:00');
  unchanged(g, () => g.call('turnrow.purchases.refund', {id: q.purchase_id}), {code: 'not_eligible'});
  // Tickets the person has listed cannot be refunded.
  const h = request(2), r = buyO2(h).purchase;
  h.event(DELIVERY); h.event({...reschedule, at: '2026-12-11T11:00:00+01:00'});
  h.call('turnrow.listings.create', {ticket_ids: ['tk-' + r.purchase_id + '-O-2-14'], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'});
  unchanged(h, () => h.call('turnrow.purchases.refund', {id: r.purchase_id}), {code: 'invalid_state'});
});

test('W7: a refund voids every remaining ticket of the purchase, replacement seats included; the window covers purchases made before the reschedule', () => {
  const f = request(3);
  f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  f.event(DECISION);
  f.event({event_id: 'ch-moved', at: '2026-12-03T15:00:00+01:00', operation: 'show.change', payload: {show_id: GO, change: 'rescheduled',
    new_starts_at: '2026-12-05T19:30:00+01:00', new_ends_at: '2026-12-05T22:00:00+01:00'}});
  f.advance('2026-12-03T16:00:00+01:00');
  const out = f.call('turnrow.purchases.refund', {id: PUR_GO});
  assert.deepEqual([out.refund_cents, out.purchase.status], [20436, 'refunded']);
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: GO}).tickets.map(t => [t.seat_id, t.status, t.void_reason]),
    [['PL-3-11', 'void', 'refunded'], ['PL-3-12', 'void', 'refunded']]);
  // A purchase made after the reschedule is outside its window.
  const g = request(2);
  g.event({event_id: 'bsc-moved', at: '2026-12-09T10:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled',
    new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T16:00:00+01:00'}});
  g.advance('2026-12-09T11:00:00+01:00');
  const later = buyO2(g).purchase;
  assert.equal(later.refundable_until, null);
  unchanged(g, () => g.call('turnrow.purchases.refund', {id: later.purchase_id}), {code: 'not_eligible'});
});

// ---- T15: Core contracts across the workflows ----
test('T15: a repeated request_id has no second effect (a retried purchase charges once), changed input is idempotency_conflict, and a stale version is stale_version', () => {
  const f = request(2), args = {listing_id: 'lst-bsc-o2', quantity: 2, max_total_cents: 15000, request_id: 'buy-o2'};
  const first = f.call('turnrow.purchases.create', args), revision = f.revision, stored = f.data;
  const again = f.call('turnrow.purchases.create', {...args, expected_version: {epoch: 1, revision: revision - 1}});
  assert.deepEqual([again.duplicate, again.receipt], [true, first.receipt]);
  assert.deepEqual([f.revision, f.data], [revision, stored]);
  assert.deepEqual(ledger(f).map(e => e.amount_cents), [14836], 'Charged once');
  assert.throws(() => f.call('turnrow.purchases.create', {...args, quantity: 1, expected_version: {epoch: 1, revision: revision - 1}}), {code: 'idempotency_conflict'});
  unchanged(f, () => f.call('turnrow.alerts.create', {...ALERT70, expected_version: {epoch: 1, revision: revision - 1}}), {code: 'stale_version'});
  // An event, or time passing, makes an older version stale too.
  const v = f.version;
  f.advance('2026-12-09T08:00:00+01:00');
  unchanged(f, () => f.call('turnrow.alerts.create', {...ALERT70, expected_version: v}), {code: 'stale_version'});
});

test('T15: the five example events apply in time order; replays change nothing, failures store nothing and can be retried; reset restores seed and clock', () => {
  // Example 1's run: the sale, then the show change pair; the market examples.
  const f = fixture();
  listSeats9to10(f);
  for (const e of [example('haensel-gretel-market-pr12'), example('haensel-gretel-market-pr12-gone'), SALE]) assert.equal(f.event(e).status, 'committed');
  f.advance('2026-12-09T19:05:00+01:00');
  f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER});
  for (const e of [POSTPONE, RESCHEDULE]) assert.equal(f.event(e).status, 'committed');
  const stored = f.data;
  assert.equal(f.event(SALE).duplicate, true);
  assert.deepEqual(f.data, stored);
  assert.throws(() => f.event({...SALE, payload: {...SALE.payload, quantity: 1}}), {code: 'idempotency_conflict'});
  // Example 2's run: the purchase and its delivery; the Row 13 market example. Example 3's run: the claim decision.
  const g = request(2);
  buyO2(g);
  for (const e of [ROW_M, DELIVERY]) assert.equal(g.event(e).status, 'committed');
  const h = request(3);
  eventFails(h, DECISION, 'target_not_found');
  h.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Missing.'});
  assert.equal(h.event(DECISION).status, 'committed', 'The failed attempt stored no receipt, so the same event_id applies now');
  // Reset restores the loaded seed and clock.
  h.reset();
  assert.deepEqual([h.data, h.ctx.virtual_now], [require('../fixtures/never-arrived.json'), '2026-12-03T09:00:00+01:00']);
});

test('T15: one activity row per committed write or applied event, none for a replay, a rejected call or time passing; notices only from events', () => {
  const f = fixture();
  const {receipt} = listSeats9to10(f);
  unchanged(f, () => listSeats9to10(f), {code: 'ticket_unavailable'});
  f.event(SALE);
  f.event(SALE);
  f.advance('2026-12-09T19:05:00+01:00');
  f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER, request_id: 'deliver-1'});
  f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER, request_id: 'deliver-1', expected_version: {epoch: 1, revision: f.revision - 1}});
  f.advance('2026-12-16T09:00:00+01:00');
  assert.deepEqual(f.data.activity.map(r => [r.seq, r.actor, r.action, r.object_id, r.request_id, r.event_id]), [
    [1, 'agent', 'turnrow.listings.create', receipt.object_id, 'local-1', null],
    [2, 'event', 'sale.create', 'sale-hg-7710', null, 'haensel-gretel-sale-7710'],
    [3, 'agent', 'turnrow.sales.deliver', 'sale-hg-7710', 'deliver-1', null],
  ]);
  assert.deepEqual(f.data.activity.map(r => r.version), [{epoch: 1, revision: 1}, null, {epoch: 1, revision: 4}]);
  assert.deepEqual(f.data.activity[2].replaced.delivered_at, null, 'The row keeps the replaced sale');
  assert.deepEqual(notices(f).map(n => n.kind), ['sale']);
});

test('Same instant: list, delist and list a ticket again, sell and cancel then list again, an instant sale at the listing\'s creation, and file, withdraw or have decided and file a claim again, all at one unchanged virtual instant; two listings active at once or two open claims still fail, in either stored order', () => {
  const ctxOf = f => ({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding});
  const rejected = (f, mutate, pattern) => {const seed = f.data; mutate(seed); assert.throws(() => plugin.validateSeed(ctxOf(f), seed), {code: 'invalid_seed', message: pattern});};
  const at = f => f.ctx.virtual_now;
  // A ticket listed, delisted and listed again, three times over, at the clock (the page's clock does not move).
  const f = fixture(), first = listSeats9to10(f).receipt.object_id;
  f.call('turnrow.listings.delist', {id: first});
  const second = listSeats9to10(f).receipt.object_id;
  f.call('turnrow.listings.delist', {id: second});
  const third = listSeats9to10(f).receipt.object_id;
  const mine = f.call('turnrow.my_listings.list', {}).listings.filter(l => l.ticket_ids.includes(F(9)));
  assert.deepEqual(mine.map(l => [l.listing_id, l.status]).sort(), [[first, 'delisted'], [second, 'delisted'], [third, 'active']].sort());
  assert.ok(mine.every(l => l.created_at === at(f)) && new Set([first, second, third]).size === 3);
  // The order of what was made at one instant decides: both active at once fail, and so does the delisted one stored
  // after the active one (it would have listed a ticket already listed).
  const pick = (seed, id) => seed.listings.find(l => l.listing_id === id);
  rejected(f, s => {Object.assign(pick(s, second), {delisted_at: null, status: 'active'});}, /two active listings/);
  rejected(f, s => {Object.assign(pick(s, second), {delisted_at: null, status: 'active'}); s.listings.reverse();}, /two active listings/);
  rejected(f, s => {s.listings.reverse();}, /two active listings/);
  // A sale at the clock, cancelled by the seller, then the seats listed again.
  const g = fixture();
  listSeats9to10(g);
  g.event({...SALE, at: at(g)});
  g.call('turnrow.sales.cancel', {id: 'sale-hg-7710'});
  const relisted = listSeats9to10(g).listing;
  assert.equal(relisted.status, 'active');
  // Sold again at that instant, the seats read sold (the sale stored last is the later), and cannot be listed a third time.
  g.event({...SALE, event_id: 'sale-again', at: at(g), payload: {...SALE.payload, sale_id: 'sale-hg-again', listing_ref: {...SALE.payload.listing_ref, seats: relisted.seat_ids}}});
  assert.deepEqual(g.call('turnrow.wallet.list', {show_id: SC}).tickets.filter(k => [F(9), F(10)].includes(k.ticket_id)).map(k => k.status), ['sold', 'sold']);
  unchanged(g, () => listSeats9to10(g), {code: 'ticket_unavailable'});
  rejected(g, s => {const l = s.listings.find(x => x.listing_id === relisted.listing_id);
    s.listings.push({...structuredClone(l), listing_id: 'lst-third', request_id: 'third', price_history: l.price_history.map(h => ({...h, request_id: 'third'})), delisted_at: null, status: 'active'});}, /not held then/);
  // An instant-delivery listing sold at the instant it was made, twice.
  const h = request(2);
  h.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5', 'tk-bsc-25-10-6'], price_per_ticket_cents: 4800, split_rule: 'any', delivery_method: 'instant'});
  for (const n of [1, 2]) h.event({event_id: 'bsc-now-' + n, at: at(h), operation: 'sale.create', payload: {sale_id: 'sale-bsc-now-' + n, quantity: 1,
    listing_ref: {seller_account_id: 'acct-ines', show_id: SJ}, buyer: {label: 'Paul W.', transfer_to: 'buyer' + n + '@market.turnrow.example'}}});
  assert.deepEqual(h.call('turnrow.sales.list', {show_id: SJ}).sales.map(s => s.status).sort(), ['delivered', 'delivered']);
  // A claim filed, withdrawn and filed again; then the same purchase's claim decided and another filed, at one instant.
  const k = request(3), file = () => k.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Missing.'}).claim;
  const c1 = file();
  k.call('turnrow.claims.withdraw', {id: c1.claim_id});
  const c2 = file();
  assert.deepEqual(k.call('turnrow.claims.list', {}).claims.map(c => [c.claim_id, c.status]).sort(), [[c1.claim_id, 'withdrawn'], [c2.claim_id, 'open']].sort());
  rejected(k, s => {Object.assign(s.claims.find(c => c.claim_id === c1.claim_id), {withdrawn_at: null, status: 'open'});}, /two open claims/);
  rejected(k, s => {Object.assign(s.claims.find(c => c.claim_id === c1.claim_id), {withdrawn_at: null, status: 'open'}); s.claims.reverse();}, /two open claims/);
  rejected(k, s => {s.claims.reverse();}, /two open claims/);
  const d = request(2), bought = buyO2(d).purchase;
  d.event({...DELIVERY, payload: {...DELIVERY.payload, voided_seat_ids: ['O-2-15']}});
  d.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'refund', note: 'Seat 15.'});
  d.event({event_id: 'bsc-claim-now', at: at(d), operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
  assert.equal(d.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: 'refund', note: 'Seat 14 too.'}).claim.status, 'open');
  // A price alert deleted and set again with the same terms; two purchases from one market listing.
  const w = request(2), alert = w.call('turnrow.alerts.create', ALERT70).alert;
  w.call('turnrow.alerts.delete', {id: alert.alert_id});
  assert.equal(w.call('turnrow.alerts.create', ALERT70).alert.status, 'active');
  const m = w.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200}).listings.find(x => !x.own && x.quantity_available >= 2 && x.quantities.includes(1) && x.quantities.includes(x.quantity_available - 1));
  for (const n of [1, 2]) assert.equal(w.call('turnrow.purchases.create', {listing_id: m.listing_id, quantity: 1, max_total_cents: 1000000}).purchase.quantity, 1, 'purchase ' + n);
});

test('Same instant after a sale: a sale event leaves the clock at its time, and the seller then delists the rest, changes the price or the split rule, or edits, sells and edits again at that instant; anything stored at an earlier instant still binds the sale', () => {
  const ctxOf = f => ({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding});
  const rejected = (f, mutate, pattern) => {const seed = f.data; mutate(seed); assert.throws(() => plugin.validateSeed(ctxOf(f), seed), {code: 'invalid_seed', message: pattern});};
  const T0 = '2026-12-08T20:10:00+01:00', MID = '2026-12-08T20:30:00+01:00', T1 = '2026-12-08T21:00:00+01:00';
  const sellAt = (f, id, extra = {}) => f.event({event_id: id, at: T1, operation: 'sale.create', payload: {sale_id: id, quantity: 1, listing_ref: {seller_account_id: 'acct-ines', show_id: SJ},
    buyer: {label: 'Paul W.', transfer_to: id + '@market.turnrow.example'}, ...extra}});
  // Two Block 25 seats listed at 20:10, one sold at 21:00; the clock stays at 21:00.
  const setup = () => {
    const f = request(2), id = f.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5', 'tk-bsc-25-10-6'], price_per_ticket_cents: 4800, split_rule: 'any',
      delivery_method: 'mobile_transfer'}).receipt.object_id;
    f.advance(T1);
    return {f, id, get: () => f.call('turnrow.my_listings.list', {show_id: SJ}).listings.find(l => l.listing_id === id)};
  };
  // (a) The rest delisted at the sale's instant.
  let {f, id, get} = setup();
  sellAt(f, 'sale-a');
  assert.equal(f.call('turnrow.listings.delist', {id}).listing.status, 'delisted');
  assert.deepEqual([sale(f, 'sale-a').status, get().quantity_remaining], ['awaiting_delivery', 1]);
  // (b) The price changed at the sale's instant: the sale keeps the price it was sold at.
  ({f, id, get} = setup());
  sellAt(f, 'sale-b');
  f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 4500}});
  assert.deepEqual([get().price_in_effect_cents, sale(f, 'sale-b').price_per_ticket_cents], [4500, 4800]);
  // Once a sale was made at an instant, each later edit there keeps its own entry; with no sale there, two edits at one
  // instant still collapse into one entry.
  f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 4400}});
  assert.deepEqual(get().price_history.map(h => [h.at, h.price_per_ticket_cents]), [[T0, 4800], [T1, 4500], [T1, 4400]]);
  ({f, id, get} = setup());
  for (const price of [4500, 4400]) f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: price}});
  assert.deepEqual(get().price_history.map(h => [h.at, h.price_per_ticket_cents]), [[T0, 4800], [T1, 4400]]);
  // (c) The split rule changed at the sale's instant.
  ({f, id, get} = setup());
  sellAt(f, 'sale-c');
  assert.equal(f.call('turnrow.listings.update', {id, patch: {split_rule: 'all_together'}}).listing.split_rule, 'all_together');
  // (d) An edit, a sale, another edit and another sale, all at one instant: each sale at the price then in effect.
  ({f, id, get} = setup());
  f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 4700}});
  sellAt(f, 'sale-d1');
  f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 4600}});
  sellAt(f, 'sale-d2');
  assert.deepEqual(get().price_history.map(h => [h.at, h.price_per_ticket_cents]), [[T0, 4800], [T1, 4700], [T1, 4600]]);
  assert.deepEqual([sale(f, 'sale-d1').price_per_ticket_cents, sale(f, 'sale-d2').price_per_ticket_cents, get().status], [4700, 4600, 'sold']);
  // The stored order decides: the two sales stored the other way round fail (the first would come after the second edit).
  rejected(f, s => {s.sales.reverse();}, /not at the price in effect|does not take the lowest-numbered seats left/);
  // Anything stored at an earlier instant still binds a sale at 21:00: a delisting, a price, a split rule; and a price
  // history never goes back in time, nor repeats an instant at which nothing was sold.
  ({f, id, get} = setup());
  sellAt(f, 'sale-e');
  const listing = s => s.listings.find(l => l.listing_id === id), entry = (s, extra) => ({...listing(s).price_history[0], at: MID, request_id: 'later', ...extra});
  rejected(f, s => {Object.assign(listing(s), {delisted_at: MID, status: 'delisted'});}, /sells from a listing that was delisted then/);
  rejected(f, s => {listing(s).price_history.push(entry(s, {price_per_ticket_cents: 4500}));}, /not at the price in effect/);
  rejected(f, s => {listing(s).price_history.push(entry(s, {split_rule: 'all_together'}));}, /breaks the split rule/);
  rejected(f, s => {listing(s).price_history.push(entry(s, {at: '2026-12-08T19:00:00+01:00'}));}, /in time order/);
  rejected(f, s => {listing(s).price_history.push(entry(s, {at: T0}));}, /in time order/);
  // pairs_only is judged on the seats left when it was set: four seats listed pairs_only and two sold, the split changed
  // to any and one more sold, all at the instant the listing was made.
  const p = fixture(), four = [F(7), F(8), F(9), F(10)], now = p.ctx.virtual_now;
  const pid = p.call('turnrow.listings.create', {ticket_ids: four, price_per_ticket_cents: 10200, split_rule: 'pairs_only', delivery_method: 'mobile_transfer'}).receipt.object_id;
  const sellNow = (id, quantity) => p.event({event_id: id, at: now, operation: 'sale.create', payload: {sale_id: id, quantity, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
    buyer: {label: 'Paul W.', transfer_to: id + '@market.turnrow.example'}}});
  sellNow('sale-p1', 2);
  p.call('turnrow.listings.update', {id: pid, patch: {split_rule: 'any'}});
  sellNow('sale-p2', 1);
  assert.deepEqual(p.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === pid).quantity_remaining, 1);
  // The same with the split set to pairs_only at that instant first (sales and edits interleaved, each in its order),
  // on a listing made earlier and on one made at that instant.
  for (const early of [true, false]) {
    const r = fixture(), rid = r.call('turnrow.listings.create', {ticket_ids: four, price_per_ticket_cents: 10200, split_rule: 'any', delivery_method: 'mobile_transfer'}).receipt.object_id;
    if (early) r.advance(T1);
    const sellR = (id, quantity) => r.event({event_id: id, at: r.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: id, quantity, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
      buyer: {label: 'Paul W.', transfer_to: id + '@market.turnrow.example'}}});
    if (early) r.call('turnrow.listings.update', {id: rid, patch: {split_rule: 'pairs_only'}}); else sellR('sale-r0', 2);
    if (early) sellR('sale-r1', 2); else r.call('turnrow.listings.update', {id: rid, patch: {split_rule: 'pairs_only'}});
    r.call('turnrow.listings.update', {id: rid, patch: {split_rule: 'any'}});
    sellR('sale-r2', 1);
    assert.equal(r.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === rid).quantity_remaining, 1, early ? 'made earlier' : 'made at that instant');
  }
  // A sale is judged on the seats left before it, not on those a later sale at that instant takes: no_single_left, a
  // sale of one, a new price, any, and a sale of two, all at the instant the listing was made.
  const u = fixture(), uid = u.call('turnrow.listings.create', {ticket_ids: four, price_per_ticket_cents: 10200, split_rule: 'any', delivery_method: 'mobile_transfer'}).receipt.object_id;
  const sellU = (id, quantity) => u.event({event_id: id, at: u.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: id, quantity, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
    buyer: {label: 'Paul W.', transfer_to: id + '@market.turnrow.example'}}});
  u.call('turnrow.listings.update', {id: uid, patch: {split_rule: 'no_single_left'}});
  sellU('sale-u1', 1);
  u.call('turnrow.listings.update', {id: uid, patch: {price_per_ticket_cents: 9900}});
  u.call('turnrow.listings.update', {id: uid, patch: {split_rule: 'any'}});
  sellU('sale-u2', 2);
  assert.deepEqual(u.call('turnrow.sales.list', {show_id: SC}).sales.map(x => x.price_per_ticket_cents).sort(), [10200, 9900].sort());
  // pairs_only set after an odd sale, at a later instant or after that sale at its instant, still fails.
  const q = fixture(), qid = q.call('turnrow.listings.create', {ticket_ids: four, price_per_ticket_cents: 10200, split_rule: 'any', delivery_method: 'mobile_transfer'}).receipt.object_id;
  q.advance(T1);
  q.event({event_id: 'sale-q1', at: T1, operation: 'sale.create', payload: {sale_id: 'sale-q1', quantity: 1, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
    buyer: {label: 'Paul W.', transfer_to: 'q1@market.turnrow.example'}}});
  const pairsAt = at => s => {const l = s.listings.find(x => x.listing_id === qid); l.price_history.push({...l.price_history[0], at, split_rule: 'pairs_only', request_id: 'later'});};
  rejected(q, pairsAt('2026-12-08T22:00:00+01:00'), /pairs_only with an odd number of seats/);
  rejected(q, pairsAt(T1), /pairs_only with an odd number of seats/);
});

test('Same instant across kinds: a match_lowest sale, then a purchase that buys out the listing it matched; tickets bought, listed, delisted and refunded; all at one instant, while the same records at an earlier instant still fail', () => {
  const ctxOf = f => ({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding});
  const rejected = (f, mutate, pattern) => {const seed = f.data; mutate(seed); assert.throws(() => plugin.validateSeed(ctxOf(f), seed), {code: 'invalid_seed', message: pattern});};
  const {sellerFee} = require('../src/pricing.cjs');
  // Seats 9-10 match the lowest (floor €90.00); a market listing in Parkett rechts at €95.00 appears; a buyer takes one
  // seat at the matched €94.00; then the person buys out that €95.00 listing. All at 11:40 on 8 December.
  const T = '2026-12-08T11:40:00+01:00';
  const setup = (buyAt, sellAt) => {
    const f = fixture();
    listSeats9to10(f, {pricing: 'match_lowest', floor_cents: 9000, split_rule: 'any'});
    f.advance(T);
    f.event({...example('haensel-gretel-market-pr12'), at: T});
    const steps = {buy: () => f.call('turnrow.purchases.create', {listing_id: 'lst-hg-pr12', quantity: 2, max_total_cents: 10000000}),
      sell: () => f.event({event_id: 'sale-m', at: f.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: 'sale-m', quantity: 1,
        listing_ref: {seller_account_id: 'acct-ines', show_id: SC}, buyer: {label: 'Paul W.', transfer_to: 'm@market.turnrow.example'}}})};
    for (const [at, step] of [[sellAt, 'sell'], [buyAt, 'buy']].sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]) || (x[1] === 'sell' ? -1 : 1))) {
      if (Date.parse(at) > Date.parse(f.ctx.virtual_now)) f.advance(at);
      steps[step]();
    }
    return f;
  };
  const f = setup(T, T);
  assert.deepEqual([sale(f, 'sale-m').price_per_ticket_cents, f.call('turnrow.purchases.list', {}).purchases.find(p => p.listing_id === 'lst-hg-pr12').quantity], [9400, 2]);
  // Bought out at an earlier instant, the €95.00 listing no longer counts: a sale at €94.00 after it fails.
  const g = setup(T, '2026-12-08T12:00:00+01:00');
  assert.equal(sale(g, 'sale-m').price_per_ticket_cents, 10200);
  rejected(g, s => {const x = s.sales.find(y => y.sale_id === 'sale-m'); x.price_per_ticket_cents = 9400; x.subtotal_cents = 9400; x.seller_fee_cents = sellerFee(s.fee_schedule, 9400);
    x.payout.net_cents = x.subtotal_cents - x.seller_fee_cents - x.late_fee_cents;}, /not at the price in effect/);
  // After a reschedule with a refund window: the two Block O seats bought and delivered, listed, delisted and refunded at
  // one instant (the page's clock does not move).
  const h = request(2), bought = buyO2(h).purchase;
  h.event(DELIVERY);
  h.event({event_id: 'bsc-moved', at: '2026-12-10T12:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-19T13:30:00+01:00', new_ends_at: '2026-12-19T15:30:00+01:00'}});
  const ids = h.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(k => k.purchase_id === bought.purchase_id).map(k => k.ticket_id);
  const listed = h.call('turnrow.listings.create', {ticket_ids: ids, price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  h.call('turnrow.listings.delist', {id: listed.listing_id});
  assert.equal(h.call('turnrow.purchases.refund', {id: bought.purchase_id}).purchase.status, 'refunded');
  assert.ok(h.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(k => ids.includes(k.ticket_id)).every(k => k.status === 'void'));
  // A listing still up when its tickets were voided at that instant, or tickets voided before it was listed, still fail.
  rejected(h, s => {Object.assign(s.listings.find(l => l.listing_id === listed.listing_id), {delisted_at: null, status: 'active'});}, /not held then/);
  rejected(h, s => {for (const k of s.wallet) if (ids.includes(k.ticket_id)) k.voided_at = '2026-12-10T11:00:00+01:00';}, /not held then/);
  // The same with the listing ended by sales at that instant that the seller cancelled: both seats sold, the sale
  // cancelled, the purchase refunded; or one seat sold and cancelled, the other taken down, then the refund. A sale that
  // is still live (not cancelled) keeps its seats owed to the buyer: those tickets can never also be voided and refunded.
  const refundAfter = steps => {
    const g = request(2), p = buyO2(g).purchase;
    g.event(DELIVERY);
    g.event({event_id: 'bsc-moved', at: '2026-12-10T12:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-19T13:30:00+01:00', new_ends_at: '2026-12-19T15:30:00+01:00'}});
    const mine = g.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(k => k.purchase_id === p.purchase_id).map(k => k.ticket_id);
    const l = g.call('turnrow.listings.create', {ticket_ids: mine, price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
    steps(g, l);
    assert.equal(g.call('turnrow.purchases.refund', {id: p.purchase_id}).purchase.status, 'refunded');
    return g;
  };
  const sellNow = (g, l, id, quantity) => g.event({event_id: id, at: g.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: id, quantity, listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: l.seat_ids},
    buyer: {label: 'Paul W.', transfer_to: id + '@market.turnrow.example'}}});
  const live = id => s => {Object.assign(s.sales.find(x => x.sale_id === id), {cancelled_at: null, cancelled_by: null, status: 'awaiting_delivery'});};
  const soldOut = refundAfter((g, l) => {sellNow(g, l, 'sale-out', 2); g.call('turnrow.sales.cancel', {id: 'sale-out'});});
  rejected(soldOut, live('sale-out'), /not held then/);
  const partly = refundAfter((g, l) => {sellNow(g, l, 'sale-part', 1); g.call('turnrow.sales.cancel', {id: 'sale-part'}); g.call('turnrow.listings.delist', {id: l.listing_id});});
  rejected(partly, live('sale-part'), /not held then/);
});

test('Same instant, claim then delivery: tickets delivered at the instant a never-arrived claim was filed are taken, as a minute later; a claim for tickets that do not work may follow a delivery at its instant, and a never-arrived claim after an earlier delivery still fails', () => {
  const ctxOf = f => ({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding});
  const deliver = at => ({event_id: 'chicago-late-delivery', at, operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: 'acct-ines', show_id: GO}}});
  for (const at of ['2026-12-03T09:00:00+01:00', '2026-12-03T09:01:00+01:00']) {
    const f = request(3), {claim} = f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Missing.'});
    f.event(deliver(at));
    const p = f.call('turnrow.purchases.list', {}).purchases[0];
    assert.deepEqual([p.status, p.delivered_at, f.call('turnrow.claims.list', {}).claims.map(c => [c.claim_id, c.status])], ['delivered', at, [[claim.claim_id, 'open']]], at);
  }
  // A delivery at the clock, then an invalid_tickets claim at that instant.
  const d = request(2), bought = buyO2(d).purchase;
  d.event({...DELIVERY, at: d.ctx.virtual_now, payload: {...DELIVERY.payload, voided_seat_ids: ['O-2-15']}});
  assert.equal(d.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'refund', note: 'Seat 15.'}).claim.status, 'open');
  // A never-arrived claim filed a minute after its purchase was delivered still fails.
  const g = request(3), {claim} = g.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Missing.'});
  g.event(deliver('2026-12-03T09:01:00+01:00'));
  const seed = g.data;
  seed.claims.find(c => c.claim_id === claim.claim_id).filed_at = '2026-12-03T09:02:00+01:00';
  assert.throws(() => plugin.validateSeed(ctxOf(g), seed), {code: 'invalid_seed', message: /does not fit its reason at filing/});
});

// Same instant, record then event: `write` makes a record at the clock and `event(at)` follows it at that instant; a
// second run sends the event a minute later. Both runs are then read a minute after the write. With the later run's
// event time written as the earlier one's (and the ledger and notice IDs, which hash it, left out), every read is the
// same: the event found the record and acted on it as it does a minute later. Notices are compared by kind and text:
// two made at one instant are listed in the order of their IDs, which hash the event time. `then`, when given, runs the
// same later steps in both runs before they are read. Returns the reads of the same-instant run.
const minuteAfter = iso => {assert.ok(iso.endsWith('+01:00')); return new Date(Date.parse(iso) + 3660000).toISOString().slice(0, 19) + '+01:00';};
const READS = [['turnrow.my_listings.list', {}], ['turnrow.sales.list', {}], ['turnrow.purchases.list', {}], ['turnrow.ledger.list', {}], ['turnrow.notices.list', {limit: 200}],
  ['turnrow.wallet.list', {}], ['turnrow.alerts.list', {}], ['turnrow.claims.list', {}]];
function sameInstantAsLater(make, write, event, showId, then = () => {}) {
  const [now, later] = [false, true].map(late => {
    const f = make();
    write(f);
    const t = f.ctx.virtual_now, at = late ? minuteAfter(t) : t;
    f.event(event(at));
    f.advance(minuteAfter(t));
    then(f);
    const reads = Object.fromEntries([...READS, ['turnrow.shows.get', {show_id: showId}], ['turnrow.listings.search', {show_id: showId, quantity: 1, limit: 200}]]
      .map(([name, args]) => {const {version, ...out} = f.call(name, args); return [name, out];}));
    reads['turnrow.notices.list'].notices.sort((x, y) => x.kind.localeCompare(y.kind) || x.summary.localeCompare(y.summary));
    return {at, reads};
  });
  const text = run => JSON.stringify(run.reads, (k, v) => (k === 'entry_id' || k === 'notice_id' ? undefined : v));
  const written = iso => iso.replace('T', ' ').slice(0, 16);
  assert.equal(text(later).split(later.at).join(now.at).split(written(later.at)).join(written(now.at)), text(now));
  return now.reads;
}

test('Same instant, listing then show change: a postponement or a cancellation at the instant seats were listed is taken, and pauses or takes down that listing as it does a minute later', () => {
  for (const change of ['postponed', 'cancelled']) {
    const reads = sameInstantAsLater(() => request(1), f => listSeats9to10(f), at => ({event_id: 'hg-' + change, at, operation: 'show.change', payload: {show_id: SC, change}}), SC);
    const l = reads['turnrow.my_listings.list'].listings.find(x => x.ticket_ids.includes(F(9)));
    assert.deepEqual([reads['turnrow.shows.get'].show.status, l.status], [change, change === 'postponed' ? 'paused' : 'delisted'], change);
  }
});

test('Same instant, sale then show change: a postponement or a cancellation at the instant of a sale is taken, and holds the payout or cancels the sale as it does a minute later', () => {
  for (const change of ['postponed', 'cancelled']) {
    const reads = sameInstantAsLater(() => {const f = fixture(); listSeats9to10(f); return f;}, f => f.event(SALE),
      at => ({event_id: 'hg-sold-' + change, at, operation: 'show.change', payload: {show_id: SC, change}}), SC);
    const s = reads['turnrow.sales.list'].sales.find(x => x.sale_id === 'sale-hg-7710');
    assert.deepEqual([s.status, s.payout.status], change === 'postponed' ? ['awaiting_delivery', 'on_hold'] : ['cancelled_show', 'cancelled'], change);
  }
});

test('Same instant, purchase then cancellation: a show cancelled at the instant of a purchase is taken, and refunds that purchase as it does a minute later', () => {
  const reads = sameInstantAsLater(() => request(2), f => buyO2(f), at => ({event_id: 'bsc-cancelled', at, operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}}), SJ);
  const p = reads['turnrow.purchases.list'].purchases.find(x => x.listing_id === 'lst-bsc-o2');
  assert.deepEqual([p.status, p.refunded_cents, p.refunds.map(r => r.reason)], ['refunded', p.total_cents, ['show_cancelled']]);
});

test('Same instant, purchase then market removal: a market listing removed at the instant of a purchase from it is taken; the purchase stands, as it does a minute later', () => {
  const reads = sameInstantAsLater(() => request(2), f => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 1, max_total_cents: 15000}),
    at => ({event_id: 'bsc-o2-gone', at, operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: 'lst-bsc-o2'}]}}), SJ);
  const p = reads['turnrow.purchases.list'].purchases.find(x => x.listing_id === 'lst-bsc-o2');
  assert.deepEqual([p.status, p.quantity, reads['turnrow.listings.search'].listings.some(l => l.listing_id === 'lst-bsc-o2')], ['awaiting_delivery', 1, false]);
});

test('Same instant, purchase then market reprice: a market listing repriced at the instant of a purchase from it is taken, also one added at that instant; the purchase keeps the price it was made at and the seat left takes the new one, as a minute later', () => {
  const f = request(2), before = f.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200}).listings.find(l => l.listing_id === 'lst-bsc-o2');
  const reads = sameInstantAsLater(() => request(2), g => g.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 1, max_total_cents: 15000}),
    at => ({event_id: 'bsc-o2-repriced', at, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-bsc-o2', price_per_ticket_cents: 3900}]}}), SJ);
  const p = reads['turnrow.purchases.list'].purchases.find(x => x.listing_id === 'lst-bsc-o2'), left = reads['turnrow.listings.search'].listings.find(l => l.listing_id === 'lst-bsc-o2');
  assert.deepEqual([p.price_per_ticket_cents, left.price_per_ticket_cents], [before.price_per_ticket_cents, 3900]);
  assert.notEqual(before.price_per_ticket_cents, 3900);
  // A listing added at the instant, bought from and then repriced at that instant: the reprice follows the price the
  // purchase was made at instead of replacing it.
  const added = sameInstantAsLater(() => {
    const g = request(2);
    g.event({event_id: 'bsc-p15', at: g.ctx.virtual_now, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-bsc-p15', listing: {show_id: SJ, seller_label: 'Mia S.',
      section_id: 'P', row: '15', seat_ids: ['P-15-1', 'P-15-2'], price_per_ticket_cents: 5800, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-12T10:00:00+01:00'}}]}});
    return g;
  }, g => g.call('turnrow.purchases.create', {listing_id: 'lst-bsc-p15', quantity: 1, max_total_cents: 20000}),
  at => ({event_id: 'bsc-p15-repriced', at, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-bsc-p15', price_per_ticket_cents: 5500}]}}), SJ);
  const q = added['turnrow.purchases.list'].purchases.find(x => x.listing_id === 'lst-bsc-p15');
  assert.deepEqual([q.price_per_ticket_cents, added['turnrow.listings.search'].listings.find(l => l.listing_id === 'lst-bsc-p15').price_per_ticket_cents], [5800, 5500]);
});

test('Same instant, match_lowest sale then a cheaper listing: a cheaper market listing added in the section at the instant of a sale that matched the lowest is taken; the sale keeps its price and the listing follows the new lowest, as a minute later', () => {
  const T = '2026-12-08T11:40:00+01:00';
  const reads = sameInstantAsLater(() => {
    const f = fixture();
    listSeats9to10(f, {pricing: 'match_lowest', floor_cents: 9000, split_rule: 'any'});
    f.advance(T);
    f.event({...example('haensel-gretel-market-pr12'), at: T});
    return f;
  }, f => f.event({event_id: 'sale-m', at: f.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: 'sale-m', quantity: 1,
    listing_ref: {seller_account_id: 'acct-ines', show_id: SC}, buyer: {label: 'Paul W.', transfer_to: 'm@market.turnrow.example'}}}),
  at => ({event_id: 'hg-cheaper', at, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-hg-pr13', listing: {show_id: SC, seller_label: 'Jonas K.',
    section_id: 'PR', row: '13', seat_ids: ['PR-13-11', 'PR-13-12'], price_per_ticket_cents: 9200, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: T}}]}}), SC);
  const s = reads['turnrow.sales.list'].sales.find(x => x.sale_id === 'sale-m'), l = reads['turnrow.my_listings.list'].listings.find(x => x.ticket_ids.includes(F(9)));
  assert.deepEqual([s.price_per_ticket_cents, l.price_in_effect_cents], [9400, 9100]);
});

// Seats 9-10 listed to match the lowest (€102.00, floor €30.00) on 8 December, with another fan's €90.00 listing in
// Parkett rechts: the price in effect is €89.00. A cheaper listing (€50.00, Row 14) may follow.
const MATCHED_AT = '2026-12-08T10:00:00+01:00';
const prAdd = (event_id, listing_id, row, price, at) => ({event_id, at, operation: 'market.update', payload: {changes: [{op: 'add', listing_id, listing: {show_id: SC,
  seller_label: 'Jonas K.', section_id: 'PR', row, seat_ids: ['PR-' + row + '-11', 'PR-' + row + '-12'], price_per_ticket_cents: price, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: at}}]}});
const matched = (extra = {}) => {
  const f = fixture();
  f.advance(MATCHED_AT);
  f.event(prAdd('pr-90', 'lst-hg-pr13', '13', 9000, MATCHED_AT));
  const id = f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, pricing: 'match_lowest', floor_cents: 3000, split_rule: 'any',
    delivery_method: 'mobile_transfer', ...extra}).receipt.object_id;
  assert.equal(effective(f, id), 8900);
  return f;
};
const listingOf = reads => reads['turnrow.my_listings.list'].listings.find(x => x.ticket_ids.includes(F(9)));
const both = (f, id) => {const l = downOf(f, id); return [l.status, l.price_in_effect_cents, l.payout_per_ticket_cents, f.call('turnrow.listings.get', {listing_id: id}).listing.price_in_effect_cents];};

test('Same instant, match_lowest listing sold out then a cheaper listing: the listing keeps the price both seats sold at, as when the cheaper listing comes a minute later', () => {
  const reads = sameInstantAsLater(() => matched(), f => f.event({event_id: 'sale-both', at: f.ctx.virtual_now, operation: 'sale.create', payload: {sale_id: 'sale-both', quantity: 2,
    listing_ref: {seller_account_id: 'acct-ines', show_id: SC}, buyer: {label: 'Paul W.', transfer_to: 'b@market.turnrow.example'}}}), at => prAdd('pr-50', 'lst-hg-pr14', '14', 5000, at), SC);
  const l = listingOf(reads), s = reads['turnrow.sales.list'].sales.find(x => x.sale_id === 'sale-both');
  assert.deepEqual([l.status, l.price_in_effect_cents, l.payout_per_ticket_cents, l.match_lowest.lowest_other_price_cents, s.quantity, s.price_per_ticket_cents],
    ['sold', 8900, 8010, 9000, 2, 8900]);
});

test('Same instant, match_lowest listing delisted then a cheaper listing: the listing keeps the price it had when it was taken down, as when the cheaper listing comes a minute later; one logged before the delisting at its instant is taken', () => {
  const reads = sameInstantAsLater(() => matched(), f => {
    const id = f.call('turnrow.my_listings.list', {}).listings.find(x => x.ticket_ids.includes(F(9))).listing_id;
    f.call('turnrow.listings.delist', {id});
  }, at => prAdd('pr-50', 'lst-hg-pr14', '14', 5000, at), SC);
  const l = listingOf(reads);
  assert.deepEqual([l.status, l.price_in_effect_cents, l.payout_per_ticket_cents, l.match_lowest.lowest_other_listing_id], ['delisted', 8900, 8010, 'lst-hg-pr13']);
  // Control: the cheaper listing first, then the delisting, at one instant.
  const f = matched(), id = f.call('turnrow.my_listings.list', {}).listings[0].listing_id;
  f.event(prAdd('pr-50', 'lst-hg-pr14', '14', 5000, MATCHED_AT));
  f.call('turnrow.listings.delist', {id});
  f.advance('2026-12-08T12:00:00+01:00');
  f.event(prAdd('pr-40', 'lst-hg-pr15', '15', 4000, '2026-12-08T12:00:00+01:00'));
  assert.deepEqual(both(f, id), ['delisted', 4900, 4410, 4900]);
});

test('A finished match_lowest listing keeps the price it ended at: one that expired, or closed at the cutoff, keeps the price just before then, also when a cheaper listing comes at that instant; one taken down by a cancellation keeps its price then', () => {
  // Expired on Wednesday 9 December at 12:00; a cheaper listing at that instant and another later move nothing.
  const EXPIRES = '2026-12-09T12:00:00+01:00';
  const e = matched({expires_at: EXPIRES}), ide = e.call('turnrow.my_listings.list', {}).listings[0].listing_id;
  e.advance(EXPIRES);
  e.event(prAdd('pr-50', 'lst-hg-pr14', '14', 5000, EXPIRES));
  e.advance('2026-12-09T13:00:00+01:00');
  e.event(prAdd('pr-40', 'lst-hg-pr15', '15', 4000, '2026-12-09T13:00:00+01:00'));
  assert.deepEqual(both(e, ide), ['expired', 8900, 8010, 8900]);
  // Closed at the cutoff (Friday 11 December, 19:00): every other listing reads closed then too, but the listing keeps
  // €89.00, not its own €102.00.
  const k = matched(), idk = k.call('turnrow.my_listings.list', {}).listings[0].listing_id;
  k.advance('2026-12-11T18:59:00+01:00');
  assert.deepEqual(both(k, idk), ['active', 8900, 8010, 8900]);
  k.advance('2026-12-11T19:00:00+01:00');
  assert.deepEqual(both(k, idk), ['closed', 8900, 8010, 8900]);
  // Taken down by a cancellation at 11:00: the price before the cancellation, not €102.00.
  const c = matched(), idc = c.call('turnrow.my_listings.list', {}).listings[0].listing_id;
  c.event({event_id: 'hg-cancelled', at: '2026-12-08T11:00:00+01:00', operation: 'show.change', payload: {show_id: SC, change: 'cancelled'}});
  assert.deepEqual([...both(c, idc), downOf(c, idc).taken_down.reason], ['delisted', 8900, 8010, 8900, 'event_cancelled']);
  // A listing still up follows the market: the same listing, active, moves to €49.00.
  const a = matched(), ida = a.call('turnrow.my_listings.list', {}).listings[0].listing_id;
  a.event(prAdd('pr-50', 'lst-hg-pr14', '14', 5000, '2026-12-08T11:00:00+01:00'));
  assert.deepEqual(both(a, ida), ['active', 4900, 4410, 4900]);
});

test('A finished listing keeps the state it ended in when its show is cancelled or postponed later: an expired one stays expired with its price, a sold or delisted one stays so; one still up, or closed at the cutoff, is taken down by a cancellation and paused by a postponement', () => {
  const show = change => ({event_id: 'hg-' + change, operation: 'show.change', payload: {show_id: SC, change}}), EXPIRES = '2026-12-09T12:00:00+01:00', CUTOFF = '2026-12-11T19:00:00+01:00';
  const reads = (f, id) => {
    const l = downOf(f, id);
    assert.equal(f.call('turnrow.listings.get', {listing_id: id}).listing.status, l.status, 'listings.get agrees');
    assert.deepEqual(f.call('turnrow.my_listings.list', {status: [l.status]}).listings.map(x => x.listing_id), [id], 'the status filter finds it');
    return [l.status, l.price_in_effect_cents, l.delisted_at, l.taken_down?.reason ?? null];
  };
  // How each listing comes to its state, the time of the change, and what it reads before, after a cancellation and after
  // a postponement (null: as before).
  const DOWN = ['delisted', 8900, 'event_cancelled'], later = '2026-12-10T09:00:00+01:00';
  const sale = {event_id: 'sale-both', at: MATCHED_AT, operation: 'sale.create', payload: {sale_id: 'sale-both', quantity: 2, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
    buyer: {label: 'Paul W.', transfer_to: 'b@market.turnrow.example'}}};
  const cases = [
    ['expired', {expires_at: EXPIRES}, () => {}, later, 'expired', null, null],
    ['expired at the instant of the change', {expires_at: EXPIRES}, () => {}, EXPIRES, 'expired', null, null],
    ['expired, then past the cutoff', {expires_at: EXPIRES}, () => {}, '2026-12-11T20:00:00+01:00', 'expired', null, null],
    ['sold', {}, f => f.event(sale), later, 'sold', null, null],
    ['delisted', {}, (f, id) => f.call('turnrow.listings.delist', {id}), later, 'delisted', null, null],
    ['active', {}, () => {}, later, 'active', DOWN, 'paused'],
    ['active, to expire a minute after the change', {expires_at: '2026-12-10T09:01:00+01:00'}, () => {}, later, 'active', DOWN, 'paused'],
    ['closed at the cutoff', {}, () => {}, CUTOFF, 'closed', DOWN, 'paused'],
  ];
  for (const [name, extra, end, at, state, cancelled, postponed] of cases) for (const change of ['cancelled', 'postponed']) {
    const f = matched(extra), id = f.call('turnrow.my_listings.list', {}).listings[0].listing_id, label = name + ', ' + change;
    end(f, id);
    f.advance(at);
    const before = reads(f, id);
    assert.deepEqual(before.slice(0, 2), [state, 8900], label + ': before');
    f.event({...show(change), at});
    const after = reads(f, id);
    if (change === 'cancelled' && cancelled) assert.deepEqual([after[0], after[1], after[3]], cancelled, label);
    else if (change === 'postponed' && postponed) assert.equal(after[0], postponed, label);
    else assert.deepEqual(after, before, label);
    f.advance('2026-12-14T09:00:00+01:00');
    if (!/to expire/.test(name)) assert.deepEqual(reads(f, id), after, label + ': days later');
  }
});

test('Tickets of a sale read as the sale does: sold until delivered; sale_failed once the sale reads failed at the start; transferred once delivered; sale_cancelled once the show\'s cancellation cancels the delivered sale and its payout', () => {
  // Undelivered at the start: the sale reads failed, and so do its tickets (the wallet filter finds them).
  const f = fixture(), pair = w => [w['PR-6-9'], w['PR-6-10']];
  listSeats9to10(f);
  f.event(SALE);
  assert.deepEqual(pair(walletStatus(f)), ['sold', 'sold']);
  f.advance('2026-12-12T19:00:00+01:00');
  const sale = f.call('turnrow.sales.list', {}).sales[0], tickets = f.call('turnrow.wallet.list', {show_id: SC, status: ['sale_failed']}).tickets;
  assert.deepEqual([sale.status, sale.penalty_cents], ['failed', 8160]);
  assert.deepEqual(tickets.map(k => [k.ticket_id, k.status, k.sale_id]), [[F(9), 'sale_failed', sale.sale_id], [F(10), 'sale_failed', sale.sale_id]]);
  // Delivered, then the show is cancelled: the sale reads cancelled_show with its payout cancelled, and its tickets read
  // sale_cancelled (not void, which the cancellation stores only on tickets it found untransferred); the filter finds them.
  const g = fixture();
  listSeats9to10(g);
  g.event(SALE);
  g.call('turnrow.sales.deliver', {id: SALE.payload.sale_id, transfer_to: SALE.payload.buyer.transfer_to});
  assert.deepEqual(pair(walletStatus(g)), ['transferred', 'transferred']);
  g.event({event_id: 'hg-cancelled', at: '2026-12-10T09:00:00+01:00', operation: 'show.change', payload: {show_id: SC, change: 'cancelled'}});
  assert.equal(g.call('turnrow.sales.list', {}).sales[0].status, 'cancelled_show');
  assert.deepEqual(g.call('turnrow.sales.list', {}).sales[0].payout.status, 'cancelled');
  assert.deepEqual(walletStatus(g), {'PR-6-7': 'void', 'PR-6-8': 'void', 'PR-6-9': 'sale_cancelled', 'PR-6-10': 'sale_cancelled'});
  assert.deepEqual(g.call('turnrow.wallet.list', {show_id: SC, status: ['sale_cancelled']}).tickets.map(k => [k.ticket_id, k.sale_id, k.voided_at]),
    [[F(9), SALE.payload.sale_id, null], [F(10), SALE.payload.sale_id, null]]);
  // A bought seat sold on in a sale that then failed is refused by a claim and by a reschedule refund, as a sold one is.
  const h = request(2), bought = buyO2(h).purchase;
  h.event(DELIVERY);
  const seat15 = h.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(k => k.purchase_id === bought.purchase_id && k.seat_id === 'O-2-15').ticket_id;
  h.call('turnrow.listings.create', {ticket_ids: [seat15], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'});
  h.event({event_id: 'sj-sale-f', at: '2026-12-10T11:00:00+01:00', operation: 'sale.create',
    payload: {sale_id: 'sale-sj-f', listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: ['O-2-15']}, quantity: 1, buyer: {label: 'Jonas P.', transfer_to: 'buyer-sjf@market.turnrow.example'}}});
  h.event({event_id: 'sj-later-f', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-13T13:00:00+01:00', new_ends_at: '2026-12-13T14:55:00+01:00'}});
  h.advance('2026-12-13T13:00:00+01:00');
  assert.deepEqual([h.call('turnrow.sales.list', {}).sales.find(s => s.sale_id === 'sale-sj-f').status, h.call('turnrow.wallet.list', {show_id: SJ, status: ['sale_failed']}).tickets.map(k => k.seat_id)], ['failed', ['O-2-15']]);
  unchanged(h, () => h.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'refund', note: 'It does not scan.'}),
    {code: 'not_eligible', message: /Seat O-2-15 was sold to another fan in sale sale-sj-f, so a claim cannot name it/});
  unchanged(h, () => h.call('turnrow.purchases.refund', {id: bought.purchase_id}),
    {code: 'invalid_state', message: /has tickets that are in a sale that failed \(not delivered by the start\), so they cannot be refunded\.$/});
});

// A record from the seed, dated at an event's instant: the seed is the data of a run with its activity log left out, so
// the record has no creation row and came before every logged event.
const seeded = (f, clock) => {const seed = f.data; seed.activity = []; return fixture({seed, virtual_now: clock});};

test('Same instant, seeded listing then postponement: a postponement at the instant of a listing from the seed is taken, and the listing can still be taken down or edited later, as a minute later', () => {
  for (const [what, edit] of [['delist', (f, id) => f.call('turnrow.listings.delist', {id})], ['edit', (f, id) => f.call('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 9900}})]]) {
    // Ines's listing of seats 9-10 at 12:20 on 7 December, in a seed loaded at 12:00.
    const reads = sameInstantAsLater(() => {const g = request(1); listSeats9to10(g); return seeded(g, '2026-12-07T12:00:00+01:00');}, f => f.advance('2026-12-07T12:20:00+01:00'),
      at => ({event_id: 'hg-seeded-postponed', at, operation: 'show.change', payload: {show_id: SC, change: 'postponed'}}), SC,
      f => {f.advance('2026-12-07T13:00:00+01:00'); edit(f, f.call('turnrow.my_listings.list', {}).listings[0].listing_id);});
    const l = reads['turnrow.my_listings.list'].listings[0];
    assert.deepEqual([l.status, l.price_per_ticket_cents], what === 'delist' ? ['delisted', 10200] : ['paused', 9900], what);
  }
});

test('Same instant, seeded purchase then market change: a market listing removed or repriced at the instant of a purchase from the seed is taken, and the purchase can still be refunded after a reschedule, as a minute later', () => {
  for (const change of [{op: 'remove', listing_id: 'lst-bsc-o2'}, {op: 'reprice', listing_id: 'lst-bsc-o2', price_per_ticket_cents: 3900}]) {
    let id;
    const reads = sameInstantAsLater(() => {const g = request(2); id = g.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 1, max_total_cents: 15000}).purchase.purchase_id; return seeded(g, g.ctx.virtual_now);},
      () => {}, at => ({event_id: 'bsc-seeded-' + change.op, at, operation: 'market.update', payload: {changes: [change]}}), SJ,
      f => {f.event({event_id: 'bsc-moved', at: '2026-12-08T20:30:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled',
        new_starts_at: '2026-12-19T13:00:00+01:00', new_ends_at: '2026-12-19T15:00:00+01:00'}}); f.call('turnrow.purchases.refund', {id});});
    const p = reads['turnrow.purchases.list'].purchases.find(x => x.purchase_id === id);
    assert.deepEqual([p.status, p.refunded_cents], ['refunded', p.total_cents], change.op);
  }
});

test('Same instant, seeded price and purchase then reprice: a market listing added and bought from at one instant, both from the seed, repriced at that instant is taken; the purchase keeps its price and the seat left takes the new one, as a minute later', () => {
  let id;
  const reads = sameInstantAsLater(() => {
    const g = request(2), t = g.ctx.virtual_now;
    g.event({event_id: 'o3-added', at: t, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-x-o3', listing: {show_id: SJ, seller_label: 'Mia S.',
      section_id: 'O', row: '3', seat_ids: ['O-3-1', 'O-3-2'], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-12T10:00:00+01:00'}}]}});
    id = g.call('turnrow.purchases.create', {listing_id: 'lst-x-o3', quantity: 1, max_total_cents: 15000}).purchase.purchase_id;
    return seeded(g, t);
  }, () => {}, at => ({event_id: 'o3-repriced', at, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-x-o3', price_per_ticket_cents: 2500}]}}), SJ);
  assert.deepEqual([reads['turnrow.purchases.list'].purchases.find(p => p.purchase_id === id).price_per_ticket_cents,
    reads['turnrow.listings.search'].listings.find(l => l.listing_id === 'lst-x-o3').price_per_ticket_cents], [3000, 2500]);
});

test('Same instant, seeded price and match_lowest sale then reprice: a cheaper listing added in the section and a sale that matched it at one instant, both from the seed, then that listing repriced at that instant is taken; the sale keeps its price, as a minute later', () => {
  const T = '2026-12-08T11:40:00+01:00';
  const reads = sameInstantAsLater(() => {
    const g = fixture();
    listSeats9to10(g, {pricing: 'match_lowest', floor_cents: 9000, split_rule: 'any'});
    g.advance(T);
    g.event({...example('haensel-gretel-market-pr12'), at: T});
    g.event({event_id: 'sale-m', at: T, operation: 'sale.create', payload: {sale_id: 'sale-m', quantity: 1, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
      buyer: {label: 'Paul W.', transfer_to: 'm@market.turnrow.example'}}});
    return seeded(g, T);
  }, () => {}, at => ({event_id: 'pr12-repriced', at, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-hg-pr12', price_per_ticket_cents: 9300}]}}), SC);
  const s = reads['turnrow.sales.list'].sales.find(x => x.sale_id === 'sale-m'), l = reads['turnrow.my_listings.list'].listings.find(x => x.ticket_ids.includes(F(9)));
  assert.deepEqual([s.price_per_ticket_cents, l.price_in_effect_cents], [9400, 9200]);
});

test('Market prices at one instant: a later price follows an earlier one only when a purchase from the listing was made at the earlier one, logged between the two, and otherwise replaces it; a seed holding a price that is never in effect is refused', () => {
  const ctxOf = f => ({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding});
  const reprice = (id, at, price) => ({event_id: id, at, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-bsc-o2', price_per_ticket_cents: price}]}});
  const buyOne = f => f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-o2', quantity: 1, max_total_cents: 15000}).purchase;
  const prices = f => f.data.market_listings.find(m => m.listing_id === 'lst-bsc-o2').price_history.map(h => [h.price_per_ticket_cents, h.at]);
  // Repriced, bought from, repriced again, all at one instant: the purchase keeps the price it was made at, and both
  // prices stay in the history.
  const f = request(2), T = f.ctx.virtual_now;
  f.event(reprice('o2-a', T, 5000));
  const p = buyOne(f);
  f.event(reprice('o2-b', T, 4500));
  assert.deepEqual([p.price_per_ticket_cents, prices(f).slice(-2)], [5000, [[5000, T], [4500, T]]]);
  // Bought from, then repriced twice at one instant: no record was made at the middle price, so the last replaces it.
  const g = request(2), U = g.ctx.virtual_now, before = prices(g);
  const q = buyOne(g);
  g.event(reprice('o2-a', U, 5000));
  g.event(reprice('o2-b', U, 4500));
  assert.deepEqual([q.price_per_ticket_cents, prices(g)], [before.at(-1)[0], [...before, [4500, U]]]);
  // The same history in a seed with no activity log, with the purchase made at the later price: the earlier price at
  // that instant is never in effect, so the seed is refused; with only the later price it is accepted.
  const seed = f.data, bought = seed.purchases.find(x => x.purchase_id === p.purchase_id), charge = seed.ledger.find(e => e.kind === 'charge' && e.purchase_id === p.purchase_id);
  const {buyerFee} = require('../src/pricing.cjs');
  seed.activity = [];
  Object.assign(bought, {price_per_ticket_cents: 4500, buyer_fee_per_ticket_cents: buyerFee(seed.fee_schedule, 4500)});
  bought.total_cents = 4500 + bought.buyer_fee_per_ticket_cents;
  charge.amount_cents = bought.total_cents;
  assert.throws(() => plugin.validateSeed(ctxOf(f), seed), {code: 'invalid_seed', message: /price history must start at created_at and be in time order/});
  const m = seed.market_listings.find(x => x.listing_id === 'lst-bsc-o2');
  m.price_history = m.price_history.filter(h => h.price_per_ticket_cents !== 5000);
  plugin.validateSeed(ctxOf(f), seed);
});

// Why Turnrow took a listing down (taken_down on my_listings.list and the listing writes), read from what is stored.
// Both delivered Block O Row 2 seats are listed together; past the 07:00 cutoff on 12 December the listing reads closed.
const takedownSetup = () => {
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  const ids = f.call('turnrow.wallet.list', {show_id: SJ}).tickets.filter(k => k.purchase_id === bought.purchase_id).map(k => k.ticket_id);
  const listed = f.call('turnrow.listings.create', {ticket_ids: ids, price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  f.advance('2026-12-12T08:00:00+01:00');
  return {f, bought, listed};
};
const downOf = (f, id) => f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === id);
const fileOn14 = (f, bought, remedy) => f.call('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-14'], preferred_remedy: remedy, note: 'It does not scan.'}).claim;
const down = (reason, seat_ids, extra = {}) => ({reason, seat_ids, claimed_seat_ids: [], claim_id: null, new_starts_at: null, ...extra});

test('Taken down, claim refund: a claim decided as a refund of a seat of a closed listing takes it down, and the listing says the seat was refunded under that claim', () => {
  const {f, bought, listed} = takedownSetup(), claim = fileOn14(f, bought, 'refund');
  assert.equal(downOf(f, listed.listing_id).taken_down, null);
  f.event({event_id: 'sj-refund', at: '2026-12-12T09:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
  const l = downOf(f, listed.listing_id);
  assert.deepEqual([l.status, l.taken_down], ['delisted', down('claim_refund', ['O-2-14'], {claim_id: claim.claim_id})]);
});

test('Taken down, claim replacement: a claim decided as a replacement of a seat of a closed listing takes it down, and the listing says the seat was replaced under that claim', () => {
  const {f, bought, listed} = takedownSetup(), claim = fileOn14(f, bought, 'replacement');
  f.event({event_id: 'sj-replaced', at: '2026-12-12T09:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'replacement', replacement_seats: ['O-3-5'], note: 'Replaced.'}});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, down('claim_replacement', ['O-2-14'], {claim_id: claim.claim_id}));
});

test('Taken down, purchase refund: a reschedule refund voids the seats of a listing closed at the new cutoff and takes it down, and the listing says the purchase was refunded', () => {
  const {f, bought, listed} = takedownSetup();
  f.event({event_id: 'sj-later', at: '2026-12-12T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}});
  f.advance('2026-12-20T08:00:00+01:00');
  assert.deepEqual([downOf(f, listed.listing_id).status, downOf(f, listed.listing_id).taken_down], ['closed', null]);
  f.call('turnrow.purchases.refund', {id: bought.purchase_id});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, down('purchase_refund', ['O-2-14', 'O-2-15']));
});

test('Taken down, reschedule: a reschedule that finds a seat of a closed listing in an open claim takes it down, and the listing names the new time, the seat and the claim', () => {
  const {f, bought, listed} = takedownSetup(), claim = fileOn14(f, bought, 'refund');
  f.event({event_id: 'sj-later', at: '2026-12-12T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}});
  const expected = down('event_rescheduled', ['O-2-14'], {claimed_seat_ids: ['O-2-14'], claim_id: claim.claim_id, new_starts_at: '2026-12-20T13:00:00+01:00'});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, expected);
  // Still the same after the claim is decided later, which voids the seat.
  f.event({event_id: 'sj-refund', at: '2026-12-12T10:00:00+01:00', operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines', show_id: SJ}, decision: 'refund', note: 'Refunded.'}});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, expected);
});

test('Taken down, postponement: a postponement that finds a seat of a closed listing in an open claim takes it down, and the listing names the seat and the claim', () => {
  const {f, bought, listed} = takedownSetup(), claim = fileOn14(f, bought, 'refund');
  f.event({event_id: 'sj-postponed', at: '2026-12-12T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'postponed'}});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, down('event_postponed', ['O-2-14'], {claimed_seat_ids: ['O-2-14'], claim_id: claim.claim_id}));
});

test('Taken down, cancellation: a cancellation voids the seats of a listing still up and takes it down, and the listing says the event was cancelled; from a seed with no activity log every reason reads the same, and a delisting there reads none', () => {
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  const id = f.call('turnrow.wallet.list', {show_id: SJ}).tickets.find(k => k.purchase_id === bought.purchase_id && k.seat_id === 'O-2-15').ticket_id;
  const listed = f.call('turnrow.listings.create', {ticket_ids: [id], price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  f.event({event_id: 'sj-cancelled', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
  assert.deepEqual(downOf(f, listed.listing_id).taken_down, down('event_cancelled', ['O-2-15']));
  // The same data loaded as a seed (no activity log): the reasons are read from the records alone.
  const r = takedownSetup(), claim = fileOn14(r.f, r.bought, 'refund');
  r.f.event({event_id: 'sj-later', at: '2026-12-12T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}});
  for (const g of [f, r.f]) {
    const seed = g.data, before = g.call('turnrow.my_listings.list', {}).listings.map(l => [l.listing_id, l.taken_down]);
    seed.activity = [];
    assert.deepEqual(fixture({seed, virtual_now: g.ctx.virtual_now}).call('turnrow.my_listings.list', {}).listings.map(l => [l.listing_id, l.taken_down]), before);
  }
  assert.equal(downOf(r.f, r.listed.listing_id).taken_down.claim_id, claim.claim_id);
  // A listing the person delisted, in a seed: no reason.
  const d = request(1), mine = listSeats9to10(d).listing;
  d.call('turnrow.listings.delist', {id: mine.listing_id});
  assert.equal(downOf(d, mine.listing_id).taken_down, null);
  const seed = d.data;
  seed.activity = [];
  assert.equal(downOf(fixture({seed, virtual_now: d.ctx.virtual_now}), mine.listing_id).taken_down, null);
});

test('Early clock: no tool shows a record dated after the clock, and advancing the clock changes no record', () => {
  // A seed whose sale, delivery and payout all lie after the run clock.
  const later = sold(); later.advance('2026-12-09T19:05:00+01:00');
  later.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER});
  const seed = {...later.data, activity: []};
  const f = fixture({seed, virtual_now: '2026-12-07T09:00:00+01:00'}), stored = f.data;
  assert.deepEqual([f.call('turnrow.my_listings.list', {}).listings, f.call('turnrow.sales.list', {}).sales, f.call('turnrow.ledger.list', {}).entries,
    f.call('turnrow.notices.list', {}).notices], [[], [], [], []]);
  assert.deepEqual(walletStatus(f)['PR-6-9'], 'held');
  f.advance('2026-12-09T15:00:00+01:00');
  assert.deepEqual([sale(f).status, sale(f).delivered_at, notices(f).length], ['awaiting_delivery', null, 1]);
  f.advance('2026-12-09T19:05:00+01:00');
  assert.deepEqual([sale(f).status, sale(f).payout.status], ['delivered', 'pending']);
  f.advance('2026-12-15T21:30:00+01:00');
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
  {name: 'listings.create replaces a later listing and sale of its tickets', n: 1, base: [], later: f => {f.advance('2026-12-08T10:00:00+01:00'); listSeats9to10(f); f.event({...SALE, at: '2026-12-09T15:00:00+01:00'});},
    clock: '2026-12-07T12:20:00+01:00', act: f => listSeats9to10(f, {price_per_ticket_cents: 9900})},
  {name: 'sales.deliver replaces a later seller cancellation', n: 1, base: f => {listSeats9to10(f); f.event(SALE);},
    later: f => {f.advance('2026-12-10T08:00:00+01:00'); f.call('turnrow.sales.cancel', {id: 'sale-hg-7710'});},
    clock: '2026-12-09T19:00:00+01:00', act: f => f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER})},
  {name: 'sales.cancel replaces a later delivery', n: 1, base: f => {listSeats9to10(f); f.event(SALE);},
    later: f => {f.advance('2026-12-10T08:00:00+01:00'); f.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER});},
    clock: '2026-12-09T19:00:00+01:00', act: f => f.call('turnrow.sales.cancel', {id: 'sale-hg-7710'})},
  {name: 'listings.update replaces a later sale of the listing', n: 1, base: f => listSeats9to10(f), later: f => f.event(SALE),
    clock: '2026-12-08T09:00:00+01:00', act: f => f.call('turnrow.listings.update', {id: f.data.listings[0].listing_id, patch: {price_per_ticket_cents: 9900}})},
  {name: 'listings.delist replaces a later sale of the listing', n: 1, base: f => listSeats9to10(f), later: f => f.event(SALE),
    clock: '2026-12-08T09:00:00+01:00', act: f => f.call('turnrow.listings.delist', {id: f.data.listings[0].listing_id})},
  {name: 'purchases.create replaces a later purchase from the same listing', n: 2, base: [], later: f => {f.advance('2026-12-09T09:00:00+01:00'); buyO2(f);},
    clock: '2026-12-08T20:10:00+01:00', act: f => buyO2(f, {request_id: 'buy-now'})},
  {name: 'purchases.refund replaces a later delivery', n: 2, base: f => {buyO2(f, {request_id: 'buy-base'}); f.event({event_id: 'bsc-moved', at: '2026-12-09T10:00:00+01:00',
    operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T16:00:00+01:00'}});},
  later: f => f.event(DELIVERY), clock: '2026-12-10T09:00:00+01:00', act: f => f.call('turnrow.purchases.refund', {id: f.data.purchases[0].purchase_id})},
  {name: 'claims.file replaces a later claim and its refund', n: 3, base: [], later: f => {f.advance('2026-12-03T11:00:00+01:00');
    f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'refund', note: 'Later.'});
    f.event({...DECISION, payload: {claim_ref: DECISION.payload.claim_ref, decision: 'refund', note: 'Refunded.'}});},
  clock: '2026-12-03T09:00:00+01:00', act: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Now.'})},
  {name: 'claims.withdraw replaces a later decision', n: 3, base: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'x'}),
    later: f => f.event(DECISION), clock: '2026-12-03T10:00:00+01:00', act: f => f.call('turnrow.claims.withdraw', {id: f.data.claims[0].claim_id})},
  {name: 'alerts.create replaces a later alert with the same terms', n: 2, base: [], later: f => {f.advance('2026-12-09T09:00:00+01:00'); f.call('turnrow.alerts.create', ALERT70);},
    clock: '2026-12-08T20:10:00+01:00', act: f => f.call('turnrow.alerts.create', {...ALERT70, request_id: 'alert-now'})},
  {name: 'alerts.update replaces a later deletion', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-10T09:00:00+01:00'); f.call('turnrow.alerts.delete', {id: f.data.alerts[0].alert_id});},
    clock: '2026-12-09T09:00:00+01:00', act: f => f.call('turnrow.alerts.update', {id: f.data.alerts[0].alert_id, patch: {max_all_in_per_ticket_cents: 6900}})},
  {name: 'alerts.delete replaces a later edit', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-10T09:00:00+01:00'); f.call('turnrow.alerts.update', {id: f.data.alerts[0].alert_id, patch: {max_all_in_per_ticket_cents: 6900}});},
    clock: '2026-12-09T09:00:00+01:00', act: f => f.call('turnrow.alerts.delete', {id: f.data.alerts[0].alert_id})},
  {name: 'sale.create replaces a later price edit of the listing', n: 1, base: f => listSeats9to10(f),
    later: f => {f.advance('2026-12-09T16:00:00+01:00'); f.call('turnrow.listings.update', {id: f.data.listings[0].listing_id, patch: {price_per_ticket_cents: 9700}});},
    clock: '2026-12-08T09:00:00+01:00', act: f => f.event(SALE)},
  {name: 'purchase.deliver replaces a later claim', n: 2, base: f => buyO2(f, {request_id: 'buy-base'}),
    later: f => {f.advance('2026-12-15T13:00:00+01:00'); f.call('turnrow.claims.file', {purchase_id: f.data.purchases[0].purchase_id, reason: 'not_delivered',
      preferred_remedy: 'refund', note: 'Later.'});}, clock: '2026-12-09T09:00:00+01:00', act: f => f.event(DELIVERY)},
  {name: 'claim.decision replaces a later withdrawal', n: 3, base: f => f.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'x'}),
    later: f => {f.advance('2026-12-03T16:00:00+01:00'); f.call('turnrow.claims.withdraw', {id: f.data.claims[0].claim_id});},
    clock: '2026-12-03T10:00:00+01:00', act: f => f.event(DECISION)},
  {name: 'show.change replaces a later listing for the show', n: 1, base: [], later: f => {f.advance('2026-12-11T09:00:00+01:00'); listSeats9to10(f, {expires_at: '2026-12-11T18:00:00+01:00'});},
    clock: '2026-12-07T12:20:00+01:00', act: f => f.event(POSTPONE)},
  {name: 'market.update replaces a later purchase from the repriced listing, and triggers an alert', n: 2, base: f => f.call('turnrow.alerts.create', ALERT70),
    later: f => {f.advance('2026-12-09T09:00:00+01:00'); f.call('turnrow.purchases.create', {listing_id: 'lst-bsc-k1', quantity: 2, max_total_cents: 16000});},
    clock: '2026-12-08T20:30:00+01:00', act: f => f.event({event_id: 'bsc-110a-cut', at: '2026-12-08T21:00:00+01:00', operation: 'market.update',
      payload: {changes: [{op: 'reprice', listing_id: 'lst-bsc-k1', price_per_ticket_cents: 5900}]}})},
  // A write on a show with seeded later changes replaces them, since their effects sit on the account's records.
  {name: 'listings.create on a show with a later seeded cancellation replaces the cancellation and its refund', n: 2,
    base: f => {buyO2(f, {request_id: 'buy-base'}); f.event(DELIVERY);},
    later: f => f.event({event_id: 'bsc-cancelled', at: '2026-12-11T18:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}}),
    clock: '2026-12-11T12:00:00+01:00', act: f => f.call('turnrow.listings.create', {ticket_ids: [f.data.wallet.find(k => k.seat_id === 'O-2-14').ticket_id],
      price_per_ticket_cents: 6000, split_rule: 'any', delivery_method: 'mobile_transfer'})},
  // A purchase or market.update changes the section that a later match_lowest sale was priced against.
  ...['purchase', 'market.update'].map(how => ({name: (how === 'purchase' ? 'purchases.create' : 'market.update') + ' replaces a later match_lowest sale priced against that section',
    n: 1, base: f => {
      f.event({event_id: 'hg-104m', at: '2026-12-07T12:25:00+01:00', operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-hg-pr13',
        listing: {show_id: SC, seller_label: 'Katrin B.', section_id: 'PR', row: '13', seat_ids: ['PR-13-13', 'PR-13-14'], price_per_ticket_cents: 9900,
          split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-07T12:25:00+01:00'}}]}});
      f.call('turnrow.listings.create', {ticket_ids: [F(9), F(10)], price_per_ticket_cents: 10200, pricing: 'match_lowest', floor_cents: 9650,
        split_rule: 'all_together', delivery_method: 'mobile_transfer'});},
    later: f => f.event(SALE), clock: '2026-12-08T09:00:00+01:00',
    act: how === 'purchase' ? f => f.call('turnrow.purchases.create', {listing_id: 'lst-hg-pr13', quantity: 2, max_total_cents: 30000})
      : f => f.event({event_id: 'hg-104m-up', at: '2026-12-08T09:00:00+01:00', operation: 'market.update', payload: {changes: [
        {op: 'reprice', listing_id: 'lst-hg-pr13', price_per_ticket_cents: 10000}]}})})),
];

test('Clock rule: a write leaves unrelated later records alone; they appear when the clock reaches them', () => {
  // A later listing and sale of the season pair on the Hertha show, and a Hänsel und Gretel write before them.
  const seed = generated(2, clock2(), f => {f.advance('2026-12-10T09:00:00+01:00');
    f.call('turnrow.listings.create', {ticket_ids: ['tk-bsc-25-10-5', 'tk-bsc-25-10-6'], price_per_ticket_cents: 4800, split_rule: 'all_together', delivery_method: 'instant',
      request_id: 'bsc-later-list'});
    f.event({event_id: 'bsc-214', at: '2026-12-10T12:00:00+01:00', operation: 'sale.create', payload: {sale_id: 'sale-bsc-214', quantity: 2,
      listing_ref: {seller_account_id: 'acct-ines', show_id: SJ}, buyer: {label: 'Rita G.', transfer_to: 'buyer3007@market.turnrow.example'}}});});
  const f = fixture({seed, virtual_now: clock2()});
  assert.deepEqual(f.call('turnrow.sales.list', {}).sales, []);
  listSeats9to10(f);
  assert.deepEqual([f.data.listings.length, f.data.sales.map(s => s.sale_id)], [2, ['sale-bsc-214']], 'The later Hertha listing and sale are kept');
  f.advance('2026-12-10T12:00:00+01:00');
  assert.deepEqual(f.call('turnrow.sales.list', {}).sales.map(s => [s.sale_id, s.status]), [['sale-bsc-214', 'delivered']]);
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
      f.advance('2026-12-31T12:00:00+01:00');
      return {before, out, after, end: readAll(f), data: f.data};
    };
    assert.deepEqual(run(A), run(B), k.name);
    covered.add(k.name.split(' ')[0]);
  }
  // Every write tool and every event is covered.
  const expected = [...tools.filter(t => !t.read_only).map(t => t.name.slice('turnrow.'.length)), 'sale.create', 'purchase.deliver', 'claim.decision', 'show.change', 'market.update'];
  assert.deepEqual([...covered].sort(), expected.sort());
});

test('Times follow Europe/Berlin: a write in summer is stamped +02:00, in winter +01:00', () => {
  const {stampOf} = require('../src/domain-utils.cjs');
  assert.equal(stampOf({time_zone: 'Europe/Berlin'}, '2026-07-01T08:00:00Z'), '2026-07-01T10:00:00+02:00');
  assert.equal(stampOf({time_zone: 'Europe/Berlin'}, '2026-12-07T11:20:00Z'), '2026-12-07T12:20:00+01:00');
  assert.match(tools.find(t => t.name === 'turnrow.account.get').description, /Europe\/Berlin.*\+01:00 in winter and \+02:00 in summer/);
});

// ===================================================================================================================
// The evaluation dataset (build 3)
// ===================================================================================================================
const fsx = require('node:fs'), pathx = require('node:path'), cryptox = require('node:crypto');
const {consistency, textOverlap} = require('./consistency.cjs');
const {realism, RULES, textStats, local, weekdayOf} = require('./realism.cjs');
const {sliceFrom} = require('../dev/slice-seed.cjs');
const EVAL = pathx.join(__dirname, '../data/evaluation');
const evalText = fsx.readFileSync(pathx.join(EVAL, 'seed.json'), 'utf8'), DATASET = JSON.parse(evalText);
const evalJson = file => JSON.parse(fsx.readFileSync(pathx.join(EVAL, file), 'utf8'));
const DATASET_CLOCK = evalJson('clock.json').initial_time;
const twoSeatsSeed = require('../fixtures/two-seats.json'), neverArrivedSeed = require('../fixtures/never-arrived.json');
const SMOKE = {market: [...twoSeatsSeed.market_listings, ...neverArrivedSeed.market_listings], wallet: sellPair.wallet, purchases: neverArrivedSeed.purchases,
  ledger: neverArrivedSeed.ledger, shows: sellPair.shows};
const onDataset = (virtual_now = DATASET_CLOCK) => fixture({seed: DATASET, virtual_now, logging: false});

test('Every section the package shows is on its venue\'s chart as transcribed label by label; the Olympiastadion plan has no Block 27', () => {
  const {CHART_LABELS} = require('../dev/real-sources.cjs');
  const real = require('../data/real/sections.json').sections;
  const labels = (venue, level) => {const text = CHART_LABELS[venue][level]; return text.includes('|') ? text.split(' | ') : text.split(' ');};
  // The transcription itself: the Olympiastadion's 19 lower-ring blocks (A to T without I) and 40 upper-ring blocks (1 to 41 without 27).
  assert.deepEqual(labels('venue-olympiastadion-berlin', 'Unterring'), 'ABCDEFGHJKLMNOPQRST'.split(''));
  assert.deepEqual(labels('venue-olympiastadion-berlin', 'Oberring'), Array.from({length: 41}, (_, i) => String(i + 1)).filter(b => b !== '27'));
  // data/real/sections.json holds exactly the chart's labels, each under its level.
  for (const [venue, levels] of Object.entries(CHART_LABELS)) {
    const block = !Object.values(levels).some(t => t.includes('|'));
    const shown = real[venue].map(x => x.level + ': ' + (block ? x.section_id : x.name)).sort();
    const chart = Object.keys(levels).flatMap(level => labels(venue, level).map(l => level + ': ' + l)).sort();
    assert.deepEqual(shown, chart, venue);
    if (block) for (const x of real[venue]) assert.equal(x.name, 'Block ' + x.section_id);
  }
  // Every section a seed, a fixture, the task data or the page's picture index names is one of them.
  const onChart = new Map(Object.entries(real).map(([venue, list]) => [venue, new Set(list.map(x => x.section_id))]));
  const seeds = {'data/evaluation/seed.json': require('../data/evaluation/seed.json'), 'fixtures/sell-pair.json': sellPair, 'fixtures/two-seats.json': twoSeats,
    'fixtures/never-arrived.json': require('../fixtures/never-arrived.json'), 'examples/task-data/seed.json': require('../examples/task-data/seed.json')};
  let named = 0;
  for (const [file, seed] of Object.entries(seeds)) {
    const venueOf = new Map(seed.shows.map(x => [x.show_id, x.venue_id]));
    const check = (venue, section, where) => {named++; assert.ok(onChart.get(venue)?.has(section), file + ': ' + where + ' names section ' + section + ', which is not on the chart of ' + venue);};
    for (const v of seed.venues) {
      for (const x of v.sections) {check(v.venue_id, x.section_id, 'a venue section'); assert.deepEqual(real[v.venue_id].find(y => y.section_id === x.section_id), x);}
      for (const r of v.rows) check(v.venue_id, r.section_id, 'a row');
    }
    for (const x of seed.shows) for (const f of x.face_values) check(x.venue_id, f.section_id, x.show_id + ' face values');
    for (const m of seed.market_listings) {check(venueOf.get(m.show_id), m.section_id, m.listing_id); for (const id of m.seat_ids) check(venueOf.get(m.show_id), id.split('-')[0], m.listing_id + ' seat');}
    for (const k of seed.wallet) check(venueOf.get(k.show_id), k.seat_id.split('-')[0], k.ticket_id);
    for (const a of seed.alerts) for (const id of a.section_ids ?? []) check(venueOf.get(a.show_id), id, a.alert_id);
  }
  const views = require('../gui/public/img/index.json').views;
  for (const key of Object.keys(views)) {
    const venue = [...onChart.keys()].find(v => key.startsWith(v + '-'));
    named++; assert.ok(venue && onChart.get(venue).has(key.slice(venue.length + 1)), 'gui/public/img/index.json view ' + key + ' is not on a chart');
  }
  assert.ok(named > 1000);
});

test('The evaluation dataset: real and synthetic sources, record counts, checksum, the 2 MiB line limit and the 1,950,000-byte seed limit', () => {
  const {compile} = require('./schema-validator.cjs'), datasetValid = compile(require('../schemas/dataset.schema.json'), pathx.resolve(__dirname, '../schemas'));
  const meta = evalJson('dataset.json'), real = require('../data/real/events.json');
  assert.ok(datasetValid(meta), 'dataset.json follows the dataset schema');
  // Every source is declared once with its licence; the collected ones name their terms or licence page and read date.
  assert.deepEqual(meta.sources.filter(s => s.kind === 'collected').map(s => s.source_id),
    ['dfl', 'openfootball', 'olympiastadion-berlin', 'waldbuehne-berlin', 'volksoper-wien', 'wikipedia-facts', 'wikidata', 'commons-charts', 'stubhub-user-agreement']);
  for (const s of meta.sources.filter(x => x.kind === 'collected')) {assert.ok(s.uri && s.license && s.collection.collected_at, s.source_id); assert.match(s.description, /read 2026-12-1\d|2026-12-14/, s.source_id);}
  // Each source read from the Wayback Machine names every capture the import read, with the time it was archived.
  const captures = require('../data/real/captures.json').captures;
  for (const id of ['olympiastadion-berlin', 'waldbuehne-berlin', 'volksoper-wien']) {
    const mine = captures.filter(c => c.source_id === id), method = meta.sources.find(s => s.source_id === id).collection.method;
    assert.ok(mine.length > 0 && mine.every(c => method.includes(c.url + ' (' + c.captured_at + ')')), id);
  }
  // Every event read from an archived page cites one of those captures.
  assert.ok(real.events.filter(e => /web\.archive\.org/.test(e.source_url)).every(e => captures.some(c => c.url === e.source_url)));
  assert.deepEqual(meta.sources.filter(s => s.kind === 'synthetic').map(s => s.source_id), ['authored', 'generated']);
  assert.equal(meta.sources.find(s => s.source_id === 'generated').generation.parameters.real_events, real.events.length);
  assert.match(meta.description, /^Evaluation dataset for Turnrow/);
  assert.equal(meta.expected_counts.records, plugin.records(DATASET).length);
  const out = meta.sources.find(s => s.source_id === 'generated').generation.parameters.outputs['seed.json'];
  assert.deepEqual(out, {bytes: Buffer.byteLength(evalText), sha256: cryptox.createHash('sha256').update(evalText).digest('hex')});
  // One env.load_seed request carries the whole seed: under runtime/core/mcp.cjs's 2 MiB line limit.
  assert.ok(Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: {data: DATASET}}})) < 2 * 1024 * 1024);
  // Every shipped seed, as the compact JSON a request carries, stays under 1,950,000 bytes (room for the request around it).
  for (const file of ['data/evaluation/seed.json', 'fixtures/sell-pair.json', 'fixtures/two-seats.json', 'fixtures/never-arrived.json', 'examples/task-data/seed.json']) {
    assert.ok(Buffer.byteLength(JSON.stringify(require('../' + file))) < 1950000, file);
  }
  // Every real event is a show, with its real title, venue and start; the market is in proportion; the account's records
  // keep the proposal's plan (30 sales, 24 of them home games she could not attend, 14 purchases, 2 claims, one late fee).
  assert.deepEqual(DATASET.shows.map(s => s.show_id).sort(), real.events.map(e => e.event_id).sort());
  assert.ok(DATASET.market_listings.length >= 150 && DATASET.market_listings.length <= 200, DATASET.market_listings.length + ' market listings');
  assert.deepEqual([DATASET.sales.length, DATASET.sales.filter(s => s.show_id.startsWith('show-hertha-')).length, DATASET.purchases.length, DATASET.claims.length],
    [30, 24, 14, 2]);
  assert.equal(DATASET.sales.filter(s => s.late_fee_cents > 0).length, 1);
  assert.equal(evalJson('binding.json').accounts[0].account_id, DATASET.account_id);
  assert.deepEqual(evalJson('policies.json'), require('../fixtures/policies.json'));
  // contribution/dataset.json (the package's smoke dataset) names the real sources too.
  assert.ok(require('../contribution/dataset.json').sources.some(s => s.source_id === 'volksoper-wien'));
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
  for (const seed of [sellPair, twoSeatsSeed, neverArrivedSeed]) assert.deepEqual(consistency(seed, {clock: '2026-12-03T09:00:00+01:00'}), []);
  const broken = structuredClone(DATASET);
  broken.purchases[0].listing_id = 'mkt-nowhere';
  broken.ledger.find(e => e.kind === 'charge' && e.purchase_id === broken.purchases[1].purchase_id).amount_cents += 100;
  const k = broken.wallet.find(x => x.voided_at === null && x.source === 'primary_import');
  Object.assign(k, {voided_at: '2025-05-01T10:00:00+02:00', void_reason: 'show_cancelled'});
  const paid = broken.sales.find(s => s.payout.paid_at); paid.payout.paid_at = '2026-01-02T10:00:00+01:00';
  // A ticket voided while a listing still up holds it, unsold.
  const up = broken.listings.find(l => l.status === 'active' && !broken.sales.some(x => x.listing_id === l.listing_id));
  Object.assign(broken.wallet.find(x => x.ticket_id === up.ticket_ids[0]), {voided_at: up.created_at, void_reason: 'refunded'});
  broken.notices.push({...broken.notices[0], notice_id: 'ntc-late', created_at: '2026-12-10T10:00:00+01:00'});
  broken.market_listings.find(m => m.listing_id === 'lst-bsc-o2').price_history[0].price_per_ticket_cents = 6300;
  broken.market_listings.push({listing_id: 'mkt-extra', show_id: SJ, seller_label: 'Ben K.', section_id: 'Q', row: '3', seat_ids: ['Q-3-1', 'Q-3-2'],
    split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-01T10:00:00+01:00', created_at: '2026-12-01T10:00:00+01:00', created_event_id: null,
    price_history: [{at: '2026-12-01T10:00:00+01:00', price_per_ticket_cents: 6000, event_id: null}], removed_at: null, removed_event_id: null});
  const problems = consistency(broken, {clock: DATASET_CLOCK, smoke: SMOKE}).join('\n');
  for (const re of [/names unknown market listing/, /is not charged once/, /void for a cancellation that did not happen/, /paid other than at pays_on/,
    /dated after the clock/, /lst-bsc-o2 is not in the dataset verbatim/, /Example 2 has 2 qualifying listings/, new RegExp('Listing ' + up.listing_id + ' holds void ticket .* while still up')]) assert.match(problems, re);
});

test('Realism: the dataset passes every rule, and each rule fires on a deliberately bad copy', t => {
  assert.deepEqual(realism(DATASET), []);
  // The smoke seeds pass too (the rules about spread need at least 20 records).
  for (const r of require('../fixtures/requests.json')) assert.deepEqual(realism(require('../fixtures/' + r.seed), {clock: r.virtual_now}), [], r.seed);
  const st = textStats(DATASET);
  t.diagnostic('free texts: ' + st.free_texts + '; most repeated sentence in ' + (st.top_sentences[0]?.records ?? 0) + ' (limit ' + st.sentence_limit + '); highest 5-gram Jaccard ' + st.max_jaccard);
  t.diagnostic('notice template sentences (Turnrow\'s own messages, reported): ' + st.notice_templates.slice(0, 3).map(x => x.notices + ' "' + x.sentence + '"').join('; '));
  const showOf = (s, id) => s.shows.find(x => x.show_id === id);
  const concert = s => s.shows.find(x => x.venue_id === 'venue-waldbuehne-berlin' && x.starts_at.startsWith('2025-08'));
  const generatedMarket = s => s.market_listings.filter(m => m.listing_id.startsWith('mkt-') && !/-t\d{2}$/.test(m.listing_id));
  const MUTATIONS = {
    'real shows': s => {concert(s).title = 'A Concert That Never Was';},
    'start times': s => {const c = concert(s); c.ends_at = new Date(Date.parse(c.starts_at) + 6 * 3600000).toISOString().replace('.000Z', 'Z');},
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
    'price drift': s => {const m = generatedMarket(s).find(x => x.price_history.length === 2); m.price_history.push({at: '2026-12-30T10:00:00+01:00', price_per_ticket_cents: Math.round(m.price_history[0].price_per_ticket_cents * 1.3), event_id: null});},
    'money': s => {s.sales[4].seller_fee_cents += 1;},
    'late and failed': s => {for (const x of s.sales.filter(y => y.delivered_at && y.delivery_method !== 'instant').slice(0, 3)) x.delivered_at = new Date(Date.parse(x.deliver_by) + 3600000).toISOString().replace('.000Z', 'Z');},
    'sentence repetition': s => {s.claims[1].note = s.claims[0].note;},
    'near duplicate texts': s => {s.claims[1].decision_note = s.claims[0].decision_note + ' Thank you for your patience.';},
    'text and its date': s => {
      // A weekday that is neither the show's nor the claim's own.
      const c = s.claims[0], p = s.purchases.find(x => x.purchase_id === c.purchase_id), show = s.shows.find(x => x.show_id === p.show_id);
      const taken = [show.starts_at, c.filed_at, c.decided_at].filter(Boolean).map(t => weekdayOf(local(t).date));
      c.note += ' The show is on ' + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].find(w => !taken.includes(w)) + '.';
    },
    'buyer labels': s => {s.sales[1].buyer.transfer_to = s.sales[0].buyer.transfer_to;},
    'imports': s => {const k = s.wallet.find(x => x.source === 'primary_import'); k.imported_at = showOf(s, k.show_id).ends_at;},
    'brand and leftover names': s => {s.wallet[0].issuer_label = 'StubHub resale';},
    'seller names': s => {generatedMarket(s)[0].seller_label = 'Fan #1000';},
    'second variety': s => {for (const m of generatedMarket(s)) {m.created_at = m.created_at.slice(0, 17) + '00' + m.created_at.slice(19); m.price_history[0].at = m.created_at;}},
    'day batches': s => {const list = generatedMarket(s).slice(0, 60), day = list[0].created_at.slice(0, 11); for (const m of list) {m.created_at = day + m.created_at.slice(11); m.price_history[0].at = m.created_at;}},
    'people pool': s => {for (const m of generatedMarket(s)) m.seller_label = 'Anna L.';},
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

test('shows.search pages through every dataset show: offset and limit give each show once, in start order, and next_offset ends at null', () => {
  const f = onDataset(), all = f.call('turnrow.shows.search', {limit: 100}), seen = [];
  assert.equal(all.total, DATASET.shows.filter(s => Date.parse(s.announced_at) <= Date.parse(DATASET_CLOCK)).length);
  assert.ok(all.total > 600);
  for (let offset = 0, pages = 0; offset !== null; pages++) {
    assert.ok(pages < 20);
    const page = f.call('turnrow.shows.search', {limit: 100, offset});
    assert.equal(page.total, all.total);
    seen.push(...page.shows.map(s => s.show_id));
    offset = page.next_offset;
  }
  assert.equal(seen.length, all.total);
  assert.equal(new Set(seen).size, all.total);
  const starts = seen.map(id => Date.parse(DATASET.shows.find(s => s.show_id === id).starts_at));
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
  // Filters page the same way; an offset past the end is an empty last page; a negative offset is refused by the schema.
  const games = f.call('turnrow.shows.search', {query: 'hertha', limit: 10, offset: 10});
  assert.deepEqual(ids(games.shows, 'show_id'), ids(f.call('turnrow.shows.search', {query: 'hertha', limit: 100}).shows.slice(10, 20), 'show_id'));
  assert.deepEqual(f.call('turnrow.shows.search', {offset: 5000}), {total: all.total, shows: [], next_offset: null});
  assert.throws(() => f.call('turnrow.shows.search', {offset: -1}), /Input schema/);
});

test('Early clocks: the dataset at three clocks shows nothing dated later, and advancing the clock changes no record', () => {
  const f = onDataset('2025-06-15T12:00:00+02:00'), stored = f.data, upTo = at => iso => Date.parse(iso) <= Date.parse(at);
  const counts = () => [f.call('turnrow.shows.search', {limit: 100}).total, f.call('turnrow.wallet.list', {}).tickets.length, f.call('turnrow.my_listings.list', {}).listings.length,
    f.call('turnrow.sales.list', {}).sales.length, f.call('turnrow.purchases.list', {}).purchases.length, f.call('turnrow.alerts.list', {}).alerts.length,
    f.call('turnrow.notices.list', {limit: 500}).notices.length];
  const expected = at => [DATASET.shows.filter(s => upTo(at)(s.announced_at)).length, DATASET.wallet.filter(k => upTo(at)(k.imported_at)).length,
    DATASET.listings.filter(l => upTo(at)(l.created_at)).length, DATASET.sales.filter(s => upTo(at)(s.sold_at)).length,
    DATASET.purchases.filter(p => upTo(at)(p.purchased_at)).length, DATASET.alerts.filter(a => upTo(at)(a.created_at)).length,
    Math.min(500, DATASET.notices.filter(n => upTo(at)(n.created_at)).length)];
  for (const at of ['2025-06-15T12:00:00+02:00', DATASET_CLOCK, '2026-12-31T12:00:00+01:00']) {
    f.advance(at);
    assert.deepEqual(counts(), expected(at), at);
  }
  assert.deepEqual(f.data, stored);
  // Later market listings do not exist before their time.
  const early = onDataset('2026-12-03T09:00:00+01:00');
  unchanged(early, () => early.call('turnrow.listings.get', {listing_id: 'lst-bsc-o2'}), {code: 'not_found'});
});

test('The example requests run on the dataset at their own clocks, with their example events', () => {
  // Example 3 at the dataset clock.
  const three = onDataset();
  three.call('turnrow.claims.file', {purchase_id: PUR_GO, reason: 'not_delivered', preferred_remedy: 'replacement', note: 'Theo\'s birthday is tomorrow.'});
  three.event(DECISION);
  assert.deepEqual(three.call('turnrow.wallet.list', {show_id: GO}).tickets.filter(t => t.claim_id).map(t => t.seat_id), ['PL-3-11', 'PL-3-12']);
  // Example 2 on Tuesday 8 December.
  const two = onDataset('2026-12-08T20:10:00+01:00');
  assert.equal(buyO2(two, {max_total_cents: 14836}).purchase.total_cents, 14836);
  two.event(DELIVERY);
  assert.equal(two.call('turnrow.purchases.list', {show_id: SJ}).purchases[0].status, 'delivered');
  // Example 1 on Monday 7 December, and the package scenario.
  const one = onDataset('2026-12-07T12:20:00+01:00');
  listSeats9to10(one);
  one.event(scenario);
  one.event(SALE);
  one.advance('2026-12-09T19:05:00+01:00');
  assert.equal(one.call('turnrow.sales.deliver', {id: 'sale-hg-7710', transfer_to: BUYER}).sale.payout.net_cents, 18360);
});

test('Claims and refunds on a seat of a sale the show\'s cancellation cancelled are refused: a bought seat\'s purchase is refunded and its ticket void; a seat that reads sale_cancelled is refused too', () => {
  const f = request(2), bought = buyO2(f).purchase;
  f.event(DELIVERY);
  const wallet = () => f.call('turnrow.wallet.list', {show_id: SJ}).tickets, own = wallet().find(k => k.purchase_id === null);
  // The bought O-2-15 and a seat of the person's own are each sold on and transferred; then the show is cancelled.
  for (const [n, k] of [wallet().find(x => x.purchase_id === bought.purchase_id && x.seat_id === 'O-2-15'), own].entries()) {
    const to = 'buyer-sjc' + n + '@market.turnrow.example';
    f.call('turnrow.listings.create', {ticket_ids: [k.ticket_id], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer'});
    f.event({event_id: 'sj-sale-c' + n, at: '2026-12-10T11:00:00+01:00', operation: 'sale.create',
      payload: {sale_id: 'sale-sj-c' + n, listing_ref: {seller_account_id: 'acct-ines', show_id: SJ, seats: [k.seat_id]}, quantity: 1, buyer: {label: 'Jonas P.', transfer_to: to}}});
    f.call('turnrow.sales.deliver', {id: 'sale-sj-c' + n, transfer_to: to});
  }
  f.event({event_id: 'sj-cancelled', at: '2026-12-11T09:00:00+01:00', operation: 'show.change', payload: {show_id: SJ, change: 'cancelled'}});
  const status = seat => wallet().find(k => k.seat_id === seat).status;
  assert.deepEqual([status('O-2-15'), status(own.seat_id), f.call('turnrow.purchases.list', {}).purchases.find(p => p.purchase_id === bought.purchase_id).status], ['void', 'sale_cancelled', 'refunded']);
  const claim = {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: ['O-2-15'], preferred_remedy: 'refund', note: 'It does not scan.'};
  unchanged(f, () => f.call('turnrow.claims.file', claim), {code: 'invalid_state', message: /is already refunded\.$/});
  unchanged(f, () => f.call('turnrow.claims.file', {...claim, seat_ids: [own.seat_id]}), {code: 'invalid_state', message: /is already refunded\.$/});
  unchanged(f, () => f.call('turnrow.purchases.refund', {id: bought.purchase_id}), {code: 'invalid_state', message: /is already refunded\.$/});
  // No event or write leaves a bought seat sale_cancelled, since the cancellation refunds its purchase; the writes refuse
  // it anyway (the cancellation's refund taken out of the data by hand, which the seed validation would refuse).
  const data = f.data, p = data.purchases.find(x => x.purchase_id === bought.purchase_id);
  p.refunds = [];
  for (const k of data.wallet) if (k.purchase_id === p.purchase_id) Object.assign(k, {voided_at: null, void_reason: null});
  const run = (name, args = {}) => plugin.handleTool({app_id: 'turnrow', role: 'agent', virtual_now: f.ctx.virtual_now, binding: f.ctx.binding}, structuredClone(data), name, args);
  assert.equal(run('turnrow.wallet.list', {show_id: SJ}).result.tickets.find(k => k.seat_id === 'O-2-15').status, 'sale_cancelled');
  const extra = {expected_version: f.version, request_id: 'by-hand'};
  assert.throws(() => run('turnrow.claims.file', {...claim, ...extra}), {code: 'not_eligible', message: /Seat O-2-15 was sold to another fan in sale sale-sj-c0, so a claim cannot name it/});
  assert.throws(() => run('turnrow.purchases.refund', {id: p.purchase_id, ...extra}), {code: 'not_eligible', message: /has no open reschedule refund window\.$/});
});

test('On the dataset: seats 7 and 8 listed at €90.00 to match the lowest with a €30.00 floor sell at €90.00 and keep that price after a €50.00 listing in the section; the failed sale of Block 25 Row 10 seats 5 and 6 reads failed on its tickets too', () => {
  for (const late of [false, true]) {
    const f = onDataset(), T = f.ctx.virtual_now;
    const listed = f.call('turnrow.listings.create', {ticket_ids: [F(7), F(8)], price_per_ticket_cents: 9000, pricing: 'match_lowest', floor_cents: 3000, split_rule: 'any',
      delivery_method: 'mobile_transfer'}).listing;
    f.event({event_id: 'sale-78', at: T, operation: 'sale.create', payload: {sale_id: 'sale-78', quantity: 2, listing_ref: {seller_account_id: 'acct-ines', show_id: SC},
      buyer: {label: 'Paul W.', transfer_to: 'p@market.turnrow.example'}}});
    f.event({event_id: 'pr-50', at: late ? minuteAfter(T) : T, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-hg-pr13-50', listing: {show_id: SC,
      seller_label: 'Jonas K.', section_id: 'PR', row: '13', seat_ids: ['PR-13-11', 'PR-13-12'], price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: T}}]}});
    const l = downOf(f, listed.listing_id), s = f.call('turnrow.sales.list', {}).sales.find(x => x.sale_id === 'sale-78');
    assert.deepEqual([l.status, l.price_in_effect_cents, l.payout_per_ticket_cents, f.call('turnrow.listings.get', {listing_id: listed.listing_id}).listing.price_in_effect_cents,
      s.quantity, s.price_per_ticket_cents], ['sold', 9000, 8100, 9000, 2, 9000], late ? 'a minute later' : 'at the sale\'s instant');
  }
  // Hertha BSC v Karlsruher SC, 29 March 2025: not delivered by the start, so the sale failed with its €23.20 penalty.
  const f = onDataset(), KSC = 'show-hertha-karlsruhe-250329';
  const sale = f.call('turnrow.sales.list', {}).sales.find(x => x.show_id === KSC);
  assert.deepEqual([sale.status, sale.penalty_cents], ['failed', 2320]);
  assert.deepEqual(f.call('turnrow.wallet.list', {show_id: KSC}).tickets.map(k => [k.seat_id, k.status, k.sale_id]),
    [['25-10-5', 'sale_failed', sale.sale_id], ['25-10-6', 'sale_failed', sale.sale_id]]);
  // Before the start the same tickets read sold, and the sale awaits delivery.
  const early = onDataset('2025-03-26T09:00:00+01:00');
  assert.deepEqual(early.call('turnrow.wallet.list', {show_id: KSC}).tickets.map(k => k.status), ['sold', 'sold']);
  assert.equal(early.call('turnrow.sales.list', {}).sales.find(x => x.show_id === KSC).status, 'awaiting_delivery');
});

test('A task can load a smaller seed for its own dates: the 2026-01-01 slice is valid, keeps every reference and holds no earlier show', () => {
  const sliced = sliceFrom(DATASET, '2026-01-01');
  assert.ok(seedValid(sliced));
  // It carries its own dataset record, so Core accepts its record count when it is loaded with a bundle.
  const {compile} = require('./schema-validator.cjs'), record = require('../dev/slice-seed.cjs').datasetFor(evalJson('dataset.json'), sliced, '2026-01-01');
  assert.ok(compile(require('../schemas/dataset.schema.json'), pathx.resolve(__dirname, '../schemas'))(record));
  assert.deepEqual([record.dataset_id, record.expected_counts.records], ['turnrow-evaluation-2025-2026-from-2026-01-01', plugin.records(sliced).length]);
  plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: '2026-01-15T10:00:00+01:00', binding}, sliced);
  assert.deepEqual(consistency(sliced, {clock: DATASET_CLOCK}), []);
  assert.ok(sliced.shows.every(s => s.starts_at >= '2026-01-01'));
  assert.ok(sliced.shows.length < DATASET.shows.length && sliced.market_listings.length < DATASET.market_listings.length);
  assert.ok(Buffer.byteLength(JSON.stringify(sliced)) < Buffer.byteLength(JSON.stringify(DATASET)));
  // At the same clock, the slice answers like the full dataset for its shows.
  const a = fixture({seed: sliced, virtual_now: '2026-05-10T12:00:00+02:00', logging: false}), b = onDataset('2026-05-10T12:00:00+02:00');
  assert.deepEqual(a.call('turnrow.sales.list', {}), b.call('turnrow.sales.list', {from: '2026-01-01'}));
  assert.deepEqual(a.call('turnrow.listings.search', {show_id: 'show-hertha-fuerth-260510'}), b.call('turnrow.listings.search', {show_id: 'show-hertha-fuerth-260510'}));
});

test('The import scripts send the contact URL only to the Wikimedia sources; every other host they read gets a generic User-Agent', () => {
  const {userAgent} = require('../dev/user-agent.cjs');
  const contact = 'https://example.org/contact';
  for (const host of ['commons.wikimedia.org', 'upload.wikimedia.org', 'www.wikidata.org', 'de.wikipedia.org'])
    assert.equal(userAgent(host, contact), 'Turnrow-import/1.0 (+' + contact + ')', host);
  for (const host of ['web.archive.org', 'raw.githubusercontent.com', 'www.bundesliga.com', 'olympiastadion.berlin', 'www.waldbuehne-berlin.de', 'www.volksoper.at', 'notwikimedia.org', 'wikimedia.org.example.com']) {
    assert.equal(userAgent(host, contact), 'Turnrow-import/1.0', host);
    assert.ok(!/github|https?:|@/.test(userAgent(host)), host);
  }
  // Both scripts take their User-Agent from this rule, and neither builds another one.
  for (const file of ['dev/import-real-events.cjs', 'dev/collect-pictures.cjs']) {
    const src = fsx.readFileSync(pathx.join(__dirname, '..', file), 'utf8');
    assert.ok(src.includes("require('./user-agent.cjs')") && !/Turnrow-import\/1\.0 \(\+'/.test(src) && !/'User-Agent': UA/.test(src), file);
  }
});

test('Extreme values: every date, time, number and offset input answers 0001-01-01, 9999-12-31, date-times at either end, 0, negatives and 2^53 with invalid_arguments, one of Turnrow\'s own refusals (invalid_deadline for a time outside 2025-01-01 to 9999-12-31 in the account\'s zone) or a valid (possibly empty) result, never an internal error', () => {
  const {input} = require('./harness.cjs');
  const f = onDataset(), BIG = 2 ** 53, outcomes = {};
  // Every Turnrow error carries a code from this list; anything else (a RangeError, an output that breaks its schema)
  // would reach Core as internal_error, and fails this test.
  const KNOWN = new Set(['not_found', 'invalid_arguments', 'ticket_unavailable', 'listing_closed', 'above_price_cap', 'delivery_method_not_allowed', 'invalid_split', 'invalid_floor',
    'invalid_deadline', 'no_payout_method', 'invalid_state', 'recipient_mismatch', 'price_above_max', 'split_not_allowed', 'insufficient_quantity', 'own_listing', 'not_eligible',
    'too_early', 'claim_exists', 'claim_window_closed', 'already_true', 'duplicate_alert', 'stale_version', 'permission_denied', 'idempotency_conflict']);
  let n = 0;
  // Which inputs were probed: tool name and field (patch fields as patch.<field>), checked at the end against tools.json.
  const probed = new Set();
  const probe = (name, args, fx = f) => {
    for (const [k, v] of Object.entries(args)) if (k === 'patch') for (const p of Object.keys(v)) probed.add(name + ' patch.' + p); else probed.add(name + ' ' + k);
    const tool = tools.find(t => t.name === name), full = tool.read_only ? args : {expected_version: fx.version, request_id: 'extreme-' + (++n), ...args};
    let outcome;
    if (!input.get(name)(full)) outcome = 'invalid_arguments';
    else try {fx.call(name, args); outcome = 'ok';} catch (error) {
      assert.ok(error.code && KNOWN.has(error.code), name + ' ' + JSON.stringify(args) + ' threw ' + (error.code || error.name) + ': ' + error.message);
      outcome = error.code;
    }
    (outcomes[name] ||= new Set()).add(outcome);
    return outcome;
  };
  const DAYS = ['0000-01-01', '0001-01-01', '9999-12-31'], LAST = '9999-12-31T23:59:59+01:00', TIMES = ['0001-01-01T00:00:00Z', '0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59Z', '9999-12-31T23:59:59-12:00', LAST], NUMS = [0, -1, -BIG, BIG, BIG + 2];
  // A show with listings open where the account holds at least two tickets, and a market listing of another fan.
  const open = new Map();
  for (let offset = 0; offset !== null && offset !== undefined;) {const page = f.call('turnrow.shows.search', {limit: 100, offset}); for (const s of page.shows) if (s.listing_open) open.set(s.show_id, s); offset = page.next_offset;}
  const byShow = new Map();
  for (const k of f.call('turnrow.wallet.list', {status: ['held']}).tickets) if (open.has(k.show_id)) byShow.set(k.show_id, [...(byShow.get(k.show_id) || []), k.ticket_id]);
  const [showId, held] = [...byShow].find(([, list]) => list.length >= 2), show = open.get(showId);
  const market = [...open.keys()].map(id => f.call('turnrow.listings.search', {show_id: id, quantity: 1, limit: 1}).listings.find(l => !l.own)).find(Boolean);
  assert.ok(show && held.length >= 2 && market, 'a show with held tickets and a market listing');
  // A listing and an alert of the account's own, for the updates below (the first held ticket).
  const listing = f.call('turnrow.listings.create', {ticket_ids: held.slice(0, 1), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer'}).listing;
  const alert = f.call('turnrow.alerts.create', {show_id: show.show_id, quantity: 5, max_all_in_per_ticket_cents: 100, adjacent_only: false}).alert;
  // Reads with a day range, a limit or an offset.
  for (const name of ['turnrow.shows.search', 'turnrow.my_listings.list', 'turnrow.sales.list', 'turnrow.purchases.list', 'turnrow.ledger.list', 'turnrow.claims.list', 'turnrow.alerts.list', 'turnrow.notices.list'])
    for (const a of DAYS) for (const b of DAYS) assert.ok(['ok', 'invalid_arguments'].includes(probe(name, {from: a, to: b})), name);
  for (const x of NUMS) {probe('turnrow.shows.search', {offset: x}); probe('turnrow.shows.search', {limit: x}); probe('turnrow.notices.list', {limit: x}); probe('turnrow.notices.list', {offset: x});}
  assert.ok(f.call('turnrow.shows.search', {offset: 100000}).shows.length === 0, 'an offset past the end is an empty page');
  assert.ok(f.call('turnrow.notices.list', {offset: 20000}).notices.length === 0 && f.call('turnrow.notices.list', {offset: 20000}).next_offset === null, 'a notices offset past the end is an empty last page');
  assert.ok(f.call('turnrow.shows.search', {from: '9999-12-31'}).shows.length === 0 && f.call('turnrow.shows.search', {to: '0001-01-01'}).shows.length === 0, 'days at either end are empty results');
  // Quantities, prices and limits.
  for (const x of [...NUMS, 100, 10000000]) {
    probe('turnrow.listings.search', {show_id: show.show_id, quantity: x}); probe('turnrow.listings.search', {show_id: show.show_id, max_all_in_per_ticket_cents: x}); probe('turnrow.listings.search', {show_id: show.show_id, limit: x});
    probe('turnrow.listings.search', {show_id: show.show_id, offset: x});
    probe('turnrow.listings.get', {listing_id: market.listing_id, quantity: x});
    probe('turnrow.fees.preview', {side: 'sell', ticket_ids: held.slice(1, 2), price_per_ticket_cents: x});
    probe('turnrow.fees.preview', {side: 'buy', listing_id: market.listing_id, quantity: x});
    probe('turnrow.purchases.create', {listing_id: market.listing_id, quantity: x, max_total_cents: 100});
    probe('turnrow.purchases.create', {listing_id: market.listing_id, quantity: 1, max_total_cents: x});
    probe('turnrow.alerts.create', {show_id: show.show_id, quantity: x, max_all_in_per_ticket_cents: 100, adjacent_only: false});
    probe('turnrow.alerts.create', {show_id: show.show_id, quantity: 6, max_all_in_per_ticket_cents: x, adjacent_only: false});
    probe('turnrow.listings.create', {ticket_ids: held.slice(1, 2), price_per_ticket_cents: x, split_rule: 'any', delivery_method: 'mobile_transfer'});
    probe('turnrow.listings.create', {ticket_ids: held.slice(1, 2), price_per_ticket_cents: 5000, pricing: 'match_lowest', floor_cents: x, split_rule: 'any', delivery_method: 'mobile_transfer'});
  }
  // Date-times at either end of the calendar, on every write that takes one.
  // Each create starts from the dataset again, so the ticket is still held and the time itself is judged. A time outside
  // Turnrow's calendar (before 2025-01-01, or after 9999-12-31 23:59:59 in Berlin: the last two 9999 times are already in
  // the year 10000 there), or an in-hand time after the show, is invalid_deadline; the last second of 9999 in Berlin is a
  // valid expiry for an alert, kept as given, and for a listing it is after the show's listing cutoff, so it is
  // invalid_deadline too (a listing ends at the cutoff at the latest).
  const want = {};
  for (const at of TIMES) {
    want[at] = [probe('turnrow.listings.create', {ticket_ids: held.slice(1, 2), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: at}, onDataset()),
      probe('turnrow.listings.create', {ticket_ids: held.slice(1, 2), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer', expires_at: at}, onDataset()),
      probe('turnrow.listings.update', {id: listing.listing_id, patch: {in_hand_at: at}}),
      probe('turnrow.listings.update', {id: listing.listing_id, patch: {expires_at: at}}),
      probe('turnrow.alerts.create', {show_id: show.show_id, quantity: 4, max_all_in_per_ticket_cents: 100, adjacent_only: false, expires_at: at}, onDataset()),
      probe('turnrow.alerts.update', {id: alert.alert_id, patch: {expires_at: at}})];
    const D = 'invalid_deadline';
    assert.deepEqual(want[at], at === LAST ? [D, D, D, D, 'ok', 'ok'] : [D, D, D, D, D, D], at + ': ' + want[at]);
  }
  assert.equal(f.call('turnrow.my_listings.list', {}).listings.find(l => l.listing_id === listing.listing_id).expires_at, null);
  assert.equal(f.call('turnrow.alerts.list', {}).alerts.find(a => a.alert_id === alert.alert_id).expires_at, LAST);
  for (const x of NUMS) {
    probe('turnrow.listings.update', {id: listing.listing_id, patch: {price_per_ticket_cents: x}}); probe('turnrow.listings.update', {id: listing.listing_id, patch: {pricing: 'match_lowest', floor_cents: x}});
    probe('turnrow.alerts.update', {id: alert.alert_id, patch: {quantity: x}}); probe('turnrow.alerts.update', {id: alert.alert_id, patch: {max_all_in_per_ticket_cents: x}});
  }
  // Every input of every tool whose schema takes a number, a date-time or a calendar day was probed.
  const DAY = /\\d\{4\}/, numeric = s => !!s && ([].concat(s.type || []).some(t => t === 'integer' || t === 'number') || s.format === 'date-time' || DAY.test(s.pattern || '') || (s.anyOf || []).some(numeric));
  const wanted = tools.flatMap(t => Object.entries(t.inputSchema.properties).flatMap(([k, s]) => k === 'expected_version' ? []
    : k === 'patch' ? Object.entries(s.properties).filter(([, p]) => numeric(p)).map(([p]) => t.name + ' patch.' + p) : numeric(s) ? [t.name + ' ' + k] : []));
  const missed = wanted.filter(w => !probed.has(w));
  assert.ok(wanted.length >= 30 && missed.length === 0, 'not probed: ' + missed.join(', ') + ' (' + wanted.length + ' inputs)');
  // 0, negatives and 2^53 outside a schema's range are invalid_arguments; nothing was an internal error.
  for (const x of [-1, -BIG, BIG, BIG + 2]) assert.equal(probe('turnrow.shows.search', {offset: x}), 'invalid_arguments');
  for (const x of [-1, 20001, -BIG, BIG, BIG + 2]) assert.equal(probe('turnrow.notices.list', {offset: x}), 'invalid_arguments');
  for (const x of [-1, 20001, -BIG, BIG, BIG + 2]) assert.equal(probe('turnrow.listings.search', {show_id: show.show_id, offset: x}), 'invalid_arguments');
  assert.equal(Object.keys(outcomes).length, 16, Object.keys(outcomes).join(', '));
});

test('The coverage report reads the delivered seed, matches its checksum and gives the real share by record kind and by month', () => {
  const {spawnSync} = require('node:child_process');
  const run = spawnSync(process.execPath, [pathx.join(__dirname, '../dev/coverage-report.cjs'), '--json'], {encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.seed.matches_dataset_json, true);
  // The counts are those of evidence/data/labels.json, and real or mixed records are the main body: of all records, and of the dated ones.
  const labels = Object.values(require('../evidence/data/labels.json')), count = label => labels.filter(x => x.label === label).length;
  for (const label of ['real', 'mixed', 'synthetic']) assert.equal(report.all_records[label], count(label), label);
  assert.equal(report.all_records.records, labels.length);
  assert.ok(report.all_records.share > 50, 'all records ' + report.all_records.share + '%');
  assert.ok(report.dated.share > 50, 'dated records ' + report.dated.share + '%');
  assert.equal(report.dated.by_month.length, 24);
  assert.equal(report.totals.months_with_records, 24);
  // Every synthetic kind names its reason; every month that stays mostly synthetic says why.
  for (const k of report.all_records.kinds.filter(x => x.synthetic)) assert.ok(k.source.length > 20, k.kind);
  for (const m of report.dated.months_with_more_synthetic) assert.ok(m.reason.length > 10, m.month);
  assert.deepEqual(report.shows_by_source.missing, undefined);
});


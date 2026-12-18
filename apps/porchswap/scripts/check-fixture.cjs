#!/usr/bin/env node
'use strict';
// Checks fixtures/minimal.json against what the approved plan says it holds.
//   node scripts/check-fixture.cjs              the counts
//   node scripts/check-fixture.cjs --coverage   also where the dated records fall, by source and by month
const assert = require('node:assert/strict');
const data = require('../fixtures/minimal.json');
const clock = require('../fixtures/clock.json').initial_time;
const RULES = require('../src/rules.cjs');
const { balanceOf } = require('../src/state.cjs');

const owner = data.account.member_id;
const mine = data.listings.filter(l => l.seller_id === owner);
const messages = data.threads.flatMap(t => t.messages);
const count = {
  listings: data.listings.length,
  categories: new Set(data.listings.map(l => l.category).filter(Boolean)).size,
  ticket_listings: data.listings.filter(l => l.category === 'event_tickets').length,
  owner_listings: mine.length,
  members: data.members.length,
  unrated_members: data.members.filter(m => m.rating === null).length,
  offers: data.offers.length,
  threads: data.threads.length,
  messages: messages.length,
  orders: data.orders.length,
  order_ledger_rows: data.ledger.filter(r => r.order_id !== null).length,
  payouts: data.payouts.length,
  meetup_spots: data.platform.spots.length
};
assert.deepEqual(count, {
  listings: 40, categories: 13, ticket_listings: 4, owner_listings: 6, members: 15, unrated_members: 2, offers: 12,
  threads: 10, messages: 60, orders: 5, order_ledger_rows: 10, payouts: 2, meetup_spots: 4
});
assert.deepEqual([...new Set(data.listings.map(l => l.category).filter(Boolean))].sort(), [...RULES.CATEGORIES].sort(), 'every category is used');

// Every past order has ended, and the balance is what the ledger adds up to.
assert.ok(data.orders.every(o => o.status !== 'held'));
assert.equal(balanceOf(data), 36000);

// The owner's history starts on or after 1 January 2026 and ends before the fixture clock.
const dated = [data.account.joined_at, ...data.listings.flatMap(l => [l.created_at, ...l.history.map(h => h.at)]), ...data.offers.map(o => o.created_at),
  ...data.threads.map(t => t.created_at), ...messages.map(m => m.at), ...data.orders.map(o => o.paid_at), ...data.pickups.map(p => p.created_at),
  ...data.ledger.map(r => r.at), ...data.payouts.map(p => p.requested_at), ...data.notifications.map(n => n.at), ...data.platform.notices.map(n => n.at),
  ...data.account.login_codes.map(c => c.issued_at), ...data.account.blocked.map(b => b.at)];
for (const at of dated) assert.ok(Date.parse(at) >= Date.parse('2026-01-01T00:00:00-08:00') && Date.parse(at) <= Date.parse(clock), at);
// Other members joined Porchswap earlier; none before 2025.
for (const m of data.members) assert.ok(Date.parse(m.joined_at) >= Date.parse('2025-01-01T00:00:00-08:00'), m.member_id);
// The packaged history has nothing waiting to be emailed and no remembered listing_match.
assert.deepEqual([data.outbox, data.listing_matches], [[], []]);

// Synthetic identifiers only.
assert.match(data.account.email, /\.example$/);
assert.match(data.account.phone, /^\d{3}-555-01\d{2}$/);
const text = JSON.stringify(data);
assert.ok(!/https?:\/\//.test(text), 'no links in the fixture');
for (const address of text.match(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []) assert.match(address, /\.example$/, address);

// IDs are unique across each list, and a member's listing always carries the owner's code.
for (const [list, key] of [['listings', 'listing_id'], ['offers', 'offer_id'], ['orders', 'order_id'], ['members', 'member_id']]) {
  assert.equal(new Set(data[list].map(r => r[key])).size, data[list].length, list);
}
assert.equal(new Set(messages.map(m => m.message_id)).size, 60);
assert.ok(data.listings.every(l => (l.seller_id === owner) === (l.owner_pickup_code === null)));
// No two listings share a title and seller, and no two messages repeat word for word.
assert.equal(new Set(data.listings.map(l => l.seller_id + '|' + l.title)).size, 40);
assert.equal(new Set(messages.map(m => m.text)).size, 60);

// Where the history falls in time: every dated record by source and by month, on the date as it is written (Harbor Ridge's own).
// The window is the one docs/submission-evidence.md names, 2025-01 to 2026-12. All of it is written by hand in
// scripts/fixture-source.cjs and replayed through the App: none of it is collected from a real site.
const sources = {
  members_joined: [data.account.joined_at, ...data.members.map(m => m.joined_at)],
  listings: data.listings.map(l => l.created_at),
  listing_changes: data.listings.flatMap(l => l.history.map(h => h.at)),
  offers: data.offers.map(o => o.created_at),
  messages: messages.map(m => m.at),
  pickups: data.pickups.map(p => p.created_at),
  orders: data.orders.map(o => o.paid_at),
  ledger: data.ledger.map(r => r.at),
  payouts: data.payouts.map(p => p.requested_at),
  notifications: data.notifications.map(n => n.at),
  notices: data.platform.notices.map(n => n.at),
  login_codes: data.account.login_codes.map(c => c.issued_at)
};
const day = at => at.slice(0, 10), every = Object.values(sources).flat();
const months = {};
for (let m = 0; m < 24; m++) months[(2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0')] = 0;
for (const at of every) { assert.ok(at.slice(0, 7) in months, 'outside 2025-2026: ' + at); months[at.slice(0, 7)]++; }
const coverage = {
  records: every.length,
  distinct_dates: new Set(every.map(day)).size,
  distinct_dates_by_source: Object.fromEntries(Object.entries(sources).map(([name, list]) => [name, new Set(list.map(day)).size])),
  earliest: every.map(day).sort()[0], latest: every.map(day).sort().pop(),
  by_month: months,
  months_without_records: Object.keys(months).filter(m => !months[m]),
  provenance: 'synthetic'
};
// Nothing is dated after the fixture clock, and 2025 holds only the days other members joined.
assert.ok(every.every(at => Date.parse(at) <= Date.parse(clock)));
assert.equal(every.filter(at => at < '2026').length, data.members.filter(m => m.joined_at < '2026').length);

console.log(JSON.stringify({ ...count, balance_cents: balanceOf(data), first: dated.sort()[0], clock }));
if (process.argv.includes('--coverage')) console.log(JSON.stringify(coverage, null, 1));

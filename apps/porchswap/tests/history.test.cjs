'use strict';
// Checks on the delivered history, fixtures/history.json. They are kept apart
// from tests/business.test.cjs, which the public verifier runs under a time
// limit: replaying two years at every monthly cut does not belong in there.
// From apps/porchswap:  npm run test:history
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const fixture = require('../scripts/build-fixture.cjs');
const history = require('../scripts/build-history.cjs');
const coverage = require('../scripts/coverage.cjs');

const binding = require('../fixtures/binding.json');
const clock = require('../fixtures/clock.json').initial_time;
const small = require('../fixtures/minimal.json');
const data = require('../fixtures/history.json');
const end = history.end;
const atClock = history.asOf(clock);
const owner = data.account.member_id;
const messages = d => d.threads.flatMap(t => t.messages);
const valid = (d, at) => plugin.validateSeed({ app_id: 'porchswap', role: 'infra', virtual_now: at, binding }, structuredClone(d));

// The offset Seattle is on at an instant, as "-08:00" or "-07:00".
const zoned = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'longOffset' });
const offsetAt = instant => { const m = /GMT([+-]\d\d:\d\d)/.exec(zoned.format(new Date(instant))); return m ? m[1] : '+00:00'; };
// Every recorded moment in a history: what happened, not deadlines or appointments.
const instants = d => [d.account.joined_at, ...d.members.map(m => m.joined_at), ...d.listings.flatMap(l => [l.created_at, l.published_at, l.closed_at, ...l.history.map(h => h.at)]),
  ...d.offers.map(o => o.created_at), ...messages(d).map(m => m.at), ...d.pickups.map(p => p.created_at), ...d.orders.map(o => o.paid_at), ...d.ledger.map(r => r.at),
  ...d.payouts.map(p => p.requested_at), ...d.platform.notices.map(n => n.at), ...d.account.login_codes.map(c => c.issued_at), ...d.reports.map(r => r.at),
  ...d.account.blocked.map(b => b.at)].filter(Boolean);

test('both fixtures are what their sources replay to', () => {
  fixture.build({ check: true });
  history.build({ check: true });
});

test('the history is valid at its end, and cut at the fixture clock it is the small fixture\'s situation', () => {
  valid(data, end);
  assert.ok(Date.parse(data.account.joined_at) < Date.parse('2025-01-05T00:00:00-08:00'));
  assert.ok(instants(data).every(at => Date.parse(at) <= Date.parse(end)));
  valid(atClock, clock);
  assert.ok(instants(atClock).every(at => Date.parse(at) <= Date.parse(clock)));
  // Every listing of the small fixture is in the cut unchanged, with every message said about it.
  for (const listing of small.listings) assert.deepEqual(atClock.listings.find(l => l.listing_id === listing.listing_id), listing, listing.listing_id);
  const said = new Set(messages(atClock).map(m => m.at + '|' + m.by + '|' + m.text));
  for (const m of messages(small)) assert.ok(said.has(m.at + '|' + m.by + '|' + m.text), m.text);
  // What is open on the morning of the clock is the same: the same offers wait, nothing is held, nothing is due to be paid out.
  const waiting = d => d.offers.filter(o => o.status === 'pending').map(o => [o.listing_id, o.member_id, o.by, o.amount_cents, o.created_at, o.expires_at]);
  assert.deepEqual(waiting(atClock), waiting(small));
  assert.deepEqual([atClock.orders.filter(o => o.status === 'held'), atClock.payouts.filter(p => p.status === 'pending'), atClock.outbox, atClock.listing_matches], [[], [], [], []]);
  assert.deepEqual(atClock.notifications.map(n => [n.at, n.kind, n.title, n.body]), small.notifications.map(n => [n.at, n.kind, n.title, n.body]));
  // The whole file is what the replay holds at its end.
  assert.deepEqual(history.asOf(end), data);
});

test('a cut at the first of each month is valid at its own clock, holds nothing later, and only grows', () => {
  let before = null;
  for (let m = 1; m < 24; m++) {
    const date = (2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0') + '-01';
    const at = date + 'T09:00:00' + offsetAt(date + 'T17:00:00Z');
    const cut = history.asOf(at);
    valid(cut, at);
    for (const instant of instants(cut)) assert.ok(Date.parse(instant) <= Date.parse(at), date + ' holds ' + instant);
    assert.ok(cut.members.every(member => Date.parse(member.joined_at) <= Date.parse(at)));
    const size = { listings: cut.listings.length, offers: cut.offers.length, messages: messages(cut).length, orders: cut.orders.length, ledger: cut.ledger.length, payouts: cut.payouts.length };
    if (before) for (const key of Object.keys(size)) assert.ok(size[key] >= before[key], date + ' ' + key);
    // Somebody always has something for sale.
    assert.ok(cut.listings.filter(l => l.seller_id !== owner && l.status === 'active').length >= 3, date + ' has an empty market');
    before = size;
  }
  assert.throws(() => valid(data, '2026-01-15T09:00:00-08:00'), /after the environment clock/);
});

test('every time is written with Seattle\'s offset for its date', () => {
  for (const [name, d] of [['history', data], ['minimal', small]]) {
    const stamps = JSON.stringify(d).match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?[+-]\d\d:\d\d/g);
    assert.ok(stamps.length > 300, name);
    for (const stamp of stamps) assert.equal(stamp.slice(-6), offsetAt(stamp), name + ' ' + stamp);
  }
});

test('nothing in the history repeats the way generated data does', () => {
  const texts = messages(data).map(m => m.text);
  assert.equal(new Set(texts.map(t => t.toLowerCase())).size, texts.length, 'two messages say the same thing word for word');
  assert.equal(new Set(data.listings.map(l => l.seller_id + '|' + l.title.toLowerCase())).size, data.listings.length);
  assert.equal(new Set(data.listings.map(l => l.description)).size, data.listings.length);
  const codes = data.listings.map(l => l.owner_pickup_code).filter(Boolean);
  assert.equal(new Set(codes).size, codes.length);

  const moments = [...new Set(instants(data).map(at => Date.parse(at)))].sort((a, b) => a - b);
  assert.ok(moments.length > 600);
  const count = list => { const seen = new Map(); for (const item of list) seen.set(item, (seen.get(item) || 0) + 1); return seen; };
  const most = list => Math.max(...count(list).values());
  // Seconds: no second of the minute holds more than one moment in twenty, and the full minute is as rare as any other.
  const seconds = moments.map(t => new Date(t).getUTCSeconds());
  assert.ok(most(seconds) <= moments.length / 20, 'one second of the minute is too common: ' + most(seconds));
  assert.ok(seconds.filter(s => s === 0).length <= moments.length / 30);
  // Intervals: the gap between one moment and the next is never the same more than a few times.
  const gaps = moments.slice(1).map((t, i) => (t - moments[i]) / 1000);
  assert.ok(most(gaps) <= 4, 'a gap repeats ' + most(gaps) + ' times');
  // The same clock time, to the second, on two different days at most.
  assert.ok(most([...new Set(instants(data))].filter(at => !/T08:00:0[0-4]/.test(at)).map(at => at.slice(11, 19))) <= 2);
  // How long other members' listings stayed up: from a day to months, no length standing out.
  const days = data.listings.filter(l => l.seller_id !== owner && l.closed_at).map(l => Math.round((Date.parse(l.closed_at) - Date.parse(l.created_at)) / 86400000));
  assert.ok(most(days) <= days.length / 10 && Math.max(...days) > 100 && Math.min(...days) <= 1);
  // Payouts are not a fixed share of the balance or a fixed day of the month.
  assert.ok(new Set(data.payouts.map(p => p.amount_cents)).size >= data.payouts.length - 1);
  assert.ok(most(data.payouts.map(p => p.requested_at.slice(8, 10))) <= 3);
});

test('synthetic identifiers only, also in what members write', () => {
  const text = JSON.stringify(data);
  assert.ok(!/https?:\/\//.test(text));
  for (const address of text.match(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g) || []) assert.match(address, /\.example$/, address);
  for (const phone of text.match(/\b\d{3}-\d{3}-\d{4}\b/g) || []) assert.match(phone, /^\d{3}-555-01\d\d$/, phone);
  assert.ok(data.members.every(m => m.member_id !== owner));
});

test('coverage: every month from January 2025 to December 2026 has records, the real share is reported, and the report says what the data gives', () => {
  const report = coverage.measure();
  assert.deepEqual(report.months_without_records, []);
  assert.ok(report.by_month.every(m => m.records >= 10 && m.distinct_dates >= 7), 'a month with almost nothing in it');
  // Listings and meetup spots come from public records; the account's own records stay synthetic.
  const kind = name => report.provenance.by_kind.find(k => k.source === name);
  assert.ok(kind('Listings posted').real_or_mixed_percent >= 60, 'listings: ' + kind('Listings posted').real_or_mixed_percent + '% real or mixed');
  assert.equal(kind('Meetup spots (undated)').real_or_mixed_percent, 100);
  for (const name of ['Offers', 'Messages', 'Orders', 'Ledger rows', 'Payouts', 'Login codes']) assert.equal(kind(name).synthetic, kind(name).real + kind(name).mixed + kind(name).filled + kind(name).synthetic, name);
  // No listing is put up after the data was collected, and nothing is dated after the end.
  assert.ok(data.listings.every(l => l.created_at.slice(0, 10) <= '2026-12-12'));
  assert.ok(report.scheduled_after_end.every(s => Date.parse(s.at) > Date.parse(end)));
  const dir = path.join(__dirname, '..', 'evidence', 'coverage');
  assert.equal(fs.readFileSync(path.join(dir, 'report.md'), 'utf8'), coverage.markdown(report), 'evidence/coverage/report.md is out of date');
  assert.equal(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'), JSON.stringify(report, null, 1) + '\n');
  // The load and read run was made on this file.
  const query = JSON.parse(fs.readFileSync(path.join(dir, 'query.json'), 'utf8'));
  assert.deepEqual([query.passed, query.dataset.sha256], [true, report.sha256]);
});

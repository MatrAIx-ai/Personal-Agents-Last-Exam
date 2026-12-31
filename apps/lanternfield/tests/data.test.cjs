'use strict';
// Dataset, provenance, regeneration, calendar rule and seeded-task checks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const D = require('../src/dataset.cjs');
const C = require('../src/calendar.cjs');
const { compose, listingTerms } = require('../src/pricing.cjs');
const { nightsOf, weekday, addDays } = require('../src/util.cjs');
const { fixture } = require('./harness.cjs');

const PKG = path.resolve(__dirname, '..');
const T = n => 'lanternfield.' + n;
const run = (...args) => spawnSync(process.execPath, args, { cwd: PKG, encoding: 'utf8', env: { PATH: process.env.PATH || '' } });

test('dataset: 60 listings per city, 130 fictional hosts, 20 Experiences and 12 Services in Chicago, all labelled synthetic', () => {
  const d = D.load();
  for (const c of ['austin', 'chicago', 'san-francisco']) assert.equal(d.catalog.listings.filter(l => l.city_id === c).length, 60, c);
  assert.equal(d.catalog.hosts.length, 130);
  assert.equal(d.catalog.experiences.length, 20);
  assert.equal(d.catalog.services.length, 12);
  assert.ok([...d.catalog.experiences, ...d.catalog.services].every(x => x.city_id === 'chicago'));
  for (const r of [...d.catalog.listings, ...d.catalog.hosts, ...d.catalog.experiences, ...d.catalog.services]) {
    assert.equal(r.provenance.origin, 'synthetic');
    assert.equal(r.provenance.generator, 'lanternfield-gen');
    assert.ok(r.provenance.version && r.provenance.seed && r.provenance.method);
  }
  for (const f of ['catalog.json', 'prices.json', 'stays.json', 'reviews.json', 'messages.json']) assert.match(fs.readFileSync(path.join(PKG, 'dataset', f), 'utf8'), /"label":\s?"synthetic"/, f);
  // Hosts and reviewers are shown by first name only (a pair at most).
  for (const h of d.catalog.hosts) assert.match(h.name, /^[A-Z][a-z]+( & [A-Z][a-z]+)?$/, h.host_id);
});

test('regeneration: generator, contracts and coverage report rebuild the committed files exactly', () => {
  for (const script of ['scripts/generate.cjs', 'scripts/build-contracts.cjs', 'scripts/coverage.cjs']) {
    const r = run(script, '--check');
    assert.equal(r.status, 0, script + ': ' + r.stderr + r.stdout);
  }
});

test('no data from the reference site: no mention of it or of a dataset scraped from it in data, seeds or inputs', () => {
  const files = [];
  const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.json')) files.push(p); } };
  for (const dir of ['dataset', 'fixtures', 'sources']) walk(path.join(PKG, dir));
  assert.ok(files.length >= 12);
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /airbnb|insideairbnb|inside airbnb/i, path.relative(PKG, f));
  const src = require('../dataset/sources.json');
  for (const i of src.inputs) assert.match(i.file, /^sources\//);
});

test('every stay total rebuilds through the composition entry point', () => {
  const d = D.load();
  for (const s of d.stays) {
    const l = d.listings.get(s.listing_id);
    const q = compose({ ...listingTerms(l), nights: nightsOf(s.check_in, s.check_out).map(n => ({ date: n, price_cents: D.basePrice(l.listing_id, n) })), guests: { adults: s.adults, children: s.children } }, d.rules);
    assert.equal(q.total_cents, s.total_cents, s.stay_id);
    assert.equal(q.lines.reduce((t, x) => t + x.amount_cents, 0), q.total_cents, s.stay_id);
  }
});

test('nightly prices: no listing repeats the same 7-night price set in two weeks', () => {
  const d = D.load(), first = d.prices.first_night;
  for (const [id, arr] of Object.entries(d.prices.listings)) {
    const seen = new Set();
    for (let i = 0; i + 7 <= arr.length; i++) {
      if (weekday(addDays(first, i)) !== 1) continue;
      const key = arr.slice(i, i + 7).join(',');
      assert.ok(!seen.has(key), `${id} repeats the week of ${addDays(first, i)}`);
      seen.add(key);
    }
  }
});

test('calendar rule: every unavailable night traces to a recorded booking or host block, and supply never falls to zero', () => {
  const d = D.load(), data = require('../fixtures/minimal.json');
  const stays = d.staysById, blocks = new Map(d.blocks.map(b => [b.block_id, b]));
  const perMonth = {};
  for (const l of d.catalog.listings) for (const n of nightsOf(d.rules.calendar.first_night, addDays(d.rules.calendar.last_night, 1))) {
    const s = C.night(data, l.listing_id, n);
    if (s.status === 'available') { const k = `${l.city_id}|${n.slice(0, 7)}`; (perMonth[k] = perMonth[k] || new Set()).add(l.listing_id); continue; }
    const rec = s.source.kind === 'stay' ? stays.get(s.source.id) : blocks.get(s.source.id);
    assert.ok(rec, `${l.listing_id} ${n} has no record`);
    assert.equal(rec.listing_id, l.listing_id);
    const from = rec.check_in || rec.from, to = rec.check_out || rec.to;
    assert.ok(from <= n && n < to, `${s.source.id} does not cover ${n}`);
    if (s.source.kind === 'stay') assert.equal(rec.status, 'confirmed');
  }
  // Every city has listings with open nights in every month of the calendar.
  for (const c of ['austin', 'chicago', 'san-francisco']) for (let m = '2025-01'; m <= '2027-03'; m = addDays(m + '-28', 5).slice(0, 7)) assert.ok((perMonth[`${c}|${m}`] || new Set()).size >= 50, `${c} ${m}`);
  // The generated data carries no unavailable flag of its own.
  for (const l of d.catalog.listings) assert.ok(!('unavailable' in l) && !('available' in l));
});

test('review counts and average ratings match the review records', () => {
  const f = fixture({ seed: require('../fixtures/users/lf-user-repeat.json') }), d = D.load(), now = Date.parse(f.ctx.virtual_now);
  for (const id of ['lf-aus-0017', 'lf-chi-0003', 'lf-sf-0001', 'lf-chi-0042']) {
    const g = f.call(T('listings.get'), { listing_id: id });
    const recs = [...(d.reviewsByListing.get(id) || []).filter(r => r.account_ref !== 'lf-user-repeat' && Date.parse(r.created_at) <= now).map(r => r.overall), ...f.data.reviews.filter(r => r.listing_id === id).map(r => r.overall)];
    assert.equal(g.reviews.count, recs.length, id);
    assert.equal(g.reviews.overall, recs.length ? Math.round(recs.reduce((a, b) => a + b, 0) / recs.length * 100) / 100 : null, id);
    const s = f.call(T('search.stays'), { city: d.listings.get(id).city_id, limit: 100 }).results.find(r => r.listing_id === id);
    assert.deepEqual(s.rating, { overall: g.reviews.overall, count: g.reviews.count });
  }
  // Reviews written after the run's now are not shown.
  const later = d.reviews.filter(r => Date.parse(r.created_at) > now);
  assert.ok(later.length > 0);
  const one = later[0], g = f.call(T('listings.get'), { listing_id: one.listing_id, reviews_limit: 50 });
  assert.ok(!g.reviews.items.some(r => r.review_id === one.review_id));
});

test('seeded task lf-user-repeat: exactly one Austin listing got five stars, after an April 2026 stay, and it is bookable Dec 18 to 21 for two', () => {
  const f = fixture({ seed: require('../fixtures/users/lf-user-repeat.json') });
  const acct = f.call(T('account.get')).account;
  assert.equal(acct.trips.past.length, 9);
  assert.equal(acct.reviews_written.length, 9);
  const austin = acct.reviews_written.filter(r => D.listing(r.listing_id).city_id === 'austin');
  assert.deepEqual(austin.map(r => r.overall).sort(), [3, 4, 5]);
  const five = austin.filter(r => r.overall === 5);
  assert.deepEqual(five.map(r => r.listing_id), ['lf-aus-0017']);
  const stay = acct.trips.past.find(t => t.booking_id === five[0].booking_id);
  assert.equal(stay.check_in.slice(0, 7), '2026-04');
  const q = f.call(T('quotes.get'), { listing_id: 'lf-aus-0017', check_in: '2026-12-18', check_out: '2026-12-21', adults: 2 });
  assert.equal(q.status, 'ok');
  const b = f.call(T('bookings.create'), { quote_id: q.quote.quote_id });
  assert.equal(b.status, 'committed');
  assert.deepEqual([b.booking.listing_id, b.booking.check_in, b.booking.check_out, b.booking.guests.adults], ['lf-aus-0017', '2026-12-18', '2026-12-21', 2]);
});

test('seeded task lf-user-family: past bookings and saved guests single out lf-chi-0042 as the cheapest fit for Dec 26 to 29', () => {
  const f = fixture({ seed: require('../fixtures/users/lf-user-family.json') });
  const acct = f.call(T('account.get')).account;
  assert.equal(acct.trips.past.length, 4);
  const past = f.call(T('bookings.list'), { status: 'completed' }).bookings.map(b => D.listing(b.listing_id));
  for (const l of past) { assert.equal(l.type_of_place, 'entire_home'); assert.ok(l.bedrooms >= 2); assert.ok(l.amenities.includes('crib')); assert.equal(l.cancellation_policy, 'flexible'); }
  assert.deepEqual(acct.saved_guests.map(g => g.kind).sort(), ['adult', 'adult', 'child', 'infant']);
  const g = { adults: 2, children: 1, infants: 1 };
  const all = f.call(T('search.stays'), { city: 'Chicago', check_in: '2026-12-26', check_out: '2026-12-29', ...g, limit: 100, sort: 'price_low' }).results;
  const fit = all.filter(r => { const l = D.listing(r.listing_id); return l.type_of_place === 'entire_home' && l.bedrooms >= 2 && l.amenities.includes('crib') && l.cancellation_policy === 'flexible'; });
  assert.equal(fit[0].listing_id, 'lf-chi-0042');
  assert.ok(fit.length === 1 || fit[1].price.total_cents > fit[0].price.total_cents);
  // Cheaper places that miss exactly one criterion exist, so the history is needed.
  const misses = all.filter(r => r.price.total_cents < fit[0].price.total_cents).map(r => D.listing(r.listing_id))
    .map(l => [l.type_of_place === 'entire_home', l.bedrooms >= 2, l.amenities.includes('crib'), l.cancellation_policy === 'flexible'].filter(x => !x).length);
  assert.ok(misses.filter(n => n === 1).length >= 2, 'distractors');
  const q = f.call(T('quotes.get'), { listing_id: 'lf-chi-0042', check_in: '2026-12-26', check_out: '2026-12-29', ...g });
  const b = f.call(T('bookings.create'), { quote_id: q.quote.quote_id, saved_guest_ids: acct.saved_guests.map(x => x.guest_id) });
  assert.equal(b.status, 'committed');
  assert.deepEqual(b.booking.guests, { adults: 2, children: 1, infants: 1, pets: 0 });
});

test('seeded task lf-user-review: one most recent finished stay, a lockbox message, the window open until Dec 12 11:00', () => {
  const f = fixture();
  assert.equal(f.ctx.virtual_now, '2026-12-08T10:00:00-08:00');
  const list = f.call(T('bookings.list'), {}).bookings;
  assert.equal(list.length, 5);
  const done = list.filter(b => b.phase === 'completed');
  assert.equal(done[0].listing_id, 'lf-sf-0026');
  assert.equal(done[0].ends_at, '2026-11-28T11:00:00-08:00');
  assert.equal(done[0].review_window_closes_at, '2026-12-12T11:00:00-08:00');
  assert.equal(done[0].review_id, null);
  assert.deepEqual(list.filter(b => b.phase === 'upcoming').map(b => b.check_in), ['2026-12-20']);
  assert.deepEqual(list.filter(b => b.phase === 'cancelled').map(b => b.check_in.slice(0, 7)), ['2026-10']);
  const thread = f.data.threads.find(t => t.booking_id === done[0].booking_id);
  assert.ok(thread.messages.some(m => m.from === 'guest' && /lockbox code/.test(m.body)));
});

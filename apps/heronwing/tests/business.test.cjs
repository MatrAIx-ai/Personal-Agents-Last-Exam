'use strict';
// Business tests. The derived history is built first by the documented step
// (scripts/build-history.cjs, `npm run history`), then checked against the
// committed hash and the snapshot. Expectations are anchored to the real crawl:
// ATL to JFK on Dec 9, 2026 has 13 flights; HWA 2420 (08:15 to 10:32) Main
// Cabin is $229.00 and HWA 1034's Extra Legroom is sold out; JFK to ATL on
// Dec 9, 2026 has 15 flights; HWA 2286 on Dec 16, 2026 Main Cabin is $144.00.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
const runScript = (file, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'scripts', file), ...args], { cwd: ROOT, encoding: 'utf8' });
const built = runScript('build-history.cjs');
const plugin = require('../plugin.cjs');
const H = require('../src/history.cjs');
const K = require('../src/catalog.cjs');
const { fixture, SEEDS, seedValid } = require('./harness.cjs');

const SNAP = K.SNAPSHOT.records;
const HIST = K.HISTORY.records;
function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
function search(f, args = {}) {
  return f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-12-09', adults: 1, children: 0, ...args }).flights;
}
const ADULT = { pax_type: 'adult', first_name: 'Casey', last_name: 'Rivera', dob: '1990-04-12', gender: 'Female', loyalty_number: 'HW-2026-0001' };
const CHILD = { pax_type: 'child', first_name: 'Jamie', last_name: 'Rivera', dob: '2018-06-03', gender: 'Male', loyalty_number: null };
const CARD = { payment_method: 'card', card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const NO_CARD = { card_number: '', card_expiry: '', card_cvv: '', card_name: '' };
const CARD_ONLY = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const legArgs = (date, flight, product = 'main', from = 'ATL', to = 'JFK') => ({ from_code: from, to_code: to, date, flight_number: flight, fare_product_id: product });
function bookOneWay(f, extra = {}) {
  return f.call('heronwing.bookings.create', {
    trip_type: 'oneway', outbound: legArgs('2026-12-09', 'HWA 2420'), return_leg: null, adults: 1, children: 0, passengers: [ADULT],
    contact_email: 'casey@example.com', contact_phone: '', ...CARD, ...extra,
  }).booking;
}
const groupBy = (rows, key) => { const m = new Map(); for (const r of rows) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };

test('history build step runs first, writes the file and matches the committed hash; rebuilds are byte-identical', () => {
  assert.equal(built.status, 0, built.stderr);
  const text = fs.readFileSync(path.join(ROOT, 'dataset/history.json'), 'utf8');
  const committed = fs.readFileSync(path.join(ROOT, 'dataset/history.sha256'), 'utf8').split(/\s+/)[0];
  assert.equal(crypto.createHash('sha256').update(text).digest('hex'), committed);
  assert.equal(K.HISTORY.source, 'file');
  const again = [H.serialize(H.generate(SNAP)), H.serialize(H.generate(SNAP))];
  assert.equal(again[0], again[1], 'regenerating twice is byte-identical');
  assert.equal(again[0], text, 'regeneration matches the built file');
  const dataset = require('../contribution/dataset.json');
  assert.equal(dataset.sources.find(s => s.source_id === 'heronwing-history').generation.parameters.output_sha256, committed);
});

test('real snapshot: 431 flights with per-record provenance, the planned dates and the brand mapping', () => {
  assert.equal(SNAP.length, 431);
  assert.ok(SNAP.every(r => r.provenance.kind === 'real' && r.provenance.source_id === 'airline-booking-search' && r.provenance.source_page &&
    r.provenance.collected_from === '2026-12-02' && r.provenance.collected_to === '2026-12-03' && r.provenance.method === 'manual-browser-crawl'));
  const atl = SNAP.filter(r => r.from_code === 'ATL'), jfk = SNAP.filter(r => r.from_code === 'JFK');
  assert.equal(atl.length, 389);
  assert.equal(new Set(atl.map(r => r.date)).size, 32);
  assert.deepEqual([...new Set(jfk.map(r => r.date))], ['2026-12-09', '2026-12-16', '2026-12-23']);
  assert.equal(jfk.length, 42);
  assert.equal(SNAP.filter(r => r.date <= '2026-12-31').length, 395);
  assert.equal(SNAP.filter(r => r.date > '2026-12-31').length, 36);
  assert.ok(SNAP.every(r => /^HWA \d+( \+ HWA \d+)*$/.test(r.flight_number)));
  assert.ok(SNAP.every(r => r.fares.map(c => c.product_id).join() === 'main,extra_legroom,first'));
  assert.equal(SNAP.reduce((n, r) => n + r.fares.filter(c => c.total_cents == null).length, 0), 166);
});

test('data note: 40 of the 150 flight and cabin pairs have only one observed fare value', () => {
  const pairs = new Map();
  for (const r of SNAP) for (const c of r.fares) {
    const k = H.flightIdentity(r) + '|' + c.product_id;
    if (!pairs.has(k)) pairs.set(k, new Set());
    pairs.get(k).add(c.total_cents);
  }
  const single = [...pairs.values()].filter(v => v.size === 1);
  assert.equal(pairs.size, 150);
  assert.equal(single.length, 40);
  assert.equal(single.filter(v => v.has(null)).length, 10, 'of which 10 are sold out on every observed date');
  assert.match(require('../contribution/dataset.json').transformations.join(' '), /40 of the 150 flight and cabin pairs/);
});

test('derived history: ATL to JFK every date and JFK to ATL Wednesdays only, 2025-01-01 to 2026-12-02, labelled synthetic', () => {
  const atl = HIST.filter(r => r.from_code === 'ATL'), jfk = HIST.filter(r => r.from_code === 'JFK');
  const atlDates = [...new Set(atl.map(r => r.date))].sort(), jfkDates = [...new Set(jfk.map(r => r.date))].sort();
  assert.equal(atlDates.length, 701);
  assert.equal(atlDates[0], '2025-01-01');
  assert.equal(atlDates.at(-1), '2026-12-02');
  assert.equal(jfkDates.length, 101);
  assert.ok(jfkDates.every(d => H.weekday(d) === 3), 'JFK to ATL on Wednesdays only');
  assert.equal(atl.length, 8717);
  assert.equal(jfk.length, 1404);
  assert.ok(HIST.every(r => r.provenance.kind === 'synthetic' && r.provenance.generator === 'heronwing-history' && r.provenance.version === H.VERSION && r.provenance.seed === H.SEED));
  const realDates = new Set(SNAP.map(r => H.routeOf(r) + '|' + r.date));
  assert.ok(HIST.every(r => !realDates.has(H.routeOf(r) + '|' + r.date)), 'no derived record on a date with real records for that route');
  const counts = [...groupBy(atl, r => r.date).values()].map(x => x.length);
  assert.ok(Math.min(...counts) >= 10 && Math.max(...counts) <= 18 && new Set(counts).size > 1, 'the daily flight count varies as in the real data');
  // Gaps by design: JFK to ATL on other weekdays and on Dec 30, 2026; nothing before 2025 or after Jan 3, 2027.
  for (const [from, to, date] of [['JFK', 'ATL', '2026-12-30'], ['JFK', 'ATL', '2025-06-12'], ['JFK', 'ATL', '2026-12-10'], ['ATL', 'JFK', '2024-12-31'], ['ATL', 'JFK', '2027-01-04']]) {
    assert.equal(K.routeFlights(from, to, date).length, 0, `${from} to ${to} on ${date} is a gap`);
  }
});

test('each derived date copies one real schedule of its weekday and draws cabin fares jointly from one real observation', () => {
  const plan = H.sourcePlan(SNAP);
  const realByRouteDate = groupBy(SNAP, r => H.routeOf(r) + '|' + r.date);
  const steps = new Map();
  for (const r of SNAP) for (const c of r.fares) if (c.total_cents != null) {
    const k = H.flightIdentity(r) + '|' + c.product_id;
    if (!steps.has(k)) steps.set(k, new Set());
    steps.get(k).add(c.total_cents);
  }
  let fares = 0;
  for (const [key, rows] of groupBy(HIST, r => H.routeOf(r) + '|' + r.date)) {
    const [route, date] = key.split('|');
    const from = rows[0].provenance.schedule_from;
    assert.ok(rows.every(r => r.provenance.schedule_from === from), key + ' has one schedule source');
    assert.ok(plan[route].byWeekday[H.weekday(date)].includes(from), key + ' draws a real date of its weekday');
    assert.ok(!H.EXCLUDED_SOURCE_DATES.includes(from) && from.startsWith('2026-12'));
    const real = realByRouteDate.get(route + '|' + from);
    const sched = r => [r.flight_number, r.depart_local, r.arrive_local, r.arrive_day_offset, r.duration_min, r.stops, r.via_code, r.aircraft, H.cabinList(r)];
    assert.deepEqual(rows.map(sched), real.map(sched), key + ' copies the real schedule');
    for (const r of rows) {
      const obs = realByRouteDate.get(route + '|' + r.provenance.fares_from).find(x => H.flightIdentity(x) === H.flightIdentity(r));
      assert.ok(obs, 'fares come from a real observation of the same flight');
      assert.deepEqual(r.fares, obs.fares, 'all cabin fares of a flight come from one observation');
      for (const c of r.fares) if (c.total_cents != null) { fares++; assert.ok(steps.get(H.flightIdentity(r) + '|' + c.product_id).has(c.total_cents), 'every fare is a real fare step'); }
    }
  }
  assert.ok(fares > 25000);
});

test('dates of the same weekday in one month never repeat one schedule and fare set, and fares vary', () => {
  for (const [route, rows] of groupBy(HIST, r => H.routeOf(r))) {
    const sig = new Map();
    for (const [date, day] of groupBy(rows, r => r.date)) {
      const group = date.slice(0, 7) + '|' + H.weekday(date);
      const s = day[0].provenance.schedule_from + JSON.stringify(day.map(r => r.fares));
      if (!sig.has(group)) sig.set(group, new Set());
      assert.ok(!sig.get(group).has(s), `repeated schedule and fare set in ${route} ${group}`);
      sig.get(group).add(s);
    }
  }
  const hwa2420 = HIST.filter(r => r.flight_number === 'HWA 2420').map(r => r.fares[0].total_cents);
  assert.ok(new Set(hwa2420).size >= 5, 'HWA 2420 Main Cabin varies across dates');
});

test('catalog: real snapshot, derived window, fare products and fee reference data', () => {
  const f = fixture();
  const catalog = f.call('heronwing.catalog.get', {});
  assert.equal(catalog.as_of, f.ctx.virtual_now);
  assert.equal(catalog.snapshot.flights, 431);
  const fwd = catalog.snapshot.routes.find(r => r.from_code === 'ATL');
  assert.equal(fwd.dates.length, 32);
  assert.equal(fwd.dates[0], '2026-12-03');
  assert.equal(fwd.dates[31], '2027-01-03');
  assert.equal(fwd.flights, 389);
  assert.deepEqual(catalog.snapshot.routes.find(r => r.from_code === 'JFK').dates, ['2026-12-09', '2026-12-16', '2026-12-23']);
  assert.equal(catalog.derived.flights, 10121);
  assert.deepEqual(catalog.fare_products.map(p => [p.id, p.name, p.rule]), [['main', 'Main Cabin', 'travel_credit'], ['extra_legroom', 'Extra Legroom', 'travel_credit'], ['first', 'First Class', 'refundable']]);
  assert.equal(catalog.baggage_fees.checked_bag_first_cents, 4500);
  assert.equal(catalog.baggage_fees.checked_bag_second_cents, 5500);
  assert.equal(catalog.airports.length, 21);
  const account = f.call('heronwing.account.get', {});
  assert.equal(account.account.miles_balance, 60000);
  assert.equal(account.account.travel_credit_cents, 0);
  assert.equal(account.ledger.length, 1);
  assert.equal(account.ledger[0].kind, 'opening_balance');
});

test('search prices the real Dec 9 flights, shows only flights after the current time, and honours the data boundaries', () => {
  const f = fixture();
  const flights = search(f);
  assert.equal(flights.length, 13);
  assert.equal(flights[0].flight_number, 'HWA 1646 + HWA 2751');
  assert.equal(flights[0].stops, 1);
  assert.equal(flights[0].via_code, 'DTW');
  const hwa2420 = flights.find(x => x.flight_number === 'HWA 2420');
  assert.equal(hwa2420.depart_local, '08:15');
  assert.equal(hwa2420.arrive_local, '10:32');
  assert.equal(hwa2420.aircraft, 'A321neo');
  assert.equal(hwa2420.data_source, 'real');
  const main = hwa2420.fares.find(x => x.product_id === 'main');
  assert.equal(main.party_total_cents, 22900);
  assert.equal(main.miles_price, 22900);
  assert.equal(main.sold_out, false);
  assert.equal(flights.find(x => x.flight_number === 'HWA 1034').fares.find(x => x.product_id === 'extra_legroom').sold_out, true);
  const first = hwa2420.fares.find(x => x.product_id === 'first');
  assert.equal(first.party_total_cents, 144000);
  assert.equal(first.rule, 'refundable');
  assert.equal(search(f, { from_code: 'JFK', to_code: 'ATL' }).length, 15);
  assert.equal(search(f, { date: '2026-12-25' }).length, 10);
  assert.equal(search(f, { date: '2027-01-03' }).length, 12);
  // Derived dates hold flights, but search shows only flights after the current time.
  assert.ok(K.routeFlights('ATL', 'JFK', '2026-11-18').length > 0);
  const past = f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-11-18', adults: 1, children: 0 });
  assert.equal(past.coverage, 'synthetic');
  assert.equal(past.flights.length, 0);
  f.setNow('2026-12-09T12:00:00-05:00');
  assert.ok(search(f).every(x => x.depart_local > '12:00'));
  f.setNow('2026-11-02T09:00:00-05:00');
  const derived = f.call('heronwing.flights.search', { from_code: 'ATL', to_code: 'JFK', date: '2026-11-18', adults: 1, children: 0 });
  assert.ok(derived.flights.length > 0 && derived.flights.every(x => x.data_source === 'synthetic'));
  assert.equal(f.call('heronwing.flights.search', { from_code: 'JFK', to_code: 'ATL', date: '2026-11-19', adults: 1, children: 0 }).coverage, 'none');
  f.setNow(require('../fixtures/clock.json').initial_time);
  assert.equal(search(f, { from_code: 'LAX' }).length, 0);
  const refundable = search(f, { refundable_only: true });
  assert.ok(refundable.length > 0 && refundable.every(x => x.fares.every(y => y.rule === 'refundable')));
  unchanged(f, () => search(f, { from_code: 'XXX' }), /Unknown airport code/);
  unchanged(f, () => search(f, { to_code: 'ATL' }), /can't be the same/);
});

test('seed files: schema, App validation, under the 2 MiB load cap, and rebuilt identically', () => {
  for (const [name, file] of Object.entries(SEEDS)) {
    const text = fs.readFileSync(path.join(ROOT, 'fixtures', file), 'utf8');
    assert.ok(Buffer.byteLength(text) < 2 * 1024 * 1024, file);
    assert.ok(seedValid(fixture({ seed: name }).data));
  }
  const check = runScript('build-seeds.cjs', '--check');
  assert.equal(check.status, 0, check.stderr);
  const contracts = runScript('build-contracts.cjs', '--check');
  assert.equal(contracts.status, 0, contracts.stderr);
});

test('seed users: frequent, family and credit histories match the plan', () => {
  const now = Date.parse(require('../fixtures/clock.json').initial_time);
  const segs = b => b.segments;
  const frequent = fixture({ seed: 'frequent' }).data;
  assert.equal(frequent.bookings.length, 24);
  assert.ok(frequent.bookings.every(b => b.status === 'completed' && b.trip_type === 'oneway' && segs(b)[0].data_source === 'synthetic'));
  const dates = frequent.bookings.map(b => segs(b)[0].date).sort();
  assert.ok(dates[0] >= '2025-01-01' && dates[0] < '2025-02-01' && dates.at(-1) >= '2026-11-01' && dates.at(-1) < '2026-12-01');
  const out = frequent.bookings.filter(b => segs(b)[0].from_code === 'ATL'), back = frequent.bookings.filter(b => segs(b)[0].from_code === 'JFK');
  assert.equal(out.length, 12);
  assert.equal(back.length, 12);
  assert.ok(back.every(b => H.weekday(segs(b)[0].date) === 3), 'returns on Wednesdays');
  assert.equal(frequent.bookings.filter(b => b.payment_method === 'miles').length, 2);
  assert.ok(frequent.ledger.some(e => e.kind === 'miles_earned') && frequent.ledger.filter(e => e.kind === 'miles_spent').length === 2);
  const earned = frequent.ledger.filter(e => e.kind === 'miles_earned').reduce((n, e) => n + e.miles_change, 0);
  assert.equal(earned, frequent.bookings.reduce((n, b) => n + b.miles_earned, 0));
  const family = fixture({ seed: 'family' }).data;
  assert.equal(family.bookings.length, 3);
  assert.ok(family.bookings.every(b => b.status === 'completed' && b.trip_type === 'roundtrip' && b.adults === 2 && b.children === 2));
  assert.ok(family.bookings.every(b => H.weekday(segs(b)[1].date) === 3 && segs(b)[1].from_code === 'JFK'), 'returns on Wednesdays');
  assert.ok(family.bookings.every(b => segs(b).every(s => s.child_total_cents === Math.round(s.adult_total_cents * 0.85))));
  assert.deepEqual(family.travelers.map(t => t.passenger_type), ['adult', 'adult', 'child', 'child']);
  assert.deepEqual(family.bookings[0].passengers.map(p => p.first_name), family.travelers.map(t => t.first_name));
  const credit = fixture({ seed: 'credit' }).data;
  const done = credit.bookings.filter(b => b.status === 'completed').sort((a, b) => segs(a)[0].date.localeCompare(segs(b)[0].date));
  assert.equal(done.length, 6);
  const last = segs(done.at(-1))[0];
  assert.deepEqual([last.flight_number, last.from_code, last.to_code, last.date, last.fare_product_id], ['HWA 2420', 'ATL', 'JFK', '2026-11-18', 'main']);
  const cancelled = credit.bookings.filter(b => b.status === 'cancelled');
  assert.equal(cancelled.length, 1);
  assert.equal(segs(cancelled[0])[0].fare_product_id, 'main');
  assert.ok(cancelled[0].cancelled_at.startsWith('2026-10'));
  assert.equal(credit.account.travel_credit_cents, cancelled[0].refund.travel_credit_issued_cents);
  const dec16 = K.getFlight('ATL', 'JFK', '2026-12-16', 'HWA 2420').fares.find(c => c.product_id === 'main').total_cents;
  assert.ok(credit.account.travel_credit_cents > 0 && credit.account.travel_credit_cents < dec16, 'travel credit smaller than the Dec 16 fare');
  assert.deepEqual(credit.preferences.payment_order, ['travel_credit', 'card']);
  for (const data of [frequent, family, credit]) {
    assert.ok(data.bookings.every(b => Date.parse(b.created_at) <= now && (!b.cancelled_at || Date.parse(b.cancelled_at) <= now)));
    assert.ok(data.ledger.every(e => Date.parse(e.created_at) <= now));
    assert.ok(data.bookings.every(b => b.segments.every(s => K.getFlight(s.from_code, s.to_code, s.date, s.flight_number))), 'every booking resolves to a flight');
  }
});

test('history task: the credit user books the same trip as last time for Dec 16 with travel credit before the card', () => {
  const f = fixture({ seed: 'credit' });
  const account = f.call('heronwing.account.get', {});
  const last = account.past_bookings[0].segments[0];
  assert.equal(last.flight_number, 'HWA 2420');
  assert.equal(last.fare_product_id, 'main');
  const offer = search(f, { date: '2026-12-16' }).find(x => x.flight_number === last.flight_number);
  const fare = offer.fares.find(x => x.product_id === last.fare_product_id);
  assert.equal(fare.party_total_cents, 14400);
  unchanged(f, () => f.call('heronwing.bookings.create', {
    trip_type: 'oneway', outbound: legArgs('2026-12-16', 'HWA 2420'), return_leg: null, adults: 1, children: 0,
    passengers: [{ pax_type: 'adult', first_name: 'Sam', last_name: 'Whitfield', dob: '1979-03-03', gender: 'Male', loyalty_number: 'HW-2023-5581' }],
    contact_email: 'sam.whitfield@example.com', payment_method: 'travel_credit', ...NO_CARD,
  }), /add a card for the remaining/);
  const booking = f.call('heronwing.bookings.create', require('./cases.json').write.args).booking;
  assert.equal(booking.travel_credit_used_cents, 11500);
  assert.equal(booking.card_charged_cents, 2900);
  assert.equal(booking.card_last4, '1111');
  const after = f.call('heronwing.account.get', {});
  assert.equal(after.account.travel_credit_cents, 0);
  assert.deepEqual(after.ledger.slice(0, 3).map(e => e.kind).reverse(), ['travel_credit_spent', 'card_charge', 'miles_earned']);
  assert.equal(after.ledger.find(e => e.kind === 'card_charge').card_cents, 2900);
  assert.equal(f.call('heronwing.bookings.list', { status: 'active' }).bookings.length, 1);
});

test('round-trip card booking earns 5 miles per fare dollar and is findable', () => {
  const f = fixture();
  const booking = f.call('heronwing.bookings.create', {
    trip_type: 'roundtrip', outbound: legArgs('2026-12-09', 'HWA 2420'), return_leg: legArgs('2026-12-16', 'HWA 2286', 'main', 'JFK', 'ATL'),
    adults: 1, children: 0, passengers: [ADULT], contact_email: 'casey@example.com', contact_phone: '404-555-0100', ...CARD,
  }).booking;
  assert.match(booking.code, /^[A-Z0-9]{6}$/);
  assert.equal(booking.total_cents, 37300);
  assert.equal(booking.fare_cents, 33303);
  assert.equal(booking.taxes_cents, 3997);
  assert.equal(booking.miles_earned, 1665);
  assert.equal(booking.card_charged_cents, 37300);
  assert.equal(booking.card_last4, '4242');
  assert.equal(booking.segments[1].direction, 'return');
  const account = f.call('heronwing.account.get', {});
  assert.equal(account.account.miles_balance, 61665);
  assert.deepEqual(account.ledger.map(e => e.kind), ['miles_earned', 'card_charge', 'opening_balance']);
  assert.equal(f.call('heronwing.bookings.find', { code: booking.code.toLowerCase(), last_name: 'rivera' }).booking.id, booking.id);
  assert.equal(f.call('heronwing.bookings.find', { code: booking.code, last_name: 'Nobody' }).booking, null);
  assert.equal(f.call('heronwing.bookings.find', { code: 'ZZZZZZ', last_name: 'Rivera' }).booking, null);
  assert.equal(f.call('heronwing.bookings.list', {}).bookings.length, 1);
  assert.equal(plugin.records(f.data).length, 1);
  assert.deepEqual(plugin.objects(f.data), [booking.id]);
});

test('miles booking spends miles, earns none, and cancel returns them in full', () => {
  const f = fixture();
  const booking = bookOneWay(f, { outbound: legArgs('2026-12-09', 'HWA 2386'), payment_method: 'miles', ...NO_CARD });
  assert.equal(booking.total_cents, 20200);
  assert.equal(booking.miles_used, 20200);
  assert.equal(booking.miles_earned, 0);
  assert.equal(booking.card_last4, null);
  assert.equal(f.call('heronwing.account.get', {}).account.miles_balance, 39800);
  const { booking: cancelled, preview } = f.call('heronwing.bookings.cancel', { booking_id: booking.id });
  assert.equal(preview.miles_returned, 20200);
  assert.equal(preview.miles_clawed_back, 0);
  assert.equal(preview.card_refund_cents, 0);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.refund, preview);
  assert.equal(f.call('heronwing.account.get', {}).account.miles_balance, 60000);
});

test('cancel preview equals the applied refund for First Class (card) and Main Cabin (travel credit)', () => {
  const f = fixture();
  const first = bookOneWay(f, { outbound: legArgs('2026-12-09', 'HWA 2420', 'first') });
  assert.equal(first.total_cents, 144000);
  assert.equal(first.miles_earned, 6429);
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: first.id }).preview;
  assert.equal(preview.card_refund_cents, 144000);
  assert.equal(preview.travel_credit_issued_cents, 0);
  assert.equal(preview.miles_clawed_back, 6429);
  assert.deepEqual(f.call('heronwing.bookings.cancel', { booking_id: first.id }).preview, preview);
  let account = f.call('heronwing.account.get', {});
  assert.equal(account.account.miles_balance, 60000);
  assert.equal(account.account.travel_credit_cents, 0);
  assert.equal(account.ledger[0].kind, 'miles_clawback');
  assert.equal(account.ledger.find(e => e.kind === 'card_refund').card_cents, -144000);
  unchanged(f, () => f.call('heronwing.bookings.cancel', { booking_id: first.id }), /already been cancelled/);
  unchanged(f, () => f.call('heronwing.bookings.cancel_preview', { booking_id: first.id }), /already been cancelled/);
  unchanged(f, () => f.call('heronwing.bookings.cancel', { booking_id: 'booking-99' }), /Reservation not found/);

  const g = fixture();
  const main = bookOneWay(g);
  const mPreview = g.call('heronwing.bookings.cancel_preview', { booking_id: main.id }).preview;
  assert.equal(mPreview.card_refund_cents, 0);
  assert.equal(mPreview.travel_credit_issued_cents, 22900);
  assert.equal(mPreview.miles_clawed_back, 1022);
  assert.deepEqual(g.call('heronwing.bookings.cancel', { booking_id: main.id }).preview, mPreview);
  account = g.call('heronwing.account.get', {});
  assert.equal(account.account.miles_balance, 60000);
  assert.equal(account.account.travel_credit_cents, 22900);
});

test('change moves a segment to a new date, charges the difference to a card and returns decreases as travel credit', () => {
  const f = fixture();
  const booking = bookOneWay(f);
  const options = f.call('heronwing.bookings.change_options', { booking_id: booking.id, segment_id: 'seg-1', new_date: '2026-12-10' });
  assert.equal(options.old_total_cents, 22900);
  const target = options.options.find(o => o.offer.flight_number === 'HWA 2420');
  assert.equal(target.new_total_cents, 37900);
  assert.equal(target.diff_cents, 15000);
  const move = (date, card) => f.call('heronwing.bookings.change', { booking_id: booking.id, segment_id: 'seg-1', new_flight_number: 'HWA 2420', new_date: date, ...card });
  unchanged(f, () => move('2026-12-10', NO_CARD), /A card is required to pay the fare difference/);
  const changed = move('2026-12-10', CARD_ONLY);
  assert.equal(changed.diff_cents, 15000);
  assert.equal(changed.settled_by, 'card');
  assert.equal(changed.booking.total_cents, 37900);
  assert.equal(changed.booking.card_charged_cents, 37900);
  assert.equal(changed.booking.code, booking.code);
  assert.equal(changed.booking.segments[0].date, '2026-12-10');
  assert.equal(changed.booking.segments[0].status, 'changed');
  unchanged(f, () => move('2026-12-10', CARD_ONLY), /already the flight/);
  const back = move('2026-12-09', NO_CARD);
  assert.equal(back.diff_cents, -15000);
  assert.equal(back.settled_by, 'travel_credit');
  assert.equal(back.booking.total_cents, 22900);
  assert.equal(back.booking.changes.length, 2);
  assert.equal(f.call('heronwing.account.get', {}).account.travel_credit_cents, 15000);
  // A changed segment stays operable: it can be cancelled, and preview equals the refund.
  const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: booking.id }).preview;
  assert.deepEqual(f.call('heronwing.bookings.cancel', { booking_id: booking.id }).preview, preview);
});

test('child fares are 85% of the adult total and the party total follows', () => {
  const f = fixture();
  const main = search(f, { children: 1 }).find(x => x.flight_number === 'HWA 2420').fares.find(x => x.product_id === 'main');
  assert.equal(main.party_total_cents, 42365);
  const booking = bookOneWay(f, { children: 1, passengers: [ADULT, CHILD] });
  assert.equal(booking.total_cents, 42365);
  assert.equal(booking.segments[0].child_total_cents, 19465);
});

test('booking failures are atomic: miles, card, passengers, sold out, unknown or departed flight, travel credit', () => {
  const f = fixture();
  unchanged(f, () => bookOneWay(f, { outbound: legArgs('2026-12-09', 'HWA 1008 + HWA 5507', 'first'), payment_method: 'miles', ...NO_CARD }), /Not enough Heronwing Miles/);
  unchanged(f, () => bookOneWay(f, { card_number: '1234' }), /Card number looks invalid/);
  unchanged(f, () => bookOneWay(f, { passengers: [CHILD] }), /don't match the traveler counts/);
  unchanged(f, () => bookOneWay(f, { outbound: legArgs('2026-12-09', 'HWA 1034', 'extra_legroom') }), /is sold out on/);
  unchanged(f, () => bookOneWay(f, { outbound: legArgs('2026-12-09', 'HWA 9999') }), /isn't available on/);
  unchanged(f, () => bookOneWay(f, { outbound: legArgs('2026-11-18', 'HWA 2420') }), /already departed/);
  unchanged(f, () => bookOneWay(f, { payment_method: 'travel_credit' }), /no travel credit/);
  unchanged(f, () => f.call('heronwing.bookings.create', {
    trip_type: 'roundtrip', outbound: legArgs('2026-12-16', 'HWA 2420'), return_leg: legArgs('2026-12-09', 'HWA 2286', 'main', 'JFK', 'ATL'),
    adults: 1, children: 0, passengers: [ADULT], contact_email: 'casey@example.com', ...CARD,
  }), /return date can't be before/);
  unchanged(f, () => f.call('heronwing.bookings.cancel_preview', { booking_id: 'booking-99' }), /Reservation not found/);
});

test('completed trips cannot be cancelled or changed', () => {
  const f = fixture({ seed: 'credit' });
  const done = f.data.bookings.find(b => b.status === 'completed');
  unchanged(f, () => f.call('heronwing.bookings.cancel', { booking_id: done.id }), /already started or been flown/);
  unchanged(f, () => f.call('heronwing.bookings.change_options', { booking_id: done.id, segment_id: 'seg-1', new_date: '2026-12-16' }), /can't be changed/);
});

test('flight status reports schedule facts only and never invents live data', () => {
  const f = fixture();
  const found = f.call('heronwing.flights.status', { flight_number: 'HWA 2420', date: '2026-12-09' });
  assert.equal(found.found, true);
  assert.equal(found.flight_status, 'scheduled');
  assert.equal(found.terminal, null);
  assert.equal(found.gate, null);
  assert.equal(found.position, null);
  const leg = f.call('heronwing.flights.status', { flight_number: 'HWA 1008', date: '2026-12-09' });
  assert.equal(leg.flight_number, 'HWA 1008 + HWA 5507');
  assert.equal(f.call('heronwing.flights.status', { flight_number: 'HWA 2420', date: '2025-06-11' }).found, true, 'derived dates have schedule facts');
  const missing = f.call('heronwing.flights.status', { flight_number: 'HWA 9999', date: '2026-12-09' });
  assert.equal(missing.found, false);
  assert.equal(missing.flight_status, null);
});

test('seed validation rejects tampered state', () => {
  const f = fixture({ seed: 'frequent' });
  const cases = [
    [d => { d.account_id = 'unbound-account'; }, /binding/],
    [d => { d.account.miles_balance += 1; }, /sum to the account balances/],
    [d => { d.ledger[3].miles_change += 5; }, /running balance|sum/],
    [d => { d.bookings[0].segments[0].flight_number = 'HWA 9999'; }, /not in the schedule/],
    [d => { d.bookings[0].segments[0].adult_total_cents += 100; }, /not the schedule fare/],
    [d => { d.bookings[0].total_cents += 1; }, /do not match its segments/],
    [d => { d.bookings[0].created_at = '2026-12-05T10:00:00-05:00'; }, /after the current time/],
    [d => { d.bookings[0].status = 'cancelled'; }, /what was refunded/],
  ];
  for (const [change, pattern] of cases) {
    const bad = f.data;
    change(bad);
    assert.throws(() => plugin.validateSeed(f.ctx, bad), pattern);
  }
  const g = fixture();
  const active = bookOneWay(g);
  const bad = g.data;
  bad.bookings[0].status = 'completed';
  assert.throws(() => plugin.validateSeed(g.ctx, bad), /departed before the current time/);
  assert.ok(active.id);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'heronwing.other', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  bookOneWay(on);
  bookOneWay(off);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});

test('brand check: reference brand names appear only in source records and evidence; no dash characters in any package text', () => {
  const brand = [new RegExp('\\bdel' + 'ta\\b', 'i'), new RegExp('sky' + 'miles', 'i'), new RegExp('com' + 'fort\\+|com' + 'fort plus', 'i'), new RegExp('e' + 'credit', 'i'), new RegExp('medal' + 'lion', 'i'), new RegExp('\\bD' + 'L ?\\d')];
  const allowedLine = /"source_page": ?"https:\/\/www\./;
  const hits = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
      if (/\.(png|jpe?g)$/.test(e.name) || rel === 'dataset/history.json') continue;
      // Evidence may name the reference site it was compared with; contribution/dataset.json is checked below.
      const brandFree = !rel.startsWith('evidence/') && rel !== 'contribution/dataset.json';
      const text = fs.readFileSync(p, 'utf8');
      // Per-record provenance names the source page; strip it before checking.
      const lines = text.replace(/"source_page": ?"[^"]*"/g, '"source_page":""').split('\n');
      lines.forEach((line, i) => {
        if (brandFree && brand.some(b => b.test(line)) && !allowedLine.test(line)) hits.push(rel + ':' + (i + 1));
        if (/[\u2013\u2014]/.test(line)) hits.push(rel + ':' + (i + 1) + ' dash');
      });
    }
  })(ROOT);
  assert.deepEqual(hits, []);
  // In contribution/dataset.json the brand appears only in the source records and the brand mapping.
  const dataset = require('../contribution/dataset.json');
  assert.match(dataset.transformations[0], /^Brand mapping/);
  const outside = JSON.stringify({ ...dataset, sources: [], transformations: dataset.transformations.slice(1) });
  assert.ok(!brand.some(b => b.test(outside)));
});

test('coverage report is current: 395 real flights in the window, derived history to 2026-12-02, and the planned gaps', () => {
  const r = require('node:child_process').spawnSync(process.execPath, [path.join(ROOT, 'scripts/coverage.cjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/coverage.json'), 'utf8'));
  assert.equal(report.window.time_zone, 'America/New_York');
  assert.deepEqual([report.totals.real_flights, report.totals.real_flights_outside_window], [395, 36]);
  const [atl, jfk] = report.routes;
  assert.deepEqual([atl.totals.real.flights, atl.totals.synthetic.distinct_dates, jfk.totals.real.flights, jfk.totals.synthetic.distinct_dates], [353, 701, 42, 101]);
  assert.equal(atl.totals.synthetic.flights + jfk.totals.synthetic.flights, HIST.length);
  assert.deepEqual(report.gaps[0].dates, []);
  assert.deepEqual(report.gaps[1].dates, ['2026-12-30']);
  assert.ok(report.gaps[2].days_other_than_wednesday > 600);
});

test('web pages: declared on the shared Web Host and calling only the App MCP tools', () => {
  const gui = require('../contribution/gui.json');
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  for (const f of [web.page, web.controller, web.style, web.icon, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  const code = fs.readFileSync(path.join(ROOT, web.controller), 'utf8');
  const used = [...new Set([...code.matchAll(/T\('([a-z_.]+)'\)/g)].map(m => 'heronwing.' + m[1]))];
  const names = new Set(require('../tools.json').map(t => t.name));
  assert.deepEqual(used.filter(n => !names.has(n)), []);
  assert.equal(used.length, names.size, 'every tool has a page');
  assert.ok(!/fetch\((?!url)/.test(code) && !/https?:\/\//.test(code), 'no request other than the Host API');
  assert.ok(!/provenance|data_source|synthetic/.test(code.replace(/^\s*\/\/.*$/gm, '')), 'no data source label on pages');
  for (const r of gui.routes) assert.ok(code.includes("'#/" + r.path.slice(3).split('/')[0]) || r.path === '/#/', r.path);
});

require('./writes.cases.cjs');
require('./events.cases.cjs');

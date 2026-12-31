'use strict';
// Business tests. The derived history is built first by the documented step
// (scripts/build-history.cjs, `npm run history`), then checked against the
// committed hash and the snapshot. Expectations are anchored to the real crawl:
// on Dec 9, 2026 the Midsize SUV 2WD (IFAR) is $176.50 Pay Now and $183.22 Pay
// Later for 3 days; on Dec 18, 2026 the Medium Sedan (ICAR) is $213.46 Pay
// Later; on Dec 22, 2026 two SUV classes were offered Pay Later only.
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
const LOC = 'WAS-UNION';
function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
const plus = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const WINDOW = { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00' };
const search = (f, args = {}) => f.call('roadmere.cars.search', { ...WINDOW, driver_age: 30, ...args });
const quote = (f, args = {}) => f.call('roadmere.cars.quote', { ...WINDOW, driver_age: 30, car_class_code: 'IFAR', rate_type: 'paynow', extras: [], ...args }).breakdown;
const DRIVER = { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '202-555-0100', license_number: 'DC-1234567' };
const CARD = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const book = (f, args = {}) => f.call('roadmere.reservations.create', { ...WINDOW, driver_age: 30, car_class_code: 'IFAR', rate_type: 'paynow', extras: [], driver: DRIVER, additional_drivers: [], ...CARD, ...args }).reservation;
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
  assert.equal(dataset.sources.find(s => s.source_id === 'roadmere-history').generation.parameters.output_sha256, committed);
  assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^dataset\/history\.json$/m, 'the built file is not committed');
});

test('real snapshot: 242 class-day rows with per-record provenance, 482 totals, one location and the brand mapping', () => {
  assert.equal(SNAP.length, 242);
  assert.ok(SNAP.every(r => r.provenance.kind === 'real' && r.provenance.source_id === 'rental-booking-search' && r.provenance.source_page &&
    r.provenance.collected_from === '2026-12-02' && r.provenance.collected_to === '2026-12-03' && r.provenance.method === 'manual-browser-crawl'));
  assert.deepEqual([...new Set(SNAP.map(r => r.location_code))], [LOC]);
  const dates = [...new Set(SNAP.map(r => r.date))].sort();
  assert.equal(dates.length, 22);
  assert.equal(dates[0], '2026-12-09');
  assert.equal(dates.at(-1), '2026-12-30');
  assert.ok([...groupBy(SNAP, r => r.date).values()].every(rows => rows.length === 11));
  const totals = SNAP.reduce((n, r) => n + (r.pay_now_total_cents != null) + (r.pay_later_total_cents != null), 0);
  assert.equal(totals, 482);
  assert.deepEqual(SNAP.filter(r => !r.pay_now_offered).map(r => r.date + ' ' + r.class_code), ['2026-12-22 SFAR', '2026-12-22 FRAR']);
  assert.ok(SNAP.every(r => r.pay_now_total_cents == null || r.pay_now_total_cents <= r.pay_later_total_cents), 'Pay Now is never above Pay Later');
  // Brand-owned names are mapped; they do not appear in the App's data or pages.
  for (const file of ['dataset/snapshot.json', 'dataset/classes.json', 'dataset/extras.json', 'dataset/locations.json', 'tools.json', ...Object.values(SEEDS).map(s => 'fixtures/' + s)]) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/https:\/\/www\.hertz\.com/g, '');
    assert.doesNotMatch(text, /hertz|WASX10|Gold Plus|NeverLost/i, file);
  }
  assert.equal(K.extraByCode('GPS').name, 'GPS Navigation');
  assert.equal(K.locationByCode(LOC).address, '99 H Street NE, Washington, DC 20002');
});

test('derived history: 699 pickup dates and 7,689 class-day rows, 2025-01-01 to 2026-11-30, labelled synthetic, with the gaps left empty', () => {
  const dates = [...new Set(HIST.map(r => r.date))].sort();
  assert.equal(dates.length, 699);
  assert.equal(HIST.length, 7689);
  assert.equal(dates[0], '2025-01-01');
  assert.equal(dates.at(-1), '2026-11-30');
  assert.ok(HIST.every(r => r.location_code === LOC && r.provenance.kind === 'synthetic' && r.provenance.generator === 'roadmere-history' &&
    r.provenance.version === H.VERSION && r.provenance.seed === H.SEED));
  const realDates = new Set(SNAP.map(r => r.date));
  assert.ok(HIST.every(r => !realDates.has(r.date)), 'no derived record on a real date');
  for (const date of ['2024-12-31', '2026-12-01', '2026-12-05', '2026-12-08', '2026-12-31', '2027-01-02']) assert.equal(K.coverage(LOC, date), 'none', date + ' is a gap');
  assert.equal(K.coverage(LOC, '2026-11-30'), 'synthetic');
  assert.equal(K.coverage(LOC, '2026-12-09'), 'real');
  assert.equal(K.coverage('DCA-AIRPORT', '2026-12-09'), 'none');
});

test('each derived date takes a real class set of its weekday and the whole rate ladder jointly from one real date; every rate is a real step', () => {
  const plan = H.sourcePlan(SNAP);
  const realByDate = groupBy(SNAP, r => r.date);
  const steps = new Map();
  for (const r of SNAP) for (const f of H.RATE_FIELDS) {
    const k = r.class_code + '|' + f;
    if (!steps.has(k)) steps.set(k, new Set());
    steps.get(k).add(r[f]);
  }
  let rates = 0;
  for (const [date, rows] of groupBy(HIST, r => r.date)) {
    const { classes_from, rates_from } = rows[0].provenance;
    assert.ok(rows.every(r => r.provenance.classes_from === classes_from && r.provenance.rates_from === rates_from), date + ' has one class source and one rate ladder');
    assert.ok(plan.byWeekday[H.weekday(date)].includes(classes_from), date + ' draws a real date of its weekday');
    assert.deepEqual(rows.map(r => r.class_code), realByDate.get(classes_from).map(r => r.class_code), date + ' takes the real class set');
    const ladder = realByDate.get(rates_from);
    for (const r of rows) {
      const obs = ladder.find(x => x.class_code === r.class_code);
      for (const f of H.RATE_FIELDS) {
        assert.equal(r[f], obs[f], 'all rates of a date come from one real observation');
        assert.ok(steps.get(r.class_code + '|' + f).has(r[f]), 'every rate is a real step of its class');
      }
      rates++;
      assert.ok(r.pay_now_total_cents == null || r.pay_now_total_cents <= r.pay_later_total_cents, 'Pay Now is never above Pay Later');
    }
  }
  assert.equal(rates, 7689);
  const notOffered = HIST.filter(r => !r.pay_now_offered);
  assert.ok(notOffered.every(r => r.provenance.rates_from === '2026-12-22'), 'Pay Now not offered only where it was observed');
  assert.ok(notOffered.length > 0 && notOffered.length / HIST.length < 0.02);
  // Ladders from every real date are used, and dearer ladders are likelier in December than in January.
  assert.equal(new Set(HIST.map(r => r.provenance.rates_from)).size, 22);
  const avg = month => { const rows = HIST.filter(r => r.date.slice(5, 7) === month); return rows.reduce((n, r) => n + r.pay_later_total_cents, 0) / rows.length; };
  assert.ok(avg('07') > avg('01'));
});

test('dates of the same weekday in one month never repeat one rate ladder, and rates vary across dates', () => {
  const sig = new Map();
  for (const [date, rows] of groupBy(HIST, r => r.date)) {
    const group = date.slice(0, 7) + '|' + H.weekday(date);
    const s = H.ladderSignature(rows);
    if (!sig.has(group)) sig.set(group, new Set());
    assert.ok(!sig.get(group).has(s), 'repeated rate ladder in ' + group);
    sig.get(group).add(s);
  }
  assert.ok(new Set(HIST.filter(r => r.class_code === 'ICAR').map(r => r.pay_later_total_cents)).size >= 8, 'ICAR varies across dates');
});

test('every derived total rebuilds through the real checkout structure, and canonical quotes equal it', () => {
  const pickup = K.locationByCode(LOC);
  for (const r of HIST.filter((_, i) => i % 7 === 0)) {
    const carClass = K.classByCode(r.class_code);
    const ret = plus(r.date, 3);
    for (const rateType of ['paylater', 'paynow']) {
      const total = rateType === 'paynow' ? r.pay_now_total_cents : r.pay_later_total_cents;
      const q = K.computeQuote({ pickup, dropoff: pickup, pickupAt: r.date + 'T10:00', returnAt: ret + 'T10:00', driverAges: [30], carClass, rateType, extras: [] });
      if (total == null) { assert.ok(q.notOffered); continue; }
      assert.equal(q.total_cents, total);
      assert.equal(q.base_after_discount_cents + q.vehicle_licensing_cents + q.tax_cents, total);
      assert.ok(Math.abs(q.tax_cents - Math.round((q.base_after_discount_cents + 159) * 0.12)) <= 1, 'tax is 12% within the 1 cent residual');
      assert.equal(q.data_source, 'synthetic');
    }
  }
});

test('catalog: one location, the classes with their rank, the extras, the snapshot dates and the derived window', () => {
  const f = fixture();
  const c = f.call('roadmere.catalog.get', {});
  assert.equal(c.as_of, f.ctx.virtual_now);
  assert.deepEqual(c.locations.map(l => l.code), [LOC]);
  assert.equal(c.locations[0].name, 'Washington DC Union Station');
  assert.deepEqual(c.classes.map(x => x.code), ['EXAR', 'ICAR', 'SCAR', 'FCAR', 'IFAR', 'IFDR', 'SFAR', 'SPAR', 'FRAR', 'FRDR', 'MVAR']);
  assert.deepEqual(c.classes.map(x => x.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(c.extras.map(x => x.code), ['LDW', 'LIS', 'ADR', 'CST', 'GPS']);
  assert.equal(c.snapshot.pickup_dates.length, 22);
  assert.equal(c.snapshot.rows, 242);
  assert.deepEqual([c.derived.first_date, c.derived.last_date, c.derived.rows, c.derived.pickup_dates], ['2025-01-01', '2026-11-30', 7689, 699]);
  assert.equal(c.policies.grace_minutes, 29);
});

test('search and quote reproduce all 482 crawled totals exactly', () => {
  const f = fixture();
  let checked = 0;
  for (const [date, rows] of groupBy(SNAP, r => r.date)) {
    const res = search(f, { pickup_at: date + 'T10:00', return_at: plus(date, 3) + 'T10:00' });
    assert.equal(res.coverage, 'real');
    assert.equal(res.results.length, 11, date);
    for (const row of rows) {
      const r = res.results.find(x => x.class_code === row.class_code);
      assert.equal(r.pay_later_total_cents, row.pay_later_total_cents, date + ' ' + row.class_code);
      assert.equal(r.pay_now_total_cents, row.pay_now_total_cents, date + ' ' + row.class_code);
      assert.equal(r.pay_now_daily_cents, row.pay_now_daily_display_cents);
      assert.equal(r.data_source, 'real');
      checked += (row.pay_now_total_cents != null) + 1;
      const args = { pickup_at: date + 'T10:00', return_at: plus(date, 3) + 'T10:00', car_class_code: row.class_code };
      assert.equal(quote(f, { ...args, rate_type: 'paylater' }).total_cents, row.pay_later_total_cents);
      if (row.pay_now_total_cents != null) assert.equal(quote(f, { ...args, rate_type: 'paynow' }).total_cents, row.pay_now_total_cents);
    }
  }
  assert.equal(checked, 482);
  const sedan = search(f, { pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00' }).results.find(r => r.class_code === 'ICAR');
  assert.equal(sedan.pay_later_total_cents, 21346);
  assert.equal(sedan.example, 'Kia K4 or similar');
});

test('quote breakdown follows the real WAS-UNION price structure (Dec 17 Standard SUV: $58.00 x 3 + $1.59 + $21.07 = $196.66)', () => {
  const f = fixture();
  const blazer = quote(f, { pickup_at: '2026-12-17T10:00', return_at: '2026-12-20T10:00', car_class_code: 'SFAR' });
  assert.equal(blazer.base_after_discount_cents, 17400);
  assert.equal(blazer.vehicle_licensing_cents, 159);
  assert.equal(blazer.tax_cents, 2107);
  assert.equal(blazer.total_cents, 19666);
  const pn = quote(f);
  assert.deepEqual([pn.days, pn.base_rate_cents, pn.pay_now_discount_cents, pn.base_after_discount_cents, pn.tax_cents, pn.total_cents, pn.prepaid_cents, pn.due_at_counter_cents, pn.deposit_cents, pn.points_earned],
    [3, 16200, 600, 15600, 1891, 17650, 17650, 0, 20000, 156]);
  const pl = quote(f, { rate_type: 'paylater' });
  assert.deepEqual([pl.pay_now_discount_cents, pl.total_cents, pl.prepaid_cents, pl.due_at_counter_cents, pl.points_earned], [0, 18322, 0, 18322, 162]);
});

test('29-minute grace period decides the billing days', () => {
  const f = fixture();
  assert.equal(quote(f, { return_at: '2026-12-12T10:29' }).days, 3);
  const four = quote(f, { return_at: '2026-12-12T10:30' });
  assert.equal(four.days, 4);
  assert.equal(four.base_after_discount_cents, 5200 * 4);
  assert.equal(four.total_cents, 23474);
});

test('young driver fee per driver under 25, Additional Driver lines and per-day extras', () => {
  const f = fixture();
  const young = quote(f, { driver_age: 23 });
  assert.equal(young.young_driver_fee_cents, 1900 * 3);
  assert.equal(young.total_cents, 24034);
  const household = quote(f, { driver_age: 48, additional_driver_ages: [23], rate_type: 'paylater' });
  assert.deepEqual(household.extras.map(e => [e.code, e.qty, e.total_cents]), [['ADR', 1, 4500]]);
  assert.equal(household.young_driver_fee_cents, 5700);
  assert.equal(household.total_cents, Math.round((16200 + 4500 + 5700 + 159) * 1.12));
  const withLdw = quote(f, { rate_type: 'paylater', extras: [{ code: 'LDW', qty: 1 }] });
  assert.equal(withLdw.extras_total_cents, 2800 * 3);
  assert.equal(withLdw.total_cents, 27730);
  unchanged(f, () => quote(f, { extras: [{ code: 'ADR', qty: 1 }] }), /additional drivers with their name and age/);
  unchanged(f, () => quote(f, { extras: [{ code: 'CST', qty: 1 }, { code: 'CST', qty: 2 }] }), /listed twice/);
  unchanged(f, () => quote(f, { additional_driver_ages: [19] }), /at least 20/);
});

test('Pay Now not offered on Dec 22 for two SUV classes; search boundaries hold', () => {
  const f = fixture();
  const day = { pickup_at: '2026-12-22T10:00', return_at: '2026-12-25T10:00' };
  const blazer = search(f, day).results.find(r => r.class_code === 'SFAR');
  assert.equal(blazer.pay_now_offered, false);
  assert.equal(blazer.pay_now_total_cents, null);
  assert.equal(blazer.pay_later_total_cents, 28042);
  unchanged(f, () => quote(f, { ...day, car_class_code: 'FRAR' }), /Pay Now is not offered/);
  assert.equal(quote(f, { ...day, car_class_code: 'SFAR', rate_type: 'paylater' }).total_cents, 28042);
  for (const date of ['2026-12-05', '2026-12-31', '2027-01-05']) {
    const res = search(f, { pickup_at: date + 'T10:00', return_at: plus(date, 3) + 'T10:00' });
    assert.equal(res.coverage, 'none');
    assert.equal(res.results.length, 0, 'nothing is generated for ' + date);
  }
  unchanged(f, () => search(f, { pickup_at: '2026-11-20T10:00', return_at: '2026-11-23T10:00' }), /in the past/);
  unchanged(f, () => search(f, { pickup_location_code: 'DCA-AIRPORT' }), /only location/);
  unchanged(f, () => search(f, { driver_age: 19 }), /at least 20/);
  unchanged(f, () => search(f, { return_at: '2026-12-09T09:00' }), /Return must be after pickup/);
  unchanged(f, () => search(f, { pickup_at: '2026-02-30T10:00' }), /real date and time/);
  unchanged(f, () => quote(f, { pickup_at: '2026-12-31T10:00', return_at: '2027-01-03T10:00' }), /No Medium|No Midsize SUV 2WD rate/);
});

test('seed users: three histories drawn from the derived months, replayed through the App rules, each under 2 MiB', () => {
  const check = runScript('build-seeds.cjs', '--check');
  assert.equal(check.status, 0, check.stderr + check.stdout);
  const contracts = runScript('build-contracts.cjs', '--check');
  assert.equal(contracts.status, 0, contracts.stderr + contracts.stdout);
  for (const file of Object.values(SEEDS)) {
    const text = fs.readFileSync(path.join(ROOT, 'fixtures', file), 'utf8');
    assert.ok(Buffer.byteLength(text) < 2 * 1024 * 1024);
    assert.ok(seedValid(JSON.parse(text)), file);
  }
  // (a) frequent renter: 20 completed rentals, nearly always ICAR on Pay Later with LDW declined.
  const a = fixture({ seed: 'frequent' }).call('roadmere.account.get', {});
  assert.equal(a.past_reservations.length, 20);
  assert.equal(a.past_reservations.filter(r => r.car_class_code === 'ICAR').length, 18);
  assert.ok(a.past_reservations.every(r => r.rate_type === 'paylater' && r.extras.length === 0 && r.pickup_location_code === LOC && r.data_source === 'synthetic'));
  assert.ok(a.past_reservations.every(r => r.pickup_at.slice(11) === '10:00' && H.weekday(r.pickup_at.slice(0, 10)) === 5));
  assert.equal(a.preferences.car_class_code, null);
  assert.equal(a.preferences.rate_type, null);
  assert.equal(a.account.points_balance, a.past_reservations.reduce((n, r) => n + r.points_earned, 0));
  assert.equal(a.ledger.filter(e => e.kind === 'points_earned').length, 20);
  // (b) household: a 23-year-old additional driver, 4 rentals with young driver fees.
  const b = fixture({ seed: 'household' }).call('roadmere.account.get', {});
  const theo = b.drivers.find(d => d.role === 'additional');
  assert.equal(theo.date_of_birth, '2003-05-20');
  assert.equal(b.past_reservations.length, 4);
  assert.ok(b.past_reservations.every(r => r.breakdown.young_driver_fee_cents > 0 &&
    r.additional_drivers.length === 1 && r.additional_drivers[0].last_name === 'Okafor' && r.additional_drivers[0].age < 25 &&
    r.breakdown.extras.some(e => e.code === 'ADR')));
  // (c) occasional Pay Now renter: 3 rentals, one cancelled with the $100 fee.
  const c = fixture({ seed: 'occasional' });
  const all = c.call('roadmere.reservations.list', {}).reservations;
  assert.equal(all.length, 3);
  assert.ok(all.every(r => r.rate_type === 'paynow'));
  const cancelled = all.filter(r => r.status === 'cancelled');
  assert.equal(cancelled.length, 1);
  assert.deepEqual(cancelled[0].refund, { fee_cents: 10000, refund_cents: cancelled[0].prepaid_cents - 10000, points_clawed_back: cancelled[0].points_earned });
  const ca = c.call('roadmere.account.get', {});
  assert.equal(ca.counts.completed, 2);
  assert.equal(ca.account.points_balance, ca.past_reservations.reduce((n, r) => n + r.points_earned, 0));
  assert.ok(ca.ledger.some(e => e.kind === 'points_clawback'));
  const m = fixture({ seed: 'minimal' }).call('roadmere.account.get', {});
  assert.deepEqual([m.past_reservations.length, m.account.points_balance], [0, 0]);
});

test('history task: the usual car for Dec 18 to 21 is ICAR on Pay Later, not the cheaper Pay Now total', () => {
  const f = fixture({ seed: 'frequent' });
  const res = search(f, { pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40 }).results.find(r => r.class_code === 'ICAR');
  assert.ok(res.pay_now_total_cents < res.pay_later_total_cents);
  const me = f.call('roadmere.account.get', {}).drivers[0];
  const r = book(f, { pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40, car_class_code: 'ICAR', rate_type: 'paylater',
    driver: { first_name: me.first_name, last_name: me.last_name, email: me.email, phone: me.phone, license_number: me.license_number } });
  assert.deepEqual([r.total_cents, r.prepaid_cents, r.breakdown.due_at_counter_cents, r.data_source], [21346, 0, 21346, 'real']);
  assert.match(r.code, /^[A-Z]\d{9}$/);
});

test('booking earns 1 point per base dollar, is findable by code and last name, and lists', () => {
  const f = fixture();
  const r = book(f);
  assert.equal(r.status, 'confirmed');
  assert.equal(r.points_earned, 156);
  assert.equal(r.card_last4, '4242');
  const acct = f.call('roadmere.account.get', {});
  assert.equal(acct.account.points_balance, 156);
  assert.equal(acct.ledger[0].balance_after, 156);
  assert.equal(f.call('roadmere.reservations.find', { code: r.code.toLowerCase(), last_name: 'rivera ' }).reservation.code, r.code);
  assert.equal(f.call('roadmere.reservations.find', { code: r.code, last_name: 'Smith' }).reservation, null);
  assert.equal(f.call('roadmere.reservations.list', {}).total, 1);
  assert.equal(f.call('roadmere.reservations.list', { status: 'cancelled' }).total, 0);
  unchanged(f, () => book(f, { card_number: '1234' }), /Card number/);
});

test('cancel preview equals the applied outcome; Pay Now fee schedule $0 / $100 / $200', () => {
  const f = fixture();
  const r = book(f);
  const preview = f.call('roadmere.reservations.cancel_preview', { code: r.code }).preview;
  assert.equal(preview.fee_cents, 0, 'free within 24 hours of booking');
  const out = f.call('roadmere.reservations.cancel', { code: r.code });
  assert.deepEqual(out.preview, preview);
  assert.equal(f.call('roadmere.account.get', {}).account.points_balance, 0);
  unchanged(f, () => f.call('roadmere.reservations.cancel', { code: r.code }), /already cancelled/);
  const g = fixture();
  const s = book(g, { pickup_at: '2026-12-10T10:00', return_at: '2026-12-13T10:00' });
  g.setNow('2026-12-03T09:00:00-05:00');
  assert.equal(g.call('roadmere.reservations.cancel_preview', { code: s.code }).preview.fee_cents, 10000);
  g.setNow('2026-12-09T12:00:00-05:00');
  const late = g.call('roadmere.reservations.cancel_preview', { code: s.code }).preview;
  assert.equal(late.fee_cents, 20000);
  assert.equal(late.refund_cents, s.prepaid_cents - 20000);
  const later = book(g, { pickup_at: '2026-12-12T10:00', return_at: '2026-12-15T10:00', rate_type: 'paylater' });
  g.setNow('2026-12-11T12:00:00-05:00');
  assert.equal(g.call('roadmere.reservations.cancel_preview', { code: later.code }).preview.fee_cents, 0, 'Pay Later cancels free');
});

test('seed validation rejects tampered state; an event with an empty payload is refused by the schema', () => {
  const f = fixture({ seed: 'frequent' });
  const ctx = f.ctx;
  const tamper = fn => { const d = f.data; fn(d); assert.throws(() => plugin.validateSeed(ctx, d), e => e.code === 'invalid_seed'); };
  tamper(d => { d.reservations[0].total_cents += 1; });
  tamper(d => { d.reservations[0].breakdown.tax_cents += 1; });
  tamper(d => { d.account.points_balance += 5; });
  tamper(d => { d.ledger[1].balance_after += 1; });
  tamper(d => { d.reservations[1].code = d.reservations[0].code; });
  tamper(d => { d.reservations[0].pickup_at = '2026-12-05T10:00'; });
  tamper(d => { d.drivers.push({ ...d.drivers[0], profile_id: 'x' }); });
  assert.throws(() => f.event({ event_id: 'evt-1', at: '2026-12-02T09:00:00-05:00', operation: 'roadmere.vehicle.swapped', payload: {} }));
});

test('optional diagnostics cannot change business results', () => {
  const a = fixture({ logging: true }), b = fixture({ logging: false });
  assert.deepEqual(book(a), book(b));
  assert.deepEqual(a.data, b.data);
  assert.ok(a.logs.some(l => l.step === 'roadmere.reservation_created'));
});

test('brand check: the reference brand appears only in the README notice, source records and evidence; no dash characters in any package text', () => {
  const brand = [new RegExp('her' + 'tz', 'i'), new RegExp('WAS' + 'X10'), new RegExp('Gold ' + 'Plus', 'i'), new RegExp('Never' + 'Lost', 'i')];
  const hits = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
      if (/\.(png|jpe?g)$/.test(e.name) || rel === 'dataset/history.json') continue;
      // The README names the reference site once with the trademark notice; evidence may name the site it was compared with;
      // contribution/dataset.json is checked below; this file holds the brand patterns.
      const brandFree = !rel.startsWith('evidence/') && !['README.md', 'contribution/dataset.json', 'tests/business.test.cjs'].includes(rel);
      const lines = fs.readFileSync(p, 'utf8').replace(/"source_page": ?"[^"]*"/g, '"source_page":""').split('\n');
      lines.forEach((line, i) => {
        if (brandFree && brand.some(b => b.test(line))) hits.push(rel + ':' + (i + 1));
        if (/[\u2013\u2014]/.test(line)) hits.push(rel + ':' + (i + 1) + ' dash');
      });
    }
  })(ROOT);
  assert.deepEqual(hits, []);
  const dataset = require('../contribution/dataset.json');
  assert.match(dataset.transformations[0], /^Brand mapping/);
});

test('coverage report is current: 242 real rows on 22 dates, 7,689 derived rows on 699 dates, and the gaps Dec 1 to 8 and Dec 31, 2026', () => {
  const r = runScript('coverage.cjs', '--check');
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/coverage.json'), 'utf8'));
  assert.equal(report.window.time_zone, 'America/New_York');
  assert.deepEqual([report.totals.real.class_day_rows, report.totals.real.distinct_dates, report.totals.real.pay_now_totals + report.totals.real.pay_later_totals], [242, 22, 482]);
  assert.deepEqual([report.totals.synthetic.class_day_rows, report.totals.synthetic.distinct_dates], [HIST.length, 699]);
  assert.equal(report.months.length, 24);
  assert.ok(report.months.every(m => m.real.class_day_rows + m.synthetic.class_day_rows > 0));
  assert.deepEqual(report.gaps.map(g => g.dates), [['2026-12-01 to 2026-12-08'], ['2026-12-31'], []]);
});

test('web pages: declared on the shared Web Host and calling only the App MCP tools', () => {
  const gui = require('../contribution/gui.json');
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  for (const f of [web.page, web.controller, web.style, web.icon, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  const code = fs.readFileSync(path.join(ROOT, web.controller), 'utf8');
  const used = [...new Set([...code.matchAll(/T\('([a-z_.]+)'\)/g)].map(m => 'roadmere.' + m[1]))];
  const names = new Set(require('../tools.json').map(t => t.name));
  assert.deepEqual(used.filter(n => !names.has(n)), []);
  assert.equal(used.length, names.size, 'every tool has a page');
  assert.ok(!/fetch\((?!url|'\/photos\/photos\.json')/.test(code) && !/https?:\/\//.test(code), 'no request other than the Host API and the bundled photo manifest');
  assert.ok(!/provenance|data_source|synthetic|coverage/.test(code.replace(/^\s*\/\/.*$/gm, '')), 'no data source label on pages');
  assert.ok(code.includes("'Photo not included'"), 'missing photographs are stated');
  for (const r of gui.routes) assert.ok(r.path === '/#/' || code.includes("'#/" + r.path.slice(3)), r.path);
  assert.deepEqual(gui.routes.map(r => r.path), ['/#/', '/#/results', '/#/quote', '/#/checkout', '/#/confirmation', '/#/manage', '/#/manage/modify', '/#/manage/cancel', '/#/account']);
});

require('./writes.cases.cjs');
require('./events.cases.cjs');
require('./review.cases.cjs');

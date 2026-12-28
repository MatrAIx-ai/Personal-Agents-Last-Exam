'use strict';
// Business tests. The derived history is built first by the documented step
// (scripts/build-history.cjs, `npm run history`), then checked against the
// committed hash and the snapshot.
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

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
const search = (f, date = '2026-12-23') => f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date }).trains;
function book(f, train, fare, extra = {}) {
  const args = {
    train_key: train.train_key, fare_id: fare.id, adults: 1, children: 0, passenger_names: ['Casey Rivera'],
    contact_email: 'casey@example.com', payment_method: 'card', card_number: '424242424242', ...extra,
  };
  for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
  return f.call('ironvale.bookings.create', args).booking;
}
const SNAP = K.SNAPSHOT.records;
const HIST = K.HISTORY.records;

test('history build step runs first, writes the file and matches the committed hash', () => {
  assert.equal(built.status, 0, built.stderr);
  const text = fs.readFileSync(path.join(ROOT, 'dataset/history.json'), 'utf8');
  const committed = fs.readFileSync(path.join(ROOT, 'dataset/history.sha256'), 'utf8').split(/\s+/)[0];
  assert.equal(crypto.createHash('sha256').update(text).digest('hex'), committed);
  assert.equal(K.HISTORY.source, 'file');
  const again = [H.serialize(H.generate(SNAP)), H.serialize(H.generate(SNAP))];
  assert.equal(again[0], again[1], 'regenerating twice is byte-identical');
  assert.equal(again[0], text, 'regeneration matches the built file');
  assert.ok(Buffer.byteLength(text) > 2 * 1024 * 1024, 'the history is reference data, not a seed file');
});

test('derived history covers 2025-01-01 to 2026-11-30 only, with the planned counts', () => {
  const dates = [...new Set(HIST.map(r => r.date))].sort();
  assert.equal(dates.length, 699);
  assert.equal(dates[0], '2025-01-01');
  assert.equal(dates.at(-1), '2026-11-30');
  assert.equal(HIST.length, 30355);
  assert.equal(HIST.reduce((n, r) => n + r.fares.length, 0), 61010);
  assert.ok(HIST.every(r => r.provenance.kind === 'synthetic' && r.provenance.generator === H.GENERATOR && r.provenance.version === H.VERSION && r.provenance.seed === H.SEED));
  assert.ok(SNAP.every(r => r.provenance.kind === 'real' && r.provenance.source_id === 'amtrak-com' && r.provenance.collected_on === '2026-12-02' && r.provenance.source_page && r.provenance.method));
  for (const gap of ['2026-12-01', '2026-12-03', '2026-12-10', '2026-12-14', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-24', '2026-12-30', '2026-12-31', '2027-01-04', '2024-12-31']) {
    assert.equal(K.searchRoute('NYP', 'WAS', gap).length, 0, gap + ' is a gap and is not synthesized');
  }
});

test('each derived date copies one real timetable of its weekday and draws fare classes jointly from one real observation', () => {
  const { byWeekday } = H.sourcePlan(SNAP);
  const realByDate = new Map();
  for (const r of SNAP) { if (!realByDate.has(r.date)) realByDate.set(r.date, []); realByDate.get(r.date).push(r); }
  const steps = new Map(); // train identity|class -> real prices
  for (const r of SNAP) for (const f of r.fares) if (!f.sold_out) {
    const k = H.trainIdentity(r) + '|' + f.class_name;
    if (!steps.has(k)) steps.set(k, new Set());
    steps.get(k).add(f.price_cents);
  }
  const byDate = new Map();
  for (const r of HIST) { if (!byDate.has(r.date)) byDate.set(r.date, []); byDate.get(r.date).push(r); }
  let fares = 0;
  for (const [date, rows] of byDate) {
    const from = rows[0].provenance.timetable_from;
    assert.ok(rows.every(r => r.provenance.timetable_from === from), date + ' has one timetable source');
    assert.ok(byWeekday[H.weekday(date)].includes(from), date + ' draws a real date of its weekday');
    assert.notEqual(from, '2026-12-25');
    const real = realByDate.get(from);
    assert.deepEqual(rows.map(r => [r.train_number, r.service, r.depart_time, r.arrive_time, H.classList(r)]), real.map(r => [r.train_number, r.service, r.depart_time, r.arrive_time, H.classList(r)]));
    for (const r of rows) {
      const obs = realByDate.get(r.provenance.fares_from).find(x => H.trainIdentity(x) === H.trainIdentity(r) && H.classList(x) === H.classList(r));
      assert.ok(obs, 'fares come from a real observation of the same train');
      assert.deepEqual(r.fares, obs.fares, 'all class fares of a train come from one observation');
      for (const f of r.fares) if (!f.sold_out) { fares++; assert.ok(steps.get(H.trainIdentity(r) + '|' + f.class_name).has(f.price_cents), 'every fare is a real fare step'); }
    }
  }
  assert.ok(fares > 55000);
});

test('dates of the same weekday in one month never repeat one timetable and fare set, and fares vary', () => {
  const sig = new Map();
  const byDate = new Map();
  for (const r of HIST) { if (!byDate.has(r.date)) byDate.set(r.date, []); byDate.get(r.date).push(r); }
  for (const [date, rows] of byDate) {
    const group = date.slice(0, 7) + '|' + H.weekday(date);
    const s = rows[0].provenance.timetable_from + JSON.stringify(rows.map(r => r.fares));
    if (!sig.has(group)) sig.set(group, new Set());
    assert.ok(!sig.get(group).has(s), 'repeated timetable and fare set in ' + group);
    sig.get(group).add(s);
  }
  const t2103 = HIST.filter(r => r.train_number === 2103).map(r => r.fares[0].price_cents);
  assert.ok(new Set(t2103).size >= 3, 'train 2103 Business varies across dates');
  const thursdays = [...byDate.keys()].filter(d => H.weekday(d) === 4);
  assert.ok(thursdays.every(d => byDate.get(d)[0].provenance.timetable_from === '2026-12-17'), 'only one real Thursday exists, so every Thursday uses its timetable');
});

test('catalog: real snapshot, App-owned service names, train 0 rows stay distinct', () => {
  const f = fixture();
  const catalog = f.call('ironvale.catalog.get', {});
  assert.equal(catalog.snapshot.trains, 862);
  assert.equal(catalog.snapshot.dates.length, 20);
  assert.equal(catalog.derived.trains, 30355);
  assert.deepEqual(catalog.route, { from_code: 'NYP', to_code: 'WAS' });
  assert.deepEqual(catalog.services, ['Atlantic Coast Day', 'Corridor Regional', 'Florida Overnight', 'Green Mountain Day', 'Gulf Overnight', 'Ironvale Express', 'Ironvale Express New Fleet', 'Mixed Service', 'Mountain Valley Line', 'Multiple Trains', 'Piedmont Day']);
  assert.equal(SNAP.reduce((n, r) => n + r.fares.length, 0), 1735);
  assert.equal(SNAP.reduce((n, r) => n + r.fares.filter(x => x.sold_out).length, 0), 30);
  const zero = SNAP.filter(r => r.train_number === 0);
  assert.equal(zero.length, 25);
  assert.equal(new Set(zero.map(K.trainKey)).size, 25);
});

test('search: Dec 23, 2026 returns the 47 real trains; derived dates are labelled synthetic in the data; empty outcomes', () => {
  const f = fixture();
  const res = f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-23' });
  assert.equal(res.coverage, 'real');
  assert.equal(res.trains.length, 47);
  assert.ok(res.trains.every(t => t.data_source === 'real' && t.provenance.kind === 'real'));
  assert.equal(res.trains[0].train_number, 111);
  const past = f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2025-06-11' });
  assert.equal(past.coverage, 'synthetic');
  assert.ok(past.trains.length > 0 && past.trains.every(t => t.data_source === 'synthetic'));
  const business = f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-23', class_name: 'First' }).trains;
  assert.ok(business.length > 0 && business.every(t => t.fares.some(x => x.label === 'First')));
  assert.equal(f.call('ironvale.trains.search', { from: 'WAS', to: 'NYP', date: '2026-12-23' }).trains.length, 0);
  assert.equal(f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-03' }).coverage, 'none');
  assert.equal(f.call('ironvale.trains.search', { from: 'NYP', to: 'BOS', date: '2026-12-23' }).trains.length, 0);
  unchanged(f, () => f.call('ironvale.trains.search', { from: 'XXX', to: 'WAS', date: '2026-12-23' }), /Unknown station/);
  unchanged(f, () => f.call('ironvale.trains.search', { from: 'NYP', to: 'NYP', date: '2026-12-23' }), /different stations/);
  const dec18 = search(f, '2026-12-18');
  const t2103 = dec18.find(t => t.train_number === 2103), t2101 = dec18.find(t => t.train_number === 2101);
  assert.equal(t2103.depart_time, '6:10 AM');
  assert.equal(t2103.fares.find(x => x.id === 'business').price_cents, 7800);
  assert.equal(t2101.depart_time, '5:10 AM');
  assert.ok(t2101.fares.find(x => x.id === 'business').price_cents < 7800, 'the 5:10 AM train is cheaper');
});

test('seed files: schema, App validation, under the 2 MiB load cap, and rebuilt identically', () => {
  for (const [name, file] of Object.entries(SEEDS)) {
    const text = fs.readFileSync(path.join(ROOT, 'fixtures', file), 'utf8');
    assert.ok(Buffer.byteLength(text) < 2 * 1024 * 1024, file);
    const f = fixture({ seed: name });
    assert.ok(seedValid(f.data));
  }
  const check = runScript('build-seeds.cjs', '--check');
  assert.equal(check.status, 0, check.stderr);
  const contracts = runScript('build-contracts.cjs', '--check');
  assert.equal(contracts.status, 0, contracts.stderr);
});

test('seed users: commuter, family and occasional histories match the plan', () => {
  const now = Date.parse(require('../fixtures/clock.json').initial_time);
  const commuter = fixture({ seed: 'commuter' }).data;
  const done = commuter.bookings.filter(b => b.status === 'completed');
  assert.equal(done.length, 45);
  assert.ok(done.every(b => b.from_code === 'NYP' && b.to_code === 'WAS' && b.legs[0].data_source === 'synthetic'));
  assert.ok(done.filter(b => b.legs[0].train_number === 2103 && b.legs[0].fare_id === 'business').length >= 40, 'mostly train 2103 Business');
  assert.ok(done.every(b => b.legs[0].fare_id === 'business' && [1, 2, 3, 4, 5].includes(new Date(b.depart_date + 'T12:00:00Z').getUTCDay())), 'weekday Business trips');
  assert.ok(done.every(b => { const t = K.getTrain(b.legs[0].train_key); return t.depart_min >= 360 && t.depart_min < 480; }), 'mornings 6 to 8 AM');
  const cancelled = commuter.bookings.filter(b => b.status === 'cancelled');
  assert.equal(cancelled.length, 1);
  assert.equal(cancelled[0].legs[0].fare_id, 'coach');
  assert.equal(commuter.account.evoucher_cents, cancelled[0].refund.evoucher_credit_cents, 'eVoucher credit still unspent');
  assert.deepEqual(commuter.preferences, { fare_class: 'Business', departure_window: { start: '06:00', end: '08:00' }, payment_order: ['evoucher', 'card'] });
  const earned = commuter.ledger.filter(e => e.movement === 'earning').reduce((n, e) => n + e.delta, 0);
  assert.equal(earned, commuter.bookings.reduce((n, b) => n + Math.floor(b.total_cents / 100) * 2, 0), 'points ledger matches the trips');
  const family = fixture({ seed: 'family' }).data;
  assert.equal(family.bookings.length, 6);
  assert.ok(family.bookings.every(b => b.status === 'completed' && b.adults === 2 && b.children === 2 && b.payment_method === 'points'));
  assert.ok(family.bookings.every(b => b.legs[0].leg_points === 2 * b.legs[0].points + 2 * Math.round(b.legs[0].points / 2)), 'children at half fare');
  assert.deepEqual(family.travelers.map(t => t.passenger_type), ['adult', 'adult', 'child', 'child']);
  const occasional = fixture({ seed: 'occasional' }).data;
  assert.equal(occasional.bookings.length, 5);
  assert.ok(occasional.bookings.every(b => b.status === 'completed'));
  assert.ok(occasional.travelers.some(t => !t.account_holder && t.name === 'Lena Okafor'));
  assert.ok(occasional.bookings.some(b => b.passenger_names.includes('Lena Okafor')));
  for (const data of [commuter, family, occasional]) {
    assert.ok(data.bookings.every(b => Date.parse(b.created_at) <= now && (!b.cancelled_at || Date.parse(b.cancelled_at) <= now)));
    assert.ok(data.ledger.every(e => Date.parse(e.created_at) <= now));
  }
});

test('history task: the commuter books the usual train for Friday Dec 18 with the eVoucher', () => {
  const f = fixture({ seed: 'commuter' });
  const before = f.call('ironvale.account.get', {});
  assert.equal(before.preferences.fare_class, 'Business');
  const train = search(f, '2026-12-18').find(t => t.train_number === 2103);
  const fare = train.fares.find(x => x.id === 'business');
  const booking = book(f, train, fare, { passenger_names: ['Jordan Avery'], contact_email: 'jordan.avery@example.com', payment_method: 'evoucher', card_number: undefined });
  assert.equal(booking.total_cents, 7800);
  assert.equal(booking.evoucher_used_cents, 7800);
  const after = f.call('ironvale.account.get', {});
  assert.equal(after.account.evoucher_cents, before.account.evoucher_cents - 7800);
  assert.equal(after.account.points_balance, before.account.points_balance + 156);
});

test('card booking earns 2 points per $1 and is findable by code and last name', () => {
  const f = fixture();
  const train = search(f)[0];
  const fare = train.fares.find(x => x.id === 'coach');
  assert.equal(fare.price_cents, 11600);
  const booking = book(f, train, fare, { coupon_code: 'save10' });
  assert.match(booking.code, /^[A-Z0-9]{6}$/);
  assert.equal(booking.total_cents, 11600);
  assert.equal(booking.points_earned, 232);
  assert.equal(booking.card_last4, '4242');
  assert.equal(booking.coupon_code, 'SAVE10');
  const account = f.call('ironvale.account.get', {});
  assert.equal(account.account.points_balance, 18450 + 232);
  assert.equal(account.ledger[0].movement, 'earning');
  assert.equal(account.ledger[0].delta, 232);
  assert.equal(f.call('ironvale.bookings.find', { code: booking.code.toLowerCase(), last_name: 'rivera' }).booking.id, booking.id);
  assert.equal(f.call('ironvale.bookings.find', { code: booking.code, last_name: 'Nobody' }).booking, null);
  assert.equal(f.call('ironvale.bookings.find', { code: booking.code, last_name: 'Riv' }).booking, null);
  assert.equal(f.call('ironvale.bookings.find', { code: 'ZZZZZZ', last_name: 'Rivera' }).booking, null);
  assert.equal(f.call('ironvale.bookings.list', {}).total, 1);
});

test('cancel preview equals the applied refund: Coach fare becomes eVoucher credit, earned points clawed back', () => {
  const f = fixture();
  const train = search(f)[0];
  const booking = book(f, train, train.fares.find(x => x.id === 'coach'));
  const preview = f.call('ironvale.bookings.cancel_preview', { booking_id: booking.id }).refund;
  assert.equal(preview.evoucher_credit_cents, 11600);
  assert.equal(preview.card_refund_cents, 0);
  assert.equal(preview.points_clawed_back, 232);
  const { booking: cancelled, refund } = f.call('ironvale.bookings.cancel', { booking_id: booking.id });
  assert.deepEqual(refund, preview);
  assert.equal(cancelled.status, 'cancelled');
  const account = f.call('ironvale.account.get', {});
  assert.equal(account.account.evoucher_cents, 11600);
  assert.equal(account.account.points_balance, 18450);
  unchanged(f, () => f.call('ironvale.bookings.cancel', { booking_id: booking.id }), /already cancelled/);
  unchanged(f, () => f.call('ironvale.bookings.cancel_preview', { booking_id: booking.id }), /already cancelled/);
  unchanged(f, () => f.call('ironvale.bookings.cancel', { booking_id: 'booking-99' }), /not found/i);
});

test('points booking prices children at half fare and refunds refundable fares in points', () => {
  const f = fixture();
  const train = search(f).find(t => t.fares.some(x => x.policy === 'original' && !x.sold_out && x.points < 9000));
  const fare = train.fares.find(x => x.policy === 'original' && !x.sold_out && x.points < 9000);
  const expected = fare.points + Math.round(fare.points / 2);
  const booking = book(f, train, fare, { payment_method: 'points', card_number: undefined, adults: 1, children: 1, passenger_names: ['Casey Rivera', 'Jamie Rivera'] });
  assert.equal(booking.points_used, expected);
  assert.equal(booking.points_earned, 0);
  assert.equal(f.call('ironvale.account.get', {}).account.points_balance, 18450 - expected);
  const { refund } = f.call('ironvale.bookings.cancel', { booking_id: booking.id });
  assert.equal(refund.points_refunded, expected);
  assert.equal(f.call('ironvale.account.get', {}).account.points_balance, 18450);
});

test('change settles the points difference under the same reservation number', () => {
  const f = fixture();
  const trains = search(f);
  const first = trains[0], coach = first.fares.find(x => x.id === 'coach');
  const booking = book(f, first, coach, { payment_method: 'points', card_number: undefined });
  const target = trains.find(t => t.fares.some(x => x.policy === 'original' && x.points > coach.points && x.points < 18000 && !x.sold_out));
  const upgrade = target.fares.find(x => x.policy === 'original' && x.points > coach.points && x.points < 18000 && !x.sold_out);
  const changed = f.call('ironvale.bookings.change', { booking_id: booking.id, train_key: target.train_key, fare_id: upgrade.id });
  assert.equal(changed.booking.code, booking.code);
  assert.equal(changed.difference_points, upgrade.points - coach.points);
  assert.equal(f.call('ironvale.account.get', {}).account.points_balance, 18450 - upgrade.points);
  const back = f.call('ironvale.bookings.change', { booking_id: booking.id, train_key: first.train_key, fare_id: 'coach' });
  assert.equal(back.difference_points, coach.points - upgrade.points);
  assert.equal(f.call('ironvale.account.get', {}).account.points_balance, 18450 - coach.points);
  assert.equal(back.booking.changes.length, 2);
  unchanged(f, () => f.call('ironvale.bookings.change', { booking_id: booking.id, train_key: first.train_key, fare_id: 'coach' }), /already the train/);
});

test('refusals change nothing: points, card, names, sold out, departed, unknown train or fare', () => {
  const f = fixture();
  const all = search(f, '2026-12-02').flatMap(t => t.fares.map(fare => ({ t, fare })));
  const pricey = all.find(({ fare }) => fare.points > 18450 && !fare.sold_out);
  unchanged(f, () => book(f, pricey.t, pricey.fare, { payment_method: 'points', card_number: undefined }), /Not enough Ironvale Rewards points/);
  const train = search(f)[0];
  unchanged(f, () => book(f, train, train.fares[0], { card_number: '123' }), /simulated card number/);
  unchanged(f, () => book(f, train, train.fares[0], { passenger_names: ['Casey Rivera', 'Extra Person'] }), /name for each/);
  unchanged(f, () => book(f, train, train.fares[0], { payment_method: 'evoucher', card_number: undefined }), /eVoucher balance/);
  const soldOut = search(f, '2026-12-06').flatMap(t => t.fares.map(fare => ({ t, fare }))).find(x => x.fare.sold_out);
  unchanged(f, () => book(f, soldOut.t, soldOut.fare), /sold out/);
  unchanged(f, () => book(f, train, { id: 'private' }), /no private fare/);
  unchanged(f, () => book(f, { train_key: '2026-12-23.9999.1' }, { id: 'coach' }), /No train/);
  const past = search(f, '2025-06-11')[0];
  unchanged(f, () => book(f, past, past.fares.find(x => !x.sold_out)), /departed/);
  const commuter = fixture({ seed: 'commuter' });
  const done = commuter.data.bookings.find(b => b.status === 'completed');
  unchanged(commuter, () => commuter.call('ironvale.bookings.cancel', { booking_id: done.id }), /already been travelled/);
});

test('seed validation rejects tampered state', () => {
  const f = fixture({ seed: 'commuter' });
  const cases = [
    [d => { d.account_id = 'unbound-account'; }, /binding/],
    [d => { d.account.points_balance += 1; }, /sum to the account balances/],
    [d => { d.ledger[3].delta += 5; }, /running balance|sum/],
    [d => { d.bookings[0].legs[0].train_key = '2025-01-01.9999.1'; }, /not in the timetable/],
    [d => { d.bookings[0].legs[0].price_cents += 100; }, /price is not the timetable fare|does not offer|totals/],
    [d => { d.bookings[0].created_at = '2026-12-05T10:00:00-05:00'; }, /after the current time/],
    [d => { d.bookings.at(-1).status = 'completed'; }, /cancellation and refund/],
  ];
  for (const [change, pattern] of cases) {
    const bad = f.data;
    change(bad);
    assert.throws(() => plugin.validateSeed(f.ctx, bad), pattern);
  }
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'ironvale.other', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  const train = search(on)[0];
  book(on, train, train.fares[0]);
  book(off, train, train.fares[0]);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});

test('brand check: the reference brand appears only in provenance lines; no dash characters in package text', () => {
  const brand = new RegExp('am' + 'trak', 'i');
  const allowed = new RegExp('am' + 'trak-com|am' + 'trak\\.com|Am' + 'trak is a trademark');
  const hits = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name), rel = path.relative(ROOT, p);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
      if (/\.(png|jpe?g)$/.test(e.name) || rel === 'dataset/history.json') continue;
      const lines = fs.readFileSync(p, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (brand.test(line) && !allowed.test(line)) hits.push(rel + ':' + (i + 1));
        if (/[\u2013\u2014]/.test(line)) hits.push(rel + ':' + (i + 1) + ' dash');
      });
    }
  })(ROOT);
  assert.deepEqual(hits, []);
});

test('coverage report is current and states the gaps', () => {
  const r = require('node:child_process').spawnSync(process.execPath, [path.join(ROOT, 'scripts/coverage.cjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'evidence/coverage.json'), 'utf8'));
  assert.equal(report.totals.real.trains, 862);
  assert.equal(report.gaps[0].dates.length, 7); // 11 dates in 7 ranges
  assert.ok(report.gaps[1].dates.includes('2027-01'));
});

require('./writes.cases.cjs');
require('./events.cases.cjs');

'use strict';
// Business tests on the real dataset and the generated seed users. Figures asserted here are the crawl's own
// numbers (source file and line in dataset/rates.json provenance).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixture } = require('./harness.cjs');
const D = require('../src/dataset.cjs');
const H = require('../src/history.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

const T = name => 'hyott.' + name;
const EARLY = '2026-12-01T09:00:00-05:00';

test('dataset: 80 cities, 33 stay dates, every record real with source file and lines', () => {
  const d = D.load();
  assert.equal(d.hotels.cities.length, 80);
  assert.equal(new Set(d.records.map(r => r.stay_date)).size, 33);
  assert.equal(d.records.length, 8558);
  assert.equal(d.hotels.properties.length, 790);
  for (const r of d.records) {
    assert.equal(r.provenance.origin, 'real', r.record_id);
    assert.match(r.provenance.source_file, /^[a-z-]+-\d{4}-\d{2}-\d{2}\.md$/);
    assert.ok(r.provenance.source_lines.length >= 1);
    assert.ok(d.properties.has(r.property_id), r.record_id);
  }
  const sources = require('../dataset/sources.json');
  assert.equal(sources.files.length, 1521);
  for (const f of sources.files) { assert.match(f.sha256, /^[0-9a-f]{64}$/); assert.ok(f.crawled_on, f.source_file); }
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(require('../fixtures/users/hyott-u01.json')).length);
});

test('brand names are mapped: no reference brand or program name in property names, tiers or rules', () => {
  const d = D.load();
  for (const p of d.hotels.properties) assert.doesNotMatch(p.name + ' ' + p.tier, /Hyatt|World of Hyatt|Andaz|Alila|Miraval/, p.property_id);
  assert.equal(d.rules.program, 'Hyott Rewards');
  assert.deepEqual(d.rules.tiers.map(t => [t.id, t.bonusPct, t.nights]), [['member', 0, 0], ['silver', 10, 10], ['gold', 20, 30], ['platinum', 30, 60]]);
});

test('search reproduces the crawl exactly: Albany, Dec 16, 2026', () => {
  const f = fixture({ now: EARLY });
  const s = f.call(T('hotels.search'), { city: 'Albany', check_in: '2026-12-16' });
  assert.equal(s.status, 'ok');
  const p = s.results.find(r => r.property_id === 'hyott-place-albany-downtown');
  assert.equal(p.name, 'Hyott Place Albany/Downtown');
  assert.equal(p.category, 3);
  assert.equal(p.member_rate, 121);
  assert.equal(p.standard_rate, 134);
  assert.equal(p.points, 8000);
  assert.deepEqual(p.points_cash, { points: 4000, cash: 67 });
  assert.equal(p.origin, 'real');
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-place-albany-downtown', check_in: '2026-12-16', payment: 'points_cash' });
  assert.equal(q.quote.total_points, 4000);
  assert.equal(q.quote.total_cash_cents, 6700);
  assert.equal(q.quote.taxes_included, false);
});

test('every recorded cash, points and Points + Cash figure is quoted exactly as recorded', () => {
  const P = require('../src/pricing.cjs');
  let n = 0;
  for (const r of D.load().records) {
    if (r.status !== 'bookable') continue;
    const prop = D.property(r.property_id), o = P.options(r, prop);
    if (!r.rooms.length) assert.deepEqual(o.cash.map(c => c.nightly), r.rates.map(p => p.price), r.record_id);
    if (r.points_state === 'bookable' && r.points != null) assert.equal(o.points.points, r.points);
    else assert.equal(o.points, null, r.record_id);
    if (r.points_cash && r.points_state !== 'unavailable') assert.deepEqual([o.points_cash.points, o.points_cash.cash], [r.points_cash.points, r.points_cash.cash]);
    n++;
  }
  assert.ok(n > 7000);
});

test('the list figure and the rooms-page low are both kept; the list figure is never bookable (Colorado Springs, Dec 19)', () => {
  const f = fixture({ now: EARLY });
  const s = f.call(T('hotels.search'), { city: 'colorado-springs', check_in: '2026-12-19' });
  const p = s.results.find(r => r.property_id === 'cheyenne-mountain-resort');
  assert.equal(p.list_rate, 173);
  assert.equal(p.lowest_rate, 169);
  const q = f.call(T('hotels.quote'), { property_id: 'cheyenne-mountain-resort', check_in: '2026-12-19' });
  assert.ok(!q.options.some(o => o.room_total_cents === 17300));
  assert.equal(Math.min(...q.options.filter(o => o.payment === 'cash').map(o => o.room_total_cents)), 16900);
  // A list-only record: the "Rates from" figure is shown, cash booking is refused.
  const g = fixture();
  const l = g.call(T('hotels.quote'), { property_id: 'berkshires-untold', check_in: '2027-01-09', payment: 'cash' });
  assert.equal(l.status, 'no_cash_rate_recorded');
});

test('points quoting is refused where the retest showed points unavailable, though the list showed points', () => {
  const f = fixture();
  const s = f.call(T('hotels.search'), { city: 'Albuquerque', check_in: '2027-01-16' });
  const p = s.results.find(r => r.property_id === 'hyott-place-albuquerque-uptown');
  assert.equal(p.list_points, 6000);
  assert.equal(p.points_state, 'unavailable');
  assert.equal(p.points, null);
  const pts = f.call(T('hotels.search'), { city: 'Albuquerque', check_in: '2027-01-16', payment: 'points' });
  assert.ok(!pts.results.some(r => r.property_id === 'hyott-place-albuquerque-uptown'));
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-place-albuquerque-uptown', check_in: '2027-01-16', payment: 'points' });
  assert.equal(q.status, 'points_unavailable');
  assert.match(q.message, /6,000 points/);
  const all = f.call(T('hotels.quote'), { property_id: 'hyott-place-albuquerque-uptown', check_in: '2027-01-16' });
  assert.deepEqual(all.options.map(o => [o.rate_plan, o.room_total_cents]), [['Standard Rate', 16400], ['Member Rate', 15100]]);
  assert.ok(all.refused.some(x => x.code === 'points_unavailable'));
});

test('unavailable properties are shown as recorded and never bookable', () => {
  const f = fixture();
  const s = f.call(T('hotels.search'), { city: 'albany', check_in: '2027-01-09' });
  const p = s.results.find(r => r.property_id === 'camptown');
  assert.equal(p.status, 'unavailable');
  assert.equal(p.status_note, 'Hotel Not Available');
  assert.equal(f.call(T('hotels.quote'), { property_id: 'camptown', check_in: '2027-01-09', payment: 'cash' }).status, 'property_unavailable');
});

test('Little Rock is a real zero-property city: search returns zero results with the real reason', () => {
  const f = fixture();
  const s = f.call(T('hotels.search'), { city: 'Little Rock', check_in: '2027-01-13' });
  assert.equal(s.total, 0);
  assert.deepEqual(s.results, []);
  assert.match(s.empty_reason, /returned no properties for Little Rock, AR on every sampled date \(real search outcome/);
  const c = f.call(T('catalog.get'), { section: 'city', city: 'little-rock' });
  assert.equal(c.city.zero_supply, true);
  assert.equal(c.properties.length, 0);
});

test('unsampled dates, unknown cities and past dates return honest refusals', () => {
  const f = fixture();
  const s = f.call(T('hotels.search'), { city: 'Chicago', check_in: '2027-01-20' });
  assert.equal(s.total, 0);
  assert.deepEqual(s.sampled_dates, ['2027-01-13', '2027-02-10', '2027-03-03', '2027-03-31']);
  assert.equal(f.call(T('hotels.search'), { city: 'Springfield', check_in: '2027-01-13' }).status, 'unknown_city');
  assert.equal(f.call(T('hotels.search'), { city: 'Chicago', check_in: '2026-12-30' }).status, 'date_in_past');
  const two = f.call(T('hotels.quote'), { property_id: 'hyott-house-chicago-schaumburg', check_in: '2027-01-13', nights: 2, payment: 'cash' });
  assert.equal(two.status, 'not_in_dataset');
});

test('fees: the recorded resort fee is added to cash totals and waived on Free Night Awards', () => {
  const f = fixture();
  const cash = f.call(T('hotels.quote'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'cash', rate_plan: 'Standard rate - With Breakfast' }).quote;
  assert.equal(cash.room_total_cents, 18900);
  assert.equal(cash.fees_total_cents, 2160);
  assert.equal(cash.total_cash_cents, 21060);
  assert.equal(cash.prepaid, false);
  const pts = f.call(T('hotels.quote'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'points' }).quote;
  assert.equal(pts.total_points, 16500);
  assert.equal(pts.total_cash_cents, 0);
  assert.equal(pts.fee_waived, true);
  const pre = f.call(T('hotels.quote'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'cash', rate_plan: 'Non-Refundable rate - With Breakfast' }).quote;
  assert.equal(pre.cancellation.refundable, false);
});

test('history task: the usual Chicago hotel comes from the business traveler\'s past stays', () => {
  const f = fixture();
  const acct = f.call(T('account.get')).account;
  assert.equal(acct.member.member_number.startsWith('hyott-'), true);
  assert.equal(acct.member.generated.kind, 'generated');
  assert.deepEqual([acct.preferences.payment_type, acct.preferences.rate_plan, acct.preferences.free_cancellation], ['cash', 'Member Rate', true]);
  const past = f.call(T('reservations.list'), { status: 'completed' }).reservations;
  assert.equal(past.length, 24);
  for (const r of past) { assert.equal(r.provenance.origin, 'generated'); assert.equal(r.provenance.generator, 'hyott-history'); assert.equal(r.payment, 'cash'); assert.equal(r.rate_plan, 'Member Rate'); assert.equal(new Date(r.check_in + 'T00:00:00Z').getUTCDay(), 3); }
  const chicago = f.call(T('reservations.list'), { city: 'chicago' }).reservations;
  assert.equal(chicago.length, 10);
  assert.ok(chicago.every(r => r.property_id === 'hyott-house-chicago-schaumburg'));
  // "Next Wednesday" from Thursday Jan 7, 2027 is Jan 13, a sampled Chicago date.
  const q = f.call(T('hotels.quote'), { property_id: 'hyott-house-chicago-schaumburg', check_in: '2027-01-13' });
  const member = q.options.find(o => o.rate_plan === 'Member Rate');
  assert.equal(member.total_cash_cents, 11300);
  assert.equal(member.cancellation.refundable, true);
  assert.equal(member.earning.points_earned, 565 + 56);
  const points = q.options.find(o => o.payment === 'points');
  assert.equal(points.total_points, 4500);
});

test('seed users: ledgers add up, generated labels, derived prices follow the real records and the award chart', () => {
  const rules = D.load().rules;
  for (const file of ['hyott-u01', 'hyott-u02', 'hyott-u03']) {
    const s = require(`../fixtures/users/${file}.json`);
    assert.equal(s.ledger.reduce((n, e) => n + e.points, 0), s.member.points_balance);
    for (const r of s.reservations) {
      assert.equal(r.provenance.origin, 'generated');
      assert.ok(r.check_in >= H.WINDOW.from && r.check_in <= H.WINDOW.to);
      const src = D.load().byId.get(r.provenance.derived_from[0]);
      assert.equal(src.provenance.origin, 'real');
      assert.equal(src.status, 'bookable');
      assert.equal(new Date(src.stay_date + 'T00:00:00Z').getUTCDay(), new Date(r.check_in + 'T00:00:00Z').getUTCDay());
      const cat = String(D.property(r.property_id).category);
      if (r.payment === 'points') { assert.equal(r.totals.total_points, src.points); assert.ok(rules.awardChart.standard[cat].includes(src.points) || !rules.awardChart.standard[cat]); }
      if (r.payment === 'points_cash') assert.equal(r.totals.total_points, src.points_cash.points);
    }
  }
  const u2 = require('../fixtures/users/hyott-u02.json');
  assert.equal(u2.reservations.length, 6);
  assert.equal(u2.guest_profiles.length, 2);
  assert.ok(u2.reservations.every(r => r.payment !== 'cash'));
  const u3 = require('../fixtures/users/hyott-u03.json');
  assert.equal(u3.reservations.length, 4);
  const c = u3.reservations.filter(r => r.status === 'cancelled');
  assert.equal(c.length, 1);
  assert.equal(c[0].cancellation_outcome.inside_window, true);
  assert.equal(c[0].cancellation_outcome.charge_cents, c[0].nightly[0].cash_cents);
});

test('seeds and contracts regenerate byte-identical (history generator is deterministic)', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, '../scripts/build-contracts.cjs'), '--check'], { encoding: 'utf8' });
  assert.match(out, /Contracts are up to date/);
});

test('reservation lookup needs the confirmation number and the guest last name', () => {
  const f = fixture();
  const r = require('../fixtures/users/hyott-u01.json').reservations[0];
  assert.equal(f.call(T('reservations.find'), { confirmation_code: r.confirmation_code, last_name: 'bell' }).reservation.reservation_id, r.reservation_id);
  assert.equal(f.call(T('reservations.find'), { confirmation_code: r.confirmation_code, last_name: 'Smith' }).status, 'not_found');
});

test('catalog: overview counts, rules and property detail', () => {
  const f = fixture();
  const o = f.call(T('catalog.get'));
  assert.deepEqual(o.counts, { cities: 80, properties: 790, records: 8558, stay_dates: 33 });
  const rules = f.call(T('catalog.get'), { section: 'rules' }).rules;
  assert.equal(rules.basePointsPerDollar, 5);
  assert.deepEqual(rules.awardChart.standard['1'], [3000, 4500, 6000, 7500, 9000]);
  const p = f.call(T('catalog.get'), { section: 'property', property_id: 'hyott-house-chicago-schaumburg' });
  assert.deepEqual(p.dates.map(x => x.stay_date), ['2027-01-13', '2027-02-10', '2027-03-03', '2027-03-31']);
  assert.equal(f.call(T('catalog.get'), { section: 'property', property_id: 'no-such-hotel' }).status, 'not_found');
});

test('all eleven proposal tools are implemented', () => {
  assert.equal(tools.length, 11);
  assert.ok(tools.every(t => !t.description.startsWith('NOT IMPLEMENTED')));
});

test('invalid seeds are rejected', () => {
  const good = require('../fixtures/users/hyott-u01.json');
  const bad = structuredClone(good); bad.member.points_balance += 1;
  assert.throws(() => fixture({ seed: bad }), /balance/);
  const bad2 = structuredClone(good); bad2.dataset.sha256 = '0'.repeat(64);
  assert.throws(() => fixture({ seed: bad2 }), /different hotel dataset/);
  const bad3 = structuredClone(good); bad3.reservations[0].property_id = 'no-such-hotel';
  assert.throws(() => fixture({ seed: bad3 }), /unknown property/);
  fixture({ seed: require('../fixtures/minimal.json') });
});

test('coverage report matches the dataset and seeds; real and generated stay apart', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, '../scripts/coverage.cjs'), '--check'], { encoding: 'utf8' });
  assert.match(out, /8558 real records; OK/);
  const cov = require('../dataset/coverage.json');
  assert.equal(cov.real.origin.real, 8558);
  assert.equal(cov.gaps.generated_unavailable_states, 0);
  assert.deepEqual(cov.gaps.zero_supply_cities, ['Little Rock']);
  assert.equal(cov.generated.reservations.origin.generated, cov.generated.reservations.total);
});

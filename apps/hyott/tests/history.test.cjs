'use strict';
// Filled nightly history (review #4), tier bonus by date (#9), award chart statement (#5) and the
// December 2026 stay dates under an earlier run clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { fixture } = require('./harness.cjs');
const D = require('../src/dataset.cjs');
const H = require('../src/history.cjs');
const P = require('../src/pricing.cjs');

const ROOT = path.join(__dirname, '..');
const hist = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/history.json'), 'utf8'));
const recs = D.load().records;
const byId = new Map(recs.map(r => [r.record_id, r]));
const users = ['u01', 'u02', 'u03'].map(u => require(`../fixtures/users/hyott-${u}.json`));

test('history: labelled filled, generator, version and seed; regenerates byte-identical', () => {
  assert.deepEqual([hist.label, hist.origin, hist.generator, hist.version, hist.seed], ['filled', 'generated', 'hyott-history', '2.0.0', 'hyott-history-2026-12']);
  assert.deepEqual(hist.window, { from: '2025-01-01', to: '2026-11-30' });
  assert.equal(hist.night_count, 699);
  assert.equal(JSON.stringify(H.generate()) + '\n', fs.readFileSync(path.join(ROOT, 'dataset/history.json'), 'utf8'));
});

test('history: every filled value is a real figure of the same property from a record of the same weekday class', () => {
  const figureOf = (r, s) => {
    if (r.status !== 'bookable') return null;
    if (s.series === 'points') return r.points_state === 'bookable' ? r.points : null;
    if (s.series === 'points_cash') return r.points_state === 'bookable' && r.points_cash ? `${r.points_cash.points}+${r.points_cash.cash}` : null;
    const p = r.rates.find(x => x.plan === s.plan);
    return p ? p.price : null;
  };
  let nights = 0;
  for (const s of hist.series) {
    assert.ok(s.values.length && s.values.length === s.source_records.length, s.property_id);
    s.values.forEach((v, k) => {
      for (const id of s.source_records[k]) {
        const r = byId.get(id);
        assert.ok(r && r.property_id === s.property_id && r.provenance.origin === 'real', id);
        const f = figureOf(r, s);
        assert.deepEqual(typeof v === 'object' ? `${v.points}+${v.cash}` : v, f, `${s.property_id} ${s.series}: ${JSON.stringify(v)} from ${id}`);
      }
    });
    // Weekday class: Sunday to Thursday nights from Wednesday records, Friday and Saturday from Saturday records.
    for (let i = 0; i < s.nights.length; i++) {
      if (s.nights[i] === '-') continue;
      nights++;
      if (i % 37) continue; // sample for speed
      const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
      const k = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(s.nights[i]);
      const weekend = [5, 6].includes(H.weekday(date));
      const n = H.night(s.property_id, date, s.payment, s.plan);
      assert.ok(n, `${s.property_id} ${date}`);
      assert.equal(n.provenance.label, 'filled');
      assert.equal(n.provenance.origin, 'generated');
      assert.ok(s.source_records[k].includes(n.provenance.derived_from));
      assert.equal([5, 6].includes(H.weekday(byId.get(n.provenance.derived_from).stay_date)), weekend, `${s.property_id} ${date}`);
    }
  }
  assert.ok(nights > 1000000);
});

test('history: no sold-out, unavailable or points-unavailable state is ever generated', () => {
  const text = JSON.stringify(hist.series);
  assert.doesNotMatch(text, /sold.?out|unavailable|not-recorded/i);
  const cov = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/coverage.json'), 'utf8'));
  assert.equal(cov.filled.generated_unavailable_states, 0);
  // Every month of the window has filled nights; the per-month table counts real and filled apart.
  const months = Object.keys(cov.filled.by_month);
  assert.equal(months.length, 23);
  assert.equal(months[0], '2025-01');
  assert.equal(months[22], '2026-11');
  for (const m of months) assert.ok(Object.values(cov.filled.by_month[m]).reduce((a, b) => a + b, 0) > 40000, m);
  assert.equal(cov.per_month['2025-06'].real_records, 0);
  assert.ok(cov.per_month['2027-01'].real_records > 1000);
  assert.equal(cov.per_month['2027-01'].filled_nights, 0);
});

test('seeded past stays use the filled history of their own property and are labelled generated', () => {
  for (const u of users) for (const r of u.reservations) {
    if (r.check_in >= '2026-12-01') continue;
    assert.equal(r.provenance.origin, 'generated');
    const src = r.provenance.derived_from.map(id => byId.get(id));
    assert.ok(src.every(x => x && x.property_id === r.property_id), r.reservation_id);
  }
});

test('review #9: the silver bonus applies only from the day the tier was earned', () => {
  const u = users[0];
  assert.equal(u.member.display_name, 'Marcus Bell');
  assert.match(u.member.tier_basis, /^Silver from 2025-09-11, the day after the 10th qualifying night of 2025/);
  const silver = P.tierById('silver');
  let nightsIn2025 = 0;
  for (const r of u.reservations.filter(x => x.status === 'completed').sort((a, b) => (a.check_in < b.check_in ? -1 : 1))) {
    const expected = nightsIn2025 >= 10 || r.check_in >= '2026-01-01' ? 'silver' : 'member';
    assert.equal(r.earning.tier, expected, r.check_in);
    const base = Math.floor((r.totals.room_total_cents / 100) * 5);
    assert.equal(r.earning.points_earned, base + (expected === 'silver' ? Math.floor(base * silver.bonusPct / 100) : 0), r.check_in);
    if (r.check_in < '2026-01-01') nightsIn2025 += r.nights || 1;
    const entry = u.ledger.find(e => e.reservation_id === r.reservation_id && e.kind === 'earned');
    assert.match(entry.note, expected === 'silver' ? /plus the silver bonus/ : /\(base points\)/);
  }
  const first = u.reservations.find(r => r.check_in === '2025-02-05');
  assert.deepEqual([first.earning.tier, first.earning.points_earned], ['member', 1760]);
});

test('review #5: awards before the chart change say they use the later chart; the statement is in README and dataset.json', () => {
  const awards = users.flatMap(u => u.reservations).filter(r => r.payment !== 'cash');
  assert.ok(awards.length > 0);
  for (const r of awards) {
    if (r.check_in < '2026-05-20') assert.match(r.provenance.method, /chart captured in December 2026 \(the earlier chart valid before 2026-05-20 is not in the materials\)/);
    else assert.doesNotMatch(r.provenance.method, /earlier chart/);
  }
  const ds = JSON.parse(fs.readFileSync(path.join(ROOT, 'contribution/dataset.json'), 'utf8'));
  assert.match(JSON.stringify(ds), /before 2026-05-20/);
  assert.match(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), /before 2026-05-20/);
});

test('December 2026 stay dates are searchable and bookable when the run clock starts on or before them', () => {
  const early = '2026-12-01T09:00:00-06:00';
  for (const u of users) fixture({ seed: u, now: early }); // seeds validate at the early clock
  const f = fixture({ now: early });
  const s = f.call('hyott.hotels.search', { city: 'Albany', check_in: '2026-12-16' });
  assert.ok(s.results.length > 0);
  const hit = s.results.find(x => x.status === 'available' && x.lowest_rate);
  assert.ok(hit);
  const q = f.call('hyott.hotels.quote', { property_id: hit.property_id, check_in: '2026-12-16', city: 'albany', payment: 'cash' });
  assert.equal(q.status, 'ok');
  const booked = f.call('hyott.reservations.create', { property_id: hit.property_id, check_in: '2026-12-16', city: 'albany', payment: 'cash', rate_plan: 'Member Rate', card: { brand: 'Visa', last4: '4242' } });
  assert.equal(booked.status, 'committed');
  // At the default clock (2027-01-07) the same night is in the past and refused honestly.
  const late = fixture();
  assert.equal(late.call('hyott.hotels.search', { city: 'Albany', check_in: '2026-12-16' }).status, 'date_in_past');
});

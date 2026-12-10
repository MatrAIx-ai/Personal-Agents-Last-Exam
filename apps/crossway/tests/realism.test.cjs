'use strict';
// The seeds should read like four different people's toll accounts, not like
// one script run four times. These tests pin the properties a reviewer counted
// in the second implementation review: when and on which days tolls are read,
// seconds on timestamps, the clock times of what the holders did, how the
// accounts differ from one another, where amounts and plazas concentrate, and
// how much of the second half of 2026 each account carries. All times are
// authority time (US Eastern), read from the stored offset timestamps.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/clock.cjs');
const {seedFiles, SEEDS} = require('./harness.cjs');

const seeds = SEEDS.map(s => ({id: s.seed_id, ...seedFiles(s.seed_id)}));
const local = at => C.stamp(C.ms(at));
const hour = at => Number(local(at).slice(11, 13));
const weekday = at => new Date(local(at).slice(0, 10) + 'T00:00:00Z').getUTCDay();
const tally = list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; };
const most = list => Math.max(0, ...tally(list).values());
const share = (n, of) => n / of;
// The instants at which the holder (or the authority's staff, for decisions) did something.
const acts = d => [...new Set([
  ...d.receipts.filter(r => ['topup', 'notice_payment', 'dispute'].includes(r.kind)).map(r => r.created_at),
  ...d.vehicles.map(v => v.added_at), ...d.disputes.flatMap(x => [x.submitted_at, x.withdrawn_at]), ...d.dispute_decisions.map(x => x.at),
  ...d.transponders.flatMap(t => t.history.filter(h => h.action === 'assigned').map(h => h.at)), d.replenish.updated_at,
].filter(Boolean))];

for (const {id, data} of seeds) {
  const tolls = data.tolls, n = tolls.length;

  test(`${id}: tolls are read across the day, with trips back as well as out`, () => {
    const hours = tolls.map(t => hour(t.at)), byHour = tally(hours);
    assert.ok(share(most(hours), n) <= 0.45, `no hour holds more than 45% of the tolls (${most(hours)} of ${n})`);
    assert.ok([...byHour.values()].filter(c => c >= 5).length >= 12, 'at least twelve hours of the day have five or more tolls');
    const evening = hours.filter(h => h >= 16 && h <= 19).length;
    assert.ok(share(evening, n) >= 0.1, `at least 10% of the tolls fall between 16:00 and 19:59 (${evening} of ${n})`);
    // A plaza that collects in both directions is read on the way back too.
    const both = new Set(data.authority.plazas.filter(p => p.collects === 'both_directions').map(p => p.id));
    const twoWay = tolls.filter(t => both.has(t.plaza_id)), afternoon = twoWay.filter(t => hour(t.at) >= 12).length;
    assert.ok(share(afternoon, twoWay.length) >= 0.3 && share(afternoon, twoWay.length) <= 0.75, `${afternoon} of ${twoWay.length} reads at two-way plazas are after noon`);
  });

  test(`${id}: every day of the week has tolls, and notices do not pile up on one day`, () => {
    const days = tally(tolls.map(t => weekday(t.at)));
    for (let d = 0; d < 7; d++) assert.ok(share(days.get(d) || 0, n) >= 0.05, `weekday ${d} has ${days.get(d) || 0} of ${n} tolls`);
    assert.ok(share(most(data.notices.map(x => weekday(x.toll_at))), data.notices.length) <= 0.4, 'no weekday holds more than 40% of the notices');
  });

  test(`${id}: timestamps carry seconds, and what the holder did has no habitual clock time`, () => {
    const zero = list => list.filter(at => local(at).slice(17, 19) === '00').length;
    assert.ok(share(zero(tolls.map(t => t.at)), n) <= 0.06, `${zero(tolls.map(t => t.at))} of ${n} toll reads end in :00`);
    const done = acts(data), clocks = done.map(at => local(at).slice(11, 19));
    assert.ok(zero(done) <= 2, `${zero(done)} of ${done.length} actions end in :00`);
    assert.equal(most(clocks), 1, 'no clock time is used twice');
    assert.ok(most(clocks.map(c => c.slice(0, 5))) <= 2, 'no hour and minute is used more than twice');
    assert.ok(new Set(done.map(hour)).size >= 7, 'actions fall in at least seven different hours');
    assert.ok(new Set(done.map(weekday)).size >= 5, 'actions fall on at least five different weekdays');
    assert.ok(share(most(done.map(hour)), done.length) <= 0.35, 'no hour holds more than 35% of the actions');
  });

  test(`${id}: no amount or plaza dominates`, () => {
    assert.ok(share(most(tolls.map(t => t.amount_cents)), n) <= 0.35, `the most common amount is ${most(tolls.map(t => t.amount_cents))} of ${n}`);
    assert.ok(share(most(tolls.map(t => t.plaza_id)), n) <= 0.45, `the busiest plaza has ${most(tolls.map(t => t.plaza_id))} of ${n}`);
    // The amounts come from the published rate tables (two or three tables a plaza, three classes,
    // account and mail rate), so an account that drives one class sees a fixed, small set of them.
    assert.ok(new Set(tolls.map(t => t.amount_cents)).size >= 12, 'at least twelve different amounts');
  });

  test(`${id}: every toll is charged at the rate in force when it was read`, () => {
    const a = data.authority, tables = [...a.rate_history, {effective_from: a.rates_effective_from, effective_to: '9999-12-31', plazas: a.plazas}];
    for (const t of tolls.filter(x => x.rate)) {
      const date = local(t.at).slice(0, 10), table = tables.find(x => date >= x.effective_from && date <= x.effective_to);
      const plaza = table.plazas.find(p => p.id === t.plaza_id);
      assert.equal(t.amount_cents, (t.rate === 'account' ? plaza.account_cents : plaza.mail_cents)[t.class_charged - 1], `${t.id} on ${date}`);
    }
    assert.deepEqual(a.plazas.filter(p => p.collects === 'one_direction').map(p => p.id), ['pz-harbor', 'pz-ridge', 'pz-lantern']);
    assert.ok(a.plazas.every(p => (p.collects === 'one_direction') === (p.collects_toward !== null)));
  });

  test(`${id}: the history has no empty month and nothing after its own clock`, () => {
    const clock = C.ms(seedFiles(id).now), months = tally(tolls.map(t => local(t.at).slice(0, 7)));
    for (let m = C.nextMonth(data.opened_on.slice(0, 7)); m < local(seedFiles(id).now).slice(0, 7); m = C.nextMonth(m)) assert.ok((months.get(m) || 0) >= 4, `${m} has ${months.get(m) || 0} tolls`);
    for (const at of [...tolls.map(t => t.at), ...data.ledger.map(l => l.at), ...data.receipts.map(r => r.created_at), ...data.notices.map(x => x.issued_at), ...acts(data)]) {
      assert.ok(C.ms(at) <= clock, `${at} is after the clock`);
    }
  });
}

test('the four accounts do not share one story', () => {
  // The first, second and third dispute of an account are not the same kind with the same outcome elsewhere.
  for (let k = 0; k < 3; k++) {
    const kinds = seeds.map(s => s.data.disputes[k]).filter(Boolean).map(d => `${d.reason} ${d.state}`);
    assert.equal(new Set(kinds).size, kinds.length, `dispute ${k + 1}: ${kinds.join(' | ')}`);
  }
  const count = (d, state) => d.notices.filter(x => x.state === state).length;
  const outcomes = seeds.map(s => `${count(s.data, 'collections')} in collections, ${count(s.data, 'dismissed')} dismissed`);
  assert.equal(new Set(outcomes).size, seeds.length, outcomes.join(' | '));
  // Cards: who holds each one, whether it can still be charged, and which one refills the balance.
  const cards = seeds.map(s => {
    const now = C.ms(s.now), R = require('../src/rules.cjs');
    return s.data.cards.map(c => `${c.holder_person_id === s.data.owner_person_id ? 'own' : 'other'} ${R.cardExpired(c, now) ? 'expired' : c.status}${s.data.replenish.card_id === c.id ? ' replenish' : ''}`).sort().join(', ');
  });
  assert.equal(new Set(cards).size, seeds.length, cards.join(' | '));
  assert.ok(new Set(seeds.map(s => s.data.cards.length)).size >= 2, 'the accounts do not all hold the same number of cards');
  // Notice amounts are published mail rates, so the common ones (an MTA bridge at the mail rate) turn
  // up in every account; the accounts still differ in which amounts they hold and how often.
  const amounts = seeds.map(s => s.data.notices.map(x => x.toll_cents).sort((a, b) => a - b).join(','));
  assert.equal(new Set(amounts).size, seeds.length, amounts.join(' | '));
  // The accounts were not opened at the same time of day, nor all on the same weekday.
  const opened = seeds.map(s => s.data.vehicles[0].added_at);
  assert.equal(new Set(opened.map(at => local(at).slice(11, 16))).size, seeds.length);
  assert.ok(new Set(opened.map(weekday)).size >= 3);
});

test('July to December 2026 rests on at least three accounts with a month\'s worth of tolls each', () => {
  for (const month of ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']) {
    const counts = Object.fromEntries(seeds.map(s => [s.id, s.data.tolls.filter(t => local(t.at).startsWith(month)).length]));
    assert.ok(Object.values(counts).filter(c => c >= 10).length >= 3, `${month}: ${JSON.stringify(counts)}`);
  }
});

test('the committed realism measurements match a fresh run', () => {
  const fs = require('node:fs'), path = require('node:path');
  const {report, markdown} = require('../scripts/realism-report.cjs');
  const root = path.resolve(__dirname, '..'), r = report();
  const before = JSON.parse(fs.readFileSync(path.join(root, 'evidence/realism-baseline.json'), 'utf8'));
  assert.equal(fs.readFileSync(path.join(root, 'evidence/realism.json'), 'utf8'), JSON.stringify(r, null, 2) + '\n');
  assert.equal(fs.readFileSync(path.join(root, 'evidence/realism.md'), 'utf8'), markdown(r, before));
  // The four accounts keep four different skeletons, and the weekend hours follow the real weekend traffic at least as closely as in round 7.
  assert.equal(r.all.distinct_skeletons, 4);
  assert.ok(r.all.weekend_hour_profile_vs_real >= before.report.all.weekend_hour_profile_vs_real);
});

test('every account has mixed tolls, and each is a tag read on a pleasure trip, not a story read billed by notice', () => {
  const labels = require('../fixtures/seeds/provenance.json');
  for (const {id, data} of seeds) {
    const mixed = new Set(labels.seeds.find(x => x.seed_id === id).mixed_tolls);
    assert.ok(mixed.size > 0, id);
    for (const t of data.tolls.filter(x => mixed.has(x.id))) {
      assert.equal(t.read, 'transponder', t.id);
      assert.ok(t.notice_id === null, t.id);
    }
  }
});

'use strict';
// Evaluation dataset: load and query on the public runtime.
// Every seed under datasets/evaluation/ is loaded through env.load_seed (Infra connection) into its own run,
// and the Agent read tools must return exactly what the committed coverage report states: the same totals per kind,
// the same number per month (visits by their start, other records by their creation, in America/Chicago), the same
// statuses read at the clock, and the same weekly totals for every week of the window.
// Visits are read with porchlight.visits.list one calendar month at a time (the tool allows at most 62 days).
// The real-Core part is skipped when this package stands alone. Run: npm run test:dataset
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const lib = require('../scripts/dataset-lib.cjs');
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');

const appDir = path.resolve(__dirname, '..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const options = {skip: runtime ? false : 'public runtime not found next to this package'};
const coverage = require('../datasets/evaluation/coverage.json');
const script = (name, ...args) => execFileSync(process.execPath, [path.join(appDir, 'scripts', name), ...args], {encoding: 'utf8'});

test('the seed files are what the generator writes, and the coverage report is what the seed files give', () => {
  assert.match(script('generate-dataset.cjs', '--check'), /Dataset check passed/);
  assert.match(script('dataset-report.cjs', '--check'), /Coverage report matches/);
});

test('the coverage report covers every month of 2025-01 .. 2026-12 with the promised volumes', () => {
  assert.deepEqual(coverage.months.map(m => m.month), lib.months());
  for (const month of coverage.months) assert.ok(month.visits >= 40, month.month + ' has ' + month.visits + ' visits');
  assert.equal(coverage.months.reduce((n, m) => n + m.total, 0), coverage.total_records);
  assert.equal(coverage.months.reduce((n, m) => n + m.visits, 0), coverage.by_kind.visit);
  assert.ok(coverage.by_kind.visit >= 1300 && coverage.by_kind.visit <= 1800);
  assert.equal(coverage.by_kind.time_record, coverage.statuses_at_clock.visit.completed, 'every completed visit has a time record');
  assert.deepEqual([coverage.problems, coverage.provenance.real, coverage.counting_zone, coverage.seeds.length], [[], 0, 'America/Chicago', 3]);
  assert.ok(coverage.earliest >= '2025-01-01' && coverage.latest <= '2026-12-31');
  for (const seed of coverage.seeds) assert.ok(seed.authorization_periods.length >= 4, seed.slug);
  // Every stored and derived status occurs.
  for (const [kind, tally] of Object.entries(coverage.statuses_at_clock)) for (const [status, n] of Object.entries(tally)) assert.ok(n >= 1, kind + ' ' + status);
});

test('each week\'s charges add up: agreed and not-agreed private pay are priced separately and with the fees make the amount due', () => {
  let weeks = 0, notAgreed = 0;
  for (const reported of coverage.seeds) {
    const seed = lib.loadSeed(reported.slug);
    for (const week of reported.weeks) {
      const t = rules.weekTotals(seed.data, week.week_start, coverage.state_as_of), rate = seed.data.agency.hourly_rate_cents;
      assert.equal(t.private_pay_agreed_cents, rules.amountCents(t.private_pay_agreed_minutes, rate), reported.slug + ' ' + week.week_start);
      assert.equal(t.private_pay_not_agreed_cents, rules.amountCents(t.private_pay_not_agreed_minutes, rate), reported.slug + ' ' + week.week_start);
      assert.equal(t.private_pay_agreed_cents + t.private_pay_not_agreed_cents + t.late_cancellation_fees_cents, t.amount_due_cents, reported.slug + ' ' + week.week_start);
      weeks++; if (t.private_pay_not_agreed_minutes) notAgreed++;
    }
  }
  assert.ok(weeks > 300 && notAgreed > 0, weeks + ' weeks, ' + notAgreed + ' with not-agreed time');
});

test('the seeds keep the App\'s rules: they validate, store no derived status and reproduce their weekly totals', () => {
  const plugin = require('../plugin.cjs');
  for (const reported of coverage.seeds) {
    const seed = lib.loadSeed(reported.slug);
    plugin.validateSeed({app_id: 'porchlight', binding: seed.binding}, seed.data);
    for (const key of ['visits', 'changes', 'offers', 'records', 'disputes']) for (const record of seed.data[key]) assert.ok(!['lapsed', 'expired', 'unfilled', 'final'].includes(record.status));
    for (const week of reported.weeks) {
      const totals = rules.weekTotals(seed.data, week.week_start, coverage.state_as_of);
      assert.deepEqual([totals.authorized_minutes, totals.counted_minutes, totals.private_pay_agreed_minutes, totals.private_pay_not_agreed_minutes, totals.amount_due_cents],
        [week.authorized_minutes, week.counted_minutes, week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes, week.amount_due_cents], reported.slug + ' ' + week.week_start);
    }
  }
});

test('real Core: every evaluation seed loads through env.load_seed and the Agent read tools return the reported counts', options, async t => {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const connect = async (role, run) => {
    const client = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'porchlight-dataset-test', {registry: prepared.registry});
    clients.push(client);
    await client.initialize();
    return client;
  };
  const grand = Object.fromEntries(lib.KINDS.map(kind => [kind, 0]));
  for (const reported of coverage.seeds) {
    await t.test(reported.slug + ': load and query', async () => {
      const seed = lib.loadSeed(reported.slug), run = 'porchlight-eval-' + reported.slug, zone = seed.data.agency.time_zone;
      // The default policy profile is the read-only "scenario" profile.
      const infra = await connect('infra', run), agent = await connect('agent', run);
      const before = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'load-' + reported.slug, data: seed.data, binding: seed.binding,
        bundle: seed.bundle, virtual_now: seed.clock.initial_time});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 600));
      assert.equal(loaded.loaded, seed.bundle.dataset.expected_counts.records);
      assert.deepEqual([loaded.quality.automated_pass, loaded.quality.counts.records, loaded.quality.counts.assets], [true, seed.bundle.dataset.expected_counts.records, 0]);
      const state = (await infra.call('env.snapshot')).snapshot;
      assert.deepEqual([state.data.account_id, state.virtual_now], [reported.account_id, coverage.state_as_of]);

      // Retrieval through the Agent tools only.
      const account = await agent.call('porchlight.account.get', {});
      assert.equal(account.account.role, reported.role);
      const visits = [];
      for (const month of lib.months()) {
        const first = month + '-01', last = time.addDays(time.addDays(first, 31).slice(0, 8) + '01', -1);
        const listed = await agent.call('porchlight.visits.list', {from: first, to: last});
        assert.equal(listed.status, 'ok', JSON.stringify(listed).slice(0, 300));
        assert.deepEqual([listed.from, listed.to], [first, last]);
        visits.push(...listed.items);
      }
      const changes = (await agent.call('porchlight.changes.list', {})).items;
      const offers = (await agent.call('porchlight.offers.list', {})).items;
      const records = (await agent.call('porchlight.records.list', {})).items;
      const disputes = records.filter(r => r.dispute).map(r => r.dispute);
      const outbound = await agent.call('porchlight.outbound', {});
      assert.equal(outbound.total, outbound.messages.length);
      const returned = {
        visit: visits.map(v => v.start), change_request: changes.map(c => c.created_at), offer: offers.map(o => o.created_at), time_record: records.map(r => r.created_at),
        dispute: disputes.map(d => d.created_at), authorization: account.authorization.periods.map(p => p.created_at), notice: outbound.messages.map(m => m.time)
      };
      for (const kind of lib.KINDS) {
        assert.equal(returned[kind].length, reported.by_kind[kind], reported.slug + ' ' + kind);
        grand[kind] += returned[kind].length;
      }
      assert.equal(new Set(visits.map(v => v.id)).size, visits.length, 'a visit was returned by two monthly windows');
      // The same number per month as the report states for this seed, counted in America/Chicago.
      const dated = lib.KINDS.flatMap(kind => returned[kind].map(lib.localDate));
      for (const month of coverage.months) {
        assert.equal(dated.filter(d => d.startsWith(month.month)).length, month.by_seed[reported.slug], reported.slug + ' ' + month.month);
        assert.equal(returned.visit.map(lib.localDate).filter(d => d.startsWith(month.month)).length, month.visits_by_seed[reported.slug], reported.slug + ' visits ' + month.month);
      }
      assert.equal(new Set(dated).size, reported.distinct_dates);
      // Statuses as the Agent reads them now equal the report's, which uses rules.statusOf at the same clock.
      const tally = (items, kind) => Object.fromEntries(Object.keys(reported.statuses_at_clock[kind]).map(s => [s, items.filter(i => i.status === s).length]));
      assert.deepEqual(tally(visits, 'visit'), reported.statuses_at_clock.visit);
      assert.deepEqual(tally(changes, 'change'), reported.statuses_at_clock.change);
      assert.deepEqual(tally(offers, 'offer'), reported.statuses_at_clock.offer);
      assert.deepEqual(tally(records, 'record'), reported.statuses_at_clock.record);
      assert.deepEqual(tally(disputes, 'dispute'), reported.statuses_at_clock.dispute);
      // Filters work on the long history.
      assert.equal((await agent.call('porchlight.records.list', {status: 'recorded'})).items.length, reported.statuses_at_clock.record.recorded);
      assert.equal((await agent.call('porchlight.changes.list', {status: 'lapsed'})).items.length, reported.statuses_at_clock.change.lapsed);
      const december = await agent.call('porchlight.visits.list', {from: '2026-11-01', to: '2026-12-31', status: 'scheduled'});
      assert.ok(december.items.length >= 1 && december.items.every(v => v.status === 'scheduled' && Date.parse(v.start) >= Date.parse(coverage.state_as_of)));
      assert.equal((await agent.call('porchlight.visits.list', {from: '2025-01-01', to: '2025-03-04'})).status, 'invalid_window', 'a 63-day window is refused');
      // Every week of the window, as porchlight.week.get returns it, equals rules.weekTotals in the report.
      for (const week of reported.weeks) {
        const got = (await agent.call('porchlight.week.get', {date: week.week_start})).week;
        assert.deepEqual([got.week_start, got.days.reduce((n, d) => n + d.visits.length, 0), got.authorized_minutes, got.counted_minutes, got.pending_change_minutes, got.private_pay_minutes,
          got.private_pay_agreed_minutes, got.private_pay_not_agreed_minutes, got.late_cancellation_fees_cents, got.amount_due_cents],
        [week.week_start, week.visits, week.authorized_minutes, week.counted_minutes, week.pending_change_minutes, week.private_pay_minutes,
          week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes, week.late_cancellation_fees_cents, week.amount_due_cents], reported.slug + ' week ' + week.week_start);
        for (const day of got.days) for (const v of day.visits) assert.equal(time.localDate(zone, v.start), day.date);
      }
      // Single-record reads, and the Agent cannot load or reset anything.
      const middle = visits[Math.floor(visits.length / 2)];
      assert.deepEqual((await agent.call('porchlight.visit.get', {id: middle.id})).visit, middle);
      assert.equal((await agent.call('env.load_seed', {})).status, 'permission_denied');
      await agent.close();
      await infra.close();
    });
  }
  assert.deepEqual(grand, coverage.by_kind);
  assert.equal(Object.values(grand).reduce((a, b) => a + b, 0), coverage.total_records);
});

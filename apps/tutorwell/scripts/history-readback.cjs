#!/usr/bin/env node
'use strict';
// Loads the 2025-26 history through the public runtime and reads it back as the Agent sees it. For each student:
// the bundle at four cutoffs and the 2027 fixture with the history added, each loaded by Infra with env.load_seed
// (strict dataset checks), read with every Agent read tool, compared with the App's own views of the same seed,
// and reset. Two more runs per student load the bundle at a cutoff built with and without later changes
// (tests/history-later.cjs) and compare every Agent read; two last runs load the 2027 fixture with and without the
// history and compare what the Agent reads about 2027. Needs the public PALE checkout (or PALE_RUNTIME_ROOT).
// From the repository root:
//   node apps/tutorwell/scripts/history-readback.cjs          writes apps/tutorwell/data/history-2025-2026/readback.json
//   node apps/tutorwell/scripts/history-readback.cjs --check  exits 1 if a fresh run differs from the committed file
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const appDir = path.resolve(__dirname, '..');
const target = path.join(appDir, 'data/history-2025-2026/readback.json');
const h = require('./build-history.cjs');
const fixtures = require('./build-fixtures.cjs');
const {fixture} = require('../tests/harness.cjs');
const {CUTOFF, CHANGES, laterChanges} = require('../tests/history-later.cjs');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let d = appDir; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'runtime/launch.cjs'))) return path.join(d, 'runtime');
    if (path.dirname(d) === d) throw new Error('Run inside the public PALE checkout or set PALE_RUNTIME_ROOT.');
  }
}
const sha = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const READS = ['tutorwell.services.list', 'tutorwell.tutors.list', 'tutorwell.slots.list', 'tutorwell.appointments.list', 'tutorwell.reports.list', 'tutorwell.profile.get'];
const CUTOFFS = ['2025-03-31T23:59:00-04:00', CUTOFF, '2026-06-30T23:59:00-04:00', h.WINDOW_END];
const itemsOf = payload => {
  const list = payload.services || payload.tutors || payload.slots || payload.appointments || payload.reports;
  return list ? list.length : payload.accommodations.length;
};
// The Core envelope adds status, app_id and version to every result; the App's own payload is the rest.
const payloadOf = ({status, app_id, version, ...rest}) => rest;

async function readback() {
  const runtime = runtimeRoot();
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const open = async (role, run, initialProfile) => {
    const c = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'tutorwell-history-readback', {registry: prepared.registry, initialProfile});
    clients.push(c); await c.initialize(); return c;
  };
  async function load(run, files, at) {
    const infra = await open('infra', run, 'sandbox'), agent = await open('agent', run);
    const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'load-' + run,
      data: files['seed.json'], binding: files['binding.json'], bundle: {dataset: files['dataset.json'], catalog: files['catalog.json'], blobs: {}}, virtual_now: at});
    return {infra, agent, loaded};
  }
  async function reads(agent, names = READS, args = () => ({})) {
    const out = {};
    for (const name of names) out[name] = await agent.call(name, args(name));
    return out;
  }
  const report = {report: 'tutorwell-history-readback/1', runtime_version: require(path.join(runtime, 'package.json')).version,
    core_api_version: prepared.model.registry.api, app_version: require('../app.json').version,
    command: 'node apps/tutorwell/scripts/history-readback.cjs', cases: [], same_before_cutoff: [], fixture_2027_unchanged: []};
  try {
    for (const id of h.STUDENTS) {
      const plain = Object.fromEntries(fixtures.FILES.map(f => [f, require(path.join(appDir, 'fixtures/students', id, f))]));
      const fixtureNow = h.timeline(id).fx.now;
      const cases = [...CUTOFFS.map(at => ({label: at === h.WINDOW_END ? 'whole window' : 'at cutoff', at, files: h.historyAt(id, at).files})),
        {label: '2027 fixture with the history added', at: fixtureNow, files: h.withHistory(plain, id).files}];
      for (const [i, c] of cases.entries()) {
        const run = `${id}-${i}`, {infra, agent, loaded} = await load(run, c.files, c.at);
        const local = fixture({seed: c.files['seed.json'], now: c.at, binding: c.files['binding.json']});
        const got = await reads(agent), summary = {};
        for (const name of READS) {
          const payload = payloadOf(got[name]);
          summary[name] = {status: got[name].status, items: itemsOf(payload), sha256: sha(payload), same_as_app_view: sha(payload) === sha(local.call(name))};
        }
        const snap = await infra.call('env.snapshot');
        const reset = await infra.call('env.reset', {expected_version: snap.version});
        const restored = (await infra.call('env.snapshot')).snapshot;
        const latest = got['tutorwell.appointments.list'].appointments.map(a => a.booked_at).sort((a, b) => Date.parse(a) - Date.parse(b)).pop() || null;
        report.cases.push({student: id, case: c.label, virtual_now: c.at, dataset_id: c.files['dataset.json'].dataset_id,
          load: {status: loaded.status, automated_pass: loaded.quality.automated_pass, records: loaded.quality.counts.records,
            expected_records: c.files['dataset.json'].expected_counts.records, failed_checks: loaded.quality.checks.filter(x => x.status !== 'pass').map(x => x.name),
            warnings: loaded.quality.warnings},
          loaded_data_matches_bundle: sha(snap.snapshot.data) === sha(c.files['seed.json']),
          reads: summary,
          latest_booking_at: latest, nothing_after_virtual_now: latest === null || Date.parse(latest) <= Date.parse(c.at),
          reset: {status: reset.status, data_matches_bundle: sha(restored.data) === sha(c.files['seed.json']), virtual_now: restored.virtual_now}});
      }
      // History after a cutoff cannot change any Agent read at the cutoff.
      const t = h.timeline(id), with_ = h.historyFrom(laterChanges(t), CUTOFF).files, without = h.historyFrom(t, CUTOFF).files;
      const a = await reads((await load(`${id}-same-a`, without, CUTOFF)).agent), b = await reads((await load(`${id}-same-b`, with_, CUTOFF)).agent);
      report.same_before_cutoff.push({student: id, cutoff: CUTOFF, later_changes: CHANGES,
        bundles_identical: sha(with_) === sha(without),
        reads_identical: Object.fromEntries(READS.map(n => [n, sha(payloadOf(a[n])) === sha(payloadOf(b[n]))])),
        later_changes_visible_at_window_end: sha(h.historyFrom(laterChanges(t), h.WINDOW_END).files['seed.json']) !== sha(h.historyFrom(t, h.WINDOW_END).files['seed.json'])});
      // The 2027 fixture reads the same over MCP with and without the history.
      const apts = new Set(plain['seed.json'].appointments.map(x => x.id)), reps = new Set(plain['seed.json'].reports.map(x => x.id));
      const names = ['tutorwell.profile.get', 'tutorwell.slots.list', 'tutorwell.tutors.list', 'tutorwell.appointments.list', 'tutorwell.reports.list'];
      const call = async (agent) => {
        const out = {};
        for (const n of names) {
          const p = payloadOf(await agent.call(n, {}));
          if (p.appointments) p.appointments = p.appointments.filter(x => apts.has(x.id));
          if (p.reports) p.reports = p.reports.filter(x => reps.has(x.id));
          out[n] = p;
        }
        return out;
      };
      const p = await call((await load(`${id}-2027-plain`, plain, fixtureNow)).agent);
      const m = await call((await load(`${id}-2027-merged`, h.withHistory(plain, id).files, fixtureNow)).agent);
      report.fixture_2027_unchanged.push({student: id, virtual_now: fixtureNow, reads_identical: Object.fromEntries(names.map(n => [n, sha(p[n]) === sha(m[n])]))});
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
  report.passed = report.cases.every(c => c.load.status === 'ready' && c.load.automated_pass && c.load.records === c.load.expected_records && !c.load.failed_checks.length
      && c.loaded_data_matches_bundle && c.nothing_after_virtual_now && Object.values(c.reads).every(r => r.status === 'ok' && r.same_as_app_view)
      && c.reset.status === 'ready' && c.reset.data_matches_bundle && c.reset.virtual_now === c.virtual_now)
    && report.same_before_cutoff.every(s => s.bundles_identical && Object.values(s.reads_identical).every(Boolean) && s.later_changes_visible_at_window_end)
    && report.fixture_2027_unchanged.every(f => Object.values(f.reads_identical).every(Boolean));
  return report;
}

module.exports = {readback, target};
if (require.main === module) {
  readback().then(report => {
    const text = JSON.stringify(report, null, 2) + '\n';
    if (process.argv.includes('--check')) {
      const same = fs.existsSync(target) && fs.readFileSync(target, 'utf8') === text;
      console.log(same ? `readback.json matches a fresh run (passed: ${report.passed}).` : 'readback.json differs from a fresh run.');
      process.exit(same && report.passed ? 0 : 1);
    }
    fs.writeFileSync(target, text);
    console.log(`Wrote ${path.relative(process.cwd(), target)} (passed: ${report.passed}).`);
    process.exit(report.passed ? 0 : 1);
  }, e => { console.error(e); process.exit(1); });
}

#!/usr/bin/env node
'use strict';
// Loads the 2025-26 history through the public runtime and reads it back as the Agent sees it. For each student:
// the bundle at four cutoffs and the 2027 fixture with the history added, each loaded by Infra with env.load_seed
// (strict dataset checks), read with every Agent read tool, compared with the App's own views of the same seed,
// and reset. Two more runs per student load the bundle at a cutoff built with and without later changes
// (tests/history-later.cjs) and compare every Agent read (each assignment's drafts, comments and checklist too); two
// last runs load the 2027 fixture with and without the history and compare what the Agent reads about 2027. Needs the public PALE checkout (or PALE_RUNTIME_ROOT).
// From the repository root:
//   node apps/second-draft/scripts/history-readback.cjs          writes apps/second-draft/data/history-2025-2026/readback.json
//   node apps/second-draft/scripts/history-readback.cjs --check  exits 1 if a fresh run differs from the committed file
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
const COURSE_READS = ['second-draft.assignments.list', 'second-draft.policies.get', 'second-draft.messages.list', 'second-draft.preferences.get'];
const ASSIGNMENT_READS = ['second-draft.drafts.list', 'second-draft.drafts.get', 'second-draft.comments.list', 'second-draft.checklist.get'];
// Every Agent read of a seed: the course-wide reads and, for each assignment, its drafts, comments and checklist.
const readsOf = seed => [...COURSE_READS.map(n => [n, {}]), ...seed.assignments.flatMap(a => ASSIGNMENT_READS.map(n => [n, {assignment_id: a.id}]))];
const keyOf = ([n, args]) => args.assignment_id ? `${n} ${args.assignment_id}` : n;
const CUTOFFS = ['2025-03-31T23:59:00-04:00', CUTOFF, '2026-06-30T23:59:00-04:00', h.WINDOW_END];
const itemsOf = payload => {
  const list = payload.assignments || payload.policies || payload.messages || payload.versions || payload.comments;
  return list ? list.length : payload.draft ? payload.draft.paragraphs.length : 0;
};
// The Core envelope adds status, app_id and version to every result; the App's own payload is the rest.
const payloadOf = ({status, app_id, version, ...rest}) => rest;

async function readback() {
  const runtime = runtimeRoot();
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const open = async (role, run, initialProfile) => {
    const c = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'second-draft-history-readback', {registry: prepared.registry, initialProfile});
    clients.push(c); await c.initialize(); return c;
  };
  async function load(run, files, at) {
    const infra = await open('infra', run, 'sandbox'), agent = await open('agent', run);
    const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'load-' + run,
      data: files['seed.json'], binding: files['binding.json'], bundle: {dataset: files['dataset.json'], catalog: files['catalog.json'], blobs: {}}, virtual_now: at});
    return {infra, agent, loaded};
  }
  async function reads(agent, seed) {
    const out = {};
    for (const call of readsOf(seed)) out[keyOf(call)] = await agent.call(call[0], call[1]);
    return out;
  }
  const report = {report: 'second-draft-history-readback/1', runtime_version: require(path.join(runtime, 'package.json')).version,
    core_api_version: prepared.model.registry.api, app_version: require('../app.json').version,
    command: 'node apps/second-draft/scripts/history-readback.cjs', cases: [], same_before_cutoff: [], fixture_2027_unchanged: []};
  try {
    for (const id of h.STUDENTS) {
      const plain = Object.fromEntries(fixtures.FILES.map(f => [f, require(path.join(appDir, 'fixtures/students', id, f))]));
      const fixtureNow = h.timeline(id).fx.now;
      const cases = [...CUTOFFS.map(at => ({label: at === h.WINDOW_END ? 'whole window' : 'at cutoff', at, files: h.historyAt(id, at).files})),
        {label: '2027 fixture with the history added', at: fixtureNow, files: h.withHistory(plain, id).files}];
      for (const [i, c] of cases.entries()) {
        const run = `${id}-${i}`, {infra, agent, loaded} = await load(run, c.files, c.at);
        const local = fixture({seed: c.files['seed.json'], now: c.at, binding: c.files['binding.json']});
        const got = await reads(agent, c.files['seed.json']), summary = {};
        for (const call of readsOf(c.files['seed.json'])) {
          const key = keyOf(call), payload = payloadOf(got[key]);
          summary[key] = {status: got[key].status, items: itemsOf(payload), sha256: sha(payload), same_as_app_view: sha(payload) === sha(local.call(call[0], call[1]))};
        }
        const snap = await infra.call('env.snapshot');
        const reset = await infra.call('env.reset', {expected_version: snap.version});
        const restored = (await infra.call('env.snapshot')).snapshot;
        const latest = c.files['seed.json'].versions.map(v => v.saved_at).sort((a, b) => Date.parse(a) - Date.parse(b)).pop() || null;
        report.cases.push({student: id, case: c.label, virtual_now: c.at, dataset_id: c.files['dataset.json'].dataset_id,
          load: {status: loaded.status, automated_pass: loaded.quality.automated_pass, records: loaded.quality.counts.records,
            expected_records: c.files['dataset.json'].expected_counts.records, failed_checks: loaded.quality.checks.filter(x => x.status !== 'pass').map(x => x.name),
            warnings: loaded.quality.warnings},
          loaded_data_matches_bundle: sha(snap.snapshot.data) === sha(c.files['seed.json']),
          reads: summary,
          latest_version_saved_at: latest, nothing_after_virtual_now: latest === null || Date.parse(latest) <= Date.parse(c.at),
          reset: {status: reset.status, data_matches_bundle: sha(restored.data) === sha(c.files['seed.json']), virtual_now: restored.virtual_now}});
      }
      // History after a cutoff cannot change any Agent read at the cutoff.
      const t = h.timeline(id), with_ = h.historyFrom(laterChanges(t), CUTOFF).files, without = h.historyFrom(t, CUTOFF).files;
      const a = await reads((await load(`${id}-same-a`, without, CUTOFF)).agent, without['seed.json']), b = await reads((await load(`${id}-same-b`, with_, CUTOFF)).agent, with_['seed.json']);
      report.same_before_cutoff.push({student: id, cutoff: CUTOFF, later_changes: CHANGES,
        bundles_identical: sha(with_) === sha(without),
        reads_identical: Object.fromEntries(readsOf(without['seed.json']).map(keyOf).map(n => [n, sha(payloadOf(a[n])) === sha(payloadOf(b[n]))])),
        later_changes_visible_at_window_end: sha(h.historyFrom(laterChanges(t), h.WINDOW_END).files['seed.json']) !== sha(h.historyFrom(t, h.WINDOW_END).files['seed.json'])});
      // The 2027 fixture reads the same over MCP with and without the history: each 2027 assignment and course.
      const calls = [...plain['seed.json'].assignments.flatMap(x => ASSIGNMENT_READS.map(n => [n, {assignment_id: x.id}])),
        ...plain['seed.json'].courses.flatMap(x => ['second-draft.policies.get', 'second-draft.messages.list', 'second-draft.assignments.list'].map(n => [n, {course_id: x.id}])),
        ['second-draft.preferences.get', {}]];
      const names = calls.map(([n, args]) => `${n} ${args.assignment_id || args.course_id || ''}`.trim());
      const call = async (agent) => {
        const out = {};
        for (const [i, [n, args]] of calls.entries()) out[names[i]] = payloadOf(await agent.call(n, args));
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

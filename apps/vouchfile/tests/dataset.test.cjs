'use strict';
// Evaluation dataset: load and query on the public runtime.
// Every seed under datasets/evaluation/ is loaded through env.load_seed (Infra connection) into its own run,
// and the Agent read tools must return exactly the records the committed coverage report counts: the same
// totals per kind and the same number per month, counted with the same rule (creation date in America/New_York).
// Skipped when this package stands alone. Run: npm run test:dataset
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const lib = require('../scripts/dataset-lib.cjs');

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

test('the coverage report covers every month of 2025-01 .. 2026-12', () => {
  assert.deepEqual(coverage.months.map(m => m.month), lib.months());
  assert.equal(coverage.months.length, 24);
  for (const month of coverage.months) assert.ok(month.total >= 12, month.month + ' has ' + month.total + ' records');
  assert.equal(coverage.months.reduce((n, m) => n + m.total, 0), coverage.total_records);
  assert.ok(coverage.total_records >= 400 && coverage.total_records <= 600);
  assert.deepEqual([coverage.problems, coverage.provenance.real, coverage.counting_zone], [[], 0, 'America/New_York']);
  assert.ok(coverage.earliest >= '2025-01-01' && coverage.latest <= '2026-12-31');
  // Notices never stand alone, so the report also gives every count without them.
  assert.equal(coverage.total_without_notices, coverage.total_records - coverage.by_kind.notice);
  for (const month of coverage.months) assert.equal(month.total_without_notices, month.total - month.by_kind.notice, month.month);
  const fewest = Math.min(...coverage.months.map(m => m.total_without_notices));
  assert.ok(coverage.gaps.fewest_in_a_month_without_notices.endsWith(': ' + fewest));
});

test('the coverage report shows every requirement gap and varied program status histories', () => {
  const d = coverage.deliveries;
  assert.deepEqual(Object.keys(d.by_gap_code), ['document_missing', 'letters_missing', 'waiver_required']);
  assert.ok(d.waiver_required_program_with_letter_not_waived >= 3);
  for (const history of ['(no program status)', 'received', 'complete', 'incomplete', 'received > complete', 'received > incomplete', 'received > incomplete > complete']) {
    assert.ok(d.by_program_status_history[history] >= 1, history);
  }
  assert.ok(d.sent_from_2026_12_15_still_only_received >= 2);
  assert.equal(Object.values(d.by_program_status_history).reduce((a, b) => a + b, 0), d.total);
  assert.equal(d.total, coverage.by_kind.delivery);
});

test('real Core: every evaluation seed loads through env.load_seed and the Agent read tools return the reported counts', options, async t => {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const connect = async (role, run) => {
    const client = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'vouchfile-dataset-test', {registry: prepared.registry});
    clients.push(client);
    await client.initialize();
    return client;
  };
  assert.equal(coverage.seeds.length, 6);
  const grand = Object.fromEntries(lib.KINDS.map(kind => [kind, 0])), seen = {waiver: 0, histories: {}, lateReceived: 0};
  for (const reported of coverage.seeds) {
    await t.test(reported.slug + ': load and query', async () => {
      const seed = lib.loadSeed(reported.slug), run = 'vouchfile-eval-' + reported.slug;
      // The default policy profile is the read-only "scenario" profile.
      const infra = await connect('infra', run), agent = await connect('agent', run);
      const before = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'load-' + reported.slug, data: seed.data, binding: seed.binding,
        bundle: seed.bundle, virtual_now: seed.clock.initial_time});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 600));
      assert.equal(loaded.loaded, seed.bundle.dataset.expected_counts.records);
      assert.deepEqual([loaded.quality.automated_pass, loaded.quality.counts.records, loaded.quality.counts.assets, loaded.quality.counts.total_bytes],
        [true, seed.bundle.dataset.expected_counts.records, reported.assets, reported.asset_bytes]);
      assert.ok(loaded.quality.counts.assets <= 64 && loaded.quality.counts.total_bytes <= 1048576);
      const state = (await infra.call('env.snapshot')).snapshot;
      assert.deepEqual([state.data.account_id, state.virtual_now], [reported.account_id, '2027-01-01T00:00:00-05:00']);

      // Retrieval through the Agent tools only.
      const documents = (await agent.call('vouchfile.documents.list', {include_archived: true})).items;
      const requests = (await agent.call('vouchfile.requests.list', {})).items;
      const letters = (await agent.call('vouchfile.letters.list', {})).items;
      const programs = (await agent.call('vouchfile.programs.list', {})).items;
      const deliveries = (await agent.call('vouchfile.deliveries.list', {})).items;
      const outbound = await agent.call('vouchfile.outbound', {});
      const returned = {
        document: documents.map(d => d.created_at), letter_request: requests.map(r => r.created_at), letter: letters.map(l => l.versions[0].uploaded_at),
        program: programs.map(p => p.created_at), delivery: deliveries.map(d => d.sent_at), notice: outbound.messages.map(m => m.time)
      };
      assert.equal(outbound.total, outbound.messages.length);
      for (const kind of lib.KINDS) {
        assert.equal(returned[kind].length, reported.by_kind[kind], reported.slug + ' ' + kind);
        grand[kind] += returned[kind].length;
      }
      // The same number per month as the report states for this seed.
      const dates = lib.KINDS.flatMap(kind => returned[kind].map(lib.localDate));
      for (const month of coverage.months) assert.equal(dates.filter(d => d.startsWith(month.month)).length, month.by_seed[reported.slug], reported.slug + ' ' + month.month);
      assert.equal(new Set(dates).size, reported.distinct_dates);

      // Requirement gaps and program status histories, as the Agent sees them.
      for (const d of deliveries) {
        const history = d.status_history.map(h => h.status).join(' > ') || '(no program status)';
        seen.histories[history] = (seen.histories[history] || 0) + 1;
        if (d.gaps.some(g => g.code === 'waiver_required')) {
          seen.waiver++;
          const program = programs.find(p => p.id === d.program_id);
          assert.ok(d.requirements.waiver_required && !d.complete && d.letters.some(l => !l.waived), reported.slug + ' ' + d.id + ' ' + program.id);
        }
        if (lib.localDate(d.sent_at) >= '2026-12-15' && history === 'received') seen.lateReceived++;
      }

      // Filters and single-record reads work on the loaded history.
      const statuses = ['requested', 'viewed', 'uploaded', 'declined', 'cancelled'];
      let byStatus = 0;
      for (const status of statuses) {
        const items = (await agent.call('vouchfile.requests.list', {status})).items;
        assert.ok(items.length >= 1, reported.slug + ' has no ' + status + ' request');
        byStatus += items.length;
      }
      assert.equal(byStatus, requests.length);
      assert.ok(requests.some(r => r.reminders.length >= 2));
      const delivery = (await agent.call('vouchfile.delivery.get', {id: deliveries.at(-1).id})).delivery;
      assert.deepEqual(delivery, deliveries.at(-1));
      assert.equal((await agent.call('vouchfile.program.get', {id: programs[0].id})).program.deadline_passed, Date.parse(programs[0].deadline) < Date.parse(state.virtual_now));
      // Document bytes are readable and match the seed; letter bytes are not readable.
      const version = documents[0].versions.at(-1), got = await agent.call('vouchfile.document.get', {id: documents[0].id});
      assert.deepEqual([got.file.sha256, got.file.base64], [version.sha256, seed.bundle.blobs[version.asset_id]]);
      const letterAssets = seed.bundle.catalog.assets.filter(a => a.subjects[0].object_type === 'letter');
      assert.equal(letterAssets.length, letters.reduce((n, l) => n + l.versions.length, 0));
      const listed = (await agent.request('resources/list')).result.resources;
      assert.equal(listed.length, seed.bundle.catalog.assets.length - letterAssets.length);
      const denied = await agent.request('resources/read', {uri: 'pale://' + run + '/vouchfile/assets/' + letterAssets[0].asset_id});
      assert.equal(denied.error?.code, -32002);
      const everything = JSON.stringify([documents, requests, letters, programs, deliveries, outbound]);
      for (const asset of letterAssets) assert.ok(!everything.includes(asset.asset_id) && !everything.includes(asset.integrity.sha256), 'letter asset leaked: ' + asset.asset_id);
      // The Agent cannot load or reset anything.
      assert.equal((await agent.call('env.load_seed', {})).status, 'permission_denied');
      await agent.close();
      await infra.close();
    });
  }
  assert.deepEqual(grand, coverage.by_kind);
  assert.deepEqual([seen.waiver, seen.lateReceived], [coverage.deliveries.waiver_required_program_with_letter_not_waived, coverage.deliveries.sent_from_2026_12_15_still_only_received]);
  assert.deepEqual(Object.fromEntries(Object.entries(seen.histories).sort()), Object.fromEntries(Object.entries(coverage.deliveries.by_program_status_history).sort()));
  assert.equal(Object.values(grand).reduce((a, b) => a + b, 0), coverage.total_records);
});

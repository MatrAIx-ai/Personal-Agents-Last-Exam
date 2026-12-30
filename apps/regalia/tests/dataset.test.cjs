'use strict';
// Load and query check of the evaluation dataset on the real public Core: every seed under datasets/evaluation loads
// through env.load_seed, and the Agent read tools return, kind by kind, the record counts that coverage.json states.
// Needs the public checkout (or PALE_RUNTIME_ROOT); skipped when this package directory stands alone.
// Run from the package: node --test tests/dataset.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('../scripts/dataset-lib.cjs');
const {report} = require('../scripts/dataset-report.cjs');

const appDir = path.resolve(__dirname, '..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const RUN = 'regalia-dataset-test';
const options = {skip: runtime ? false : 'public runtime not found next to this package'};

// Counts per record kind as the Agent sees them, from read tools only.
async function countsFromTools(agent) {
  const call = async (name, args = {}) => {
    const result = await agent.call(name, args);
    assert.ok(!result.status || result.status === 'ok', name + ': ' + JSON.stringify(result).slice(0, 300));
    return result;
  };
  const documents = (await call('regalia.documents.list')).items;
  const committee = await call('regalia.committee.get');
  const defenses = (await call('regalia.defense.get')).items;
  const copies = (await call('regalia.submissions.list', {kind: 'committee_copy'})).items;
  const formats = (await call('regalia.submissions.list', {kind: 'format'})).items;
  const status = await call('regalia.status.get');
  const filed = await call('regalia.application.get');
  const outbound = await call('regalia.outbound'), notices = outbound.messages;
  assert.equal(outbound.total, notices.length);
  return {
    document_version: documents.reduce((n, d) => n + d.versions.length, 0),
    committee_proposal: committee.proposals.length,
    member_response: committee.proposals.reduce((n, p) => n + p.responses.length, 0),
    defense_request: defenses.length,
    committee_copy: copies.length,
    format_submission: formats.length,
    format_review: formats.filter(s => s.review).length,
    delay_request: defenses.reduce((n, d) => n + d.delays.length, 0),
    application: filed.application ? 1 : 0,
    application_message: filed.application ? filed.application.messages.length : 0,
    deposit: status.deposit.record ? 1 : 0,
    notice: notices.length
  };
}

test('evaluation dataset: every seed loads through env.load_seed and the read tools return the reported counts', options, async t => {
  const expected = JSON.parse(fs.readFileSync(path.join(lib.DATASET_DIR, 'coverage.json'), 'utf8'));
  assert.deepEqual(expected, report(), 'coverage.json is stale; run node scripts/dataset-report.cjs --write');
  assert.equal(expected.problems.length, 0, expected.problems.join('; '));
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  const connect = async (role, opts = {}) => {
    const client = new Client(prepared.app, role, RUN, path.join(prepared.root, 'state'), RUN, {registry: prepared.registry, ...opts});
    clients.push(client);
    await client.initialize();
    return client;
  };
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const infra = await connect('infra', {initialProfile: 'scenario'}), agent = await connect('agent');
  let total = 0;
  for (const entry of expected.seeds) {
    await t.test(entry.slug, async () => {
      const seed = lib.loadSeed(entry.slug), state = (await infra.call('env.snapshot')).snapshot;
      const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'load-' + entry.slug,
        data: seed.data, binding: seed.binding, virtual_now: seed.clock.initial_time, bundle: seed.bundle, policies: state.policies});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 600));
      const counts = await countsFromTools(agent);
      assert.deepEqual(counts, entry.by_kind);
      assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), entry.total);
      assert.equal((await agent.request('resources/list')).result.resources.length, entry.assets);
      total += entry.total;
    });
  }
  assert.equal(total, expected.total_records);
});

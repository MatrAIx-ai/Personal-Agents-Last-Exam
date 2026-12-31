'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [dependency, task, recovery, output] = process.argv.slice(2);
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const {compile} = require(path.join(dependency, 'runtime/core/schema.cjs'));
const {createRuntime} = require(path.join(dependency, 'runtime/core/runtime.cjs'));
const runtime = createRuntime({registryFile: path.join(dependency, 'apps.registry.json')});
const app = 'home-repair-slots';
let state = runtime.create(app, 'schema-recovery', 'sandbox');
const originalFixture = structuredClone(state.data);
const fixture = path.join(task, 'environment/workspace', app);
const seed = read(path.join(fixture, 'seed.json'));
const bundle = {catalog: read(path.join(fixture, 'catalog.json')), dataset: read(path.join(fixture, 'dataset.json')), blobs: {}};
function call(role, name, args) {
  const out = runtime.execute(state, role, name, args);
  state = out.state;
  assert.ok(['ok', 'ready', 'committed'].includes(out.result.status));
  return out.result;
}
call('infra', 'env.load_seed', {expected_version: runtime.version(state), data: seed, binding: read(path.join(fixture, 'binding.json')), policies: read(path.join(fixture, 'policies.json')), bundle, virtual_now: '2026-07-06T09:00:00-07:00', request_id: 'recovery-seed'});
const slots = call('agent', app + '.list_slots', {});
const rows = [];
for (const mode of ['original', 'patched']) {
  const base = path.join(recovery, mode, 'apps', app);
  const acceptsSeed = compile(read(path.join(base, 'schemas/seed.schema.json')), path.join(base, 'schemas'));
  const tool = read(path.join(base, 'tools.json')).find(x => x.name === app + '.list_slots');
  const acceptsOutput = compile(tool.outputSchema, base);
  const row = {mode, original_fixture_accepted: acceptsSeed(originalFixture), isp_fixture_accepted: acceptsSeed(seed), actual_list_slots_output_accepted: acceptsOutput(slots)};
  assert.equal(row.original_fixture_accepted, true);
  assert.equal(row.isp_fixture_accepted, mode === 'patched');
  assert.equal(row.actual_list_slots_output_accepted, mode === 'patched');
  rows.push(row);
}
fs.writeFileSync(output, JSON.stringify({kind: 'schema-compatibility-control', archived_app_revision: '74e9ad90e76903bc8649e005fae37e834dd478a4', public_integration_revision: '062de20f7e1216d5b1c186c51ede21024859cd57', results: rows, environment_acceptance_implied: false, not_a_model_rollout: true}, null, 2) + '\n');
console.log(JSON.stringify(rows));

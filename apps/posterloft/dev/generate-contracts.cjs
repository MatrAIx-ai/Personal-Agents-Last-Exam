#!/usr/bin/env node
'use strict';
// Writes the committed contract files from dev/contracts.cjs: the tool list, the seed and event
// schemas, the fixture policies and the contribution descriptor (all of which repeat tool names).
//   node dev/generate-contracts.cjs          rewrite
//   node dev/generate-contracts.cjs --check  fail when a committed file differs
const fs = require('node:fs');
const path = require('node:path');
const contracts = require('./contracts.cjs');

const root = path.resolve(__dirname, '..');
const tools = contracts.tools();
const names = tools.map(t => t.name);
const reads = tools.filter(t => t.read_only).map(t => t.name);
const INFRA = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];

const contribution = {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: contracts.APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    {interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}))},
    {interface_id: 'infra-mcp', transport: 'mcp.stdio', audience: ['infra'], status: 'implemented', entrypoint_ref: 'service.cjs --role infra',
      operations: INFRA.map(name => ({name, effect: 'admin', caller: 'infra'}))},
  ],
  state: {
    owner: 'app', isolation_keys: ['run_id', 'app_id'], seed_schema_ref: 'schemas/seed.schema.json', snapshot_includes_assets: true, reset_scope: 'app_instance',
    version_checks: 'implemented', idempotent_writes: 'implemented',
    concurrency_control: 'Per-App lock and optimistic epoch/revision check; one attendee account per App instance, the conference acts through Infra events on the same records',
    commit_confirmation: 'committed + epoch/revision + App receipt ID listed by posterloft.activity.list; a refused write or a rejected event preserves business state',
    outbox_atomic_with_business_state: 'unsupported',
  },
  events: {accepts: contracts.EVENT_TYPES.map(type => ({type, schema_ref: 'schemas/events.schema.json', status: 'implemented'})), emits: [], trigger_owner: 'task_and_infra'},
  shared_data: {identity_binding_ref: 'fixtures/binding.json', account_model_ref: 'schemas/seed.schema.json', cross_app_references: false, asset_catalog_refs: ['assets.catalog.json']},
  gui_ref: 'gui.json', notification_channels: [],
  subscriptions: {business_owner: 'source_app', routing_owner: 'infra', task_binding_required: true, preferences_seed_ref: null, status: 'unsupported'},
  dependencies: {core_api: '1.2.0', required_apps: [], services: []},
  extensions: [],
  asset_runtime: {implemented_descriptor_versions: ['pale.asset-descriptor.v1'], implemented_mime_types: [], implemented_storage_adapters: [], max_assets: 64, max_bundle_bytes: 1048576},
  messaging: {publishes: [], receives: [], envelope: 'cloudevents/1.0'},
};

const targets = {
  'tools.json': tools,
  'schemas/seed.schema.json': contracts.seedSchema(),
  'schemas/events.schema.json': contracts.eventsSchema(),
  'fixtures/policies.json': {scenario: {allow: reads, constraints: {}}, sandbox: {allow: names, constraints: {}}},
  'contribution/contribution.json': contribution,
};
const check = process.argv.includes('--check');
let drift = 0;
for (const [rel, value] of Object.entries(targets)) {
  const file = path.join(root, rel);
  const text = JSON.stringify(value, null, 2) + '\n';
  const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
  if (check) { if (!same) { console.error(`drift: ${rel}`); drift += 1; } }
  else if (!same) fs.writeFileSync(file, text);
}
if (drift) process.exit(1);
console.log(`${check ? 'checked' : 'wrote'} ${Object.keys(targets).length} contract files (${tools.length} tools, ${contracts.EVENT_TYPES.length} events)`);

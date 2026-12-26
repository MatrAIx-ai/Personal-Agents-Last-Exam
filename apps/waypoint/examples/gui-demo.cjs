#!/usr/bin/env node
'use strict';
// Starts Waypoint Rewards' web pages on an account from the evaluation dataset.
//
//   node apps/waypoint/examples/gui-demo.cjs [--port 4572] [--state-dir DIR] [--run NAME]
//
// It loads one dataset seed (gui-demo.json names it) through Core at the clock given there, applies
// the events listed there as Infra (two transfer bonuses and points combined from the other
// household member), makes the transfer listed there with the Agent's own MCP tools, and serves
// the pages on the public Web Host. Everything on the pages is that run's App state.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
// Started again on the same run, it prepares the account afresh: what was changed on the pages is gone.
// The runtime is loaded when a run is prepared or served, so tests can use the helpers here on their own.
const runtime = () => ({Client:require(path.join(root, 'runtime/client.cjs')).Client, start:require(path.join(root, 'runtime/web/server.cjs')).start});
const plan = require('./gui-demo.json');
const APP = 'waypoint', registry = path.join(root, 'registry.points.json');

function option(name, fallback) { const i = process.argv.indexOf('--' + name); return i < 0 ? fallback : process.argv[i + 1]; }

async function prepare({run, stateDir}) {
  const {seed, binding} = JSON.parse(fs.readFileSync(path.join(root, 'apps', APP, 'data/corpus', plan.seed + '.json')));
  const plugin = require(path.join(root, 'apps', APP, 'plugin.cjs')), descriptor = require(path.join(root, 'apps', APP, 'data/dataset.json'));
  const {Client} = runtime();
  const infra = new Client(APP, 'infra', run, stateDir, APP + '-gui-demo', {registry, initialProfile:'sandbox'});
  const agent = new Client(APP, 'agent', run, stateDir, APP + '-gui-demo-agent', {registry});
  await infra.initialize();
  try {
    // A run that was prepared before still holds its receipts and whatever was changed on the pages, so the
    // preparation always starts from a reset and the same command can be repeated with the same --state-dir and --run.
    const found = await infra.call('env.snapshot'), cleared = await infra.call('env.reset', {expected_version:found.version, profile:'sandbox'});
    assert.equal(cleared.status, 'ready', JSON.stringify(cleared).slice(0, 400));
    const snap = await infra.call('env.snapshot'), bundle = structuredClone(snap.snapshot.resources.bundle);
    bundle.dataset = {...structuredClone(descriptor), expected_counts:{records:plugin.records(seed).length, assets:0}};
    bundle.catalog.assets = []; bundle.blobs = {};
    const loaded = await infra.call('env.load_seed', {expected_version:snap.version, request_id:'gui-demo-load', data:seed, binding,
      policies:snap.snapshot.policies, bundle, virtual_now:plan.now});
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 400));
    await agent.initialize();
    for (const event of plan.events || []) {
      const out = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event});
      assert.equal(out.status, 'committed', JSON.stringify(out).slice(0, 400));
    }
    for (const [i, t] of (plan.transfers || []).entries()) {
      const read = await agent.call('waypoint.partners');
      const out = await agent.call(t.tool, {...t.args, expected_version:read.version, request_id:'gui-demo-send-' + (i + 1)});
      assert.equal(out.status, 'committed', JSON.stringify(out).slice(0, 400));
    }
  } finally { await agent.close().catch(() => {}); await infra.close(); }
}

async function main() {
  const stateDir = path.resolve(option('state-dir', fs.mkdtempSync(path.join(os.tmpdir(), APP + '-gui-demo-'))));
  const run = option('run', APP + '-gui-demo');
  await prepare({run, stateDir});
  const host = await runtime().start({app:APP, registry, run, stateDir, profile:'sandbox', port:Number(option('port', 0))});
  console.log('Waypoint Rewards, ' + plan.seed + ', ' + plan.now + '\n' + host.accessUrl);
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => host.close().finally(() => process.exit(0)));
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = {prepare, plan, registry};

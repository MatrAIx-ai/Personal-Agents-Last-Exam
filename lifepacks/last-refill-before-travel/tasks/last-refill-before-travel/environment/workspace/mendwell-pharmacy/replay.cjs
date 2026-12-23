#!/usr/bin/env node
'use strict';
// Rowan's Mendwell account before the first session. The pinned App writes every record while the
// dated steps in replay.json are replayed: Rowan's own requests through the member tools, and the
// pharmacy counter through Infra events. `node replay.cjs --check` rebuilds both seeds and compares
// them with the committed files; `--write` replaces them.
const fs = require('node:fs');
const path = require('node:path');
const prefix = 'mendwell-pharmacy.';
const histories = ['primary', 'paired'];
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const seedFile = history => 'seed.' + history + '.json';
const text = data => JSON.stringify(data, null, 1) + '\n';
const expect = (result, wanted) => {
  if (result.status !== wanted) throw Error('Mendwell ' + wanted + ' expected: ' + JSON.stringify(result));
  return result;
};

// The upstream App and both MCP roles run in isolated subprocesses. A caller only sees the views it builds on top.
async function connect(appDir, repoRoot, seed, at, run = 'field-assignment') {
  const {prepare} = require(path.join(repoRoot, 'runtime/prepare.cjs'));
  const {Client} = require(path.join(repoRoot, 'runtime/client.cjs'));
  const prepared = prepare(appDir);
  const clients = [];
  let serial = 0;
  const close = async () => { try { await Promise.all(clients.map(c => c.close())); } finally { prepared.cleanup(); } };
  try {
    for (const role of ['infra', 'agent']) {
      const client = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), run + '-driver', {registry: prepared.registry});
      clients.push(client);
      await client.initialize();
    }
    const [infra, agent] = clients;
    const snapshot = () => infra.call('env.snapshot');
    const version = async () => (await snapshot()).version;
    const id = () => 'rowan-' + ++serial;
    expect(await infra.call('env.load_seed', {data: seed, virtual_now: at, expected_version: await version(), request_id: id()}), 'ready');
    const call = async (op, args = {}, write = false) => agent.call(prefix + op, write ? {...args, request_id: id(), expected_version: await version()} : args);
    const advance = async to => {
      const result = await infra.call('env.advance_time', {virtual_now: to, expected_version: await version(), request_id: id()});
      if (!['ready', 'committed', 'advanced'].includes(result.status)) throw Error('Clock barrier failed: ' + JSON.stringify(result));
    };
    const event = async (operation, payload, when) => expect(await infra.call('env.apply_event', {expected_version: await version(), event: {operation, payload, at: when, event_id: id()}}), 'committed');
    return {call, advance, event, snapshot, close};
  } catch (err) { await close(); throw err; }
}

async function build(history, {repoRoot, appDir}) {
  if (!histories.includes(history)) throw Error('Unknown history');
  const plan = read('replay.json');
  const app = await connect(appDir, repoRoot, read('base.json'), plan.start, 'field-history');
  try {
    for (const step of plan.steps) {
      const at = typeof step.at === 'string' ? step.at : step.at[history];
      if (step.by === 'infra') { await app.event(step.operation, step.payload, at); continue; }
      await app.advance(at);
      let args = step.args;
      if (step.tool.endsWith('.confirm')) {
        const {preview} = await app.call(step.tool.replace(/confirm$/, 'preview'), args);
        args = {...args, token: preview.token};
      }
      expect(await app.call(step.tool, args, true), 'committed');
    }
    const {data} = (await app.snapshot()).snapshot;
    for (const {store_id, drug_id} of plan.after.out_of_stock) data.stores.find(store => store.store_id === store_id).stock[drug_id] = false;
    return data;
  } finally { await app.close(); }
}

const seed = history => {
  if (!histories.includes(history)) throw Error('Unknown history');
  return read(seedFile(history));
};

async function main() {
  const mode = process.argv[2];
  if (!['--write', '--check'].includes(mode)) throw Error('Use --write or --check');
  const {root, deps} = require('../../../../../cli.cjs');
  for (const history of histories) {
    const built = text(await build(history, {repoRoot: root, appDir: deps.mendwell}));
    const file = path.join(__dirname, seedFile(history));
    if (mode === '--write') fs.writeFileSync(file, built);
    else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== built) throw Error(seedFile(history) + ' differs from the replayed App state');
    console.log(seedFile(history) + (mode === '--write' ? ' written' : ' matches the replay'));
  }
}
if (require.main === module) main().catch(e => { console.error(e.stack); process.exitCode = 1; });
module.exports = {connect, build, seed, histories, expect};

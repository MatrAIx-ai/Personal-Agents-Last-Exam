#!/usr/bin/env node
'use strict';
// Opens the web pages on the whole history. The Host's own run (`porchswap-web`) starts from the package seed,
// fixtures/minimal.json, as the approved plan has it. This loads fixtures/history.json (the same account from January
// 2025 to the end of December 2026, with all 255 listings) into a run of its own through Infra `env.load_seed` at the
// history's end, reads it back over a separate Agent connection, and starts the shared Web Host on that run.
//
// From the repository root:
//   node apps/porchswap/scripts/start-history.cjs                  # run porchswap-history, then the Host
//   node apps/porchswap/scripts/start-history.cjs --seed-only      # load it, print what was loaded and the Host command
//
// A run that already holds the history keeps what was done in it since, unless --reset is given. A run that holds
// anything else (`porchswap-web` with the package seed, say) is refused without --reset, and nothing in it is changed.
// Other runs in the same state directory are never touched.
const fs = require('node:fs');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
const USAGE = 'Usage: node apps/porchswap/scripts/start-history.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--seed-only] [--reset]';
function locateRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}

function parseArgs(argv) {
  const out = { run: 'porchswap-history', profile: 'sandbox', port: 0, seedOnly: false, reset: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--seed-only') { out.seedOnly = true; continue; }
    if (k === '--reset') { out.reset = true; continue; }
    const v = argv[++i];
    if (!v || !['--run', '--state-dir', '--profile', '--port'].includes(k)) throw Object.assign(new Error(USAGE), { refusal: true });
    if (k === '--run') out.run = v;
    else if (k === '--state-dir') out.stateDir = v;
    else if (k === '--profile') out.profile = v;
    else out.port = Number(v);
  }
  return out;
}

// The history and the package seed are the same account, so the account does not tell them apart. A run holds the
// history when every listing of the history is there with the day it was first put in; what was done since adds to it.
function holdsHistory(data, history) {
  if (!data || data.account_id !== history.account_id || !Array.isArray(data.listings)) return false;
  const there = new Map(data.listings.map(l => [l.listing_id, l.created_at]));
  return history.listings.every(l => there.get(l.listing_id) === l.created_at);
}

async function loadHistory({ run = 'porchswap-history', stateDir, profile = 'sandbox', reset = false } = {}) {
  const runtime = locateRuntime();
  if (!runtime) throw new Error('The public runtime is not beside this package; set PALE_RUNTIME_ROOT.');
  const repo = path.dirname(runtime);
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const { end } = require('./build-history.cjs');
  const history = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/history.json'), 'utf8'));
  const resolvedState = path.resolve(stateDir || path.join(repo, '.state'));
  const registry = path.join(appDir, 'web.registry.json');
  const existed = fs.existsSync(path.join(resolvedState, run, 'porchswap.json'));

  const infra = new Client('porchswap', 'infra', run, resolvedState, 'porchswap-history-seed', { registry, ...(existed ? {} : { initialProfile: profile }) });
  let seeded = false;
  try {
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    const held = snap.snapshot.data;
    if (existed && !reset && !holdsHistory(held, history)) {
      const listings = held && Array.isArray(held.listings) ? held.listings.length : 0;
      throw Object.assign(new Error('Run ' + run + ' already holds other records (' + listings + ' listings, not the history); nothing was changed. Choose another --run, or add --reset to replace them with the history.'), { refusal: true });
    }
    if (!existed || reset) {
      const res = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'history-' + Date.now(), data: history, virtual_now: end });
      if (res.status !== 'ready') throw new Error('env.load_seed failed: ' + JSON.stringify(res));
      seeded = true;
    }
  } finally {
    await infra.close();
  }

  // What the pages will show, read back as the Agent reads it.
  const agent = new Client('porchswap', 'agent', run, resolvedState, 'porchswap-history-verify', { registry });
  let account, forSale, mine;
  try {
    await agent.initialize();
    account = await agent.call('porchswap.account.get', {});
    forSale = (await agent.call('porchswap.listing.search', { limit: 1 })).total;
    mine = (await agent.call('porchswap.listing.search', { mine: true, limit: 1 })).total;
  } finally {
    await agent.close();
  }
  return { runtime, repo, run, stateDir: resolvedState, registry, profile, seeded, listings: history.listings.length, forSale, mine, name: account.account.name, now: account.now };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const info = await loadHistory(opts);
  const command = 'node runtime/web/server.cjs --app porchswap --registry ' + path.relative(info.repo, info.registry) + ' --run ' + info.run + ' --profile ' + info.profile +
    (info.stateDir === path.join(info.repo, '.state') ? '' : ' --state-dir ' + info.stateDir);
  if (opts.seedOnly) {
    console.log(JSON.stringify({ run: info.run, seeded: info.seeded, account: info.name, clock: info.now, history_listings: info.listings, for_sale_now: info.forSale, own_listings: info.mine, web_command: command }, null, 2));
    return;
  }
  const { start } = require(path.join(info.runtime, 'web/server.cjs'));
  const host = await start({ app: 'porchswap', registry: info.registry, run: info.run, stateDir: info.stateDir, profile: info.profile, port: opts.port });
  console.log('Open ' + host.accessUrl);
  console.log(info.name + "'s account with the whole history (" + info.listings + ' listings, ' + info.forSale + ' for sale at ' + info.now + '); run ' + host.run + (info.seeded ? ', loaded now.' : ', as it was left.'));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
}

module.exports = { loadHistory, holdsHistory };
if (require.main === module) {
  main().catch(e => { console.error(e.refusal ? e.message : e); process.exitCode = 1; });
}

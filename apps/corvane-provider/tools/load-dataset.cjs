#!/usr/bin/env node
'use strict';
/*
 * Loads the delivered dataset into a local run through Core (env.load_seed over an Infra connection),
 * and optionally serves it on the Web Host. Run from a checkout of the repository: it uses
 * runtime/client.cjs and runtime/web/server.cjs, which are not part of this package.
 *   node apps/corvane-provider/tools/load-dataset.cjs [--state-dir DIR] [--run RUN] [--registry FILE]
 *     [--profile sandbox|scenario] [--at INSTANT] [--serve [--port N]]
 * --at loads the seed as it stood at that instant (tools/cut-seed.cjs) with that clock; the default
 * is the whole dataset at the end of the window. A new run gets the sandbox profile, so every
 * operation, writes included, can be tried by hand; --profile scenario gives the read-only set. An
 * existing run keeps the profile it was created with. --serve then starts the Web Host on the same
 * run and state and prints its address. With --serve --port N, a port that cannot be used (one in use,
 * above all) stops the tool before anything is loaded: the run may be the one still served on that
 * port. The check is made once, just before loading.
 */
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const repo = path.resolve(pkg, '../..');

async function load({stateDir = path.join(repo, '.state'), run = 'corvane-dataset', at = null, registry = path.join(pkg, 'registry.json'), profile = 'sandbox'} = {}) {
  if (!['sandbox', 'scenario'].includes(profile)) throw new Error('The profile must be sandbox or scenario: ' + profile);
  const {Client} = require(path.join(repo, 'runtime/client.cjs'));
  const {FILES, reference} = require('./build-dataset.cjs');
  const {cutSeed} = require('./cut-seed.cjs');
  const seed = JSON.parse(fs.readFileSync(path.join(pkg, FILES.seed), 'utf8'));
  const data = at ? cutSeed(seed, at) : seed, virtualNow = at || reference().portal.virtual_now;
  const client = new Client('corvane-provider', 'infra', run, path.resolve(stateDir), 'corvane-load-dataset', {registry: path.resolve(registry), initialProfile: profile});
  try {
    await client.initialize();
    const snapshot = await client.call('env.snapshot', {});
    const result = await client.call('env.load_seed', {expected_version: snapshot.version, data, virtual_now: virtualNow});
    if (result.status !== 'ready') throw new Error('env.load_seed refused the dataset: ' + JSON.stringify(result));
    return {run, stateDir: path.resolve(stateDir), virtualNow, records: result.loaded};
  } finally {
    await client.close();
  }
}

// Why port cannot be used on 127.0.0.1, where the Web Host listens: null when it is free, else the
// error code (EADDRINUSE when something holds it).
function portProblem(port) {
  return new Promise(resolve => {
    const probe = net.createServer();
    probe.once('error', error => resolve(error.code || 'error'));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(null)));
  });
}

module.exports = {load};

if (require.main === module) {
  const stop = message => { console.error(message); process.exit(2); };
  const args = {};
  for (let i = 2; i < process.argv.length; i++) {
    const k = process.argv[i];
    if (k === '--serve') args.serve = true;
    else if (['--state-dir', '--run', '--registry', '--profile', '--at', '--port'].includes(k) && process.argv[i + 1]) args[k.slice(2)] = process.argv[++i];
    else stop('Usage: load-dataset.cjs [--state-dir DIR] [--run RUN] [--registry FILE] [--profile sandbox|scenario] [--at INSTANT] [--serve [--port N]]');
  }
  if (args.port !== undefined && !args.serve) stop('--port needs --serve.');
  if (args.port !== undefined && (!/^[0-9]+$/.test(args.port) || Number(args.port) > 65535)) stop('--port must be a number from 0 to 65535: ' + args.port);
  if (args.profile !== undefined && !['sandbox', 'scenario'].includes(args.profile)) stop('--profile must be sandbox or scenario: ' + args.profile);
  if (args.at !== undefined && !require('./cut-seed.cjs').isInstant(args.at)) stop('--at must be an ISO date-time with an offset, e.g. 2026-03-01T12:00:00-07:00: ' + args.at);
  const registry = args.registry ? path.resolve(args.registry) : path.join(pkg, 'registry.json'), profile = args.profile || 'sandbox';
  const port = args.port ? Number(args.port) : 0;
  (port ? portProblem(port) : Promise.resolve(null)).then(problem => {
    if (problem === 'EADDRINUSE') stop('Port ' + port + ' is already in use on 127.0.0.1, so nothing was loaded and the run is unchanged. If a portal of this run is open there, keep using it: a new start replaces the run\'s data. Otherwise choose another --port, or stop what is using it.');
    if (problem) stop('Port ' + port + ' cannot be used on 127.0.0.1 (' + problem + '), so nothing was loaded and the run is unchanged. Choose another --port.');
    return load({stateDir: args['state-dir'], run: args.run, at: args.at, registry, profile});
  }).then(async loaded => {
    console.log('Loaded the dataset into run ' + loaded.run + ' (state ' + loaded.stateDir + ', clock ' + loaded.virtualNow + ', ' + loaded.records + ' records).');
    if (!args.serve) return;
    const host = await require(path.join(repo, 'runtime/web/server.cjs')).start({app: 'corvane-provider', registry,
      run: loaded.run, stateDir: loaded.stateDir, profile, port});
    console.log('Open ' + host.accessUrl);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}

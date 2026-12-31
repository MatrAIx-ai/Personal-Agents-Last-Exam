#!/usr/bin/env node
'use strict';
// Starts the public business Web Host for this package on a fresh copy of its default seed (the
// evaluation dataset's December 2026 seed, at its clock), or on another seed of the
// full-window dataset: a month of the nation (2026-11) or four months of a city with an account of
// its own (chicago-2026-04), loaded by Infra with env.load_seed at that seed's clock, from
// clocks.json, and the accounts of fixtures/binding.json; or the synthetic smoke fixture.
//
//   node examples/web.cjs --runtime DIR [--profile sandbox|scenario] [--port N] [--seed 2026-11|chicago-2026-04|minimal]
//
// DIR is the `runtime` directory of a public PALE checkout (1.6.0 or later, with runtime/web);
// PALE_RUNTIME_ROOT=DIR works too. The package is copied into a temporary registry (the
// runtime's prepare.cjs), so nothing in the checkout or this folder is written. Open the
// access link it prints. Seeding, events and the clock stay on the separate Infra MCP
// interface: the page has no such controls. Ctrl+C stops the Host and removes the copy.
const fs = require('node:fs'), path = require('node:path');
const appDir = path.resolve(__dirname, '..');

function options() {
  const out = { runtime: process.env.PALE_RUNTIME_ROOT, profile: 'sandbox' };
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i], value = process.argv[i + 1];
    if (!['--runtime', '--profile', '--port', '--seed'].includes(key) || !value) return null;
    out[key.slice(2)] = key === '--port' ? Number(value) : value;
  }
  const seeds = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window/clocks.json'), 'utf8')).clocks;
  return out.runtime && ['sandbox', 'scenario'].includes(out.profile) && (out.seed === undefined || out.seed === 'minimal' || seeds['seeds/' + out.seed + '.json']) ? out : null;
}
const opts = options();
const root = opts && path.resolve(opts.runtime);
if (!opts || !fs.existsSync(path.join(root, 'web', 'server.cjs')) || !fs.existsSync(path.join(root, 'prepare.cjs'))) {
  console.error('Usage: node examples/web.cjs --runtime DIR [--profile sandbox|scenario] [--port N] [--seed NAME|minimal]\nDIR must be the runtime directory of a public PALE checkout with runtime/web; NAME is a seed of datasets/full-window/seeds (2025-01 to 2026-12, 2026-12-late, or a city\'s, such as chicago-2026-04).');
  process.exit(2);
}
const { prepare } = require(path.join(root, 'prepare.cjs')), { start } = require(path.join(root, 'web', 'server.cjs')), { Client } = require(path.join(root, 'client.cjs'));

(async () => {
  const prepared = prepare(appDir);
  let host;
  const stop = async () => { await host?.close(); prepared.cleanup(); process.exit(0); };
  try {
    host = await start({ app: prepared.app, registry: prepared.registry, stateDir: path.join(prepared.root, 'state'), run: 'web-demo', profile: opts.profile, port: opts.port || 0 });
  } catch (e) { prepared.cleanup(); throw e; }
  let clock = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time, what = 'default seed (full-window dataset, seeds/2026-12.json)';
  if (opts.seed) {
    // Infra loads the seed into the page's run, at the seed's own clock.
    const file = opts.seed === 'minimal' ? 'fixtures/minimal.json' : 'datasets/full-window/seeds/' + opts.seed + '.json';
    const infra = new Client(prepared.app, 'infra', 'web-demo', path.join(prepared.root, 'state'), 'rainshadow-web-seed', { registry: prepared.registry });
    clock = opts.seed === 'minimal' ? JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/minimal.clock.json'), 'utf8')).initial_time
      : JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window/clocks.json'), 'utf8')).clocks['seeds/' + opts.seed + '.json'];
    what = file;
    try {
      await infra.initialize();
      const loaded = await infra.call('env.load_seed', { expected_version: (await infra.call('env.snapshot')).version, data: JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8')), binding: JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/binding.json'), 'utf8')), virtual_now: clock, request_id: 'web-' + opts.seed });
      if (loaded.status !== 'ready') throw new Error('env.load_seed: ' + JSON.stringify(loaded));
    } finally { await infra.close(); }
  }
  console.log('Rainshadow (' + opts.profile + ' profile, ' + what + ', clock ' + clock + ')');
  console.log('Open ' + host.accessUrl);
  console.log('Business pages only. Seeds, events and the clock stay on the Infra MCP interface.');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { stop().catch(() => process.exit(1)); });
})().catch(e => { console.error(e); process.exitCode = 1; });

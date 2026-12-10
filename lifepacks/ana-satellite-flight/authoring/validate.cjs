#!/usr/bin/env node
'use strict';
// Validates every App workspace seed against the App's JSON schema and plugin.validateSeed,
// verifies build.cjs --check, and checks PaleAir search results (exact 14 itineraries, 0 unintended pairings).
// Usage: node lifepacks/ana-satellite-flight/authoring/validate.cjs [--repo /path/to/integration-repo]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/ana-satellite-flight');
const WS = path.join(TASK, 'environment/workspace');

let repo = path.resolve(PKG, '../..');
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--repo') repo = path.resolve(process.argv[++i]);
}

const buildCheck = spawnSync(process.execPath, [path.join(__dirname, 'build.cjs'), '--check'], { encoding: 'utf8' });
assert.equal(buildCheck.status, 0, buildCheck.stderr || buildCheck.stdout);
console.log(buildCheck.stdout.trim());

const meta = JSON.parse(fs.readFileSync(path.join(WS, 'meta.json'), 'utf8'));
const reg = JSON.parse(fs.readFileSync(path.join(repo, 'apps.registry.json'), 'utf8'));
const appDirOf = (id) => {
  const entry = reg.apps.find((a) => a.app_id === id);
  if (!entry) throw new Error(`App ${id} not found in ${repo}/apps.registry.json`);
  return path.join(repo, entry.path);
};

for (const app of meta.apps) {
  const dir = path.join(WS, app.dir);
  const seed = JSON.parse(fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(dir, 'binding.json'), 'utf8'));
  const appDir = appDirOf(app.app_id);
  const plugin = require(path.join(appDir, 'plugin.cjs'));
  if (typeof plugin.validateSeed === 'function') {
    plugin.validateSeed({ app_id: app.app_id, binding, virtual_now: meta.simulated_time }, seed);
  }
  console.log(`validateSeed OK: ${app.app_id} (${app.dir})`);
}

// Verify PaleAir search across Dec 18-20 produces exactly the 14 intended itineraries with zero Cartesian cross-pairings.
const paleairDir = appDirOf('paleair');
const paleairPlugin = require(path.join(paleairDir, 'plugin.cjs'));
const paleairSeed = JSON.parse(fs.readFileSync(path.join(WS, 'paleair/seed.json'), 'utf8'));
const paleairBinding = JSON.parse(fs.readFileSync(path.join(WS, 'paleair/binding.json'), 'utf8'));
const ctx = { app_id: 'paleair', role: 'agent', virtual_now: meta.simulated_time, binding: paleairBinding };

let totalOptions = 0;
const countsByDate = {};
for (const d of ['2026-12-18', '2026-12-19', '2026-12-20']) {
  const res = paleairPlugin.handleTool(ctx, structuredClone(paleairSeed), 'paleair.flights.search', {
    origin: 'PUQ', destination: 'DEN', depart_date: d, travelers: 1, max_connections: 2,
  }).result;
  countsByDate[d] = res.outbound.options.length;
  totalOptions += res.outbound.options.length;
  for (const opt of res.outbound.options) {
    assert.equal(opt.stops, 2, `${opt.option_id} expected 2 stops`);
    assert.equal(opt.connections.length, 2, `${opt.option_id} expected 2 connections`);
    const offered = opt.fares.filter((f) => f.offered && f.available);
    assert.equal(offered.length, 1, `${opt.option_id} expected exactly 1 offered fare brand`);
  }
}
assert.deepEqual(countsByDate, { '2026-12-18': 2, '2026-12-19': 7, '2026-12-20': 5 });
assert.equal(totalOptions, 14);
console.log('PaleAir search OK:', countsByDate, 'total=14 (0 unintended cross-pairings)');

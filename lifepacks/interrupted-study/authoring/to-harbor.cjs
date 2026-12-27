#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const repo = path.resolve(__dirname, '../../..');
const source = path.resolve(__dirname, '..');
const scripts = path.join(repo, 'scripts/lifepack');
const variants = ['delegated-posted', 'delegated-failed', 'review-posted', 'review-failed'];
const args = process.argv.slice(2);
const option = (key, fallback) => {
  const index = args.indexOf(key);
  if (index < 0) return fallback;
  const [, value] = args.splice(index, 2);
  if (!value || value.startsWith('--')) throw new Error(key + ' needs a value.');
  return value;
};
const fixture = option('--fixture', variants[0]);
if (!variants.includes(fixture)) throw new Error('Fixture must be one of: ' + variants.join(', '));
const out = path.resolve(option('--out', '.artifacts/lifepack/interrupted-study-' + fixture));
const node = (script, ...parameters) =>
  execFileSync(process.execPath, [script, ...parameters], { cwd: repo, stdio: 'inherit' });

node(path.join(scripts, 'manifest.cjs'), source, '--check');
let packageDir = source;
let temporary;
try {
  if (fixture !== variants[0]) {
    temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'study-fixture-'));
    packageDir = path.join(temporary, 'interrupted-study');
    fs.cpSync(source, packageDir, { recursive: true });
    const flags = [fixture.startsWith('review') && '--review-only', fixture.endsWith('failed') && '--settlement-failed'].filter(Boolean);
    node(path.join(__dirname, 'build-fixtures.cjs'), packageDir, ...flags);
    node(path.join(scripts, 'manifest.cjs'), packageDir);
  }
  node(path.join(scripts, 'to-harbor.cjs'), path.join(packageDir, 'tasks/interrupted-study'), '--out', out, ...args);
  // The upstream adapter copies this package's App under environment/pale, but uses its
  // shared registry by default. Install the package's locked registry before any run.
  const environment = path.join(out, 'environment');
  const registry = path.join(environment, 'pale/apps.registry.json');
  fs.copyFileSync(path.join(environment, 'task.registry.json'), registry);
  const { createRuntime } = require(path.join(environment, 'pale/runtime/core/runtime.cjs'));
  createRuntime({ registryFile: registry });
  const receipt = path.join(out, 'lifepack-build.json');
  const build = JSON.parse(fs.readFileSync(receipt, 'utf8'));
  build.task_registry = 'environment/pale/apps.registry.json';
  build.fixture = fixture;
  fs.writeFileSync(receipt, JSON.stringify(build, null, 2) + '\n');
} finally {
  if (temporary) fs.rmSync(temporary, { recursive: true, force: true });
}

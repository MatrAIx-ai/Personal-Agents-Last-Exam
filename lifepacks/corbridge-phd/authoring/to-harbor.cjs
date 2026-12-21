#!/usr/bin/env node
'use strict';
// Builds a runnable Harbor directory for one task of this package.
//
//   node lifepacks/corbridge-phd/authoring/to-harbor.cjs <task-id> --out <dir> [--hinted] [--probe] [--force]
//
// It runs the shared builder (scripts/lifepack/to-harbor.cjs) unchanged and then makes one addition.
// The shared builder copies apps/ into the image, including apps/posterloft, but the image starts
// every App from the repository's apps.registry.json, which lists only the seven platform Apps.
// This wrapper lists Posterloft in the build's copy of that registry. Nothing in the repository's
// registry, runtime or shared adapter is changed.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const EXTRA_APPS = ['apps/posterloft'];

const [taskId, ...rest] = process.argv.slice(2);
const outIndex = rest.indexOf('--out');
if (!taskId || outIndex < 0 || !rest[outIndex + 1] || rest.some(a => a.startsWith('--') && !['--out', '--hinted', '--probe', '--force'].includes(a))) {
  console.error('Usage: node authoring/to-harbor.cjs <task-id> --out <dir> [--hinted] [--probe] [--force]');
  process.exit(2);
}
const out = path.resolve(rest[outIndex + 1]);
execFileSync(process.execPath, [path.join(REPO, 'scripts/lifepack/to-harbor.cjs'), path.join(PACKAGE, 'tasks', taskId), ...rest], {stdio: 'inherit'});

const registryFile = path.join(out, 'environment/pale/apps.registry.json');
const registry = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
const added = [];
for (const rel of EXTRA_APPS) {
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'environment/pale', rel, 'app.json'), 'utf8'));
  if (registry.apps.some(a => a.app_id === manifest.app_id)) continue;
  registry.apps.push({app_id: manifest.app_id, version: manifest.version, path: rel});
  added.push(`${manifest.app_id}@${manifest.version}`);
}
fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2) + '\n');

const buildFile = path.join(out, 'lifepack-build.json');
const build = JSON.parse(fs.readFileSync(buildFile, 'utf8'));
build.task_build_wrapper = {name: 'corbridge-phd/authoring/to-harbor.cjs', version: '0.1.0',
  scope: 'Lists contributed Apps in the build copy of apps.registry.json after the shared build. The shared adapter and the repository registry are unchanged.', registered: added};
fs.writeFileSync(buildFile, JSON.stringify(build, null, 2) + '\n');
console.log(`registered in the build: ${added.join(', ') || 'nothing new'}`);

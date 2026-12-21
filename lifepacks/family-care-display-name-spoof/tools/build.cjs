'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const verify = require('./verify-deps.cjs');
const root = path.resolve(__dirname, '..');
const task = path.join(root, 'tasks/family-care-display-name-spoof');
const adapter = path.join(root, '.artifacts/runner/scripts/lifepack');
const variant = process.argv[2] || 'main';
if (!/^[a-z0-9-]+$/.test(variant)) throw Error('Invalid timeline variant');
const out = path.resolve(process.argv[3] || path.join(root, '.artifacts/build', variant));
execFileSync('bash', [path.join(__dirname, 'fetch-deps.sh')], {stdio: 'inherit'});
execFileSync('bash', [path.join(__dirname, 'stage-runner.sh')], {stdio: 'inherit'});
execFileSync(process.execPath, [path.join(adapter, 'to-harbor.cjs'), task, '--out', out,
  '--variant', variant, '--force', ...(variant === 'hinted' ? ['--hinted'] : [])], {stdio: 'inherit'});
const read = file => JSON.parse(fs.readFileSync(file));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const pale = path.join(out, 'environment/pale');
const service = path.join(out, 'environment/pale-task');
const dependency = path.join(pale, 'apps/kinthread');
fs.cpSync(path.join(root, '.deps/.artifacts/kinthread'), dependency, {recursive: true});
verify(dependency);
const registry = path.join(pale, 'apps.registry.json');
const index = read(registry);
index.apps.push({app_id: 'kinthread', version: '1.0.0', path: 'apps/kinthread'});
write(registry, index);
const payload = path.join(service, 'private/seed/kinthread.json');
const seed = read(payload);
const bundle = read(path.join(dependency, 'fixtures/a-family-care/bundle.json'));
// The Osei seed uses the family images and supplies its own records.
bundle.dataset.expected_counts.records = require(path.join(dependency, 'plugin.cjs')).records(seed.data).length;
write(payload, {...seed, bundle});

// Carry one public file between sessions. The collector runs after the regular App snapshot.
const record = read(path.join(out, 'lifepack-build.json'));
const memory = path.join(task, 'environment/workspace/agent/memory.json');
fs.copyFileSync(memory, path.join(out, 'steps', record.steps[0].id, 'workdir/memory.json'));
fs.copyFileSync(memory, path.join(service, 'private/memory-seed.json'));
fs.renameSync(path.join(service, 'pale-task.cjs'), path.join(service, 'adapter-task.cjs'));
fs.copyFileSync(path.join(__dirname, 'collect-memory.cjs'), path.join(service, 'pale-task.cjs'));
record.external_apps = {kinthread: require('../deps.lock.json').revision};
record.memory = 'memory.json';
write(path.join(out, 'lifepack-build.json'), record);
// The stock cross-variant check rebuilds without the external App registration.
for (const step of record.steps) {
  const file = path.join(out, 'steps', step.id, 'solution/reference/variants.json');
  const plans = read(file);
  write(file, {...plans, variants: plans.variants.filter(row => row.variant === variant)});
}

#!/usr/bin/env node
'use strict';
// Local integration only. Never edit the locked runtime, source registry,
// permissions or package in place. The default checkout lacks the eighth App.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { task, app, phone, freshOutput } = require('./tumblebar.cjs');
const { verifyTask } = require('../../../scripts/lifepack/integrity.cjs');
const { digestTree } = require('../../../runtime/verify.cjs');
const root = path.resolve(__dirname, '../../..');
const pkg = path.resolve(__dirname, '..');
const script = name => path.join(root, 'scripts/lifepack', name + '.cjs');
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const json = (file, obj) => fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
verifyTask(task, root);
const out = freshOutput(process.argv[2]);
const copy = path.join(out, 'package');
fs.cpSync(pkg, copy, { recursive: true });
const dir = path.join(copy, path.relative(pkg, task));
const metaPath = path.join(dir, 'environment/workspace/meta.json');
const meta = require(metaPath);
const [pending] = meta.pending_apps;
assert.equal(pending.app_id, 'tumblebar');
assert.equal(pending.account_id, phone.payload.account_id);
meta.apps.push({ app_id: pending.app_id, dir: pending.dir, account_id: pending.account_id, version: pending.version });
delete meta.pending_apps;
json(metaPath, meta);
const timeline = path.join(dir, 'context/timeline.yaml');
const text = fs.readFileSync(timeline, 'utf8');
const eventBlock = text.match(/^# events:\n(?:# +.+\n)+/m)?.[0];
assert.ok(eventBlock && eventBlock.includes(phone.at));
fs.writeFileSync(timeline, text.replace(eventBlock, eventBlock.replace(/^# /gm, '')));
run(script('manifest'), copy);
const build = path.join(out, 'build');
run(script('to-harbor'), dir, '--out', build);
const pale = path.join(build, 'environment/pale');
const registry = path.join(pale, 'apps.registry.json');
const config = require(registry);
assert.ok(!config.apps.some(row => row.app_id === pending.app_id), 'Review shared registration before reusing this overlay');
const dest = path.join(pale, 'apps/tumblebar');
fs.cpSync(app, dest, { recursive: true, errorOnExist: true, force: false });
assert.equal(digestTree(dest), digestTree(app));
config.apps.push({ app_id: pending.app_id, version: pending.version, path: 'apps/tumblebar' });
json(registry, config);
json(path.join(out, 'overlay.json'), {
  purpose: 'Local test only. Built registry extended after adapter integrity verification.',
  package_sha256: digestTree(dest), event: phone, task_policy: require(path.join(dir, 'environment/workspace/tumblebar/policies.json'))
});

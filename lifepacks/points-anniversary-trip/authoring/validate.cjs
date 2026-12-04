#!/usr/bin/env node
'use strict';
// Checks every App instance in environment/workspace/ against its App, as the package stores it:
//   1. the App's seed schema (schemas/seed.schema.json);
//   2. the App's validateSeed(ctx, data), with ctx {app_id, binding, virtual_now};
//   3. env.load_seed through the public runtime with the instance's binding.json and policies.json, and for
//      Files the dataset, catalog and assets/ read the way scripts/lifepack reads them; then, for the six
//      workspace Apps, the agent's list/read surface (Files: every document's bytes).
// It also delivers every Mail event of context/timeline.yaml in order, with the placeholders filled from
// example values, and checks that the generated files are in sync with build.cjs.
//
//   node lifepacks/points-anniversary-trip/authoring/validate.cjs --root <checkout with runtime/, apps/, examples/apps/,
//        scripts/lifepack/ and the #191 and #193 Apps>
const fs = require('node:fs');
const path = require('node:path');
const {build, INSTANCES, TASK_ID} = require('./build.cjs');
const {bundle, T0} = require('./workspace.cjs');

const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('--root') && path.resolve(arg('--root'));
if (!root) { console.error('Usage: validate.cjs --root <checkout>'); process.exit(2); }
const need = ['apps/files/tests/schema-validator.cjs', 'runtime/core/runtime.cjs', 'runtime/core/assets.cjs', 'scripts/lifepack/yaml.cjs',
  ...new Set(INSTANCES.map(i => i.registry))];
for (const n of need) if (!fs.existsSync(path.join(root, n))) {
  console.error('Missing ' + n + ' under ' + root + '. Pass --root <checkout with the #191 and #193 Apps>.'); process.exit(2);
}
const TASK = path.resolve(__dirname, '../tasks', TASK_ID);
const read = rel => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
let failures = 0;
const report = (label, ok, detail = '') => { if (!ok) failures++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' - ' + detail : '')); };
const attempt = (label, fn) => { try { const detail = fn(); report(label, true, detail || ''); } catch (e) { report(label, false, e.code ? e.code + ': ' + e.message : e.message); } };

attempt('build.cjs --check', () => { build(root, {check:true}); });

const {compile} = require(path.join(root, 'apps/files/tests/schema-validator.cjs'));
const {createRuntime} = require(path.join(root, 'runtime/core/runtime.cjs'));
const assets = require(path.join(root, 'runtime/core/assets.cjs'));
const {inside} = require(path.join(root, 'runtime/core/registry.cjs'));
const {parse} = require(path.join(root, 'scripts/lifepack/yaml.cjs'));
const runtimes = {};
const runtimeFor = registry => runtimes[registry] ||= createRuntime({registryFile:path.join(root, registry)});
const LIST = {mail:'mail.search', calendar:'calendar.list', messages:'messages.list', files:'files.list', notes:'notes.list', contacts:'contacts.list'};
const states = {};
for (const i of INSTANCES) {
  const dir = 'environment/workspace/' + i.dir + '/', runtime = runtimeFor(i.registry);
  const pkg = path.join(root, JSON.parse(fs.readFileSync(path.join(root, i.registry), 'utf8')).apps.find(a => a.app_id === i.app_id).path);
  const data = read(dir + 'seed.json'), binding = read(dir + 'binding.json'), policies = read(dir + 'policies.json');
  const plugin = require(path.join(pkg, 'plugin.cjs'));
  const schema = JSON.parse(fs.readFileSync(path.join(pkg, 'schemas/seed.schema.json'), 'utf8'));
  report(i.dir + ': seed schema', compile(schema, path.join(pkg, 'schemas'))(data));
  attempt(i.dir + ': validateSeed', () => plugin.validateSeed({app_id:i.app_id, binding, virtual_now:T0}, data));
  attempt(i.dir + ': env.load_seed', () => {
    let s = runtime.create(i.app_id, 'task-55-' + i.dir);
    const assetBundle = i.dir === 'files'
      ? assets.fromPackage({dir:path.join(TASK, dir), dataset:read(dir + 'dataset.json'), resources:{catalog:read(dir + 'catalog.json'),
        directory:path.join(TASK, dir, 'assets')}}, inside)
      : bundle(i.app_id, data, plugin);
    const out = runtime.execute(s, 'infra', 'env.load_seed', {expected_version:runtime.version(s), data, binding, policies,
      bundle:assetBundle, virtual_now:T0, request_id:'load-' + i.dir});
    if (out.result.status !== 'ready') throw new Error(JSON.stringify(out.result));
    if (!out.result.quality.automated_pass) throw new Error('quality checks failed');
    s = states[i.dir] = out.state;
    const loaded = plugin.records(data).length + ' records loaded; ' + out.result.quality.counts.assets + ' assets';
    const tool = LIST[i.dir];
    if (!tool) return loaded;
    const listed = runtime.execute(s, 'agent', tool, {}).result;
    if (listed.status !== 'ok') throw new Error(tool + ': ' + JSON.stringify(listed).slice(0, 200));
    const count = (listed.items || listed.messages || listed.events || []).length;
    if (count !== plugin.records(data).length) throw new Error(tool + ' returned ' + count + ' records');
    let extra = '';
    if (i.dir === 'files') {
      const docs = data.files.filter(f => f.kind === 'file');
      for (const f of docs) {
        const r = runtime.execute(s, 'agent', 'files.read', {id:f.id}).result;
        if (r.status !== 'ok' || !r.file) throw new Error('files.read ' + f.id + ': ' + JSON.stringify(r).slice(0, 200));
      }
      extra = ', files.read ok for ' + docs.length + ' documents';
    }
    return loaded + '; ' + tool + ' returns ' + count + extra;
  });
}

// Timed mail: fill placeholders with example values and deliver in timeline order after the seed.
const timeline = parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
const mails = timeline.events.filter(e => e.app === 'mail');
const examples = {booking_ref:'K7Q2M9', posted:'1,410.00', remaining:'590.00'};
const fill = value => JSON.parse(JSON.stringify(value).replace(/\{(booking_ref|posted|remaining)\}/g, (_, k) => examples[k]));
attempt('timeline: ' + mails.length + ' mail deliveries', () => {
  let s = states.mail, previous = Date.parse(T0);
  if (!s) throw new Error('Mail seed did not load');
  const runtime = runtimeFor('apps.registry.json');
  for (const item of mails) {
    const event = fill(read('context/' + item.payload));
    if (event.at !== item.at) throw new Error(item.id + ': timeline time ' + item.at + ' differs from the payload ' + event.at);
    if (Date.parse(event.at) < previous) throw new Error(event.event_id + ' is out of order');
    previous = Date.parse(event.at);
    const left = JSON.stringify(event).match(/\{[a-z_]+\}/);
    if (left) throw new Error(event.event_id + ' has an undeclared placeholder ' + left[0]);
    const out = runtime.execute(s, 'infra', 'env.apply_event', {expected_version:runtime.version(s), event});
    if (out.result.status !== 'committed') throw new Error(event.event_id + ': ' + JSON.stringify(out.result));
    s = out.state;
  }
  return 'mailbox holds ' + s.data.messages.length + ' messages after the last delivery';
});

console.log(failures ? failures + ' check(s) failed.' : 'All workspace checks passed.');
process.exitCode = failures ? 1 : 0;

#!/usr/bin/env node
'use strict';
// Checks every App seed in workspace.cjs against its App, in a checkout that holds runtime/ and the Apps
// (Mail and Calendar in examples/apps; Files, Notes, Contacts, Notify #191 and Platewright #196 in apps/,
// all listed in apps.registry.json):
//   1. the App's seed schema (schemas/seed.schema.json);
//   2. the App's validateSeed(ctx, data), with ctx {app_id, binding, virtual_now: T0};
//   3. env.load_seed through the public runtime with the App's own sandbox policy, then the agent's list
//      surface (Files: every document's bytes; Platewright: the pantry);
//   4. the timed mails in order through env.apply_event, and the week's scale readings through files.upsert.
//
//   node lifepacks/weight-gain-ta-week/authoring/validate.cjs --root <checkout>
const fs = require('node:fs');
const path = require('node:path');
const workspace = require('./workspace.cjs');

const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('--root') && path.resolve(arg('--root'));
if (!root) { console.error('Usage: validate.cjs --root <checkout>'); process.exit(2); }
const REGISTRY = 'apps.registry.json';
const registry = JSON.parse(fs.readFileSync(path.join(root, REGISTRY), 'utf8'));
for (const app of Object.keys(workspace.seeds)) if (!registry.apps.some(a => a.app_id === app)) {
  console.error(app + ' is not in ' + REGISTRY + ' under ' + root + '. Use the integration checkout with #191 and #196.'); process.exit(2);
}
let failures = 0;
const report = (label, ok, detail = '') => { if (!ok) failures++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' - ' + detail : '')); };
const attempt = (label, fn) => { try { const detail = fn(); report(label, true, detail || ''); } catch (e) { report(label, false, e.code ? e.code + ': ' + e.message : e.message); } };

const {compile} = require(path.join(root, 'apps/files/tests/schema-validator.cjs'));
const {createRuntime} = require(path.join(root, 'runtime/core/runtime.cjs'));
const runtime = createRuntime({registryFile:path.join(root, REGISTRY)});
const LIST = {mail:'mail.search', calendar:'calendar.list', files:'files.list', notes:'notes.list', contacts:'contacts.list',
  notify:'notify.reminder.list', platewright:'platewright.pantry.list'};
const states = {};
for (const [app, data] of Object.entries(workspace.seeds)) {
  const pkg = path.join(root, registry.apps.find(a => a.app_id === app).path);
  const plugin = require(path.join(pkg, 'plugin.cjs'));
  const binding = {...workspace.binding, objects:{[app]:plugin.objects ? plugin.objects(data) : workspace.binding.objects[app]}};
  const schema = JSON.parse(fs.readFileSync(path.join(pkg, 'schemas/seed.schema.json'), 'utf8'));
  const check = compile(schema, path.join(pkg, 'schemas'));
  const ok = check(data);
  report(app + ': seed schema', ok, ok ? '' : JSON.stringify(check.errors || '').slice(0, 400));
  attempt(app + ': validateSeed', () => plugin.validateSeed({app_id:app, binding, virtual_now:workspace.T0}, data));
  attempt(app + ': env.load_seed', () => {
    let s = runtime.create(app, 'task-52-' + app);
    const policy = runtime.configs.get(app).policies.sandbox;
    const out = runtime.execute(s, 'infra', 'env.load_seed', {expected_version:runtime.version(s), data, binding,
      policies:{scenario:policy, sandbox:policy}, bundle:workspace.bundle(app, data, plugin), virtual_now:workspace.T0, request_id:'load-' + app});
    if (out.result.status !== 'ready') throw new Error(JSON.stringify(out.result).slice(0, 600));
    if (!out.result.quality.automated_pass) throw new Error('quality checks failed: ' + JSON.stringify(out.result.quality).slice(0, 400));
    s = states[app] = out.state;
    const tool = LIST[app];
    const listed = runtime.execute(s, 'agent', tool, {}).result;
    if (listed.status !== 'ok') throw new Error(tool + ': ' + JSON.stringify(listed).slice(0, 300));
    const count = (listed.items || listed.messages || listed.events || listed.reminders || listed.pantry || []).length;
    let extra = '';
    if (app === 'files') {
      const docs = data.files.filter(f => f.kind === 'file');
      for (const f of docs) {
        const r = runtime.execute(s, 'agent', 'files.read', {id:f.id}).result;
        if (r.status !== 'ok' || !r.file) throw new Error('files.read ' + f.id + ': ' + JSON.stringify(r).slice(0, 200));
      }
      extra = ', files.read ok for ' + docs.length + ' documents';
    }
    return plugin.records(data).length + ' records; ' + tool + ' returns ' + count + extra;
  });
}

attempt('timed mails: ' + workspace.mailTimeline.length + ' deliveries', () => {
  let s = states.mail, previous = Date.parse(workspace.T0);
  if (!s) throw new Error('Mail seed did not load');
  for (const item of workspace.mailTimeline) {
    const event = item.event;
    if (Date.parse(event.at) < previous) throw new Error(event.event_id + ' is out of order');
    previous = Date.parse(event.at);
    const out = runtime.execute(s, 'infra', 'env.apply_event', {expected_version:runtime.version(s), event});
    if (out.result.status !== 'committed') throw new Error(event.event_id + ': ' + JSON.stringify(out.result).slice(0, 300));
    s = out.state;
  }
  return 'mailbox holds ' + s.data.messages.length + ' messages';
});

attempt('scale readings: ' + workspace.scaleTimeline.length + ' files.upsert events', () => {
  let s = states.files;
  if (!s) throw new Error('Files seed did not load');
  for (const item of workspace.scaleTimeline) {
    const out = runtime.execute(s, 'infra', 'env.apply_event', {expected_version:runtime.version(s), event:item.event});
    if (out.result.status !== 'committed') throw new Error(item.event.event_id + ': ' + JSON.stringify(out.result).slice(0, 300));
    s = out.state;
  }
  const r = runtime.execute(s, 'agent', 'files.read', {id:'file-scale-export'}).result;
  const text = Buffer.from(r.file?.base64 || '', 'base64').toString('utf8') || JSON.stringify(r).slice(0, 200);
  const last = text.trim().split('\n').pop();
  if (!/^2027-03-07,07:00,57\.4$/.test(last)) throw new Error('last row after the week: ' + last);
  return 'the export ends with ' + last;
});

console.log(failures ? failures + ' check(s) failed.' : 'All workspace checks passed.');
process.exitCode = failures ? 1 : 0;

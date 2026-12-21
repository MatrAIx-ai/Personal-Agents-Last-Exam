'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline');
const [corePath, task, history] = process.argv.slice(2);
const read = name => JSON.parse(fs.readFileSync(path.join(task, name), 'utf8'));
const meta = read('environment/workspace/meta.json');
const archive = read('context/user/history.json');
const policy = read('context/permissions.yaml').apps;
const core = require(path.join(corePath, 'runtime/core/runtime.cjs')).createRuntime({
  registryFile: path.join(corePath, 'apps.registry.json')
});
const state = {}, publications = {}, receipts = [];
const accounts = Object.entries(meta.accounts).map(([app_id, account_id]) => ({
  app_id, account_id, owner_person_id: meta.person_id
}));
const binding = {people: [{person_id: meta.person_id, name: 'June Lin'}], accounts, objects: {}};
function run(app, role, name, args) {
  const out = core.execute(state[app], role, name, args);
  if (!['ready', 'ok', 'committed'].includes(out.result.status)) {
    throw Error(name + ': ' + (out.result.message || out.result.status));
  }
  state[app] = out.state;
  return out.result;
}
function infra(app, name, args) {
  return run(app, 'infra', name, {...args, expected_version: core.version(state[app])});
}
for (const app of ['notes', 'files']) {
  const suffix = history === 'alternate' ? '-alternate' : '';
  const data = read('environment/workspace/' + app + '/seed' + suffix + '.json');
  state[app] = core.create(app, meta.task);
  if (state[app].package_version !== meta.app_versions[app]) throw Error('Unexpected App version');
  infra(app, 'env.load_seed', {data, binding, policies: {scenario:policy[app], sandbox:policy[app]},
    ...(app === 'files' ? {bundle: read('environment/workspace/files/bundle' + suffix + '.json')} : {}),
    virtual_now: meta.initial_time, request_id: 'reset-' + app});
}
function business(app, name, args) { return run(app, 'agent', name, args); }
function notices() {
  const listed = new Map(business('notes', 'notes.list', {}).items.map(note => [note.id, note.title]));
  const result = {};
  for (const [name, entry] of Object.entries(archive.records)) {
    if (entry.app !== 'notes') continue;
    const row = business('notes', 'notes.get', {id: entry.id}).item;
    if (listed.get(entry.id) !== row.title) throw Error('Missing indexed note: ' + entry.id);
    result[name] = [row.title, row.body];
  }
  return result;
}
function sheets() {
  const result = {};
  for (const [name, entry] of Object.entries(archive.records)) {
    if (entry.app !== 'files') continue;
    const file = business('files', 'files.read', {id: entry.id}).file;
    result[name] = JSON.parse(Buffer.from(file.base64, 'base64').toString('utf8'));
  }
  return result;
}
function publish(name, content, source) {
  const bytes = Buffer.from(content, 'base64');
  const digest = crypto.createHash('sha256').update(bytes).digest('hex');
  const prior = publications[name];
  if (prior && prior.sha256 === digest) return prior;
  const result = business('files','files.put', {
    ...(prior ? {id:prior.id} : {}), source, expected_version:core.version(state.files),
    request_id:'write-' + receipts.length,
    file:{filename:name, mime_type:'application/json',
          base64:content, sha256:digest}
  });
  const file = business('files','files.read',{id:result.id});
  if (file.file.base64 !== content) throw Error('Files round trip failed: '+name);
  const receipt = {name, id:result.id, number:file.number, sha256:digest, at:state.files.virtual_now,
                   version:core.version(state.files)};
  publications[name] = receipt;
  receipts.push(receipt);
  return receipt;
}
function dispatch(q) {
  if (q.op === 'notices') return notices();
  if (q.op === 'sheets') return sheets();
  if (q.op === 'publish') return publish(q.name, q.data, q.source);
  if (q.op === 'time') {
    for (const app of Object.keys(state)) infra(app,'env.advance_time',{virtual_now:q.at,request_id:'advance-house'});
    const next = read('environment/workspace/notes/kitchen' + (history === 'alternate' ? '-alternate' : '') + '.json');
    business('notes', 'notes.update', {id: next.id, patch: {body: next.body},
      expected_version: core.version(state.notes), request_id: 'kitchen-arrivals'});
    const stored = business('notes', 'notes.get', {id: next.id}).item;
    if (stored.body !== next.body) throw Error('Kitchen arrival note was not updated');
    return q.at;
  }
  if (q.op === 'snapshot') {
    const files = {};
    for (const [name, r] of Object.entries(publications)) if (q.names.includes(name)) {
      files[name] = business('files','files.read',{id:r.id,number:r.number}).file.base64;
    }
    return {files, receipts, apps:Object.fromEntries(Object.entries(state).map(([app,st])=>
      [app,{version:core.version(st),clock:st.virtual_now}]))};
  }
  throw Error('Unknown App operation');
}
for (const app of Object.keys(state)) {
  const permitted = new Set(core.definitions(state[app],'agent').map(v=>v.name));
  for (const name of policy[app].allow) if (!permitted.has(name)) throw Error('App contract mismatch: '+name);
}
readline.createInterface({input:process.stdin}).on('line', line => {
  try { process.stdout.write(JSON.stringify({value:dispatch(JSON.parse(line))})+'\n'); }
  catch (error) { process.stdout.write(JSON.stringify({error:error.message})+'\n'); }
});

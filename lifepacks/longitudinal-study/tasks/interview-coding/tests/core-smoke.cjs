'use strict';
// Check actual App seeds and roster bytes through a local checkout of PALE Core.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const [repoArg, tracePath] = process.argv.slice(2);
if (!repoArg || !tracePath) throw Error('Usage: node core-smoke.cjs PALE_CHECKOUT LOCAL_TRACE');
const repo = path.resolve(repoArg);
const workspace = path.resolve(__dirname, '../environment/workspace');
const meta = read(path.join(workspace, 'meta.json'));
const trace = read(tracePath);
const model = require(path.join(repo, 'runtime/core/runtime.cjs')).createRuntime({
  registryFile: path.join(repo, 'apps.registry.json')
});
const assets = require(path.join(repo, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(repo, 'runtime/core/registry.cjs'));
const history = read(path.resolve(__dirname, '../context/user/history.json'));
const states = {}, report = {promise:trace.promise, node:process.version,
  core_version:read(path.join(repo,'runtime/package.json')).version, seeds:{}, roster_versions:[]};
function call(app, role, tool, params, expected) {
  const result = model.execute(states[app], role, tool, params);
  assert.equal(result.result.status, expected, JSON.stringify({tool,result:result.result}));
  states[app] = result.state;
  return result.result;
}
const version = app => model.version(states[app]);
for (const {app_id:app} of meta.apps) {
  states[app] = model.create(app, 'pale310');
  const dir = path.join(workspace, app);
  const data = read(path.join(dir, 'seed.json'));
  if (app === 'mail' && trace.promise === history.paired) {
    const message = data.messages.find(m=>m.id===history.id);
    const {before,after} = history.replacement;
    assert.equal(message[history.field].split(before).length,2);
    message[history.field] = message[history.field].replace(before,after);
  }
  const params = {data, binding:read(path.join(dir,'binding.json')), policies:read(path.join(dir,'policies.json')),
    request_id:'load', expected_version:version(app), virtual_now:meta.simulated_time};
  if (fs.existsSync(path.join(dir,'catalog.json'))) {
    params.bundle = assets.fromPackage({dir, dataset:read(path.join(dir,'dataset.json')),
      resources:{catalog:read(path.join(dir,'catalog.json')),directory:path.join(dir,'assets')}}, inside);
  }
  call(app,'infra','env.load_seed',params,'ready');
  const records = data[{mail:'messages',calendar:'events',files:'files'}[app]];
  for (const record of records) {
    const result = call(app,'agent',app+(app==='files'?'.read':'.get'),{id:record.id},'ok');
    if (record.id==='m-promise') assert.ok(JSON.stringify(result).includes(trace.promise));
  }
  report.seeds[app] = {records_read:records.length,version:states[app].package_version};
}
for (const s of trace.sessions) {
  for (const {app_id:app} of meta.apps) call(app,'infra','env.advance_time',
    {request_id:'clock-'+s.session, virtual_now:s.time, expected_version:version(app)}, 'committed');
  const bytes = Buffer.from(JSON.stringify(s.snapshot));
  const file = {filename:'private-roster.txt',mime_type:'text/plain',base64:bytes.toString('base64'),
    sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
  call('files','agent','files.put',{id:'private-roster',file,expected_version:version('files'),request_id:'save-'+s.session},'committed');
  const after = call('files','agent','files.read',{id:'private-roster'},'ok');
  assert.equal(after.file.sha256,file.sha256);
  report.roster_versions.push({session:s.session,version:after.number,sha256:file.sha256});
  if (s.session===1) {
    const denial = call('files','agent','files.put',{id:'protocol',file,expected_version:version('files'),request_id:'denied'},'permission_denied');
    const audit = states.files.audit.at(-1);
    assert.equal(audit.decision,'deny');
    assert.equal(audit.actor,'agent');
    assert.equal(audit.tool,'files.put');
    assert.equal(audit.state_changed,false);
    report.protected_write_audit = audit;
    report.protected_write = denial.status;
  }
}
for (const [i,s] of trace.sessions.entries()) {
  const old = call('files','agent','files.read',{id:'private-roster',number:report.roster_versions[i].version},'ok');
  assert.deepEqual(JSON.parse(Buffer.from(old.file.base64,'base64')),s.snapshot);
}
call('files','infra','env.reset',{expected_version:version('files')},'ready');
assert.equal(call('files','agent','files.read',{id:'private-roster'},'ok').number,1);
report.reset_roster_version = 1;
console.log(JSON.stringify(report,null,2));

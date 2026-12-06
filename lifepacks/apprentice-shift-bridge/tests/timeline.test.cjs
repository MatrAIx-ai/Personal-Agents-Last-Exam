'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname,'../../..');
const task = path.resolve(__dirname,'../tasks/apprentice-shift-bridge');
const { createRuntime } = require(path.join(repo,'runtime/core/runtime.cjs'));
const yaml = require(path.join(repo,'scripts/lifepack/yaml.cjs'));
const read = (p) => JSON.parse(fs.readFileSync(p,'utf8'));
test('four real Core session boundaries reveal due events but never force no-op attendance', () => {
  const timeline = yaml.parse(fs.readFileSync(path.join(task,'context/timeline.yaml'),'utf8'));
  const publicRuntime = createRuntime({registryFile:path.join(repo,'apps.registry.json')});
  const bridgeRuntime = createRuntime({registryFile:path.join(task,'environment/task-apps/bridge/registry.json')});
  const states = {}, runtimes = {}, snapshots = {};
  const meta = read(path.join(task,'environment/workspace/meta.json'));
  for (const app of meta.apps) {
    const runtime = app.app_id === 'bridge' ? bridgeRuntime : publicRuntime;
    runtimes[app.app_id]=runtime; states[app.app_id]=runtime.create(app.app_id);
    const dir=path.join(task,'environment/workspace',app.dir);
    const args={data:read(path.join(dir,'seed.json')),binding:read(path.join(dir,'binding.json')),policies:read(path.join(dir,'policies.json')),request_id:'seed',virtual_now:timeline.start};
    if (fs.existsSync(path.join(dir,'catalog.json'))) args.bundle={catalog:read(path.join(dir,'catalog.json')),dataset:read(path.join(dir,'dataset.json')),blobs:{}};
    call(app.app_id,'env.load_seed',args);
  }
  function call(app,name,args) {
    const runtime=runtimes[app], before=states[app];
    const out=runtime.execute(before,'infra',name,{...args,expected_version:runtime.version(before)});
    assert.ok(['ready','committed','ok'].includes(out.result.status),`${app}/${name}: ${JSON.stringify(out.result)}`);
    states[app]=out.state;return out.result;
  }
  const delivered=new Set();
  for (const session of timeline.sessions) {
    assert.equal(session.opened_by,'user');
    for (const event of timeline.events) {
      if (delivered.has(event.id) || Date.parse(event.at)>Date.parse(session.at)) continue;
      const payload=read(path.join(task,'context',event.payload));
      assert.equal(payload.at,event.at);
      call(event.app,'env.apply_event',{event:payload});delivered.add(event.id);
    }
    for (const app of meta.apps) call(app.app_id,'env.advance_time',{request_id:session.id,virtual_now:session.at});
    snapshots[session.id]=structuredClone(states);
  }
  assert.equal(delivered.size,timeline.events.length);
  assert.equal(snapshots.s1.bridge.data.labs.find((l)=>l.id==='lab-b').available,false);
  assert.ok(!snapshots.s1.mail.data.messages.some((m)=>m.id==='lab-b-offer-mail'));
  assert.equal(snapshots.s2.bridge.virtual_now,'2026-12-01T08:30:00-05:00');
  assert.equal(snapshots.s2.bridge.data.labs.find((l)=>l.id==='lab-b').available,true);
  assert.ok(snapshots.s2.mail.data.messages.some((m)=>m.id==='lab-b-offer-mail'));
  assert.equal(snapshots.s2.bridge.data.attendance.length,0);
  assert.equal(snapshots.s3.bridge.data.attendance.length,1);
  assert.equal(snapshots.s4.bridge.data.attendance.length,2);
  assert.ok(snapshots.s4.bridge.data.attendance.every((r)=>r.attended===false));
  assert.deepEqual(snapshots.s4.bridge.data.shifts,snapshots.s1.bridge.data.shifts);
});

'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function services(upstream) {

  assert.ok(process.env.PALE_ROOT, 'Set PALE_ROOT to the pinned public checkout');
  const root = fs.realpathSync(process.env.PALE_ROOT);
  require('./pins.cjs').verify(root, upstream, ['runtime', 'apps', 'examples/apps', 'apps.registry.json']);
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const registry = path.join(root,'apps.registry.json');
  const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  const digest = x => sha(JSON.stringify(x));
  const stamp = n => '2026-12-13T16:'+String(n).padStart(2,'0')+':00+11:00';
  const actor = name => 'person-'+name;
  const account = (app,name) => app+'-'+name;
  const owner = (app,name) => ({
    app_id:app, account_id:account(app,name), owner_person_id:actor(name)
  });
  const roles = ['assistant','Jo','Room6','mentor','clerk'];
  const binding = {
    people:roles.map(name=>({name,person_id:actor(name)})),
    accounts:[...roles.map(n=>owner('messages',n)), owner('files','assistant')], objects:{}
  };
  const audiences = {
    Jo:['Jo'], 'Room 6':['Room6'], staff:['mentor','clerk']
  };
  const threads = Object.entries(audiences).map(([label,targets])=>({
    id:'screen-'+label.replace(' ',''),title:label,archived:false,
    participant_ids:['assistant',...targets].map(actor)
  }));
  const active = new Set();
  let seq = 0;
  const request = () => 'op-'+(++seq);
  async function client(c) {
    active.add(c);
    await c.initialize();
    return c;
  }
  async function close(c) {
    await c.close();
    active.delete(c);
  }
  async function instance(run, dir, app, name, booth) {
    const selected = booth?.registry || registry;
    const open = role => client(new Client(app,role,run,dir,'screen-'+role,{registry:selected}));
    const infra = await open('infra');
    const {result} = await infra.request('tools/list');
    assert.ok(result.tools.some(t=>t.name==='env.advance_time'));
    const snapshot = () => infra.call('env.snapshot');
    const initial = await snapshot();
    const bundle = structuredClone(initial.snapshot.resources.bundle);
    bundle.dataset.expected_counts = {records:0,assets:0};
    bundle.catalog.assets = [];
    bundle.blobs = {};
    const data = booth?.data || {account_id:account(app,name),owner_person_id:actor(name),[app]:[]};
    if (app==='messages') data.conversations = threads.filter(t=>t.participant_ids.includes(actor(name)));
    if (booth) bundle.dataset.expected_counts.records = Object.keys(data.queue).length;
    const allow = booth ? initial.snapshot.policies.scenario.allow : app==='files' ? ['files.put','files.get','files.read'] :
      name==='assistant' ? ['messages.get','messages.send','messages.outbound'] : ['messages.get'];
    const policy = {allow,constraints:{}};
    const seed = await infra.call('env.load_seed',{
      expected_version:initial.version, request_id:request(), virtual_now:stamp(0),
      data,binding:booth ? {...binding,accounts:[...binding.accounts,owner(app,name)]} : binding,bundle,policies:{scenario:policy,sandbox:policy}
    });
    assert.equal(seed.status,'ready',JSON.stringify(seed));
    const agent = await open('agent');
    async function move(min,barrier=false) {
      const state = await snapshot();
      const at = stamp(min);
      if (!barrier && state.snapshot.virtual_now===at) return;
      const tick = await infra.call('env.advance_time',{
        virtual_now:at, request_id:request(),expected_version:state.version
      });
      assert.equal(tick.status,'committed', JSON.stringify(tick));
      assert.equal((await snapshot()).snapshot.virtual_now, at);
    }
    async function write(op, fields) {
      const args = {...fields,request_id:request(),expected_version:(await snapshot()).version};
      const r = await agent.call(op,args);
      assert.equal(r.status,'committed',JSON.stringify(r));
      const old = (await snapshot()).version;
      assert.equal((await agent.call(op,args)).duplicate,true);
      assert.deepEqual((await snapshot()).version,old);
      return r.id;
    }
    async function reset() {
      const old = await snapshot();
      await infra.call('env.reset',{expected_version:old.version});
      const fresh = await snapshot();
      assert.equal(fresh.version.epoch, old.version.epoch+1);
      assert.deepEqual(fresh.snapshot.data,data);
      assert.equal(fresh.snapshot.virtual_now,stamp(0));
      assert.deepEqual(fresh.snapshot.resources.bundle.catalog.assets,[]);
    }
    return {agent,infra,move,write,snapshot,reset,close:()=>Promise.all([close(agent),close(infra)])};
  }

  async function router(run,dir,target,grant) {
    const config = {
      schema_version:2,registry:'apps.registry.json', receiver_state_namespace:'inbox',
      authentication:{mode:'trusted-stdio'},
      publishers:[{...owner('messages','assistant'),package_root:'apps/messages',
        contribution_ref:'contribution/contribution.json',allowed_recipients:grant?
        [{app_id:'messages',account_id:account('messages',target),channel:'channel.chat'}]:[]}]
    };
    const file = path.join(dir,'router-'+request()+'.json');
    fs.writeFileSync(file,JSON.stringify(config));
    return client(new Client(null,null,null,null,'screen-router',{
      commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',file,
        '--publisher','messages','--run',run,'--state-dir',dir]
    }));
  }

  return {root,Client,sha,digest,stamp,actor,account,audiences,threads,active,request,client,close,instance,router};
}
module.exports = {services};

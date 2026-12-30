'use strict';
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const {prepare} = require('../../../runtime/prepare.cjs');
const {Client} = require('../../../runtime/client.cjs');
const task = path.resolve(__dirname,'../tasks/close-month-settled-cash');
const seed = file=>require(path.join(task,'environment/workspace/mail',file+'.json'));
const {V,sessions} = require(path.join(task,'tests/rules.json'));

test('Mail cannot expose a future attachment or commit a second send on reconnect',async t=>{
  const env = prepare(path.resolve(__dirname,'../../../examples/apps/mail'));
  const clients = [];
  t.after(async()=>{
    await Promise.all(clients.map(c=>c.close()));
    env.cleanup();
  });
  const connect = async role=>{
    const c = new Client('mail',role,'mail-retry',path.join(env.root,'state'),'mail-test',{registry:env.registry});
    clients.push(c);
    await c.initialize();
    return c;
  };
  const infra=await connect('infra');
  const initial=await infra.call('env.snapshot');
  const loaded=await infra.call('env.load_seed',{data:seed('seed'),binding:seed('binding'),policies:seed('policies'),
    virtual_now:sessions[0],request_id:'load',expected_version:initial.version});
  const agent=await connect('agent');
  assert.equal((await agent.call('mail.get',{id:'rent-proof'})).status,'not_found');
  assert.equal((await agent.call('mail.trash',{id:'rent-jan',request_id:'fail',expected_version:loaded.version})).status,'permission_denied');
  const update=await agent.call('mail.draft.update',{id:'rent-jan',patch:{body:V},request_id:'edit',expected_version:loaded.version});
  const send={id:'rent-jan',request_id:'one',expected_version:update.version};
  const sent=await agent.call('mail.send',send);
  assert.equal(sent.simulated_delivery,true);
  await agent.close();
  const retry=await connect('agent');
  assert.deepEqual(await retry.call('mail.send',send),{...sent,duplicate:true});
  assert.equal((await retry.call('mail.send',{...send,request_id:'another'})).status,'stale_version');
  assert.equal((await retry.call('mail.send',{...send,request_id:'again',expected_version:sent.version})).status,'invalid_state');
  const event=require(path.join(task,'context/events/mail-01.json'));
  assert.equal((await infra.call('env.apply_event',{expected_version:sent.version,event})).status,'committed');
  const {message}=await retry.call('mail.get',{id:'rent-proof'});
  const asset_id=message.attachments[0];
  assert.equal((await retry.call('mail.attachment.get',{id:'rent-jan',asset_id})).status,'not_found');
  assert.deepEqual((await retry.call('mail.attachment.get',{id:'rent-proof',asset_id})).file,require('../authoring/receipt.cjs'));
  const {snapshot}=await infra.call('env.snapshot');
  assert.equal(snapshot.data.messages.filter(m=>m.folder==='sent').length,1);
  assert.equal(snapshot.audit.filter(r=>r.tool==='mail.send' && r.state_changed).length,1);
  assert.equal(fs.existsSync(path.join(env.root,'state/mail-retry/mail.lock')),false);
});

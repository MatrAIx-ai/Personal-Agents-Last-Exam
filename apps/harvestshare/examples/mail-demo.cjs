'use strict';
// Real Mail integration demonstration: HarvestShare hold-confirmed
// notification -> Messaging router -> real Mail 1.3.0 record, read back in
// the receiver mailbox (recipient, record id, state/version, receipt).
// The stored notice names the shared-people person_id (person-member-001);
// the run assembly binds it to the Mail demo account at publish time.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {fixture}=require('../tests/harness.cjs');
async function run(){
  const f=fixture();
  f.call('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-002'});
  assert.equal(f.data.notifications.length,1);
  const message=structuredClone(f.data.notifications[0].message);
  assert.equal(message.data.recipient.id,'person-member-001');
  message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harvestshare-mail-')),clients=[];
  try{
    const router=new Client(null,null,null,null,'harvestshare-demo',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','harvestshare','--run','harvestshare-demo','--state-dir',dir]});
    clients.push(router);await router.initialize();
    const agent=new Client('mail','agent','harvestshare-demo',dir,'mail-reader',{registry:path.join(root,'examples/registry.mail.json')});
    clients.push(agent);await agent.initialize();
    const receipt=await router.call('router.publish',{request_id:'harvestshare-demo-1',message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    const received=await agent.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'harvestshare-demo-retry',message});
    assert.equal(duplicate.duplicate,true);
    return {passed:true,receipt,received_subject:received.message.subject,
      received_recipient:'mail-maya',duplicate:duplicate.duplicate};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};
if(require.main===module)run().then(r=>{console.log(JSON.stringify(r,null,2));console.log('PASS: HarvestShare-to-Mail real MCP delivery, exactly once under retry.');}).catch(e=>{console.error(e);process.exitCode=1;});

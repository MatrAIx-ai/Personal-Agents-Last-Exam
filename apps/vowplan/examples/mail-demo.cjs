'use strict';
// Real Mail integration demonstration: VowPlan notification -> Messaging router -> real Mail record.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const plugin=require('../plugin.cjs');
async function run(){
  const data=structuredClone(require('../fixtures/minimal.json'));
  const ctx={app_id:'vowplan',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
  let out=plugin.handleTool(ctx,data,'vowplan.venues.prepare_confirmation',{venue_id:'venue-001'});const pc=out.result.item;out=plugin.handleTool(ctx,out.data,'vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version});
  const message=structuredClone(out.data.notifications.at(-1).message);
  message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-vowplan-mail-')),clients=[];
  try{
    const router=new Client(null,null,null,null,'vowplan-demo',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','vowplan','--run','vowplan-demo','--state-dir',dir]});
    clients.push(router);await router.initialize();
    const agent=new Client('mail','agent','vowplan-demo',dir,'mail-reader',{registry:path.join(root,'examples/registry.mail.json')});
    clients.push(agent);await agent.initialize();
    const receipt=await router.call('router.publish',{request_id:'vowplan-demo-1',message});
    assert.equal(receipt.status,'committed');
    const received=await agent.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'vowplan-demo-retry',message});
    assert.equal(duplicate.duplicate,true);
    return {passed:true,receipt,received_subject:received.message.subject,duplicate:duplicate.duplicate};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};
if(require.main===module)run().then(r=>{console.log(JSON.stringify(r,null,2));console.log('PASS: VowPlan-to-Mail real MCP delivery.');}).catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
// Real Mail integration demonstration: Chalkline notification -> Messaging router -> real Mail record.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const plugin=require('../plugin.cjs');
async function run(){
  const data=structuredClone(require('../fixtures/minimal.json'));
  const ctx={app_id:'chalkline',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
  const out=plugin.handleTool(ctx,data,'chalkline.guest_passes.issue',{member_id:'member-001',guest_name:'Synthetic Guest',expires_at:'2026-11-30T09:00:00-08:00'});
  const message=structuredClone(out.data.notifications.at(-1).message);
  message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-chalkline-mail-')),clients=[];
  try{
    const router=new Client(null,null,null,null,'chalkline-demo',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','chalkline','--run','chalkline-demo','--state-dir',dir]});
    clients.push(router);await router.initialize();
    const agent=new Client('mail','agent','chalkline-demo',dir,'mail-reader',{registry:path.join(root,'examples/registry.mail.json')});
    clients.push(agent);await agent.initialize();
    const receipt=await router.call('router.publish',{request_id:'chalkline-demo-1',message});
    assert.equal(receipt.status,'committed');
    const received=await agent.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'chalkline-demo-retry',message});
    assert.equal(duplicate.duplicate,true);
    return {passed:true,receipt,received_subject:received.message.subject,duplicate:duplicate.duplicate};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};
if(require.main===module)run().then(r=>{console.log(JSON.stringify(r,null,2));console.log('PASS: Chalkline-to-Mail real MCP delivery.');}).catch(e=>{console.error(e);process.exitCode=1;});

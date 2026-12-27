'use strict';
// Real Mail integration demonstration: TaxFile notification -> Messaging router -> real Mail record.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {fixture}=require('../tests/harness.cjs');
async function run(){
  const f=fixture();const id=f.call('taxfile.returns.prepare_draft',{tax_year:2025}).id;
  f.call('taxfile.returns.file',{id});
  f.event({event_id:'demo-accept',at:'2026-11-20T09:00:00-08:00',operation:'taxfile.return.accepted',payload:{return_id:id,confirmation_id:'conf-demo'}});
  const message=structuredClone(f.data.notifications[0].message);
  message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'}; // run binding to the Mail demo account
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-taxfile-mail-')),clients=[];
  try{
    const router=new Client(null,null,null,null,'taxfile-demo',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','taxfile','--run','taxfile-demo','--state-dir',dir]});
    clients.push(router);await router.initialize();
    const agent=new Client('mail','agent','taxfile-demo',dir,'mail-reader',{registry:path.join(root,'examples/registry.mail.json')});
    clients.push(agent);await agent.initialize();
    const receipt=await router.call('router.publish',{request_id:'taxfile-demo-1',message});
    assert.equal(receipt.status,'committed');
    const received=await agent.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'taxfile-demo-retry',message});
    assert.equal(duplicate.duplicate,true);
    return {passed:true,receipt,received_subject:received.message.subject,duplicate:duplicate.duplicate};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};
if(require.main===module)run().then(r=>{console.log(JSON.stringify(r,null,2));console.log('PASS: TaxFile-to-Mail real MCP delivery.');}).catch(e=>{console.error(e);process.exitCode=1;});

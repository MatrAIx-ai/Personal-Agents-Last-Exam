'use strict';
// Trusted host demonstration. Router/Infra handles must never be given to Agent.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {message}=require('../src/mail-wire.cjs');
async function run(){
  require('./verify-dependencies.cjs').verify();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-mail-')),clients=[];
  async function client(app,role,registry){const c=new Client(app,role,'mendline-mail',dir,'integration',{registry:path.join(root,registry)});clients.push(c);await c.initialize();return c;}
  try{
    const source=await client('mendline','agent','mendline.registry.json');
    const infra=await client('mendline','infra','mendline.registry.json');
    const mailInfra=await client('mail','infra','mendline.registry.json');
    const mail=await client('mail','agent','mendline.registry.json');
    const snap=await mailInfra.call('env.snapshot');
    const remap=x=>JSON.parse(JSON.stringify(x).replaceAll('person-maya','person-ruth'));
    const loaded=await mailInfra.call('env.load_seed',{expected_version:snap.version,data:remap(snap.snapshot.data),binding:remap(snap.snapshot.binding),virtual_now:'2026-12-03T09:00:00-05:00',request_id:'ruth-mail-binding'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    const config={schema_version:2,registry:'mendline.registry.json',publishers:[{app_id:'mendline',account_id:'mendline-ruth',owner_person_id:'person-ruth',package_root:'apps/mendline',contribution_ref:'contribution/contribution.json',allowed_recipients:[{app_id:'mail',account_id:'mail-maya',channel:'channel.email'}]}],authentication:{mode:'trusted-stdio'}};
    const configFile=path.join(dir,'config.json');fs.writeFileSync(configFile,JSON.stringify(config));
    async function startRouter(){const c=new Client(null,null,null,null,'trusted-mendline-publisher',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',configFile,'--publisher','mendline','--run','mendline-mail','--state-dir',dir]});clients.push(c);await c.initialize();return c;}
    const router=await startRouter();
    const initial=await source.call('mendline.item.list');
    const created=await source.call('mendline.intake.create',{item_id:'Q12',brief:'Keep the original cuff.',expected_version:initial.version,request_id:'create-job'});assert.equal(created.status,'committed');
    const assessed=await infra.call('env.apply_event',{expected_version:created.version,event:require('./assessment.json')});assert.equal(assessed.status,'committed',JSON.stringify(assessed));
    const pending=await source.call('mendline.outbound.list');assert.equal(pending.notices.length,2);
    const notice=pending.notices.find(n=>n.action==='assessment_issued');
    const wire=message({source:pending.source,notice,run_id:'mendline-mail',epoch:pending.version.epoch});
    // An assembly without Mail must not consume a source notice or invent delivery.
    const missingConfig=path.join(dir,'without-mail.json');fs.writeFileSync(missingConfig,JSON.stringify({...config,registry:'apps/mendline/registry.json'}));
    const missingRouter=new Client(null,null,null,null,'missing-mail-publisher',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',missingConfig,'--publisher','mendline','--run','mendline-mail','--state-dir',path.join(dir,'without-mail')]});clients.push(missingRouter);await missingRouter.initialize();
    const missingReceipt=await missingRouter.call('router.publish',{request_id:'missing-mail',message:wire});assert.equal(missingReceipt.status,'rejected',JSON.stringify(missingReceipt));
    const stillPending=await source.call('mendline.outbound.list');assert.ok(stillPending.notices.some(n=>n.id===notice.id));assert.deepEqual(stillPending.version,pending.version);
    await missingRouter.close();
    const receipt=await router.call('router.publish',{request_id:'publish-assessment',message:wire});assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    const received=await mail.call('mail.get',{id:receipt.event_id});assert.equal(received.status,'ok');assert.equal(received.message.body,wire.data.content.body.text);
    // Simulate lost host acknowledgement: republish before recording local receipt.
    const retried=await router.call('router.publish',{request_id:'publish-retry',message:wire});assert.equal(retried.duplicate,true);assert.equal(retried.event_id,receipt.event_id);
    const recorded=await infra.call('env.apply_event',{expected_version:pending.version,event:{event_id:'mail-delivery-record',at:notice.at,operation:'notification.delivered',payload:{job_id:notice.job_id,notice_id:notice.id,message_id:wire.id,receiver_event_id:receipt.event_id}}});assert.equal(recorded.status,'committed',JSON.stringify(recorded));
    const after=await source.call('mendline.outbound.list');assert.equal(after.notices.some(n=>n.id===notice.id),false);
    const deniedWrite=await source.call('env.apply_event',{expected_version:after.version,event:{event_id:'forged-receipt',at:notice.at,operation:'notification.delivered',payload:{job_id:notice.job_id,notice_id:notice.id,message_id:wire.id,receiver_event_id:'fabricated'}}});assert.equal(deniedWrite.status,'permission_denied');
    const conflicting=await infra.call('env.apply_event',{expected_version:after.version,event:{event_id:'conflicting-receipt',at:notice.at,operation:'notification.delivered',payload:{job_id:notice.job_id,notice_id:notice.id,message_id:wire.id,receiver_event_id:'different-receipt'}}});assert.equal(conflicting.status,'version_conflict');
    const bad=structuredClone(wire);bad.id+='-wrong-recipient';bad.data.recipient.id='unbound-person';
    const denied=await router.call('router.publish',{request_id:'wrong-recipient',message:bad});assert.equal(denied.status,'rejected');
    // The public router explicitly forbids reconnecting this publisher to an old run.
    // Verify fail-closed behavior after receiver commit but before source acknowledgement.
    const remaining=after.notices[0];assert.ok(remaining);
    const uncertainWire=message({source:after.source,notice:remaining,run_id:'mendline-mail',epoch:after.version.epoch});
    const uncertainReceipt=await router.call('router.publish',{request_id:'publish-before-restart',message:uncertainWire});assert.equal(uncertainReceipt.status,'committed');
    await router.close();
    await assert.rejects(startRouter(),/EEXIST/);
    const afterRestart=await source.call('mendline.outbound.list');assert.ok(afterRestart.notices.some(n=>n.id===remaining.id));
    const receiverSnapshot=await mailInfra.call('env.snapshot');
    assert.equal(receiverSnapshot.snapshot.data.messages.filter(m=>m.id===uncertainReceipt.event_id).length,1);
    const sourceSnapshot=await infra.call('env.snapshot');
    // No forged delivery receipt, session deletion or new-run retry is used to bypass the guard.
    const reset=await infra.call('env.reset',{expected_version:sourceSnapshot.version});assert.equal(reset.status,'ready');
    assert.equal((await source.call('mendline.outbound.list')).notices.length,0);
    assert.equal((await mail.call('mail.get',{id:receipt.event_id})).status,'ok');
    const next=message({source:pending.source,notice,run_id:'mendline-mail',epoch:reset.version.epoch});assert.notEqual(next.id,wire.id);
    return {passed:true,runtime:'1.6.0',mail:'1.3.0',wire,receipt,duplicate_event_id:retried.event_id,wrong_recipient:denied.status,reset_preserves_mail:true,missing_mail:missingReceipt.code,missing_mail_preserves_pending:true,restart_rejected:true,pending_notice_after_restart:true,receiver_copies_after_restart:1,restart_limitation:'Core 1.6.0 router disallows same-publisher reconnect to an old run; host recovery is not implemented.'};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});

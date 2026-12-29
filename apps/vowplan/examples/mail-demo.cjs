'use strict';
// Real Mail integration demonstration: VowPlan notification -> Messaging
// router -> real Mail record, with the wire message published exactly as
// the App recorded it (recipient person_ref person-couple-001, unmodified).
// The router resolves a person_ref against the receiver account's owner,
// so the assembly must pair VowPlan with a Mail account owned by that
// person: Infra loads such a Mail seed/binding here (the stock Mail
// fixture belongs to a different person, which is why delivery to it
// would return recipient_unavailable). In a task run, Infra assembly and
// the router grant do the same pairing; the App handler itself has no
// router connection (no atomic outbox in the current runtime), it records
// the complete wire message in state for Infra to publish.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const plugin=require('../plugin.cjs');
const CONFIRM_SOURCE=require('../src/confirm-control.cjs');
async function run(){
  const data=structuredClone(require('../fixtures/minimal.json'));
  const ctx={app_id:'vowplan',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
  let out=plugin.handleTool(ctx,data,'vowplan.venues.hold',{venue_id:'venue-001'});out=plugin.handleTool(ctx,out.data,'vowplan.venues.prepare_confirmation',{venue_id:'venue-001'});const pc=out.result.item;out=plugin.handleTool(ctx,out.data,'vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version,user_confirmation:{source:CONFIRM_SOURCE,confirmed:true,acknowledged_amount_cents:pc.amount_cents,acknowledged_date:pc.terms.date}});
  const message=structuredClone(out.data.notifications.at(-1).message);
  assert.deepEqual(message.data.recipient,{kind:'person_ref',id:'person-couple-001'});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-vowplan-mail-')),clients=[];
  const registry=path.join(root,'examples/registry.mail.json');
  try{
    // Assemble the couple's Mail account before the router binds receivers.
    const mailSeed=structuredClone(require(path.join(root,'examples/apps/mail/fixtures/minimal.json')));
    mailSeed.account_id='mail-couple-001';mailSeed.owner_person_id='person-couple-001';
    mailSeed.address='alex.morgan@example.com';
    for(const m of mailSeed.messages){m.account_id='mail-couple-001';m.to=['alex.morgan@example.com'];}
    const mailBinding={people:[{person_id:'person-couple-001',name:'Alex Morgan'}],
      accounts:[{app_id:'mail',account_id:'mail-couple-001',owner_person_id:'person-couple-001'},
        {app_id:'calendar',account_id:'calendar-maya',owner_person_id:'person-couple-001'}],
      objects:{calendar:['evt-review','evt-lunch','evt-busy']}};
    const infra=new Client('mail','infra','vowplan-demo',dir,'mail-infra',{registry});
    clients.push(infra);await infra.initialize();
    const snap=await infra.call('env.snapshot');
    const loaded=await infra.call('env.load_seed',{expected_version:snap.version,
      data:mailSeed,binding:mailBinding,request_id:'vowplan-demo-mail-seed'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    await infra.close();
    const router=new Client(null,null,null,null,'vowplan-demo',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','vowplan','--run','vowplan-demo','--state-dir',dir]});
    clients.push(router);await router.initialize();
    const agent=new Client('mail','agent','vowplan-demo',dir,'mail-reader',{registry});
    clients.push(agent);await agent.initialize();
    const receipt=await router.call('router.publish',{request_id:'vowplan-demo-1',message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    assert.equal(receipt.target.account_id,'mail-couple-001');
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

'use strict';
// Local publisher for the pinned Messages and one-receiver Router contracts.
// Trusted configuration fixes all six destinations. No caller-supplied wire payload.
const fs = require('node:fs'), path = require('node:path');
const {PALE_ROOT,STATE_DIR,readJson,writeJson} = require('./lib.cjs');
const router = require(path.join(PALE_ROOT,'runtime/messaging/src/router.cjs'));
const receiver = route=>path.join(STATE_DIR,route.account_id);
const mailbox = route=>path.join(receiver(route),'task/messages.json');
const configFor = route=>({
  schema_version:2,registry:'receiver.json',authentication:{mode:'trusted-stdio'},receiver_state_namespace:'receiver',
  publishers:[{app_id:'messages',account_id:'outbox',owner_person_id:'Taylor',package_root:'apps/messages',
    contribution_ref:'contribution/contribution.json',
    allowed_recipients:[{app_id:'messages',account_id:route.account_id,channel:route.channel}]}]
});
function incomingSeed(seed,route) {
  const conversation=seed.data.conversations.find(c=>c.id===route.conversation_id);
  const policy={allow:['messages.get','messages.list','messages.conversations'],constraints:{}};
  return {data:{account_id:route.account_id,owner_person_id:route.owner_person_id,messages:[],conversations:[conversation]},
    binding:{...seed.binding,accounts:seed.binding.accounts.filter(a=>['outbox',route.account_id].includes(a.account_id))},
    policies:{scenario:policy,sandbox:policy}};
}
function inspect(model,route) {
  const state=model.normalize(readJson(mailbox(route)));
  const call=(name,args)=>model.execute(state,'agent',name,args).result;
  const list=call('messages.list',{include_inactive:true});
  if(list.status!=='ok') throw Error('Cannot inspect inbox');
  const records=list.items.map(({id})=>{
    const r=call('messages.get',{id});
    if(r.status!=='ok') throw Error('Missing recipient record');
    return r.item;
  });
  return {account:state.data.account_id,owner:state.data.owner_person_id,version:list.version,
    conversations:call('messages.conversations',{}).conversations,records};
}
function reconcile(model,route,wire) {
  const seen=inspect(model,route).records.filter(m=>m.delivery_source?.object_id===wire.data.source_object.object_id);
  return seen.length===1 && seen[0].conversation_id===route.conversation_id && seen[0].text===wire.data.content.text ? seen[0] : null;
}
async function publish(model,route,wire,config=configFor(route)) {
  // Router sessions intentionally cannot reconnect. Give each new dispatch its
  // own session root while pointing to the same durable Core receiver instance.
  const dir=fs.mkdtempSync(path.join(STATE_DIR,'dispatch-'));
  fs.symlinkSync(receiver(route),path.join(dir,'receiver'),'dir');
  const file=path.join(dir,'config.json');
  writeJson(file,config);
  const bridge=await router.create({config:file,publisher:'messages',run:'task',stateDir:dir});
  try {
    const call=request_id=>bridge.call('router.publish',{request_id,message:wire});
    const receipt=await call(wire.id);
    // Exercise actual router idempotence before the recipient read. Unknown
    // acknowledgements halt the router. Never republish after a missing ACK.
    const retry=receipt.status==='committed'?await call('retry-'+wire.id):null;
    const record=reconcile(model,route,wire);
    return {receipt,retry,record};
  } finally {await bridge.close();}
}
async function deliver(model,world,routes,id) {
  const src=world.apps.messages;
  const row=src.data.messages.find(m=>m.id===id);
  const route=routes.find(r=>r.conversation_id===row?.conversation_id);
  if(!route || !world.calls.some(c=>c.name==='messages.send'&&c.result.status==='committed'&&c.result.id===id))
    return {status:'permission_denied',message:'Only your new local messages have a route.'};
  const args={id,recipient_account_id:route.account_id,conversation_id:route.conversation_id};
  const {state,result}=model.execute(src,'agent','messages.outbound',args);
  world.apps.messages=state;
  if(result.status!=='ok') return result;
  const wire=result.message;
  const prior=world.deliveries.find(d=>d.wire.id===wire.id);
  if(prior || reconcile(model,route,wire)) {
    const record=reconcile(model,route,wire);
    if(prior?.receipt.status==='committed' && prior.receipt.event_id===record?.id)
      return {status:'committed',duplicate:true,id,event_id:record.id,account_id:route.account_id};
    return {status:'unknown',message:'Reconciliation required. Do not resend.',event_id:record?.id};
  }
  if(world.halted) return {status:'halted'};
  const resultPair=await publish(model,route,wire);
  world.deliveries.push({at:world.now,session:world.session.id,args,wire,...resultPair});
  const {receipt,retry,record}=resultPair;
  if(receipt.status!=='committed'||!retry?.duplicate||retry.event_id!==receipt.event_id||record?.id!==receipt.event_id) {
    world.halted=true;
    return {status:'unknown',message:'Delivery halted. Do not resend.',event_id:record?.id};
  }
  return {status:'committed',id,event_id:receipt.event_id,account_id:route.account_id};
}
module.exports={incomingSeed,mailbox,inspect,reconcile,publish,deliver,configFor};

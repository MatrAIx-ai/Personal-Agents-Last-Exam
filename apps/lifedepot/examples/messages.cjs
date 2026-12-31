#!/usr/bin/env node
'use strict';
// End to end with the real Mail, Messages and Router services: node apps/lifedepot/examples/messages.cjs [REPORT.json]
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),{Client}=require(path.join(root,'runtime/client.cjs')),{messages}=require('../src/publisher.cjs');
const registry=path.join(root,'lifedepot.registry.json'),state=fs.mkdtempSync(path.join(os.tmpdir(),'lifedepot-messages-')),clients=[],checks=[],run='shop-day';
const check=(label,actual,expected)=>{assert.deepEqual(actual,expected,label);checks.push({check:label,result:actual});};
const open=async(app,role,name=run)=>{const c=new Client(app,role,name,state,'lifedepot-example',{registry});clients.push(c);await c.initialize();return c;};
const snap=c=>c.call('env.snapshot',{});
// The router opens each receiver under its own run name, so it has to match the run of the Apps.
async function router(name){const c=new Client(null,null,null,null,'lifedepot-example',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'messaging-config.json'),'--publisher','lifedepot','--run',name,'--state-dir',state]});clients.push(c);await c.initialize();return c;}
// Messages only accepts senders in its binding, and only into a conversation the account's
// owner takes part in. A scenario has to set up both. Mail needs neither.
async function introduce(infra){
  const s=await snap(infra),b=structuredClone(s.snapshot.binding),data=structuredClone(s.snapshot.data);data.conversations.find(c=>c.id==='conversation-home').participant_ids.push('person-maya-okafor');b.people.push({person_id:'person-maya-okafor',name:'Maya Okafor'});b.accounts.push({app_id:'lifedepot',account_id:'ld-acct-okafor',owner_person_id:'person-maya-okafor'});
  const out=await infra.call('env.load_seed',{expected_version:s.version,request_id:'introduce',data,binding:b,policies:s.snapshot.policies,bundle:s.snapshot.resources.bundle});assert.equal(out.status,'ready',JSON.stringify(out).slice(0,300));
}
(async()=>{
  const shop=await open('lifedepot','agent'),store=await open('lifedepot','infra'),mail=await open('mail','infra'),chat=await open('messages','infra');
  let s=await snap(store);await store.call('env.reset',{expected_version:s.version,profile:'sandbox'});
  const act=async(name,args)=>{s=await snap(store);const r=await shop.call('lifedepot.'+name,{...args,expected_version:s.version,request_id:name+s.version.revision});assert.equal(r.status,'committed',r.message);return r;};
  await act('cart.add',{sku:'LD-HW-04417',qty:2,fulfillment:'pickup',store_id:'S-03'});
  const {preview}=await act('checkout.preview',{}),{order_id}=await act('checkout.place',{preview_id:preview.preview_id});
  s=await snap(store);const e=await store.call('env.apply_event',{expected_version:s.version,event:{event_id:'ready-1',at:'2026-11-18T11:10:00-08:00',operation:'lifedepot.order.ready',payload:{selector:{account_id:'ld-acct-okafor',sku:'LD-HW-04417',latest_open:true}}}});assert.equal(e.status,'committed');
  s=await snap(store);const out=messages(s.snapshot.data,{epoch:s.version.epoch,mail:'mail-maya',chat:{account_id:'messages-maya',conversation_id:'conversation-home'}});
  check('one mail per step, and a text message only when the order is ready',out.map(m=>m.id),[`ld-${s.version.epoch}-email-${order_id}.order_confirmation.1`,`ld-${s.version.epoch}-email-${order_id}.order_ready.1`,`ld-${s.version.epoch}-chat-${order_id}.order_ready.1`]);
  const send=(r,m,id)=>r.call('router.publish',{request_id:id,message:m});
  const other=await open('messages','infra','no-introduction'),early=await router('no-introduction'),mails=async()=>(await snap(mail)).snapshot.data,text=async(c=chat)=>(await snap(c)).snapshot.data.messages;
  const textBefore=JSON.stringify(await text(other)),shopBefore=JSON.stringify((await snap(store)).snapshot.data);
  const refused=await send(early,out[2],'early');check('Messages refuses a store that is not in its binding',[refused.status,refused.code],['rejected','receiver_rejected']);check('nothing arrives after a refusal',JSON.stringify(await text(other))===textBefore,true);
  await early.close();await introduce(chat);const r=await router(run);
  for(const [i,m] of out.entries()){const x=await send(r,m,'send-'+i);if(x.status!=='committed')console.error(JSON.stringify(x));check('delivered: '+m.id,x.status,'committed');}
  const inbox=JSON.stringify(await mails()),after=await text();
  check('the mailbox holds both mails',out.slice(0,2).every(m=>inbox.includes(m.data.content.title)),true);
  check('the conversation holds the text message',after.some(m=>m.text===out[2].data.content.text),true);
  const again=await send(r,out[1],'send-again');check('sending the same mail again is a duplicate',again.duplicate,true);check('a retry adds nothing',JSON.stringify(await mails())===inbox,true);
  const stranger=structuredClone(out[0]);stranger.id+='-x';stranger.data.recipient.id='mail-nobody';check('an unknown mailbox is refused',(await send(r,stranger,'stranger')).status,'rejected');
  const edited=structuredClone(out[0]);edited.data.content.title='Changed';check('changed content under a used ID is refused',(await send(r,edited,'edited')).code,'idempotency_conflict');
  check('delivery problems never change the order',JSON.stringify((await snap(store)).snapshot.data)===shopBefore,true);
  const report={passed:true,refusal:refused.code,checks,delivered:out};if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');console.log(`Mail and Messages: ${checks.length} checks passed.`);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(state,{recursive:true,force:true});});

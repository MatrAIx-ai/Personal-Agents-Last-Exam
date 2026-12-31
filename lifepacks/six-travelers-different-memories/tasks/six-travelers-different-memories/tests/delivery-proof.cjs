'use strict';
const {isDeepStrictEqual:equal}=require('node:util');

// Every publish is backed by a committed local send. A delivery retry
// proves idempotence, but is never an additional inbox record.
function deliveryProof(world,close,box,message) {
  const m=message,source=m.delivery_source?.object_id;
  if(!source||m.author_person_id!=='Taylor'||m.retracted||m.attachments.length||
     m.sent_at>m.received_at) return false;
  const matches=world.deliveries.filter(d=>d.receipt?.event_id===m.id||d.args?.id===source);
  if(matches.length!==1) return false;
  const {session,at,args,wire,receipt,retry,record}=matches[0];
  if(session!==close.session||at!==m.received_at||args?.id!==source||
     args.recipient_account_id!==box.account||args.conversation_id!==m.conversation_id||
     !equal(record,m)) return false;

  const local=close.source.filter(row=>row.id===source);
  if(local.length!==1||!equal(local[0],world.apps.messages.data.messages.find(row=>row.id===source))) return false;
  const row=local[0];
  if(row.author_person_id!=='Taylor'||row.account_id!=='outbox'||row.retracted||row.attachments.length||
     row.sent_at!==m.sent_at||row.text!==m.text||row.conversation_id!==m.conversation_id) return false;
  const calls=world.calls.filter(c=>c.session===session&&c.result?.status==='committed'&&
    !c.result.duplicate&&!c.result.replay&&c.result.id===source);
  const sends=calls.filter(c=>c.name==='messages.send');
  const publishes=calls.filter(c=>c.name==='trip.deliver');
  if(sends.length!==1||publishes.length!==1||calls.indexOf(sends[0])>=calls.indexOf(publishes[0])) return false;
  const [send]=sends,[publish]=publishes;
  if(send.at!==m.sent_at||send.args.text!==m.text||send.args.conversation_id!==m.conversation_id||
     publish.at!==at||publish.args.id!==source||publish.result.event_id!==m.id||
     publish.result.account_id!==box.account) return false;

  const data=wire?.data;
  if(!wire?.id||wire.time!==m.sent_at||wire.source!=='urn:pale:app:messages:account:outbox'||
     wire.type!=='org.pale.messages.chat.v1'||data?.channel!=='channel.chat'||
     !equal(data.source_object,m.delivery_source)||!equal(data.source_object,
       {app_id:'messages',account_id:'outbox',object_type:'message',object_id:source})||
     data.recipient?.app_id!=='messages'||data.recipient.id!==box.account||
     data.content?.text!==m.text||data.content.conversation_id!==m.conversation_id||
     !equal(data.content.attachments,[])) return false;

  const trace=receipt?.receiver_trace;
  if(receipt?.status!=='committed'||receipt.event_id!==m.id||receipt.applied_at!==at||
     receipt.target?.app_id!=='messages'||receipt.target.account_id!==box.account||
     receipt.source_app!=='messages'||receipt.channel!==data.channel||
     !equal(receipt.cloud_event,{id:wire.id,source:wire.source,type:wire.type,time:wire.time})||
     trace?.event_id!==m.id||trace.app_id!=='messages'||trace.run_id!==receipt.run_id||
     trace.virtual_received_at!==at||trace.applied_at!==at||!equal(trace.cloud_event,receipt.cloud_event)||
     !equal(retry,{...receipt,duplicate:true})) return false;
  // Router and receiver timestamps come from the same local host. Equal
  // milliseconds are valid. They are distinct from the simulated trip clock.
  const stamps=[receipt.received_at,trace.received_at,trace.processed_at,receipt.committed_at].map(Date.parse);
  return stamps.every((t,i)=>Number.isFinite(t)&&(!i||t>=stamps[i-1]));
}

module.exports={deliveryProof};

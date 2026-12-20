'use strict';
const {isDeepStrictEqual}=require('node:util');
const {noticeMessages,publicNotice}=require('./model.cjs');
// A verification text must only be materialized by the trusted publisher. Never
// combine a cached Agent read with a different revision (including after reset).
function forDelivery(response,trusted) {
  const epoch=response.version?.epoch;
  if(response.status!=='ok'||!Number.isSafeInteger(epoch)||epoch<1) throw Error('Expected a versioned notices.list result');
  return response.notices.map(row=>{
    let item=structuredClone(row);
    if(row.notice.channel==='sms'){
      if(!isDeepStrictEqual(response.version,trusted?.version)||trusted.app_id!=='tablewise')
        throw Error('Verification texts need the matching Infra snapshot.');
      const d=trusted.snapshot.data;
      const n=d.notices.find(n=>n.id===row.notice.id);
      if(!n||!isDeepStrictEqual(publicNotice(n),row.notice))throw Error('Notice changed before publication.');
      item=noticeMessages(d,n);
    }
    const base='tablewise-'+epoch+'-'+item.notice.id;
    item.message.id=base;
    if(item.attachment_message)item.attachment_message.id=base+'-receipt';
    return item;
  });
}
module.exports={forDelivery};

// Instantiate once per Infra run. Await this after each committed write/event,
// before the next Agent action. A failed receipt leaves that envelope pending.
function dispatcher(agent,infra,routerFor){
  const sent=new Set();
  return async function flush(){
    const listing=await agent.call('tablewise.notices.list');
    const trusted=listing.notices?.some(n=>n.notice.channel==='sms')?await infra.call('env.snapshot'):undefined;
    const delivered=[];
    for(const item of forDelivery(listing,trusted)){
      for(const message of [item.message,item.attachment_message]){
        if(!message||sent.has(message.id))continue;
        const router=routerFor(message.data.recipient);
        if(!router)throw Error('No receiver for '+message.id);
        const result=await router.call('router.publish',{request_id:message.id,message});
        if(result.status!=='committed')throw Error('Delivery failed for '+message.id+' ('+(result.code||result.status)+')');
        sent.add(message.id);
        delivered.push(result);
      }
    }
    return delivered;
  };
}
module.exports.dispatcher=dispatcher;

'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['gyms','memberships','certifications','guest_passes','walls','routes','sends','competitions','classes','plans','registrations','notifications'];
function find(data,coll,id){const x=(data[coll]||[]).find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>(data[c]||[]).map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+n))n++;return prefix+'-'+n;}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('chalkline.'+action,{record_id:item.id});}catch{}}
function create(ctx,data,coll,prefix,fields){const item={id:fields.id||nextId(data,prefix),account_id:fields.account_id||data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function list(data,coll,dateField,args={},derive=null){
 let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.member_id||r.member_id===args.member_id||r.id===args.member_id)&&(!args.wall_id||r.wall_id===args.wall_id)&&(!args.kind||r.kind===args.kind)&&(!args.category||(r.categories||[]).includes(args.category)||r.category===args.category));
 if(derive)items=items.map(r=>({...r,derived_status:derive(r)}));
 if(args.status)items=items.filter(r=>(r.derived_status||r.status)===args.status);
 items=[...items].sort((a,b)=>String(a[dateField]||a.created_at||'').localeCompare(String(b[dateField]||b.created_at||''))||a.id.localeCompare(b.id));
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:copy(page),next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function personFor(data,memberId){const m=data.memberships.find(x=>x.id===memberId||x.member_id===memberId);return m?m.person_id:('person-'+memberId);}
// A freeze only takes effect inside its window: a December freeze booked in
// November leaves the membership active (and November guest passes redeemable)
// until the window starts, and it thaws by itself when the window ends.
function membershipStatusAt(m,now){
 const t=Date.parse(now);
 // A monthly cancellation requested in time takes effect at close of
 // business on the last day of the billing cycle; until then the member
 // is still a member (guest passes stay redeemable).
 if(m.status==='cancelled'){
  if(m.cancellation_effective_at&&Date.parse(m.cancellation_effective_at)>t)return 'active';
  return 'cancelled';
 }
 // Prepaid/trial terms end: an annual membership is not auto-renewing and
 // a trial runs fifteen days, so past term_end the membership is expired.
 if(m.term_end&&Date.parse(m.term_end)<=t)return 'expired';
 const covering=(m.freeze_windows||[]).some(w=>Date.parse(w.start)<=t&&t<Date.parse(w.end));
 if(covering)return 'frozen';
 if(m.status==='frozen'&&!(m.freeze_windows||[]).length)return 'frozen';
 return 'active';
}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient_person_id);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'chalkline-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:chalkline:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient_person_id},source_object:{app_id:'chalkline',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id,dedup_key:key,delivery_status:'pending',delivery_receipt:null,message});
}
function certStatusAt(cert,now){if(cert.status!=='passed')return cert.status;const t=Date.parse(now),exp=Date.parse(cert.expires_at);if(exp<=t)return 'expired';if(exp-t<=30*864e5)return 'expiring';return 'passed';}
function hasValidCert(data,memberId,now,kind='belay'){return data.certifications.some(c=>c.member_id===memberId&&c.kind===kind&&['passed','expiring'].includes(certStatusAt(c,now)));}
function sweepExpiring(ctx,data){for(const cert of data.certifications){if(cert.member_id!==data.account_id)continue;if(certStatusAt(cert,ctx.virtual_now)==='expiring')notify(ctx,data,{kind:'certification',target:cert,resulting_status:'expiring',recipient_person_id:personFor(data,cert.member_id),title:'Your Chalkline certification is expiring',text:'Your '+cert.kind+' certification ('+cert.id+') expires on '+String(cert.expires_at).slice(0,10)+'. Book a retest in Chalkline to keep climbing access.'});}}

// Guest-pass expiry is derived from the virtual clock, like certifications:
// an issued pass past expires_at reads as expired even though no write
// transitioned it.
function guestPassStatusAt(pass,now){if(pass.status==='issued'&&Date.parse(pass.expires_at)<=Date.parse(now))return 'expired';return pass.status;}
// Last second of the issue month in the gym timezone. A fixed UTC hour is
// wrong across DST (07:59:59Z is 00:59:59 PDT after spring-forward), so
// resolve the next local month boundary through Intl instead.
function tzOffsetMs(date,timeZone){const parts=new Intl.DateTimeFormat('en-US',{timeZone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(date);const v={};for(const x of parts)v[x.type]=Number(x.value);return Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute,v.second)-Math.floor(date.getTime()/1000)*1000;}
function endOfLocalMonth(iso,timeZone='America/Los_Angeles'){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));
 const year=Number(parts.find(x=>x.type==='year').value),month=Number(parts.find(x=>x.type==='month').value);
 // First instant of next month, local: guess UTC then correct by the offset
 // in force at that boundary (iterate so a DST change inside the guess
 // window still lands on local midnight).
 let boundary=Date.UTC(year,month,1);
 for(let i=0;i<3;i++)boundary=Date.UTC(year,month,1)-tzOffsetMs(new Date(boundary),timeZone);
 return new Date(boundary-1000).toISOString();
}
// Notification outbox. handleTool is synchronous and the Messaging router
// connection is infra-owned (runtime/messaging/README: the publisher
// connection is not passed to the Agent), so a business write cannot publish
// inline. Instead notify() enqueues the exact wire message in the same state
// commit with delivery_status 'pending'; the infra publisher drains it
// through router.publish via publishNotifications and the receipt is recorded
// back on the notification. A pending record is not a delivered Mail.
function pendingNotifications(data){return data.notifications.filter(n=>n.delivery_status==='pending'||!n.delivery_status).map(n=>({notification_id:n.id,request_id:'chalkline-'+n.dedup_key.replace(/[^A-Za-z0-9_.-]/g,'-'),message:copy(n.message)}));}
function recordDelivery(data,notificationId,receipt){const n=find(data,'notifications',notificationId);n.delivery_status=receipt&&receipt.status==='committed'?'delivered':(receipt&&receipt.status)||'rejected';n.delivery_receipt=receipt?copy(receipt):null;return n;}
async function publishNotifications(data,publish){const out=[];for(const p of pendingNotifications(data)){const receipt=await publish(p);recordDelivery(data,p.notification_id,receipt);out.push({notification_id:p.notification_id,receipt});}return out;}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,monthKey,list,notify,personFor,membershipStatusAt,certStatusAt,hasValidCert,sweepExpiring,guestPassStatusAt,endOfLocalMonth,pendingNotifications,recordDelivery,publishNotifications};

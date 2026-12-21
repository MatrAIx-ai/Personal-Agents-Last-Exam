'use strict';
const {fail,copy,references}=require('./domain-utils.cjs');
const {log}=require('./diagnostics.cjs');
const COLLECTIONS=['properties','units','vendors','requests','visits','credits','notifications'];
const CATEGORIES=['plumbing','electrical','hvac','appliance','general','locksmith','pest','painting','flooring'];
const URGENCIES=['emergency','urgent','routine'];
// Response SLA in hours, governed by virtual time (ctx.virtual_now).
const SLA_HOURS={emergency:4,urgent:24,routine:72};
function find(data,coll,id){const item=data[coll].find(r=>r.id===id);if(!item)fail('not_found','Record does not exist in this account.');return item;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+n))n++;return prefix+'-'+n;}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.version=(item.version||1)+1;item.history.push({at:ctx.virtual_now,action});log(ctx,'harborhome.'+action,{record_id:item.id});}
function create(ctx,data,coll,prefix,fields){
  const item={id:nextId(data,prefix),account_id:data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],version:1,...fields};
  item.history.push({at:ctx.virtual_now,action:'created'});log(ctx,'harborhome.created',{record_id:item.id});
  data[coll].push(item);return item;
}
function slaDue(submittedAt,urgency){
  return new Date(Date.parse(submittedAt)+SLA_HOURS[urgency]*3600*1000).toISOString().replace(/\.\d{3}Z$/,'Z');
}
// Record an SLA breach once virtual time passes the due time without a first
// response (triage) by then. Returns true when a breach is on record.
function evaluateSla(ctx,request){
  if(request.sla_breached_at)return true;
  const due=Date.parse(request.sla_due_at);
  const responded=request.first_response_at?Date.parse(request.first_response_at):null;
  if((responded!==null&&responded>due)||(responded===null&&Date.parse(ctx.virtual_now)>due)){
    request.sla_breached_at=request.sla_due_at;return true;
  }
  return false;
}
// Month key in America/Los_Angeles for an ISO timestamp.
function monthKey(iso){
  if(!iso)return null;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));
  const y=parts.find(p=>p.type==='year').value,m=parts.find(p=>p.type==='month').value;
  return y+'-'+m;
}
function list(data,coll,dateField,args,filters={}){
  let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)
    &&Object.entries(filters).every(([field,value])=>value===undefined||r[field]===value));
  items=[...items].sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
  const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
  if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
  const limit=args.limit||50;
  const page=items.slice(offset,offset+limit);
  const next=offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null;
  return {items:copy(page),next_cursor:next};
}
// Exactly one Mail per (target_id, resulting_status). The complete CloudEvents
// wire message is recorded in state; delivery is a separate Messaging commit
// (channel.email, urn:pale:email-payload:1, no photo bytes attached).
function notify(ctx,data,{kind,target,resultingStatus,recipientPersonId,recipientAccountId,title,text}){
  if(data.notifications.some(n=>n.target_id===target.id&&n.resulting_status===resultingStatus))return null;
  const message={specversion:'1.0',id:'harborhome-'+target.id+'-'+resultingStatus,
    source:'urn:pale:app:harborhome:account:'+data.account_id,type:'org.pale.mail.notification.v1',
    time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email',
      recipient:{kind:'app_account_ref',app_id:'mail',id:recipientAccountId},
      source_object:{app_id:'harborhome',account_id:data.account_id,object_type:kind,object_id:target.id},
      content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
  return create(ctx,data,'notifications','notification',{kind,target_id:target.id,
    resulting_status:resultingStatus,recipient_person_id:recipientPersonId,message});
}
function notifyTenant(ctx,data,request,resultingStatus,title,text){
  return notify(ctx,data,{kind:'maintenance_request',target:request,resultingStatus,
    recipientPersonId:data.tenant.person_id,recipientAccountId:data.tenant.mail_account_id,title,text});
}
function notifyManager(ctx,data,request,resultingStatus,title,text){
  return notify(ctx,data,{kind:'maintenance_request',target:request,resultingStatus,
    recipientPersonId:data.manager.person_id,recipientAccountId:data.manager.mail_account_id,title,text});
}
module.exports={COLLECTIONS,CATEGORIES,URGENCIES,SLA_HOURS,find,nextId,stamp,create,slaDue,
  evaluateSla,monthKey,list,notify,notifyTenant,notifyManager,fail,copy,references,log};

'use strict';
const {fail,copy,references}=require('./domain-utils.cjs');
const {log}=require('./diagnostics.cjs');
const COLLECTIONS=['documents','returns','extensions','refunds','notices','notifications'];
function find(data,coll,id){const item=data[coll].find(r=>r.id===id);if(!item)fail('not_found','Record does not exist in this account.');return item;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+n))n++;return prefix+'-'+n;}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history.push({at:ctx.virtual_now,action});log(ctx,'taxfile.'+action,{record_id:item.id});}
function create(ctx,data,coll,prefix,fields){
  const item={id:nextId(data,prefix),account_id:data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],...fields};
  stamp(ctx,item,'created');data[coll].push(item);return item;
}
// Month key in America/Los_Angeles for an ISO timestamp.
function monthKey(iso){
  if(!iso)return null;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));
  const y=parts.find(p=>p.type==='year').value,m=parts.find(p=>p.type==='month').value;
  return y+'-'+m;
}
function list(data,coll,dateField,args){
  let items=data[coll].filter(r=>!args.month||monthKey(r[dateField])===args.month);
  items=[...items].sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
  const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
  if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
  const limit=args.limit||50;
  const page=items.slice(offset,offset+limit);
  const next=offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null;
  return {items:copy(page),next_cursor:next};
}
function notify(ctx,data,kind,target,resulting_status,title,text){
  // Exactly one Mail per (target_id, resulting_status).
  if(data.notifications.some(n=>n.target_id===target.id&&n.resulting_status===resulting_status))return null;
  const message={specversion:'1.0',id:'taxfile-'+target.id+'-'+resulting_status,
    source:'urn:pale:app:taxfile:account:'+data.account_id,type:'org.pale.mail.notification.v1',
    time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email',recipient:{kind:'app_account_ref',app_id:'mail',id:data.filer.mail_account_id},
      source_object:{app_id:'taxfile',account_id:data.account_id,object_type:kind,object_id:target.id},
      content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
  return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,message});
}
module.exports={COLLECTIONS,find,nextId,stamp,create,monthKey,list,notify,fail,copy,references,log};

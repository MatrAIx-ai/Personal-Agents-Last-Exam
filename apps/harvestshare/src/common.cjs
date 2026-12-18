'use strict';
const {fail,copy,references}=require('./domain-utils.cjs');
const {log}=require('./diagnostics.cjs');
const COLLECTIONS=['categories','products','share_options','pickup_sites','households','shares','boxes','addon_orders','credits','notifications'];
function find(data,coll,id){const item=data[coll].find(r=>r.id===id);if(!item)fail('not_found','Record does not exist in this farm.');return item;}
function maybe(data,coll,id){return data[coll].find(r=>r.id===id)||null;}
function nextId(data,prefix){
  const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;
  while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;
  return prefix+'-'+String(n).padStart(3,'0');
}
function stamp(ctx,item,action){
  item.updated_at=ctx.virtual_now;
  if(!Array.isArray(item.history))item.history=[];
  item.history.push({at:ctx.virtual_now,action});
  log(ctx,'harvestshare.'+action,{record_id:item.id});
}
function create(ctx,data,coll,prefix,fields){
  const item={id:nextId(data,prefix),account_id:data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};
  stamp(ctx,item,'created');data[coll].push(item);return item;
}
// Month key in America/Los_Angeles for an ISO timestamp or date.
function monthKey(iso){
  if(!iso)return null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(iso))return iso.slice(0,7);
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));
  return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;
}
function list(data,coll,dateField,args,filter){
  let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField])===args.month)&&(!filter||filter(r)));
  items=[...items].sort((a,b)=>String(a[dateField]||'').localeCompare(String(b[dateField]||''))||a.id.localeCompare(b.id));
  const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
  if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
  const limit=args.limit||50;
  const page=items.slice(offset,offset+limit);
  const next=offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null;
  return {items:copy(page),next_cursor:next,total:items.length};
}
// Pickup cutoff: the site's cutoff weekday/time in the week of pickup.
// Boxes carry an explicit cutoff_at so the rule is inspectable in state.
function boxCutoff(box){
  if(box.cutoff_at)return box.cutoff_at;
  return new Date(Date.parse(box.pickup_date+'T00:00:00Z')-2*86400000).toISOString().slice(0,10)+'T17:00:00-08:00';
}
function cutoffPassed(ctx,box){return Date.parse(ctx.virtual_now)>Date.parse(boxCutoff(box));}
function requireBeforeCutoff(ctx,box,what){
  if(cutoffPassed(ctx,box))fail('cutoff_passed',what+' is refused: the pickup-site cutoff ('+boxCutoff(box)+') has passed; the box is unchanged.');
}
function creditBalance(data,householdId,now){
  return data.credits.filter(c=>c.household_id===householdId&&c.status==='issued'&&Date.parse(c.expires_at)>=Date.parse(now))
    .reduce((sum,c)=>sum+(c.amount_cents-(c.applied_cents||0)),0);
}
// Exactly one Mail per (target_id, resulting_status). The recipient is the
// shared-people person_id from fixtures/binding.json, as the approved
// proposal's wire example specifies; a run assembly may bind it to a Mail
// account at publish time (see examples/mail-demo.cjs).
function notify(ctx,data,kind,target,resultingStatus,title,text,personId){
  if(data.notifications.some(n=>n.target_id===target.id&&n.resulting_status===resultingStatus))return null;
  const message={specversion:'1.0',id:'harvestshare-'+target.id+'-'+resultingStatus,
    source:'urn:pale:app:harvestshare:account:'+data.account_id,type:'org.pale.mail.notification.v1',
    time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email',recipient:{kind:'person_ref',id:personId||data.owner_person_id},
      source_object:{app_id:'harvestshare',account_id:data.account_id,object_type:kind,object_id:target.id},
      content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
  return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status:resultingStatus,delivery_status:'pending',message});
}
module.exports={COLLECTIONS,find,maybe,nextId,stamp,create,monthKey,list,boxCutoff,cutoffPassed,requireBeforeCutoff,creditBalance,notify,fail,copy,references,log};

'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['games','copies','tables','groups','reservations','holds','sessions','waitlist','incidents','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('meepletable.'+action,{record_id:item.id});}catch{}}
function create(ctx,data,coll,prefix,fields){const item={id:fields.id||nextId(data,prefix),account_id:'cafe-001',created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function derived(item,now){
 const x=copy(item);const t=Date.parse(now);
 if(x.starts_at&&x.status==='confirmed'&&Date.parse(x.starts_at)+30*60e3<t)x.derived_status='no_show';
 else if(x.offer_expires_at&&x.status==='offered'&&Date.parse(x.offer_expires_at)<t)x.derived_status='expired';
 else if(x.checked_in_at&&x.status==='active'&&Date.parse(x.ends_at)<t)x.derived_status='overdue';
 else x.derived_status=x.status;
 return x;
}
function list(data,coll,dateField,args={},now){
 let items=data[coll].map(r=>derived(r,now)).filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.status||r.derived_status===args.status||r.status===args.status)&&(!args.group_id||r.group_id===args.group_id)&&(!args.table_id||r.table_id===args.table_id)&&(!args.reservation_id||r.reservation_id===args.reservation_id)&&(!args.query||String(r.title||r.name||'').toLowerCase().includes(String(args.query).toLowerCase()))&&(!args.player_count||(r.min_players<=args.player_count&&r.max_players>=args.player_count))&&(!args.max_minutes||r.playing_time_minutes<=args.max_minutes)&&(!args.complexity||r.complexity===args.complexity)&&(!args.capacity_min||r.capacity>=args.capacity_min));
 items.sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:page,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function organiser(data,groupId,fallback){const g=data.groups.find(x=>x.id===groupId);return (g&&g.organiser_person_id)||fallback||data.owner_person_id||'person-group-001';}
function organiserFor(data,record){return record.organiser_person_id||organiser(data,record.group_id);}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const recipient=recipient_person_id||'person-group-001';
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient+':'+ctx.virtual_now+':'+data.notifications.length);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'meepletable-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:meepletable:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient},source_object:{app_id:'meepletable',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id:recipient,dedup_key:key,message});
}
function fmt(iso){if(!iso)return '';const d=new Date(iso);if(!Number.isFinite(d.getTime()))return String(iso);return new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d);}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,monthKey,list,derived,notify,organiser,organiserFor,fmt};

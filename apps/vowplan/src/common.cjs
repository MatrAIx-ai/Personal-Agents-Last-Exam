'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['weddings','venues','vendors','guests','budget_items','checklist_items','timeline_items','prepared_confirmations','bookings','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('vowplan.'+action,{record_id:item.id});}catch{}}
function create(ctx,data,coll,prefix,fields){const item={id:fields.id||nextId(data,prefix),account_id:fields.account_id||data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function list(data,coll,dateField,args={}){
 let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.status||r.status===args.status)&&(!args.wedding_id||r.wedding_id===args.wedding_id)&&(!args.category||r.category===args.category));
 items=[...items].sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:copy(page),next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient_person_id);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'vowplan-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:vowplan:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient_person_id},source_object:{app_id:'vowplan',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id,dedup_key:key,message});
}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,monthKey,list,notify};

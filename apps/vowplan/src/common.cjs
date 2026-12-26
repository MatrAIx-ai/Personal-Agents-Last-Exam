'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['weddings','venues','vendors','guests','budget_items','checklist_items','timeline_items','prepared_confirmations','bookings','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('vowplan.'+action,{record_id:item.id});}catch{}}
function create(ctx,data,coll,prefix,fields){const item={id:fields.id||nextId(data,prefix),account_id:fields.account_id||data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields};stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
// Filters run before paging, never after: a page cut first and filtered
// afterwards can come back empty while matches sit on later pages. The
// optional derive() rewrites each item copy (e.g. a status derived from the
// current clock) before the status filter, so filtering and paging both see
// the reported status. Stored records are never mutated by a read.
function list(data,coll,dateField,args={},derive){
 let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.wedding_id||r.wedding_id===args.wedding_id)&&(!args.category||r.category===args.category));
 items=[...items].sort((a,b)=>String(a[dateField]||a.created_at).localeCompare(String(b[dateField]||b.created_at))||a.id.localeCompare(b.id));
 items=copy(items);
 if(derive)for(const it of items)derive(it);
 if(args.status)items=items.filter(r=>r.status===args.status);
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:page,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient_person_id);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'vowplan-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:vowplan:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient_person_id},source_object:{app_id:'vowplan',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id,dedup_key:key,message});
}
// The four planning tasks that follow the bookings, as in the seeds
// (scripts/generate-dataset.py): done exactly when a booking of that kind
// exists, so booking marks the task done and cancelling reopens it.
const BOOK_TASKS={venue:'Book the venue',photography:'Hire the photographer',
 florist:'Book the florist',cake:'Order the cake'};
function bookingCategory(data,b){if(b.target_type==='venue')return 'venue';
 const v=data.vendors.find(x=>x.id===b.target_id);return v?v.category:'vendor';}
// Cancelling a booking releases its linked budget line whatever status the
// line is in now (committed, or planned/released if it was moved before
// this rule was enforced): the commitment must not outlive the booking.
// Seeded lines written before booking_id linking fall back to the line in
// the category carrying the booking amount, then any committed line in it.
function releaseBookingLine(ctx,data,booking,category){
 let released=false;
 for(const b of data.budget_items)if(b.booking_id===booking.id){
  b.status='released';b.committed_cents=0;stamp(ctx,b,'released');released=true;}
 if(!released){const line=data.budget_items.find(b=>b.category===category&&
    b.status!=='released'&&b.committed_cents===booking.amount_cents)
   ||data.budget_items.find(b=>b.status==='committed'&&b.category===category);
  if(line){line.status='released';line.committed_cents=0;stamp(ctx,line,'released');released=true;}}
 return released;}
// Reopen the matching book/hire task after a cancellation, unless another
// booking of the same kind still stands (then the task stays done).
function reopenBookTask(ctx,data,weddingId,category){
 const name=BOOK_TASKS[category];if(!name)return false;
 if(data.bookings.some(b=>b.wedding_id===weddingId&&b.status==='booked'&&
   bookingCategory(data,b)===category))return false;
 let marked=false;
 for(const t of data.timeline_items)if(t.wedding_id===weddingId&&t.name===name&&
   t.status==='done'){t.status='needs_review';stamp(ctx,t,'needs_review');marked=true;}
 return marked;}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,monthKey,list,notify,
 BOOK_TASKS,bookingCategory,releaseBookingLine,reopenBookTask};

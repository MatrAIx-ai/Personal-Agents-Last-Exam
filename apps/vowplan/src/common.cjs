'use strict';
const {randomUUID}=require('node:crypto');
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const day=(iso,tz)=>new Intl.DateTimeFormat('en-US',{timeZone:tz||'America/Los_Angeles',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(iso));
const COLLECTIONS=['weddings','venues','vendors','guests','budget_items','checklist_items','timeline_items','prepared_confirmations','bookings','notifications'];
// Upper limits for what a caller may write. tools.json states the same
// numbers, and gui/src/view.js repeats the two the pages check.
const MAX_CENTS=1000000000; // $10,000,000 on one budget line
const MAX_GUESTS=10000;
const MAX_TEXT={name:100,household:100,category:60,person_id:200,reason:500,terms:4000};
function maxText(field,value,label=field){
 if(value!==undefined&&value!==null&&String(value).trim().length>MAX_TEXT[field])
  fail('invalid_arguments',label+' can be at most '+MAX_TEXT[field]+' characters. Nothing was changed.');}
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('vowplan.'+action,{record_id:item.id});}catch{}}
// Every record created at run time keeps the creating call's request_id
// (the event_id for event-created records; a generated id when the caller
// supplied none), made unique across all records. The clock need not move
// between two identical actions -- prepare then decline the same vendor
// twice, re-prepare over superseded terms, invite the same guest twice --
// and without this the second record would be identical to the first
// except for its id, which the dataset's duplicate_records:"reject"
// policy refuses at write time. Keeping the request id makes each such
// record distinct and traceable to the call that made it; a request_id
// reused for a later, different creation gets a numeric suffix rather
// than colliding.
function uniqueRequestId(data,supplied){
 const used=new Set([...COLLECTIONS.flatMap(c=>data[c]),...(data.event_receipts||[])]
  .map(r=>r.request_id).filter(Boolean));
 const base=supplied?String(supplied):randomUUID();
 if(!used.has(base))return base;
 let n=2;while(used.has(base+'-'+n))n++;return base+'-'+n;}
function create(ctx,data,coll,prefix,fields){const {request_id,...rest}=fields;
 const item={id:rest.id||nextId(data,prefix),account_id:rest.account_id||data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',request_id:uniqueRequestId(data,request_id),...rest};
 stamp(ctx,item,'created');data[coll].push(item);return item;}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
// Filters run before paging, never after: a page cut first and filtered
// afterwards can come back empty while matches sit on later pages. The
// optional derive() rewrites each item copy (e.g. a status derived from the
// current clock) before the status filter, so filtering and paging both see
// the reported status. Stored records are never mutated by a read.
//
// Order: timeline tasks by due date, every other list by when the record was
// created, then by id. No write moves a record to another place: sorting by
// the date a write sets (rsvp_at, recorded_at, booked_at) put the next guest
// or budget line under a second press, and shifted later cursor pages.
const orderDate=(coll,r)=>Date.parse(coll==='timeline_items'&&r.due_date||r.created_at);
function list(data,coll,dateField,args={},derive){
 if(args.wedding_id!==undefined)find(data,'weddings',args.wedding_id);
 // Venues and vendors carry no wedding_id: they are the account's shortlist.
 let items=data[coll].filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.wedding_id||!r.wedding_id||r.wedding_id===args.wedding_id)&&(!args.category||r.category===args.category));
 items=[...items].sort((a,b)=>orderDate(coll,a)-orderDate(coll,b)||a.id.localeCompare(b.id,'en',{numeric:true}));
 items=copy(items);
 if(derive)for(const it of items)derive(it);
 if(args.status)items=items.filter(r=>r.status===args.status);
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:page,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key,request_id}){
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient_person_id);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'vowplan-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:vowplan:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient_person_id},source_object:{app_id:'vowplan',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id,dedup_key:key,request_id,message});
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
module.exports={MAX_CENTS,MAX_GUESTS,MAX_TEXT,maxText,COLLECTIONS,fail,copy,day,find,nextId,stamp,create,monthKey,list,notify,
 BOOK_TASKS,bookingCategory,releaseBookingLine,reopenBookTask};

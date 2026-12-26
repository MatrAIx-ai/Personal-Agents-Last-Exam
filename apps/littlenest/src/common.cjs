'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
const COLLECTIONS=['classrooms','children','enrolments','classroom_assignments','pickup_people','pickup_authorisations','attendance','activities','health_notes','invoices','closures','community_posts','menu_items','pickup_attempts','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist: '+coll+'/'+id);return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('littlenest.'+action,{record_id:item.id});}catch{}}
// Every record a write creates keeps that write's request id (an
// event's id for event-created records). The centre clock does not
// move between two identical actions — authorise/remove/authorise,
// issue/pay, the same pickup attempted twice — so without it the
// second record's body can be identical to the first except for its
// id, and the bundle's duplicate_records:"reject" policy refuses
// the write. Distinct actions carry distinct request ids, so the
// records stay distinct while the reject policy keeps its
// protection. A caller that supplies no request id (direct plugin
// use) gets a locally minted one no existing record carries.
function create(ctx,data,coll,prefix,fields){
 let requestId=fields.request_id||ctx.request_id;
 if(!requestId){
  const used=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.request_id)));
  let n=COLLECTIONS.reduce((sum,c)=>sum+data[c].length,0)+1;
  while(used.has('local-'+n))n++;
  requestId='local-'+n;
 }
 const item={id:fields.id||nextId(data,prefix),account_id:data.account_id,created_at:ctx.virtual_now,updated_at:ctx.virtual_now,history:[],provenance:'synthetic',...fields,request_id:requestId};
 stamp(ctx,item,'created');data[coll].push(item);return item;
}
// Centre-local (America/Los_Angeles) calendar helpers. Dates in the
// seed are centre-local YYYY-MM-DD; instants carry an offset.
function laDate(iso){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));}
function laParts(ms){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));const get=t=>Number(parts.find(x=>x.type===t).value);return{year:get('year'),month:get('month'),day:get('day'),minutes:get('hour')*60+get('minute')};}
function weekdayOf(dateStr){return new Date(dateStr+'T12:00:00Z').getUTCDay();} // 0 Sun .. 6 Sat, date-only
function isCentreDay(data,dateStr){const wd=weekdayOf(dateStr);if(wd===0||wd===6)return false;return !data.closures.some(c=>c.date===dateStr&&c.status!=='cancelled');}
function closureOn(data,dateStr){return data.closures.find(c=>c.date===dateStr&&c.status!=='cancelled')||null;}
function monthKey(iso){if(!iso)return null;if(/^\d{4}-\d{2}/.test(iso)&&iso.length===10)return iso.slice(0,7);const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function fmt(iso){if(!iso)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(iso))return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date(iso+'T12:00:00Z'));const d=new Date(iso);if(!Number.isFinite(d.getTime()))return String(iso);return new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d);}
function money(cents){return '$'+(cents/100).toFixed(2);}
// Invoice state is derived from the due date (Jasonya point 5): a
// stored issued/payable invoice past its due_date reads overdue,
// however its stored status still reads, until it is paid.
function invoiceStatus(inv,now){
 if(inv.status==='paid')return 'paid';
 if(inv.status==='void')return 'void';
 const today=laDate(now);
 if(inv.due_date&&inv.due_date<today)return 'overdue';
 return inv.status==='issued'?'payable':inv.status;
}
function derived(item,now){
 const x=copy(item);
 if(x.period_start&&x.due_date&&'amount_cents' in x)x.derived_status=invoiceStatus(x,now);
 else x.derived_status=x.status;
 return x;
}
// A pickup authorisation is in force at an instant when it has not
// been removed, its dated window covers the centre-local date, and
// the person's photo ID is on file (uservan #367 point 1).
function personIdStatus(person){return (person&&person.id_status)||'missing';}
function authorisationInForce(data,auth,atIso){
 if(!auth||auth.status!=='active'||auth.removed_at)return false;
 const date=laDate(atIso);
 if(auth.valid_from&&date<auth.valid_from)return false;
 if(auth.valid_to&&date>auth.valid_to)return false;
 const person=data.pickup_people.find(p=>p.id===auth.pickup_person_id);
 return personIdStatus(person)==='on_file';
}
function authorisedPickup(data,childId,personId,atIso){
 return data.pickup_authorisations.find(a=>a.child_id===childId&&a.pickup_person_id===personId&&authorisationInForce(data,a,atIso))||null;
}
function familyRecipient(data,child){
 if(child&&child.parent_person_id)return child.parent_person_id;
 return data.owner_person_id;
}
function list(data,coll,dateField,args={},now){
 let items=data[coll].map(r=>derived(r,now)).filter(r=>
  (!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&
  (!args.status||r.derived_status===args.status||r.status===args.status)&&
  (!args.child_id||r.child_id===args.child_id)&&
  (!args.classroom_id||r.classroom_id===args.classroom_id)&&
  (!args.date||r.date===args.date)&&
  (!args.kind||r.kind===args.kind)&&
  (!args.query||String(r.title||r.name||r.first_name&&((r.first_name+' '+(r.last_name||'')))||'').toLowerCase().includes(String(args.query).toLowerCase())));
 items.sort((a,b)=>String(a[dateField]||a.created_at||'').localeCompare(String(b[dateField]||b.created_at||''))||a.id.localeCompare(b.id));
 if(args.order==='desc')items.reverse();
 const offset=args.cursor?Number(Buffer.from(args.cursor,'base64').toString('utf8')):0;
 if(!Number.isInteger(offset)||offset<0)fail('invalid_arguments','Invalid cursor.');
 const limit=Math.min(args.limit||50,500),page=items.slice(offset,offset+limit);
 return {items:page,next_cursor:offset+limit<items.length?Buffer.from(String(offset+limit)).toString('base64'):null};
}
// Mail notification, CloudEvents router-message shape
// (urn:pale:email-message:2, data passes urn:pale:email-payload:1).
// Exactly once per dedup_key: a retry with the same key (same event
// id, or same write) returns the prior notification, no resend.
function notify(ctx,data,{kind,target,resulting_status,title,text,recipient_person_id,dedup_key}){
 const recipient=recipient_person_id||data.owner_person_id;
 const key=dedup_key||(target.id+':'+resulting_status+':'+recipient+':'+ctx.virtual_now+':'+data.notifications.length);
 if(data.notifications.some(n=>n.dedup_key===key))return null;
 const message={specversion:'1.0',id:'littlenest-'+key.replace(/[^A-Za-z0-9_.-]/g,'-'),source:'urn:pale:app:littlenest:account:'+data.account_id,type:'org.pale.mail.notification.v1',time:ctx.virtual_now,subject:target.id,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:recipient},source_object:{app_id:'littlenest',account_id:data.account_id,object_type:kind,object_id:target.id},content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
 return create(ctx,data,'notifications','notification',{kind,target_id:target.id,resulting_status,recipient_person_id:recipient,dedup_key:key,message});
}
module.exports={COLLECTIONS,fail,copy,find,nextId,stamp,create,laDate,laParts,weekdayOf,isCentreDay,closureOn,monthKey,fmt,money,invoiceStatus,derived,personIdStatus,authorisationInForce,authorisedPickup,familyRecipient,list,notify};

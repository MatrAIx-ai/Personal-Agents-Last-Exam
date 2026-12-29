'use strict';
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const copy=v=>structuredClone(v);
// A time a caller supplies, in a tool or an event, must name the time of
// day and its UTC offset: a bare date ("2026-11-20") would otherwise be
// read as midnight UTC, the previous afternoon at the café. It must also
// exist: Date.parse alone turns February 30 into March 2.
const WHEN_RE=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
function parseWhen(value,label,code='invalid_arguments'){
 const m=typeof value==='string'&&WHEN_RE.exec(value);
 if(!m)fail(code,label+' must include a time and UTC offset, for example 2026-11-21T18:00:00-08:00.');
 const ms=Date.parse(value),day=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
 if(!Number.isFinite(ms)||+m[4]>23||day.getUTCMonth()!==+m[2]-1||day.getUTCDate()!==+m[3])fail(code,label+' must be a readable date and time.');
 return ms;
}
const COLLECTIONS=['games','copies','tables','groups','reservations','holds','sessions','waitlist','incidents','notifications'];
function find(data,coll,id){const x=data[coll].find(r=>r.id===id);if(!x)fail('not_found','Record does not exist.');return x;}
function nextId(data,prefix){const ids=new Set(COLLECTIONS.flatMap(c=>data[c].map(r=>r.id)));let n=1;while(ids.has(prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0');}
function stamp(ctx,item,action){item.updated_at=ctx.virtual_now;item.history=item.history||[];item.history.push({at:ctx.virtual_now,action});try{ctx.log&&ctx.log('meepletable.'+action,{record_id:item.id});}catch{}}
// Every record a write creates keeps that write's request id (an
// event's id for event-created records). The café clock does not move
// between two identical actions — hold/release/hold/release, book/
// cancel/book/cancel, the same incident reported twice, join/leave/
// join/leave — so without it the second record's body is identical to
// the first except for its id, and the bundle's duplicate_records:
// "reject" policy refuses the write. Distinct actions carry distinct
// request ids (the runtime rejects a reused id for a different
// request, and the page mints a fresh one per write), so the records
// stay distinct while the reject policy keeps its protection. A
// caller that supplies no request id (direct plugin use) gets a
// locally minted one that no existing record carries.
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
// A confirmed booking more than 30 minutes past its start is a no-show:
// the table was held for 30 minutes and is then released, so the booking
// no longer blocks its table however its stored status still reads.
function isNoShow(res,now){return !!(res&&res.status==='confirmed'&&Date.parse(res.starts_at)+30*60e3<Date.parse(now));}
// Seeded sessions carry no table/group of their own (trimmed as
// derivable), so they resolve through their reservation. Index the
// reservations once per state object instead of scanning all of
// them for every session a list or table-status derivation touches.
const _indexCache=new WeakMap();
function dataIndex(data){
 let index=_indexCache.get(data);
 if(!index||index.resCount!==data.reservations.length||index.sessCount!==data.sessions.length){
  index={resById:new Map(data.reservations.map(r=>[r.id,r])),
   sessionByReservation:new Map(data.sessions.map(x=>[x.reservation_id,x])),
   resCount:data.reservations.length,sessCount:data.sessions.length,own:undefined};
  _indexCache.set(data,index);}
 return index;
}
function sessionTableId(data,session){return session.table_id||(dataIndex(data).resById.get(session.reservation_id)||{}).table_id;}
function sessionGroupId(data,session){return session.group_id||(dataIndex(data).resById.get(session.reservation_id)||{}).group_id;}
function ownGroupId(data){
 const index=dataIndex(data);
 if(index.own===undefined){const g=data.groups.find(x=>x.organiser_person_id===data.owner_person_id)||data.groups[0];index.own=g?g.id:null;}
 return index.own;
}
// Café closing (11:00 PM America/Los_Angeles) on the local day of an
// instant, as epoch milliseconds.
function laParts(ms){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));const get=t=>Number(parts.find(x=>x.type===t).value);return{year:get('year'),month:get('month'),day:get('day'),minutes:get('hour')*60+get('minute')};}
function laOffsetMinutes(ms){const p=laParts(ms);return Math.round((Date.UTC(p.year,p.month-1,p.day)+p.minutes*60e3-ms)/60e3);}
function closingMs(ms){const p=laParts(ms);const wall=Date.UTC(p.year,p.month-1,p.day,23);let result=wall-laOffsetMinutes(wall)*60e3;result=wall-laOffsetMinutes(result)*60e3;return result;}
function formatLa(ms){const off=laOffsetMinutes(ms);const d=new Date(ms+off*60e3),pad=n=>String(n).padStart(2,'0');const sign=off<0?'-':'+',abs=Math.abs(off);return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds())+sign+pad(Math.floor(abs/60))+':'+pad(abs%60);}
// Another group's active session holds its table until its booked
// end plus a 30-minute clearing grace, capped at that day's 11:00 PM
// closing (never before the booked end itself). The next confirmed
// booking on the table truncates the grace at its start, so a booking
// the café accepted can always be seated when its time comes. The
// signed-in group's own session is not cleared from under its owner
// during the day: past its booked end it reads overdue, its table
// stays occupied, and its owner can still extend or end it — but
// only until that day's 11:00 PM closing. At closing it ends like
// every other session: past the hold a session is treated as ended,
// it no longer occupies the table or keeps its game copy, however
// its stored status still reads, and the next write commits the
// ending (see expireSessions). The page, sessions.list and
// tables.list all report the same state.
const SESSION_GRACE_MINUTES=30;
function sessionHoldUntilMs(data,session){
 const endMs=Date.parse(session.ends_at);
 const own=data&&ownGroupId(data);
 if(own&&sessionGroupId(data,session)===own)return Math.max(endMs,closingMs(endMs));
 let hold=Math.min(endMs+SESSION_GRACE_MINUTES*60e3,Math.max(endMs,closingMs(endMs)));
 if(data){
  const tableId=sessionTableId(data,session);
  for(const r of data.reservations){
   if(r.id===session.reservation_id||r.table_id!==tableId)continue;
   if(!['confirmed','checked_in'].includes(r.status))continue;
   const startMs=Date.parse(r.starts_at);
   if(startMs>=endMs&&startMs<hold)hold=startMs;
  }
 }
 return hold;
}
function sessionHoldsTableAt(data,session,nowMs){
 if(session.status!=='active'||Date.parse(session.checked_in_at)-30*60e3>nowMs)return false;
 return nowMs<sessionHoldUntilMs(data,session);
}
// Copy status at the café clock: a copy whose session's hold has run
// out (another group's clearing grace, or closing for the signed-in
// group's own session) is back on the shelf — or flagged for staff
// when an incident is still open on it — however its stored status
// still reads, exactly as expireSessions commits it on the next
// write. Runtime copies link to their session through a hold;
// seeded copies carry no hold, so per game the copies still in
// session are as many as the sessions still holding a table.
function copyStatusesAt(data,now){
 const t=Date.parse(now),statuses=new Map(data.copies.map(x=>[x.id,x.status]));
 const holding=data.sessions.filter(x=>sessionHoldsTableAt(data,x,t));
 const holdingRes=new Set(holding.map(x=>x.reservation_id));
 const holdsByCopy=new Map();
 for(const h of data.holds){if(!holdsByCopy.has(h.copy_id))holdsByCopy.set(h.copy_id,[]);holdsByCopy.get(h.copy_id).push(h);}
 const returned=cp=>data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')?'incident_flagged':'available';
 const seededBudget=new Map();
 for(const x of holding){
  const gameId=x.game_id||(dataIndex(data).resById.get(x.reservation_id)||{}).game_id;
  if(gameId)seededBudget.set(gameId,(seededBudget.get(gameId)||0)+1);
 }
 for(const cp of data.copies){
  if(cp.status!=='in_session')continue;
  const holds=holdsByCopy.get(cp.id)||[];
  if(holds.some(h=>h.status==='active'&&holdingRes.has(h.reservation_id))){
   seededBudget.set(cp.game_id,Math.max(0,(seededBudget.get(cp.game_id)||0)-1));
  }else if(holds.some(h=>h.reservation_id&&dataIndex(data).sessionByReservation.has(h.reservation_id))){
   statuses.set(cp.id,returned(cp));
  }else if((seededBudget.get(cp.game_id)||0)>0){
   seededBudget.set(cp.game_id,seededBudget.get(cp.game_id)-1);
  }else statuses.set(cp.id,returned(cp));
 }
 return statuses;
}
// Table status is current state, derived from the records that hold the
// table right now: an active session inside its hold (another group's
// booked end plus clearing grace, capped at closing; the signed-in
// group's own session until closing) occupies it; an unexpired waitlist
// offer, a booking inside its check-in window (30 minutes before to
// 30 minutes after its start), or a table staff marked ready for a
// booking that is not a no-show reserves it. A future booking alone does
// not reserve the table today, and a no-show never does.
function tableStatus(data,table,now){
 const t=Date.parse(now);
 if(data.sessions.some(s=>s.status==='active'&&sessionTableId(data,s)===table.id&&sessionHoldsTableAt(data,s,t)))return 'occupied';
 if(data.waitlist.some(w=>w.status==='offered'&&w.offered_table_id===table.id&&(!w.offer_expires_at||Date.parse(w.offer_expires_at)>=t)))return 'reserved';
 if(data.reservations.some(r=>r.table_id===table.id&&r.status==='confirmed'&&!isNoShow(r,now)&&
   ((Date.parse(r.starts_at)-30*60e3<=t&&t<=Date.parse(r.ends_at))||(r.table_ready_at&&t<=Date.parse(r.ends_at)))))return 'reserved';
 return 'free';
}
function refreshTable(ctx,data,table){
 if(!table)return;
 const status=tableStatus(data,table,ctx.virtual_now);
 if(table.status!==status){table.status=status;stamp(ctx,table,status);}
}
function monthKey(iso){if(!iso)return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date(iso));return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function derived(item,now,data){
 const x=copy(item);const t=Date.parse(now);
 if(x.starts_at&&x.status==='confirmed'&&Date.parse(x.starts_at)+30*60e3<t)x.derived_status='no_show';
 else if(x.offer_expires_at&&x.status==='offered'&&Date.parse(x.offer_expires_at)<t)x.derived_status='expired';
 else if(x.checked_in_at&&x.status==='active'&&Date.parse(x.ends_at)<t&&t<sessionHoldUntilMs(data,x))x.derived_status='overdue';
 else if(x.checked_in_at&&x.status==='active'&&t>=sessionHoldUntilMs(data,x))x.derived_status='ended';
 else if(x.status==='checked_in'&&data&&(()=>{const sess=dataIndex(data).sessionByReservation.get(x.id);return sess&&sess.status==='active'&&t>=sessionHoldUntilMs(data,sess);})())x.derived_status='completed';
 // A hold made for a session ends with that session: once the
 // session's table hold has run out (the signed-in group's own
 // session at closing, another group's after its clearing grace)
 // the copy is back on the shelf (see copyStatusesAt) and the hold
 // reads released, however its stored status still reads, exactly
 // as expireSessions commits it on the next write. Without this
 // holds.list kept reporting the hold active and the game page
 // offered a Release hold that could only fail.
 else if(x.held_at&&x.copy_id&&x.status==='active'&&x.reservation_id&&data&&(()=>{const sess=dataIndex(data).sessionByReservation.get(x.reservation_id);return sess&&(sess.status==='ended'||(sess.status==='active'&&t>=sessionHoldUntilMs(data,sess)));})())x.derived_status='released';
 else x.derived_status=x.status;
 return x;
}
function list(data,coll,dateField,args={},now,statusOf){
 // statusOf, when given, is the status the caller reports for a row
 // (tables derive theirs from the clock): the filter must match that
 // status, never the stored one it replaces.
 let items=data[coll].map(r=>derived(r,now,data)).filter(r=>(!args.month||monthKey(r[dateField]||r.created_at)===args.month)&&(!args.status||(statusOf?statusOf(r)===args.status:(r.derived_status===args.status||r.status===args.status)))&&(!args.group_id||r.group_id===args.group_id)&&(!args.table_id||r.table_id===args.table_id)&&(!args.reservation_id||r.reservation_id===args.reservation_id)&&(!args.query||String(r.title||r.name||'').toLowerCase().includes(String(args.query).toLowerCase()))&&(!args.player_count||(r.min_players<=args.player_count&&r.max_players>=args.player_count))&&(!args.max_minutes||r.playing_time_minutes<=args.max_minutes)&&(!args.complexity||r.complexity===args.complexity)&&(!args.capacity_min||r.capacity>=args.capacity_min));
 // By instant, not by text: a caller may write the same time in UTC.
 items.sort((a,b)=>Date.parse(a[dateField]||a.created_at)-Date.parse(b[dateField]||b.created_at)||a.id.localeCompare(b.id));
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
// When a group seated from the waitlist now would have to finish: the
// earliest of two hours, closing, or the next booking on that table.
function seatingEndMs(data,table,now){
 const t=Date.parse(now);
 return Math.min(t+120*60e3,closingMs(t),...data.reservations.filter(r=>r.table_id===table.id&&['confirmed','checked_in'].includes(r.status)&&!isNoShow(r,now)&&Date.parse(r.starts_at)>t).map(r=>Date.parse(r.starts_at)));
}
// Next in line: the waiting entry that joined first among those that fit.
function nextWaiting(data,fits){
 return data.waitlist.filter(w=>w.status==='waiting'&&fits(w))
  .sort((a,b)=>Date.parse(a.joined_at)-Date.parse(b.joined_at)||a.id.localeCompare(b.id))[0];
}
// Offer a freed table to the next group in line, and only when accepting
// it would work: the table is free right now with time left on it, and
// the group is not booked elsewhere for that time. Returns the entry
// offered, or null when there is none.
function offerTable(ctx,data,table,eventId){
 const t=Date.parse(ctx.virtual_now);
 if(!table||tableStatus(data,table,ctx.virtual_now)!=='free')return null;
 const endMs=seatingEndMs(data,table,ctx.virtual_now);
 if(endMs<=t)return null;
 const next=nextWaiting(data,w=>w.group_size<=table.capacity&&!data.reservations.some(r=>r.group_id===w.group_id&&['confirmed','checked_in'].includes(r.status)&&!isNoShow(r,ctx.virtual_now)&&Date.parse(r.starts_at)<endMs&&t<Date.parse(r.ends_at)));
 if(!next)return null;
 Object.assign(next,{status:'offered',offered_table_id:table.id,offered_hold_id:null,offer_expires_at:new Date(t+30*60e3).toISOString()});stamp(ctx,next,'offered');
 notify(ctx,data,{kind:'waitlist',target:next,resulting_status:'offered',dedup_key:eventId&&eventId+':'+organiserFor(data,next),recipient_person_id:organiserFor(data,next),title:'MeepleTable waitlist offer',text:'A table opened up for your group; please claim it by '+fmt(next.offer_expires_at)+'.'});
 return next;
}
// Offer a free copy to the next group waiting for that game. The entry
// remembers the hold made for it, so ending the offer releases that hold
// and never one the group made for itself.
function offerCopy(ctx,data,cp,eventId){
 const next=nextWaiting(data,w=>w.game_id===cp.game_id);
 if(!next)return null;
 cp.status='held';stamp(ctx,cp,'held');
 const hold=create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:null,group_id:next.group_id,status:'active',held_at:ctx.virtual_now});
 Object.assign(next,{status:'offered',offered_table_id:null,offered_hold_id:hold.id,offer_expires_at:new Date(Date.parse(ctx.virtual_now)+30*60e3).toISOString()});stamp(ctx,next,'offered');
 notify(ctx,data,{kind:'waitlist',target:next,resulting_status:'offered',dedup_key:eventId&&eventId+':'+organiserFor(data,next),recipient_person_id:organiserFor(data,next),title:'MeepleTable game available',text:'The game you were waiting for was returned and is held for your group until '+fmt(next.offer_expires_at)+'.'});
 return next;
}
// The offer ended (expired, or its group left): release the copy held for
// it, unless the group has since put it on a booking. Returns the copy
// when it is back on the shelf.
function releaseOfferedCopy(ctx,data,entry){
 const h=entry.offered_hold_id&&data.holds.find(x=>x.id===entry.offered_hold_id&&x.status==='active'&&!x.reservation_id);
 if(!h)return null;
 h.status='released';stamp(ctx,h,'released');
 const cp=data.copies.find(x=>x.id===h.copy_id);
 if(!cp||cp.status!=='held')return null;
 cp.status='available';stamp(ctx,cp,'available');return cp;
}
// The copy held for an offer went elsewhere (released by the group, put on
// its booking, or returned): nothing is on offer any more, so the entry
// goes back to waiting in its old place.
function reopenOffer(ctx,data,hold){
 const entry=data.waitlist.find(w=>w.status==='offered'&&w.offered_hold_id===hold.id);
 if(entry){Object.assign(entry,{status:'waiting',offered_hold_id:null,offer_expires_at:null});stamp(ctx,entry,'waiting');}
}
// Offer expiry is committed, not just derived on reads: before the next
// waitlist or hold action, an offered entry past its window becomes
// expired, the copy held for that offer is released, and the freed table
// or copy is offered to the next group in line instead.
function expireOffers(ctx,data){
 const t=Date.parse(ctx.virtual_now);
 for(const entry of data.waitlist.filter(w=>w.status==='offered'&&w.offer_expires_at&&Date.parse(w.offer_expires_at)<t)){
  entry.status='expired';stamp(ctx,entry,'expired');
  const table=entry.offered_table_id?data.tables.find(x=>x.id===entry.offered_table_id):null;
  const cp=releaseOfferedCopy(ctx,data,entry);
  if(cp)offerCopy(ctx,data,cp);
  offerTable(ctx,data,table);
  refreshTable(ctx,data,table);
 }
}
// Committed session expiry, like expireOffers: before the next write,
// a session past its table hold (another group's booked end + grace,
// capped at closing or the next booking; the signed-in group's own
// session at closing) is ended by staff clearing the table. Its
// reservation completes and its copy returns to the shelf, or is
// flagged for staff when an incident is still open on it. Until
// then an overdue session reads overdue and its table stays
// occupied (see derived/tableStatus).
function expireSessions(ctx,data){
 const t=Date.parse(ctx.virtual_now);
 for(const session of data.sessions.filter(s=>s.status==='active'&&t>=sessionHoldUntilMs(data,s))){
  const holdUntil=sessionHoldUntilMs(data,session);
  session.status='ended';session.ended_at=formatLa(holdUntil);stamp(ctx,session,'ended');
  const res=data.reservations.find(r=>r.id===session.reservation_id);
  if(res&&res.status==='checked_in'){res.status='completed';stamp(ctx,res,'completed');}
  let returned=false;
  for(const h of data.holds.filter(h=>h.reservation_id===session.reservation_id)){
   const cp=data.copies.find(x=>x.id===h.copy_id);
   if(!cp||cp.status!=='in_session')continue;
   const otherActive=data.holds.some(o=>o.id!==h.id&&o.copy_id===cp.id&&o.status==='active'&&o.reservation_id!==session.reservation_id);
   if(otherActive)continue;
   if(h.status==='active'){h.status='released';stamp(ctx,h,'released');}
   cp.status=data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')?'incident_flagged':'available';
   stamp(ctx,cp,cp.status);returned=true;
  }
  if(!returned){
   // Seeded sessions carry no hold linking their copy: return one
   // in-session copy of the session's game, preferring a copy with
   // an open incident so that copy is the one flagged for staff.
   const gameId=session.game_id||(res||{}).game_id;
   const inSession=data.copies.filter(x=>x.game_id===gameId&&x.status==='in_session');
   const stillPlaying=data.sessions.filter(x=>x.id!==session.id&&x.status==='active'&&(x.game_id||(data.reservations.find(r=>r.id===x.reservation_id)||{}).game_id)===gameId).length;
   const cp=inSession.length>stillPlaying
    ?(inSession.find(x=>data.incidents.some(i=>i.copy_id===x.id&&i.status==='open'))||inSession[0]):null;
   if(cp){cp.status=data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')?'incident_flagged':'available';stamp(ctx,cp,cp.status);}
  }
  refreshTable(ctx,data,data.tables.find(x=>x.id===sessionTableId(data,session)));
 }
}
function fmt(iso){if(!iso)return '';const d=new Date(iso);if(!Number.isFinite(d.getTime()))return String(iso);return new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d);}
module.exports={COLLECTIONS,fail,copy,parseWhen,find,nextId,stamp,create,monthKey,list,derived,notify,organiser,organiserFor,fmt,isNoShow,sessionTableId,sessionGroupId,ownGroupId,closingMs,formatLa,SESSION_GRACE_MINUTES,sessionHoldUntilMs,sessionHoldsTableAt,copyStatusesAt,tableStatus,refreshTable,seatingEndMs,offerTable,offerCopy,releaseOfferedCopy,reopenOffer,expireOffers,expireSessions};

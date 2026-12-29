'use strict';
const c=require('./common.cjs');
// Every time an event carries: its own, and those in its payload. One that
// cannot be read is refused before anything changes, so it never becomes
// the café clock, an offer's deadline or a sentence in a Mail.
const PAYLOAD_TIMES=['ready_at','offer_expires_at','ends_at'];
function checkTimes(at,payload){
 c.parseWhen(at,'The event time','invalid_event');
 for(const key of PAYLOAD_TIMES)
  if(payload[key]!==undefined&&payload[key]!==null)c.parseWhen(payload[key],key,'invalid_event');
}
function applyEvent(ctx,data,event){
 const p=event.payload||event.data||{};
 const operation=event.operation||event.event_type;
 const at=event.at||event.time;
 const ectx={...ctx,virtual_now:at,request_id:event.event_id};
 if(data.notifications.some(n=>n.dedup_key&&n.dedup_key.startsWith(event.event_id+':')))return data;
 checkTimes(at,p);
 // Staff clear a table once its session hold has run out (the
 // signed-in group's own session at closing), exactly as before a
 // write tool. A game return is itself the
 // clearing for its copy, so it is handled below instead.
 if(operation!=='meepletable.game.returned')c.expireSessions(ectx,data);
 if(operation==='meepletable.table.ready'){
  const res=c.find(data,'reservations',p.reservation_id);
  if(p.table_id&&p.table_id!==res.table_id)c.fail('precondition_failed','Table-ready precondition does not hold; no state change, no Mail.');
  const table=c.find(data,'tables',res.table_id);
  // The table must be free for this booking: not occupied, not held by
  // a waitlist offer, and not reserved for a different booking in its
  // check-in window. (A table already reserved for this booking inside
  // its window can still be marked ready.)
  const heldForOther=data.sessions.some(x=>x.status==='active'&&c.sessionTableId(data,x)===table.id&&c.sessionHoldsTableAt(data,x,Date.parse(at)))||
   data.waitlist.some(w=>w.status==='offered'&&w.offered_table_id===table.id&&(!w.offer_expires_at||Date.parse(w.offer_expires_at)>=Date.parse(at)))||
   data.reservations.some(r=>r.id!==res.id&&r.table_id===table.id&&r.status==='confirmed'&&!c.isNoShow(r,at)&&Date.parse(r.starts_at)-30*60e3<=Date.parse(at)&&Date.parse(at)<=Date.parse(r.ends_at));
  if(res.status!=='confirmed'||c.isNoShow(res,at)||heldForOther)c.fail('precondition_failed','Table-ready precondition does not hold; no state change, no Mail.');
  res.table_ready_at=p.ready_at||at;c.stamp(ectx,res,'table_ready');c.refreshTable(ectx,data,table);
  c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'table_ready',dedup_key:event.event_id+':'+c.organiserFor(data,res),recipient_person_id:c.organiserFor(data,res),title:'MeepleTable table ready',text:'Your table '+table.name+' is ready; please check in at the counter.'});
 }else if(operation==='meepletable.reservation.cancelled_by_other'){
  const res=c.find(data,'reservations',p.reservation_id);
  if(p.table_id&&p.table_id!==res.table_id)c.fail('precondition_failed','Cancellation precondition does not hold; no state change, no Mail.');
  if(res.status!=='confirmed')c.fail('precondition_failed','Cancellation precondition does not hold; no state change, no Mail.');
  c.expireOffers(ectx,data);
  res.status='cancelled';c.stamp(ectx,res,'cancelled_by_other');
  const table=data.tables.find(t=>t.id===res.table_id);
  for(const h of data.holds.filter(h=>h.reservation_id===res.id&&h.status==='active')){h.status='released';c.stamp(ectx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ectx,cp,'available');}}
  // The cancelled booking may be for later: its table is offered only
  // when it is free now, to the group that joined the waitlist first.
  const next=c.offerTable(ectx,data,table,event.event_id);
  c.refreshTable(ectx,data,table);
  if(!next){
   c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'cancelled_by_other',dedup_key:event.event_id+':'+c.organiserFor(data,res),recipient_person_id:c.organiserFor(data,res),title:'MeepleTable reservation cancelled',text:'Your reservation was cancelled and the table released.'});}
 }else if(operation==='meepletable.game.returned'){
  const cp=c.find(data,'copies',p.game_copy_id||p.copy_id);
  if(!['in_session','held'].includes(cp.status))c.fail('precondition_failed','Game-return precondition does not hold; no state change, no Mail.');
  c.expireOffers(ectx,data);
  // The returned copy leaves its old hold behind: no second active hold
  // for the same copy, and no stale hold freeing it later.
  for(const h of data.holds.filter(h=>h.copy_id===cp.id&&h.status==='active')){h.status='released';c.stamp(ectx,h,'released');c.reopenOffer(ectx,data,h);}
  // A copy with an open incident is flagged for staff on return,
  // exactly as when its session ends: it is not held for a waiting
  // group and does not go back on the shelf with the incident open.
  if(data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')){
   cp.status='incident_flagged';c.stamp(ectx,cp,'incident_flagged');
   c.notify(ectx,data,{kind:'copy',target:cp,resulting_status:'incident_flagged',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'MeepleTable game returned',text:'A returned game copy was flagged for staff to check before it goes back on the shelf.'});
  }else if(!c.offerCopy(ectx,data,cp,event.event_id)){cp.status='available';c.stamp(ectx,cp,'available');
   c.notify(ectx,data,{kind:'copy',target:cp,resulting_status:'available',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'MeepleTable game returned',text:'A returned game copy is back on the shelf and available.'});}
 }else if(operation==='meepletable.waitlist.offered'){
  c.expireOffers(ectx,data);
  const entry=c.find(data,'waitlist',p.waitlist_id);const table=p.table_id?c.find(data,'tables',p.table_id):null;
  if(entry.status!=='waiting')c.fail('precondition_failed','Waitlist-offer precondition does not hold; no state change, no Mail.');
  // An offer without a table could never be accepted.
  if(!table)c.fail('precondition_failed','The offer does not name a table; no state change, no Mail.');
  // Nor could one whose deadline has already passed.
  if(p.offer_expires_at&&!(Date.parse(p.offer_expires_at)>Date.parse(at)))c.fail('precondition_failed','The offer would already have run out; no state change, no Mail.');
  if(table.capacity<entry.group_size)c.fail('precondition_failed','Offered table is too small; no state change, no Mail.');
  // An offered table is held for the offer window: it must be free now,
  // and offering it reserves it so no concurrent booking claims it.
  if(c.tableStatus(data,table,at)!=='free')c.fail('precondition_failed','Offered table is not free; no state change, no Mail.');
  entry.status='offered';entry.offered_table_id=table.id;entry.offer_expires_at=p.offer_expires_at||new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,entry,'offered');
  c.refreshTable(ectx,data,table);
  c.notify(ectx,data,{kind:'waitlist',target:entry,resulting_status:'offered',dedup_key:event.event_id+':'+c.organiserFor(data,entry),recipient_person_id:c.organiserFor(data,entry),title:'MeepleTable waitlist offer',text:'Your group was offered a table; please claim it by '+c.fmt(entry.offer_expires_at)+'.'});
 }else if(operation==='meepletable.session.ending'){
  const session=c.find(data,'sessions',p.session_id);
  if(session.status!=='active')c.fail('precondition_failed','Session-ending precondition does not hold; no state change, no Mail.');
  c.stamp(ectx,session,'ending_notice');
  c.notify(ectx,data,{kind:'session',target:session,resulting_status:'ending',dedup_key:event.event_id+':'+c.organiserFor(data,session),recipient_person_id:c.organiserFor(data,session),title:'MeepleTable session ending',text:'Your session ends at '+c.fmt(p.ends_at||session.ends_at)+'; ask at the counter if you would like more time.'});
 }else c.fail('invalid_event','Unsupported MeepleTable event.');
 return data;
}
module.exports={applyEvent};

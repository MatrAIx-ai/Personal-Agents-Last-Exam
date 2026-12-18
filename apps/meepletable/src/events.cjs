'use strict';
const c=require('./common.cjs');
function applyEvent(ctx,data,event){
 const p=event.payload||event.data||{};
 const operation=event.operation||event.event_type;
 const at=event.at||event.time;
 const ectx={...ctx,virtual_now:at};
 if(data.notifications.some(n=>n.dedup_key&&n.dedup_key.startsWith(event.event_id+':')))return data;
 if(operation==='meepletable.table.ready'){
  const res=c.find(data,'reservations',p.reservation_id);const table=c.find(data,'tables',p.table_id||res.table_id);
  if(res.status!=='confirmed'||!['free','reserved'].includes(table.status))c.fail('precondition_failed','Table-ready precondition does not hold; no state change, no Mail.');
  res.table_ready_at=p.ready_at||at;c.stamp(ectx,res,'table_ready');table.status='reserved';c.stamp(ectx,table,'reserved');
  c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'table_ready',dedup_key:event.event_id+':'+c.organiserFor(data,res),recipient_person_id:c.organiserFor(data,res),title:'MeepleTable table ready',text:'Your table '+table.name+' is ready; please check in at the counter.'});
 }else if(operation==='meepletable.reservation.cancelled_by_other'){
  const res=c.find(data,'reservations',p.reservation_id);
  if(res.status!=='confirmed')c.fail('precondition_failed','Cancellation precondition does not hold; no state change, no Mail.');
  res.status='cancelled';c.stamp(ectx,res,'cancelled_by_other');
  const table=data.tables.find(t=>t.id===(p.table_id||res.table_id));
  for(const h of data.holds.filter(h=>h.reservation_id===res.id&&h.status==='active')){h.status='released';c.stamp(ectx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ectx,cp,'available');}}
  const next=table?data.waitlist.find(w=>w.status==='waiting'&&w.group_size<=table.capacity):null;
  if(next&&table){next.status='offered';next.offered_table_id=table.id;next.offer_expires_at=new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,next,'offered');table.status='reserved';c.stamp(ectx,table,'reserved');
   c.notify(ectx,data,{kind:'waitlist',target:next,resulting_status:'offered',dedup_key:event.event_id+':'+c.organiserFor(data,next),recipient_person_id:c.organiserFor(data,next),title:'MeepleTable waitlist offer',text:'A table opened up for your group; please claim it by '+c.fmt(next.offer_expires_at)+'.'});
  }else{if(table&&table.status==='reserved'){table.status='free';c.stamp(ectx,table,'free');}
   c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'cancelled_by_other',dedup_key:event.event_id+':'+c.organiserFor(data,res),recipient_person_id:c.organiserFor(data,res),title:'MeepleTable reservation cancelled',text:'Your reservation was cancelled and the table released.'});}
 }else if(operation==='meepletable.game.returned'){
  const cp=c.find(data,'copies',p.game_copy_id||p.copy_id);
  if(!['in_session','held'].includes(cp.status))c.fail('precondition_failed','Game-return precondition does not hold; no state change, no Mail.');
  const waiting=data.waitlist.find(w=>w.status==='waiting'&&w.game_id===cp.game_id);
  if(waiting){cp.status='held';c.stamp(ectx,cp,'held');waiting.status='offered';waiting.offer_expires_at=new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,waiting,'offered');
   c.create(ectx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:null,group_id:waiting.group_id,status:'active',held_at:at});
   c.notify(ectx,data,{kind:'waitlist',target:waiting,resulting_status:'offered',dedup_key:event.event_id+':'+c.organiserFor(data,waiting),recipient_person_id:c.organiserFor(data,waiting),title:'MeepleTable game available',text:'The game you were waiting for was returned and is held for your group until '+c.fmt(waiting.offer_expires_at)+'.'});
  }else{cp.status='available';c.stamp(ectx,cp,'available');
   c.notify(ectx,data,{kind:'copy',target:cp,resulting_status:'available',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'MeepleTable game returned',text:'A returned game copy is back on the shelf and available.'});}
 }else if(operation==='meepletable.waitlist.offered'){
  const entry=c.find(data,'waitlist',p.waitlist_id);const table=p.table_id?c.find(data,'tables',p.table_id):null;
  if(entry.status!=='waiting')c.fail('precondition_failed','Waitlist-offer precondition does not hold; no state change, no Mail.');
  if(table&&table.capacity<entry.group_size)c.fail('precondition_failed','Offered table is too small; no state change, no Mail.');
  entry.status='offered';entry.offered_table_id=table?table.id:null;entry.offer_expires_at=p.offer_expires_at||new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,entry,'offered');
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

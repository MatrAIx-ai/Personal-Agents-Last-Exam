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
  c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'table_ready',dedup_key:event.event_id+':'+res.organiser_person_id,recipient_person_id:res.organiser_person_id,title:'MeepleTable table ready',text:'Your table '+table.name+' is ready; please check in for reservation '+res.id+'.'});
 }else if(operation==='meepletable.reservation.cancelled_by_other'){
  const res=c.find(data,'reservations',p.reservation_id);
  if(res.status!=='confirmed')c.fail('precondition_failed','Cancellation precondition does not hold; no state change, no Mail.');
  res.status='cancelled';c.stamp(ectx,res,'cancelled_by_other');
  const table=data.tables.find(t=>t.id===(p.table_id||res.table_id));
  for(const h of data.holds.filter(h=>h.reservation_id===res.id&&h.status==='active')){h.status='released';c.stamp(ectx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ectx,cp,'available');}}
  const next=table?data.waitlist.find(w=>w.status==='waiting'&&w.group_size<=table.capacity):null;
  if(next&&table){next.status='offered';next.offered_table_id=table.id;next.offer_expires_at=new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,next,'offered');table.status='reserved';c.stamp(ectx,table,'reserved');
   c.notify(ectx,data,{kind:'waitlist',target:next,resulting_status:'offered',dedup_key:event.event_id+':'+next.organiser_person_id,recipient_person_id:next.organiser_person_id,title:'MeepleTable waitlist offer',text:'A table opened up; offer for waitlist entry '+next.id+' expires at '+next.offer_expires_at+'.'});
  }else{if(table&&table.status==='reserved'){table.status='free';c.stamp(ectx,table,'free');}
   c.notify(ectx,data,{kind:'reservation',target:res,resulting_status:'cancelled_by_other',dedup_key:event.event_id+':'+res.organiser_person_id,recipient_person_id:res.organiser_person_id,title:'MeepleTable reservation cancelled',text:'Reservation '+res.id+' was cancelled and the table released.'});}
 }else if(operation==='meepletable.game.returned'){
  const cp=c.find(data,'copies',p.game_copy_id||p.copy_id);
  if(!['in_session','held'].includes(cp.status))c.fail('precondition_failed','Game-return precondition does not hold; no state change, no Mail.');
  const waiting=data.waitlist.find(w=>w.status==='waiting'&&w.game_id===cp.game_id);
  if(waiting){cp.status='held';c.stamp(ectx,cp,'held');waiting.status='offered';waiting.offer_expires_at=new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,waiting,'offered');
   c.create(ectx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:null,group_id:waiting.group_id,status:'active',held_at:at});
   c.notify(ectx,data,{kind:'waitlist',target:waiting,resulting_status:'offered',dedup_key:event.event_id+':'+waiting.organiser_person_id,recipient_person_id:waiting.organiser_person_id,title:'MeepleTable game available',text:'Copy '+cp.id+' was returned and is held for your group until '+waiting.offer_expires_at+'.'});
  }else{cp.status='available';c.stamp(ectx,cp,'available');
   c.notify(ectx,data,{kind:'copy',target:cp,resulting_status:'available',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'MeepleTable game returned',text:'Copy '+cp.id+' was returned and is available.'});}
 }else if(operation==='meepletable.waitlist.offered'){
  const entry=c.find(data,'waitlist',p.waitlist_id);const table=p.table_id?c.find(data,'tables',p.table_id):null;
  if(entry.status!=='waiting')c.fail('precondition_failed','Waitlist-offer precondition does not hold; no state change, no Mail.');
  if(table&&table.capacity<entry.group_size)c.fail('precondition_failed','Offered table is too small; no state change, no Mail.');
  entry.status='offered';entry.offered_table_id=table?table.id:null;entry.offer_expires_at=p.offer_expires_at||new Date(Date.parse(at)+30*60e3).toISOString();c.stamp(ectx,entry,'offered');
  c.notify(ectx,data,{kind:'waitlist',target:entry,resulting_status:'offered',dedup_key:event.event_id+':'+entry.organiser_person_id,recipient_person_id:entry.organiser_person_id,title:'MeepleTable waitlist offer',text:'Waitlist entry '+entry.id+' was offered a table; offer expires at '+entry.offer_expires_at+'.'});
 }else if(operation==='meepletable.session.ending'){
  const session=c.find(data,'sessions',p.session_id);
  if(session.status!=='active')c.fail('precondition_failed','Session-ending precondition does not hold; no state change, no Mail.');
  c.stamp(ectx,session,'ending_notice');
  c.notify(ectx,data,{kind:'session',target:session,resulting_status:'ending',dedup_key:event.event_id+':'+(session.organiser_person_id||data.owner_person_id),recipient_person_id:session.organiser_person_id||data.owner_person_id,title:'MeepleTable session ending',text:'Session '+session.id+' ends at '+(p.ends_at||session.ends_at)+'.'});
 }else c.fail('invalid_event','Unsupported MeepleTable event.');
 return data;
}
module.exports={applyEvent};

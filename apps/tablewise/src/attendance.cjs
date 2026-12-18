'use strict';
const m=require('./model.cjs');
const {find,need,stamp}=m;

function link(ctx,d,snapshot,requested,exclude) {
  if (!requested) return;
  const slot=find(d,'slots',snapshot.slot_id);
  const space=slot.quiet_spaces?.find(s=>s.available && s.room_id===requested.room_id &&
    s.starts_at===requested.starts_at && s.ends_at===requested.ends_at);
  need(space && space.room_id!=='main' && stamp(ctx.virtual_now)<stamp(space.starts_at)
    && stamp(space.starts_at)<stamp(space.ends_at),'space_unavailable','Choose a published open room interval.');
  need(!d.reservations.some(r=>{
    const q=r.snapshot.quiet_space;
    return r.id!==exclude && r.status==='confirmed' && snapshot.venue_id===r.snapshot.venue_id &&
      q?.room_id===space.room_id && stamp(q.starts_at)<stamp(space.ends_at) && stamp(space.starts_at)<stamp(q.ends_at);
  }),'space_unavailable','The space is already reserved.');
  snapshot.quiet_space={room_id:space.room_id,starts_at:space.starts_at,ends_at:space.ends_at};
}
function visit(ctx,d,p) {
  const r=find(d,'reservations',p.reservation_id), slot=find(d,'slots',r.snapshot.slot_id);
  need(r.status==='confirmed','reservation_closed','Attendance requires a confirmed booking.');
  need(ctx.binding.people.some(a=>a.person_id===p.person_id),'invalid_participant','Unknown attendee.');
  const main=p.room_id==='main', q=r.snapshot.quiet_space;
  need(main || (q?.room_id===p.room_id && slot.quiet_spaces?.some(s=>(s.available||p.direction==='exit')&&s.room_id===q.room_id&&s.starts_at===q.starts_at&&s.ends_at===q.ends_at)),
    'space_unavailable','No such room on this booking.');
  const start=stamp(main?slot.starts_at:q.starts_at),end=main?start+slot.duration_minutes*60000:stamp(q.ends_at);
  const now=stamp(ctx.virtual_now);
  const active=(r.visits??=[]).filter(item=>!item.exited_at);
  if(p.direction==='enter'){
    need(now>=start && now<end,'outside_interval','The room is not open at that time.');
    need(!active.some(v=>v.person_id===p.person_id),'already_present','Check out before entering another room.');
    need(active.filter(v=>v.room_id===p.room_id).length<(main?r.guaranteed_headcount:2),'room_full','Room capacity reached.');
    r.visits.push({room_id:p.room_id,person_id:p.person_id,entered_at:ctx.virtual_now,entry_ref:p.source_ref,exited_at:null,exit_ref:null});
  } else {
    const v=active.find(item=>item.room_id===p.room_id&&item.person_id===p.person_id);
    need(v && stamp(v.entered_at)<now,'invalid_exit','Exit requires an open visit in this room.');
    v.exited_at=ctx.virtual_now;v.exit_ref=p.source_ref;
  }
  r.revision++;
}
function close(ctx,d,p) {
  const r=find(d,'reservations',p.reservation_id), slot=find(d,'slots',r.snapshot.slot_id);
  need(r.status==='confirmed' && stamp(ctx.virtual_now)>=stamp(slot.starts_at)+slot.duration_minutes*60000 &&
    (!r.snapshot.quiet_space||stamp(ctx.virtual_now)>=stamp(r.snapshot.quiet_space.ends_at)) &&
    r.visits?.some(v=>v.room_id==='main') && r.visits.every(v=>v.exited_at),
    'attendance_incomplete','Finish all room visits and record actual group attendance first.');
  r.status='attended';r.attendance_ref=p.source_ref;r.revision++;
  m.receipt(ctx,d,r,'attended',0);
}
module.exports={link,visit,close};

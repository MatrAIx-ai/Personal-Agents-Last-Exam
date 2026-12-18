'use strict';
const c=require('./common.cjs');
const overlap=(aS,aE,bS,bE)=>Date.parse(aS)<Date.parse(bE)&&Date.parse(bS)<Date.parse(aE);

// Café opening hours (America/Los_Angeles): reservations may start at or
// after 8:00 AM and must end by 11:00 PM the same local day, and run at
// most 3 hours. Past bookings are refused in create and update alike.
const OPEN_MINUTES = 8 * 60, CLOSE_MINUTES = 23 * 60, MAX_BOOKING_MINUTES = 180;
// A booking time must name the time of day and its UTC offset: a bare
// date ("2026-11-20") would otherwise be read as midnight UTC and book
// the previous local afternoon without the caller asking for it.
const WHEN_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
function parseWhen(value, label) {
 if (typeof value !== 'string' || !WHEN_RE.test(value))
  c.fail('invalid_arguments', label + ' must include a time and UTC offset, for example 2026-11-21T18:00:00-08:00.');
 const ms = Date.parse(value);
 if (!Number.isFinite(ms)) c.fail('invalid_arguments', label + ' must be a readable date and time.');
 return ms;
}
function offsetOf(iso) {
 const m = /([+-])(\d{2}):(\d{2})$/.exec(String(iso || ''));
 if (m) return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
 return /Z$/.test(String(iso || '')) ? 0 : null;
}
function laParts(ms) {
 const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
 const get = t => Number(parts.find(x => x.type === t).value);
 return { year: get('year'), month: get('month'), day: get('day'), minutes: get('hour') * 60 + get('minute') };
}
function laOffsetMinutes(ms) {
 const p = laParts(ms);
 return Math.round((Date.UTC(p.year, p.month - 1, p.day) + p.minutes * 60e3 - ms) / 60e3);
}
// Format an instant with the same UTC offset starts_at carries (or the
// café's local offset when starts_at has none), so ends_at never sits in
// UTC next to a local starts_at.
function formatLike(ms, likeIso) {
 const off = offsetOf(likeIso) ?? laOffsetMinutes(ms);
 const d = new Date(ms + off * 60e3), pad = n => String(n).padStart(2, '0');
 const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
 return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
  'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) +
  sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
}
function validateBooking(ctx, startsAt, endsAt) {
 const startMs = parseWhen(startsAt, 'Reservation start');
 const endMs = parseWhen(endsAt, 'Reservation end');
 if (!(endMs > startMs)) c.fail('invalid_arguments', 'Reservation end must be after start.');
 if (endMs - startMs > MAX_BOOKING_MINUTES * 60e3) c.fail('invalid_arguments', 'Reservations run up to 3 hours; please book a shorter table time.');
 if (startMs < Date.parse(ctx.virtual_now)) c.fail('invalid_state', 'That time has already passed; please choose a future time.');
 const start = laParts(startMs), end = laParts(endMs);
 const sameDay = start.year === end.year && start.month === end.month && start.day === end.day;
 if (!sameDay || start.minutes < OPEN_MINUTES || end.minutes > CLOSE_MINUTES)
  c.fail('invalid_state', 'The café is open 8:00 AM to 11:00 PM; please book within opening hours.');
 return { starts: formatLike(startMs, startsAt), ends: formatLike(endMs, startsAt), startMs, endMs };
}
function checkTable(data,table,groupSize,starts,ends,excludeId){
 if(table.capacity<groupSize)c.fail('invalid_state','Table is too small for the group.');
 if(data.reservations.some(r=>r.id!==excludeId&&r.table_id===table.id&&['confirmed','checked_in'].includes(r.status)&&overlap(starts,ends,r.starts_at,r.ends_at)))c.fail('invalid_state','Table is already reserved for that time.');
}
function checkGameFit(game,groupSize){if(game&&(groupSize<game.min_players||groupSize>game.max_players))c.fail('invalid_state','Game does not fit the group size.');}
// The signed-in user's own group: the group organised by the account owner.
// Agent/GUI writes may only act on this group's records; other groups are
// read-only. External events (src/events.cjs) are exempt by design.
function ownGroupId(data){const g=data.groups.find(x=>x.organiser_person_id===data.owner_person_id)||data.groups[0];return g&&g.id;}
function assertOwn(data,record,what){
 let groupId=record&&record.group_id;
 if(!groupId&&record&&record.reservation_id){const r=data.reservations.find(x=>x.id===record.reservation_id);groupId=r&&r.group_id;}
 if(groupId&&groupId!==ownGroupId(data))c.fail('invalid_state','That '+what+' belongs to another group and cannot be changed here.');
}
function assertOwnGroupArg(data,groupId){if(groupId&&groupId!==ownGroupId(data))c.fail('invalid_state','You can only book for your own group.');}
// A confirmed booking more than 30 minutes past its start is a no-show
// (see derived() in common.cjs): it can no longer be checked in,
// changed or held for, however the stored status still reads.
function assertNotNoShow(ctx,res){
 if(res&&res.status==='confirmed'&&Date.parse(res.starts_at)+30*60e3<Date.parse(ctx.virtual_now))
  c.fail('invalid_state','Your table was held for 30 minutes past your booking time ('+c.fmt(res.starts_at)+'), so that booking is now a no-show. Please book a new table.');
}
function releaseHolds(ctx,data,reservationId){for(const h of data.holds.filter(h=>h.reservation_id===reservationId&&h.status==='active')){h.status='released';c.stamp(ctx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}}}
function handleTool(ctx,data,name,args={}){
 const reads={'meepletable.games.list':['games','acquired_at'],'meepletable.tables.list':['tables','created_at'],'meepletable.reservations.list':['reservations','starts_at'],'meepletable.waitlist.list':['waitlist','joined_at'],'meepletable.sessions.list':['sessions','checked_in_at'],'meepletable.holds.list':['holds','held_at']};
 if(reads[name]){const result=c.list(data,...reads[name],args,ctx.virtual_now);
  if(name==='meepletable.sessions.list')for(const item of result.items){const res=data.reservations.find(r=>r.id===item.reservation_id);if(res){item.table_id=item.table_id||res.table_id;item.game_id=item.game_id||res.game_id;item.group_id=item.group_id||res.group_id;}}
  if(name==='meepletable.games.list')for(const item of result.items){const copies=data.copies.filter(c=>c.game_id===item.id);item.copies_total=copies.length;item.copies_available=copies.filter(c=>c.status==='available').length;}
  // The GUI must not offer Release hold for a copy that is in session.
  if(name==='meepletable.holds.list')for(const item of result.items){const cp=data.copies.find(x=>x.id===item.copy_id);item.copy_status=cp?cp.status:null;}
  result.cafe_now=ctx.virtual_now;return {data,result};}
 if(name==='meepletable.games.get'){const g=c.find(data,'games',args.game_id||args.id);const item={...c.derived(g,ctx.virtual_now),copies:data.copies.filter(x=>x.game_id===g.id).map(x=>c.copy(x))};return {data,result:{id:g.id,item,cafe_now:ctx.virtual_now}};}
 let item;
 if(name==='meepletable.reservations.create'){
  const table=c.find(data,'tables',args.table_id);assertOwnGroupArg(data,args.group_id);const group=data.groups.find(g=>g.id===ownGroupId(data));
  const startMs=parseWhen(args.starts_at,'Reservation start');
  if(args.duration_minutes!==undefined&&(!Number.isFinite(args.duration_minutes)||args.duration_minutes<=0))c.fail('invalid_arguments','Reservation duration must be a positive number of minutes.');
  const rawEnds=args.ends_at||new Date(startMs+(args.duration_minutes||120)*60e3).toISOString();
  const {starts,ends}=validateBooking(ctx,args.starts_at,rawEnds);
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);checkTable(data,table,args.group_size,starts,ends,null);
  item=c.create(ctx,data,'reservations','reservation',{group_id:group.id,organiser_person_id:args.organiser_person_id||group.organiser_person_id,table_id:table.id,game_id:game?game.id:null,group_size:args.group_size,status:'confirmed',starts_at:starts,ends_at:ends,table_ready_at:null,note:args.note||null});
  table.status='reserved';c.stamp(ctx,table,'reserved');
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'confirmed',recipient_person_id:item.organiser_person_id,title:'MeepleTable reservation confirmed',text:'Your table for '+args.group_size+' at '+table.name+' is confirmed for '+c.fmt(starts)+' to '+c.fmt(ends)+'.'});
 }else if(name==='meepletable.reservations.update'){
  item=c.find(data,'reservations',args.reservation_id||args.id);assertOwn(data,item,'reservation');
  if(item.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can be updated.');
  assertNotNoShow(ctx,item);
  const table=args.table_id?c.find(data,'tables',args.table_id):c.find(data,'tables',item.table_id);
  const rawStarts=args.starts_at||item.starts_at;
  // duration_minutes takes effect here exactly as in create (and wins
  // over ends_at when both are named); validateBooking applies the same
  // 3-hour and opening-hours checks to the result. Moving the start
  // without naming a new end or duration keeps the booked length.
  if(args.duration_minutes!==undefined&&(!Number.isFinite(args.duration_minutes)||args.duration_minutes<=0))c.fail('invalid_arguments','Reservation duration must be a positive number of minutes.');
  const rawEnds=args.duration_minutes!==undefined
   ?new Date(parseWhen(rawStarts,'Reservation start')+args.duration_minutes*60e3).toISOString()
   :(args.ends_at||(args.starts_at?new Date(parseWhen(args.starts_at,'Reservation start')+(Date.parse(item.ends_at)-Date.parse(item.starts_at))).toISOString():item.ends_at));
  const {starts,ends}=validateBooking(ctx,rawStarts,rawEnds);
  const size=args.group_size||item.group_size;
  const gameId='game_id' in args?args.game_id:item.game_id;
  const game=gameId?c.find(data,'games',gameId):null;checkGameFit(game,size);checkTable(data,table,size,starts,ends,item.id);
  if((game?game.id:null)!==item.game_id)releaseHolds(ctx,data,item.id);
  Object.assign(item,{table_id:table.id,starts_at:starts,ends_at:ends,group_size:size,game_id:game?game.id:null});c.stamp(ctx,item,'updated');
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'updated',recipient_person_id:c.organiserFor(data,item),title:'MeepleTable reservation updated',text:'Your reservation now runs '+c.fmt(starts)+' to '+c.fmt(ends)+' at '+table.name+'.'});
 }else if(name==='meepletable.reservations.cancel'){
  item=c.find(data,'reservations',args.reservation_id||args.id);assertOwn(data,item,'reservation');
  if(item.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can be cancelled.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');releaseHolds(ctx,data,item.id);
  const table=data.tables.find(t=>t.id===item.table_id);if(table&&table.status==='reserved'){table.status='free';c.stamp(ctx,table,'free');}
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'cancelled',recipient_person_id:c.organiserFor(data,item),title:'MeepleTable reservation cancelled',text:'Your reservation was cancelled and the table released.'});
 }else if(name==='meepletable.games.hold'){
  let cp=args.copy_id?c.find(data,'copies',args.copy_id):null;
  const game=args.game_id?c.find(data,'games',args.game_id):(cp?c.find(data,'games',cp.game_id):null);
  if(!cp&&game)cp=data.copies.find(x=>x.game_id===game.id&&x.status==='available');
  if(!cp)c.fail('invalid_state','No available copy to hold.');
  if(cp.status!=='available')c.fail('invalid_state','Copy is not available to hold.');
  const res=args.reservation_id?c.find(data,'reservations',args.reservation_id):null;
  if(res)assertOwn(data,res,'reservation');
  assertOwnGroupArg(data,args.group_id);
  if(res&&res.status!=='confirmed')c.fail('invalid_state','Holds require a confirmed reservation.');
  assertNotNoShow(ctx,res);
  checkGameFit(game,res?res.group_size:args.group_size);
  cp.status='held';c.stamp(ctx,cp,'held');
  item=c.create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:res?res.id:null,group_id:args.group_id||(res?res.group_id:ownGroupId(data)),status:'active',held_at:ctx.virtual_now});
  c.notify(ctx,data,{kind:'hold',target:item,resulting_status:'held',recipient_person_id:res?c.organiserFor(data,res):c.organiser(data,item.group_id),title:'MeepleTable game held',text:(game?game.title:'Your game')+' is held for your group at the counter.'});
 }else if(name==='meepletable.games.release_hold'){
  item=args.hold_id?c.find(data,'holds',args.hold_id):data.holds.find(h=>h.copy_id===args.copy_id&&h.status==='active');
  if(!item||item.status!=='active')c.fail('not_found','Active hold does not exist.');
  assertOwn(data,item,'hold');
  // A copy in session is on the table, not on hold: releasing the hold
  // would strand it "in session" forever. It comes back when the
  // session ends.
  const heldCopy=data.copies.find(x=>x.id===item.copy_id);
  if(heldCopy&&heldCopy.status==='in_session')c.fail('invalid_state','That copy is in session at your table; it returns to the shelf when the session ends.');
  item.status='released';c.stamp(ctx,item,'released');
  const cp=data.copies.find(x=>x.id===item.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}
 }else if(name==='meepletable.sessions.check_in'){
  const res=c.find(data,'reservations',args.reservation_id||args.id);assertOwn(data,res,'reservation');
  if(res.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can check in.');
  // Check-in opens 30 minutes before the booking; the session clock starts
  // at the booked time, so an early check-in cannot stretch the session
  // past the 3-hour limit. It closes 30 minutes after the booking time:
  // the table is held for 30 minutes past the booking, and after that
  // the booking is a no-show (the derived_status reservations.list
  // already reports), so a later check-in is refused.
  const nowMs=Date.parse(ctx.virtual_now),startMs=Date.parse(res.starts_at);
  if(nowMs<startMs-30*60e3)c.fail('invalid_state','Check-in opens 30 minutes before your booking time ('+c.fmt(res.starts_at)+').');
  if(nowMs>startMs+30*60e3)c.fail('invalid_state','Your table was held for 30 minutes past your booking time ('+c.fmt(res.starts_at)+'), so that booking is now a no-show. Please book a new table.');
  if(nowMs>Date.parse(res.ends_at))c.fail('invalid_state','That booking has already ended.');
  const sessionStart=nowMs<startMs?res.starts_at:ctx.virtual_now;
  const sessionEndMs=Math.min(Date.parse(res.ends_at),Date.parse(sessionStart)+180*60e3);
  const sessionEnd=sessionEndMs===Date.parse(res.ends_at)?res.ends_at:formatLike(sessionEndMs,res.starts_at);
  res.status='checked_in';c.stamp(ctx,res,'checked_in');
  const table=data.tables.find(t=>t.id===res.table_id);if(table){table.status='occupied';c.stamp(ctx,table,'occupied');}
  for(const h of data.holds.filter(h=>h.reservation_id===res.id&&h.status==='active')){const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='in_session';c.stamp(ctx,cp,'in_session');}}
  // A reserved game with no hold still gets a copy put in session at
  // check-in when one is on the shelf, so availability stays truthful;
  // when none is free the session records that no copy was set aside.
  let gameCopySetAside=res.game_id?data.holds.some(h=>h.reservation_id===res.id&&h.status==='active'):null;
  if(res.game_id&&!gameCopySetAside){
   const cp=data.copies.find(x=>x.game_id===res.game_id&&x.status==='available');
   if(cp){cp.status='in_session';c.stamp(ctx,cp,'in_session');
    c.create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:res.id,group_id:res.group_id,status:'active',held_at:ctx.virtual_now});
    gameCopySetAside=true;}
  }
  item=c.create(ctx,data,'sessions','session',{reservation_id:res.id,group_id:res.group_id,organiser_person_id:c.organiserFor(data,res),table_id:res.table_id,game_id:res.game_id,status:'active',checked_in_at:sessionStart,ends_at:sessionEnd,ended_at:null,extensions:0,game_copy_set_aside:gameCopySetAside});
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'checked_in',recipient_person_id:c.organiserFor(data,res),title:'MeepleTable session checked in',text:'You are checked in; your table is booked until '+c.fmt(item.ends_at)+'.'+(gameCopySetAside===false?' No copy of your reserved game was free to set aside, so please ask at the counter.':'')});
 }else if(name==='meepletable.sessions.extend'){
  item=c.find(data,'sessions',args.session_id||args.id);assertOwn(data,item,'session');
  if(item.status!=='active')c.fail('invalid_state','Only an active session can be extended.');
  const newEnd=formatLike(parseWhen(args.new_ends_at||args.ends_at||new Date(Date.parse(item.ends_at)+(args.extend_minutes||30)*60e3).toISOString(),'Session end'),item.ends_at);
  if(!(Date.parse(newEnd)>Date.parse(item.ends_at)))c.fail('invalid_arguments','Extension must move the end later.');
  // An overdue session can be extended, but only to a time still ahead:
  // extending into the past would leave it overdue while reporting success.
  if(!(Date.parse(newEnd)>Date.parse(ctx.virtual_now)))c.fail('invalid_state','That extension would still end in the past; please extend further or end the session.');
  const sessionTable=item.table_id||(data.reservations.find(r=>r.id===item.reservation_id)||{}).table_id;
  if(data.reservations.some(r=>r.id!==item.reservation_id&&r.table_id===sessionTable&&r.status==='confirmed'&&overlap(item.ends_at,newEnd,r.starts_at,r.ends_at)))c.fail('invalid_state','Extension conflicts with the next reservation.');
  item.ends_at=newEnd;item.extensions=(item.extensions||0)+1;c.stamp(ctx,item,'extended');
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'extended',recipient_person_id:item.organiser_person_id||c.organiser(data,item.group_id),title:'MeepleTable session extended',text:'Your session now ends at '+c.fmt(newEnd)+'.'});
 }else if(name==='meepletable.sessions.end'){
  item=c.find(data,'sessions',args.session_id||args.id);assertOwn(data,item,'session');
  if(item.status!=='active')c.fail('invalid_state','Only an active session can end.');
  item.status='ended';item.ended_at=ctx.virtual_now;c.stamp(ctx,item,'ended');
  const res=data.reservations.find(r=>r.id===item.reservation_id);if(res&&res.status==='checked_in'){res.status='completed';c.stamp(ctx,res,'completed');}
  const endTableId=item.table_id||(res||{}).table_id;const table=data.tables.find(t=>t.id===endTableId);if(table){table.status='free';c.stamp(ctx,table,'free');}
  // Return only copies that are in session for this reservation,
  // including one whose hold was released earlier, so no copy stays
  // "in session" after its session ends. A copy that another active
  // hold now owns (for example a hold this group released before
  // check-in, then another booking held the same copy) is never freed
  // here: it stays held for its current holder.
  for(const h of data.holds.filter(h=>h.reservation_id===item.reservation_id)){
   const cp=data.copies.find(x=>x.id===h.copy_id);
   if(!cp||cp.status!=='in_session')continue;
   const otherActive=data.holds.some(o=>o.id!==h.id&&o.copy_id===cp.id&&o.status==='active'&&o.reservation_id!==item.reservation_id);
   if(otherActive)continue;
   if(h.status==='active'){h.status='released';c.stamp(ctx,h,'released');}
   cp.status='available';c.stamp(ctx,cp,'available');}
 }else if(name==='meepletable.waitlist.join'){
  assertOwnGroupArg(data,args.group_id);const group=data.groups.find(g=>g.id===ownGroupId(data));
  // One waiting entry per group: a second join would queue the same
  // group twice for the same tables.
  if(data.waitlist.some(w=>w.group_id===group.id&&['waiting','offered'].includes(w.status)))
   c.fail('invalid_state','Your group is already on the waitlist; leave that entry before joining again.');
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);
  item=c.create(ctx,data,'waitlist','waitlist',{group_id:group.id,organiser_person_id:args.organiser_person_id||group.organiser_person_id,group_size:args.group_size,game_id:game?game.id:null,status:'waiting',joined_at:ctx.virtual_now,desired_at:args.desired_at||ctx.virtual_now,offered_table_id:null,offer_expires_at:null});
 }else if(name==='meepletable.waitlist.leave'){
  item=c.find(data,'waitlist',args.waitlist_id||args.id);assertOwn(data,item,'waitlist entry');
  if(!['waiting','offered'].includes(item.status))c.fail('invalid_state','Waitlist entry cannot leave from '+item.status+'.');
  item.status='left';c.stamp(ctx,item,'left');
 }else if(name==='meepletable.incidents.report'){
  const cp=c.find(data,'copies',args.copy_id);
  const description=String(args.description||args.note||'').trim();
  if(!description)c.fail('invalid_arguments','Please describe what you noticed so staff can check the copy.');
  item=c.create(ctx,data,'incidents','incident',{copy_id:cp.id,game_id:cp.game_id,kind:args.kind||'missing_pieces',description,status:'open',reported_at:ctx.virtual_now,resolved_at:null,organiser_person_id:args.organiser_person_id||data.owner_person_id});
  cp.status='incident_flagged';cp.condition_note=item.description;c.stamp(ctx,cp,'incident_flagged');
  c.notify(ctx,data,{kind:'incident',target:item,resulting_status:'open',recipient_person_id:item.organiser_person_id,title:'MeepleTable incident recorded',text:'Thanks for telling us: a '+item.kind.replace(/_/g,' ')+' report was recorded for the copy you flagged.'});
 }else if(name==='meepletable.incidents.resolve'){
  item=c.find(data,'incidents',args.incident_id||args.id);
  if(item.status!=='open')c.fail('invalid_state','Only an open incident can be resolved.');
  item.status='resolved';item.resolved_at=ctx.virtual_now;c.stamp(ctx,item,'resolved');
  const cp=data.copies.find(x=>x.id===item.copy_id);
  if(cp&&cp.status==='incident_flagged'&&!data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')){cp.status='available';cp.condition_note=null;c.stamp(ctx,cp,'available');}
 }else c.fail('unknown_tool','Unknown MeepleTable operation.');
 return {data,result:{id:item.id,item:c.copy(item),cafe_now:ctx.virtual_now}};
}
module.exports={handleTool};

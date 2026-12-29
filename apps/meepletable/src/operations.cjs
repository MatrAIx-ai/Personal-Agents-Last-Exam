'use strict';
const c=require('./common.cjs');
const {parseWhen}=c;
const overlap=(aS,aE,bS,bE)=>Date.parse(aS)<Date.parse(bE)&&Date.parse(bS)<Date.parse(aE);

// Café opening hours (America/Los_Angeles): reservations may start at or
// after 8:00 AM and must end by 11:00 PM the same local day, and run at
// most 3 hours. Past bookings are refused in create and update alike.
const OPEN_MINUTES = 8 * 60, CLOSE_MINUTES = 23 * 60, MAX_BOOKING_MINUTES = 180;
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
function checkTable(ctx,data,table,groupSize,starts,ends,excludeId){
 if(table.capacity<groupSize)c.fail('invalid_state','Table is too small for the group.');
 // A no-show booking released its table 30 minutes after its start, so
 // it never blocks a new booking or a change, however it still reads
 // as stored 'confirmed'.
 if(data.reservations.some(r=>r.id!==excludeId&&r.table_id===table.id&&['confirmed','checked_in'].includes(r.status)&&!c.isNoShow(r,ctx.virtual_now)&&overlap(starts,ends,r.starts_at,r.ends_at)))c.fail('invalid_state','Table is already reserved for that time.');
 // An active session holds its table until its current ends_at, which
 // an extension may have moved past the stored reservation end: a new
 // booking or a booking change inside that time would seat two groups
 // at one table. Past its end the session keeps the table only for a
 // 30-minute clearing grace (capped at closing, see common.cjs): a
 // booking starting at once inside that grace is refused, while a
 // later booking is accepted and truncates the grace at its start,
 // so every accepted booking can be seated when its time comes.
 const nowMs=Date.parse(ctx.virtual_now);
 if(data.sessions.some(s=>s.status==='active'&&s.reservation_id!==excludeId&&c.sessionTableId(data,s)===table.id&&
   (overlap(starts,ends,s.checked_in_at,s.ends_at)||(c.sessionHoldsTableAt(data,s,nowMs)&&Date.parse(starts)<=nowMs))))
  c.fail('invalid_state','Table is already reserved for that time.');
}
// The confirmation goes to the group's organiser, never to a caller-
// supplied stranger: a named organiser must be that organiser.
function assertOrganiser(args,expected){
 if(args.organiser_person_id&&args.organiser_person_id!==expected)
  c.fail('invalid_arguments','organiser_person_id must be the group organiser who receives the confirmation.');
}
function checkGameFit(game,groupSize){if(game&&(groupSize<game.min_players||groupSize>game.max_players))c.fail('invalid_state','Game does not fit the group size.');}
// The signed-in user's own group: the group organised by the account owner.
// Agent/GUI writes may only act on this group's records; other groups are
// read-only. External events (src/events.cjs) are exempt by design.
function ownGroupId(data){return c.ownGroupId(data);}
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
// One group, one table at a time — the rule the seed is checked
// against, enforced by the tools too: the signed-in group cannot
// book, check in or accept a waitlist offer into a second table
// while it is seated or already booked at that time, and cannot
// join the waitlist while seated. A no-show booking released its
// table and the group with it, so it never blocks a new booking.
function ownActiveSession(data,excludeReservationId){
 return data.sessions.find(s=>s.status==='active'&&s.reservation_id!==excludeReservationId&&
  c.sessionGroupId(data,s)===ownGroupId(data));
}
function assertGroupFreeAt(ctx,data,starts,ends,excludeReservationId){
 const own=ownGroupId(data),nowMs=Date.parse(ctx.virtual_now);
 if(data.reservations.some(r=>r.id!==excludeReservationId&&r.group_id===own&&
    ['confirmed','checked_in'].includes(r.status)&&!c.isNoShow(r,ctx.virtual_now)&&
    overlap(starts,ends,r.starts_at,r.ends_at)))
  c.fail('invalid_state','Your group already has a booking at that time; one group can only sit at one table at a time. Please cancel or move that booking first.');
 // Seated right now counts even when the session is overdue (its
 // booked end has passed but the group is still at the table): a
 // booking starting at once would seat the group at a second table.
 // A later booking is fine — the group can end its session by then,
 // and check-in still refuses while it is seated.
 if(data.sessions.some(s=>s.status==='active'&&s.reservation_id!==excludeReservationId&&
    c.sessionGroupId(data,s)===own&&
    (overlap(starts,ends,s.checked_in_at,s.ends_at)||Date.parse(starts)<=nowMs)))
  c.fail('invalid_state','Your group is already seated at a table at that time; one group can only sit at one table at a time. Please end that session first.');
}
function assertNotSeated(data,action){
 if(ownActiveSession(data))
  c.fail('invalid_state','Your group is already seated at a table, so it cannot '+action+' at the same time. Please end that session first.');
}
function releaseHolds(ctx,data,reservationId){for(const h of data.holds.filter(h=>h.reservation_id===reservationId&&h.status==='active')){h.status='released';c.stamp(ctx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}}}
// A copy the group already holds at the counter with no booking on it: it
// is used before another copy is taken from the shelf.
function ownFreeHold(data,groupId,gameId,copyId){
 return data.holds.find(h=>h.status==='active'&&!h.reservation_id&&h.group_id===groupId&&h.game_id===gameId&&(!copyId||h.copy_id===copyId)&&
  data.copies.some(x=>x.id===h.copy_id&&x.status==='held'));
}
function putHoldOnBooking(ctx,data,hold,res){c.reopenOffer(ctx,data,hold);hold.reservation_id=res.id;c.stamp(ctx,hold,'reserved');}
// Every time a write tool takes. Each one that is named must be readable,
// also where another argument wins over it or it is only stored.
const TIME_ARGS={starts_at:'Reservation start',ends_at:'Reservation end',new_ends_at:'Session end',desired_at:'Desired time'};
function checkTimes(name,args){
 for(const [key,label] of Object.entries(TIME_ARGS))
  if(args[key]!==undefined)parseWhen(args[key],name==='meepletable.sessions.extend'?'Session end':label);
}
// Free text staff read. The page's form has the same limit.
const MAX_TEXT=1000;
function checkText(value,label){if(String(value||'').length>MAX_TEXT)c.fail('invalid_arguments',label+' can be at most '+MAX_TEXT+' characters.');}
function handleTool(ctx,data,name,args={}){
 // Records this write creates keep its request id (see create()).
 if(args.request_id)ctx={...ctx,request_id:args.request_id};
 const reads={'meepletable.games.list':['games','acquired_at'],'meepletable.tables.list':['tables','created_at'],'meepletable.reservations.list':['reservations','starts_at'],'meepletable.waitlist.list':['waitlist','joined_at'],'meepletable.sessions.list':['sessions','checked_in_at'],'meepletable.holds.list':['holds','held_at']};
 if(reads[name]){const result=c.list(data,...reads[name],args,ctx.virtual_now,
  name==='meepletable.tables.list'?t=>c.tableStatus(data,t,ctx.virtual_now)
  // A hold whose session has ended reads released (see derived()):
  // the status filter must match that, never the stored 'active'
  // it replaces, or the game page offers Release hold for a hold
  // the café already released at closing.
  :name==='meepletable.holds.list'?h=>h.derived_status
  // Nor is an offer past its window still offered (or waiting).
  :name==='meepletable.waitlist.list'?w=>w.derived_status:undefined);
  if(name==='meepletable.sessions.list')for(const item of result.items){const res=data.reservations.find(r=>r.id===item.reservation_id);if(res){item.table_id=item.table_id||res.table_id;item.game_id=item.game_id||res.game_id;item.group_id=item.group_id||res.group_id;}}
  if(name==='meepletable.games.list'){const copyStatuses=c.copyStatusesAt(data,ctx.virtual_now);for(const item of result.items){const copies=data.copies.filter(c=>c.game_id===item.id);item.copies_total=copies.length;item.copies_available=copies.filter(c=>copyStatuses.get(c.id)==='available').length;}}
  // Table status follows the clock: a table whose only booking is a
  // no-show (or whose offer expired) is not reported reserved.
  if(name==='meepletable.tables.list')for(const item of result.items){const table=data.tables.find(t=>t.id===item.id);item.status=c.tableStatus(data,table,ctx.virtual_now);item.derived_status=item.status;}
  // The GUI must not offer Release hold for a copy that is in session.
  if(name==='meepletable.holds.list'){const copyStatuses=c.copyStatusesAt(data,ctx.virtual_now);for(const item of result.items){item.status=item.derived_status;const cp=data.copies.find(x=>x.id===item.copy_id);item.copy_status=cp?copyStatuses.get(cp.id):null;}}
  result.cafe_now=ctx.virtual_now;return {data,result};}
 if(name==='meepletable.games.get'){const g=c.find(data,'games',args.game_id||args.id);const copyStatuses=c.copyStatusesAt(data,ctx.virtual_now);const item={...c.derived(g,ctx.virtual_now,data),copies:data.copies.filter(x=>x.game_id===g.id).map(x=>{const cp=c.copy(x);cp.status=copyStatuses.get(x.id);cp.derived_status=cp.status;return cp;})};return {data,result:{id:g.id,item,cafe_now:ctx.virtual_now}};}
 checkTimes(name,args);
 // Staff clear a table once its session hold has run out (another
 // group's booked end + clearing grace, capped at closing or the
 // next booking; the signed-in group's own session at closing), so
 // an overdue session never blocks the table for good.
 c.expireSessions(ctx,data);
 let item;
 if(name==='meepletable.reservations.create'){
  checkText(args.note,'The note');
  const table=c.find(data,'tables',args.table_id);assertOwnGroupArg(data,args.group_id);const group=data.groups.find(g=>g.id===ownGroupId(data));
  const startMs=parseWhen(args.starts_at,'Reservation start');
  if(args.duration_minutes!==undefined&&(!Number.isFinite(args.duration_minutes)||args.duration_minutes<=0))c.fail('invalid_arguments','Reservation duration must be a positive number of minutes.');
  const rawEnds=args.ends_at||new Date(startMs+(args.duration_minutes||120)*60e3).toISOString();
  const {starts,ends}=validateBooking(ctx,args.starts_at,rawEnds);
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);checkTable(ctx,data,table,args.group_size,starts,ends,null);assertGroupFreeAt(ctx,data,starts,ends,null);assertOrganiser(args,group.organiser_person_id);
  item=c.create(ctx,data,'reservations','reservation',{group_id:group.id,organiser_person_id:group.organiser_person_id,table_id:table.id,game_id:game?game.id:null,group_size:args.group_size,status:'confirmed',starts_at:starts,ends_at:ends,table_ready_at:null,note:args.note||null});
  c.refreshTable(ctx,data,table);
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
  const game=gameId?c.find(data,'games',gameId):null;checkGameFit(game,size);checkTable(ctx,data,table,size,starts,ends,item.id);assertGroupFreeAt(ctx,data,starts,ends,item.id);
  if((game?game.id:null)!==item.game_id)releaseHolds(ctx,data,item.id);
  const oldTable=data.tables.find(t=>t.id===item.table_id);
  // Staff marked the old table ready for the old time: at a new table
  // or start the booking is not ready until they mark it again.
  if(table.id!==item.table_id||Date.parse(starts)!==Date.parse(item.starts_at))item.table_ready_at=null;
  Object.assign(item,{table_id:table.id,starts_at:starts,ends_at:ends,group_size:size,game_id:game?game.id:null});c.stamp(ctx,item,'updated');
  c.refreshTable(ctx,data,oldTable);c.refreshTable(ctx,data,table);
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'updated',recipient_person_id:c.organiserFor(data,item),title:'MeepleTable reservation updated',text:'Your reservation now runs '+c.fmt(starts)+' to '+c.fmt(ends)+' at '+table.name+'.'});
 }else if(name==='meepletable.reservations.cancel'){
  item=c.find(data,'reservations',args.reservation_id||args.id);assertOwn(data,item,'reservation');
  if(item.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can be cancelled.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');releaseHolds(ctx,data,item.id);
  c.refreshTable(ctx,data,data.tables.find(t=>t.id===item.table_id));
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'cancelled',recipient_person_id:c.organiserFor(data,item),title:'MeepleTable reservation cancelled',text:'Your reservation was cancelled and the table released.'});
 }else if(name==='meepletable.games.hold'){
  c.expireOffers(ctx,data);
  let cp=args.copy_id?c.find(data,'copies',args.copy_id):null;
  const game=args.game_id?c.find(data,'games',args.game_id):(cp?c.find(data,'games',cp.game_id):null);
  const res=args.reservation_id?c.find(data,'reservations',args.reservation_id):null;
  const held=res&&game?ownFreeHold(data,res.group_id,game.id,args.copy_id):null;
  if(!cp&&game)cp=data.copies.find(x=>held?x.id===held.copy_id:x.game_id===game.id&&x.status==='available');
  if(!cp)c.fail('invalid_state','No available copy to hold.');
  if(!held&&cp.status!=='available')c.fail('invalid_state','Copy is not available to hold.');
  if(res)assertOwn(data,res,'reservation');
  assertOwnGroupArg(data,args.group_id);
  if(res&&res.status!=='confirmed')c.fail('invalid_state','Holds require a confirmed reservation.');
  assertNotNoShow(ctx,res);
  checkGameFit(game,res?res.group_size:args.group_size);
  if(held){item=held;putHoldOnBooking(ctx,data,held,res);}
  else{cp.status='held';c.stamp(ctx,cp,'held');
   item=c.create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:res?res.id:null,group_id:args.group_id||(res?res.group_id:ownGroupId(data)),status:'active',held_at:ctx.virtual_now});}
  c.notify(ctx,data,{kind:'hold',target:item,resulting_status:'held',recipient_person_id:res?c.organiserFor(data,res):c.organiser(data,item.group_id),title:'MeepleTable game held',text:(game?game.title:'Your game')+' is held for your group at the counter.'});
 }else if(name==='meepletable.games.release_hold'){
  c.expireOffers(ctx,data);
  item=args.hold_id?c.find(data,'holds',args.hold_id):data.holds.find(h=>h.copy_id===args.copy_id&&h.status==='active');
  if(!item&&args.copy_id&&!data.holds.some(h=>h.copy_id===args.copy_id&&h.status==='active'))
   item=data.holds.filter(h=>h.copy_id===args.copy_id&&h.status==='released'&&h.group_id===ownGroupId(data)).pop();
  if(!item)c.fail('not_found','Active hold does not exist.');
  assertOwn(data,item,'hold');
  // Releasing a hold the café already released (its session ended
  // at closing, say) is not an error: the copy is already back on
  // the shelf, so the release simply reports the released hold.
  // expireSessions above has committed that ending, so this write
  // is not rolled back into reporting the hold active again.
  if(item.status==='released'){/* already released: idempotent */}
  else if(item.status!=='active')c.fail('not_found','Active hold does not exist.');
  else {
  // A copy in session is on the table, not on hold: releasing the hold
  // would strand it "in session" forever. It comes back when the
  // session ends.
  const heldCopy=data.copies.find(x=>x.id===item.copy_id);
  if(heldCopy&&heldCopy.status==='in_session')c.fail('invalid_state','That copy is in session at your table; it returns to the shelf when the session ends.');
  item.status='released';c.stamp(ctx,item,'released');c.reopenOffer(ctx,data,item);
  const cp=data.copies.find(x=>x.id===item.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}
  }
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
  // One group, one table: checking in while the group is already
  // seated elsewhere would seat it at two tables at once.
  if(ownActiveSession(data,res.id))
   c.fail('invalid_state','Your group is already seated at another table; please end that session before checking in here.');
  // Check-in must not seat a second group at a table an active session
  // still holds: one whose current end reaches into this session, or
  // one inside its clearing grace when this session starts at once.
  // A session whose hold has run out (booked end + grace, capped at
  // closing or at this booking's start) was cleared above and does
  // not block check-in, however long ago it was booked to end.
  if(data.sessions.some(s=>s.status==='active'&&s.reservation_id!==res.id&&c.sessionTableId(data,s)===res.table_id&&
    (overlap(sessionStart,res.ends_at,s.checked_in_at,s.ends_at)||(c.sessionHoldsTableAt(data,s,nowMs)&&Date.parse(sessionStart)<=nowMs))))
   c.fail('invalid_state','That table is still in use by a group that has not finished; please ask at the counter.');
  const sessionEndMs=Math.min(Date.parse(res.ends_at),Date.parse(sessionStart)+180*60e3);
  const sessionEnd=sessionEndMs===Date.parse(res.ends_at)?res.ends_at:formatLike(sessionEndMs,res.starts_at);
  res.status='checked_in';c.stamp(ctx,res,'checked_in');
  // Seated by reservation, the group is no longer waiting for a
  // table: its waitlist entry leaves with it, so the group never
  // waits while seated (an offered table it held is freed).
  c.expireOffers(ctx,data);
  // A copy of the reserved game the group already holds goes with it.
  const ownCopy=res.game_id&&!data.holds.some(h=>h.reservation_id===res.id&&h.status==='active')?ownFreeHold(data,res.group_id,res.game_id):null;
  if(ownCopy)putHoldOnBooking(ctx,data,ownCopy,res);
  let leftWaitlist=false;
  for(const entry of data.waitlist.filter(w=>w.group_id===res.group_id&&['waiting','offered'].includes(w.status))){
   entry.status='left';c.stamp(ctx,entry,'left');c.releaseOfferedCopy(ctx,data,entry);leftWaitlist=true;
   c.refreshTable(ctx,data,data.tables.find(t=>t.id===entry.offered_table_id));
  }
  const table=data.tables.find(t=>t.id===res.table_id);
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
  c.refreshTable(ctx,data,table);
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'checked_in',recipient_person_id:c.organiserFor(data,res),title:'MeepleTable session checked in',text:'You are checked in; your table is booked until '+c.fmt(item.ends_at)+'.'+(leftWaitlist?' Your group has been taken off the waitlist now that you are seated.':'')+(gameCopySetAside===false?' No copy of your reserved game was free to set aside, so please ask at the counter.':'')});
 }else if(name==='meepletable.sessions.extend'){
  item=c.find(data,'sessions',args.session_id||args.id);assertOwn(data,item,'session');
  if(item.status!=='active')c.fail('invalid_state','Only an active session can be extended.');
  const requestedMs=parseWhen(args.new_ends_at||args.ends_at||new Date(Date.parse(item.ends_at)+(args.extend_minutes||30)*60e3).toISOString(),'Session end');
  if(!(requestedMs>Date.parse(item.ends_at)))c.fail('invalid_arguments','Extension must move the end later.');
  // Sessions stay inside opening hours: an extension is capped at
  // that day's 11:00 PM closing, so it never runs past closing or
  // into the next day. A session already ending at closing cannot
  // be extended at all.
  const closingMs=c.closingMs(Date.parse(item.ends_at));
  const newEndMs=Math.min(requestedMs,closingMs);
  if(!(newEndMs>Date.parse(item.ends_at)))c.fail('invalid_state','The café closes at 11:00 PM, so this session cannot be extended past closing.');
  const newEnd=formatLike(newEndMs,item.ends_at);
  // An overdue session can be extended, but only to a time still ahead:
  // extending into the past would leave it overdue while reporting success.
  if(!(Date.parse(newEnd)>Date.parse(ctx.virtual_now)))c.fail('invalid_state','That extension would still end in the past; please extend further or end the session.');
  const sessionTable=item.table_id||(data.reservations.find(r=>r.id===item.reservation_id)||{}).table_id;
  // The next booking blocks only while it still holds the table: a
  // no-show released it, but a checked-in booking (or another active
  // session) on the table still conflicts.
  if(data.reservations.some(r=>r.id!==item.reservation_id&&r.table_id===sessionTable&&['confirmed','checked_in'].includes(r.status)&&!c.isNoShow(r,ctx.virtual_now)&&overlap(item.ends_at,newEnd,r.starts_at,r.ends_at))||
     data.sessions.some(s=>s.id!==item.id&&s.status==='active'&&c.sessionTableId(data,s)===sessionTable&&Date.parse(item.ends_at)<c.sessionHoldUntilMs(data,s)&&Date.parse(s.checked_in_at)<Date.parse(newEnd)))
   c.fail('invalid_state','Extension conflicts with the next reservation.');
  item.ends_at=newEnd;item.extensions=(item.extensions||0)+1;c.stamp(ctx,item,'extended');
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'extended',recipient_person_id:item.organiser_person_id||c.organiser(data,item.group_id),title:'MeepleTable session extended',text:'Your session now ends at '+c.fmt(newEnd)+'.'});
 }else if(name==='meepletable.sessions.end'){
  item=c.find(data,'sessions',args.session_id||args.id);assertOwn(data,item,'session');
  if(item.status!=='active')c.fail('invalid_state','Only an active session can end.');
  item.status='ended';item.ended_at=ctx.virtual_now;c.stamp(ctx,item,'ended');
  const res=data.reservations.find(r=>r.id===item.reservation_id);if(res&&res.status==='checked_in'){res.status='completed';c.stamp(ctx,res,'completed');}
  const endTableId=item.table_id||(res||{}).table_id;const table=data.tables.find(t=>t.id===endTableId);c.refreshTable(ctx,data,table);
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
   // A copy reported from the table is flagged for staff instead of
   // going back on the shelf with its incident still open.
   cp.status=data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')?'incident_flagged':'available';
   c.stamp(ctx,cp,cp.status);}
 }else if(name==='meepletable.waitlist.join'){
  c.expireOffers(ctx,data);
  assertOwnGroupArg(data,args.group_id);const group=data.groups.find(g=>g.id===ownGroupId(data));assertOrganiser(args,group.organiser_person_id);
  // A seated group is not waiting for a table.
  assertNotSeated(data,'join the waitlist');
  // One waiting entry per group: a second join would queue the same
  // group twice for the same tables.
  if(data.waitlist.some(w=>w.group_id===group.id&&['waiting','offered'].includes(w.status)))
   c.fail('invalid_state','Your group is already on the waitlist; leave that entry before joining again.');
  // The waitlist can only seat a group some table fits: the largest
  // table seats 8, so a larger party is refused here exactly as a
  // reservation for it would be.
  const maxCapacity=Math.max(...data.tables.map(t=>t.capacity));
  if(!Number.isInteger(args.group_size)||args.group_size<1)c.fail('invalid_arguments','Group size must be a whole number of people.');
  if(args.group_size>maxCapacity)c.fail('invalid_state','The largest table seats '+maxCapacity+', so a group of '+args.group_size+' cannot be seated; please split into smaller groups.');
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);
  item=c.create(ctx,data,'waitlist','waitlist',{group_id:group.id,organiser_person_id:group.organiser_person_id,group_size:args.group_size,game_id:game?game.id:null,status:'waiting',joined_at:ctx.virtual_now,desired_at:args.desired_at||ctx.virtual_now,offered_table_id:null,offered_hold_id:null,offer_expires_at:null});
 }else if(name==='meepletable.waitlist.leave'){
  c.expireOffers(ctx,data);
  item=c.find(data,'waitlist',args.waitlist_id||args.id);assertOwn(data,item,'waitlist entry');
  if(!['waiting','offered'].includes(item.status))c.fail('invalid_state','Waitlist entry cannot leave from '+item.status+'.');
  item.status='left';c.stamp(ctx,item,'left');c.releaseOfferedCopy(ctx,data,item);
  c.refreshTable(ctx,data,data.tables.find(t=>t.id===item.offered_table_id));
 }else if(name==='meepletable.waitlist.accept'){
  // Accepting an offer seats the group: the entry becomes seated and a
  // checked-in reservation with an active session starts at the offered
  // table, ending at the earlier of two hours, closing, or the next
  // booking on that table.
  c.expireOffers(ctx,data);
  item=c.find(data,'waitlist',args.waitlist_id||args.id);assertOwn(data,item,'waitlist entry');
  if(item.status!=='offered')c.fail('invalid_state','Only an offered waitlist entry can be accepted; this entry is '+item.status+'.');
  const table=item.offered_table_id?c.find(data,'tables',item.offered_table_id):null;
  if(!table)c.fail('invalid_state','That offer is for a game copy, not a table: the copy is held for your group, so reserve a table to play it, or leave the waitlist to give it back.');
  // Accepting seats the group at once: not while it is already
  // seated at another table.
  assertNotSeated(data,'accept a waitlist table');
  const nowMs=Date.parse(ctx.virtual_now);
  // Seating starts a session at once, so an active session on the
  // offered table blocks it exactly as it blocks a check-in.
  if(data.sessions.some(s=>s.status==='active'&&c.sessionTableId(data,s)===table.id&&c.sessionHoldsTableAt(data,s,nowMs)))
   c.fail('invalid_state','That table is still in use by a group that has not finished; please ask at the counter.');
  // Seating ends at the earlier of two hours, closing, or the next
  // booking on that table, so it never runs past 11:00 PM.
  const endMs=c.seatingEndMs(data,table,ctx.virtual_now);
  if(!(endMs>nowMs))c.fail('invalid_state',c.closingMs(nowMs)<=nowMs?'The café closes at 11:00 PM, so there is no table time left tonight.':'That table is booked again right away; please ask at the counter.');
  // Nor into time the group already has booked at another table.
  assertGroupFreeAt(ctx,data,ctx.virtual_now,formatLike(endMs,ctx.virtual_now),null);
  const endsAt=formatLike(endMs,ctx.virtual_now);
  item.status='seated';item.seated_at=ctx.virtual_now;c.stamp(ctx,item,'seated');
  const res=c.create(ctx,data,'reservations','reservation',{group_id:item.group_id,organiser_person_id:c.organiserFor(data,item),table_id:table.id,game_id:item.game_id||null,group_size:item.group_size,status:'checked_in',starts_at:ctx.virtual_now,ends_at:endsAt,table_ready_at:ctx.virtual_now,note:null});
  let gameCopySetAside=null;
  if(item.game_id){
   const held=ownFreeHold(data,item.group_id,item.game_id);
   const cp=held?data.copies.find(x=>x.id===held.copy_id):data.copies.find(x=>x.game_id===item.game_id&&x.status==='available');
   if(cp&&(cp.status==='held'||cp.status==='available')){cp.status='in_session';c.stamp(ctx,cp,'in_session');
    if(held){held.reservation_id=res.id;c.stamp(ctx,held,'seated');}
    else c.create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:res.id,group_id:item.group_id,status:'active',held_at:ctx.virtual_now});
    gameCopySetAside=true;}else gameCopySetAside=false;
  }
  const session=c.create(ctx,data,'sessions','session',{reservation_id:res.id,group_id:item.group_id,organiser_person_id:c.organiserFor(data,item),table_id:table.id,game_id:item.game_id||null,status:'active',checked_in_at:ctx.virtual_now,ends_at:endsAt,ended_at:null,extensions:0,game_copy_set_aside:gameCopySetAside});
  item.session_id=session.id;c.refreshTable(ctx,data,table);
  c.notify(ctx,data,{kind:'waitlist',target:item,resulting_status:'seated',recipient_person_id:c.organiserFor(data,item),title:'MeepleTable table claimed',text:'Your group is seated at '+table.name+'; your table is booked until '+c.fmt(endsAt)+'.'});
 }else if(name==='meepletable.incidents.report'){
  const cp=c.find(data,'copies',args.copy_id);assertOrganiser(args,data.owner_person_id);
  const kind=args.kind||'missing_pieces';
  if(!['missing_pieces','damage','worn_components'].includes(kind))
   c.fail('invalid_arguments','Problem kind must be missing_pieces, damage or worn_components.');
  // The group playing a copy may report that copy: it stays in session
  // at their table and is flagged for staff when the session ends. A
  // copy in session at another group's table is theirs to report.
  const ownSessionCopy=cp.status==='in_session'&&data.holds.some(h=>h.copy_id===cp.id&&h.status==='active'&&h.group_id===ownGroupId(data)&&
   data.sessions.some(s=>s.status==='active'&&s.reservation_id===h.reservation_id));
  if(cp.status==='in_session'&&!ownSessionCopy)c.fail('invalid_state','That copy is in session at a table; please tell the counter so staff can check it when the session ends.');
  const description=String(args.description||args.note||'').trim();
  if(!description)c.fail('invalid_arguments','Please describe what you noticed so staff can check the copy.');
  checkText(description,'The description');
  item=c.create(ctx,data,'incidents','incident',{copy_id:cp.id,game_id:cp.game_id,kind,description,status:'open',reported_at:ctx.virtual_now,resolved_at:null,organiser_person_id:data.owner_person_id});
  if(!ownSessionCopy)cp.status='incident_flagged';
  cp.condition_note=item.description;c.stamp(ctx,cp,'incident_flagged');
  c.notify(ctx,data,{kind:'incident',target:item,resulting_status:'open',recipient_person_id:item.organiser_person_id,title:'MeepleTable incident recorded',text:'Thanks for telling us: a '+item.kind.replace(/_/g,' ')+' report was recorded for the copy you flagged.'});
 }else if(name==='meepletable.incidents.resolve'){
  item=c.find(data,'incidents',args.incident_id||args.id);
  // A report filed by another group is theirs to resolve; seeded café
  // records name no reporter and stay resolvable at the counter.
  if(item.organiser_person_id&&item.organiser_person_id!==data.owner_person_id)
   c.fail('invalid_state','That incident belongs to another group and cannot be changed here.');
  if(item.status!=='open')c.fail('invalid_state','Only an open incident can be resolved.');
  item.status='resolved';item.resolved_at=ctx.virtual_now;c.stamp(ctx,item,'resolved');
  const cp=data.copies.find(x=>x.id===item.copy_id);
  if(cp&&cp.status==='incident_flagged'&&!data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')){
   cp.status=data.holds.some(h=>h.copy_id===cp.id&&h.status==='active')?'held':'available';
   cp.condition_note=null;c.stamp(ctx,cp,cp.status);}
  else if(cp&&cp.status==='in_session'&&!data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')){
   // Resolved while the copy is still at the table: it stays in
   // session and returns to the shelf at session end as usual.
   cp.condition_note=null;c.stamp(ctx,cp,'incident_resolved');}
 }else c.fail('unknown_tool','Unknown MeepleTable operation.');
 return {data,result:{id:item.id,item:c.copy(item),cafe_now:ctx.virtual_now}};
}
module.exports={handleTool};

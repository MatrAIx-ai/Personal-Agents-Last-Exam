'use strict';
const c=require('./common.cjs');
const overlap=(aS,aE,bS,bE)=>Date.parse(aS)<Date.parse(bE)&&Date.parse(bS)<Date.parse(aE);
function checkTable(data,table,groupSize,starts,ends,excludeId){
 if(table.capacity<groupSize)c.fail('invalid_state','Table is too small for the group.');
 if(data.reservations.some(r=>r.id!==excludeId&&r.table_id===table.id&&['confirmed','checked_in'].includes(r.status)&&overlap(starts,ends,r.starts_at,r.ends_at)))c.fail('invalid_state','Table is already reserved for that time.');
}
function checkGameFit(game,groupSize){if(game&&(groupSize<game.min_players||groupSize>game.max_players))c.fail('invalid_state','Game does not fit the group size.');}
function releaseHolds(ctx,data,reservationId){for(const h of data.holds.filter(h=>h.reservation_id===reservationId&&h.status==='active')){h.status='released';c.stamp(ctx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}}}
function handleTool(ctx,data,name,args={}){
 const reads={'meepletable.games.list':['games','acquired_at'],'meepletable.tables.list':['tables','created_at'],'meepletable.reservations.list':['reservations','starts_at'],'meepletable.waitlist.list':['waitlist','joined_at'],'meepletable.sessions.list':['sessions','checked_in_at']};
 if(reads[name])return {data,result:c.list(data,...reads[name],args,ctx.virtual_now)};
 if(name==='meepletable.games.get'){const g=c.find(data,'games',args.game_id||args.id);const item={...c.derived(g,ctx.virtual_now),copies:data.copies.filter(x=>x.game_id===g.id).map(x=>c.copy(x))};return {data,result:{id:g.id,item}};}
 let item;
 if(name==='meepletable.reservations.create'){
  const table=c.find(data,'tables',args.table_id);const group=args.group_id?c.find(data,'groups',args.group_id):data.groups[0];
  const starts=args.starts_at,ends=args.ends_at||new Date(Date.parse(starts)+(args.duration_minutes||120)*60e3).toISOString();
  if(!(Date.parse(starts)<Date.parse(ends)))c.fail('invalid_arguments','Reservation end must be after start.');
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);checkTable(data,table,args.group_size,starts,ends,null);
  item=c.create(ctx,data,'reservations','reservation',{group_id:group.id,organiser_person_id:args.organiser_person_id||group.organiser_person_id,table_id:table.id,game_id:game?game.id:null,group_size:args.group_size,status:'confirmed',starts_at:starts,ends_at:ends,table_ready_at:null,note:args.note||null});
  table.status='reserved';c.stamp(ctx,table,'reserved');
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'confirmed',recipient_person_id:item.organiser_person_id,title:'MeepleTable reservation confirmed',text:'Reservation '+item.id+' for '+args.group_size+' at '+table.name+' from '+starts+' to '+ends+'.'});
 }else if(name==='meepletable.reservations.update'){
  item=c.find(data,'reservations',args.reservation_id||args.id);
  if(item.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can be updated.');
  const table=args.table_id?c.find(data,'tables',args.table_id):c.find(data,'tables',item.table_id);
  const starts=args.starts_at||item.starts_at,ends=args.ends_at||item.ends_at,size=args.group_size||item.group_size;
  const game=(args.game_id||item.game_id)?c.find(data,'games',args.game_id||item.game_id):null;checkGameFit(game,size);checkTable(data,table,size,starts,ends,item.id);
  Object.assign(item,{table_id:table.id,starts_at:starts,ends_at:ends,group_size:size,game_id:game?game.id:null});c.stamp(ctx,item,'updated');
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'updated',recipient_person_id:item.organiser_person_id,title:'MeepleTable reservation updated',text:'Reservation '+item.id+' now runs '+starts+' to '+ends+' at '+table.name+'.'});
 }else if(name==='meepletable.reservations.cancel'){
  item=c.find(data,'reservations',args.reservation_id||args.id);
  if(item.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can be cancelled.');
  item.status='cancelled';c.stamp(ctx,item,'cancelled');releaseHolds(ctx,data,item.id);
  const table=data.tables.find(t=>t.id===item.table_id);if(table&&table.status==='reserved'){table.status='free';c.stamp(ctx,table,'free');}
  c.notify(ctx,data,{kind:'reservation',target:item,resulting_status:'cancelled',recipient_person_id:item.organiser_person_id,title:'MeepleTable reservation cancelled',text:'Reservation '+item.id+' was cancelled and the table released.'});
 }else if(name==='meepletable.games.hold'){
  let cp=args.copy_id?c.find(data,'copies',args.copy_id):null;
  const game=args.game_id?c.find(data,'games',args.game_id):(cp?c.find(data,'games',cp.game_id):null);
  if(!cp&&game)cp=data.copies.find(x=>x.game_id===game.id&&x.status==='available');
  if(!cp)c.fail('invalid_state','No available copy to hold.');
  if(cp.status!=='available')c.fail('invalid_state','Copy is not available to hold.');
  const res=args.reservation_id?c.find(data,'reservations',args.reservation_id):null;
  if(res&&res.status!=='confirmed')c.fail('invalid_state','Holds require a confirmed reservation.');
  checkGameFit(game,res?res.group_size:args.group_size);
  cp.status='held';c.stamp(ctx,cp,'held');
  item=c.create(ctx,data,'holds','hold',{copy_id:cp.id,game_id:cp.game_id,reservation_id:res?res.id:null,group_id:args.group_id||(res?res.group_id:null),status:'active',held_at:ctx.virtual_now});
  c.notify(ctx,data,{kind:'hold',target:item,resulting_status:'held',recipient_person_id:res?res.organiser_person_id:c.organiser(data,item.group_id),title:'MeepleTable game held',text:'Copy '+cp.id+' of '+(game?game.title:cp.game_id)+' is held for your group.'});
 }else if(name==='meepletable.games.release_hold'){
  item=args.hold_id?c.find(data,'holds',args.hold_id):data.holds.find(h=>h.copy_id===args.copy_id&&h.status==='active');
  if(!item||item.status!=='active')c.fail('not_found','Active hold does not exist.');
  item.status='released';c.stamp(ctx,item,'released');
  const cp=data.copies.find(x=>x.id===item.copy_id);if(cp&&cp.status==='held'){cp.status='available';c.stamp(ctx,cp,'available');}
 }else if(name==='meepletable.sessions.check_in'){
  const res=c.find(data,'reservations',args.reservation_id||args.id);
  if(res.status!=='confirmed')c.fail('invalid_state','Only a confirmed reservation can check in.');
  res.status='checked_in';c.stamp(ctx,res,'checked_in');
  const table=data.tables.find(t=>t.id===res.table_id);if(table){table.status='occupied';c.stamp(ctx,table,'occupied');}
  for(const h of data.holds.filter(h=>h.reservation_id===res.id&&h.status==='active')){const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='held'){cp.status='in_session';c.stamp(ctx,cp,'in_session');}}
  item=c.create(ctx,data,'sessions','session',{reservation_id:res.id,group_id:res.group_id,organiser_person_id:res.organiser_person_id,table_id:res.table_id,game_id:res.game_id,status:'active',checked_in_at:ctx.virtual_now,ends_at:res.ends_at,ended_at:null,extensions:0});
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'checked_in',recipient_person_id:res.organiser_person_id,title:'MeepleTable session checked in',text:'Session '+item.id+' checked in; booked until '+item.ends_at+'.'});
 }else if(name==='meepletable.sessions.extend'){
  item=c.find(data,'sessions',args.session_id||args.id);
  if(item.status!=='active')c.fail('invalid_state','Only an active session can be extended.');
  const newEnd=args.new_ends_at||args.ends_at||new Date(Date.parse(item.ends_at)+(args.extend_minutes||30)*60e3).toISOString();
  if(!(Date.parse(newEnd)>Date.parse(item.ends_at)))c.fail('invalid_arguments','Extension must move the end later.');
  if(data.reservations.some(r=>r.id!==item.reservation_id&&r.table_id===item.table_id&&r.status==='confirmed'&&overlap(item.ends_at,newEnd,r.starts_at,r.ends_at)))c.fail('invalid_state','Extension conflicts with the next reservation.');
  item.ends_at=newEnd;item.extensions=(item.extensions||0)+1;c.stamp(ctx,item,'extended');
  c.notify(ctx,data,{kind:'session',target:item,resulting_status:'extended',recipient_person_id:item.organiser_person_id||c.organiser(data,item.group_id),title:'MeepleTable session extended',text:'Session '+item.id+' now ends at '+newEnd+'.'});
 }else if(name==='meepletable.sessions.end'){
  item=c.find(data,'sessions',args.session_id||args.id);
  if(item.status!=='active')c.fail('invalid_state','Only an active session can end.');
  item.status='ended';item.ended_at=ctx.virtual_now;c.stamp(ctx,item,'ended');
  const res=data.reservations.find(r=>r.id===item.reservation_id);if(res&&res.status==='checked_in'){res.status='completed';c.stamp(ctx,res,'completed');}
  const table=data.tables.find(t=>t.id===item.table_id);if(table){table.status='free';c.stamp(ctx,table,'free');}
  for(const h of data.holds.filter(h=>h.reservation_id===item.reservation_id&&h.status==='active')){h.status='released';c.stamp(ctx,h,'released');const cp=data.copies.find(x=>x.id===h.copy_id);if(cp&&cp.status==='in_session'){cp.status='available';c.stamp(ctx,cp,'available');}}
 }else if(name==='meepletable.waitlist.join'){
  const group=args.group_id?c.find(data,'groups',args.group_id):data.groups[0];
  const game=args.game_id?c.find(data,'games',args.game_id):null;checkGameFit(game,args.group_size);
  item=c.create(ctx,data,'waitlist','waitlist',{group_id:group.id,organiser_person_id:args.organiser_person_id||group.organiser_person_id,group_size:args.group_size,game_id:game?game.id:null,status:'waiting',joined_at:ctx.virtual_now,desired_at:args.desired_at||ctx.virtual_now,offered_table_id:null,offer_expires_at:null});
 }else if(name==='meepletable.waitlist.leave'){
  item=c.find(data,'waitlist',args.waitlist_id||args.id);
  if(!['waiting','offered'].includes(item.status))c.fail('invalid_state','Waitlist entry cannot leave from '+item.status+'.');
  item.status='left';c.stamp(ctx,item,'left');
 }else if(name==='meepletable.incidents.report'){
  const cp=c.find(data,'copies',args.copy_id);
  item=c.create(ctx,data,'incidents','incident',{copy_id:cp.id,game_id:cp.game_id,kind:args.kind||'missing_pieces',description:args.description||args.note||null,status:'open',reported_at:ctx.virtual_now,resolved_at:null,organiser_person_id:args.organiser_person_id||data.owner_person_id});
  cp.status='incident_flagged';cp.condition_note=item.description;c.stamp(ctx,cp,'incident_flagged');
  c.notify(ctx,data,{kind:'incident',target:item,resulting_status:'open',recipient_person_id:item.organiser_person_id,title:'MeepleTable incident recorded',text:'Incident '+item.id+' ('+item.kind+') recorded for copy '+cp.id+'.'});
 }else if(name==='meepletable.incidents.resolve'){
  item=c.find(data,'incidents',args.incident_id||args.id);
  if(item.status!=='open')c.fail('invalid_state','Only an open incident can be resolved.');
  item.status='resolved';item.resolved_at=ctx.virtual_now;c.stamp(ctx,item,'resolved');
  const cp=data.copies.find(x=>x.id===item.copy_id);
  if(cp&&cp.status==='incident_flagged'&&!data.incidents.some(i=>i.copy_id===cp.id&&i.status==='open')){cp.status='available';cp.condition_note=null;c.stamp(ctx,cp,'available');}
 }else c.fail('unknown_tool','Unknown MeepleTable operation.');
 return {data,result:{id:item.id,item:c.copy(item)}};
}
module.exports={handleTool};

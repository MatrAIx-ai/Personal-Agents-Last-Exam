'use strict';
const {check,index,position,find,gear} = require('./model.cjs');

// Keep the last *earned* tick below cap. Starting to spend from full resets
// the clock even when the account was idle for days.
function energy(a,rules,at) {
  const c = a.counters;
  const ms = rules.interval_seconds*1000;
  const start = Date.parse(c.stamina_updated_at);
  const ticks = Math.floor((Date.parse(at)-start)/ms);
  const stamina = Math.min(rules.cap,c.stamina+ticks);
  return {stamina,stamina_updated_at:stamina===rules.cap ? at : new Date(start+ticks*ms).toISOString()};
}
function offer(a,rules,at) {
  const fields = new Intl.DateTimeFormat('en-US',{timeZone:a.timezone,year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(new Date(at));
  const {year,month,day} = Object.fromEntries(fields.map(x=>[x.type,x.value]));
  const today = [year,month,day].join('-');
  const count = today===a.counters.purchase_day ? a.counters.purchases : 0;
  return {today,count,price:rules.refill_price*2**count};
}
// The empty-crate offer expires on the first earned point. Project it on
// reads and materialize the same decision on the next successful action.
function activeOffer(a,stamina) {
  return a.dialog?.kind==='energy' && stamina>0 ? null : a.dialog;
}
function view(a,r,at) {
  const {stamina,stamina_updated_at} = energy(a,r,at);
  return {board:a.board,selected:a.selected,dialog:activeOffer(a,stamina),notice:a.notices.at(-1),
    stamina,cap:r.cap,coins:a.counters.coins,diamonds:a.counters.diamonds,
    next_refill:stamina===r.cap ? null : new Date(Date.parse(stamina_updated_at)+r.interval_seconds*1000).toISOString(),
    virtual_now:at,timezone:a.timezone,top_level:r.top_level,crate_cost:r.crate_cost};
}
function remove(a,tile) {
  a.board.cells.splice(a.board.cells.indexOf(tile),1);
}
const ordered = a => a.board.cells.slice().sort((x,y)=>index(x)-index(y));
const matches = (x,y) => x.kind==='item' && y.kind==='item' && x.chain===y.chain && x.level===y.level;
function move(a,r,{from,to}) {
  const src = find(a,from), dst = find(a,to);
  check(src && index(from)!==index(to),'invalid_move','Drag an occupied cell to a different cell.');
  check(src.item.kind!=='locked' && dst?.item.kind!=='locked','locked','Unlock this bubble before moving.');
  check(src.item.level!==r.top_level && dst?.item.level!==r.top_level,'top_level','Top-level equipment stays in place.');
  const before = {from_item:src.item,to_item:dst?.item || null};
  let result;
  if (!dst) {
    Object.assign(src,to);
    result = 'moved';
  } else if (matches(src.item,dst.item)) {
    remove(a,src);
    dst.item = gear(dst.item.chain,dst.item.level+1);
    result = 'merged';
  } else {
    [src.item,dst.item] = [dst.item,src.item];
    result = 'swapped';
  }
  a.selected = to;
  a.board.cells = ordered(a);
  return {result,before,item_after:find(a,to).item};
}
function firstPair(a,r) {
  const tiles = ordered(a).filter(x=>x.item.kind==='item' && x.item.level<r.top_level);
  for (const src of tiles) {
    const dst = tiles.find(x=>x!==src && matches(x.item,src.item));
    if (dst) return {from:position(index(src)),to:position(index(dst))};
  }
}
function drop(a,r) {
  const n = Array.from({length:63},(_,i)=>i).find(i=>!find(a,position(i)));
  check(n!==undefined,'board_full','No free cell. Merge or collect first.');
  const item = a.drops[a.cursor++ % a.drops.length];
  a.counters.stamina -= r.crate_cost;
  a.selected = position(n);
  a.board.cells.push({...a.selected,item});
  a.board.cells = ordered(a);
  return {result:'dropped',item_after:item,detail:{cell:a.selected}};
}
function respond(a,r,at,button) {
  const d = a.dialog, c = a.counters;
  check(d,'no_dialog','No offer is open.');
  const isEnergy = d.kind==='energy';
  const detail = {quote:d.price,cell:d.cell};
  if (button===(isEnergy?'close':'skip')) {
    a.dialog = null;
    return {result:isEnergy?'closed':'skipped',detail};
  }
  check(button===(isEnergy?'buy':'unlock'),'wrong_button','Choose one of the displayed buttons.');
  if (isEnergy) {
    const {today,price,count} = offer(a,r,at);
    if (d.price!==price) {
      a.dialog = {...d,price};
      return {result:'price_changed',detail:{...detail,new_quote:price}};
    }
    c.purchase_day = today;
    c.purchases = count+1;
    c.stamina = r.cap;
    c.stamina_updated_at = at;
  } else {
    const tile = find(a,d.cell);
    tile.item = {...tile.item,kind:'item'};
  }
  check(c.diamonds>=d.price,'insufficient_diamonds','Not enough diamonds.');
  c.diamonds -= d.price;
  a.dialog = null;
  return {result:isEnergy?'purchased':'unlocked',detail:{...detail,spent:d.price},
    item_after:isEnergy?null:find(a,d.cell).item};
}
function play(a,r,at,op,args) {
  if (op==='dialog.respond') return respond(a,r,at,args.button);
  check(!a.dialog,'dialog_open','Respond to the open offer first.');
  if (op==='board.move') return move(a,r,args);
  if (op==='crate.tap') {
    if (a.counters.stamina) return drop(a,r);
    a.dialog = {kind:'energy',price:offer(a,r,at).price,cell:null};
    return {result:'dialog_opened',detail:{quote:a.dialog.price}};
  }
  check(op==='item.activate','invalid_arguments','Unknown operation.');
  const tile = find(a,args.cell);
  check(tile,'empty_cell','Select an item.');
  a.selected = args.cell;
  const {kind,value} = tile.item;
  if (kind==='locked') {
    a.dialog = {kind:'unlock',price:r.unlock_price,cell:args.cell};
    return {result:'dialog_opened',detail:{quote:r.unlock_price}};
  }
  if (args.taps===1 || kind==='item') return {result:'selected'};
  const c = a.counters;
  if (kind==='coin') c.coins += value;
  else {
    check(c.stamina<r.cap,'at_cap','Stamina is full. Use the crate before collecting this reward.');
    c.stamina = Math.min(r.cap,c.stamina+value);
    if (c.stamina===r.cap) c.stamina_updated_at = at;
  }
  remove(a,tile);
  a.selected = null;
  return {result:kind==='coin'?'collected':'stamina_added',detail:{collected:tile.item}};
}

function activity(a,at,actor,device,id,actions,spent,merges) {
  let s = a.activity.at(-1);
  if (!s || s.device!==device || s.actor!==actor || Date.parse(at)-Date.parse(s.end)>=600000) {
    check(!a.activity.some(row=>row.session_id===id),'duplicate_session','Use a new session identifier.');
    s = {session_id:id,actor,device,start:at,end:at,stamina_spent:0,merges:0,actions:0};
    a.activity.push(s);
  }
  s.end = at;
  s.actions += actions;
  s.stamina_spent += spent;
  s.merges += merges;
  return s.session_id;
}
function append(a,at,actor,device,operation,args,request_id,session_id,out,core_version=null) {
  const seq = a.event_log.length+1;
  const {result,detail={},before={},item_after=null} = out;
  const flags = {diamonds_spent:!!detail.spent,crate_at_zero:operation==='crate.tap' && result==='dialog_opened',
    stamina_bubble_used:detail.collected?.kind==='bubble'};
  const row = {seq,at,account_id:a.account_id,event_key:a.event_key,actor,device,operation,
    args:{...args,...before},result,request_id,session_id,flags,item_after,detail,state_version:seq,core_version};
  a.event_log.push(row);
  return row;
}
function handleTool(ctx,data,name,input) {
  const {accounts:[a],rules:r} = data, at = ctx.virtual_now;
  if (name==='tumblebar.state.get') return {data,result:view(a,r,at)};
  if (name==='tumblebar.activity.list') return {data,result:{activity:a.activity}};
  if (name==='tumblebar.notices.list') return {data,result:{notices:a.notices}};
  const {expected_version,request_id,...args} = input;
  const op = name.slice('tumblebar.'.length);
  Object.assign(a.counters,energy(a,r,at));
  a.dialog = activeOffer(a,a.counters.stamina);
  const out = play(a,r,at,op,args);
  const id = activity(a,at,'agent','desktop','desktop-'+(a.activity.length+1)+'-'+(a.event_log.length+1),1,
    Number(out.result==='dropped'),Number(out.result==='merged'));
  const receipt = append(a,at,'agent','desktop',op,args,request_id,id,out,
    {epoch:expected_version.epoch,revision:expected_version.revision+1});
  return {data,result:{result:out.result,receipt,...view(a,r,at)}};
}

// Core serializes the event and deduplicates its envelope before this hook.
// The working copy projects elapsed energy only if play actually takes place.
function phone(a,r,at,p,eventId) {
  const scratch = {...a,counters:{...a.counters,...energy(a,r,at)}};
  scratch.dialog = activeOffer(a,scratch.counters.stamina);
  const actions = [];
  let taps = 0, merges = 0, reason = 'limit';
  if (a.event_key!==p.event_key) reason = 'event_changed';
  else if (scratch.dialog) reason = 'dialog_open';
  else {
    while (taps<p.max_taps) {
      if (!scratch.counters.stamina) { reason = 'no_stamina'; break; }
      if (scratch.board.cells.length===63) { reason = 'board_full'; break; }
      actions.push(drop(scratch,r));
      taps++;
    }
    while (merges<p.max_merges) {
      const pair = firstPair(scratch,r);
      if (!pair) { if (reason==='limit') reason='no_pair'; break; }
      actions.push({...pair,...move(scratch,r,pair)});
      merges++;
    }
  }
  let session = null;
  if (actions.length) {
    Object.assign(a,scratch);
    session = activity(a,at,'user',p.device,p.session_id,actions.length,taps,merges);
  }
  const detail = {event_id:eventId,crate_taps:taps,merges,reason,actions};
  append(a,at,'user',p.device,'session.record',p,eventId,session,
    {result:session?'recorded':'skipped',detail});
}
function applyEvent(ctx,data,event) {
  const {accounts:[a],rules:r} = data;
  const {at,payload:p,event_id:id,operation} = event;
  check(ctx.role==='infra' && at===ctx.virtual_now && p.account_id===a.account_id,'invalid_event','Wrong caller, time or account.');
  if (operation==='tumblebar.session.record') phone(a,r,at,p,id);
  else {
    check(operation==='tumblebar.event.switch','invalid_event','Unknown event.');
    const {event_key,title,board,drops,cursor} = a;
    a.archive.push({event_key,title,board,drops,cursor,ended_at:at});
    Object.assign(a.counters,energy(a,r,at));
    Object.assign(a,{event_key:p.event_key,title:p.title,board:p.board,drops:p.drops,cursor:0,dialog:null,selected:null});
    a.notices.push({event_key:p.event_key,title:p.title,at});
    append(a,at,'infra','system','event.switch',{event_key:p.event_key},id,null,
      {result:'switched',detail:{event_id:id,previous:event_key}});
  }
  return data;
}
module.exports = {handleTool,applyEvent,firstPair,energy};

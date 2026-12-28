import {el} from '/shared/client.js';
const $ = id => document.getElementById(id);
const modal = document.querySelector('dialog');
const board = $('board');
let csrf, allowed, state, busy=false, pending, moving=false, drag, tap, ignoreClick=false;
const same = (a,b) => a && b && a.row===b.row && a.col===b.col;
const cell = tile => ({row:+tile.dataset.row,col:+tile.dataset.col});
const tileAt = p => p && board.querySelector('[data-row="'+p.row+'"][data-col="'+p.col+'"]');
const can = name => allowed.has('tumblebar.'+name);
function status(text,error=false) {
  $('status').textContent=text;
  $('status').classList.toggle('error',error);
  $('warning').textContent=error ? text : '';
}
async function request(url,body) {
  const options=body ? {method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},
    body:JSON.stringify(body)} : {};
  const response=await fetch(url,options).catch(()=>{
    throw Error('Could not reach the game.'+(pending?'':' Press Refresh to reconnect.'));
  });
  const data=await response.json();
  if (!response.ok) throw Error(data.error || 'Host unavailable.');
  return data;
}
const call = (op,args={}) => request('/api/call',{name:'tumblebar.'+op,arguments:args});
const asset = item => '/'+(item.chain ? item.chain.replaceAll(' ','-')+'-'+item.level : item.kind)+'.jpg';
const names={'rowing machine':'Rower','jump rope':'Rope','yoga mat':'Mat',dumbbell:'Dumbbell',
  treadmill:'Treadmill',kettlebell:'Kettlebell',bubble:'Bubble',coin:'Coins',drink:'Drink'};
const devices={phone:'Phone',desktop:'Computer',tablet:'Tablet'};
const messages={selected:'Item selected.',merged:'Equipment merged.',moved:'Item moved.',swapped:'Items swapped.',
  dropped:'New item dropped.',collected:'Coins collected.',stamina_added:'Stamina added.',dialog_opened:'Choose an option.',
  skipped:'Unlock skipped.',closed:'Offer closed.',purchased:'Stamina purchased.',unlocked:'Item unlocked.',
  price_changed:'Price changed. Confirm the new price.'};
const button = (label,onclick) => el('button',{onclick},label);
const day = at => new Date(at).toLocaleDateString('en-US',{timeZone:state.timezone});
const format = at => new Date(at).toLocaleString('en-US',{timeZone:state.timezone,dateStyle:'medium',timeStyle:'medium'});
function render(s,activity,notices) {
  const focused=document.activeElement.closest('.tile');
  const focus=focused && cell(focused);
  state=s;
  moving=false;
  $('meters').replaceChildren(...[['Stamina',s.stamina+' / '+s.cap],['Coins',s.coins],['Diamonds',s.diamonds]]
    .map(([label,value])=>el('output',{'aria-label':label+' '+value},label,el('b',{},value))));
  $('event').textContent=s.notice.title;
  $('tick').textContent=s.next_refill ? 'Next +1 · '+format(s.next_refill) : 'Stamina full';
  const axis = value => el('span',{class:'axis','aria-hidden':'true'},value);
  board.replaceChildren(axis(''),...Array.from({length:9},(_,i)=>axis(i+1)));
  for (let row=1;row<=7;row++) {
    board.append(axis(row));
    for (let col=1;col<=9;col++) {
      const pos={row,col};
      const item=s.board.cells.find(x=>same(x,pos))?.item;
      const label=item ? (item.kind==='locked'?'Lock · ':'')+item.name : 'Empty';
      const category=!item?'empty':item.kind==='item'?'filled':item.kind==='locked'?'filled locked':'filled reward';
      const tile=el('button',{class:'tile '+category,'data-row':row,'data-col':col,
        'aria-label':label.replace(' Lv',', level ')+', row '+row+', column '+col,
        'aria-pressed':String(!!same(pos,s.selected))});
      if (item) {
        tile.title=label;
        const descriptor=item.level?'Lv'+item.level:'+'+item.value;
        tile.append(el('img',{src:asset(item),alt:'',draggable:'false'}),
          el('span',{},el('b',{},names[item.chain || item.kind]+' '),descriptor));
        if (item.kind==='locked') tile.append(el('strong',{},'Lock'));
      }
      board.append(tile);
    }
  }
  const selected=s.board.cells.find(x=>same(x,s.selected));
  $('selected').textContent=selected ? selected.item.name+' · '+selected.row+', '+selected.col : 'Select a tile to inspect it.';
  $('move').hidden=!selected || !can('board.move');
  $('move').textContent='Move to…';
  $('collect').hidden=!selected?.item.value || !can('item.activate');
  $('crate').disabled=!can('crate.tap');
  $('activity').replaceChildren(...activity.slice().reverse().map(x=>{
    const device=Object.hasOwn(devices,x.device)?devices[x.device]:x.device;
    const title=(x.actor==='agent'?'Assistant':'You')+' · '+device;
    const end=new Date(x.end).toLocaleTimeString('en-US',{timeZone:state.timezone,timeStyle:'medium'});
    const time=format(x.start)+' – '+(day(x.start)===day(x.end)?end:format(x.end));
    const count=x.stamina_spent+' stamina spent · '+x.merges+(x.merges===1?' merge':' merges');
    return el('div',{role:'listitem','aria-label':[title,time,count].join(', ')},el('strong',{},title),el('time',{},time),count);
  }));
  if (!activity.length) $('activity').textContent='No play yet.';
  $('notices').replaceChildren(...notices.slice().reverse().map(n=>el('div',{},n.title,el('time',{},format(n.at)))));
  if (s.dialog) showOffer(s);
  else if (modal.open) modal.close();
  if (focus && !modal.open) tileAt(focus)?.focus({preventScroll:true});
}
// Keep a repeated crate/lock tap outside the paid target even after the
// settling interval. A new quote always needs a new, unheld activation.
let origin,releaseTimer,settling=false,earlyPointer;
document.addEventListener('click',e=>{
  if (!modal.open) origin=e.detail ? {x:e.clientX,y:e.clientY} : null;
},true);
document.addEventListener('keydown',e=>{
  if (['Enter',' ','Escape'].includes(e.key) && (e.repeat || (modal.open && settling))) {
    e.preventDefault();
  }
},true);
modal.addEventListener('pointerdown',()=>{earlyPointer=settling;},true);
modal.addEventListener('click',e=>{
  if (settling || (e.detail && earlyPointer)) e.stopImmediatePropagation();
},true);
function showOffer(s) {
  const energy=s.dialog.kind==='energy';
  $('prompt').textContent=energy?'Not enough stamina':'Locked bubble';
  $('price').textContent=(energy?'Refill to '+s.cap+' stamina':'Unlock this item')+' for '+s.dialog.price+' diamonds?';
  const respond=choice=>()=>write('dialog.respond',{button:choice});
  const dismiss=button(energy?'Close':'Skip',respond(energy?'close':'skip'));
  const pay=button(energy?'Buy stamina':'Unlock for diamonds',respond(energy?'buy':'unlock'));
  clearTimeout(releaseTimer);
  settling=true;
  dismiss.setAttribute('aria-disabled','true');
  pay.disabled=$('reload').disabled=true;
  $('options').replaceChildren(dismiss,pay);
  $('options').classList.remove('reverse');
  modal.style.translate='';
  if (!modal.open) modal.showModal();
  dismiss.focus({preventScroll:true});
  const r=pay.getBoundingClientRect();
  if (origin && origin.x>=r.left-24 && origin.x<=r.right+24 &&
      origin.y>=r.top-24 && origin.y<=r.bottom+24) {
    const box=modal.getBoundingClientRect();
    const offset=r.bottom-origin.y+32;
    const down=origin.y-r.top+32;
    // On short landscape screens keep every action within the viewport.
    if (box.top>offset) modal.style.translate='0 -'+offset+'px';
    else if (innerHeight-box.bottom>down) modal.style.translate='0 '+down+'px';
    else $('options').classList.add('reverse');
  }
  releaseTimer=setTimeout(()=>{
    settling=false;
    dismiss.removeAttribute('aria-disabled');
    pay.disabled=$('reload').disabled=false;
  },550);
}
async function refresh() {
  for (let i=0;i<3;i++) {
    const s=await call('state.get');
    if (s.status!=='ok') throw Error(s.message || s.status);
    const rows=[];
    for (const [op,key] of [['activity.list','activity'],['notices.list','notices']]) {
      if (!can(op)) {rows.push([]);continue;}
      const r=await call(op);
      if (r.status!=='ok') throw Error(r.message || r.status);
      if (s.version.epoch!==r.version.epoch || s.version.revision!==r.version.revision) break;
      rows.push(r[key]);
    }
    if (rows.length===2) return render(s,...rows);
  }
  throw Error('Board changed during refresh. Refresh again.');
}
function cancelTap() { clearTimeout(tap?.timer);tap=null; }
async function run(action) {
  if (busy) return;
  cancelTap();
  busy=true;
  board.setAttribute('aria-busy','true');
  try { await action(); }
  catch (error) {
    const reason=error.message.trim().replace(/([^.!?])$/,'$1.');
    status(reason+(pending?' Press Retry request.':''),true);
  }
  finally {
    busy=false;
    board.setAttribute('aria-busy','false');
    $('retry').hidden=$('retryDialog').hidden=!pending;
  }
}
async function send() {
  const r=await call(pending.op,pending.args);
  pending=null;
  if (r.status!=='committed') {
    status(r.status==='stale_version'?'Board changed. Refresh before trying again.':r.message || r.status,true);
    return;
  }
  await refresh();
  status(messages[r.result] || 'Board updated.',r.result==='price_changed');
}
function write(op,args={}) {
  if (!state || busy) return;
  if (pending) return status('Retry the pending request first.',true);
  if (!can(op)) return status('This action is unavailable in this profile.',true);
  pending={op,args:{...args,expected_version:state.version,request_id:crypto.randomUUID()}};
  return run(send);
}
$('refresh').onclick=$('reload').onclick=()=>run(async()=>{await refresh();status(pending?'Retry the pending request.':'Board refreshed.');});
$('retry').onclick=$('retryDialog').onclick=()=>run(send);
$('crate').onclick=()=>write('crate.tap');
$('move').onclick=()=>{
  moving=!moving;
  $('move').textContent=moving?'Cancel move':'Move to…';
  status(moving?'Select the destination.':'Move cancelled.');
  tileAt(state.selected)?.focus();
};
$('collect').onclick=()=>write('item.activate',{cell:state.selected,taps:2});
modal.oncancel=e=>{e.preventDefault();if (!settling) write('dialog.respond',{button:state.dialog.kind==='energy'?'close':'skip'});};
board.onpointerdown=e=>{
  const tile=e.target.closest('.tile.filled');
  ignoreClick=false;
  if (!tile || busy || moving || e.button!==0 || !e.isPrimary) return;
  // Only a previously selected tile is a touch drag handle. Other swipes scroll.
  if (e.pointerType==='touch' && tile.getAttribute('aria-pressed')!=='true') return;
  if (!same(tap?.pos,cell(tile))) cancelTap();
  drag={tile,id:e.pointerId,x:e.clientX,y:e.clientY};
  tile.setPointerCapture(e.pointerId);
};
const target=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('.tile');
board.onpointermove=e=>{
  if (!drag || drag.id!==e.pointerId || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5) return;
  drag.tile.classList.add('dragging');
  board.querySelector('.over')?.classList.remove('over');
  target(e)?.classList.add('over');
};
board.onpointercancel=()=>{
  drag?.tile.classList.remove('dragging');
  board.querySelector('.over')?.classList.remove('over');
  drag=null;
};
board.onpointerup=e=>{
  if (!drag || drag.id!==e.pointerId) return;
  const {tile:src,x:startX,y:startY}=drag,dst=target(e);
  board.onpointercancel();
  if (dst && src!==dst && (e.pointerType!=='touch' || Math.hypot(e.clientX-startX,e.clientY-startY)>=12)) {
    ignoreClick=true;
    write('board.move',{from:cell(src),to:cell(dst)});
  }
};
board.onclick=e=>{
  const tile=e.target.closest('.tile');
  if (ignoreClick && e.detail) {ignoreClick=false;return;}
  if (!tile || busy) return;
  const pos=cell(tile);
  if (moving) return write('board.move',{from:state.selected,to:pos});
  if (tile.classList.contains('empty')) return status('Empty cell · '+pos.row+', '+pos.col);
  const activate=taps=>write('item.activate',{cell:pos,taps});
  if (!e.detail || !tile.classList.contains('reward')) return activate(1);
  if (same(pos,tap?.pos)) return activate(2);
  cancelTap();
  tap={pos,timer:setTimeout(()=>activate(1),320)};
};
let loadingCredits=false;
document.querySelector('details').ontoggle=async e=>{
  const list=$('credits');
  if (!e.target.open || loadingCredits || list.childElementCount) return;
  loadingCredits=true;
  list.textContent='Loading photo credits…';
  try {
    const entries=await request('/credits.json');
    list.replaceChildren(...entries.map(c=>el('p',{},el('a',{href:c.page,target:'_blank',rel:'noreferrer'},c.asset_id.replaceAll('-',' ')),
      ' · '+c.author+' · ',el('a',{href:c.terms,target:'_blank',rel:'noreferrer'},c.license))));
  } catch {
    list.textContent='Could not load photo credits. Reopen Photo credits when online.';
  } finally { loadingCredits=false; }
};
run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  history.replaceState(null,'',location.pathname);
  ({csrf}=await request('/session',token?{token}:null));
  allowed=new Set((await request('/api/tools')).tools.map(t=>t.name));
  await refresh();
  status(can('board.move')?'Ready to play.':'Read only.');
});

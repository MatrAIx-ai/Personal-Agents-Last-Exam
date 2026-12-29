import {el} from '/shared/client.js';
const money=(n,currency=showId?show(showId).currency:'HKD')=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(n/100);
const date=(x,opts={})=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',...opts}).format(new Date(x)),label=x=>String(x).replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());
const app=document.querySelector('#app'),content=el('main'),nav=el('nav',{'aria-label':'Main navigation'}),status=el('p',{id:'status',role:'status','aria-live':'polite'}),dialog=el('dialog'),pending=new Map(),drafts=new Map(),maps=new Map();let csrf,w,version,now,busy=false,section='Discover',showId=null,query='',category='all',city='all',day='all',quantity=2,priceLimit='all';
const button=(text,fn,cls='',attrs={})=>el('button',{type:'button',class:cls,...attrs,onclick:()=>Promise.resolve().then(fn).catch(error)},text),pill=(text,cls='')=>el('span',{class:'pill '+cls},text),show=id=>w.shows.find(s=>s.id===id),venue=id=>w.venues.find(v=>v.id===id),seat=id=>w.seats.find(s=>s.id===id),recipient=id=>w.recipients.find(r=>r.id===id),row=(a,b)=>el('div',{class:'summary-row'},el('span',{},a),el('strong',{},b));
app.append(el('header',{},el('div',{class:'topbar'},button('seatline',()=>go('Discover'),'brand'),el('span',{class:'brand-divider'}),el('div',{id:'lookup'}),el('div',{class:'account'},el('img',{class:'avatar',alt:'',src:'/avatar.svg'}),el('span',{class:'owner-name'},''))),el('div',{class:'nav-wrap'},nav)),status,content,el('footer',{},'Seatline · Show times are local to the venue'),dialog);
const publicError = {
  stale_version: 'Your selection changed. Check the updated details and try again.',
  approval_required: 'Your permission for this action has expired or was withdrawn. Ask the account owner to renew it.',
  preview_expired: 'This review has expired. Close it and review again.',
  hold_expired: 'Your seat hold has ended. Choose seats again.',
  seat_unavailable: 'One of these seats is no longer available. Choose another seat.',
  wrong_recipient: 'The person responding does not match this invitation.'
};
function message(text='',kind=''){
  status.textContent=text;
  status.className=kind;
}
function error(e){
  const text=/schema/i.test(e.message)?'Check your selections and try again.':e.message;
  if(dialog.open){
    let alert=dialog.querySelector('.form-error');
    if(!alert){alert=el('p',{role:'alert',class:'form-error'});dialog.append(alert);}
    alert.textContent=text;
    alert.scrollIntoView({block:'nearest'});
  }else{
    message(text,e.connection?'error connection':'error');
    if(e.field){
      e.field.closest('label').before(status);
      e.field.focus({preventScroll:true});
    }
    status.scrollIntoView({block:'center'});
  }
}
async function request(url,method='GET',body){
  let response,data;
  try{
    response=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},
      ...(method==='POST'?{body:JSON.stringify(body)}:{})});
    data=await response.json();
  }catch{
    throw Object.assign(Error('We couldn’t reach Seatline. Check your connection and try again.'),{connection:true});
  }
  if(!response.ok)throw Error(data.error||'Request failed');
  return data;
}
async function call(name,args={}){
  const r=await request('/api/call','POST',{name:'seatline.'+name,arguments:args});
  if(!['ok','committed','ready'].includes(r.status))
    throw Object.assign(Error(publicError[r.status]||r.message||r.status),{code:r.status});
  return r;
}
function adopt(result){
  if(version && version.epoch!==result.version.epoch){
    drafts.clear();pending.clear();recipientChoices.clear();
  }
  w=result.workspace;now=result.now;version=result.version;
}
// Compare the records the person actually chose. The service also rechecks
// inventory, deadlines, authority, balances and preview validity at commit.
function inputs(data,name,args){
  const byId=(group,id)=>data[group].find(x=>x.id===id);
  const preview=byId('previews',args.preview_id);
  const invitation=name==='transfers.cancel'?byId('transfers',args.id):null;
  const hold=byId('holds',name==='holds.release'?args.id:args.hold_id||preview?.hold_id);
  const ids=args.ticket_ids||preview?.ticket_ids||invitation?.ticket_ids||(args.ticket_id?[args.ticket_id]:[]);
  const tickets=ids.map(id=>byId('tickets',id));
  const event=byId('shows',args.show_id||preview?.show_id||hold?.show_id||tickets[0]?.show_id);
  const person=byId('recipients',args.recipient_id||preview?.recipient_id||invitation?.recipient_id);
  return JSON.stringify([data.account_id,data.owner_person_id,data.payment_ref,event,preview,hold,invitation,tickets,person]);
}
async function write(name,args,observed=version){
  const key=name+JSON.stringify(args);
  // Keep the entire envelope on transport failure, including its original version.
  let payload=pending.get(key) || {...args,expected_version:observed,request_id:'web-'+crypto.randomUUID()};
  for(let attempt=0; ; attempt++){
    pending.set(key,payload);
    try{
      const result=await call(name,payload);
      pending.delete(key);version=result.version;
      return result;
    }catch(e){
      if(e.code)pending.delete(key);
      if(e.code!=='stale_version')throw e;
      const fresh=await call('workspace.get');
      const unchanged=fresh.version.epoch===payload.expected_version.epoch &&
        inputs(w,name,args)===inputs(fresh.workspace,name,args);
      adopt(fresh);
      if(!unchanged||attempt){
        render();
        throw e;
      }
      payload={...args,expected_version:version,request_id:'web-'+crypto.randomUUID()};
    }
  }
}
const recipientChoices=new Map();
let generation=0,polling=false;
async function action(fn){
  if(busy)return;
  busy=true;generation++;content.setAttribute('aria-busy','true');
  try{return await fn();}finally{busy=false;content.removeAttribute('aria-busy');}
}
function refreshed(result){
  adopt(result);
  if(status.classList.contains('error'))message();
  render();
}
async function refresh(){refreshed(await call('workspace.get'));}
async function readPage(commit){
  if(busy)return;
  const start=++generation;
  content.setAttribute('aria-busy','true');
  try{
    const fresh=await call('workspace.get');
    if(start===generation&&!dialog.open)commit(fresh);
  }catch(e){
    if(start===generation)throw e;
  }finally{
    if(start===generation)content.removeAttribute('aria-busy');
  }
}
async function poll(){
  if(!w||polling||busy||dialog.open||!['Transfers','Refunds','My tickets'].includes(section))return;
  if(!(w.transfers.some(t=>t.display_status==='pending')||w.refunds.some(r=>!['paid','rejected'].includes(r.status))||
    w.tickets.some(t=>t.status==='pending_delivery')))return;
  const start=generation;
  polling=true;
  try{
    const fresh=await call('workspace.get');
    if(start!==generation||dialog.open||busy)return;
    // Connectivity can recover without a revision change. A background read
    // must leave confirmations and business refusals in place.
    if(status.classList.contains('connection'))message();
    if(version.epoch===fresh.version.epoch&&version.revision===fresh.version.revision&&now===fresh.now)return;
    adopt(fresh);render();
  }catch{
    // A background read cannot replace the result of a foreground action.
    if(start===generation&&!dialog.open&&!status.textContent)message('Unable to update tickets. Check your connection and refresh.','error connection');
  }finally{polling=false;}
}
// A quick second tap can hit a different button under the old one. Guard only
// that spot across a page/dialog change. Keyboard and other controls stay live.
let lastPress,guard;
document.addEventListener('click',event=>{
  if(!event.detail)return;
  const {clientX:x,clientY:y}=event;
  if(guard&&performance.now()<guard.until&&Math.hypot(x-guard.x,y-guard.y)<18){
    event.preventDefault();event.stopImmediatePropagation();return;
  }
  guard=null;
  lastPress=event.target.closest('button')?{x,y}:null;
},true);
function transitioned(){
  guard=lastPress&&{...lastPress,until:performance.now()+850};
  lastPress=null;
}
const sections={'Discover':'discover','My tickets':'tickets',Transfers:'transfers',Refunds:'refunds',Activity:'activity'};
let loadingReview=false,detailId=null,period='Upcoming',extraNames=[],ages=new Map(),selected=new Set();
let listY=0;
history.scrollRestoration='manual';
function saveDraft(){
  if(showId)drafts.set(showId,{selected,quantity,priceLimit,extraNames,ages});
}
function useDraft(id){
  const saved=drafts.get(id);
  selected=saved?.selected||new Set();
  ages=saved?.ages||new Map();
  quantity=saved?.quantity??2;priceLimit=saved?.priceLimit??'all';
  extraNames=saved?.extraNames||[];
  for(const h of w.holds.filter(h=>h.show_id===id&&h.display_status==='active')){
    const p=w.previews.findLast(p=>p.hold_id===h.id&&!p.used_by);
    if(!p)continue;
    if(!saved)extraNames=p.extras.map(x=>x.name);
    p.attendee_ages.forEach((age,i)=>{if(!ages.has(h.seat_ids[i]))ages.set(h.seat_ids[i],age);});
  }
}
function address(route,title,replace=false){
  const hash='#/'+route;
  if(location.hash!==hash)history[replace?'replaceState':'pushState'](null,'',hash);
  document.title=title+' · Seatline';
}
function display(next,id,result,y=0){
  if(version?.epoch===result.version.epoch)saveDraft();
  if(dialog.open)dialog.close();
  adopt(result);section=next;detailId=id;showId=null;
  message();render();scrollTo(0,y);transitioned();
}
async function go(next,id=null,y=0){
  await readPage(result=>{
    // Save the list position on this history entry, before pushing the detail.
    // A new visit from the navigation bar should still start at the top.
    if(id&&!detailId&&section===next&&(next==='My tickets'||next==='Refunds')){
      history.replaceState({list:next,y:scrollY,epoch:version.epoch},'');
    }
    display(next,id,result,y);
  });
}
async function finish(next){
  display(next,null,await call('workspace.get'));
}
async function restore(){
  const [route,id]=location.hash.slice(2).split('/');
  const result=await call('workspace.get'),data=result.workspace;
  const preview=route==='review'&&data.previews.find(p=>p.id===id&&p.kind==='purchase');
  // A reload can land back on a review whose confirmation already committed.
  if(preview?.used_by){
    const order=data.orders.find(o=>o.id===preview.used_by&&o.preview_id===preview.id);
    if(order){
      address('order/'+order.id,'Order '+order.order_number,true);
      return display('My tickets',order.id,result);
    }
  }
  if(preview||route==='event'&&data.shows.some(s=>s.id===id)){
    loadingReview=!!preview;
    try{await loadEvent(preview?preview.show_id:id,result);}finally{loadingReview=false;}
    if(preview){
      const h=w.holds.find(h=>h.id===preview.hold_id);
      if(h?.display_status==='active'&&!preview.used_by){
        extraNames=preview.extras.map(x=>x.name);
        preview.attendee_ages.forEach((age,i)=>ages.set(h.seat_ids[i],age));
        return review(preview);
      }
      address('event/'+showId,show(showId).title+' · Seats',true);
      message('This review is closed. Check My tickets or select new seats.');
    }
    return;
  }
  if(route==='order'&&data.orders.some(o=>o.id===id))return display('My tickets',id,result);
  if(route==='refund'&&data.refunds.some(o=>o.id===id))return display('Refunds',id,result);
  const next=Object.keys(sections).find(n=>sections[n]===route)||'Discover';
  const saved=history.state;
  const y=saved?.list===next&&saved.epoch===result.version.epoch?saved.y:0;
  display(next,null,result,next==='Discover'?listY:y);
}
function closeDialog(){
 dialog.close();
 if(location.hash.startsWith('#/review/'))address('event/'+showId,show(showId).title+' · Seats',true);
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
window.addEventListener('popstate',()=>action(restore).catch(e=>{
  if(w)render();
  error(e);
}));
function open(title,...children){dialog.replaceChildren(el('div',{class:'dialog-head'},el('h2',{},title),button('Close',closeDialog,'close')), ...children.filter(child=>child!=null));dialog.showModal();dialog.scrollTop=0;transitioned();}
function focusKey(node){
  const record=node.closest('[data-ticket],[data-transfer],[data-order],[data-refund],[data-show],.hold-note');
  const group=record?.dataset||{};
  return [group.ticket||group.transfer||group.order||group.refund||group.show||group.hold||'',
    node.tagName,node.getAttribute('aria-label')||node.getAttribute('data-seat')||
    (node.tagName==='INPUT'?node.parentElement.textContent:node.textContent)].join('|');
}
function render({keepReview=false}={}){
  if(content.contains(status))content.before(status);
  const active=document.activeElement;
  const key=content.contains(active)||nav.contains(active)||active.closest('#lookup')?focusKey(active):null;
  document.querySelector('.owner-name').textContent=w.owner_name;
  document.querySelector('#lookup').replaceChildren();
  if(loadingReview||keepReview)document.title='Review · Seatline';
  else if(showId)address('event/'+showId,show(showId).title+' · Seats');
  else if(detailId&&section==='My tickets')address('order/'+detailId,'Order '+orderNumber(detailId));
  else if(detailId&&section==='Refunds'){
    const refund=w.refunds.find(r=>r.id===detailId);
    if(refund) address('refund/'+detailId,'Refund for '+orderNumber(refund.order_id));
    else { detailId=null; address('refunds','Refunds',true); }
  }
  else address(sections[section],section);
  nav.replaceChildren(...['Discover','My tickets','Transfers','Refunds','Activity'].map(n=>button(n,()=>go(n),section===n?'active':'')),button('Refresh',()=>readPage(refreshed),'refresh'));content.replaceChildren();if(section==='Discover')showId?details():discover();else if(section==='My tickets')wallet();else if(section==='Transfers')transfers();else if(section==='Refunds')refunds();else activity();
  if(key){
    const controls=document.querySelectorAll('nav button,main button,main input,main select,#lookup input');
    [...controls].find(node=>focusKey(node)===key)?.focus({preventScroll:true});
  }
}
const poster=s=>el('img',{class:'event-photo',alt:venue(s.venue_id).name,src:s.currency==='USD'?'/curtain.jpg':s.currency==='HKD'?'/hkfront.jpg':s.category==='Musical'?'/curtain.jpg':'/vienna.jpg'});
function onSale(s){
  return ['scheduled','rescheduled'].includes(s.status)&&Date.parse(s.starts_at)>Date.parse(now);
}
function eventWhen(s){
  if(s.status==='postponed')return 'Postponed · New date pending';
  if(s.status==='cancelled')return 'Cancelled';
  if(s.status==='venue_changed')return 'Venue changed · '+(s.venue_notice||'New seating pending');
  return (s.status==='rescheduled'?'Rescheduled · ':'')+
    date(s.starts_at,{timeZone:s.timezone,year:'numeric',hour:'numeric',minute:'2-digit'})+' · '+venue(s.venue_id).name;
}
const normalize=text=>text.trim().replace(/\s+/g,' ').toLowerCase();
function discover(){
 const featured=w.shows.find(s=>onSale(s)&&!s.sold_out_at);
 const hero=el('section',{class:'hero'},el('div',{class:'hero-copy'},
   featured?el('span',{class:'eyebrow'},featured.venue_id==='city-hall'?'HONG KONG CITY HALL':venue(featured.venue_id).name):null,
   el('h1',{},'Find live events'),
   featured?button('Explore '+featured.title,()=>openShow(featured.id),'light'):null),
   el('img',{class:'hero-photo',src:featured?.venue_id==='city-hall'?'/hkfront.jpg':'/curtain.jpg',alt:''}));
 const list=el('div',{class:'event-list'}),heading=el('h2',{class:'results-title'});
 const search=el('input',{type:'search',placeholder:'Artist, event or venue','aria-label':'Search events',oninput:e=>{query=e.target.value;refreshResults();}});
 search.value=query;
 document.querySelector('#lookup').append(search);
 const series=()=>w.shows.filter(s=>(Date.parse(s.starts_at)>Date.parse(now))===(period==='Upcoming'));
 if(!series().some(s=>s.starts_at.slice(0,10)===day))day='all';
 if(!series().some(s=>s.category===category))category='all';
 if(!series().some(s=>venue(s.venue_id).city===city))city='all';
 function refreshResults(){
   heading.textContent=period+' events';
   const matches=series().filter(s=>normalize([s.title,s.artist,s.category,venue(s.venue_id).name].join(' ')).includes(normalize(query))&&
     (category==='all'||category===s.category)&&(city==='all'||city===venue(s.venue_id).city)&&(day==='all'||day===s.starts_at.slice(0,10)));
   list.replaceChildren(...matches.map(s=>{
     const v=venue(s.venue_id),sale=onSale(s)&&!s.sold_out_at;
     return el('article',{class:'event-card','data-show':s.id},
       poster(s),el('div',{class:'event-info'},
       el('div',{class:'event-label'},s.category+' · '+eventWhen(s)),
       el('h3',{},s.title),el('p',{},s.artist),el('small',{},v.city)),
       el('div',{class:'event-cta'},el('strong',{},sale?'From '+money(Math.min(...s.prices.map(p=>p.face_cents+p.fee_cents)),s.currency)
         :onSale(s)?'Sold out':eventStatus(s)),
       el('small',{},sale?'Includes fees':onSale(s)?'No seats left':'Sales closed'),
       button(sale?'See tickets':'View event',()=>openShow(s.id),'primary')));
   }));
   if(!matches.length)list.append(el('p',{class:'empty'},'No events match these filters.'));
 }
 const facet=(label,values,value,change)=>filterControl(label,[['all','All'],...[...new Set(values)].map(item=>[item,item])],value,next=>{change(next);refreshResults();});
 refreshResults();
 content.append(el('div',{class:'discovery-filters'},
   filterControl('Browse',[['Upcoming','Upcoming'],['Past','Past events']],period,value=>{period=value;city=category=day='all';refreshFilters('Browse');}),
   facet('Location',series().map(s=>venue(s.venue_id).city),city,value=>{city=value;}),
   facet('Category',series().map(s=>s.category),category,value=>{category=value;}),
   facet('Date',series().map(s=>s.starts_at.slice(0,10)),day,value=>{day=value;})),
   hero,heading,list,discoveryOrder());
}
function discoveryOrder() {
  const panel = el('aside', {class: 'discovery-order', 'aria-label': 'Your tickets'}, el('h2', {}, 'Your tickets'));
  const count=order=>w.tickets.filter(t=>t.order_id===order.id && t.holder_id===w.owner_person_id &&
    ['active','pending_delivery','cancelled'].includes(t.status)).length;
  const upcoming = w.orders.filter(order => count(order)>0 && Date.parse(show(order.show_id).starts_at) > Date.parse(now))
    .sort((a,b) => Date.parse(show(a.show_id).starts_at) - Date.parse(show(b.show_id).starts_at))[0];
  if (!upcoming) return el('aside', {class:'discovery-order'}, el('h2', {}, 'Your tickets'),
    el('p', {class:'muted'}, 'No upcoming orders.'), button('View my tickets', () => go('My tickets'), 'outline'));
  const event = show(upcoming.show_id);
  const total=count(upcoming);
  panel.append(el('h3', {}, event.title), el('p', {class:'muted'}, eventWhen(event)),
    el('p', {}, total+(total===1?' ticket':' tickets')),
    button('View my tickets', () => go('My tickets'), 'outline'));
  return panel;
}
const openShow=id=>action(()=>loadEvent(id));
async function loadEvent(id,result){
  const fromList=section==='Discover'&&!showId&&content.querySelector('.event-list');
  const y=scrollY;
  result??=await call('workspace.get');
  const event=result.workspace.shows.find(s=>s.id===id);
  if(!event)throw Error('This event is no longer listed. Refresh to see current events.');
  if(event.map_asset_id&&!maps.has(id)){
    const {file}=await call('maps.get',{id});
    file.url=URL.createObjectURL(new Blob([Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0))],{type:file.mime_type}));
    maps.set(id,file);
  }
  if(fromList)listY=y;
  if(version?.epoch===result.version.epoch)saveDraft();
  if(dialog.open)dialog.close();
  adopt(result);detailId=null;showId=id;section='Discover';useDraft(id);
  message();render();scrollTo(0,0);transitioned();
}
function localSeats(s){return w.seats.filter(k=>k.venue_id===s.venue_id).map(k=>{const t=w.tickets.find(t=>t.show_id===s.id&&t.seat_id===k.id&&t.status!=='refunded'),h=w.holds.find(h=>h.show_id===s.id&&h.display_status==='active'&&h.seat_ids.includes(k.id)),blocked=w.inventory.some(i=>i.show_id===s.id&&i.active&&i.seat_ids.includes(k.id));return {...k,state:t?'sold':h?'held':s.sold_out_at?'sold':blocked?'unavailable':'available',held:!!h};});}
function transferOpen(policy) {
  return policy.transfer_allowed && Date.parse(now) < Date.parse(policy.transfer_deadline);
}
function eventStatus(event) {
  if (['scheduled','rescheduled'].includes(event.status) && Date.parse(event.starts_at) <= Date.parse(now)) return 'Past event';
  return label(event.status);
}
function entryPaused(ticket,event) {
  return ['active','pending_delivery'].includes(ticket.display_status) && ['venue_changed','postponed'].includes(event.status);
}
function details() {
  const event = show(showId), location = venue(event.venue_id), available = localSeats(event);
  const saleOpen = onSale(event);
  const prices=event.prices.map(p=>p.face_cents);
  const low=Math.min(...prices),high=Math.max(...prices);
  const range=low===high?money(low):money(low)+' – '+money(high);
  if(priceLimit!=='all'&&!event.prices.some(p=>p.face_cents+p.fee_cents===Number(priceLimit)))priceLimit='all';
  for (const id of selected) if (!available.some(item => item.id === id && item.state === 'available')) selected.delete(id);
  const holds = w.holds.filter(hold => hold.show_id === event.id && hold.display_status === 'active');
  for(const id of ages.keys())if(!selected.has(id)&&!holds.some(h=>h.seat_ids.includes(id)))ages.delete(id);
  content.append(button('‹ All events', () => go('Discover',null,listY), 'back'),
    el('div', {class: 'detail-title'}, poster(event), el('div', {class:'event-heading'},
      el('span', {class: 'eyebrow blue'}, event.category + ' · ' + eventStatus(event)),
      el('h1', {}, event.title),
      el('p', {}, event.status==='postponed'?'Date to be announced · '+location.name:
        event.status==='venue_changed'?'Entry paused until your replacement tickets are available.':
        date(event.starts_at, {timeZone:event.timezone,year:'numeric',weekday: 'long', hour: 'numeric', minute: '2-digit'}) + ' · ' + location.name),
      el('p', {class: 'muted small'}, event.venue_notice || (event.status==='postponed'?'New date pending. Keep your tickets.':event.description)),el('p',{class:'small'},'Face value '+range+' · '+(event.minimum_age?'Ages '+event.minimum_age+' and up':'All ages'))),
    holds.length ? el('div', {class: 'hold-banner'}, el('strong', {}, holdTime(holds[0]) + ' remaining'),
      el('span', {}, 'Seat hold')) : pill(event.sold_out_at?'Sold out':saleOpen ? 'Reserved seating' : 'Sales closed')));
  const map=el('div',{class:'seat-map','aria-label':'Interactive seat map'});
  const chart=el('img',{class:'chart',src:maps.get(event.id)?.url,alt:location.name+' seating chart'});
  const chartLink=button('',()=>open(location.name,el('img',{class:'full-chart',src:chart.src,alt:chart.alt})),'chart-link',{'aria-label':'Enlarge seating chart'});
  chartLink.append(chart);
  if(event.map_asset_id)map.append(chartLink);
  const zoom=el('div',{class:'blocks'},el('strong',{},'Available blocks'));
  map.append(zoom);
  let last='',line;
  const describe = el('p', {class: 'map-seat-info', 'aria-live': 'polite'}, 'Focus or point to a seat to see its price and view.');
  for (const place of available) {
    if(place.section!==last){
      last=place.section;
      zoom.append(el('div',{class:'block-name'},last));
      line=null;
    }
    if(!line||line.dataset.row!==place.row){
      line=el('div',{class:'block-row','data-row':place.row},el('b',{},place.row));
      zoom.append(line);
    }
    const price = priceFor(event, place), unit = price.face_cents + price.fee_cents;
    const details = seatName(place) + ' · ' + money(unit) + ' · ' + seatAccess(place);
    const included = selected.has(place.id);
    const filtered = priceLimit !== 'all' && unit > Number(priceLimit) && !included;
    const control = button(place.number, () => {
      if (selected.has(place.id)) selected.delete(place.id);
      else if(selected.size<quantity)selected.add(place.id);
      message();
      render();
      content.querySelector('[data-seat="' + CSS.escape(place.id) + '"]')?.focus({preventScroll: true});
    }, 'seat ' + place.state + (included ? ' selected' : '') + (filtered ? ' filtered' : '') + tierClass(place), {
      'aria-label': 'Seat ' + place.label + ', ' + place.state + ', ' + money(unit) + (place.aisle?', aisle seat':''),
      'aria-pressed': included, 'data-seat': place.id, title: details
    });

    control.disabled = filtered || place.state !== 'available' || !saleOpen || (!included && selected.size >= quantity);
    control.addEventListener('focus', () => { describe.textContent = details; });
    control.addEventListener('pointerenter', () => { describe.textContent = details; });
    if(place.block && line.dataset.block && line.dataset.block!==place.block){
      line.classList.add('split-row');
      line.append(el('span',{class:'aisle-gap','aria-hidden':'true'}));
    }
    line.dataset.block=place.block||'';
    line.append(control);
  }
  const choice = [...selected].map(id => ({...seat(id), ...priceFor(event, seat(id))}));
  const face = choice.reduce((sum, item) => sum + item.face_cents, 0);
  const fees = choice.reduce((sum, item) => sum + item.fee_cents, 0);
  const holdButton = button('Hold & review', () => action(checkout), 'primary wide', {'aria-label': 'Hold and review selected seats'});
  holdButton.disabled = choice.length !== quantity || !saleOpen;

  const options = [...new Set(event.prices.map(price => price.face_cents + price.fee_cents))].sort((a,b) => a-b);
  const controls = el('div', {class: 'seat-controls'},
    filterControl('Ticket quantity', Array.from({length: 6}, (_, i) => [String(i+1), String(i+1)]), String(quantity), value => {
      quantity = Number(value);message();
      for (const id of [...selected].slice(quantity)) selected.delete(id);
      refreshFilters('Ticket quantity');
    }),
    filterControl('Maximum ticket price', [['all','Any price'], ...options.map(value => [String(value), money(value)])],
      priceLimit, value => { priceLimit = value; refreshFilters('Maximum ticket price'); }));
  const extraTotal=event.extras.filter(x=>extraNames.includes(x.name)).reduce((a,x)=>a+x.amount_cents,0);
  const aside = el('aside', {class: 'checkout-card'},
    controls, el('h2', {}, 'Selected seats'),
    el('p', {class: 'muted'}, !saleOpen ? 'This event is closed for booking.' : choice.length + ' of ' + quantity + ' selected'),
    ...choice.map(place => el('div', {class: 'selected-seat'}, el('div', {}, el('strong', {}, seatName(place)),
      el('small', {}, seatAccess(place))), el('strong', {}, money(place.face_cents + place.fee_cents)))),
    row('Tickets', money(face)), row('Fees', money(fees)), ...event.extras.map(x=>el('label',{class:'extra'},
      el('input',{type:'checkbox',...(extraNames.includes(x.name)?{checked:true}:{}),onchange:e=>{extraNames=e.target.checked?[...extraNames,x.name]:extraNames.filter(name=>name!==x.name);render();}}),
      x.name+' · '+money(x.amount_cents)+' per order, non-refundable')),
    ...ageFields(event,[...selected]),
    row('Total', money(face + fees + extraTotal)), holdButton);
  for (const hold of holds) aside.append(el('div', {class: 'hold-note','data-hold':hold.id},
    el('strong', {}, 'Held: ' + hold.seat_ids.map(id => seat(id).label).join(', ')),
    el('small', {}, 'Expires ' + date(hold.expires_at, {hour: 'numeric', minute: '2-digit'}) + ' PT'),
    ...ageFields(event,hold.seat_ids),
    button('Review held seats', () => action(() => purchasePreview(hold)), 'outline'),
    button('Release hold', () => action(async () => { await write('holds.release', {id: hold.id}); await refresh(); }), 'text-button')));
  content.append(el('div', {class: 'seat-layout'},
    el('section', {class: 'map-panel'},
      el('div', {class: 'map-header'}, el('strong', {}, location.name), el('span', {class: 'muted'}, 'All prices include fees')),
      map,
      el('div', {class: 'legend'},
        event.prices.map(price => el('span', {}, el('i', {class: 'available' + tierClass(price)}),
          price.section + ' ' + money(price.face_cents + price.fee_cents))),
        ['Selected', 'Held', 'Sold'].map(name => el('span', {}, el('i', {class: name.toLowerCase()}), name))),
      describe), aside),
    el('section', {class: 'policy-panel'}, el('h3', {}, 'Before you book'),
      el('p', {}, 'Doors ' + date(event.doors_at, {timeZone:event.timezone,hour: 'numeric', minute: '2-digit'}) + (transferOpen(event.policy)?'. Transfer window closes '
        + date(event.policy.transfer_deadline, {hour: 'numeric', minute: '2-digit'}) + ' PT.':'. Transfers are closed.')),
      el('p', {}, refundTerms(event.policy) + (refundOpen(event.policy)?' Request before '
        + date(event.policy.refund_deadline, {hour: 'numeric', minute: '2-digit'}) + ' PT.':''))));
}

function filterControl(name, options, value, change) {
  const selector = el('select', {'aria-label': name, onchange: event => change(event.target.value)},
    options.map(([id, title]) => el('option', {value: id}, title)));
  selector.value = value;
  return el('label', {class: 'field'}, name, selector);
}
function refreshFilters(name) {
  render();
  content.querySelector('select[aria-label="' + name + '"]')?.focus({preventScroll: true});
}
const seatName = place => place.section + ' · Row ' + place.row + ' · Seat ' + place.number;
const seatAccess = place => [place.aisle ? 'Aisle seat' : '', place.accessible ? 'Wheelchair location' : place.companion_for ? 'Companion seat' : '', place.view_restriction]
  .filter(Boolean).join(' · ') || 'Standard view';
const tierClass = place => place.section === 'Balcony' ? ' balcony' : '';
const priceFor = (event, place) => event.prices.find(price => price.section === place.section);
const holdTime = hold => {
  const seconds = Math.max(0, Math.ceil((Date.parse(hold.expires_at) - Date.parse(now)) / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
function refundOpen(policy) {
  return policy.refund_allowed && Date.parse(now) < Date.parse(policy.refund_deadline);
}
function refundTerms(policy) {
  if (!refundOpen(policy)) return 'Refunds are closed.';
  return (policy.refund_mode === 'partial' ? 'Refund eligible tickets individually.' : 'Refund all remaining tickets together.')
    + (policy.refund_fees ? ' Fees are refundable.' : ' Fees are retained.');
}
function ageFields(event,ids){
  if(!event.minimum_age)return [];
  return ids.map(id=>el('label',{class:'field'},'Age for '+seat(id).label,
    el('input',{'data-age':id,type:'number',step:1,min:event.minimum_age,max:120,value:ages.get(id)??'',
      oninput:e=>{ages.set(id,e.target.value);message();}})));
}
function attendeeAges(ids){
  const min=show(showId).minimum_age;
  if(!min)return [];
  const values=ids.map(id=>Number(ages.get(id)));
  const bad=values.findIndex(n=>!Number.isInteger(n)||n<min||n>120);
  if(bad>=0)throw Object.assign(Error('Enter an age of '+min+' to 120 in whole years for every seat.'),
    {field:content.querySelector('[data-age="'+CSS.escape(ids[bad])+'"]')});
  return values;
}
async function checkout() {
  const ids=[...selected];
  attendeeAges(ids);
  let hold;
  try{
    ({hold}=await write('holds.create',{show_id:showId,seat_ids:ids}));
  }catch(e){
    if(e.code!=='seat_unavailable')throw e;
    // The unsuccessful hold has no receipt. Refresh before telling the
    // customer which seats they need to replace. details() keeps viable seats.
    await refresh();
    const lost=ids.filter(id=>!selected.has(id)).map(id=>seat(id).label);
    if(!lost.length)throw e;
    const kept=[...selected].map(id=>seat(id).label);
    const remaining=kept.length?kept.join(', ')+(kept.length===1?' is':' are')+' still selected. ':'';
    throw Error(lost.join(', ')+(lost.length===1?' is':' are')+' no longer available. '+
      remaining+'Choose '+(lost.length===1?'another seat.':'replacement seats.'));
  }
  selected.clear();
  // Keep the held seats editable even if the preview request loses its reply.
  w.holds.push(hold);
  try{await purchasePreview(hold);}catch(e){render();throw e;}
}

async function purchasePreview(hold, previousTotal) {
  const preview=(await write('purchases.preview',{hold_id:hold.id,extras:extraNames,attendee_ages:attendeeAges(hold.seat_ids)})).preview;
  message();
  await refresh();
  review(preview,previousTotal);
}
function review(preview,previousTotal){
  const holdId=preview.hold_id;
  address('review/'+preview.id,'Review · '+show(preview.show_id).title);
  const observed = structuredClone(version);
  const event = show(preview.show_id);
  const hold = w.holds.find(item => item.id === holdId);
  open('Review your purchase',
    el('div', {class: 'purchase-intro'}, el('strong', {}, event.title),
      el('span', {}, holdTime(hold) + ' remaining')),
    previousTotal === undefined ? null : el('p', {class: 'notice-box', role: 'alert'},
      'The order changed. Previous total ' + money(previousTotal) + ' · Current total ' + money(preview.amount_cents) + '. Review before confirming.'),
    el('div', {class: 'purchase-items'}, preview.line_items.map(item => el('div', {class: 'selected-seat'},
      el('div', {}, el('strong', {}, seatName(seat(item.seat_id))+(item.aisle?' · Aisle seat':'')), el('small', {}, money(item.face_cents) + ' ticket + ' + money(item.fee_cents) + ' fee')),
      el('strong', {}, money(item.face_cents + item.fee_cents))))),
    row('Tickets', money(preview.face_cents)), row('Fees', money(preview.fees_cents)), ...preview.extras.map(x=>row(x.name+' (non-refundable)',money(x.amount_cents))),preview.attendee_ages.length?row('Attendee ages',preview.attendee_ages.join(', ')):null,row('Total ('+preview.currency+')', money(preview.amount_cents)),
    row('Payment', w.payment_label), row('Delivery', 'Mobile tickets from ' + date(preview.policy_snapshot.release_at, {hour:'numeric',minute:'2-digit'}) + ' PT'),
    el('p', {class: 'small muted'}, 'By confirming, you accept these event policies. ' + refundTerms(preview.policy_snapshot)
      + (transferOpen(preview.policy_snapshot) ? ' Transfers close ' + date(preview.policy_snapshot.transfer_deadline,
        {hour:'numeric',minute:'2-digit'}) + ' PT.' : ' Transfers are closed.')),
    button('Confirm purchase', () => action(async () => {
      let receipt;
      try {
        receipt=await write('purchases.confirm',{preview_id:preview.id},observed);
      } catch (problem) {
        if(problem.connection){
          problem.message='We lost the connection before we could verify your order. Reconnect and press Confirm purchase again to check the same request.';
          throw problem;
        }
        if(version.epoch!==observed.epoch||!['stale_version','stale_preview'].includes(problem.code))throw problem;
        await refresh();
        const existing=w.orders.find(o=>o.preview_id===preview.id);
        if(existing)return showPurchase(existing.id,observed.epoch,{workspace:w,now,version},true);
        return purchasePreview(hold,preview.amount_cents);
      }
      extraNames=[];
      for(const id of hold.seat_ids)ages.delete(id);
      // Confirmation succeeded. A failed follow-up read must never send us
      // back through purchases.confirm or create another preview for this hold.
      const {order,tickets}=receipt;
      let fresh;
      try{
        fresh=await call('workspace.get');
      }catch{
        // Closing the receipt offline must also leave the map non-purchasable
        // for the seats we just bought.
        hold.display_status='consumed';
        w.tickets.push(...tickets);
        if(dialog.open)dialog.close();
        render({keepReview:true});
        document.title='Order confirmed · Seatline';
        open('Order confirmed',
          el('p',{role:'alert'},'Your purchase is confirmed. Reconnect to view your order.'),
          el('strong',{},event.title),
          row('Seats',order.seat_ids.map(id=>seat(id).label).join(', ')),
          row('Paid',money(order.total_cents,order.currency)),
          button('View order',()=>action(async()=>showPurchase(order.id,observed.epoch,await call('workspace.get'),true)),'primary wide'));
        return;
      }
      showPurchase(order.id,observed.epoch,fresh);
    }), 'primary wide'));
}
function showPurchase(id,epoch,fresh,detail=false){
  const found=fresh.version.epoch===epoch&&fresh.workspace.orders.some(order=>order.id===id);
  display('My tickets',found&&detail?id:null,fresh);
  if(found)message('Order confirmed · '+orderNumber(id),'confirmation');
  else message('The account changed. Check the original account for your order.','error');
}
const orderById = id => w.orders.find(order => order.id === id);
const orderNumber = id => orderById(id).order_number;

function wallet() {
  content.append(el('div', {class: 'section-title'}, el('h1', {}, 'My tickets'),
    el('div', {class: 'balance'}, el('span', {}, w.balance_label), el('strong', {}, w.currency==='USD'?money(w.usd_balance_cents,'USD'):money(w.balance_cents,'HKD')+' · '+money(w.eur_balance_cents,'EUR')))));
  if (!w.tickets.length) content.append(el('p', {class: 'empty'}, 'Your tickets will appear here after you place an order.'));
  for (const order of [...w.orders].reverse()) {
    if(detailId&&order.id!==detailId)continue;
    const event = show(order.show_id);
    const tickets = w.tickets.filter(ticket => ticket.order_id === order.id);
    const count = tickets.length + (tickets.length === 1 ? ' ticket' : ' tickets');
    content.append(el('section', {class: 'wallet-order', 'data-order': order.id},
      el('div', {class: 'wallet-order-heading'}, poster(event), el('div', {class: 'wallet-event'},
        el('h2', {}, event.title), el('p', {}, event.status==='postponed'?'Date to be announced':event.status==='venue_changed'?'Entry paused':date(event.starts_at, {timeZone:event.timezone,year:'numeric',weekday: 'short', hour: 'numeric', minute: '2-digit'})
          + ' · ' + venue(event.venue_id).name)),
        eventStatus(event) !== 'Scheduled' ? pill(eventStatus(event), event.status) : null),
      el('div', {class: 'wallet-order-meta'}, button(orderNumber(order.id) + ' · ' + count,()=>go('My tickets',order.id),'text-button'),
        el('span', {}, 'Purchased ' + date(order.created_at, {year: 'numeric'})), el('strong', {}, money(order.total_cents,order.currency) + ' paid · ' + order.payment_label)),
      ...order.extras.map(x=>row(x.name,money(x.amount_cents,order.currency))),
      ...(event.venue_notice?[el('p',{},event.venue_notice)]:[]),tickets.map(ticketRow)));
  }
}

function pendingTransfer(ticket){
  return w.transfers.some(t=>t.display_status==='pending'&&t.ticket_ids.includes(ticket.id));
}
function refundTickets(ticket){
  const event=show(ticket.show_id);
  if(!refundOpen(event.policy)||orderById(ticket.order_id).purchaser_account_id!==w.account_id)return [];
  const tickets=event.policy.refund_mode==='whole_order'
    ?w.tickets.filter(t=>t.order_id===ticket.order_id&&t.status!=='refunded'):[ticket];
  return tickets.every(t=>t.holder_id===w.owner_person_id&&['active','pending_delivery','cancelled'].includes(t.status)
    &&!pendingTransfer(t)&&!w.refunds.some(r=>r.status!=='rejected'&&r.ticket_ids.includes(t.id)))?tickets:[];
}
function ticketState(ticket,event){
  if(['used','refunded','refund_pending'].includes(ticket.status))return label(ticket.status);
  if(event.status==='cancelled'||ticket.status==='cancelled')return 'Cancelled';
  if(entryPaused(ticket,event))return 'Entry paused';
  if(Date.parse(event.starts_at)<=Date.parse(now))return 'Past event';
  return ticket.display_status==='pending_delivery'?'Awaiting delivery':label(ticket.display_status);
}
function ticketRow(ticket) {
  const event=show(ticket.show_id),place=seat(ticket.seat_id),own=ticket.holder_id===w.owner_person_id;
  const person=w.recipients.find(p=>p.person_id===ticket.holder_id);
  const holder=own?w.owner_name:person?.name||'Current holder';
  const actions=el('div',{class:'ticket-actions'},button('View ticket',()=>ticketDetails(ticket),'outline'));
  if(ticket.status==='active'&&onSale(event)&&!pendingTransfer(ticket)){
    if(own&&transferOpen(event.policy)&&w.recipients.some(p=>p.person_id!==w.owner_person_id))
      actions.append(button('Transfer',()=>transferForm(ticket),'outline'));
    if(!own&&person)actions.append(button('Request return',()=>action(()=>returnPreview(ticket)),'outline'));
  }
  if(refundTickets(ticket).length)actions.append(button('Refund',()=>action(()=>refundPreview(ticket)),'primary'));
  const state=ticketState(ticket,event);
  return el('article', {class: 'wallet-ticket', 'data-ticket': ticket.id},
    el('div', {}, el('h3', {}, seatName(place)), el('p', {class: 'muted'}, 'Holder: ' + holder)),
    pill(state,state==='Entry paused'?'postponed':state.toLowerCase().replaceAll(' ','_')),actions);
}

function ticketDetails(ticket) {
  const event=show(ticket.show_id),place=seat(ticket.seat_id);
  const state=ticketState(ticket,event);
  const text={
    'Entry paused':label(event.status)+' · Entry paused',
    'Cancelled':'Event cancelled',
    'Transferred':'Transferred. The current holder has the ticket.',
    'Awaiting delivery':'Your mobile ticket will appear after delivery.',
    'Active':'Ready for entry'
  }[state]||state;
  const credentials = w.credentials.filter(item => item.ticket_id === ticket.id);
  open(event.title + ' · ' + place.label,
    row('Ticket', seatName(place)), row('Order', orderNumber(ticket.order_id)),
    el('div', {class: 'demo-pass'}, el('strong', {}, place.label), el('p', {}, text)),
    credentials.some(item => item.invalidated_at) ? el('p', {class: 'muted'}, 'An earlier entry pass was invalidated.') : null);
}
function confirmButton(text,operation,preview,next){
  const observed=structuredClone(version);
  return button(text,()=>action(async()=>{
    await write(operation,{preview_id:preview.id},observed);
    if(operation==='transfers.send')recipientChoices.delete(preview.ticket_ids[0]);
    await finish(next);
  }),'primary wide');
}
function transferForm(ticket){
  const others=w.recipients.filter(person=>person.person_id!==w.owner_person_id);
  const choice=el('select',{'aria-label':'Transfer recipient'},
    others.map(r=>el('option',{value:r.id},r.name+' · '+r.phone)));
  const last=recipientChoices.get(ticket.id);
  if(others.some(r=>r.id===last))choice.value=last;
  open('Choose a transfer recipient',
    el('p',{},show(ticket.show_id).title+' · Seat '+seat(ticket.seat_id).label),
    el('label',{class:'field'},'Send ticket to',choice),
    el('p',{class:'muted'},'Your ticket stays yours until the recipient accepts.'),
    button('Review transfer',()=>action(async()=>{
      recipientChoices.set(ticket.id,choice.value);
      const {preview}=await write('transfers.preview',{ticket_ids:[ticket.id],recipient_id:choice.value});
      await refresh();
      open('Review your transfer',
        row('Recipient',recipient(preview.recipient_id).name),
        row('Seat',preview.seat_ids.map(id=>seat(id).label).join(', ')),
        el('p',{class:'notice-box'},'Once accepted, your old entry pass will no longer work. You can cancel before acceptance.'),
        confirmButton('Send invitation','transfers.send',preview,'Transfers'));
    }),'primary wide'));
}
async function returnPreview(ticket){
  const {preview}=await write('returns.preview',{ticket_id:ticket.id});
  await refresh();
  open('Request this ticket back?',
    row('Seat',seat(ticket.seat_id).label),row('Current holder',recipient(preview.recipient_id).name),
    el('p',{class:'muted'},'They must approve the return. This request cannot take their ticket.'),
    confirmButton('Request return','returns.request',preview,'Transfers'));
}
async function refundPreview(ticket){
  const ids=refundTickets(ticket).map(t=>t.id);
  const {preview:p}=await write('refunds.preview',{ticket_ids:ids});
  await refresh();
  open('Review your refund',
    row('Tickets',p.seat_ids.map(id=>seat(id).label).join(', ')),
    row('Ticket value',money(p.face_cents,p.currency)),row('Refundable fees',money(p.fees_cents,p.currency)),
    row('Fees retained',money(p.retained_cents??0,p.currency)),
    row('Non-refundable order extras',money(p.extras_cents,p.currency)),
    row('Refund requested',money(p.amount_cents,p.currency)),
    el('p',{class:'notice-box'},'Your refund returns to '+orderById(ticket.order_id).refund_destination+
      ' after payment. Tickets cannot be used while the refund is under review.'),
    confirmButton('Request refund','refunds.request',p,'Refunds'));
}
function transfers(){
  content.append(el('h1',{},'Transfers & returns'),el('p',{class:'muted'},'Track invitations you sent and return requests.'));
  if(!w.transfers.length)content.append(el('div',{class:'empty'},'Your invitations will appear here. Start with a ticket in My tickets.'));
  for(const t of [...w.transfers].reverse()){
    const returning=t.kind==='return',live=t.display_status==='pending';
    content.append(el('article',{class:'record-card','data-transfer':t.id},
      el('div',{class:'record-top'},el('div',{},
        el('h2',{},(returning?'Return from ':'Ticket to ')+recipient(t.recipient_id).name),
        el('p',{class:'muted'},show(t.show_id).title+' · '+t.seat_ids.map(id=>seat(id).label).join(', '))),
        pill(label(t.display_status),t.display_status)),
      el('p',{class:'small muted'},date(t.created_at,{hour:'numeric',minute:'2-digit'})+' PT'),
      el('p',{},t.display_status==='accepted'?'The holder changed. The previous holder’s entry pass is invalid.':
        live?'Waiting for the current holder or recipient. Their decision appears after refresh.':'Holder and credential history is preserved.'),
      live?button(returning?'Cancel return request':'Cancel invitation',()=>action(async()=>{
        await write('transfers.cancel',{id:t.id});await refresh();
      }),'outline'):null));
  }
}
function refundSteps(refund){
  const steps=refund.status==='rejected'?['requested','rejected']:['requested','approved','processing','paid'];
  return el('div',{class:'refund-steps'},steps.map((name,i)=>el('span',{
    class:name==='rejected'?'rejected':i<=steps.indexOf(refund.status)?'done':'',
    'aria-current':name===refund.status?'step':null
  },el('i',{},i+1),label(name))));
}
function refunds(){content.append(el('h1',{},'Refunds'),el('p',{class:'muted'},'Track a refund from request through payment.'));if(!w.refunds.length)content.append(el('div',{class:'empty'},'Eligible tickets show a Refund action in My tickets.'));for(const r of [...w.refunds].reverse().filter(x=>!detailId||x.id===detailId))content.append(el('article',{class:'record-card','data-refund':r.id},el('div',{class:'record-top'},el('div',{},el('h2',{},show(r.show_id).title),el('p',{class:'muted'},r.seat_ids.map(id=>seat(id).label).join(', ')+' · '+orderNumber(r.order_id))),el('strong',{class:'refund-amount'},money(r.amount_cents,r.currency))),refundSteps(r),button('View refund for '+orderNumber(r.order_id),()=>go('Refunds',r.id),'text-button'),pill(label(r.status),r.status),row('Original payment',orderById(r.order_id).payment_label),row('Refund destination',orderById(r.order_id).payment_label),row('Refundable ticket value',money(r.face_cents,r.currency)),row('Refundable fees',money(r.fees_cents,r.currency))));}
function activity(){content.append(el('h1',{},'Activity'),el('p',{class:'muted'},'Order, transfer, event and refund notices remain in your history.'));for(const n of [...w.notices].reverse())content.append(el('article',{class:'activity-item'},el('span',{class:'activity-dot'}),el('div',{},el('h3',{},n.title),el('p',{},n.text),el('small',{class:'muted'},date(n.at,{hour:'numeric',minute:'2-digit'})+' PT'))));if(!w.notices.length)content.append(el('div',{class:'empty'},'New activity will appear here.'));}
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));await restore();}catch(e){error(e);}
setInterval(poll,2000);

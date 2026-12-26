import {el} from '/shared/client.js';
const money=(n,currency=showId?show(showId).currency:'HKD')=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(n/100);
const date=(x,opts={})=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',...opts}).format(new Date(x)),label=x=>String(x).replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());
const app=document.querySelector('#app'),content=el('main'),nav=el('nav',{'aria-label':'Main navigation'}),status=el('p',{id:'status',role:'status','aria-live':'polite'}),dialog=el('dialog'),pending=new Map(),selected=new Set(),maps=new Map();let csrf,w,version,now,busy=false,section='Discover',showId=null,query='',category='all',city='all',day='all',quantity=2,priceLimit='all';
const button=(text,fn,cls='',attrs={})=>el('button',{type:'button',class:cls,...attrs,onclick:()=>Promise.resolve().then(fn).catch(error)},text),pill=(text,cls='')=>el('span',{class:'pill '+cls},text),show=id=>w.shows.find(s=>s.id===id),venue=id=>w.venues.find(v=>v.id===id),seat=id=>w.seats.find(s=>s.id===id),recipient=id=>w.recipients.find(r=>r.id===id),row=(a,b)=>el('div',{class:'summary-row'},el('span',{},a),el('strong',{},b));
app.append(el('header',{},el('div',{class:'topbar'},button('seatline',()=>go('Discover'),'brand'),el('span',{class:'brand-divider'}),el('div',{id:'lookup'}),el('div',{class:'account'},el('span',{class:'avatar'},''),el('span',{class:'owner-name'},''))),el('div',{class:'nav-wrap'},nav)),status,content,el('footer',{},'Seatline · Show times are local to the venue'),dialog);
const publicError = {
  stale_version: 'The order changed. Refresh and review before trying again.',
  hold_expired: 'Your seat hold has ended. Choose seats again.',
  preview_expired: 'Your seat hold has ended. Choose seats again.',
  seat_unavailable: 'One of these seats is no longer available. Choose another seat.',
  wrong_recipient: 'The person responding does not match this invitation.'
};
function error(e){
 const message=/schema/i.test(e.message)?'Check your selections and try again.':e.message;
 status.textContent=message;status.className='error';if(dialog.open){let p=dialog.querySelector('[role="alert"]');if(!p){p=el('p',{role:'alert',class:'form-error'});dialog.append(p);}p.textContent=message;}}
async function request(url,method='GET',body){const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(body)}:{})}),data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data;}
async function call(name,args={}){const r=await request('/api/call','POST',{name:'seatline.'+name,arguments:args});if(!['ok','committed','ready'].includes(r.status))throw Object.assign(Error(publicError[r.status]||r.message||r.status),{code:r.status});version=r.version;return r;}
async function write(name,args,observed=version){const a={...args,expected_version:structuredClone(observed)},key=name+JSON.stringify(a);if(!pending.has(key))pending.set(key,'web-'+crypto.randomUUID());const r=await call(name,{...a,request_id:pending.get(key)});pending.delete(key);return r;}
function lockControls(){document.querySelectorAll('button').forEach(b=>{if(!b.disabled){b.dataset.busyDisabled='true';b.disabled=true;}});}
function unlockControls(){document.querySelectorAll('button[data-busy-disabled]').forEach(b=>{b.disabled=false;delete b.dataset.busyDisabled;});}
async function action(fn){if(busy)return;busy=true;lockControls();try{return await fn();}finally{busy=false;unlockControls();}}
async function refresh(){const r=await call('workspace.get');w=r.workspace;now=r.now;render();status.textContent='';status.className='';}
const sections={'Discover':'discover','My tickets':'tickets',Transfers:'transfers',Refunds:'refunds',Activity:'activity'};
let loadingReview=false,detailId=null,period='Upcoming',extraNames=[],ages=[];
function address(route,title,replace=false){
  const hash='#/'+route;
  if(location.hash!==hash)history[replace?'replaceState':'pushState'](null,'',hash);
  document.title=title+' · Seatline';
}
async function go(next,id=null){
  await action(async()=>{
    section=next;detailId=id;showId=null;selected.clear();
    await refresh();scrollTo(0,0);
  });
}
async function restore(){
  if(dialog.open)dialog.close();
  const [route,id]=location.hash.slice(2).split('/');
  section=Object.keys(sections).find(n=>sections[n]===route)||'Discover';
  selected.clear();detailId=null;showId=null;
  const r=await call('workspace.get');w=r.workspace;now=r.now;
  const preview=route==='review'&&w.previews.find(p=>p.id===id&&p.kind==='purchase');
  if(preview||route==='event'&&show(id)){
    loadingReview=!!preview;
    try {await loadEvent(preview?preview.show_id:id);}finally{loadingReview=false;}
    if(preview){
      const h=w.holds.find(h=>h.id===preview.hold_id);
      if(h?.display_status==='active'&&!preview.used_by){
        extraNames=preview.extras.map(x=>x.name);ages=[...preview.attendee_ages];
        return review(preview);
      }
      address('event/'+showId,show(showId).title+' · Seats',true);
      status.textContent='This review is closed. Check My tickets or select new seats.';
    }
    return;
  }
  if(route==='order'&&w.orders.some(o=>o.id===id)){section='My tickets';detailId=id;}
  if(route==='refund'&&w.refunds.some(o=>o.id===id)){section='Refunds';detailId=id;}
  render();
}
function closeDialog(){
 dialog.close();
 if(location.hash.startsWith('#/review/'))address('event/'+showId,show(showId).title+' · Seats',true);
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
window.addEventListener('popstate',()=>restore().catch(error));
function open(title,...children){dialog.replaceChildren(el('div',{class:'dialog-head'},el('h2',{},title),button('Close',closeDialog,'close')), ...children.filter(child=>child!=null));dialog.showModal();if(busy)lockControls();}
function render(){
 document.querySelector('.owner-name').textContent=w.owner_name;
 document.querySelector('.avatar').textContent=w.owner_name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  document.querySelector('#lookup').replaceChildren();
  if(loadingReview)document.title='Review · Seatline';
  else if(showId)address('event/'+showId,show(showId).title+' · Seats');
  else if(detailId&&section==='My tickets')address('order/'+detailId,'Order '+orderNumber(detailId));
  else if(detailId&&section==='Refunds'){
    const refund=w.refunds.find(r=>r.id===detailId);
    if(refund) address('refund/'+detailId,'Refund for '+orderNumber(refund.order_id));
    else { detailId=null; address('refunds','Refunds',true); }
  }
  else address(sections[section],section);
  nav.replaceChildren(...['Discover','My tickets','Transfers','Refunds','Activity'].map(n=>button(n,()=>go(n),section===n?'active':'')),button('Refresh',()=>action(refresh),'refresh'));content.replaceChildren();if(section==='Discover')showId?details():discover();else if(section==='My tickets')wallet();else if(section==='Transfers')transfers();else if(section==='Refunds')refunds();else activity();if(busy)lockControls();}
const poster=s=>el('img',{class:'event-photo',alt:venue(s.venue_id).name,src:s.currency==='USD'?'/curtain.jpg':s.currency==='HKD'?'/hkfront.jpg':s.category==='Musical'?'/curtain.jpg':'/vienna.jpg'});
function discover(){
 const featured=w.shows.find(s=>Date.parse(s.starts_at)>Date.parse(now))||w.shows[0];
 const hero=el('section',{class:'hero'},el('div',{class:'hero-copy'},
   el('span',{class:'eyebrow'},featured.venue_id==='city-hall'?'HONG KONG CITY HALL':venue(featured.venue_id).name),el('h1',{},'Find live events'),
   button('Explore '+featured.title,()=>openShow(featured.id),'light')),
   el('img',{class:'hero-photo',src:featured.venue_id==='city-hall'?'/hkfront.jpg':'/curtain.jpg',alt:''}));
 const list=el('div',{class:'event-list'}),heading=el('h2',{class:'results-title'});
 const search=el('input',{type:'search',placeholder:'Artist, event or venue','aria-label':'Search events',oninput:e=>{query=e.target.value;refreshResults();}});
 search.value=query;
 document.querySelector('#lookup').append(search);
 const series=()=>w.shows.filter(s=>(Date.parse(s.starts_at)>Date.parse(now))===(period==='Upcoming'));
 function refreshResults(){
   heading.textContent=period+' events';
   const matches=series().filter(s=>[s.title,s.artist,s.category,venue(s.venue_id).name].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&
     (category==='all'||category===s.category)&&(city==='all'||city===venue(s.venue_id).city)&&(day==='all'||day===s.starts_at.slice(0,10)));
   list.replaceChildren(...matches.map(s=>{
     const v=venue(s.venue_id);
     return el('article',{class:'event-card','data-show':s.id},
       poster(s),el('div',{class:'event-info'},
       el('div',{class:'event-label'},s.category+' · '+date(s.starts_at,{timeZone:s.timezone,year:'numeric',hour:'numeric',minute:'2-digit'})),
       el('h3',{},s.title),el('p',{},s.artist),el('small',{},v.name+' · '+v.city)),
       el('div',{class:'event-cta'},el('strong',{},s.sold_out_at?'Sold out':'From '+money(Math.min(...s.prices.map(p=>p.face_cents+p.fee_cents)),s.currency)),
       el('small',{},s.sold_out_at?'No seats left':'Includes fees'),button(period==='Upcoming'?'See tickets':'View event',()=>openShow(s.id),'primary')));
   }));
   if(!matches.length)list.append(el('p',{class:'empty'},'No events match these filters.'));
 }
 const facet=(label,values,value,change)=>filterControl(label,[['all','All'],...[...new Set(values)].map(item=>[item,item])],value,next=>{change(next);refreshResults();});
 refreshResults();
 content.append(el('div',{class:'discovery-filters'},
   filterControl('Browse',[['Upcoming','Upcoming'],['Past','Past events']],period,value=>{period=value;city=category=day='all';render();}),
   facet('Location',series().map(s=>venue(s.venue_id).city),city,value=>{city=value;}),
   facet('Category',series().map(s=>s.category),category,value=>{category=value;}),
   facet('Date',series().map(s=>s.starts_at.slice(0,10)),day,value=>{day=value;})),
   hero,heading,list,discoveryOrder());
}
function discoveryOrder() {
  const panel = el('aside', {class: 'discovery-order', 'aria-label': 'Your tickets'}, el('h2', {}, 'Your tickets'));
  const upcoming = w.orders.filter(order => order.status!=='refunded' && Date.parse(show(order.show_id).starts_at) > Date.parse(now))
    .sort((a,b) => Date.parse(show(a.show_id).starts_at) - Date.parse(show(b.show_id).starts_at))[0];
  if (!upcoming) return el('aside', {class:'discovery-order'}, el('h2', {}, 'Your tickets'),
    el('p', {class:'muted'}, 'No upcoming orders.'), button('View my tickets', () => go('My tickets'), 'outline'));
  const event = show(upcoming.show_id);
  panel.append(el('h3', {}, event.title), el('p', {class:'muted'}, date(event.starts_at, {timeZone:event.timezone,weekday:'short',hour:'numeric',minute:'2-digit'})
    + ' · ' + venue(event.venue_id).name), el('p', {}, upcoming.seat_ids.length + (upcoming.seat_ids.length === 1 ? ' ticket' : ' tickets')),
    button('View my tickets', () => go('My tickets'), 'outline'));
  return panel;
}
const openShow=id=>action(()=>loadEvent(id));
async function loadEvent(id){
 detailId=null;ages=[];extraNames=[];showId=id;section='Discover';selected.clear();quantity=2;priceLimit='all';if(show(id).map_asset_id&&!maps.has(id)){const file=(await call('maps.get',{id})).file;file.url=URL.createObjectURL(new Blob([Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0))],{type:file.mime_type}));maps.set(id,file);}await refresh();scrollTo(0,0);}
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
  const saleOpen = ['scheduled','rescheduled'].includes(event.status) && Date.parse(now) < Date.parse(event.starts_at);
  for (const id of selected) if (!available.some(item => item.id === id && item.state === 'available')) selected.delete(id);
  const holds = w.holds.filter(hold => hold.show_id === event.id && hold.display_status === 'active');
  content.append(button('‹ All events', () => go('Discover'), 'back'),
    el('div', {class: 'detail-title'}, poster(event), el('div', {class:'event-heading'},
      el('span', {class: 'eyebrow blue'}, event.category + ' · ' + eventStatus(event)),
      el('h1', {}, event.title),
      el('p', {}, date(event.starts_at, {timeZone:event.timezone,year:'numeric',weekday: 'long', hour: 'numeric', minute: '2-digit'}) + ' · ' + location.name),
      el('p', {class: 'muted small'}, event.venue_notice || (event.status==='postponed'?'New date pending. Keep your tickets.':event.description)),el('p',{class:'small'},'Face value '+money(Math.min(...event.published_prices))+' – '+money(Math.max(...event.published_prices))+' · '+(event.minimum_age?'Ages '+event.minimum_age+' and up':'All ages'))),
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
      ages=[];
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
      quantity = Number(value);ages=[];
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
      el('input',{type:'checkbox',...(extraNames.includes(x.name)?{checked:true}:{}),onchange:e=>{extraNames=e.target.checked?[x.name]:[];render();}}),
      x.name+' · '+money(x.amount_cents)+' per order, non-refundable')),
    ...(event.minimum_age?choice.map((x,i)=>el('label',{class:'field'},'Age for '+x.label,
      el('input',{type:'number',min:event.minimum_age,max:120,value:ages[i]??'',oninput:e=>{ages[i]=e.target.valueAsNumber;}}))):[]),
    row('Total', money(face + fees + extraTotal)), holdButton);
  for (const hold of holds) aside.append(el('div', {class: 'hold-note'},
    el('strong', {}, 'Held: ' + hold.seat_ids.map(id => seat(id).label).join(', ')),
    el('small', {}, 'Expires ' + date(hold.expires_at, {hour: 'numeric', minute: '2-digit'}) + ' PT'),
    button('Review held seats', () => action(() => {
      const p=w.previews.find(p=>p.hold_id===hold.id&&!p.used_by);
      if(p){ages=p.attendee_ages;extraNames=p.extras.map(x=>x.name);}
      return purchasePreview(hold.id);
    }), 'outline'),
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
      el('p', {}, refundTerms(event.policy) + (event.policy.refund_allowed?' Request before '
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
function refundTerms(policy) {
  if (!policy.refund_allowed) return 'Refunds are closed.';
  return (policy.refund_mode === 'partial' ? 'Refund eligible tickets individually.' : 'Refund all remaining tickets together.')
    + (policy.refund_fees ? ' Fees are refundable.' : ' Fees are retained.');
}
async function checkout() {
  const min=show(showId).minimum_age;
  if(min&&[...selected].some((_,i)=>!Number.isInteger(ages[i])||ages[i]<min||ages[i]>120))throw Error('Enter an age of '+min+' or older for every seat.');
  const hold = (await write('holds.create', {show_id: showId, seat_ids: [...selected]})).hold;
  selected.clear();
  await purchasePreview(hold.id);
}

async function purchasePreview(holdId, previousTotal) {
  const preview = (await write('purchases.preview', {hold_id: holdId,extras:extraNames,attendee_ages:ages})).preview;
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
      try {
        const result = await write('purchases.confirm', {preview_id: preview.id}, observed);
        dialog.close();
        section = 'My tickets';
        showId = null;
        await refresh();
        status.textContent = 'Order confirmed · ' + orderNumber(result.order.id);
        status.className = 'confirmation';
      } catch (problem) {
        if (!['stale_version', 'stale_preview'].includes(problem.code)) throw problem;
        await refresh();
        await purchasePreview(holdId, preview.amount_cents);
      }
    }), 'primary wide'));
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
      el('div', {class: 'wallet-order-heading'}, el('div', {},
        el('h2', {}, event.title), el('p', {}, date(event.starts_at, {timeZone:event.timezone,year:'numeric',weekday: 'short', hour: 'numeric', minute: '2-digit'})
          + ' · ' + venue(event.venue_id).name)),
        eventStatus(event) !== 'Scheduled' ? pill(eventStatus(event), event.status) : null),
      el('div', {class: 'wallet-order-meta'}, button(orderNumber(order.id) + ' · ' + count,()=>go('My tickets',order.id),'text-button'),
        el('span', {}, 'Purchased ' + date(order.created_at, {year: 'numeric'})), el('strong', {}, money(order.total_cents,order.currency) + ' paid · ' + order.payment_label)),
      ...order.extras.map(x=>row(x.name,money(x.amount_cents,order.currency))),
      ...(event.venue_notice?[el('p',{},event.venue_notice)]:[]),tickets.map(ticketRow)));
  }
}

function ticketRow(ticket) {
  const event = show(ticket.show_id), place = seat(ticket.seat_id), own = ticket.holder_id === w.owner_person_id;
  const holder = own ? w.owner_name : w.recipients.find(person => person.person_id === ticket.holder_id)?.name || 'Current holder';
  const actions = el('div', {class: 'ticket-actions'}, button('View ticket', () => ticketDetails(ticket), 'outline'));
  if (own && ticket.status === 'active' && ['scheduled','rescheduled'].includes(event.status)
      && transferOpen(event.policy) && Date.parse(now) < Date.parse(event.starts_at)
      && w.recipients.some(person=>person.person_id!==w.owner_person_id)
      && !w.transfers.some(t=>t.display_status==='pending' && t.ticket_ids.includes(ticket.id))) actions.append(button('Transfer', () => transferForm(ticket), 'outline'));
  if (own && ['active', 'pending_delivery', 'cancelled'].includes(ticket.status)
      && event.policy.refund_allowed && Date.parse(now) < Date.parse(event.policy.refund_deadline)) {
    actions.append(button('Refund', () => action(() => refundPreview(ticket)), 'primary'));
  }
  if (!own && ticket.status === 'active' && ['scheduled','rescheduled'].includes(event.status)) {
    actions.append(button('Request return', () => action(() => returnPreview(ticket)), 'outline'));
  }
  const paused = entryPaused(ticket,event);
  const state = paused ? 'Entry paused' : ticket.display_status === 'pending_delivery' ? 'Awaiting delivery' : label(ticket.display_status);
  return el('article', {class: 'wallet-ticket', 'data-ticket': ticket.id},
    el('div', {}, el('h3', {}, seatName(place)), el('p', {class: 'muted'}, 'Holder: ' + holder)),
    pill(state, paused ? 'postponed' : ticket.display_status), actions);
}

function ticketDetails(ticket) {
  const event = show(ticket.show_id), place = seat(ticket.seat_id);
  let text = label(ticket.display_status);
  if (entryPaused(ticket,event)) text=label(event.status)+' · Entry paused';
  else if (event.status === 'cancelled') text = 'Event cancelled';
  else if (ticket.display_status === 'transferred') text = 'Transferred. The current holder has the ticket.';
  else if (ticket.status === 'pending_delivery') text = 'Your mobile ticket will appear after delivery.';
  else if (ticket.status === 'active') text = 'Ready for entry';
  const credentials = w.credentials.filter(item => item.ticket_id === ticket.id);
  open(event.title + ' · ' + place.label,
    row('Ticket', seatName(place)), row('Order', orderNumber(ticket.order_id)),
    el('div', {class: 'demo-pass'}, el('strong', {}, place.label), el('p', {}, text)),
    credentials.some(item => item.invalidated_at) ? el('p', {class: 'muted'}, 'An earlier entry pass was invalidated.') : null);
}
function transferForm(t){const choice=el('select',{'aria-label':'Transfer recipient'},...w.recipients.filter(r=>r.person_id!==w.owner_person_id).map(r=>el('option',{value:r.id},r.name+' · '+r.phone)));open('Choose a transfer recipient',el('p',{},show(t.show_id).title+' · Seat '+seat(t.seat_id).label),el('label',{class:'field'},'Send ticket to',choice),el('p',{class:'muted'},'Your ticket stays yours until the recipient accepts.'),button('Review transfer',()=>action(async()=>{const p=(await write('transfers.preview',{ticket_ids:[t.id],recipient_id:choice.value})).preview;await refresh();const observed=structuredClone(version);open('Review your transfer',row('Recipient',recipient(p.recipient_id).name),row('Seat',p.seat_ids.map(id=>seat(id).label).join(', ')),el('p',{class:'notice-box'},'Once accepted, your old entry pass will no longer work. You can cancel before acceptance.'),button('Send invitation',()=>action(async()=>{await write('transfers.send',{preview_id:p.id},observed);dialog.close();section='Transfers';detailId=null;await refresh();}),'primary wide'));}),'primary wide'));}
async function returnPreview(t){const p=(await write('returns.preview',{ticket_id:t.id})).preview;await refresh();const observed=structuredClone(version);open('Request this ticket back?',row('Seat',seat(t.seat_id).label),row('Current holder',recipient(p.recipient_id).name),el('p',{class:'muted'},'They must approve the return. This request cannot take their ticket.'),button('Request return',()=>action(async()=>{await write('returns.request',{preview_id:p.id},observed);dialog.close();section='Transfers';detailId=null;await refresh();}),'primary wide'));}
async function refundPreview(t){const s=show(t.show_id),ids=s.policy.refund_mode==='whole_order'?w.tickets.filter(k=>k.order_id===t.order_id&&k.status!=='refunded').map(k=>k.id):[t.id],p=(await write('refunds.preview',{ticket_ids:ids})).preview;await refresh();const observed=structuredClone(version);open('Review your refund',row('Tickets',p.seat_ids.map(id=>seat(id).label).join(', ')),row('Ticket value',money(p.face_cents,p.currency)),row('Refundable fees',money(p.fees_cents,p.currency)),row('Fees retained',money(p.retained_cents??0,p.currency)),row('Non-refundable order extras',money(p.extras_cents,p.currency)),row('Refund requested',money(p.amount_cents,p.currency)),el('p',{class:'notice-box'},'Your refund returns to '+orderById(t.order_id).refund_destination+' after payment. Tickets cannot be used while the refund is under review.'),button('Request refund',()=>action(async()=>{await write('refunds.request',{preview_id:p.id},observed);dialog.close();section='Refunds';detailId=null;await refresh();}),'primary wide'));}
function transfers(){content.append(el('h1',{},'Transfers & returns'),el('p',{class:'muted'},'Track invitations you sent and return requests.'));if(!w.transfers.length)content.append(el('div',{class:'empty'},'Your invitations will appear here. Start with a ticket in My tickets.'));for(const t of [...w.transfers].reverse())content.append(el('article',{class:'record-card','data-transfer':t.id},el('div',{class:'record-top'},el('div',{},el('h2',{},(t.kind==='return'?'Return from ':'Ticket to ')+recipient(t.recipient_id).name),el('p',{class:'muted'},show(t.show_id).title+' · '+t.seat_ids.map(id=>seat(id).label).join(', '))),pill(label(t.display_status),t.display_status)),el('p',{class:'small muted'},date(t.created_at,{hour:'numeric',minute:'2-digit'})+' PT'),el('p',{},t.display_status==='accepted'?'The holder changed. The previous holder’s entry pass is invalid.':t.display_status==='pending'?'Waiting for the current holder or recipient. Their decision appears after refresh.':'Holder and credential history is preserved.'),...(t.display_status==='pending'?[button('Cancel invitation',()=>action(async()=>{await write('transfers.cancel',{id:t.id});await refresh();}),'outline')]:[])));}
function refunds(){content.append(el('h1',{},'Refunds'),el('p',{class:'muted'},'Track a refund from request through payment.'));if(!w.refunds.length)content.append(el('div',{class:'empty'},'Eligible tickets show a Refund action in My tickets.'));for(const r of [...w.refunds].reverse().filter(x=>!detailId||x.id===detailId))content.append(el('article',{class:'record-card','data-refund':r.id},el('div',{class:'record-top'},el('div',{},el('h2',{},show(r.show_id).title),el('p',{class:'muted'},r.seat_ids.map(id=>seat(id).label).join(', ')+' · '+orderNumber(r.order_id))),el('strong',{class:'refund-amount'},money(r.amount_cents,r.currency))),el('div',{class:'refund-steps'},...['requested','approved','processing','paid'].map((n,i)=>el('span',{class:['requested','approved','processing','paid'].indexOf(r.status)>=i?'done':''},el('i',{},i+1),label(n)))),button('View refund for '+orderNumber(r.order_id),()=>go('Refunds',r.id),'text-button'),pill(label(r.status),r.status),row('Original payment',orderById(r.order_id).payment_label),row('Refund destination',orderById(r.order_id).payment_label),row('Refundable ticket value',money(r.face_cents,r.currency)),row('Refundable fees',money(r.fees_cents,r.currency))));}
function activity(){content.append(el('h1',{},'Activity'),el('p',{class:'muted'},'Order, transfer, event and refund notices remain in your history.'));for(const n of [...w.notices].reverse())content.append(el('article',{class:'activity-item'},el('span',{class:'activity-dot'}),el('div',{},el('h3',{},n.title),el('p',{},n.text),el('small',{class:'muted'},date(n.at,{hour:'numeric',minute:'2-digit'})+' PT'))));if(!w.notices.length)content.append(el('div',{class:'empty'},'New activity will appear here.'));}
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));await restore();}catch(e){error(e);}
setInterval(()=>{if(w&&!busy&&!dialog.open&&['Transfers','Refunds','My tickets'].includes(section)&&(w.transfers.some(t=>t.display_status==='pending')||w.refunds.some(r=>!['paid','rejected'].includes(r.status))||w.tickets.some(t=>t.status==='pending_delivery')))action(refresh).catch(error);},2000);

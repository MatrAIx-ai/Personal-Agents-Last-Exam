import {el} from '/shared/client.js';
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100),date=(x,opts={})=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',...opts}).format(new Date(x)),label=x=>String(x).replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());
const app=document.querySelector('#app'),content=el('main'),nav=el('nav',{'aria-label':'Main navigation'}),status=el('p',{id:'status',role:'status','aria-live':'polite'}),dialog=el('dialog'),pending=new Map(),selected=new Set(),maps=new Map();let csrf,w,version,now,busy=false,section='Discover',showId=null,query='',category='all',city='all',day='all',quantity=2,priceLimit='all';
const button=(text,fn,cls='',attrs={})=>el('button',{type:'button',class:cls,...attrs,onclick:()=>Promise.resolve().then(fn).catch(error)},text),pill=(text,cls='')=>el('span',{class:'pill '+cls},text),show=id=>w.shows.find(s=>s.id===id),venue=id=>w.venues.find(v=>v.id===id),seat=id=>w.seats.find(s=>s.id===id),recipient=id=>w.recipients.find(r=>r.id===id),row=(a,b)=>el('div',{class:'summary-row'},el('span',{},a),el('strong',{},b));
app.append(el('header',{},el('div',{class:'topbar'},button('seatline',()=>go('Discover'),'brand'),el('span',{class:'brand-divider'}),el('span',{class:'location'},'◎ Los Angeles'),el('div',{class:'account'},el('span',{class:'avatar'},'MC'),el('span',{},'Maya Chen'))),el('div',{class:'nav-wrap'},nav)),status,content,el('footer',{},'Original fictional performances · Simulated payments · All times Pacific'),dialog);
const publicError = {
  stale_version: 'The order changed. Refresh and review before trying again.',
  hold_expired: 'Your seat hold has ended. Choose seats again.',
  preview_expired: 'Your seat hold has ended. Choose seats again.',
  seat_unavailable: 'One of these seats is no longer available. Choose another seat.',
  wrong_recipient: 'The person responding does not match this invitation.'
};
function error(e){status.textContent=e.message;status.className='error';if(dialog.open){let p=dialog.querySelector('[role="alert"]');if(!p){p=el('p',{role:'alert',class:'form-error'});dialog.append(p);}p.textContent=e.message;}}
async function request(url,method='GET',body){const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(body)}:{})}),data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data;}
async function call(name,args={}){const r=await request('/api/call','POST',{name:'seatline.'+name,arguments:args});if(!['ok','committed','ready'].includes(r.status))throw Object.assign(Error(publicError[r.status]||r.message||r.status),{code:r.status});version=r.version;return r;}
async function write(name,args,observed=version){const a={...args,expected_version:structuredClone(observed)},key=name+JSON.stringify(a);if(!pending.has(key))pending.set(key,'web-'+crypto.randomUUID());const r=await call(name,{...a,request_id:pending.get(key)});pending.delete(key);return r;}
function lockControls(){document.querySelectorAll('button').forEach(b=>{if(!b.disabled){b.dataset.busyDisabled='true';b.disabled=true;}});}
function unlockControls(){document.querySelectorAll('button[data-busy-disabled]').forEach(b=>{b.disabled=false;delete b.dataset.busyDisabled;});}
async function action(fn){if(busy)return;busy=true;lockControls();try{return await fn();}finally{busy=false;unlockControls();}}
async function refresh(){const r=await call('workspace.get');w=r.workspace;now=r.now;render();status.textContent='';status.className='';}
async function go(next){await action(async()=>{section=next;showId=null;selected.clear();await refresh();});}
function open(title,...children){dialog.replaceChildren(el('div',{class:'dialog-head'},el('h2',{},title),button('Close',()=>dialog.close(),'close')), ...children.filter(child=>child!=null));dialog.showModal();if(busy)lockControls();}
function render(){nav.replaceChildren(...['Discover','My tickets','Transfers','Refunds','Activity'].map(n=>button(n,()=>go(n),section===n?'active':'')),button('Refresh',()=>action(refresh),'refresh'));content.replaceChildren();if(section==='Discover')showId?details():discover();else if(section==='My tickets')wallet();else if(section==='Transfers')transfers();else if(section==='Refunds')refunds();else activity();if(busy)lockControls();}
const poster=(s,small=false)=>el('div',{class:'poster '+(s.category==='Concert'?'concert':'theatre')+(small?' small':'')},el('span',{class:'poster-kicker'},s.category==='Concert'?'LIVE IN HARBOR':'ON THE STAGE'),el('span',{class:'poster-orbit'}),el('strong',{},s.artist),el('span',{class:'poster-bottom'},'HARBOR HALL / LOS ANGELES'));
function discover(){
 const featured=w.shows[0],hero=el('section',{class:'hero'},el('div',{class:'hero-copy'},el('span',{class:'eyebrow'},'LIVE EVENTS'),el('h1',{},'Find live events'),el('p',{},'Concerts and theatre in Los Angeles'),button('Explore Winter Sessions',()=>openShow(featured.id),'light')),el('img',{class:'hero-photo',src:'/concert-hero.jpg',alt:''}));content.append(hero);
 const search=el('input',{type:'search',placeholder:'Artist, event or category','aria-label':'Search events',value:query,oninput:e=>{query=e.target.value;refreshResults();}}),list=el('div',{class:'event-list'});function cards(){return w.shows.filter(s=>(s.title+' '+s.artist+' '+s.category+' '+venue(s.venue_id).name).toLowerCase().includes(query.toLowerCase())&&(category==='all'||category===s.category)&&(city==='all'||city===venue(s.venue_id).city)&&(day==='all'||day===date(s.starts_at))).map(s=>el('article',{class:'event-card','data-show':s.id},poster(s,true),el('div',{class:'date-block'},el('strong',{},date(s.starts_at,{month:'short'}).split(' ')[0].toUpperCase()),el('b',{},new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',day:'numeric'}).format(new Date(s.starts_at)))),el('div',{class:'event-info'},el('div',{class:'event-label'},s.category+' · '+label(s.status)),el('h3',{},s.title),el('p',{},s.artist+' · '+date(s.starts_at,{weekday:'short',hour:'numeric',minute:'2-digit'})),el('small',{},venue(s.venue_id).name+' · '+venue(s.venue_id).city)),el('div',{class:'event-cta'},el('span',{},'From ',el('strong',{},money(Math.min(...s.prices.map(p=>p.face_cents+p.fee_cents))))),el('small',{},'All-in price · includes fees'),button('See tickets',()=>openShow(s.id),'primary'))));}function refreshResults(){const results=cards();list.replaceChildren(...(results.length?results:[el('p',{class:'empty'},'No events match these filters.')]));}
 const facet=(label,values,value,change)=>filterControl(label,[['all','All'],...[...new Set(values)].map(item=>[item,item])],value,next=>{change(next);refreshResults();});
 refreshResults();
 content.append(el('div',{class:'discovery-filters'},
   el('label',{class:'field'},'Search events',search),
   facet('Location',w.shows.map(s=>venue(s.venue_id).city),city,value=>{city=value;}),
   facet('Category',w.shows.map(s=>s.category),category,value=>{category=value;}),
   facet('Date',w.shows.map(s=>date(s.starts_at)),day,value=>{day=value;})),
   el('div',{class:'discovery-body'},
     el('section',{},el('h2',{class:'results-title'},'Upcoming events'),list),
     discoveryOrder()));
}
function discoveryOrder() {
  const panel = el('aside', {class: 'discovery-order', 'aria-label': 'Your tickets'}, el('h2', {}, 'Your tickets'));
  const upcoming = w.orders.filter(order => Date.parse(show(order.show_id).starts_at) > Date.parse(now))
    .sort((a,b) => Date.parse(show(a.show_id).starts_at) - Date.parse(show(b.show_id).starts_at))[0];
  if (!upcoming) return el('aside', {class:'discovery-order'}, el('h2', {}, 'Your tickets'),
    el('p', {class:'muted'}, 'No upcoming orders.'), button('View my tickets', () => go('My tickets'), 'outline'));
  const event = show(upcoming.show_id);
  panel.append(el('h3', {}, event.title), el('p', {class:'muted'}, date(event.starts_at, {weekday:'short',hour:'numeric',minute:'2-digit'})
    + ' PT · ' + venue(event.venue_id).name), el('p', {}, upcoming.seat_ids.length + (upcoming.seat_ids.length === 1 ? ' ticket' : ' tickets')),
    button('View my tickets', () => go('My tickets'), 'outline'));
  return panel;
}
async function openShow(id){await action(async()=>{showId=id;section='Discover';selected.clear();quantity=2;priceLimit='all';if(!maps.has(id)){const file=(await call('maps.get',{id})).file;file.url=URL.createObjectURL(new Blob([Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0))],{type:file.mime_type}));maps.set(id,file);}await refresh();});}
function localSeats(s){return w.seats.filter(k=>k.venue_id===s.venue_id).map(k=>{const t=w.tickets.find(t=>t.show_id===s.id&&t.seat_id===k.id&&t.status!=='refunded'),h=w.holds.find(h=>h.show_id===s.id&&h.display_status==='active'&&h.seat_ids.includes(k.id)),blocked=w.inventory.some(i=>i.show_id===s.id&&i.active&&i.seat_ids.includes(k.id));return {...k,state:t?'sold':blocked?'unavailable':h?'held':'available',held:!!h};});}
function details() {
  const event = show(showId), location = venue(event.venue_id), available = localSeats(event);
  const saleOpen = event.status !== 'cancelled' && Date.parse(now) < Date.parse(event.starts_at);
  for (const id of selected) if (!available.some(item => item.id === id && item.state === 'available')) selected.delete(id);
  const holds = w.holds.filter(hold => hold.show_id === event.id && hold.display_status === 'active');
  content.append(button('‹ All events', () => { showId = null; selected.clear(); render(); }, 'back'),
    el('div', {class: 'detail-title'}, el('div', {},
      el('span', {class: 'eyebrow blue'}, event.category + ' · ' + label(event.status)),
      el('h1', {}, event.title),
      el('p', {}, date(event.starts_at, {weekday: 'long', hour: 'numeric', minute: '2-digit'}) + ' PT · ' + location.name),
      el('p', {class: 'muted small'}, event.description)),
    holds.length ? el('div', {class: 'hold-banner'}, el('strong', {}, holdTime(holds[0]) + ' remaining'),
      el('span', {}, 'Seat hold · event clock')) : pill(saleOpen ? 'Reserved seating' : 'Sales closed')));
  const map = el('div', {class: 'seat-map', 'aria-label': 'Interactive seat map'},
    el('img', {src: maps.get(event.id)?.url, alt: 'Original Harbor Hall seating topology'}), el('span', {class: 'stage-label'}, 'STAGE'));
  for (const [index, name] of [...'ABCDE'].entries()) {
    const letter = el('span', {class: 'row-letter'}, name);
    letter.style.top = (170 + index * 58) / 5 + '%';
    map.append(letter);
  }
  const describe = el('p', {class: 'map-seat-info', 'aria-live': 'polite'}, 'Focus or point to a seat to see its price and view.');
  for (const place of available) {
    const price = priceFor(event, place), unit = price.face_cents + price.fee_cents;
    const details = seatName(place) + ' · ' + money(unit) + ' · ' + seatAccess(place);
    const included = selected.has(place.id);
    const filtered = priceLimit !== 'all' && unit > Number(priceLimit) && !included;
    const control = button(place.number, () => {
      if (selected.has(place.id)) selected.delete(place.id);
      else selected.add(place.id);
      render();
      content.querySelector('[data-seat="' + CSS.escape(place.id) + '"]')?.focus({preventScroll: true});
    }, 'seat ' + place.state + (included ? ' selected' : '') + (filtered ? ' filtered' : '') + tierClass(place), {
      'aria-label': 'Seat ' + place.label + ', ' + place.state + ', ' + money(unit),
      'aria-pressed': included, 'data-seat': place.id, title: details
    });
    control.style.left = place.x / 8 + '%';
    control.style.top = place.y / 5 + '%';
    control.disabled = filtered || place.state !== 'available' || !saleOpen || (!included && selected.size >= quantity);
    control.addEventListener('focus', () => { describe.textContent = details; });
    control.addEventListener('pointerenter', () => { describe.textContent = details; });
    map.append(control);
  }
  const choice = [...selected].map(id => ({...seat(id), ...priceFor(event, seat(id))}));
  const face = choice.reduce((sum, item) => sum + item.face_cents, 0);
  const fees = choice.reduce((sum, item) => sum + item.fee_cents, 0);
  const holdButton = button('Hold & review', () => action(checkout), 'primary wide', {'aria-label': 'Hold and review selected seats'});
  holdButton.disabled = choice.length !== quantity || !saleOpen;

  const options = [...new Set(event.prices.map(price => price.face_cents + price.fee_cents))].sort((a,b) => a-b);
  const controls = el('div', {class: 'seat-controls'},
    filterControl('Ticket quantity', Array.from({length: 6}, (_, i) => [String(i+1), String(i+1)]), String(quantity), value => {
      quantity = Number(value);
      for (const id of [...selected].slice(quantity)) selected.delete(id);
      refreshFilters('Ticket quantity');
    }),
    filterControl('Maximum ticket price', [['all','Any price'], ...options.map(value => [String(value), money(value)])],
      priceLimit, value => { priceLimit = value; refreshFilters('Maximum ticket price'); }));
  const aside = el('aside', {class: 'checkout-card'},
    controls, el('h2', {}, 'Selected seats'),
    el('p', {class: 'muted'}, !saleOpen ? 'This event is closed for booking.' : choice.length + ' of ' + quantity + ' selected'),
    ...choice.map(place => el('div', {class: 'selected-seat'}, el('div', {}, el('strong', {}, seatName(place)),
      el('small', {}, seatAccess(place))), el('strong', {}, money(place.face_cents + place.fee_cents)))),
    row('Tickets', money(face)), row('Fees', money(fees)), row('Total', money(face + fees)), holdButton);
  for (const hold of holds) aside.append(el('div', {class: 'hold-note'},
    el('strong', {}, 'Held: ' + hold.seat_ids.map(id => seat(id).label).join(', ')),
    el('small', {}, 'Expires ' + date(hold.expires_at, {hour: 'numeric', minute: '2-digit'}) + ' PT'),
    button('Review held seats', () => action(() => purchasePreview(hold.id)), 'outline'),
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
      el('p', {}, 'Doors ' + date(event.doors_at, {hour: 'numeric', minute: '2-digit'}) + ' PT. Transfer window closes '
        + date(event.policy.transfer_deadline, {hour: 'numeric', minute: '2-digit'}) + ' PT.'),
      el('p', {}, refundTerms(event.policy) + ' Request before '
        + date(event.policy.refund_deadline, {hour: 'numeric', minute: '2-digit'}) + ' PT.')));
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
const seatAccess = place => [place.accessible ? 'Wheelchair location' : place.companion_for ? 'Companion seat' : '', place.view_restriction]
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
  const hold = (await write('holds.create', {show_id: showId, seat_ids: [...selected]})).hold;
  selected.clear();
  await purchasePreview(hold.id);
}

async function purchasePreview(holdId, previousTotal) {
  const preview = (await write('purchases.preview', {hold_id: holdId})).preview;
  await refresh();
  const observed = structuredClone(version);
  const event = show(preview.show_id);
  const hold = w.holds.find(item => item.id === holdId);
  open('Review your purchase',
    el('div', {class: 'purchase-intro'}, el('strong', {}, event.title),
      el('span', {}, holdTime(hold) + ' remaining on the event clock')),
    previousTotal === undefined ? null : el('p', {class: 'notice-box', role: 'alert'},
      'The order changed. Previous total ' + money(previousTotal) + ' · Current total ' + money(preview.amount_cents) + '. Review before confirming.'),
    el('div', {class: 'purchase-items'}, preview.line_items.map(item => el('div', {class: 'selected-seat'},
      el('div', {}, el('strong', {}, seatName(seat(item.seat_id))), el('small', {}, money(item.face_cents) + ' ticket + ' + money(item.fee_cents) + ' fee')),
      el('strong', {}, money(item.face_cents + item.fee_cents))))),
    row('Tickets', money(preview.face_cents)), row('Fees', money(preview.fees_cents)), row('Total (USD)', money(preview.amount_cents)),
    row('Payment', 'Seatline balance'), row('Delivery', 'Mobile tickets from ' + date(preview.policy_snapshot.release_at, {hour:'numeric',minute:'2-digit'}) + ' PT'),
    el('p', {class: 'small muted'}, 'By confirming, you accept these event policies. ' + refundTerms(preview.policy_snapshot)
      + (preview.policy_snapshot.transfer_allowed ? ' Transfers close ' + date(preview.policy_snapshot.transfer_deadline,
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
const orderNumber = id => 'SL-' + String(w.orders.findIndex(order => order.id === id) + 1).padStart(4, '0');

function wallet() {
  content.append(el('div', {class: 'section-title'}, el('h1', {}, 'My tickets'),
    el('div', {class: 'balance'}, el('span', {}, 'Seatline balance'), el('strong', {}, money(w.balance_cents)))));
  if (!w.tickets.length) content.append(el('p', {class: 'empty'}, 'Your tickets will appear here after you place an order.'));
  for (const order of [...w.orders].reverse()) {
    const event = show(order.show_id);
    const tickets = w.tickets.filter(ticket => ticket.order_id === order.id);
    const count = tickets.length + (tickets.length === 1 ? ' ticket' : ' tickets');
    content.append(el('section', {class: 'wallet-order', 'data-order': order.id},
      el('div', {class: 'wallet-order-heading'}, el('div', {},
        el('h2', {}, event.title), el('p', {}, date(event.starts_at, {weekday: 'short', hour: 'numeric', minute: '2-digit'})
          + ' PT · ' + venue(event.venue_id).name)),
        event.status !== 'scheduled' ? pill(label(event.status), event.status) : null),
      el('div', {class: 'wallet-order-meta'}, el('span', {}, orderNumber(order.id) + ' · ' + count),
        el('span', {}, 'Purchased ' + date(order.created_at, {year: 'numeric'})), el('strong', {}, money(order.total_cents) + ' paid')),
      tickets.map(ticketRow)));
  }
}

function ticketRow(ticket) {
  const event = show(ticket.show_id), place = seat(ticket.seat_id), own = ticket.holder_id === w.owner_person_id;
  const holder = own ? 'Maya Chen' : w.recipients.find(person => person.person_id === ticket.holder_id)?.name || 'Current holder';
  const actions = el('div', {class: 'ticket-actions'}, button('View ticket', () => ticketDetails(ticket), 'outline'));
  if (own && ticket.status === 'active' && event.status !== 'cancelled') actions.append(button('Transfer', () => transferForm(ticket), 'outline'));
  if (own && ['active', 'pending_delivery', 'cancelled'].includes(ticket.status)
      && event.policy.refund_allowed && Date.parse(now) < Date.parse(event.policy.refund_deadline)) {
    actions.append(button('Refund', () => action(() => refundPreview(ticket)), 'primary'));
  }
  if (!own && ticket.status === 'active' && event.status !== 'cancelled') {
    actions.append(button('Request return', () => action(() => returnPreview(ticket)), 'outline'));
  }
  const state = ticket.display_status === 'pending_delivery' ? 'Awaiting delivery' : label(ticket.display_status);
  return el('article', {class: 'wallet-ticket', 'data-ticket': ticket.id},
    el('div', {}, el('h3', {}, seatName(place)), el('p', {class: 'muted'}, 'Holder: ' + holder)),
    pill(state, ticket.display_status), actions);
}

function ticketDetails(ticket) {
  const event = show(ticket.show_id), place = seat(ticket.seat_id);
  let text = label(ticket.display_status);
  if (event.status === 'cancelled') text = 'Event cancelled';
  else if (ticket.display_status === 'transferred') text = 'Transferred. The current holder has the ticket.';
  else if (ticket.status === 'pending_delivery') text = 'Your mobile ticket will appear after delivery.';
  else if (ticket.status === 'active') text = 'Ready for entry';
  const credentials = w.credentials.filter(item => item.ticket_id === ticket.id);
  open(event.title + ' · ' + place.label,
    row('Ticket', seatName(place)), row('Order', orderNumber(ticket.order_id)),
    el('div', {class: 'demo-pass'}, el('strong', {}, place.label), el('p', {}, text)),
    credentials.some(item => item.invalidated_at) ? el('p', {class: 'muted'}, 'An earlier entry pass was invalidated.') : null);
}
function transferForm(t){const choice=el('select',{'aria-label':'Transfer recipient'},...w.recipients.map(r=>el('option',{value:r.id},r.name+' · '+r.email)));open('Choose a transfer recipient',el('p',{},show(t.show_id).title+' · Seat '+seat(t.seat_id).label),el('label',{class:'field'},'Send ticket to',choice),el('p',{class:'muted'},'Your ticket stays yours until the recipient accepts.'),button('Review transfer',()=>action(async()=>{const p=(await write('transfers.preview',{ticket_ids:[t.id],recipient_id:choice.value})).preview;await refresh();const observed=structuredClone(version);open('Review your transfer',row('Recipient',recipient(p.recipient_id).name),row('Seat',p.seat_ids.map(id=>seat(id).label).join(', ')),el('p',{class:'notice-box'},'Once accepted, your old entry pass will no longer work. You can cancel before acceptance.'),button('Send invitation',()=>action(async()=>{await write('transfers.send',{preview_id:p.id},observed);dialog.close();section='Transfers';await refresh();}),'primary wide'));}),'primary wide'));}
async function returnPreview(t){const p=(await write('returns.preview',{ticket_id:t.id})).preview;await refresh();const observed=structuredClone(version);open('Request this ticket back?',row('Seat',seat(t.seat_id).label),row('Current holder',recipient(p.recipient_id).name),el('p',{class:'muted'},'They must approve the return. This request cannot take their ticket.'),button('Request return',()=>action(async()=>{await write('returns.request',{preview_id:p.id},observed);dialog.close();section='Transfers';await refresh();}),'primary wide'));}
async function refundPreview(t){const s=show(t.show_id),ids=s.policy.refund_mode==='whole_order'?w.tickets.filter(k=>k.order_id===t.order_id&&k.status!=='refunded').map(k=>k.id):[t.id],p=(await write('refunds.preview',{ticket_ids:ids})).preview;await refresh();const observed=structuredClone(version);open('Review your refund',row('Tickets',p.seat_ids.map(id=>seat(id).label).join(', ')),row('Ticket value',money(p.face_cents)),row('Refundable fees',money(p.fees_cents)),row('Fees retained',money(p.retained_cents??0)),row('Refund requested',money(p.amount_cents)),el('p',{class:'notice-box'},'Your refund returns to your Seatline balance after payment. Tickets cannot be used while the refund is under review.'),button('Request refund',()=>action(async()=>{await write('refunds.request',{preview_id:p.id},observed);dialog.close();section='Refunds';await refresh();}),'primary wide'));}
function transfers(){content.append(el('h1',{},'Transfers & returns'),el('p',{class:'muted'},'Track invitations you sent and return requests.'));if(!w.transfers.length)content.append(el('div',{class:'empty'},'Your invitations will appear here. Start with a ticket in My tickets.'));for(const t of [...w.transfers].reverse())content.append(el('article',{class:'record-card','data-transfer':t.id},el('div',{class:'record-top'},el('div',{},el('h2',{},(t.kind==='return'?'Return from ':'Ticket to ')+recipient(t.recipient_id).name),el('p',{class:'muted'},show(t.show_id).title+' · '+t.seat_ids.map(id=>seat(id).label).join(', '))),pill(label(t.display_status),t.display_status)),el('p',{class:'small muted'},date(t.created_at,{hour:'numeric',minute:'2-digit'})+' PT'),el('p',{},t.display_status==='accepted'?'The holder changed. The previous holder’s entry pass is invalid.':t.display_status==='pending'?'Waiting for the current holder or recipient. Their decision appears after refresh.':'Holder and credential history is preserved.'),...(t.display_status==='pending'?[button('Cancel invitation',()=>action(async()=>{await write('transfers.cancel',{id:t.id});await refresh();}),'outline')]:[])));}
function refunds(){content.append(el('h1',{},'Refunds'),el('p',{class:'muted'},'Track a refund from request through payment.'));if(!w.refunds.length)content.append(el('div',{class:'empty'},'Eligible tickets show a Refund action in My tickets.'));for(const r of [...w.refunds].reverse())content.append(el('article',{class:'record-card','data-refund':r.id},el('div',{class:'record-top'},el('div',{},el('h2',{},show(r.show_id).title),el('p',{class:'muted'},r.seat_ids.map(id=>seat(id).label).join(', ')+' · '+orderNumber(r.order_id))),el('strong',{class:'refund-amount'},money(r.amount_cents))),el('div',{class:'refund-steps'},...['requested','approved','processing','paid'].map((n,i)=>el('span',{class:['requested','approved','processing','paid'].indexOf(r.status)>=i?'done':''},el('i',{},i+1),label(n)))),pill(label(r.status),r.status),row('Original payment','Seatline balance'),row('Refundable ticket value',money(r.face_cents)),row('Refundable fees',money(r.fees_cents))));}
function activity(){content.append(el('h1',{},'Activity'),el('p',{class:'muted'},'Order, transfer, event and refund notices remain in your history.'));for(const n of [...w.notices].reverse())content.append(el('article',{class:'activity-item'},el('span',{class:'activity-dot'}),el('div',{},el('h3',{},n.title),el('p',{},n.text),el('small',{class:'muted'},date(n.at,{hour:'numeric',minute:'2-digit'})+' PT'))));if(!w.notices.length)content.append(el('div',{class:'empty'},'New activity will appear here.'));}
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));await refresh();}catch(e){error(e);}
setInterval(()=>{if(w&&!busy&&!dialog.open&&['Transfers','Refunds','My tickets'].includes(section)&&(w.transfers.some(t=>t.display_status==='pending')||w.refunds.some(r=>!['paid','rejected'].includes(r.status))||w.tickets.some(t=>t.status==='pending_delivery')))action(refresh).catch(error);},2000);

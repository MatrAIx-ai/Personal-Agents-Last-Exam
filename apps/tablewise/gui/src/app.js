import {el, download} from '/shared/client.js';

const decode = value => Uint8Array.from(atob(value), byte => byte.charCodeAt(0));
const atlas = new Image();
atlas.src = URL.createObjectURL(new Blob([decode(PHOTO_ATLAS)], {type:'image/jpeg'}));
const photoTiles = atlas.decode().then(()=>{
  const tileWidth = Math.floor(atlas.naturalWidth/3), tileHeight = Math.floor(atlas.naturalHeight/2);
  return Promise.all(Array.from({length:6},(_,index)=>new Promise(resolve=>{
    const tile = document.createElement('canvas');
    tile.width = tileWidth;
    tile.height = tileHeight;
    tile.getContext('2d').drawImage(atlas,index%3*tileWidth,Math.floor(index/3)*tileHeight,tileWidth,tileHeight,
      0,0,tileWidth,tileHeight);
    tile.toBlob(blob=>resolve(blob?URL.createObjectURL(blob):''),'image/jpeg',.88);
  })));
}).catch(()=>[]);
const styles = new CSSStyleSheet();
styles.replaceSync(APP_STYLES);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];

const zone = 'America/Los_Angeles';
const cash = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
const dayFormat = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const dateFormat = new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const timeFormat = new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const hourMinute = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const money = cents => cash.format(cents / 100);
const when = value => dateFormat.format(new Date(value));
const localDate = value => dayFormat.format(new Date(value));
const timeOf = value => timeFormat.format(new Date(value));
const timeValue = value => hourMinute.format(new Date(value));
const statusName = status => ({confirmed:'Confirmed',cancelled:'Cancelled',attended:'Attended',no_show:'No-show',
  pending:'Pending',quoted:'Quote received',accepted:'Accepted',invited:'Invited',declined:'Declined'}[status] || status);
const routes = {discover:'Discover',reservations:'My reservations',groups:'Group dining',plan:'Dining plan',history:'History'};
const root = document.querySelector('#app');
const status = el('p',{id:'status',role:'status','aria-live':'polite'});
const nav = el('nav',{'aria-label':'Tablewise navigation'});
const content = el('div',{id:'view'});
const dialog = el('dialog',{'aria-labelledby':'dialog-title'});
const profile = el('span',{class:'profile'});
const filters = {query:'',date:'',party:2,time:'',cuisine:'',price:''};
const pendingWrites = new Map();
let csrf, workspace, activePlan, version, now, busy = false, searchDraft = {};
let releaseRules = [], section = 'discover', routeId = null, menuDocument = null, chosenVenue = null, showMap = !window.matchMedia('(max-width:850px)').matches;
const button = (label, handler, className = '', attributes = {}) =>
  el('button',{type:'button',class:className,...attributes,onclick:()=>Promise.resolve().then(handler).catch(showError)},label);
const row = (label, value, className = '') =>
  el('div',{class:'row '+className},el('span',{},label),el('span',{},value));
const field = (label, control) => el('label',{class:'field'},el('span',{},label),control);
const option = (value, label, selected) => el('option',{value,selected:value===selected},label);
const venue = id => workspace.venues.find(item=>item.id===id);
const venuePositions = {
  'venue-1':[52,40], 'venue-2':[68,65], 'venue-3':[67,50],
  'venue-4':[87,25], 'venue-5':[45,33], 'venue-6':[19,70]
};
const activeReservations = () => workspace.reservations.filter(item=>
  workspace.plans.some(plan=>plan.id===item.plan_id&&plan.status==='active'));
const clearStatus = () => {status.textContent='';status.className='';};
root.append(el('header',{class:'site-header'},el('div',{class:'header-inner'},
  el('a',{class:'brand',href:'#discover','aria-label':'Tablewise home'},el('span',{class:'brand-mark','aria-hidden':'true'},'T'),'Tablewise'),
  el('span',{class:'location-label'},'Los Angeles'),nav,profile,button('Refresh',()=>action(refresh),'quiet'))),
  el('main',{},status,content),dialog);

function showError(error) {
  status.textContent = error.message;
  status.className = 'error';
  if (!dialog.open) return;
  let message = dialog.querySelector('.form-error');
  if (!message) {
    message = el('p',{class:'form-error',role:'alert'});
    dialog.querySelector('.dialog-actions').before(message);
  }
  message.textContent = error.message;
}

async function request(url, method = 'GET', value) {
  const response = await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},
    ...(method==='POST'?{body:JSON.stringify(value)}:{})});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Request failed.');
  return result;
}

async function call(name, args = {}) {
  const result = await request('/api/call','POST',{name:'tablewise.'+name,arguments:args});
  if (!['ok','ready','committed'].includes(result.status)) throw Object.assign(Error(result.message || result.status),{code:result.status});
  version = result.version;
  return result;
}

async function write(name, args, observed = version) {
  const values = {...args,expected_version:observed};
  const signature = name+JSON.stringify(values);
  if (!pendingWrites.has(signature)) pendingWrites.set(signature,'web-'+crypto.randomUUID());
  const result = await call(name,{...values,request_id:pendingWrites.get(signature)});
  pendingWrites.delete(signature);
  return result;
}

async function refresh() {
  const result = await call('workspace.get');
  workspace = result.workspace;
  now = result.now;
  releaseRules = result.release_rules;
  if (!filters.date) {
    const upcoming = workspace.slots.find(slot=>Date.parse(slot.starts_at)>Date.parse(now));
    filters.date = localDate(upcoming?.starts_at || now);
  }
  if (section==='plan') activePlan = await call('plans.get');
  if (section==='venue') menuDocument = venue(routeId) ? await readMenu(routeId) : null;
  render();
  clearStatus();
}

async function action(operation) {
  if (busy) return;
  busy = true;
  root.setAttribute('aria-busy','true');
  const controls = [...document.querySelectorAll('button:not(:disabled)')];
  for (const control of controls) control.disabled = true;
  try { await operation(); }
  finally {
    busy = false;
    root.setAttribute('aria-busy','false');
    for (const control of controls) control.disabled = false;
  }
}

function open(title, nodes, actions = []) {
  dialog.replaceChildren(el('div',{class:'dialog-header'},el('h2',{id:'dialog-title'},title)),
    el('div',{class:'dialog-content'},...nodes),el('div',{class:'actions dialog-actions'},...actions,
      button('Close',()=>dialog.close(),'quiet')));
  if (!dialog.open) dialog.showModal();
}

function readRoute() {
  const [route,id] = location.hash.slice(1).split('/');
  section = Object.hasOwn(routes,route) || ['venue','checkout'].includes(route) ? route : 'discover';
  routeId = id || null;
}

async function navigate(route, id = null) {
  const target = '#'+route+(id?'/'+id:'');
  if (location.hash!==target) history.pushState(null,'',target);
  readRoute();
  await refresh();
}

window.addEventListener('popstate',()=>{
  if (dialog.open) dialog.close();
  readRoute();
  action(refresh).catch(showError);
});

function grantFor(slot, guests, charge = 0) {
  const day = localDate(slot.starts_at);
  const grant = workspace.grants.filter(item=>!item.revoked&&Date.parse(item.expires_at)>Date.parse(now)&&
    item.venues.includes(slot.venue_id)&&item.date_from<=day&&day<=item.date_to&&
    guests<=item.max_party_size&&charge<=item.max_charge_cents)
    .sort((a,b)=>Date.parse(b.expires_at)-Date.parse(a.expires_at))[0];
  if (!grant) throw Error('Current authorization does not cover this venue, date, group size, or charge.');
  return grant.id;
}

function render() {
  nav.replaceChildren(...Object.entries(routes).map(([route,label])=>
    button(label,()=>action(()=>navigate(route)),'nav-item',{'aria-current':route===section?'page':null})));
  root.dataset.view = section;
  profile.textContent = workspace.plans.find(item=>item.status==='active')
    ?.participants.find(item=>item.person_id===workspace.owner_person_id)?.name || '';
  content.replaceChildren();
  ({discover, venue:renderVenue, checkout:renderCheckout, reservations, groups, plan:renderPlan, history:renderHistory}[section])();
}

function searchForm() {
  const current = {...filters,...searchDraft};
  const day = el('input',{type:'date','aria-label':'Dining date',value:current.date,required:true});
  const time = el('select',{'aria-label':'Dining time'},option('','Any time',current.time),
    ...[['17:00','5:00 PM'],['19:00','7:00 PM'],['21:00','9:00 PM']].map(([value,label])=>option(value,label,current.time)));
  const party = el('select',{'aria-label':'Party size'},...Array.from({length:16},(_,index)=>
    option(index+1,index===0?'1 person':(index+1)+' people',current.party)));
  const search = el('input',{type:'search',placeholder:'Restaurant, neighborhood, or cuisine',
    'aria-label':'Find a restaurant',value:current.query});
  const values = () => ({date:day.value,time:time.value,party:Number(party.value),query:search.value});
  return el('form',{class:'search',oninput:()=>{searchDraft=values();},onsubmit:event=>{
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    Object.assign(filters,values(),{query:search.value.trim()});
    searchDraft = {};
    chosenVenue = null;
    action(refresh).catch(showError);
  }},field('Date',day),field('Time',time),field('Party',party),field('Where',search),
    el('button',{type:'submit',class:'primary'},'Find a table'));
}

function availableSlots(restaurant) {
  return workspace.slots.filter(slot=>{
    if (slot.venue_id!==restaurant.id || localDate(slot.starts_at)!==filters.date ||
      (filters.time && timeValue(slot.starts_at)!==filters.time) || Date.parse(slot.starts_at)<=Date.parse(now)) return false;
    const held = workspace.holds.filter(hold=>hold.slot_id===slot.id&&hold.status==='held'&&
      Date.parse(hold.expires_at)>Date.parse(now)).reduce((count,item)=>count+item.party_size,0);
    const booked = workspace.reservations.filter(item=>item.status==='confirmed'&&item.snapshot.slot_id===slot.id)
      .reduce((count,item)=>count+item.guaranteed_headcount,0);
    return slot.capacity-slot.external_booked_seats-held-booked>=filters.party;
  });
}

function photo(restaurant) {
  const image = el('img',{class:'venue-photo','data-photo':restaurant.id,
    alt:'Illustrative dining room for '+restaurant.name,width:360,height:360});
  const index = Number(restaurant.id.split('-')[1])-1;
  photoTiles.then(tiles=>{if(tiles[index])image.src=tiles[index];});
  return image;
}

function slotControls(restaurant, slots) {
  const opening = releaseRules.find(rule=>rule.venue_id===restaurant.id&&rule.date===filters.date);
  return el('div',{class:'times','aria-label':'Available times'},...(slots.length
    ? slots.map(slot=>button(timeOf(slot.starts_at),()=>action(()=>startBooking(slot)),'slot'))
    : [el('p',{class:'muted'},opening?'Booking opens '+when(opening.opens_at):'No tables for this party and date')]));
}

function discover() {
  const cuisines = [...new Set(workspace.venues.map(restaurant=>restaurant.cuisine))].sort();
  const cuisine = el('select',{'aria-label':'Cuisine'},option('','All cuisines',filters.cuisine),
    ...cuisines.map(value=>option(value,value,filters.cuisine)));
  const price = el('select',{'aria-label':'Price per guest'},option('','Any price',filters.price),
    ...[7500,10000,15000,20000].map(value=>option(String(value),'Up to '+money(value),filters.price)));
  cuisine.addEventListener('change',()=>{filters.cuisine=cuisine.value;chosenVenue=null;render();document.querySelector('[aria-label="Cuisine"]').focus();});
  price.addEventListener('change',()=>{filters.price=price.value;chosenVenue=null;render();document.querySelector('[aria-label="Price per guest"]').focus();});
  const found = workspace.venues.filter(restaurant=>
    (restaurant.name+' '+restaurant.cuisine+' '+restaurant.neighborhood+' Los Angeles').toLowerCase().includes(filters.query.toLowerCase())&&
    restaurant.max_party_size>=filters.party&&(!filters.cuisine||filters.cuisine===restaurant.cuisine)&&
    (!filters.price||restaurant.terms.menu_cents<=Number(filters.price))&&(!filters.time||availableSlots(restaurant).length));
  const list = el('div',{class:'grid','aria-label':'Restaurants'});
  for (const restaurant of found) {
    const slots = availableSlots(restaurant);
    const card = el('article',{class:'card','data-venue':restaurant.id});
    card.append(photo(restaurant),el('div',{class:'card-body'},
      el('div',{class:'card-title'},el('h2',{},restaurant.name),el('strong',{class:'menu-price'},money(restaurant.terms.menu_cents)+' / guest')),
      el('p',{class:'venue-meta'},restaurant.cuisine+' · '+restaurant.neighborhood),
      el('p',{class:'description'},restaurant.description),
      slotControls(restaurant,slots),el('footer',{},button('Menu & details',()=>action(()=>navigate('venue',restaurant.id)),'text-button'),
        button('Group inquiry',()=>inquiry(restaurant),'text-button'))));
    list.append(card);
  }
  if (!found.length) list.append(el('div',{class:'empty'},el('h2',{},'No restaurants match your search'),
    el('p',{},'Try a different time, location, or price.')));
  content.append(el('section',{class:'search-band'},el('h1',{},'Find a table in Los Angeles'),searchForm(),
    el('div',{class:'filters'},cuisine,price,button(showMap?'Hide map':'Show map',()=>{
      showMap=!showMap;render();document.querySelector('.map-toggle').focus();
    },'map-toggle',{'aria-pressed':String(showMap)}))),
    el('div',{class:'discovery-layout'+(showMap?'':' without-map')},
      el('section',{class:'results'},el('p',{class:'results-count'},found.length+' '+(found.length===1?'restaurant':'restaurants')+' in Los Angeles'),list),
      showMap?neighborhoodMap(found):null));
}

function neighborhoodMap(restaurants) {
  const map = el('aside',{class:'neighborhood-map','aria-label':'Los Angeles neighborhood map'});
  const canvas = el('div',{class:'map-canvas'});
  for (const [text,x,y] of [['Los Angeles',51,61],['Hollywood',36,23],['Glendale',62,14],['Pasadena',88,17],
    ['Santa Monica',18,80],['Pacific Ocean',18,93],['East LA',85,68]]) {
    const label = el('span',{class:'map-label','aria-hidden':'true'},text);
    label.style.left = x+'%';
    label.style.top = y+'%';
    canvas.append(label);
  }
  for (const restaurant of restaurants) {
    const point = venuePositions[restaurant.id];
    if (!point) continue;
    const pin = button(String(workspace.venues.indexOf(restaurant)+1),()=>{
      chosenVenue = restaurant.id;
      for (const item of canvas.querySelectorAll('.map-pin')) item.setAttribute('aria-pressed',String(item===pin));
      const card = document.querySelector('[data-venue="'+CSS.escape(restaurant.id)+'"]');
      card.scrollIntoView({block:'nearest'});
      card.querySelector('h2').setAttribute('tabindex','-1');
      card.querySelector('h2').focus({preventScroll:true});
    },'map-pin',{'aria-label':restaurant.name+' · '+restaurant.neighborhood,'aria-pressed':String(chosenVenue===restaurant.id)});
    pin.style.left = point[0]+'%';
    pin.style.top = point[1]+'%';
    canvas.append(pin);
  }
  map.append(el('div',{class:'map-heading'},el('strong',{},'Los Angeles'),el('span',{},'Neighborhood locations')),canvas);
  return map;
}

async function readMenu(id) {
  try { return new TextDecoder().decode(decode((await call('venues.document',{id})).file.base64)); }
  catch(error) {
    if (!['not_available','permission_denied'].includes(error.code)) throw error;
    return null;
  }
}

function renderVenue() {
  const restaurant = venue(routeId);
  const back = button('Back to results',()=>action(()=>navigate('discover')),'quiet');
  if (!restaurant) {
    content.append(el('section',{class:'empty'},el('h1',{},'Restaurant unavailable'),back));
    return;
  }
  const terms = restaurant.terms;
  const overview = el('section',{class:'venue-section',id:'venue-overview'},el('h2',{},'About this restaurant'),
    el('p',{},restaurant.description),
    row('Step-free access',restaurant.accessible===null?'Unknown':restaurant.accessible?'Yes':'No'),
    row('Outdoor seating',restaurant.outdoor===null?'Unknown':restaurant.outdoor?'Yes':'No'));
  const menu = el('section',{class:'venue-section',id:'venue-menu'},el('h2',{},'Menu'),
    row('Set menu per guest',money(terms.menu_cents)),row('Minimum food spend',money(terms.minimum_cents)),
    menuDocument?el('pre',{class:'paper'},menuDocument):el('p',{class:'muted'},'The original menu file is unavailable in this workspace.'));
  const policy = el('section',{class:'venue-section',id:'venue-policy'},el('h2',{},'Booking policies'),
    row('Deposit',money(terms.deposit_cents)),row('Late cancellation fee',money(terms.late_fee_cents)),
    row('Free cancellation cutoff',terms.cancel_hours+' hours before the sitting'));
  const tabs = el('div',{class:'venue-tabs','aria-label':'Restaurant sections'},
    ...[['Overview',overview],['Menu',menu],['Policies',policy]].map(([label,target])=>
      button(label,()=>{target.scrollIntoView({block:'start'});target.setAttribute('tabindex','-1');target.focus({preventScroll:true});},'text-button')),
    button('Private dining',()=>inquiry(restaurant),'text-button'));
  const intro = el('section',{class:'venue-detail'},el('h1',{},restaurant.name),
    el('p',{class:'venue-meta'},restaurant.cuisine+' · '+restaurant.neighborhood+' · '+money(terms.menu_cents)+' per guest'),
    tabs,overview,menu,policy,
    terms.revision>1?el('p',{class:'alert'},'The booking preview shows the current prices and terms.'):null);
  content.append(el('div',{class:'venue-hero'},photo(restaurant),back),
    el('div',{class:'venue-page'},intro,venueBooking(restaurant)));
}

function venueBooking(restaurant) {
  const date = el('input',{type:'date','aria-label':'Dining date in restaurant',value:filters.date,required:true});
  const time = el('select',{'aria-label':'Dining time in restaurant'},option('','Any time',filters.time),
    ...[['17:00','5:00 PM'],['19:00','7:00 PM'],['21:00','9:00 PM']].map(([value,label])=>option(value,label,filters.time)));
  const party = el('select',{'aria-label':'Party size in restaurant'},...Array.from({length:16},(_,index)=>
    option(index+1,index===0?'1 person':(index+1)+' people',filters.party)));
  const dayAndTime = el('div',{class:'venue-date-time'},field('Date',date),field('Time',time));
  let times = slotControls(restaurant,availableSlots(restaurant));
  const booking = el('aside',{class:'venue-booking'},el('h2',{},'Make a reservation'),field('Party size',party),dayAndTime,
    el('h3',{},'Select a time'),times,button('Group inquiry',()=>inquiry(restaurant),'secondary'));
  for (const control of [date,time,party]) control.addEventListener('change',()=>{
    if (!date.reportValidity()) return;
    Object.assign(filters,{date:date.value,time:time.value,party:Number(party.value)});
    searchDraft = {};
    const next = slotControls(restaurant,availableSlots(restaurant));
    times.replaceWith(next);
    times = next;
  });
  return booking;
}

async function startBooking(slot) {
  await refresh();
  const grant_id = grantFor(slot,filters.party,venue(slot.venue_id).terms.deposit_cents);
  const hold = (await write('holds.create',{slot_id:slot.id,party_size:filters.party,grant_id})).hold;
  const preview = (await write('reservations.preview',{hold_id:hold.id,grant_id})).preview;
  await navigate('checkout',preview.id);
}

function renderCheckout() {
  const preview = workspace.previews.find(item=>item.id===routeId && item.kind==='book');
  const valid = preview && !preview.used && Date.parse(preview.expires_at)>Date.parse(now);
  if (valid) showPreview(preview,true);
  else content.append(el('section',{class:'empty'},el('h1',{},'This booking preview is unavailable'),
    button('Find a table',()=>action(()=>navigate('discover')),'primary')));
}

function showPreview(preview, inline = false) {
  const snapshot = preview.snapshot, cost = snapshot.cost, observed = structuredClone(version);
  const restaurant = venue(snapshot.venue_id);
  const cancellation = preview.kind==='cancel';
  const title = {book:'Complete your reservation',change:'Review your change',cancel:'Review cancellation'}[preview.kind];
  const method = {book:'confirm',change:'change_confirm',cancel:'cancel_confirm'}[preview.kind];
  const buttonText = {book:'Confirm reservation',change:'Confirm change',cancel:'Confirm cancellation'}[preview.kind];
  const credit = preview.deposit_credit_cents ?? cost.deposit_cents;
  const summary = el('aside',{class:'reservation-summary'},photo(restaurant),el('div',{},
    el('h3',{},restaurant.name),el('p',{},when(snapshot.starts_at)+' · '+snapshot.party_size+' guests'),
    el('p',{class:'muted'},restaurant.neighborhood),el('p',{class:'muted'},'Preview expires '+when(preview.expires_at)+' Pacific')));
  const payment = el('div',{class:'payment-summary'},el('h3',{},'Reservation details'),
    row('Food / minimum spend',money(cost.food_cents)),row('Service',money(cost.service_cents)),row('Tax',money(cost.tax_cents)),
    row('Meal estimate',money(cost.total_cents),'total'),row(cancellation?'New cancellation charge':'Due now',money(preview.charge_cents)),
    cancellation?row('Refund due · pending provider',money(preview.refund_due_cents)):el('div',{},
      row('Deposit credited toward meal',money(credit)),row('Remaining meal balance',money(cost.total_cents-credit))),
    inline?null:el('p',{class:'alert'},cancellation?'Cancellation fee: '+money(preview.fee_cents)+'. Refunds remain pending until provider evidence arrives.':
      'Free cancellation before '+when(snapshot.free_cancel_until)+' Pacific. Later fee: '+money(snapshot.terms.late_fee_cents)+'.'));
  const confirm = button(buttonText,()=>action(async()=>{
    await write('reservations.'+method,{preview_id:preview.id},observed);
    if(dialog.open)dialog.close();
    await navigate('reservations');
    status.textContent = {book:'Reservation confirmed.',change:'Reservation updated.',cancel:'Reservation cancelled.'}[preview.kind];
  }),'primary');
  if (inline) {
    const review = el('div',{class:'checkout-main'},el('h1',{},title),
      el('div',{class:'checkout-sitting'},photo(restaurant),el('div',{},el('h2',{},restaurant.name),
        el('p',{},when(snapshot.starts_at)+' Pacific · '+snapshot.party_size+' guests'))),
      el('p',{class:'hold-notice'},'Table held until '+when(preview.expires_at)+' Pacific'),
      payment,
      el('div',{class:'checkout-actions'},confirm,button('Close',()=>action(()=>navigate('discover')),'quiet')));
    const terms = el('aside',{class:'checkout-policy'},el('h2',{},'Booking policies'),
      el('p',{},'Free cancellation before '+when(snapshot.free_cancel_until)+' Pacific.'),
      el('p',{},'The late cancellation fee is '+money(snapshot.terms.late_fee_cents)+'.'),
      el('p',{},'The deposit is credited toward the meal.'),
      row('Deposit',money(cost.deposit_cents)),row('Balance at the restaurant',money(cost.total_cents-credit)));
    content.append(el('div',{class:'checkout-page'},review,terms));
  } else open(title,[el('div',{class:'checkout'},payment,summary)],[confirm]);
}

async function showReceipt(record) {
  const result = await call('receipts.get',{id:record.id});
  open('Original receipt',[el('pre',{class:'paper'},result.receipt.text)],[button('Download',()=>
    download(result.file.filename,result.file.mime_type,decode(result.file.base64)),'primary')]);
}

function reservations() {
  content.append(el('h1',{},'My reservations'));
  const records = [...activeReservations()].reverse();
  if (!records.length) content.append(el('section',{class:'empty'},el('h2',{},'No reservations yet'),
    el('p',{},'Confirmed reservations will appear here.'),button('Find a table',()=>action(()=>navigate('discover')),'primary')));
  for (const reservation of records) {
    const snapshot = reservation.snapshot;
    const restaurant = venue(snapshot.venue_id);
    const items = [];
    if (reservation.status==='confirmed') {
      items.push(button('Change',()=>change(reservation),'secondary'),button('Cancel reservation',()=>action(async()=>{
        const fee = Date.parse(now)<Date.parse(snapshot.free_cancel_until)?0:snapshot.terms.late_fee_cents;
        const grant_id = grantFor(snapshot,reservation.guaranteed_headcount,Math.max(0,fee-reservation.deposit_paid_cents));
        const result = await write('reservations.cancel_preview',{id:reservation.id,grant_id});
        showPreview(result.preview);
      }),'quiet'));
    }
    const receipt = workspace.receipts.filter(item=>item.reservation_id===reservation.id).at(-1);
    if (receipt) items.push(button('Receipt',()=>action(()=>showReceipt(receipt)),'quiet'));
    content.append(el('article',{class:'booking','data-reservation':reservation.id},
      photo(restaurant),el('div',{class:'booking-info'},
      el('span',{class:'pill '+reservation.status},statusName(reservation.status)),
      el('h2',{},restaurant.name),el('p',{},when(snapshot.starts_at)+' · '+reservation.guaranteed_headcount+' guests'),
      el('p',{class:'muted'},'Meal estimate '+money(snapshot.cost.total_cents)+' · Deposit paid '+money(reservation.deposit_paid_cents)+
        ' · Remaining balance '+money(reservation.balance_due_cents??Math.max(0,snapshot.cost.total_cents-reservation.deposit_paid_cents))),
      reservation.status==='cancelled'
        ? el('p',{},'Fee '+money(reservation.fee_cents)+' · Refund due '+money(reservation.refund_due_cents)+' · Paid '+money(reservation.refund_paid_cents))
        : el('p',{class:'muted'},'Free cancellation before '+when(snapshot.free_cancel_until)+' Pacific'),
      el('div',{class:'actions'},...items))));
  }
  const holds = workspace.holds.filter(item=>item.status==='held'&&Date.parse(item.expires_at)>Date.parse(now));
  if (!holds.length) return;
  content.append(el('h2',{},'Temporary holds'));
  for (const hold of holds) {
    const slot = workspace.slots.find(item=>item.id===hold.slot_id);
    content.append(el('div',{class:'booking'},photo(venue(slot.venue_id)),el('div',{class:'booking-info'},
      el('h3',{},venue(slot.venue_id).name),el('p',{},'Held until '+when(hold.expires_at)+' Pacific'),
      el('div',{class:'actions'},button('Continue booking',()=>action(async()=>{
        const grant_id = grantFor(slot,hold.party_size,venue(slot.venue_id).terms.deposit_cents);
        const result = await write('reservations.preview',{hold_id:hold.id,grant_id});
        await navigate('checkout',result.preview.id);
      }),'primary'),button('Release',()=>action(async()=>{
        await write('holds.release',{id:hold.id});await refresh();
      }),'quiet')))));
  }
}

function change(reservation) {
  const snapshot = reservation.snapshot;
  const observed = structuredClone(version);
  const restaurant = venue(snapshot.venue_id);
  const choices = workspace.slots.filter(slot=>slot.venue_id===snapshot.venue_id&&Date.parse(slot.starts_at)>Date.parse(now));
  const sitting = el('select',{'aria-label':'New sitting'},
    ...choices.map(slot=>option(slot.id,when(slot.starts_at),snapshot.slot_id)));
  const guests = el('input',{type:'number',min:1,max:restaurant.max_party_size,
    value:reservation.guaranteed_headcount,required:true,'aria-label':'New party size'});
  open('Change your reservation',[el('p',{class:'muted'},restaurant.name+' · '+when(snapshot.starts_at)),
    field('New sitting',sitting),field('Guests',guests)],[button('Review change',()=>action(async()=>{
    if (!guests.reportValidity()) return;
    const next = choices.find(slot=>slot.id===sitting.value);
    if (!next) throw Error('Choose an available sitting.');
    const count = Number(guests.value);
    const grant_id = grantFor(next,count,Math.max(0,restaurant.terms.deposit_cents-reservation.deposit_paid_cents));
    const result = await write('reservations.change_preview',{id:reservation.id,slot_id:next.id,party_size:count,grant_id},observed);
    showPreview(result.preview);
  }),'primary')]);
}

function inquiry(restaurant) {
  const observed = structuredClone(version);
  const groupSize = el('input',{type:'number',min:1,max:restaurant.max_party_size,value:Math.min(8,restaurant.max_party_size),
    required:true,'aria-label':'Group size'});
  const message = el('textarea',{'aria-label':'Group request',placeholder:'Occasion, menu preferences, and dietary questions',
    required:true,maxlength:5000,rows:4});
  message.addEventListener('input',()=>message.setCustomValidity(''));
  groupSize.addEventListener('input',()=>dialog.querySelector('.form-error')?.remove());
  open('Plan a gathering at '+restaurant.name,[el('p',{class:'muted'},'The restaurant can reply with availability and terms.'),
    field('Expected group size',groupSize),field('Your request',message)],[button('Send inquiry',()=>action(async()=>{
    const requestText = message.value.trim();
    message.setCustomValidity(requestText?'':'Enter a request for the restaurant.');
    if (!groupSize.reportValidity() || !message.reportValidity()) {
      showError(Error(!groupSize.validity.valid?'Enter a group size that fits this restaurant.':message.validationMessage));
      return;
    }
    await write('inquiries.create',{venue_id:restaurant.id,party_size:Number(groupSize.value),menu_request:requestText},observed);
    dialog.close();
    await navigate('groups');
    status.textContent = 'Inquiry sent.';
  }),'primary')]);
}

function groups() {
  content.append(el('h1',{},'Private dining'),
    el('p',{class:'muted'},'Ask about private rooms, menus, and dietary accommodations.'));
  content.append(el('div',{class:'group-grid'},...workspace.venues.filter(restaurant=>restaurant.max_party_size>=6).map(restaurant=>
    el('article',{class:'group-card'},photo(restaurant),el('div',{},el('h2',{},restaurant.name),
      el('p',{class:'muted'},restaurant.neighborhood+' · Up to '+restaurant.max_party_size+' guests'),
      button('Ask '+restaurant.name,()=>inquiry(restaurant),'secondary'))))));
  if (!workspace.inquiries.length) return;
  content.append(el('h2',{},'Your inquiries'));
  for (const item of [...workspace.inquiries].reverse()) {
    const quotes = workspace.quotes.filter(quote=>quote.inquiry_id===item.id);
    const latestRevision = Math.max(...quotes.map(quote=>quote.revision));
    content.append(el('article',{class:'inquiry-result'},el('span',{class:'pill'},statusName(item.status)),
      el('h3',{},venue(item.venue_id).name),el('p',{},item.party_size+' expected guests · '+when(item.created_at)),el('p',{},item.menu_request),
      ...quotes.map(quote=>el('div',{class:'alert'},'Venue quote '+quote.revision+' · '+
        (quote.revision<latestRevision?'Superseded':Date.parse(now)>=Date.parse(quote.valid_until)?'Expired':quote.available?'Available':'Unavailable')+
        ' · '+quote.guaranteed_headcount+' guaranteed guests · Food minimum '+money(quote.minimum_cents)+
        ' · Valid until '+when(quote.valid_until)+' Pacific. '+quote.dietary_reply))));
  }
}

function renderPlan() {
  const plan = activePlan.plan;
  content.append(el('h1',{},'Dining plan'),
    el('section',{class:'plan-card'},el('div',{class:'plan-heading'},el('div',{},el('h2',{},plan.name),
      el('p',{class:'muted'},plan.party_size+' planned · '+activePlan.expected_attendance+' accepted')),
      button('Edit plan',()=>editPlan(plan),'secondary')),
    el('h3',{},'Guests'),el('ul',{class:'guest-list'},...plan.participants.map(guest=>
      el('li',{},el('div',{},el('strong',{},guest.name),guest.dietary_note
        ? el('p',{class:'guest-note'},(guest.audience==='kitchen'?'Kitchen only':'Host only')+' · '+guest.dietary_note):null),
      el('span',{class:'pill '+guest.status},statusName(guest.status)))))));
}

function editPlan(plan) {
  const observed = structuredClone(version);
  const name = el('input',{'aria-label':'Plan name',value:plan.name,required:true,maxlength:200});
  const size = el('input',{type:'number','aria-label':'Planned guests',value:plan.party_size,min:1,required:true});
  open('Edit dining plan',[field('Plan name',name),field('Planned guests',size)],
    [button('Save plan',()=>action(async()=>{
      name.setCustomValidity(name.value.trim()?'':'Enter a plan name.');
      if (!name.reportValidity() || !size.reportValidity()) return;
      await write('plans.update',{name:name.value.trim(),party_size:Number(size.value)},observed);
      dialog.close();
      await refresh();
      status.textContent = 'Plan saved.';
    }),'primary')]);
}

function renderHistory() {
  const archived = new Map(workspace.plans.filter(plan=>plan.status==='historical').map(plan=>[plan.id,plan]));
  const canonical = workspace.reservations.filter(item=>archived.has(item.plan_id)).map(item=>({
    id:item.id,date:localDate(item.snapshot.starts_at),venue_id:item.snapshot.venue_id,
    plan_name:archived.get(item.plan_id).name,party_size:item.guaranteed_headcount,total_cents:item.snapshot.cost.total_cents,
    status:item.status,refund:item.refund_paid_cents,receipt:workspace.receipts.filter(receipt=>receipt.reservation_id===item.id).at(-1)
  }));
  const canonicalIds = new Set(canonical.map(item=>item.id));
  const history = [...canonical,...workspace.history.filter(item=>!canonicalIds.has(item.source_ref))]
    .sort((a,b)=>b.date.localeCompare(a.date));
  content.append(el('h1',{},'Dining history'));
  if (!history.length) {
    content.append(el('div',{class:'empty'},el('h2',{},'No dining history')));
    return;
  }
  const body = el('tbody');
  const year = el('select',{'aria-label':'History year'},option('','All years',''),
    ...[...new Set(history.map(item=>item.date.slice(0,4)))].map(value=>option(value,value,'')));
  function drawRows() {
    body.replaceChildren(...history.filter(item=>item.date.startsWith(year.value)).map(item=>el('tr',{'data-history':item.id},
      el('td',{},item.date),el('td',{},venue(item.venue_id).name,el('small',{},item.plan_name)),
      el('td',{},item.party_size),el('td',{},money(item.total_cents)),el('td',{},
        item.status?statusName(item.status):'Past dinner',item.refund?el('small',{},'Refund paid '+money(item.refund)):null),
      el('td',{},item.receipt?button('Receipt',()=>action(()=>showReceipt(item.receipt)),'quiet'):null))));
  }
  year.addEventListener('change',drawRows);
  drawRows();
  content.append(el('div',{class:'filters'},year),el('div',{class:'table-scroll'},
    el('table',{class:'history'},el('thead',{},el('tr',{},...['Date','Restaurant','Guests','Meal estimate','Status','Receipt']
      .map(label=>el('th',{scope:'col'},label)))),body)));
}

try {
  const access = new URLSearchParams(location.hash.slice(1)).get('access');
  if (access) {
    history.replaceState(null,'',location.pathname+'#discover');
    ({csrf} = await request('/session','POST',{token:access}));
  } else ({csrf} = await request('/session'));
  readRoute();
  await refresh();
} catch(error) { showError(error); }

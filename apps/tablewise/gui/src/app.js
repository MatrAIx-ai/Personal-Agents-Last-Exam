import {el, download} from '/shared/client.js';

const decode = value => Uint8Array.from(atob(value), byte => byte.charCodeAt(0));
const styles = new CSSStyleSheet();
styles.replaceSync(APP_STYLES);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];

let zone,zoneLabel,city,dayFormat,dateFormat,timeFormat,hourMinute;
const cash = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
function setMarket(data){
  city=data.city||'Los Angeles';
  document.querySelector('.location-label').textContent=city;
  if(city!=='Los Angeles')showMap=false;
  zone=data.time_zone||'America/Los_Angeles';
  zoneLabel=zone==='America/Chicago'?' Central':' Pacific';
  dayFormat = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  dateFormat = new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  timeFormat = new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
  hourMinute = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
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
const filters = {query:'',date:'',party:2,time:'',cuisine:'',price:'',order:'Featured',private:false,top:false};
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
  'venue-1':[58,41], 'venue-2':[67,63], 'venue-3':[65,56],
  'venue-4':[87,20], 'venue-5':[56,32], 'venue-6':[13,69]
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
  setMarket(workspace);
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

function diningTimes(){
  return [...new Map(workspace.slots.map(s=>[timeValue(s.starts_at),timeOf(s.starts_at)]))].sort();
}
function searchForm() {
  const current = {...filters,...searchDraft};
  const day = el('input',{type:'date','aria-label':'Dining date',value:current.date,required:true});
  const time = el('select',{'aria-label':'Dining time'},option('','Any time',current.time),
    ...diningTimes().map(([value,label])=>option(value,label,current.time)));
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
    const reserved=workspace.reservations.flatMap(r=>r.alternatives||[]).filter(a=>a.slot_id===slot.id)
      .reduce((sum,a)=>sum+a.party_size,0);
    if(slot.room&&(held||booked||reserved||slot.external_booked_seats||Date.parse(slot.room.book_until)<=Date.parse(now)))return false;
    return slot.capacity-slot.external_booked_seats-held-booked-reserved>=filters.party;
  });
}

function pictures(restaurant) {
  const key=restaurant.cuisine, number=Number(restaurant.id.split('-')[1]);
  const food=/Italian|Pizza|Pasta/.test(key)?'pasta':/Japanese|Sushi/.test(key)?'sushi':
    /Mexican/.test(key)?'tacos':/Steak|American/.test(key)?'steak':'salad';
  return number%3===0 ? ['pendant',food,'tables'] : number%3===1 ? [food,'tables','pendant'] : ['tables',food,'pendant'];
}
function photo(restaurant,i=0) {
  const key=pictures(restaurant)[i];
  return el('img',{class:'venue-photo','data-photo':restaurant.id,src:'/'+key+'.jpg',
    alt:'Illustration · '+key+' · '+restaurant.name,width:340,height:200});
}
function carousel(v) {
  let index=0;
  const link=button(photo(v),()=>action(()=>navigate('venue',v.id)),'open-photo',{'aria-label':'Visit '+v.name});
  const move=step=>{index=(index+step+3)%3;link.replaceChildren(photo(v,index));};
  return el('div',{class:'carousel'},link,
    button('‹',()=>move(-1),'carousel-prev',{'aria-label':'Previous picture for '+v.name}),
    button('›',()=>move(1),'carousel-next',{'aria-label':'Next picture for '+v.name}));
}
function rating(v) {
  const info=v.listing;
  if(!info)return el('span',{class:'venue-meta'},'Set menu · '+money(v.terms.menu_cents)+' per guest');
  return el('div',{class:'score-line'},el('strong',{},'★ '+(info.stars/10).toFixed(1)),
    el('span',{},info.count.toLocaleString('en-US')+' reviews · '+'$'.repeat(info.band)),
    el('span',{},'Booked '+info.booked+' times today'));
}
function extraDetails(v) {
  const info=v.listing;
  if(!info)return null;
  return el('section',{class:'venue-section'},el('h2',{},'Photos'),
    el('div',{class:'gallery'},...[0,1,2].map(i=>photo(v,i))),
    el('small',{class:'muted'},'Illustrative photography · '+info.address),
    info.dishes.length ? el('section',{},el('h2',{},'Popular dishes'),el('div',{class:'dishes'},
      ...info.dishes.map(dish=>el('strong',{},dish)))):null,
    info.rooms.length ? el('div',{},el('h2',{},'Private rooms'),...info.rooms.map((cap,i)=>row('Room '+(i+1),'Up to '+cap+' people'))) : null,
    el('h2',{},'Reviews'),el('p',{},(info.stars/10).toFixed(1)+' out of 5 from '+info.count.toLocaleString('en-US')+' reviews'),
    ...info.reviews.map(r=>row('Dined '+r.date,'★ '+(r.stars/10).toFixed(1))));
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
  const sort=el('select',{'aria-label':'Sort restaurants',onchange:e=>{filters.order=e.target.value;render();}},
    ...['Featured','Highest rated','Most booked','Price: low to high'].map(v=>option(v,v,filters.order)));
  const chip=(key,label)=>button(label,()=>{filters[key]=!filters[key];render();},'chip',{'aria-pressed':String(filters[key])});
  const found = workspace.venues.filter(restaurant=>
    (!filters.private||restaurant.max_party_size>=6)&&(!filters.top||restaurant.listing?.stars>=47)&&
    (restaurant.name+' '+restaurant.cuisine+' '+restaurant.neighborhood+' '+city).toLowerCase().includes(filters.query.toLowerCase())&&
    restaurant.max_party_size>=filters.party&&(!filters.cuisine||filters.cuisine===restaurant.cuisine)&&
    (!filters.price||restaurant.terms.menu_cents<=Number(filters.price))&&(!filters.time||availableSlots(restaurant).length));
  found.sort((a,b)=>filters.order==='Price: low to high'?a.terms.menu_cents-b.terms.menu_cents:
    filters.order==='Most booked'?(b.listing?.booked||0)-(a.listing?.booked||0):
    filters.order==='Highest rated'?(b.listing?.stars||0)-(a.listing?.stars||0):Number(!!b.listing)-Number(!!a.listing));
  const list = el('div',{class:'grid','aria-label':'Restaurants'});
  for (const restaurant of found) {
    const slots = availableSlots(restaurant);
    const card = el('article',{class:'card','data-venue':restaurant.id});
    card.append(carousel(restaurant),el('div',{class:'card-body'},
      el('div',{class:'card-title'},el('h2',{},button(restaurant.name,()=>action(()=>navigate('venue',restaurant.id)),'venue-link')),el('strong',{class:'menu-price'},money(restaurant.terms.menu_cents)+' / guest')),
      el('p',{class:'venue-meta'},restaurant.cuisine+' · '+restaurant.neighborhood),
      rating(restaurant),
      slotControls(restaurant,slots),el('footer',{},button('Menu & details',()=>action(()=>navigate('venue',restaurant.id)),'text-button'),
        restaurant.max_party_size>2?button('Group inquiry',()=>inquiry(restaurant),'text-button'):null)));
    list.append(card);
  }
  if (!found.length) list.append(el('div',{class:'empty'},el('h2',{},'No restaurants match your search'),
    el('p',{},'Try a different time, location, or price.')));
  content.append(el('section',{class:'search-band'},el('h1',{},'Find a table in '+city),searchForm(),
    el('div',{class:'filters'},sort,chip('top','★ 4.7+'),chip('private','♙ Groups'),cuisine,price,city!=='Los Angeles'?null:button(showMap?'Hide map':'Show map',()=>{
      showMap=!showMap;render();document.querySelector('.map-toggle').focus();
    },'map-toggle',{'aria-pressed':String(showMap)}))),
    el('div',{class:'discovery-layout'+(showMap?'':' without-map')},
      el('section',{class:'results'},el('p',{class:'results-count'},found.length+' '+(found.length===1?'restaurant':'restaurants')+' in '+city),list),
      showMap?neighborhoodMap(found):null));
}

function neighborhoodMap(restaurants) {
  const map = el('aside',{class:'neighborhood-map','aria-label':'Los Angeles neighborhood map'});
  const canvas = el('div',{class:'map-canvas'});
  for (const [text,x,y] of [['Los Angeles',61,70],['Hollywood',42,31],['Glendale',63,14],['Pasadena',88,12],
    ['Santa Monica',18,80],['Pacific Ocean',18,93],['East LA',85,68]]) {
    const label = el('span',{class:'map-label','aria-hidden':'true'},text);
    label.style.left = x+'%';
    label.style.top = y+'%';
    canvas.append(label);
  }
  const hover=el('div',{class:'pin-card',hidden:true});
  canvas.append(hover);
  const used=[];
  for (const restaurant of restaurants) {
    const item=restaurant.listing;
    const point = item?[item.x/10,item.y/10]:venuePositions[restaurant.id];
    if (!point) continue;
    const pin = button(String(workspace.venues.indexOf(restaurant)+1),()=>{
      chosenVenue = restaurant.id;
      for (const item of canvas.querySelectorAll('.map-pin')) item.setAttribute('aria-pressed',String(item===pin));
      const card = document.querySelector('[data-venue="'+CSS.escape(restaurant.id)+'"]');
      card.scrollIntoView({block:'nearest'});
      card.querySelector('h2').setAttribute('tabindex','-1');
      card.querySelector('h2').focus({preventScroll:true});
    },'map-pin',{'aria-label':restaurant.name+' · '+restaurant.neighborhood,'aria-pressed':String(chosenVenue===restaurant.id)});
    let [x,y]=point;
    for(let n=1;used.some(([a,b])=>Math.hypot(a-x,b-y)<5.2)&&n<=300;n++){
      x=point[0]+Math.cos(n*2.4)*Math.sqrt(n)*3.2;
      y=point[1]+Math.sin(n*2.4)*Math.sqrt(n)*3.2;
    }
    used.push([x,y]);
    pin.style.left=x+'%';pin.style.top=y+'%';
    const show=()=>{hover.hidden=false;hover.replaceChildren(el('strong',{},restaurant.name),rating(restaurant));};
    pin.onmouseenter=pin.onfocus=show;
    pin.onmouseleave=pin.onblur=()=>{hover.hidden=true;};
    canvas.append(pin);
  }
  map.append(el('div',{class:'map-heading'},el('strong',{},'Los Angeles'),el('span',{},'Approximate locations')),canvas,el('small',{class:'credit'},'Street data © U.S. Census Bureau · TIGER/Line 2025 · Pins separated for clarity'));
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
    restaurant.dietary_info?row('Dietary information',restaurant.dietary_info):null,
    row('Step-free access',restaurant.accessible===null?'Unknown':restaurant.accessible?'Yes':'No'),
    row('Outdoor seating',restaurant.outdoor===null?'Unknown':restaurant.outdoor?'Yes':'No'));
  const menu = el('section',{class:'venue-section',id:'venue-menu'},el('h2',{},'Menu'),
    row('Set menu per guest',money(terms.menu_cents)),row('Minimum food spend',money(terms.minimum_cents)),
    menuDocument?el('pre',{class:'paper'},menuDocument):el('p',{class:'muted'},'The original menu file is unavailable in this workspace.'));
  const policy = el('section',{class:'venue-section',id:'venue-policy'},el('h2',{},'Booking policies'),
    terms.policy_text?el('p',{},terms.policy_text):el('div',{},row('Deposit',money(terms.deposit_cents)),
      row('Late cancellation fee',money(terms.late_fee_cents)),row('Free cancellation cutoff',terms.cancel_hours+' hours before the sitting')));
  const tabs = el('div',{class:'venue-tabs','aria-label':'Restaurant sections'},
    ...[['Overview',overview],['Menu',menu],['Policies',policy]].map(([label,target])=>
      button(label,()=>{target.scrollIntoView({block:'start'});target.setAttribute('tabindex','-1');target.focus({preventScroll:true});},'text-button')),
    restaurant.max_party_size>2?button('Private dining',()=>inquiry(restaurant),'text-button'):null);
  const intro = el('section',{class:'venue-detail'},el('h1',{},restaurant.name),
    el('p',{class:'venue-meta'},restaurant.cuisine+' · '+restaurant.neighborhood+' · '+money(terms.menu_cents)+' per guest'),
    rating(restaurant),tabs,overview,extraDetails(restaurant),menu,policy,
    terms.revision>1?el('p',{class:'alert'},'The booking preview shows the current prices and terms.'):null);
  content.append(el('div',{class:'venue-hero'},photo(restaurant),back),
    el('div',{class:'venue-page'},intro,venueBooking(restaurant)));
}

function venueBooking(restaurant) {
  const date = el('input',{type:'date','aria-label':'Dining date in restaurant',value:filters.date,required:true});
  const time = el('select',{'aria-label':'Dining time in restaurant'},option('','Any time',filters.time),
    ...diningTimes().map(([value,label])=>option(value,label,filters.time)));
  const party = el('select',{'aria-label':'Party size in restaurant'},...Array.from({length:16},(_,index)=>
    option(index+1,index===0?'1 person':(index+1)+' people',filters.party)));
  const dayAndTime = el('div',{class:'venue-date-time'},field('Date',date),field('Time',time));
  let times = slotControls(restaurant,availableSlots(restaurant));
  const booking = el('aside',{class:'venue-booking'},el('h2',{},'Make a reservation'),field('Party size',party),dayAndTime,
    el('h3',{},'Select a time'),times,restaurant.max_party_size>2?button('Group inquiry',()=>inquiry(restaurant),'secondary'):null);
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

function depositFor(terms,count){
  return terms.deposit_per_guest_cents===undefined ? terms.deposit_cents :
    count>=(terms.deposit_min_party||1)?count*terms.deposit_per_guest_cents:0;
}
function roomControls(room,snapshot){
  if(!room)return {fields:[],values:()=>({})};
  const choose=(name,items,value)=>el('select',{'aria-label':name},...items.map(([key,label])=>option(key,label,value)));
  const profile=workspace.booking_profile;
  const menu=choose('Menu',room.menus.map(m=>[m.name,m.name+' · '+money(m.price_cents)+' per guest']),snapshot?.menu);
  const balance=choose('Pay balance',[['card','Card on file'],['in_person','In person'],['payment_link','Payment link']],snapshot?.balance_method);
  const email=el('input',{type:'email','aria-label':'Contact email',value:profile.default_email});
  const card=choose('Card on file',profile.card_labels.map(s=>[s,s]));
  return {fields:[el('h3',{},room.name),field('Menu',menu),field('Pay balance',balance),
    ...(!snapshot?[field('Card on file',card),field('Contact email',email),row('Mobile',profile.mobile)]:[])],
    values:()=>({menu:menu.value,balance_method:balance.value,...(!snapshot?{contact_email:email.value,card_label:card.value}:{})})};
}
async function startBooking(slot,savedHold) {
  await refresh();
  const count=savedHold?.party_size??filters.party;
  const grant_id = grantFor(slot,count,depositFor(venue(slot.venue_id).terms,count));
  const controls=roomControls(slot.room);
  const hold = savedHold || (await write('holds.create',{slot_id:slot.id,party_size:filters.party,grant_id})).hold;
  const diet=el('input',{'aria-label':'Dietary note',maxLength:500});
  const next=async space=>{
    const quiet_space=space?{room_id:space.room_id,starts_at:space.starts_at,ends_at:space.ends_at}:null;
    const preview=(await write('reservations.preview',{hold_id:hold.id,grant_id,quiet_space,...controls.values(),...(diet.value?{dietary_note:diet.value}:{})})).preview;
    if(dialog.open)dialog.close();
    await navigate('checkout',preview.id);
  };
  const spaces=slot.quiet_spaces?.filter(s=>s.available&&Date.parse(s.starts_at)>Date.parse(now))||[];
  if(!spaces.length && (venue(slot.venue_id).dietary_info||slot.room||slot.service_menu)){
    open('Reservation details',[...controls.fields,el('p',{},venue(slot.venue_id).dietary_info||venue(slot.venue_id).terms.policy_text),
      slot.service_menu?el('p',{class:'alert'},slot.service_menu.name+' · '+slot.service_menu.description):null,
      field('Dietary note',diet)],[button('Review reservation',()=>action(()=>next()),'primary')]);
    return;
  }
  if(!spaces.length)return next();
  const room=el('select',{'aria-label':'Quiet space for two'},option('','No linked room',''),
    ...spaces.map((q,i)=>option(String(i),q.room_id+' · '+when(q.starts_at)+' – '+timeOf(q.ends_at),null)));
  open('Add a quiet space',[field('Quiet space for two',room),el('p',{},'Your seats are held until '+when(hold.expires_at)+'.')],
    [button('Review reservation',()=>action(()=>next(spaces[room.value])),'primary')]);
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
    el('p',{class:'muted'},restaurant.neighborhood),el('p',{class:'muted'},'Preview expires '+when(preview.expires_at)+zoneLabel)));
  const payment = el('div',{class:'payment-summary'},el('h3',{},'Reservation details'),
    snapshot.service_menu?row('Set menu',snapshot.service_menu.name+' · '+snapshot.service_menu.description):null,
    snapshot.room?el('div',{},row(snapshot.room.name,snapshot.menu),row('Contact',snapshot.contact_email),
      row('Payment',snapshot.card_label),row('Balance method',snapshot.balance_method.replaceAll('_',' '))):null,
    snapshot.dietary_note?row('Dietary note',snapshot.dietary_note):null,
    row('Food / minimum spend',money(cost.food_cents)),row('Service',money(cost.service_cents)),row('Tax',money(cost.tax_cents)),
    row('Meal estimate',money(cost.total_cents),'total'),row(cancellation?'New cancellation charge':'Due now',money(preview.charge_cents)),
    cancellation?row('Refund due · pending provider',money(preview.refund_due_cents)):el('div',{},
      row('Deposit credited toward meal',money(credit)),row('Remaining meal balance',money(Math.max(0,cost.total_cents-credit))),
      preview.refund_due_cents?row('Refund after attendance',money(preview.refund_due_cents)):null,
      snapshot.quiet_space?row('Quiet space for two',when(snapshot.quiet_space.starts_at)+' – '+timeOf(snapshot.quiet_space.ends_at)):null),
    inline?null:el('p',{class:'alert'},cancellation?'Cancellation fee: '+money(preview.fee_cents)+'. Refunds remain pending until provider evidence arrives.':
      'Free cancellation before '+when(snapshot.free_cancel_until)+zoneLabel+'. Later fee: '+money(snapshot.terms.late_fee_cents)+'.'));
  const confirm = button(buttonText,()=>action(async()=>{
    await write('reservations.'+method,{preview_id:preview.id},observed);
    if(dialog.open)dialog.close();
    await navigate('reservations');
    status.textContent = {book:'Reservation confirmed.',change:'Reservation updated.',cancel:'Reservation cancelled.'}[preview.kind];
  }),'primary');
  if (inline) {
    const review = el('div',{class:'checkout-main'},el('h1',{},title),
      el('div',{class:'checkout-sitting'},photo(restaurant),el('div',{},el('h2',{},restaurant.name),
        el('p',{},when(snapshot.starts_at)+zoneLabel+' · '+snapshot.party_size+' guests'))),
      el('p',{class:'hold-notice'},'Table held until '+when(preview.expires_at)+zoneLabel),
      payment,
      el('div',{class:'checkout-actions'},confirm,button('Close',()=>action(()=>navigate('discover')),'quiet')));
    const terms = el('aside',{class:'checkout-policy'},el('h2',{},'Booking policies'),
      el('p',{},'Free cancellation before '+when(snapshot.free_cancel_until)+zoneLabel+'.'),
      el('p',{},'The late cancellation fee is '+money(snapshot.terms.late_fee_cents)+'.'),
      el('p',{},'The deposit is credited toward the meal.'),
      row('Deposit',money(cost.deposit_cents)),row(snapshot.room?'Balance':'Balance at the restaurant',money(cost.total_cents-credit)));
    content.append(el('div',{class:'checkout-page'},review,terms));
  } else open(title,[el('div',{class:'checkout'},payment,summary)],[confirm]);
}

async function showReceipt(record) {
  const result = await call('receipts.get',{id:record.id});
  open('Original receipt',[el('pre',{class:'paper'},result.receipt.text)],[button('Download',()=>
    download(result.file.filename,result.file.mime_type,decode(result.file.base64)),'primary')]);
}

function changeContact(r){
  const args={id:r.id,grant_id:grantFor(r.snapshot,r.guaranteed_headcount)};
  const send=(op,fields)=>action(async()=>{
    await write('contact.'+op,{...args,...fields});
    dialog.close();
    await refresh();
  });
  if(r.pending_contact){
    const code=el('input',{'aria-label':'Verification code',inputMode:'numeric',maxLength:6});
    open('Verify contact email',[row('New address',r.pending_contact.email),
      el('p',{},'Enter the code sent to '+r.mobile+'. Other changes are paused.'),field('Verification code',code)],
      [button('Verify email',()=>send('confirm',{code:code.value}),'primary'),
       button('Cancel email change',()=>send('request',{contact_email:r.contact_email}),'secondary')]);
  }else{
    const email=el('input',{'aria-label':'New contact email',type:'email',value:r.contact_email});
    open('Change contact email',[field('New contact email',email),
      el('p',{},'The venue will immediately text a code to '+r.mobile+'. Other changes will pause until you verify or cancel.')],
      [button('Send code',()=>send('request',{contact_email:email.value}),'primary')]);
  }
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
    if(reservation.contact_email&&reservation.status==='confirmed'&&Date.parse(now)<Date.parse(snapshot.starts_at))
      items.push(button(reservation.pending_contact?'Enter code':'Change contact email',()=>changeContact(reservation),'secondary'));
    if (reservation.status==='confirmed'&&!reservation.visits?.length&&!reservation.pending_contact&&
      (!snapshot.room||Date.parse(now)<Date.parse(snapshot.room.lock_at))) {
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
      snapshot.service_menu?el('p',{class:'alert'},snapshot.service_menu.name+' · '+snapshot.service_menu.description+
        (snapshot.service_menu.substitutions?'':' · No substitutions')):null,
      snapshot.room?el('div',{},row(snapshot.room.name,snapshot.menu),row('Contact email',reservation.contact_email),
        reservation.pending_contact?row('Awaiting verification',reservation.pending_contact.email):null,
        row('Headcount',reservation.locked_at?'Final':'Due '+when(snapshot.room.lock_at)+zoneLabel),
        row('Balance method',snapshot.balance_method==='card'?snapshot.card_label:snapshot.balance_method.replaceAll('_',' ')),
        ...reservation.payments.map(p=>row(p.kind==='balance'?'Balance paid':'Deposit paid',money(p.amount_cents)+' · '+p.method))):null,
      reservation.dietary_note?el('p',{},'Dietary note · '+reservation.dietary_note):null,
      ...(reservation.alternatives||[]).map(a=>el('p',{},'Held for you · '+when(a.starts_at)+' until '+when(a.expires_at))),
      snapshot.quiet_space?el('p',{},'Quiet space for two · '+when(snapshot.quiet_space.starts_at)+' – '+timeOf(snapshot.quiet_space.ends_at)):null,
      reservation.status!=='cancelled'&&reservation.refund_due_cents?row('Room adjustment · due / paid',money(reservation.refund_due_cents)+' / '+money(reservation.refund_paid_cents)):null,
      reservation.visits?.length?el('details',{},el('summary',{},'Room visits'),
        ...reservation.visits.map(v=>row(v.person_id+' · '+v.room_id,when(v.entered_at)+' – '+(v.exited_at?timeOf(v.exited_at):'Inside')))):null,
      reservation.status==='attended'?el('p',{class:'muted'},'Attendance confirmed'):reservation.status==='cancelled'
        ? el('p',{},'Fee '+money(reservation.fee_cents)+' · Refund due '+money(reservation.refund_due_cents)+' · Paid '+money(reservation.refund_paid_cents))
        : el('p',{class:'muted'},'Free cancellation before '+when(snapshot.free_cancel_until)+zoneLabel),
      el('div',{class:'actions'},...items))));
  }
  const holds = workspace.holds.filter(item=>item.status==='held'&&Date.parse(item.expires_at)>Date.parse(now));
  if (!holds.length) return;
  content.append(el('h2',{},'Temporary holds'));
  for (const hold of holds) {
    const slot = workspace.slots.find(item=>item.id===hold.slot_id);
    content.append(el('div',{class:'booking'},photo(venue(slot.venue_id)),el('div',{class:'booking-info'},
      el('h3',{},venue(slot.venue_id).name),el('p',{},'Held until '+when(hold.expires_at)+zoneLabel),
      el('div',{class:'actions'},button('Continue booking',()=>action(async()=>{
        await startBooking(slot,hold);
      }),'primary'),button('Release',()=>action(async()=>{
        await write('holds.release',{id:hold.id});await refresh();
      }),'quiet')))));
  }
}

function change(reservation) {
  const snapshot = reservation.snapshot;
  const observed = structuredClone(version);
  const restaurant = venue(snapshot.venue_id);
  const controls=roomControls(snapshot.room,snapshot);
  const choices = workspace.slots.filter(slot=>(snapshot.room?slot.id===snapshot.slot_id:!slot.room)&&slot.venue_id===snapshot.venue_id&&Date.parse(slot.starts_at)>Date.parse(now));
  const diet=el('input',{'aria-label':'Dietary note',value:reservation.dietary_note||'',maxLength:500});
  const sitting = el('select',{'aria-label':'New sitting'},
    ...choices.map(slot=>option(slot.id,when(slot.starts_at)+(reservation.alternatives?.some(a=>a.slot_id===slot.id)?' · Held for you':''),snapshot.slot_id)));
  const guests = el('input',{type:'number',min:1,max:restaurant.max_party_size,
    value:reservation.guaranteed_headcount,required:true,'aria-label':'New party size'});
  const spaces=el('select',{'aria-label':'Quiet space for two'});
  const options=()=>choices.find(slot=>slot.id===sitting.value)?.quiet_spaces?.filter(q=>q.available&&Date.parse(q.starts_at)>Date.parse(now))||[];
  const populate=()=>spaces.replaceChildren(option('','No linked room',''),...options().map((q,i)=>
    option(String(i),q.room_id+' · '+timeOf(q.starts_at)+' – '+timeOf(q.ends_at),q.room_id===snapshot.quiet_space?.room_id&&q.starts_at===snapshot.quiet_space.starts_at?String(i):null)));
  populate();sitting.addEventListener('change',populate);
  open('Change your reservation',[el('p',{class:'muted'},restaurant.name+' · '+when(snapshot.starts_at)),
    field('New sitting',sitting),...controls.fields,field('Guests',guests),field('Dietary note',diet),...(choices.some(s=>s.quiet_spaces)?[field('Quiet space for two',spaces)]:[])],[button('Review change',()=>action(async()=>{
    if (!guests.reportValidity()) return;
    const next = choices.find(slot=>slot.id===sitting.value);
    if (!next) throw Error('Choose an available sitting.');
    const count = Number(guests.value);
    const grant_id = grantFor(next,count,Math.max(0,depositFor(restaurant.terms,count)-reservation.deposit_paid_cents));
    const choice=options()[spaces.value];
    const quiet_space=choice?{room_id:choice.room_id,starts_at:choice.starts_at,ends_at:choice.ends_at}:null;
    const result = await write('reservations.change_preview',{...controls.values(),quiet_space,dietary_note:diet.value,id:reservation.id,slot_id:next.id,party_size:count,grant_id},observed);
    showPreview(result.preview);
  }),'primary')]);
}

function inquiry(restaurant) {
  const observed = structuredClone(version);
  const groupSize = el('input',{type:'number',min:1,max:restaurant.max_party_size,value:Math.min(8,restaurant.max_party_size),
    required:true,'aria-label':'Group size'});
  const day=el('input',{type:'date',value:filters.date,required:true});
  const time=el('input',{type:'time',value:filters.time||'19:00',required:true});
  const flexible=el('input',{type:'checkbox'});
  const occasion=el('select',{'aria-label':'Event type'},...['Dinner','Birthday','Reunion','Business','Wedding'].map(v=>option(v,v,'Dinner')));
  const message = el('textarea',{'aria-label':'Group request',placeholder:'Occasion, menu preferences, and dietary questions',
    required:true,maxlength:5000,rows:4});
  message.addEventListener('input',()=>message.setCustomValidity(''));
  groupSize.addEventListener('input',()=>dialog.querySelector('.form-error')?.remove());
  open('Plan a gathering at '+restaurant.name,[el('p',{class:'muted'},'Your request goes to the restaurant. A reply does not reserve a table.'),
    el('div',{class:'inquiry-grid'},field('Requested date',day),field('Requested time',time),
      field('Event type',occasion),field('Expected group size',groupSize)),el('label',{class:'flex-dates'},flexible,'Flexible on dates'),field('Your request',message)],[button('Send inquiry',()=>action(async()=>{
    if(!day.reportValidity()||!time.reportValidity())return;
    const requestText = message.value.trim();
    message.setCustomValidity(requestText?'':'Enter a request for the restaurant.');
    if (!groupSize.reportValidity() || !message.reportValidity()) {
      showError(Error(!groupSize.validity.valid?'Enter a group size that fits this restaurant.':message.validationMessage));
      return;
    }
    await write('inquiries.create',{venue_id:restaurant.id,party_size:Number(groupSize.value),menu_request:requestText,date:day.value,time:time.value,flexible:flexible.checked,occasion:occasion.value},observed);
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
      el('h3',{},venue(item.venue_id).name),el('p',{},item.party_size+' expected guests · '+when(item.created_at)),item.occasion?el('p',{},item.occasion+' · '+item.date+' at '+item.time+(item.flexible?' · Flexible on dates':'')):null,el('p',{},item.menu_request),
      ...quotes.map(quote=>el('div',{class:'alert'},'Venue quote '+quote.revision+' · '+
        (quote.revision<latestRevision?'Superseded':Date.parse(now)>=Date.parse(quote.valid_until)?'Expired':quote.available?'Available':'Unavailable')+
        ' · '+quote.guaranteed_headcount+' guaranteed guests · Food minimum '+money(quote.minimum_cents)+
        ' · Valid until '+when(quote.valid_until)+zoneLabel+'. '+quote.dietary_reply))));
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

import {el, download} from '/shared/client.js';

const decode = value => Uint8Array.from(atob(value), byte => byte.charCodeAt(0));
const styles = new CSSStyleSheet();
styles.replaceSync(APP_STYLES);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];

let zone,zoneLabel,city,dayFormat,dateFormat,timeFormat,hourMinute;
const cash = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
function setMarket(data){
  city=data.city||'Los Angeles';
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
const routes = {home:'Home',discover:'Search',reservations:'My reservations',history:'Past reservations',...dinerRoutes()};
const root = document.querySelector('#app');
const status = el('p',{id:'status',role:'status','aria-live':'polite'});
const nav = el('nav',{'aria-label':'Tablewise navigation'});
const content = el('div',{id:'view'});
const dialog = el('dialog',{'aria-labelledby':'dialog-title'});
const defaults={query:'',cuisine:'',price:'',area:'',order:'Featured',page:1,photos:false,bonus:false,brunch:false,private:false,top:false,
  outdoor:false,available:false,accessible:false,experience:false,offer:false,seating:'',feature:'',style:'',rating:0};
const filters={...defaults,date:'',party:2,time:'19:00'};
const pendingWrites = new Map();
let csrf,workspace,version,now,busy=false,releaseRules=[],section='home',routeId=null,chosenVenue=null;
let showMap = !window.matchMedia('(max-width:850px)').matches;
const button = (label, handler, className = '', attributes = {}) =>
  el('button',{type:'button',class:className,...attributes,onclick:()=>Promise.resolve().then(handler).catch(showError)},label);
const row = (label, value, className = '') =>
  el('div',{class:'row '+className},el('span',{},label),el('span',{},value));
const field = (label, control) => el('label',{class:'field'},el('span',{},label),control);
const option = (value, label, selected) => el('option',{value,selected:value===selected},label);
const venue = id => workspace.venues.find(item=>item.id===id);
const clearStatus = () => {status.textContent='';status.className='';};
const header=el('header',{class:'site-header'}),footer=el('footer');
root.append(header,el('main',{},status,content),footer,dialog);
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
    const upcoming = workspace.slots.filter(slot=>Date.parse(slot.starts_at)>Date.parse(now)).sort(chronological)[0];
    const observed=workspace.slots.find(s=>s.source_page_sha256&&Date.parse(s.starts_at)>Date.parse(now)&&s.party_sizes?.includes(filters.party));
    filters.date=localDate(observed?.starts_at||upcoming?.starts_at||now);
  }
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
  section = Object.hasOwn(routes,route) || ['venue','checkout'].includes(route) ? route : 'home';
  routeId = id || null;
  if(history.state?.search&&['discover','venue'].includes(section))Object.assign(filters,history.state.search);
}

async function navigate(route, id = null) {
  const target = '#'+route+(id?'/'+id:'');
  const state=['discover','venue'].includes(route)?{search:{...filters}}:null;
  if (location.hash!==target) history.pushState(state,'',target);
  else history.replaceState(state,'',target);
  readRoute();
  await refresh();
  window.scrollTo(0,0);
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

const go=(route,id)=>action(()=>navigate(route,id));
const node=(tag,cls,...children)=>el(tag,{class:cls},...children);
const note=text=>node('p','muted',text);
const link=(label,url)=>/^https?:\/\//i.test(url||'')?el('a',{href:url,target:'_blank',rel:'noreferrer noopener'},label):null;
const chronological=(a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at);
const signedIn=()=>sessionStorage.getItem('tw-diner')===workspace.account_id;
function dinerAccess(fn){
  if(signedIn())return fn();
  open('Sign in',[el('p',{},'Use the diner attached to this local session. No phone verification, real reservation or payment is sent.'),
    el('strong',{},workspace.diner.profile.email)],[button('Continue as '+workspace.diner.profile.name,()=>{
    sessionStorage.setItem('tw-diner',workspace.account_id);
    dialog.close();
    render();
    if(fn!==render)return fn();
  },'primary')]);
}
function unavailable(label,reason){
  return node('div','unavailable',el('strong',{},label),el('small',{},reason));
}
function profileMenu(){
  const menu=el('details',{class:'user-menu'});
  const p=workspace.diner;
  const links=Object.entries({profile:routes.profile,reservations:routes.reservations,history:routes.history,...dinerRoutes()});
  menu.append(el('summary',{'aria-label':'My profile'},node('span','avatar',p.profile.name.split(' ').map(n=>n[0]).join('').slice(0,2)),
    node('span','hide-small',p.profile.name.split(' ')[0]),' ⌄'),
    node('div','flyout',el('strong',{},p.profile.name),note(p.points.toLocaleString('en-US')+' dining points'),
      links.map(([key,label])=>button(label,()=>go(key))),
      button('Sign out',()=>{sessionStorage.removeItem('tw-diner');return go('home');})));
  return menu;
}
document.addEventListener('click',event=>{
  for(const item of header.querySelectorAll('details[open]'))if(!item.contains(event.target))item.open=false;
});
function chooseLocation(){
  const list=el('div',{class:'locations'});
  const change=area=>{filters.area=area;filters.page=1;filters.query='';dialog.close();return go('discover');};
  const search=el('input',{type:'search',placeholder:'Search neighborhoods','aria-label':'Search neighborhoods'});
  function draw(){
    const areas=values(v=>v.neighborhood).filter(name=>name.toLowerCase().includes(search.value.toLowerCase()));
    list.replaceChildren(button('All of '+city,()=>change('')), ...areas.map(a=>button(a,()=>change(a))),note('Only '+city+' is loaded for this session.'));
  }
  search.addEventListener('input',draw);draw();open('Choose your location',[search,list]);
}
function drawHeader(){
  const access=(title,route)=>button(title,()=>dinerAccess(()=>go(route)));
  const active=workspace.diner.preferences.availability&&workspace.diner.alerts.some(a=>a.matches.length);
  const utility=node('div','utility',link('Mobile','https://www.opentable.com/mobile'),
    link('For Businesses ⌄','https://www.opentable.com/restaurant-solutions/'),
    button('EN ⌄',()=>open('Language',[el('p',{},'English (US)'),note('This offline edition has English translations only.')])));
  nav.replaceChildren(el('a',{class:'brand',href:'#home','aria-label':'Tablewise home'},node('span','brand-mark'),'Tablewise'),
    button([icon('pin'),node('span','hide-small',filters.area||city),'⌄'],chooseLocation,'location',{'aria-label':'Choose location'}),
    button([icon('search'),node('span','hide-small','Search')],()=>go('discover'),'search-link',{'aria-label':'Search'}),
    ...(signedIn()?[button([icon('bell'),active?'•':''],()=>go('notifications'),'alert-icon',{'aria-label':'Notifications'}),profileMenu()]:
      [access('Join rewards','rewards'),button('Sign in',()=>dinerAccess(render),'sign-in')]));
  header.replaceChildren(utility,nav);
  const group=(title,...items)=>node('div','footer-group',el('h3',{},title),...items);
  footer.replaceChildren(node('div','wrap foot',
    group('Discover',button('Restaurants near you',chooseLocation),button('Experiences',()=>preset({experience:true})),
      button('Private dining',()=>preset({private:true})),access('Gift cards','gifts')),
    group('Diners',access('My reservations','reservations'),access('Dining rewards','rewards'),access('Saved restaurants','saved'),access('Reviews','reviews')),
    group('Restaurants',link('For businesses','https://www.opentable.com/restaurant-solutions/'),link('Restaurant login','https://guestcenter.opentable.com/')),
    group('Support',link('Diner help','https://help.opentable.com/'),link('Privacy policy','https://www.opentable.com/legal/privacy-policy'),link('Terms of use','https://www.opentable.com/legal/terms-and-conditions'))),
    node('div','wrap disclaimer','Tablewise · Local simulation. Tables, payment methods and messages stay in this workspace. Public listings are dated snapshots.'));
}
function render(){
  root.dataset.view=section;
  if(['discover','venue'].includes(section))history.replaceState({search:{...filters}},'',location.href);
  drawHeader();
  content.replaceChildren();
  header.querySelectorAll('.search-band,.chipbar').forEach(n=>n.remove());
  if(!signedIn()&&!['home','discover','venue'].includes(section)){
    content.append(node('div','wrap empty',el('h1',{},routes[section]||'Your reservation'),button('Sign in',()=>dinerAccess(render),'primary')));
    return;
  }
  const draw={home,discover,venue:renderVenue,checkout:renderCheckout,reservations,history:renderHistory}[section];
  if(draw)draw();else renderDiner(section);
}
function icon(name){
  const paths={
    pin:'M12 22C5 14 4 12 4 9a8 8 0 1 1 16 0c0 3-1 5-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a7 5 0 0 1 16 0v2Z',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
    calendar:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4',
    camera:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    trend:'M3 18l7-7 4 4 7-9m-6 0h6v6',
    sliders:'M5 3v18M12 3v18M19 3v18M3 8h4m3 7h4m3-6h4',
    points:'M3 9l5-6h8l5 6-9 12ZM3 9h18M8 3l4 18 4-18',
    pizza:'M2 8Q11 0 22 8L12 22ZM4 11q8-5 16 0M9 12v1m5 1v1',
    fish:'M2 8l5 4-5 4V8Zm5 4q8-11 15 0-7 11-15 0ZM17 11v1',
    coffee:'M3 8h14v6q0 5-7 5t-7-5ZM17 8q9 0 0 7M7 2v2m5-2v2M3 22h15',
    center:'M3 11l18-8-8 18-2-8Z',
    expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
    card:'M2 5h20v14H2ZM2 10h20M6 15h3',
    bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v1',
    food:'M3 3v6q3 4 6 0V3M6 3v18M18 21V3q-5 6-4 11h4'
  };
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'19',height:'19',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[name]||paths.info);svg.append(path);
  return svg;
}

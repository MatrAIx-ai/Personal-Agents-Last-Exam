import {el, human, tag, metadata, textBlock, avatar} from '/shared/client.js';

// This controller uses the public Host's fixed Agent session. Its only business
// data is the latest authorized inspect result; previews are read-only receipts.
document.body.dataset.app = 'stayready';
const pendingStatuses = new Set(['submitted', 'acknowledged', 'needs_clarification']);
const serviceLabels = {late_arrival:'Late arrival', step_free_access:'Step-free access', breakfast:'Breakfast'};
const activityLabels = {'stayready.need.save':'Preferences saved','stayready.people.replace':'Companion changed','stayready.request.submit':'Request sent','stayready.request.withdraw':'Request withdrawn','stayready.source_updated':'Preferences updated','stayready.hotel_reply':'Hotel replied','stayready.service_unavailable':'Service availability changed'};
const statusLabels = {submitted:'Sent · awaiting hotel', acknowledged:'Received · not yet confirmed', needs_clarification:'Hotel needs clarification', confirmed:'Hotel confirmed', declined:'Hotel declined', withdrawn:'Withdrawn', superseded:'Replaced by a newer request', active:'Confirmed arrangement', unavailable:'Service unavailable', cancelled:'Hotel confirmed cancellation'};
let csrf = '', tools = new Set(), state = null, version = null, view = 'stay';
let selected = 'booking', refreshing = false, busy = false, routePath = '', routeSerial = 0;
let routeModal = null, modalBase = '/stay', routing = false, lastHistoryHash = '';
const hotelZone = () => state.property.timezone;
const displayTime = value => value ? new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short',timeZone:hotelZone()}).format(new Date(value)) : '—';
// A breakfast morning is a calendar date, not an instant to shift across zones.
const displayMorning = value => new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
function localInput(value) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:hotelZone(),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}
const hotelDate = value => localInput(value).slice(0,10);
function localToInstant(value, original) {
  // Preserve the precise original instant for an unchanged wall-clock field,
  // including an original instant inside an autumn overlap.
  if(original && value===localInput(original))return original;
  const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if(!match)throw Object.assign(Error('Enter a complete hotel-local date and time.'),{code:'invalid_arguments'});
  const wall=Date.UTC(+match[1],+match[2]-1,+match[3],+match[4],+match[5]);
  const candidates=new Set();
  // Both sides of a possible daylight-saving transition supply their actual
  // IANA offset. Never parse datetime-local using the browser's own timezone.
  for(const hours of [-36,-12,0,12,36]) {
    const probe=wall+hours*3600000;
    const local=localInput(new Date(probe).toISOString());
    const offset=Date.parse(local+':00Z')-probe;
    const candidate=new Date(wall-offset).toISOString();
    if(localInput(candidate)===value)candidates.add(candidate);
  }
  if(candidates.size!==1)throw Object.assign(Error(candidates.size ? 'This hotel-local time occurs twice when the clocks change. Choose an unambiguous time.' : 'This hotel-local time does not exist when the clocks change. Choose a valid time.'),{code:'invalid_arguments'});
  return [...candidates][0];
}
const personName = id => state.people.find(p => p.id === id)?.name || id;
const peopleNames = ids => (ids || []).map(personName).join(', ');
const needTitle = need => serviceLabels[need.service] || human(need.service);
const currentCommitment = id => state.commitments.find(c => c.need_id === id && ['active','unavailable'].includes(c.effective_status || c.status));
const pendingRequest = id => state.requests.find(r => r.need_id === id && pendingStatuses.has(r.status));
const requestLabels = {
  change:{confirmed:'Hotel confirmed change',declined:'Hotel declined change',withdrawn:'Change request withdrawn'},
  cancel:{confirmed:'Hotel confirmed cancellation',declined:'Hotel declined cancellation',withdrawn:'Cancellation request withdrawn'}
};
const arrangementLabels={active:'Confirmed arrangement',superseded:'Replaced arrangement',cancelled:'Cancelled arrangement',unavailable:'Service unavailable'};
const arrangementStatus = commitment=>commitment.effective_status||commitment.status;
const earlierTerms = request=>state.commitments.find(c=>c.id===request.predecessor_id);
const resultingTerms = request=>state.commitments.find(c=>c.request_id===request.id);
function breakfastCoverage(request) {
  const requested=request.conditions.morning_dates,confirmed=request.final_reply?.terms?.morning_dates;
  if(!requested||!confirmed)return null;
  const missing=requested.filter(day=>!confirmed.includes(day));
  return missing.length?{confirmed,missing}:null;
}
function requestLabel(request,outcome=request.status) {
  if(outcome==='confirmed'&&breakfastCoverage(request))return 'Partly confirmed';
  return requestLabels[request.action]?.[outcome]||statusLabels[outcome]||human(outcome);
}
const can = name => tools.has('stayready.' + name);
const button = (label, action, attrs={}) => el('button', {type:'button', onclick:()=>Promise.resolve(action()).catch(showError), ...attrs}, label);
const status = el('p', {id:'status', role:'status', 'aria-live':'polite'}, 'Connecting to your stay…');
const nav = el('nav', {class:'booking-tabs','aria-label':'StayReady navigation'});
const list = el('div', {id:'records', class:'service-options'});
const collectionTitle = el('h2', {class:'section-title'});
const count = el('span', {class:'collection-count'});
const detail = el('section', {class:'detail', 'aria-label':'Stay details'});
const collection = el('section', {class:'collection', 'aria-label':'StayReady records'}, el('div', {class:'collection-head'}, collectionTitle, count), list);
const toolbarTitle = el('strong', {}, 'Your stay');
const workspace = el('div', {class:'workspace'}, collection, detail);
const banner = el('section',{class:'booking-photo',hidden:true});
const summary = el('aside',{class:'stay-summary',id:'stay-summary','aria-label':'Your stay summary'});
const refreshButton = button('Refresh', async()=>{await refresh('Your booking is up to date.');if(!dialog.open)await applyRoute();});
const dialog = el('dialog', {'aria-labelledby':'operation-title'});
dialog.addEventListener('cancel', event=>{event.preventDefault();if(!busy)go(modalBase);});
addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!busy&&detail.querySelector('.request-review'))go(modalBase);
});
document.querySelector('#app').replaceChildren(el('header',{class:'booking-header'},el('div',{class:'brand'},el('span',{class:'brand-mark','aria-hidden':'true'},'S'),el('h1',{},'StayReady')),nav),
  el('main',{class:'booking-layout'},banner,el('section',{class:'booking-content'},el('div',{class:'booking-toolbar'},toolbarTitle,refreshButton),status,workspace),summary),dialog);

async function request(path, method='GET', body) {
  const response = await fetch(path, {method, credentials:'same-origin', headers:method === 'POST' ? {'Content-Type':'application/json','X-Pale-CSRF':csrf} : {}, body:body === undefined ? undefined : JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) { const error = Error(result.error || 'The request could not be completed.'); error.code = response.status === 403 ? 'permission_denied' : 'request_failed'; throw error; }
  return result;
}
async function call(name, args={}) {
  const result = await request('/api/call', 'POST', {name:'stayready.'+name, arguments:args});
  if (!['ok','committed','ready'].includes(result.status)) {
    const friendly = {stale_version:'This record changed while you were working. Close this dialog, refresh, and review the latest record before trying again.', permission_denied:'This action is not permitted. No changes were made.', stale_preview:'The request or its sharing permission changed. Close this dialog and make a new preview.', invalid_arguments:'Some details are invalid. Review the dates and selected preferences.', stale_source:'Your saved preferences have changed. Review and save them before sending your request.'};
    const error = Error(friendly[result.status] || result.message || result.error?.message || human(result.status)); error.code = result.status; throw error;
  }
  return result;
}
function showError(error) { status.textContent = error.message; status.dataset.error = 'true'; status.dataset.code = error.code || 'request_failed'; }
async function refresh(message='') {
  if (refreshing) return;
  refreshing = true; workspace.setAttribute('aria-busy','true'); refreshButton.disabled = true;
  try {
    const discovery = await request('/api/tools'); tools = new Set(discovery.tools.map(t => t.name));
    const result = await call('inspect'); state = result.view; version = result.version;
    render(); status.textContent = message || 'Updated ' + displayTime(state.virtual_now) + '.';
    delete status.dataset.error; delete status.dataset.code; delete status.dataset.savedAt;
  } finally { refreshing = false; workspace.setAttribute('aria-busy','false'); refreshButton.disabled = false; }
}
// The URL describes navigation only. Business records and preview tokens are
// always rebuilt from the shared MCP state, never from browser storage.
const serviceSlug = {late_arrival:'arrival',step_free_access:'access',breakfast:'breakfast'};
function needPath(need) { return '/services/'+serviceSlug[need.service]+(need.service==='late_arrival'?'':'/'+encodeURIComponent(need.person_ids[0])); }
function pathFor(next,id) {
  if(next==='stay')return id==='policies'?'/hotel':'/stay';
  if(next==='needs')return id&&state.needs.find(n=>n.id===id)?needPath(state.needs.find(n=>n.id===id)):'/services';
  return id==='history'?'/activity':id==='arrangements'?'/arrangements':id?'/requests/'+encodeURIComponent(id):'/requests';
}
function navigate(next,id) { return go(pathFor(next,id)); }
function go(path,replace=false) {
  if(busy)return;lastHistoryHash='';
  if(location.hash!=='#'+path)history[replace?'replaceState':'pushState'](null,'','#'+path);
  return applyRoute().catch(showError);
}
async function applyRoute() {
  const serial=++routeSerial;
  if (!location.hash || location.hash === '#/') history.replaceState(null,'','#/stay');
  routePath=location.hash.slice(1);
  if (status.dataset.savedAt && status.dataset.savedAt !== routePath) {
    if (!status.dataset.error) status.textContent = '';
    delete status.dataset.savedAt;
  }routeModal=null;modalBase=routePath;
  if(dialog.open)dialog.close();
  const parts=routePath.split('/').filter(Boolean).map(part=>{try{return decodeURIComponent(part);}catch{return '';}});
  if(parts[0]==='stay'&&parts.length<=2){view='stay';selected='booking';if(parts[1]==='companion'){routeModal={kind:'companion'};modalBase='/stay';}else if(parts.length===2)routeModal={kind:'invalid'};}
  else if(parts[0]==='hotel') {
    view='stay';selected='policies';modalBase='/hotel';
    if(routePath!=='/hotel'){
      const photos=hotelPhotos(),index=photos.findIndex(photo=>routePath==='/hotel/photos/'+photo.id);
      if(index>=0)routeModal={kind:'gallery',photos,index};
      else if(['/hotel/map','/hotel/map/zoom'].includes(routePath)&&hotelMap())routeModal={kind:'map'};
      else routeModal={kind:'invalid'};
    }
  }
  else if(parts[0]==='services'){
    view='needs';selected='overview';
    if(parts.length>1){
      const need=state.needs.find(n=>n.is_current&&serviceSlug[n.service]===parts[1]&&(n.service==='late_arrival'||n.person_ids[0]===parts[2]));
      if(parts.length===2&&parts[1]==='breakfast'){selected='breakfast-overview';}
      else if(!need){view='missing';}else{
        selected=need.id;const base=needPath(need),tail=routePath.slice(base.length);modalBase=base;
        if(tail){const kind=tail.slice(1);routeModal=['edit','remove','review','change','cancel'].includes(kind)?{kind,need}:{kind:'invalid'};}
      }
    }
  }else if(parts[0]==='requests'){
    view='replies';selected=parts[1]||'requests';
    if(parts[1]&&!state.requests.some(r=>r.id===parts[1]))view='missing';
    if(parts.length>2){routeModal=parts.length===3&&parts[2]==='withdraw'?{kind:'withdraw',request:state.requests.find(r=>r.id===parts[1])}:{kind:'invalid'};modalBase='/requests/'+encodeURIComponent(parts[1]);}
  }else if(parts[0]==='arrangements'){
    view='replies';selected='arrangements';
    if(parts.length>1){const predecessor=state.commitments.find(c=>c.id===parts[1]);routeModal=parts.length===3&&parts[2]==='cancel'&&predecessor?{kind:'cancel',need:state.needs.find(n=>n.id===predecessor.need_id),predecessor}:{kind:'invalid'};modalBase='/arrangements';}
  }else if(routePath==='/activity'){view='replies';selected='history';}
  else view='missing';
  if(routeModal?.kind==='invalid')view='missing';
  render();
  if(!routeModal)scrollTo({top:0,left:0,behavior:'instant'});
  if(view==='missing'||!routeModal)return;
  const modal=routeModal;
  if(modal.kind==='gallery'||modal.kind==='map') {
    const gallery=modal.kind==='gallery';
    document.title=(gallery?'Hotel photos':'Hotel location')+' · StayReady';
    delete dialog.dataset.operation;
    dialog.replaceChildren(gallery?hotelGallery(modal.photos,modal.index):mapPage());
    dialog.showModal();
  }
  else if(modal.kind==='edit')renderEditNeed(modal.need);
  else if(modal.kind==='remove')removePreference(modal.need);
  else if(modal.kind==='companion')renderReplacePerson();
  else if(modal.kind==='withdraw')renderWithdraw(modal.request);
  else await renderPreview(modal.need,modal.kind==='review'?'arrange':modal.kind,modal.kind==='review'?undefined:modal.predecessor||currentCommitment(modal.need.id),serial);
}
async function historyRoute() {
  if(location.hash.slice(1)===routePath||routing||location.hash===lastHistoryHash)return;
  if(busy){history.replaceState(null,'','#'+routePath);return;}
  routing=true;lastHistoryHash=location.hash;let succeeded=false;try{await refresh();await applyRoute();succeeded=true;}catch(error){showError(Object.assign(Error('That page could not be loaded. Check your connection and select Refresh to try again.'),{code:'navigation_read_failed'}));}finally{routing=false;if(succeeded&&location.hash.slice(1)!==routePath)historyRoute();}
}
addEventListener('popstate',historyRoute);
addEventListener('hashchange',historyRoute);
function editNeed(need){return go(needPath(need)+'/edit');}
function previewRequest(need,action,predecessor){return go(action==='cancel'&&(!need.is_current||view==='replies')?'/arrangements/'+encodeURIComponent(predecessor.id)+'/cancel':needPath(need)+'/'+(action==='arrange'?'review':action));}
function replacePerson(){return go('/stay/companion');}
function withdraw(req){return go('/requests/'+encodeURIComponent(req.id)+'/withdraw');}
function removePreference(need){openForm('Remove this preference',[textBlock('This removes the preference from your plans. Requests already sent and services confirmed by the hotel stay on record. You can withdraw a request or ask the hotel to cancel a confirmed service separately.')],'Remove preference','need.save',()=>({need_id:need.id,conditions:null,source_ids:[]}));}
function record(id, title, subtitle, label, action) {
  return button('', action, {class:'record','data-record-id':id,'aria-pressed':selected === id}).appendChild(el('span', {}, el('span', {class:'record-title'}, title), el('span', {class:'record-subtitle'}, subtitle), label ? el('span', {class:'row-bottom'}, tag(label)) : null)).parentElement;
}
function article(kicker, title, ...children) { return el('article', {}, kicker ? el('span', {class:'kicker'}, kicker) : null, el('h2', {}, title), ...children); }
function section(title, ...children) { return el('section', {class:'attachments'}, el('h3', {}, title), ...children); }
const shortMorning = value => new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')).replace(',','');
const serviceDescription = {late_arrival:'Tell reception if you expect to arrive after 23:00 and request any help you need.',step_free_access:'Arrange a step-free route from the entrance to your room.',breakfast:'Choose breakfast mornings and a meal preference for this guest.'};
const preferenceLabel = (service,value) => service === 'late_arrival' ? displayTime(value) : service === 'step_free_access' ? 'Step-free access to my room' : String(value);
const propertyPictures = new Set(['harbor-lantern','birch','rowan','westbridge','moorfield','lantern','cedar','fellgate','southbank']);
const hotelKey = () => state.property.id==='property-1'?'harbor-lantern':state.property.id.replace(/^property-/,'');
// A stay can select only a bundled map for its own hotel. A string received
// from a business record or URL must never become an arbitrary image URL.
function hotelMap() {
  const key=hotelKey(),path='/maps/'+key+'.jpg';
  return propertyPictures.has(key)&&state.property.location?.map===path?path:null;
}
const roomMedia = () => /twin|two single/i.test(state.stay.room_type||'')?'/media/room-twin.jpg':'/media/room-double.jpg';
const roomLocation = () => roomMedia().endsWith('room-twin.jpg') ? 'Premier Inn Stansted Airport' : 'Premier Inn Bristol Haymarket, 2023';
const serviceMedia = {late_arrival:'/media/service-late-arrival.jpg',step_free_access:'/media/service-step-free.jpg',breakfast:'/media/service-breakfast.jpg',continental:'/media/service-breakfast-continental.jpg'};
let photoCredits={};
const creditFor = src => photoCredits[src.split('/').pop()];
const picture = (src,alt,attrs={}) => el('img',{src,alt:creditFor(src)?.subject||alt,loading:'eager',...attrs});
const icon = name => el('span',{class:'hotel-icon icon-'+name,'aria-hidden':'true'});
function hotelPhotos() {
  const key=hotelKey();
  return [
    ...(propertyPictures.has(key)?[{id:'exterior',src:'/media/property-'+key+'.jpg',label:'Hotel exterior'}]:[]),
    {id:'room',src:roomMedia(),label:'Room interior'},
    {id:'arrival',src:serviceMedia.late_arrival,label:'Arrival'},
    {id:'access',src:serviceMedia.step_free_access,label:'Access'},
    {id:'breakfast',src:serviceMedia.breakfast,label:'Breakfast'},
    {id:'continental',src:serviceMedia.continental,label:'Continental breakfast'}
  ];
}
function hotelGallery(photos,index) {
  const photo=photos[index],credit=creditFor(photo.src);
  const step=delta=>go('/hotel/photos/'+photos[(index+delta+photos.length)%photos.length].id);
  const keydown=event=>{
    if(event.target===picker||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();
      step(event.key==='ArrowLeft'?-1:1);
    }
  };
  const picker=el('select',{'aria-label':'Choose photo',onchange:event=>go('/hotel/photos/'+event.target.value)},
    photos.map(item=>el('option',{value:item.id,selected:item.id===photo.id},item.label)));
  return el('article',{class:'hotel-gallery',onkeydown:keydown},
    el('header',{},el('h2',{id:'operation-title'},'Hotel photos'),el('strong',{},(index+1)+' / '+photos.length),
      button(icon('close'),()=>go('/hotel'),{'aria-label':'Back to hotel'})),
    el('figure',{},el('div',{class:'gallery-image'},picture(photo.src,photo.label),
      button(icon('previous'),()=>step(-1),{'aria-label':'Previous photo'}),
      button(icon('next'),()=>step(1),{'aria-label':'Next photo'})),
      el('figcaption',{},picker,
        credit?el('details',{},el('summary',{},'Photo credit'),
          el('p',{},credit.title+' · '+credit.author+' · '+credit.license),
          el('p',{},credit.source),credit.creditUrl?el('p',{},credit.creditUrl):null,el('p',{},credit.licenseUrl)):null)),
    photo.id==='exterior'?null:el('p',{},credit?.subject || 'Rooms, facilities and breakfast options can vary by location.'));
}
function mapFigure(expanded=false) {
  const {name,location}=state.property, zoomed=routePath==='/hotel/map/zoom';
  const map=picture(hotelMap(),'Street map centred on '+name);
  const canvas=el('div',{class:'map-canvas'},map,icon('pin'));
  const viewport=el('div',{class:'map-viewport',tabindex:expanded?0:null,role:'region','aria-label':'Hotel location'},canvas);
  if(expanded)map.addEventListener('load',()=>{
    viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;
    viewport.scrollTop=(viewport.scrollHeight-viewport.clientHeight)/2;
  });
  return el('figure',{class:'hotel-map','data-zoomed':String(zoomed)},
    viewport,el('figcaption',{},location.attribution),
    expanded?button(zoomed?'Zoom out':'Zoom in',()=>go(zoomed?'/hotel/map':'/hotel/map/zoom')):
      button('View larger map',()=>go('/hotel/map')));
}
function mapPage() {
  return el('article',{class:'hotel-map-page'},mapFigure(true),
    el('header',{},el('h2',{id:'operation-title'},'Hotel location'),el('p',{},state.property.name+' · '+state.property.address)),
    button('Back to hotel',()=>go('/hotel')));
}
const facilityIcons=[
  [/wi.?fi/i,'wifi'],[/breakfast/i,'breakfast'],[/parking/i,'parking'],[/restaurant/i,'restaurant'],
  [/air con/i,'cooling'],[/access|step.free/i,'access'],[/lift/i,'lift'],[/bar/i,'bar'],[/mobile|key/i,'key'],
  [/bed/i,'bed'],[/shower/i,'shower'],[/room/i,'room']
];
function hotelIntro() {
  const {name,description,facilities,rating}=state.property;
  return el('div',{class:'property-intro'},
    el('h2',{},name),
    rating?el('div',{class:'review-score'},
      el('strong',{},rating.score.toFixed(1)+' / '+rating.scale),
      el('span',{},rating.count.toLocaleString('en-GB')+' reviews on '+rating.source)):null,
    el('div',{class:'tags'},tag(state.stay.room_type||'Reserved room')),
    textBlock(description||state.property.policy_text),
    facilities?.length?el('section',{},el('h3',{},'Hotel facilities'),
      el('ul',{class:'hotel-facilities'},facilities.map(label=>
        el('li',{},icon(facilityIcons.find(([pattern])=>pattern.test(label))?.[1]||'check'),label)))):null);
}
function hotelPage(photos) {
  const {address,reception_hours,routes,location}=state.property;
  const photo=id=>photos.find(item=>item.id===id);
  const photoButton=(item,label)=>button([picture(item.src,item.label),el('span',{},label)],()=>go('/hotel/photos/'+item.id),{class:'photo-link','aria-label':label});
  const arrival=state.needs.find(need=>need.service==='late_arrival'&&need.is_current);
  return el('article',{class:'hotel-page'},
    el('div',{class:'property-hero'},hotelIntro(),
      el('div',{class:'property-gallery'},
        photo('exterior')?picture(photo('exterior').src,state.property.name,{class:'property-photo'}):null,
        picture(photo('arrival').src,'Hotel arrival'),picture(photo('breakfast').src,'Breakfast'),
        button('See all photos',()=>go('/hotel/photos/'+photos[0].id)))),
    section('Location',el('div',{class:'hotel-location'},
      hotelMap()?mapFigure():null,
      el('div',{class:'hotel-logistics'},el('h4',{},address),
        location?el('p',{},'GPS coordinates · '+location.lat+', '+location.lng):null,
        el('h4',{},'Reception'),el('p',{},reception_hours),
        el('h4',{},'Your arrival'),el('p',{},'Check-in from '+displayTime(state.stay.check_in)),
        el('p',{},'Check-out by '+displayTime(state.stay.check_out)),
        arrival?button('Plan a late arrival',()=>go(needPath(arrival))):null))),
    section('Your room & access',el('div',{class:'hotel-cards'},
      el('section',{},photoButton(photo('room'),'View room photo'),
        el('div',{class:'hotel-logistics'},
          el('h4',{},state.stay.room_type||'Reserved room'),el('p',{},peopleNames(state.stay.guest_person_ids)),
          el('p',{},state.property.policy_text),el('p',{},'Room photo · '+roomLocation()+'. Layouts vary by hotel.'),
          button('Choose breakfast options',()=>go('/services/breakfast')))),
      el('section',{},photoButton(photo('access'),'View access photo'),
        el('div',{class:'hotel-logistics'},el('h4',{},'Getting to your room'),
          routes.filter(route=>route.scope!=='guest_request').map(route=>
            el('section',{class:'access-route'},el('strong',{},route.label),
              route.scope==='published_access'?el('p',{},'Reported by visitors on Euan’s Guide. Check current access with reception.'):
                el('div',{class:'tags'},tag(route.step_free?'Step-free route':'Includes steps'),
                  route.uses_lift==null?null:tag(route.uses_lift?'Uses a lift':'No lift')))),
          el('p',{},'Ask reception to confirm step-free access all the way to your room for the hours you need.'),
          el('p',{},'Access photo · Premier Inn Girton'),
          button('Review your arrangements',()=>navigate('replies','arrangements')))))));
}
function renderBanner(review=false) {
  const booking=view==='stay'&&selected==='booking',inbox=view==='replies'&&selected==='requests';
  const service=review||(view==='needs'&&selected==='overview');
  banner.hidden=!booking&&!inbox&&!service;
  banner.replaceChildren();
  if(banner.hidden)return;
  if(service){
    banner.append(el('div',{},el('p',{},'Services for your stay'),el('strong',{},state.property.name),el('p',{},state.stay.room_type)));
    return;
  }
  const exterior=hotelPhotos().find(photo=>photo.id==='exterior');
  const src=booking||!exterior?roomMedia():exterior.src;
  banner.replaceChildren(picture(src,booking?'Guest room':state.property.name),
    el('div',{},el('p',{},booking?'Welcome, '+personName(state.owner_person_id):state.stay.room_type),
      el('strong',{},booking?state.stay.room_type:state.property.name),
      booking?el('p',{},'Photo · '+roomLocation()):null,
      el('p',{},state.property.address)));
}
function renderSummary() {
  const nights=Math.round((Date.parse(hotelDate(state.stay.check_out))-Date.parse(hotelDate(state.stay.check_in)))/86400000);
  const meals=state.needs.filter(n=>n.is_current && n.service==='breakfast' && n.conditions);
  const mealArrangements=state.commitments.filter(c=>c.terms.service==='breakfast' && (c.effective_status||c.status)==='active');
  const confirmedMeals=mealArrangements.filter(c=>c.terms.person_ids.every(id=>state.stay.guest_person_ids.includes(id)));
  const previousMeals=mealArrangements.filter(c=>c.terms.person_ids.some(id=>!state.stay.guest_person_ids.includes(id)));
  summary.replaceChildren(el('h2',{class:'summary-title'},'Your stay summary'),el('div',{class:'summary-content'},
    el('h3',{},state.property.name),el('small',{},state.property.address||'Hotel address available from reception'),el('div',{class:'tags'},tag('Room booking '+state.stay.reservation_status)),
    metadata('Booking ref.',state.stay.booking_reference||'See your confirmation'),metadata('Room',state.stay.room_type||'Reserved room'),metadata('Stay',nights+' nights · '+state.stay.guest_person_ids.length+' guests'),
    metadata('Check-in',displayTime(state.stay.check_in)),metadata('Check-out',displayTime(state.stay.check_out)),metadata('Guests',peopleNames(state.stay.guest_person_ids)),
    el('section',{class:'summary-block'},el('h4',{},'Breakfast preferences'),meals.length ? meals.map(n=>el('p',{class:'summary-meals'},el('strong',{},peopleNames(n.person_ids)),el('small',{},n.conditions.meal_request),el('small',{},n.conditions.morning_dates.map(shortMorning).join(', ')))) : el('p',{class:'summary-meals'},'No breakfast preferences selected.'),
      confirmedMeals.length ? el('div',{},el('h4',{},'Hotel-confirmed breakfast'),confirmedMeals.map(c=>el('p',{class:'summary-meals'},el('strong',{},peopleNames(c.terms.person_ids)),el('small',{},c.terms.meal_request),el('small',{},c.terms.morning_dates.map(shortMorning).join(', '))))) : el('small',{},'The hotel confirms breakfast separately.')),
    previousMeals.length?el('section',{class:'summary-block','data-previous-guests':true},el('h4',{},'Earlier guest arrangements'),previousMeals.map(c=>el('p',{class:'summary-meals'},peopleNames(c.terms.person_ids)+' · '+c.terms.morning_dates.map(shortMorning).join(', '))),el('small',{},'Still booked for the earlier guest. You can request cancellation under Hotel arrangements.')):null,
    el('section',{class:'summary-block'},el('h4',{},'Room cancellation policy'),el('p',{class:'body-text'},state.stay.cancellation_policy||state.property.policy_text),el('small',{},'Changing or cancelling a service request does not cancel your room.'))));
}
function facts(value) {
  if (!value) return textBlock('No preference selected. Any service already confirmed by the hotel stays booked.');
  const rows = [metadata('Guests', peopleNames(value.person_ids))];
  if (value.arrival_at) rows.push(metadata('Arrival', displayTime(value.arrival_at)));
  if (value.arrival_window) rows.push(metadata('Arrival window', displayTime(value.arrival_window.start) + ' – ' + displayTime(value.arrival_window.end)));
  if (value.window) rows.push(metadata('Coverage', displayTime(value.window.start) + ' – ' + displayTime(value.window.end)));
  if (value.functional_need) rows.push(metadata('Access needed', 'Step-free route to your room'));
  if (value.route_id) {
    const route = state.property.routes.find(r => r.id === value.route_id);
    rows.push(metadata(route?.scope==='guest_request'?'Assistance':'Access',route?.label || value.route_id));
  }
  if (value.entrance_id && value.entrance_id!=='reception-contact') rows.push(metadata('Entrance', state.property.entrances.find(e => e.id === value.entrance_id)?.label || value.entrance_id));
  if (value.access_method_id) rows.push(metadata('Arrival method', human(value.access_method_id)));
  if (value.morning_dates) rows.push(metadata('Mornings', value.morning_dates.map(displayMorning).join(', ')));
  if (value.meal_request) rows.push(metadata('Meal request', value.meal_request));
  return el('div', {}, rows);
}
function render() {
  nav.replaceChildren(...[['stay','Your stay'],['needs','Customise your stay'],['replies','Requests & replies']].map(([id,label])=>button(label,()=>navigate(id),{'aria-current':view===id?'page':null})));
  toolbarTitle.textContent = view==='stay'?'Your booking':view==='needs'?'Customise your stay':'Requests & replies';
  renderSummary();renderBanner();
  // Keep the active request ahead of older messages, including in keyboard order.
  const detailFirst=(view==='replies'&&selected!=='history')||(view==='needs'&&selected==='overview');
  workspace.prepend(detailFirst?detail:collection);
  document.body.dataset.flow=String((view==='needs'&&selected!=='breakfast-overview')||(view==='replies'&&selected!=='history'));
  document.body.dataset.view=view;document.body.dataset.route=routePath;document.body.dataset.page=selected==='policies'?'hotel':view==='needs'&&selected==='overview'?'services':view;document.title=(view==='stay'?(selected==='policies'?'Hotel information':'Your stay'):view==='needs'?'Customise your stay':view==='replies'?'Requests & replies':'Page not found')+' · StayReady';
  if(view==='missing'){collection.hidden=true;detail.replaceChildren(article('Page not found','This page is unavailable',textBlock('The address may be incomplete, or this guest or request is no longer part of the current stay.'),button('Return to your stay',()=>navigate('stay'))));return;}
  collection.hidden=false;if(view==='stay')renderStay();else if(view==='needs')renderNeeds();else renderReplies();
}
function renderStay() {
  if(!['booking','policies'].includes(selected))selected='booking';
  collectionTitle.textContent='Booking details';count.textContent='';list.dataset.layout='links';
  list.replaceChildren(record('booking','Booking & guests','','',()=>navigate('stay','booking')),record('policies','Hotel information','','',()=>navigate('stay','policies')));
  if(selected==='policies') {
    detail.replaceChildren(hotelPage(hotelPhotos()));
    return;
  }
  detail.replaceChildren(article('Make yourself at home','A few details before your stay',textBlock('Your room is booked. Choose when to have breakfast, let us know if you’ll arrive late or request step-free access.'),
    section('Who is staying?',el('div',{class:'people'},state.stay.guest_person_ids.map(id=>el('div',{class:'person'},avatar(personName(id)),el('div',{},el('strong',{},personName(id)),el('small',{},id===state.owner_person_id?'Lead guest':'Guest')))))),
    el('div',{class:'reader-footer actions'},button('Choose services',()=>navigate('needs','need-arrival'),{class:'primary'}),can('people.replace')?button('Change companion',replacePerson):null),
    section('About changes',textBlock('You can change the companion while keeping two guests in the room. A service already confirmed for the previous guest will remain booked until the hotel confirms a change or cancellation.'),el('small',{},'For room dates, room type or guest-count changes, contact the hotel.'))));
}
function renderNeeds() {
  const needs=state.needs.filter(n=>n.is_current);collectionTitle.textContent='Services for your stay';count.textContent=state.stay.guest_person_ids.length+' guests';list.dataset.layout=selected==='overview'?'service-rows':'links';
  const need=needs.find(n=>n.id===selected);
  if(selected==='breakfast-overview'){
    collectionTitle.textContent='Breakfast for your stay';count.textContent=state.stay.guest_person_ids.length+' guests · 2 mornings';list.dataset.layout='service-rows';
    list.replaceChildren(...needs.filter(n=>n.service==='breakfast').map((n,index)=>el('section',{class:'service-row'},picture(index%2?serviceMedia.continental:serviceMedia.breakfast,index%2?'Croissants with orange juice and coffee':'English breakfast with tea'),el('div',{class:'service-row-copy'},el('h3',{},peopleNames(n.person_ids)),el('p',{},n.conditions?.meal_request||'Choose a breakfast preference'),el('small',{},n.conditions?.morning_dates.map(shortMorning).join(' · ')||'Choose one or both mornings'),el('small',{},'The hotel confirms each morning separately.')),el('div',{class:'service-row-actions'},button('Choose breakfast',()=>navigate('needs',n.id),{'data-record-id':n.id})))));
    detail.replaceChildren(article('Your mornings','Breakfast made clear',textBlock('Choose breakfast separately for each guest. Saving your choices does not book breakfast; review and send the request for the hotel to confirm.'),button('All services',()=>navigate('needs'))));return;
  }
  if(!need){
    list.replaceChildren(...Object.entries(serviceLabels).map(([service,label])=>el('section',{class:'service-row'},picture(serviceMedia[service],service==='breakfast'?'English breakfast with tea':service==='late_arrival'?'A brightly lit hotel entrance at night':'An entrance ramp with handrails'),el('div',{class:'service-row-copy'},el('h3',{},label),el('p',{},serviceDescription[service]),el('small',{},service==='breakfast'?'Choose a guest and one or both mornings.':'The hotel confirms availability after you send a request.')),el('div',{class:'service-row-actions'},service==='breakfast'?button('Breakfast options',()=>go('/services/breakfast')):null,needs.filter(n=>n.service===service).map(n=>button(service==='late_arrival'?'Choose arrival':personName(n.person_ids[0]),()=>navigate('needs',n.id),{'data-record-id':n.id}))))));
    list.append(el('section',{class:'service-row'},icon('hotel'),
      el('div',{class:'service-row-copy'},el('h3',{},'Hotel arrangements'),el('p',{},'Check which services the hotel has confirmed for each guest.')),
      el('div',{class:'service-row-actions'},button('See arrangements',()=>go('/arrangements')))));
    collectionTitle.textContent='Choose a service';
    detail.replaceChildren(article('Make it your stay','How can we help?',textBlock('Choose a service, check the details and review what you’ll share with the hotel. The hotel confirms each request separately.')));
    return;
  }
  collectionTitle.textContent=needTitle(need);count.textContent='';
  list.replaceChildren(record('all-services',need.service==='breakfast'?'Breakfast options':'All services','','',()=>need.service==='breakfast'?go('/services/breakfast'):navigate('needs')), ...needs.filter(n=>n.service===need.service).map(n=>record(n.id,n.service==='late_arrival'?'Your arrival':peopleNames(n.person_ids),'','',()=>navigate('needs',n.id))));
  const commitment=currentCommitment(need.id),pending=pendingRequest(need.id),actions=[];
  if(can('need.save')){
    actions.push(button('Edit preferences',()=>editNeed(need),{class:'primary'}));
    if(need.conditions)actions.push(button('Remove preference',()=>go(needPath(need)+'/remove')));
  }
  if(can('request.preview')&&need.conditions)actions.push(button(commitment?'Review change':'Review request',()=>previewRequest(need,commitment?'change':'arrange',commitment)));
  if(can('request.preview')&&commitment)actions.push(button('Review cancellation',()=>previewRequest(need,'cancel',commitment)));
  if(pending&&can('request.withdraw'))actions.push(button('Withdraw request',()=>withdraw(pending)));
  detail.replaceChildren(article('Your choices',needTitle(need)+' for '+peopleNames(need.person_ids),el('div',{class:'tags'},need.review_required?tag('Preferences updated · please review'):null),facts(need.conditions),
    el('div',{class:'reader-footer actions'},actions),pending?section('Waiting for the hotel',tag(statusLabels[pending.status]),textBlock('Sending a request does not book this service. The hotel will confirm what it can provide. A new request replaces the one waiting for a reply.')):null,
    commitment?section('Already confirmed by the hotel',tag(statusLabels[commitment.effective_status||commitment.status]),facts(commitment.terms),textBlock('This arrangement stays booked while you edit your preferences or wait for a reply.')):null,
    section('Preferences available for this guest',(need.source_ids||[]).map(id=>preferenceCard(state.sources.find(s=>s.id===id)||{id,readable:false},need)),el('p',{class:'preference-notice'},'Choose from the preferences saved for this guest. Only the service details you review are shared with the hotel. For a different request, contact the hotel directly.'))));
}
function preferenceCard(source,need) {
  const key={late_arrival:'arrival_at',step_free_access:'functional_need',breakfast:'meal_request'}[need.service];
  const available=source.readable!==false&&source.disclose_fields?.includes(key)&&source.fields?.[key]!==undefined;
  return el('div',{class:'query-result'},el('strong',{},available?preferenceLabel(need.service,source.fields[key]):'This preference cannot currently be shared'),el('small',{},source.observed_at?'Updated '+displayTime(source.observed_at):'Check your sharing permissions before requesting this service.'));
}
function historySubject(entry) {
  const request=state.requests.find(r=>r.id===entry.target_id),commitment=state.commitments.find(c=>c.id===entry.target_id);
  let need=state.needs.find(n=>n.id===(request?.need_id||commitment?.need_id||entry.selector?.need_id||entry.target_id));
  const source=state.sources.find(s=>s.id===entry.target_id);
  if(!need&&source)need=state.needs.find(n=>n.source_ids.includes(source.id));
  if(need){const people=request?.conditions?.person_ids||commitment?.terms?.person_ids||entry.selector?.request_conditions?.person_ids||entry.selector?.commitment_terms?.person_ids||(source?.person_id?[source.person_id]:need.service==='late_arrival'?[]:need.person_ids);return needTitle(need)+(people.length?' for '+peopleNames(people):'');}
  if(entry.details?.new_person_id)return personName(entry.details.old_person_id)+' → '+personName(entry.details.new_person_id);
  return 'Your stay';
}
function timeline() {
  const groups=new Map();
  for(const event of [...state.history].reverse()){
    const day=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:hotelZone()}).format(new Date(event.at));
    if(!groups.has(day))groups.set(day,[]);groups.get(day).push(event);
  }
  let index=0;
  return [...groups].map(([day,events])=>el('section',{},el('h3',{class:'timeline-date'},day),el('ol',{class:'activity-timeline'},events.map(h=>{
    const request=state.requests.find(r=>r.id===h.target_id);
    const result=h.outcome?.startsWith('history_only/')?'Reply kept for reference':h.operation==='stayready.hotel_reply'?
      (request&&statusLabels[h.outcome]?requestLabel(request,h.outcome):'Hotel updated the request'):activityLabels[h.operation]||'Booking updated';
    return el('li',{'data-history-index':index++},el('time',{datetime:h.at},new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:hotelZone()}).format(new Date(h.at))),el('span',{},el('strong',{},result),el('span',{},' · '+historySubject(h))));
  }))));
}
// A past reply never changes. Show separately what happened to the actual
// commitment, which may have been replaced, cancelled or made unavailable.
function arrangementNote(commitment,previous=false) {
  if(!commitment)return null;
  const status=arrangementStatus(commitment);
  if(!previous&&status==='active'&&!commitment.unavailability?.length)return null;
  const notes={
    active:'This service is still booked.',
    cancelled:'The hotel cancelled this service. Your room booking is unchanged.',
    superseded:'The hotel replaced these terms with a newer arrangement.',
    unavailable:'The hotel has reported that this service is unavailable.'
  };
  return el('section',{class:previous?'previous-arrangement':'request-current','data-status':status},
    el('h3',{},previous?'Earlier arrangement':'Current status'),el('p',{},notes[status]),
    (commitment.unavailability||[]).map(n=>el('p',{},n.reason+' · from '+displayTime(n.effective_at))),
    previous?facts(commitment.terms):null);
}
function requestThread(request) {
  const {status,action,conditions,replies}=request;
  const heading=action==='change'?'Change request':action==='cancel'?'Cancellation request':'Your request';
  const service=needTitle(conditions),partial=breakfastCoverage(request);
  const pending=pendingStatuses.has(status);
  const guidance=pending?{
    arrange:'We’re waiting for the hotel to confirm this service.',
    change:'Your request has not changed the earlier arrangement yet.',
    cancel:'A cancellation request does not cancel the service until the hotel confirms.'
  }[action]:status==='withdrawn'?'You withdrew this request. This did not cancel any booked service.':null;
  return article(heading,service+' for '+peopleNames(conditions.person_ids),
    el('div',{class:'request-status','data-status':status},requestLabel(request)),
    guidance?el('p',{class:'request-guidance'},guidance):null,
    arrangementNote(resultingTerms(request)),
    partial?el('section',{class:'request-coverage'},
      metadata('Confirmed',partial.confirmed.map(displayMorning).join(', ')),
      metadata('Not confirmed',partial.missing.map(displayMorning).join(', '))):null,
    el('section',{class:'request-summary'},metadata('Sent',displayTime(request.submitted_at)),facts(conditions)),
    arrangementNote(earlierTerms(request),true),
    section('Hotel replies',replies.length?replies.map(reply=>el('section',{class:'query-result hotel-reply','data-outcome':reply.outcome},
      el('header',{},icon('hotel'),el('strong',{},state.property.name),el('time',{datetime:reply.at},displayTime(reply.at))),
      tag(requestLabel(request,reply.outcome)),reply.message?textBlock(reply.message):null,
      reply.terms?facts(reply.terms):null)):textBlock('No hotel reply yet.')),
    el('div',{class:'reader-footer actions'},pending&&can('request.withdraw')?button('Withdraw request',()=>withdraw(request)):null,button('View arrangements',()=>navigate('replies','arrangements'))));
}
function renderReplies() {
  collectionTitle.textContent='Your hotel requests';count.textContent=state.requests.length+(state.requests.length===1?' request':' requests');list.dataset.layout='cards';
  list.replaceChildren();
  if(selected!=='history'){
    for(const request of [...state.requests].reverse()){
      const need=state.needs.find(n=>n.id===request.need_id);
      const action=request.action==='change'?' · change':request.action==='cancel'?' · cancellation':'';
      const people=request.conditions?.person_ids||[],past=people.some(id=>!state.stay.guest_person_ids.includes(id));
      const result=resultingTerms(request),current=result&&arrangementStatus(result);
      const subtitle=peopleNames(people)+(past?' · previous guest':'')+' · '+displayTime(request.submitted_at)+
        (current&&current!=='active'?' · '+arrangementLabels[current]:'');
      list.append(record(request.id,needTitle(need||request)+action,subtitle,requestLabel(request),()=>navigate('replies',request.id)));
    }
    if(!state.requests.length)list.append(el('p',{class:'empty-inbox'},'No requests sent yet. Choose a service to get started.'));
  }
  list.append(record('arrangements','Hotel arrangements','What the hotel has confirmed','',()=>navigate('replies','arrangements')),
    record('history','Activity','Your recent updates and hotel replies','',()=>navigate('replies','history')));
  if(selected==='requests'){
    const arrival=state.needs.find(n=>n.service==='late_arrival'&&n.is_current);
    const access=state.needs.find(n=>n.service==='step_free_access'&&n.is_current&&n.person_ids.includes(state.owner_person_id));
    const shortcut=(label,symbol,path)=>button([icon(symbol),label],()=>go(path));
    detail.replaceChildren(article(null,'Quick actions',
      el('div',{class:'inbox-shortcuts'},
        arrival?shortcut('Late arrival','arrival',needPath(arrival)):null,
        access?shortcut('Step-free access','access',needPath(access)):null,
        shortcut('Breakfast','breakfast','/services/breakfast'))));
    return;
  }
  if(selected==='history'){list.dataset.layout='links';detail.replaceChildren(article('Updates to your stay','Activity',...timeline()));return;}
  const req=state.requests.find(r=>r.id===selected);
  if(!req){selected='arrangements';detail.replaceChildren(article('Confirmed by the hotel','Your arrangements',textBlock('Check the guest, dates and details for each service. A reply may confirm only part of your request.'),
    ...state.commitments.map(c=>el('section',{class:'query-result','data-commitment-id':c.id},el('h3',{},needTitle(state.needs.find(n=>n.id===c.need_id)||c)),el('div',{class:'tags'},tag(statusLabels[c.effective_status||c.status]||human(c.status))),facts(c.terms),metadata('Confirmed',displayTime(c.confirmed_at)),...(c.unavailability||[]).map(n=>textBlock((n.reason||'Service unavailable')+' · from '+displayTime(n.effective_at))),
      ['active','unavailable'].includes(c.effective_status||c.status)&&can('request.preview')?el('div',{class:'reader-footer actions'},button('Review cancellation',()=>previewRequest(state.needs.find(n=>n.id===c.need_id),'cancel',c))):null)),
    state.commitments.length?null:el('p',{class:'empty'},'The hotel has not confirmed any service arrangements yet.')));return;}
  detail.replaceChildren(requestThread(req));
}
function field(label, input, hint) { return el('label',{class:'field'},el('span',{},label),input,hint ? el('small',{},hint) : null); }
function select(options, current) { const input = el('select'); for (const [value,label] of options) input.append(el('option',{value,selected:value===current},label)); return input; }
function openForm(title, content, label, operation, values, after, formVersion=version) {
  const capturedVersion = structuredClone(formVersion); let pending = null;
  const reviewing=operation==='request.submit';
  const error = el('p',{class:'form-error',role:'alert'}), submit = el('button',{type:'submit',class:'primary'},label);
  const close = button('Close',()=>go(modalBase));
  const form = el('form',{'aria-labelledby':'operation-title'},el('h2',{id:'operation-title',tabindex:-1},title),el('div',{class:'fields'},content),error,el('div',{class:'form-actions'},close,submit));
  if(reviewing){
    // This review can contain two sets of terms and a disclosure. Keep all
    // three in the normal page flow alongside the real booking summary.
    dialog.replaceChildren();
    form.className='request-review';
    form.dataset.operation=operation;
    collection.hidden=true;
    renderBanner(true);
    document.body.dataset.page='review';
    document.title=title+' · StayReady';
    detail.replaceChildren(form);
    form.querySelector('h2').focus({preventScroll:true});
    scrollTo({top:0,left:0,behavior:'instant'});
  }else{
    dialog.dataset.operation = operation; dialog.replaceChildren(form); dialog.showModal();
  }
  form.addEventListener('submit', async event=>{
    event.preventDefault(); if(busy)return; busy=true; error.textContent='';
    let committed=false;
    const controls=[...form.querySelectorAll('input,select,textarea,button')].map(control=>({control,disabled:control.disabled}));
    if(reviewing)for(const control of [refreshButton,...nav.querySelectorAll('button')])controls.push({control,disabled:control.disabled});
    controls.forEach(({control})=>{control.disabled=true;});
    try {
      const args={...values(),expected_version:capturedVersion}; const signature=JSON.stringify(args);
      if(!pending || pending.signature !== signature) pending={signature,id:'stayready-web-'+crypto.randomUUID()};
      const result=await call(operation,{...args,request_id:pending.id});committed=true;
      if(reviewing)detail.replaceChildren(article(null,'Request sent',textBlock('Your request has been sent. The hotel will reply separately.')));
      else dialog.close();
      const destination=(after&&after(result))||modalBase;
      history.replaceState(null,'','#'+destination);await refresh('Saved. Your booking is up to date.');
      status.dataset.savedAt=destination;
      await applyRoute();
    } catch(e) { if(committed){showError(Object.assign(Error('Your change was saved, but the latest hotel record could not be loaded. Select Refresh to load it; do not send the change again.'),{code:'refresh_failed_after_commit'}));return;} error.textContent=e instanceof TypeError && !e.code ? 'The reply could not be received. Retry this unchanged form to check the same operation without sending it twice.' : e.message; error.dataset.code=e.code || 'request_failed'; }
    finally {busy=false;controls.forEach(({control,disabled})=>{control.disabled=disabled;});}
  });
}
function renderReplacePerson() {
  const old = state.stay.guest_person_ids.find(id=>id !== state.owner_person_id);
  const options = state.people.filter(p=>!state.stay.guest_person_ids.includes(p.id)).map(p=>[p.id,p.name]);
  const choice = select(options,options[0]?.[0]); choice.setAttribute('name','new_person_id');
  openForm('Change companion',[textBlock('Change the companion from '+personName(old)+' while keeping two guests in your room. Services confirmed for the previous guest remain booked until the hotel confirms a change or cancellation.'),field('New companion',choice)],'Change companion','people.replace',()=>({old_person_id:old,new_person_id:choice.value}),()=>'/stay');
}
function renderEditNeed(need) {
  const factKey={late_arrival:'arrival_at',step_free_access:'functional_need',breakfast:'meal_request'}[need.service];
  const sources=state.sources.filter(s=>s.readable!==false&&(s.person_id==null||need.person_ids.includes(s.person_id))&&s.fields?.[factKey]!==undefined);
  const initial=sources.find(s=>need.source_ids?.includes(s.id))?.id||sources[0]?.id;
  const choices=sources.map(source=>{
    const input=el('input',{name:'preference',type:sources.length===1?'checkbox':'radio',value:source.id,checked:source.id===initial});
    return {source,input,node:el('label',{class:'choice-card'},input,el('span',{},preferenceLabel(need.service,source.fields[factKey]),el('small',{},source.disclose_fields.includes(factKey)?'Available to include in your hotel request':'Permission is needed before sharing this preference.')))};
  });
  const selectedPreference=()=>{const choice=choices.find(c=>c.input.checked);if(!choice)throw Object.assign(Error('Choose a preference before saving.'),{code:'invalid_arguments'});return choice.source;};
  const inputs=[];
  if(need.service==='breakfast'){
    const guests=state.needs.filter(n=>n.service==='breakfast'&&n.is_current);
    inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},'Breakfast for'),el('div',{class:'morning-choices'},guests.map(n=>{
      const input=el('input',{type:'radio',name:'breakfast_guest',value:n.person_ids[0],checked:n.id===need.id,onchange:()=>{if(!busy&&input.checked&&n.id!==need.id)editNeed(n);}});
      return el('label',{class:'choice-card'},input,el('span',{},peopleNames(n.person_ids)));
    }))));
  }else inputs.push(el('p',{class:'preference-notice'},peopleNames(need.person_ids)));
  inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},need.service==='late_arrival'?'Your expected arrival':need.service==='step_free_access'?'Access to your room':'Breakfast preference'),el('div',{class:'choice-list'},choices.length?choices.map(c=>c.node):el('p',{},'No saved preference is available to share.'))));
  inputs.push(el('small',{},'These are the preferences saved for this guest. To request something different, contact the hotel directly.'));
  let readConditions;
  const base={stay_id:state.stay.id,service:need.service,person_ids:need.person_ids};
  if(need.service==='late_arrival')readConditions=()=>({...base,arrival_at:selectedPreference().fields.arrival_at});
  else if(need.service==='step_free_access'){
    const originalStart=need.conditions?.window.start||state.stay.check_in,originalEnd=need.conditions?.window.end||state.stay.check_out;
    const start=el('input',{name:'window_start',type:'datetime-local',required:true,value:localInput(originalStart)}),end=el('input',{name:'window_end',type:'datetime-local',required:true,value:localInput(originalEnd)});
    inputs.push(field('Access needed from (London time)',start),field('Until (London time)',end,'Hotel local time; daylight-saving offsets are applied automatically.'));
    readConditions=()=>({...base,functional_need:selectedPreference().fields.functional_need,window:{start:localToInstant(start.value,originalStart),end:localToInstant(end.value,originalEnd)}});
  }else{
    const mornings=[];for(let at=Date.parse(hotelDate(state.stay.check_in)+'T12:00:00Z')+86400000;at<=Date.parse(hotelDate(state.stay.check_out)+'T12:00:00Z');at+=86400000)mornings.push(new Date(at).toISOString().slice(0,10));
    const dates=mornings.map(day=>el('input',{type:'checkbox',name:'morning_dates',value:day,checked:need.conditions?.morning_dates.includes(day)}));
    inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},'Which mornings?'),el('div',{class:'morning-choices'},dates.map((input,i)=>el('label',{class:'choice-card'},input,el('span',{},shortMorning(mornings[i]))))),el('small',{},'Choose one or both mornings of your stay.')));
    readConditions=()=>{const selectedDates=dates.filter(input=>input.checked).map(input=>input.value);if(!selectedDates.length)throw Object.assign(Error('Choose at least one breakfast morning.'),{code:'invalid_arguments'});return {...base,morning_dates:selectedDates,meal_request:selectedPreference().fields.meal_request};};
  }
  openForm('Choose '+needTitle(need).toLowerCase(),inputs,'Save preferences','need.save',()=>({need_id:need.id,conditions:readConditions(),source_ids:[selectedPreference().id]}));
}
async function renderPreview(need, action, predecessor, serial) {
  const args={need_id:need.id,action,...(predecessor ? {predecessor_id:predecessor.id} : {})};
  const result=await call('request.preview',args); if(serial!==routeSerial||location.hash.slice(1)!==routePath)return; const preview=result.preview;
  // Bind this form to the version returned with this precise preview.
  const descriptions={
    arrange:'Check your details before you send. The hotel will let you know whether it can provide this service.',
    change:'Compare your new request with the earlier arrangement. The change takes effect when the hotel confirms it.',
    cancel:'You’re asking the hotel to cancel this service only. Wait for a reply before assuming it is cancelled. Your room stays booked.'
  };
  const fields={arrival_at:'Arrival time',functional_need:'Access need',meal_request:'Breakfast request'};
  const shared=preview.disclosures.map(({field,value})=>metadata(fields[field],preferenceLabel(need.service,value)));
  openForm('Review '+(action === 'cancel' ? 'cancellation' : action === 'change' ? 'change request' : 'hotel request'),[
    textBlock(descriptions[action]),
    el('ol',{class:'review-steps','aria-label':'Request progress'},['Service','Details','Review'].map((label,index)=>
      el('li',{'aria-current':index===2?'step':null},el('small',{},'Step '+(index+1)),label))),
    el('section',{class:'request-summary'},
      el('h3',{},action==='cancel'?'Service requested for cancellation':action==='change'?'Requested changes':'Your request'),
      metadata('Hotel',state.property.name),metadata('Room',state.stay.room_type||'Reserved room'),
      metadata('Service',needTitle(need)),facts(preview.request_conditions)),
    predecessor?arrangementNote(predecessor,true):null,
    section('Details shared with the hotel',shared.length?shared:textBlock('Only the service details shown above.')),
    pendingRequest(need.id) ? textBlock('This will replace your pending request for this service. You can still see earlier requests and replies in Activity.') : null
  ],action === 'cancel' ? 'Send cancellation request' : 'Send to hotel','request.submit',()=>({...args,preview_token:preview.preview_token}),r=>'/requests/'+encodeURIComponent(r.hotel_request_id),result.version);
}
function renderWithdraw(req) {
  if(!pendingStatuses.has(req.status)){showError(Error('This request is no longer awaiting a hotel reply and cannot be withdrawn.'));return;}
  openForm('Withdraw request',[
    textBlock('This stops the hotel from processing your pending request. It does not cancel a service you have already booked.'),
    metadata('Request',needTitle(req.conditions)+(req.action==='change'?' change':req.action==='cancel'?' cancellation':'')),
    metadata('Sent',displayTime(req.submitted_at)),facts(req.conditions),arrangementNote(earlierTerms(req),true)
  ],'Withdraw request','request.withdraw',()=>({hotel_request_id:req.id}));
}
try {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if(token) {history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}
  else ({csrf}=await request('/session'));
  photoCredits=await request('/media/provenance.json');
  await refresh();await applyRoute();
} catch(error) {showError(error);workspace.setAttribute('aria-busy','false');}

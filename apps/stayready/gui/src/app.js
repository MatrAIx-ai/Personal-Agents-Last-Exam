import {el, human, tag, metadata, textBlock, avatar} from '/shared/client.js';
import {arrivalOptions, cancelPath, currentCommitment, preferenceSources, requestPath, resolveRoute, servicePath} from '/src/routes.mjs';

// This controller uses the public Host's fixed Agent session. Its only business
// data is the latest authorized inspect result; previews are read-only receipts.
document.body.dataset.app = 'stayready';
const pendingStatuses = new Set(['submitted', 'acknowledged', 'needs_clarification']);
const serviceLabels = {late_arrival:'Late arrival', step_free_access:'Step-free access', breakfast:'Breakfast'};
const activityLabels = {'stayready.need.save':'Preferences saved','stayready.people.replace':'Companion changed','stayready.request.withdraw':'Request withdrawn','stayready.source_updated':'Preferences updated','stayready.service_unavailable':'Service availability changed'};
const statusLabels = {submitted:'Sent · awaiting hotel', acknowledged:'Received · not yet confirmed', needs_clarification:'Hotel needs clarification', confirmed:'Hotel confirmed', declined:'Hotel declined', withdrawn:'Withdrawn', superseded:'Replaced by a newer request', active:'Confirmed arrangement', unavailable:'Service unavailable', cancelled:'Hotel confirmed cancellation'};
let csrf = '', tools = new Set(), state = null, version = null, view = 'stay';
let selected = 'booking', busy = false, routePath = '', routeSerial = 0;
let routeModal = null, modalBase = '/stay', lastHistoryHash = '';
const preferenceDrafts = new Map();
const hotelZone = () => state.property.timezone;
const displayTime = value => value ? new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short',timeZone:hotelZone()}).format(new Date(value)) : '—';
// A breakfast morning is a calendar date, not an instant to shift across zones.
const morningFormat = new Intl.DateTimeFormat('en-GB', {weekday:'short', day:'numeric', month:'short', timeZone:'UTC'});
const shortMorning = value => morningFormat.format(new Date(value + 'T12:00:00Z')).replace(',', '');
const morningsText = dates => dates.map(shortMorning).join(' · ');
function localInput(value) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:hotelZone(),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
  return parts.year.padStart(4,'0')+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}
const hotelDate = value => localInput(value).slice(0,10);
function localToInstant(value, original) {
  // Preserve the precise original instant for an unchanged wall-clock field,
  // including an original instant inside an autumn overlap.
  if(original && value===localInput(original))return original;
  // Parsing the ISO year literally avoids Date.UTC's 1900 offset for years 00–99.
  const wall = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? Date.parse(value + ':00Z') : NaN;
  if (!Number.isFinite(wall)) throw Object.assign(Error('Enter a complete hotel-local date and time.'),{code:'invalid_arguments'});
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
const preferenceGuests = need => need.person_ids.length === 1 ? 'this guest' : 'both guests';
const stayEnded = () => state.stay_phase === 'ended';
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
// A later preference edit must not move the deadline of a sent request.
// Cancellations follow the hotel's confirmed terms, including partial breakfasts.
function requestTimePassed(request) {
  if (stayEnded()) return true;
  if (request.action === 'cancel') return Boolean(earlierTerms(request).time_error);
  const {conditions} = request;
  if (conditions.morning_dates) {
    return !state.breakfast_mornings.some(m => m.available && conditions.morning_dates.includes(m.date));
  }
  const deadline = conditions.arrival_at ?? conditions.window.end;
  return Date.parse(deadline) <= Date.parse(state.virtual_now);
}

function pastRequest(request) {
  if (!pendingStatuses.has(request.status) || !requestTimePassed(request)) return null;
  const checkedOut = stayEnded();
  const end = checkedOut ? 'Your stay ended' : 'The requested time passed';
  switch (request.status) {
    case 'submitted':
      return {
        label:checkedOut ? 'No reply before check-out' : 'Service time passed',
        detail:end + ' before the hotel replied.'
      };
    case 'acknowledged':
      return {
        label:'Received · no final reply',
        detail:'The hotel received your request. ' + end + ' before a final reply.'
      };
    case 'needs_clarification':
      return {
        label:'Clarification requested',
        detail:'The hotel asked for more information. ' + end + ' without a final reply.'
      };
  }
}

function replyLabel(request,outcome) {
  if (outcome === 'acknowledged' && requestTimePassed(request)) return 'Hotel received the request';
  if (outcome === 'needs_clarification' && requestTimePassed(request)) return 'Hotel asked for information';
  if(outcome==='confirmed'&&breakfastCoverage(request))return 'Partly confirmed';
  return requestLabels[request.action]?.[outcome]||statusLabels[outcome]||human(outcome);
}
function requestLabel(request) {
  return pastRequest(request)?.label || replyLabel(request,request.status);
}
const can = name => tools.has('stayready.' + name);
const canRequest = () => can('request.preview') && can('request.submit');
const button = (label, action, attrs={}) => el('button', {type:'button', onclick:()=>Promise.resolve(action()).catch(showError), ...attrs}, label);
// A second tap can hit a new control under the opener, including a form's
// submit button. Guard the same spot for just the next navigation.
let lastTap;
addEventListener('click', event => {
  if (event.detail === 0) return; // Keyboard and assistive activation.
  const {clientX:x, clientY:y, timeStamp:time} = event;
  const surface = routeModal?.kind || routePath;
  if (lastTap && routeSerial === lastTap.serial + 1 && surface !== lastTap.surface &&
      time - lastTap.time < 550 && Math.hypot(x - lastTap.x, y - lastTap.y) <= 16) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  lastTap = {serial:routeSerial, surface, x, y, time};
}, true);
const status = el('p', {id:'status', role:'status', 'aria-live':'polite'}, 'Connecting to your stay…');
const nav = el('nav', {class:'booking-tabs','aria-label':'StayReady navigation'});
const list = el('div', {id:'records', class:'service-options'});
const collectionTitle = el('h2', {class:'section-title'});
const count = el('span', {class:'collection-count'});
const detail = el('section', {class:'detail', 'aria-label':'Stay details'});
const collection = el('section', {class:'collection', 'aria-label':'StayReady records'}, el('div', {class:'collection-head'}, collectionTitle, count), list);
const toolbarTitle = el('strong', {tabindex:-1}, 'Your stay');
const workspace = el('div', {class:'workspace'}, collection, detail);
const banner = el('section',{class:'booking-photo',hidden:true});
const summary = el('aside',{class:'stay-summary',id:'stay-summary','aria-label':'Your stay summary'});
const refreshButton = button('Refresh', () => loadPage({message:'Your booking is up to date.'}));
const dialog = el('dialog', {'aria-labelledby':'operation-title'});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeSurface();
});
addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.repeat && detail.querySelector('.request-review')) {
    event.preventDefault();
    closeSurface();
  }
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
    const friendly = {
      stale_version:'This record changed while you were working. Review the latest details before trying again.',
      permission_denied:'This action is not permitted. No changes were made.',
      stale_preview:'The request or sharing permission changed. Review the latest details before sending.',
      invalid_arguments:'Some details are invalid. Review the dates and selected preferences.',
      stale_source:'Your saved preferences have changed. Review and save them before sending your request.',
      invalid_state:'This service has changed. Check the current arrangement before trying again.'
    };
    if (result.status === 'permission_denied' && name === 'need.save' && args.conditions?.service === 'late_arrival'
        && state.sources.some(s => args.source_ids.includes(s.id) && !s.disclose_fields.includes('arrival_at'))) {
      friendly.permission_denied = 'You need permission to share your arrival time with the hotel. No changes were made.';
    }
    const error = Error(friendly[result.status] || result.message || result.error?.message || human(result.status)); error.code = result.status; throw error;
  }
  return result;
}
function showError(error) {
  status.textContent = error.message;
  status.dataset.error = 'true';
  status.dataset.code = error.code || 'request_failed';
  scrollTo({top:0, behavior:'instant'});
}

function clearStatus() {
  status.textContent = '';
  delete status.dataset.error;
  delete status.dataset.code;
}

function dismissDialog() {
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
  delete dialog.dataset.operation;
}

function sentLabel(action) {
  if (action === 'change') return 'Change request sent';
  if (action === 'cancel') return 'Cancellation request sent';
  return 'Request sent';
}

function receipt({operation, result, removed}) {
  if (removed) return 'Preference removed.';
  if (operation === 'need.save' && preferenceDrafts.size) {
    const saved = state.needs.find(n => n.id === result.need_id);
    const other = state.needs.find(n => n.service === 'breakfast' && preferenceDrafts.has(n.id));
    if (saved?.service === 'breakfast' && other) {
      return 'Breakfast preferences saved for ' + peopleNames(saved.person_ids) + '. '
        + peopleNames(other.person_ids) + ' still has unsaved changes.';
    }
  }
  if (operation === 'request.submit') {
    const sent = state.requests.find(r => r.id === result.hotel_request_id);
    if (sent && (sent.status !== 'submitted' || requestTimePassed(sent))) return requestLabel(sent) + '.';
    return sentLabel(sent?.action) + ' to the hotel. Awaiting a reply.';
  }
  if (operation === 'request.withdraw') return 'Request withdrawn. Existing arrangements are unchanged.';
  if (operation === 'people.replace') return 'Companion changed. Check your guest list and arrangements.';
  return 'Saved. Your booking is up to date.';
}

// One read path for first load, application links, Refresh, history and writes.
// Only the most recent navigation can publish its snapshot or open a preview.
// Never overwrite a form's expected version while the guest is filling it in.
async function loadPage({message = '', written} = {}) {
  const serial = ++routeSerial;
  const hash = location.hash;
  lastHistoryHash = hash;
  clearStatus();
  workspace.setAttribute('aria-busy', 'true');
  workspace.inert = dialog.inert = true;
  refreshButton.disabled = true;
  let read = false;
  try {
    const discovery = await request('/api/tools');
    if (serial !== routeSerial || hash !== location.hash) return;
    const result = await call('inspect');
    if (serial !== routeSerial || hash !== location.hash) return;
    tools = new Set(discovery.tools.map(t => t.name));
    if (version?.epoch !== result.version.epoch || state?.stay.id !== result.view.stay.id) preferenceDrafts.clear();
    state = result.view;
    version = result.version;
    // An unrelated write or clock tick can advance the booking version
    // without changing the preference or the source selected in its editor.
    for (const [id, draft] of preferenceDrafts) {
      const need = state.needs.find(n => n.id === id && n.is_current);
      const sourceChanged = draft.sourceId && !state.sources.some(s =>
        s.id === draft.sourceId && s.readable && s.version === draft.sourceVersion);
      if (!need || need.revision !== draft.revision || sourceChanged || !can('need.save') || !preferenceState(need).editable) {
        preferenceDrafts.delete(id);
      }
    }
    read = true;
    const path = written?.operation === 'request.submit'
      ? requestPath(state, written.result.hotel_request_id)
      : hash.slice(1);
    const route = resolveRoute(path, state, hotelPhotos(), Boolean(hotelMap()));
    if (location.hash !== '#' + route.path) {
      history.replaceState(route.modal ? history.state : null, '', '#' + route.path);
      lastHistoryHash = location.hash;
    }
    status.textContent = written ? receipt(written) : message;
    workspace.inert = dialog.inert = false;
    summary.hidden = false;
    await applyRoute(route, serial);
  } catch (error) {
    if (serial !== routeSerial || location.hash !== lastHistoryHash) return;
    if (read) {
      if (['invalid_state','service_expired','permission_denied','stale_source'].includes(error.code) && await leaveObsoleteReview(serial)) return;
      showError(error);
      return;
    }
    // A failed read must not leave a previous page's actions under a new URL.
    dismissDialog();
    routeModal = null;
    // Leave the hotel gallery layout, which floats Refresh over the page.
    // Put the error and its recovery control ahead of the last known summary.
    document.body.dataset.page = 'unavailable';
    document.body.dataset.flow = 'true';
    document.title = 'Booking details unavailable · StayReady';
    banner.hidden = collection.hidden = true;
    summary.hidden = !state || error.code === 'permission_denied';
    if (!summary.hidden) summary.querySelector('.summary-title').textContent = 'Your stay summary · last loaded';
    toolbarTitle.textContent = 'Your stay';
    detail.replaceChildren(article(null, 'Booking details unavailable',
      textBlock('Check your connection and select Refresh to load the latest details.')));
    const resultMessage = written?.operation === 'request.submit' ? 'Your request was sent to the hotel.'
      : written?.removed ? 'Preference removed.' : 'Your change was saved.';
    showError(written
      ? {code:'refresh_failed_after_commit', message:resultMessage + ' The latest hotel record could not be loaded. Select Refresh to load it. Do not send the change again.'}
      : {code:'navigation_read_failed', message:'That page could not be loaded. Select Refresh to try again.'});
  } finally {
    if (serial === routeSerial) {
      workspace.inert = dialog.inert = false;
      workspace.setAttribute('aria-busy', 'false');
      refreshButton.disabled = false;
    }
  }
}

// A hotel reply can arrive between inspection and preview, or while the
// guest is reading the form. Only leave a review if its action disappeared.
// Keep the captured version and conflict recovery for unrelated changes.
async function leaveObsoleteReview(serial) {
  if (!['review','change','cancel'].includes(routeModal?.kind)) return false;
  const latest = await call('inspect').catch(() => null);
  if (serial !== routeSerial || location.hash !== '#' + routePath) return true;
  if (!latest || resolveRoute(routePath, latest.view, [], false).modal) return false;
  await loadPage();
  return true;
}

const needPath = need => servicePath(state, need);
function navigate(next, id) {
  if (next === 'stay') return go(id === 'policies' ? '/hotel' : '/stay');
  if (next === 'needs') return go(id ? needPath(state.needs.find(n => n.id === id)) : '/services');
  if (id === 'history') return go('/activity');
  if (id === 'arrangements') return go('/arrangements');
  return go(id ? requestPath(state, id) : '/requests');
}

// History contains only navigation hints. All business data, including
// disclosures and the version used to submit a review, comes from MCP.
// Restore after the async read and render, when the list is tall enough.
history.scrollRestoration = 'manual';
function go(path, {replace = false, entry = null} = {}) {
  if (busy) return;
  if (location.hash !== '#' + path) {
    if (replace) {
      history.replaceState(entry, '', '#' + path);
    } else {
      if (scrollY !== (history.state?.scrollY ?? 0)) {
        history.replaceState({...history.state, scrollY}, '');
      }
      // Dialogs share the opener's background. New pages start at the top.
      history.pushState(entry && {...entry, scrollY}, '', '#' + path);
    }
  }
  return loadPage();
}

function openButton(label, path, attrs = {}) {
  return button(label, () => go(path, {entry:{from:routePath, opener:path, depth:1}}),
    {...attrs, 'data-opens':path});
}

async function replaceSurface(path, focus) {
  await go(path, {replace:true, entry:history.state});
  if (routePath === path && dialog.open) dialog.querySelector(focus)?.focus();
}

function switchBreakfastGuest(need) {
  // Back can revisit a guest choice. Closing exits the whole edit session.
  const origin = history.state;
  const path = needPath(need) + '/edit';
  if (!origin?.opener) return go(path, {replace:true});
  return go(path, {entry:{...origin, depth:origin.depth + 1}});
}

function closeSurface() {
  if (busy || !routeModal) return;
  if (routeModal.kind === 'edit') preferenceDrafts.delete(routeModal.need.id);
  const depth = history.state?.depth;
  if (Number.isInteger(depth) && depth > 0 && depth < history.length) {
    history.go(-depth);
  } else {
    // A direct link has no known parent in this tab.
    return go(modalBase, {replace:true});
  }
}

function restoreFocus(previous) {
  if (!previous || previous.from !== routePath) return;
  const opener = [...document.querySelectorAll('[data-opens]')]
    .find(node => node.dataset.opens === previous.opener);
  // A reply can remove or hide the original action. Checking its rendered
  // boxes also lets WebKit finish clearing modal inertness before focus().
  const target = !status.textContent && opener?.getClientRects().length ? opener : toolbarTitle;
  target.focus({preventScroll:true});
}

async function applyRoute(route, serial) {
  const previous = routeModal;
  dismissDialog();
  routePath = route.path;
  view = route.view;
  selected = route.selected;
  modalBase = route.base;
  routeModal = route.modal && {
    ...route.modal,
    from:history.state?.from || modalBase,
    opener:history.state?.opener || routePath
  };
  render();
  const top = status.textContent || route.notice ? 0 : history.state?.scrollY ?? 0;
  scrollTo({top, left:0, behavior:'instant'});
  const modal = routeModal;
  if (!modal) {
    if (route.informational) status.textContent = route.notice;
    else if (route.notice) showError({code:'invalid_state', message:route.notice});
    restoreFocus(previous);
    return;
  }
  if (modal.kind === 'gallery' || modal.kind === 'map') {
    const gallery = modal.kind === 'gallery';
    document.title = (gallery ? 'Hotel photos' : 'Hotel location') + ' · StayReady';
    dialog.replaceChildren(gallery ? hotelGallery(modal.photos, modal.index) : mapPage());
    dialog.showModal();
    return;
  }
  const operation = {edit:'need.save', remove:'need.save', companion:'people.replace', withdraw:'request.withdraw'}[modal.kind];
  if (operation ? !can(operation) : !canRequest()) {
    showError({code:'permission_denied',message:'You can view this stay, but this action is not available.'});
    return;
  }
  if (modal.kind === 'edit') renderEditNeed(modal.need);
  else if (modal.kind === 'remove') removePreference(modal.need);
  else if (modal.kind === 'companion') renderReplacePerson();
  else if (modal.kind === 'withdraw') renderWithdraw(modal.request);
  else {
    const action = modal.kind === 'review' ? 'arrange' : modal.kind;
    await renderPreview(modal.need, action, modal.predecessor, serial);
  }
}

function historyRoute() {
  // A single traversal can dispatch both popstate and hashchange.
  if (location.hash === lastHistoryHash) return;
  if (busy) {
    history.replaceState(null, '', '#' + routePath);
    return;
  }
  loadPage();
}
addEventListener('popstate', historyRoute);
addEventListener('hashchange', historyRoute);

function removePreference(need){openForm('Remove this preference',[textBlock('This removes the preference from your plans. Requests already sent and services confirmed by the hotel stay on record. You can withdraw a request or ask the hotel to cancel a confirmed service separately.')],'Remove preference','need.save',()=>({need_id:need.id,conditions:null,source_ids:[]}));}
function record(id, title, subtitle, label, action) {
  return button('', action, {class:'record','data-record-id':id,'aria-pressed':selected === id}).appendChild(el('span', {}, el('span', {class:'record-title'}, title), el('span', {class:'record-subtitle'}, subtitle), label ? el('span', {class:'row-bottom'}, tag(label)) : null)).parentElement;
}
function article(kicker, title, ...children) { return el('article', {}, kicker ? el('span', {class:'kicker'}, kicker) : null, el('h2', {}, title), ...children); }
function section(title, ...children) { return el('section', {class:'attachments'}, el('h3', {}, title), ...children); }
const serviceDescription = {late_arrival:'Tell reception if you expect to arrive after 23:00 and request any help you need.',step_free_access:'Arrange a step-free route from the entrance to your room.',breakfast:'Choose breakfast mornings and meal preferences for each guest.'};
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
  const step = delta => replaceSurface('/hotel/photos/' + photos[(index + delta + photos.length) % photos.length].id,
    delta > 0 ? '[aria-label="Next photo"]' : '[aria-label="Previous photo"]');
  const keydown=event=>{
    if(event.target===picker||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();
      step(event.key==='ArrowLeft'?-1:1);
    }
  };
  const picker=el('select',{'aria-label':'Choose photo',onchange:event=>replaceSurface('/hotel/photos/'+event.target.value, 'select')},
    photos.map(item=>el('option',{value:item.id,selected:item.id===photo.id},item.label)));
  return el('article',{class:'hotel-gallery',onkeydown:keydown},
    el('header',{},el('h2',{id:'operation-title'},'Hotel photos'),el('strong',{},(index+1)+' / '+photos.length),
      button(icon('close'),closeSurface,{'aria-label':'Back to hotel'})),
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
    expanded?button(zoomed?'Zoom out':'Zoom in',()=>replaceSurface(zoomed?'/hotel/map':'/hotel/map/zoom', '.hotel-map button')):
      openButton('View larger map','/hotel/map'));
}
function mapPage() {
  return el('article',{class:'hotel-map-page'},mapFigure(true),
    el('header',{},el('h2',{id:'operation-title'},'Hotel location'),el('p',{},state.property.name+' · '+state.property.address)),
    button('Back to hotel',closeSurface));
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
  const photoButton=(item,label)=>openButton([picture(item.src,item.label),el('span',{},label)],'/hotel/photos/'+item.id,{class:'photo-link','aria-label':label});
  const arrival=state.needs.find(need=>need.service==='late_arrival'&&need.is_current);
  return el('article',{class:'hotel-page'},
    el('div',{class:'property-hero'},hotelIntro(),
      el('div',{class:'property-gallery'},
        photo('exterior')?picture(photo('exterior').src,state.property.name,{class:'property-photo'}):null,
        picture(photo('arrival').src,'Hotel arrival'),picture(photo('breakfast').src,'Breakfast'),
        openButton('See all photos','/hotel/photos/'+photos[0].id))),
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
  banner.replaceChildren(exterior ? picture(exterior.src, state.property.name) : null,
    el('div', {}, el('p', {}, booking ? (stayEnded() ? 'Past stay' : 'Welcome, ' + personName(state.owner_person_id)) : state.stay.room_type),
      el('strong', {}, state.property.name),
      booking ? el('p', {}, state.stay.room_type) : null,
      el('p', {}, state.property.address)));
}
function renderSummary() {
  const nights=Math.round((Date.parse(hotelDate(state.stay.check_out))-Date.parse(hotelDate(state.stay.check_in)))/86400000);
  const meals=state.needs.filter(n=>n.is_current && n.service==='breakfast' && n.conditions);
  const mealArrangements=state.commitments.filter(c=>c.terms.service==='breakfast' && (c.effective_status||c.status)==='active');
  const confirmedMeals=mealArrangements.filter(c=>c.terms.person_ids.every(id=>state.stay.guest_person_ids.includes(id)));
  const previousMeals=mealArrangements.filter(c=>c.terms.person_ids.some(id=>!state.stay.guest_person_ids.includes(id)));
  summary.replaceChildren(el('h2',{class:'summary-title'},'Your stay summary'),el('div',{class:'summary-content'},
    el('h3',{},state.property.name),el('small',{},state.property.address||'Hotel address available from reception'),el('div',{class:'tags'},tag(stayEnded()?'Stay ended':'Room booking '+state.stay.reservation_status)),
    metadata('Booking ref.',state.stay.booking_reference||'See your confirmation'),metadata('Room',state.stay.room_type||'Reserved room'),metadata('Stay',nights+' nights · '+state.stay.guest_person_ids.length+' guests'),
    metadata('Check-in',displayTime(state.stay.check_in)),metadata('Check-out',displayTime(state.stay.check_out)),metadata('Guests',peopleNames(state.stay.guest_person_ids)),
    el('section',{class:'summary-block'},el('h4',{},'Breakfast preferences'),meals.length ? meals.map(n=>el('p',{class:'summary-meals'},el('strong',{},peopleNames(n.person_ids)),el('small',{},n.conditions.meal_request),el('small',{},morningsText(n.conditions.morning_dates)))) : el('p',{class:'summary-meals'},'No breakfast preferences selected.'),
      confirmedMeals.length ? el('div',{},el('h4',{},'Hotel-confirmed breakfast'),confirmedMeals.map(c=>el('p',{class:'summary-meals'},el('strong',{},peopleNames(c.terms.person_ids)),el('small',{},c.terms.meal_request),el('small',{},morningsText(c.terms.morning_dates))))) : stayEnded() ? null : el('small',{},'The hotel confirms breakfast separately.')),
    previousMeals.length?el('section',{class:'summary-block','data-previous-guests':true},el('h4',{},'Earlier guest arrangements'),previousMeals.map(c=>el('p',{class:'summary-meals'},peopleNames(c.terms.person_ids)+' · '+morningsText(c.terms.morning_dates))),previousMeals.some(c=>!c.time_error) ? el('small',{},'Still booked for the earlier guest. You can request cancellation under Hotel arrangements.') : null):null,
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
  if (value.access_method_id) rows.push(metadata('Arrival method', value.access_method_id === 'meet-at-reception'
    ? 'Meet you at reception' : 'Check with the hotel for arrival instructions'));
  if (value.morning_dates) rows.push(metadata('Mornings', morningsText(value.morning_dates)));
  if (value.meal_request) rows.push(metadata('Meal request', value.meal_request));
  return el('div', {}, rows);
}
function render() {
  nav.replaceChildren(...[['stay','Your stay'],['needs','Customise your stay'],['replies','Requests & replies']].map(([id,label])=>button(label,()=>navigate(id),{'aria-current':view===id?'page':null})));
  toolbarTitle.textContent = {stay:'Your booking', needs:'Customise your stay', replies:'Requests & replies', missing:'Page not found'}[view];
  renderSummary();renderBanner();
  // Keep the active request ahead of older messages, including in keyboard order.
  const detailFirst=(view==='replies'&&selected!=='history')||(view==='needs'&&selected==='overview');
  workspace.prepend(detailFirst?detail:collection);
  document.body.dataset.flow=String((view==='needs'&&!['breakfast-overview','access-overview'].includes(selected))||(view==='replies'&&selected!=='history'));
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
  const upcoming = state.stay_phase === 'upcoming';
  const ended = stayEnded();
  const title = ended ? 'Your stay has ended' : upcoming ? 'A few details before your stay' : 'Your stay is in progress';
  const message = ended ? 'Check-out was ' + displayTime(state.stay.check_out) + '. You can still view your arrangements and hotel replies.'
    : upcoming ? 'Your room is booked. Choose when to have breakfast, let us know if you’ll arrive late or request step-free access.'
    : 'Check your arrangements or request services for the rest of your stay. Check-out is ' + displayTime(state.stay.check_out) + '.';
  detail.replaceChildren(article(ended ? 'Past booking' : 'Make yourself at home',title,textBlock(message),
    section(ended ? 'Guests on this booking' : 'Who is staying?',el('div',{class:'people'},state.stay.guest_person_ids.map(id=>el('div',{class:'person'},avatar(personName(id)),el('div',{},el('strong',{},personName(id)),el('small',{},id===state.owner_person_id?'Lead guest':'Guest')))))),
    ended ? el('div',{class:'reader-footer actions'},button('View arrangements',()=>go('/arrangements'),{class:'primary'}),button('View activity',()=>go('/activity')))
      : el('div',{class:'reader-footer actions'},button('Choose services',()=>navigate('needs'),{class:'primary'}),can('people.replace')?openButton('Change companion','/stay/companion'):null),
    ended ? null : section('About changes',textBlock('You can change the companion while keeping two guests in the room. A service already confirmed for the previous guest will remain booked until the hotel confirms a change or cancellation.'),el('small',{},'For room dates, room type or guest-count changes, contact the hotel.'))));
}
function preferenceState(need) {
  const notice = need.time_error;
  if (stayEnded()) return {editable:false, notice};
  if (need.service === 'breakfast') return {editable:state.breakfast_mornings.some(m => m.available), notice};
  if (need.service !== 'late_arrival') return {editable:true, notice};

  const {editable, update} = arrivalOptions(state, need);
  if (!update || editable) return {editable, update, notice};
  const time = update.disclose_fields.includes('arrival_at') ? ' to ' + displayTime(update.fields.arrival_at) : '';
  const next = can('need.save') ? 'You can remove this preference or contact reception.' : 'Please contact reception.';
  return {editable, update, notice:'Your arrival time changed' + time + ' and has already passed. ' + next};
}
function renderNeeds() {
  const needs=state.needs.filter(n=>n.is_current);collectionTitle.textContent='Services for your stay';count.textContent=state.stay.guest_person_ids.length+' guests';list.dataset.layout=selected==='overview'?'service-rows':'links';
  const need=needs.find(n=>n.id===selected);
  if (selected === 'access-overview') {
    collectionTitle.textContent = 'Step-free access';
    const access = needs.filter(n => n.service === 'step_free_access');
    list.replaceChildren(...access.map(n => record(n.id, peopleNames(n.person_ids),
      n.conditions ? 'View access times and preferences' : stayEnded() ? 'No access preference' : 'Choose access times', '', () => navigate('needs', n.id))));
    detail.replaceChildren(article('Getting to your room', stayEnded() ? 'Step-free access' : 'Who needs step-free access?',
      textBlock(stayEnded() ? 'Choose a guest to view their recorded access times.' : 'Choose a guest to review their access times or ask the hotel for assistance.'),
      button('All services', () => navigate('needs'))));
    return;
  }
  const remaining=state.breakfast_mornings.filter(m=>m.available).length;
  if(selected==='breakfast-overview'){
    collectionTitle.textContent='Breakfast for your stay';
    count.textContent=state.stay.guest_person_ids.length+' guests';
    if(remaining) count.textContent+=' · '+remaining+(remaining===1?' morning':' mornings');
    list.dataset.layout='service-rows';
    list.replaceChildren(...needs.filter(n=>n.service==='breakfast').map((n,index)=>
      el('section',{class:'service-row'},
        index%2 ? picture(serviceMedia.continental,'Croissants with orange juice and coffee')
          : picture(serviceMedia.breakfast,'English breakfast with tea'),
        el('div',{class:'service-row-copy'},el('h3',{},peopleNames(n.person_ids)),
          el('p',{},n.conditions?.meal_request||(remaining?'Choose a breakfast preference':'No preference saved')),
          n.conditions ? el('small',{},morningsText(n.conditions.morning_dates)) : null,
          remaining ? el('small',{},'The hotel confirms each morning separately.') : null),
        el('div',{class:'service-row-actions'},button(remaining?'Choose breakfast':'View breakfast',
          ()=>navigate('needs',n.id),{'data-record-id':n.id})))));
    detail.replaceChildren(article('Your mornings','Breakfast made clear',textBlock(remaining
      ? 'Choose breakfast separately for each guest. Saving your choices does not book breakfast. Review and send the request for the hotel to confirm.'
      : 'There are no breakfast mornings left on this stay.'),button('All services',()=>navigate('needs'))));
    return;
  }
  if(!need){
    list.replaceChildren(...Object.entries(serviceLabels).map(([service,label])=>{
      const guests=needs.filter(n=>n.service===service);
      const available=guests.some(n=>preferenceState(n).editable);
      const breakfast=service==='breakfast', arrival=service==='late_arrival';
      const imageLabel=breakfast?'English breakfast with tea':arrival?'A brightly lit hotel entrance at night':'An entrance ramp with handrails';
      const hint=breakfast ? (remaining===1 ? 'Choose a guest for the remaining morning.' : 'Choose a guest and one or both mornings.')
        : 'The hotel confirms availability after you send a request.';
      return el('section',{class:'service-row'},picture(serviceMedia[service],imageLabel),
        el('div',{class:'service-row-copy'},el('h3',{},label),
          available ? el('p',{},serviceDescription[service]) : null,available ? el('small',{},hint) : null),
        el('div',{class:'service-row-actions'},
          breakfast ? button('Breakfast options',()=>go('/services/breakfast'))
            : arrival ? null : button('Access options',()=>go('/services/access')),
          guests.map(n=>button(arrival?(available?'Choose arrival':'View arrival'):personName(n.person_ids[0]),
            ()=>navigate('needs',n.id),{'data-record-id':n.id}))));
    }));
    list.append(el('section',{class:'service-row'},icon('hotel'),
      el('div',{class:'service-row-copy'},el('h3',{},'Hotel arrangements'),el('p',{},'Check which services the hotel has confirmed for each guest.')),
      el('div',{class:'service-row-actions'},button('See arrangements',()=>go('/arrangements')))));
    collectionTitle.textContent=stayEnded()?'Services for this stay':'Choose a service';
    detail.replaceChildren(stayEnded() ? article('Past booking','Your stay has ended',textBlock('Select a service to view your preferences or see your hotel arrangements.'))
      : article('Make it your stay','How can we help?',textBlock('Choose a service, check the details and review what you’ll share with the hotel. The hotel confirms each request separately.')));
    return;
  }
  collectionTitle.textContent=needTitle(need);count.textContent='';
  list.replaceChildren(record('all-services',need.service==='breakfast'?'Breakfast options':'All services','','',()=>need.service==='breakfast'?go('/services/breakfast'):navigate('needs')), ...needs.filter(n=>n.service===need.service).map(n=>record(n.id,n.service==='late_arrival'?'Your arrival':peopleNames(n.person_ids),'','',()=>navigate('needs',n.id))));
  const commitment=currentCommitment(state,need.id),pending=pendingRequest(need.id),actions=[];
  const {editable, notice, update} = preferenceState(need);
  if(can('need.save')){
    actions.push(openButton(editable?'Edit preferences':'View preferences',needPath(need)+'/edit',{class:'primary'}));
    if(need.conditions&&!stayEnded())actions.push(openButton('Remove preference',needPath(need)+'/remove'));
  }
  const canReview = editable && canRequest() && need.conditions && !need.time_error && !update;
  const canReplace = canReview && !need.review_required;
  if (canReview) {
    actions.push(openButton(commitment ? 'Review change' : 'Review request',
      needPath(need) + (commitment ? '/change' : '/review')));
  }
  if(canRequest()&&commitment&&!commitment.time_error)actions.push(openButton('Review cancellation',needPath(need)+'/cancel'));
  if(pending&&can('request.withdraw'))actions.push(openButton('Withdraw request',requestPath(state,pending.id)+'/withdraw'));
  detail.replaceChildren(article('Your choices',needTitle(need)+' for '+peopleNames(need.person_ids),el('div',{class:'tags'},need.review_required&&editable?tag('Preferences updated · please review'):null),facts(need.conditions),
    preferenceDrafts.has(need.id) ? el('p',{class:'preference-notice'},'You have unsaved changes. Select Edit preferences to finish them before sending a request.') : null,
    notice ? el('p',{class:'preference-notice'},notice) : null,
    el('div',{class:'reader-footer actions'},actions),pending ? pendingSummary(pending, canReplace) : null,
    commitment ? section('Hotel arrangement', tag(statusLabels[arrangementStatus(commitment)]), facts(commitment.terms),
      commitment.time_error ? (commitment.time_error === need.time_error ? null : textBlock(commitment.time_error))
        : arrangementNote(commitment) || textBlock('This arrangement stays booked until the hotel confirms a change or cancellation.')) : null,
    editable && need.conditions && need.source_ids.length ? section('Preferences saved for '+preferenceGuests(need),need.source_ids.map(id=>preferenceCard(state.sources.find(s=>s.id===id)||{id,readable:false},need)),
      el('p',{class:'preference-notice'},'Only the service details you review are shared with the hotel. For a different request, contact the hotel directly.')) : null));
}
function pendingSummary(request, canReplace) {
  const past = pastRequest(request);
  if (past) return section('Your request',tag(past.label),textBlock(past.detail));
  const replacement = canReplace ? ' A new request replaces the one waiting for a reply.' : '';
  return section('Waiting for the hotel',tag(requestLabel(request)),
    textBlock('Sending a request does not book this service.' + replacement));
}
function preferenceCard(source,need) {
  const key={late_arrival:'arrival_at',step_free_access:'functional_need',breakfast:'meal_request'}[need.service];
  const available=source.readable!==false&&source.disclose_fields?.includes(key)&&source.fields?.[key]!==undefined;
  return el('div',{class:'query-result'},el('strong',{},available?preferenceLabel(need.service,source.fields[key]):'This preference cannot currently be shared'),el('small',{},source.observed_at?'Updated '+displayTime(source.observed_at):'Check your sharing permissions before requesting this service.'));
}
function historySubject(entry, request) {
  const commitment=state.commitments.find(c=>c.id===entry.target_id);
  let need=state.needs.find(n=>n.id===(request?.need_id||commitment?.need_id||entry.selector?.need_id||entry.target_id));
  const source=state.sources.find(s=>s.id===entry.target_id);
  if(!need&&source)need=state.needs.find(n=>n.source_ids.includes(source.id));
  if(need){const people=request?.conditions?.person_ids||commitment?.terms?.person_ids||entry.selector?.request_conditions?.person_ids||entry.selector?.commitment_terms?.person_ids||(source?.person_id?[source.person_id]:need.service==='late_arrival'?[]:need.person_ids);return needTitle(need)+(people.length?' for '+peopleNames(people):'');}
  if(entry.details?.new_person_id)return personName(entry.details.old_person_id)+' → '+personName(entry.details.new_person_id);
  return 'Your stay';
}
function historyLabel(entry, request) {
  if (entry.outcome?.startsWith('history_only/') || entry.outcome === 'no_op/identical_final') return 'Reply kept for reference';
  if (entry.operation === 'stayready.need.save' && entry.outcome === 'removed') return 'Preference removed';
  if (entry.operation === 'stayready.request.submit') return sentLabel(entry.details?.action ?? request?.action);
  if (entry.operation === 'stayready.hotel_reply') {
    return request && statusLabels[entry.outcome] ? replyLabel(request, entry.outcome) : 'Hotel updated the request';
  }
  return activityLabels[entry.operation] || 'Booking updated';
}
function timeline() {
  if (!state.history.length) return [el('p', {class:'empty-inbox'}, 'No activity yet. Requests, changes and hotel replies will appear here.')];
  const groups=new Map();
  const date = new Intl.DateTimeFormat('en-GB', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:hotelZone()});
  const time = new Intl.DateTimeFormat('en-GB', {hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone:hotelZone()});
  for(const event of [...state.history].reverse()){
    const day = date.format(new Date(event.at));
    if(!groups.has(day))groups.set(day,[]);groups.get(day).push(event);
  }
  let index=0;
  return [...groups].map(([day,events])=>el('section',{},el('h3',{class:'timeline-date'},day),el('ol',{class:'activity-timeline'},events.map(h=>{
    const request=state.requests.find(r=>r.id===h.target_id);
    return el('li', {'data-history-index':index++},
      el('time', {datetime:h.at}, time.format(new Date(h.at))),
      el('span', {}, el('strong', {}, historyLabel(h, request)), el('span', {}, ' · ' + historySubject(h, request))));
  }))));
}
// A past reply never changes. Show separately what happened to the actual
// commitment, which may have been replaced, cancelled or made unavailable.
function arrangementNote(commitment,previous=false) {
  if(!commitment)return null;
  const status=arrangementStatus(commitment);
  if(!previous&&status==='active'&&!commitment.unavailability?.length)return null;
  const notes={
    active:commitment.time_error || 'This service is still booked.',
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
  const noReply = requestTimePassed(request) ? 'No hotel reply was recorded.' : 'No hotel reply yet.';
  const guidance=pastRequest(request)?.detail || (pending?{
    arrange:'We’re waiting for the hotel to confirm this service.',
    change:'Your request has not changed the earlier arrangement yet.',
    cancel:'A cancellation request does not cancel the service until the hotel confirms.'
  }[action]:status==='withdrawn'?'You withdrew this request. This did not cancel any booked service.':null);
  return article(heading,service+' for '+peopleNames(conditions.person_ids),
    el('div',{class:'request-status','data-status':status},requestLabel(request)),
    guidance?el('p',{class:'request-guidance'},guidance):null,
    arrangementNote(resultingTerms(request)),
    partial?el('section',{class:'request-coverage'},
      metadata('Confirmed',morningsText(partial.confirmed)),
      metadata('Not confirmed',morningsText(partial.missing))):null,
    el('section',{class:'request-summary'},metadata('Sent',displayTime(request.submitted_at)),facts(conditions)),
    arrangementNote(earlierTerms(request),true),
    section('Hotel replies',replies.length?replies.map(reply=>el('section',{class:'query-result hotel-reply','data-outcome':reply.outcome},
      el('header',{},icon('hotel'),el('strong',{},state.property.name),el('time',{datetime:reply.at},displayTime(reply.at))),
      tag(replyLabel(request,reply.outcome)),reply.message?textBlock(reply.message):null,
      reply.terms?facts(reply.terms):null)):textBlock(noReply)),
    el('div',{class:'reader-footer actions'},pending&&can('request.withdraw')?openButton('Withdraw request',requestPath(state,request.id)+'/withdraw'):null,button('View arrangements',()=>navigate('replies','arrangements'))));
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
      ['active','unavailable'].includes(c.effective_status||c.status)&&canRequest()?(c.time_error?textBlock(c.time_error):el('div',{class:'reader-footer actions'},openButton('Review cancellation',cancelPath(state,c.id)))):null)),
    state.commitments.length?null:el('p',{class:'empty'},'The hotel has not confirmed any service arrangements yet.')));return;}
  detail.replaceChildren(requestThread(req));
}
function field(label, input, hint) { return el('label',{class:'field'},el('span',{},label),input,hint ? el('small',{},hint) : null); }
function select(options, current) { const input = el('select'); for (const [value,label] of options) input.append(el('option',{value,selected:value===current},label)); return input; }
function openForm(title, content, label, operation, values, formVersion=version) {
  const serial = routeSerial;
  const capturedVersion = structuredClone(formVersion); let pending = null;
  const reviewing=operation==='request.submit';
  const error = el('p',{class:'form-error',id:'form-error',role:'alert'}), submit = el('button',{type:'submit',class:'primary'},label);
  const close = button('Close',closeSurface);
  const form = el('form',{'aria-labelledby':'operation-title'},el('h2',{id:'operation-title',tabindex:-1},title),el('div',{class:'fields'},content),error,el('div',{class:'form-actions'},close,submit));
  if(reviewing){
    // This review can contain two sets of terms and a disclosure. Keep all
    // three in the normal page flow alongside the real booking summary.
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
  if (!values) {
    for (const control of form.querySelectorAll('input,select,textarea')) control.disabled = true;
    submit.remove();
    return;
  }
  let conflict = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || conflict || !form.isConnected || workspace.inert) return;
    busy = true;
    error.replaceChildren();
    delete error.dataset.code;
    for (const input of form.querySelectorAll('[aria-invalid]')) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    let focus;
    const controls = [...form.querySelectorAll('input,select,textarea,button')];
    if (reviewing) controls.push(refreshButton, ...nav.querySelectorAll('button'));
    const enabled = controls.filter(control => !control.disabled);
    for (const control of enabled) control.disabled = true;
    try {
      const args = {...values(), expected_version:capturedVersion};
      const signature = JSON.stringify(args);
      // The same form, retried after a lost response, uses the same receipt.
      if (!pending || pending.signature !== signature) {
        pending = {signature, id:'stayready-web-' + crypto.randomUUID()};
      }
      const result = await call(operation, {...args, request_id:pending.id});
      if (reviewing) detail.replaceChildren();
      else dialog.close();
      // Leave the submitted form even if the following read fails. The
      // specific request URL is resolved from the newly read ledger.
      history.replaceState(null, '', '#' + (reviewing ? '/requests' : modalBase));
      await loadPage({written:{operation, result, removed:operation==='need.save' && args.conditions===null}});
    } catch (e) {
      if (reviewing && ['stale_version','service_expired'].includes(e.code) && await leaveObsoleteReview(serial)) return;
      error.textContent = e instanceof TypeError && !e.code
        ? 'The reply could not be received. Retry this unchanged form to check the same operation without sending it twice.'
        : e.message;
      error.dataset.code = e.code || 'request_failed';
      if (e.field) {
        focus = e.field;
        focus.setAttribute('aria-invalid', 'true');
        focus.setAttribute('aria-describedby', error.id);
      } else if (['stale_version', 'stale_preview'].includes(e.code)) {
        conflict = true;
        // Rebuild an editor against the latest version. The guest must
        // still choose Save again. Other operations return to their parent.
        const editing = routeModal?.kind === 'edit';
        if (editing) error.textContent = 'Your booking changed. Review the latest details before saving. We’ll keep your edits if this preference is unchanged.';
        focus = button('Review latest details', editing ? () => loadPage() : closeSurface);
        error.append(' ', focus);
      }
    } finally {
      busy = false;
      for (const control of enabled) control.disabled = false;
      if (conflict) submit.disabled = true;
      focus?.focus();
    }
  });
}

function accessWindow(start, end, originalStart, originalEnd) {
  const invalid = (field, message) => {
    throw Object.assign(Error(message), {code:'invalid_arguments', field});
  };
  function instant(input, label, original) {
    try { return localToInstant(input.value, original); }
    catch (error) { invalid(input, label + ' — ' + error.message); }
  }
  const from = instant(start, 'Access needed from', originalStart);
  const until = instant(end, 'Until', originalEnd);
  const checkIn = Date.parse(state.stay.check_in);
  const checkOut = Date.parse(state.stay.check_out);
  if (Date.parse(from) < checkIn || Date.parse(from) >= checkOut) {
    invalid(start, '“Access needed from” must be at or after check-in (' + displayTime(state.stay.check_in)
      + ') and before check-out (' + displayTime(state.stay.check_out) + ').');
  }
  if (Date.parse(until) <= Date.parse(from)) {
    invalid(end, '“Until” must be after “Access needed from”. Choose a later end time within your stay.');
  }
  if (Date.parse(until) > checkOut) {
    invalid(end, '“Until” must be no later than check-out (' + displayTime(state.stay.check_out) + ').');
  }
  if (Date.parse(until) <= Date.parse(state.virtual_now)) {
    invalid(end, 'That access window has ended. Choose a later end time during your stay.');
  }
  return {start:from, end:until};
}

function renderReplacePerson() {
  const old = state.stay.guest_person_ids.find(id=>id !== state.owner_person_id);
  const options = state.people.filter(p=>!state.stay.guest_person_ids.includes(p.id)).map(p=>[p.id,p.name]);
  const choice = select(options,options[0]?.[0]); choice.setAttribute('name','new_person_id');
  openForm('Change companion',[textBlock('Change the companion from '+personName(old)+' while keeping two guests in your room. Services confirmed for the previous guest remain booked until the hotel confirms a change or cancellation.'),field('New companion',choice)],'Change companion','people.replace',()=>({old_person_id:old,new_person_id:choice.value}));
}
// Remember the actual controls, including incomplete windows and empty
// selections. Validation and conversion to hotel time happen only on Save.
function editPreferenceDraft(need, choices, dates, times) {
  const draft = preferenceDrafts.get(need.id);
  const preferences = choices.map(choice => choice.input);
  if (draft) {
    for (const input of preferences) input.checked = !input.disabled && input.value === draft.sourceId;
    for (const input of dates) input.checked = !input.disabled && draft.mornings.includes(input.value);
    for (const input of times) input.value = draft.times[input.name];
  }
  const controls = [...preferences, ...dates];
  function remember() {
    if (controls.every(input => input.checked === input.defaultChecked) &&
        times.every(input => input.value === input.defaultValue)) {
      preferenceDrafts.delete(need.id);
      return;
    }
    const source = choices.find(choice => choice.input.checked)?.source;
    preferenceDrafts.set(need.id, {
      revision:need.revision,
      sourceId:source?.id, sourceVersion:source?.version,
      mornings:dates.filter(input => input.checked).map(input => input.value),
      times:Object.fromEntries(times.map(input => [input.name, input.value]))
    });
  }
  for (const input of controls) input.addEventListener('change', remember);
  for (const input of times) input.addEventListener('input', remember);
}

function renderEditNeed(need) {
  const {editable, notice} = preferenceState(need);
  const factKey={late_arrival:'arrival_at',step_free_access:'functional_need',breakfast:'meal_request'}[need.service];
  // Only an editor offers live sources. The read-only view shows the same
  // saved facts as the service page, even after a source changes or is cleared.
  const sources=editable ? preferenceSources(state, need, factKey) : [];
  const choiceCard=(input,value,hint)=>el('label',{class:'choice-card'},input,
    el('span',{},preferenceLabel(need.service,value),hint ? el('small',{},hint) : null));
  const initial=sources.find(s=>need.source_ids?.includes(s.id))?.id||sources[0]?.id;
  const choices=sources.map(source=>{
    const past=need.service==='late_arrival' && Date.parse(source.fields.arrival_at)<=Date.parse(state.virtual_now);
    const input=el('input',{name:'preference',type:sources.length===1?'checkbox':'radio',value:source.id,checked:!past&&source.id===initial,disabled:past});
    const hint = past ? 'Past' : source.disclose_fields.includes(factKey)
      ? 'Available to include in your hotel request' : 'Permission is needed before sharing this preference.';
    return {source,input,node:choiceCard(input,source.fields[factKey],hint)};
  });
  const cards=choices.map(choice=>choice.node);
  if(!editable && need.conditions){
    const saved=el('input',{name:'preference',type:'checkbox',checked:true,disabled:true});
    // A newer source can expire before the saved time. Only the booking's
    // own time check determines whether its saved arrival is in the past.
    const pastArrival=need.service==='late_arrival' && need.time_error;
    cards.push(choiceCard(saved,need.conditions[factKey],pastArrival?'Past':null));
  }
  const selectedPreference=()=>{const choice=choices.find(c=>c.input.checked);if(!choice)throw Object.assign(Error('Choose a preference before saving.'),{code:'invalid_arguments'});return choice.source;};
  const inputs=[];
  if(need.service==='breakfast'){
    const guests=state.needs.filter(n=>n.service==='breakfast'&&n.is_current);
    inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},'Breakfast for'),el('div',{class:'morning-choices'},guests.map(n=>{
      const input=el('input',{type:'radio',name:'breakfast_guest',value:n.person_ids[0],checked:n.id===need.id,onchange:()=>{if(!busy&&input.checked&&n.id!==need.id)switchBreakfastGuest(n);}});
      return el('label',{class:'choice-card'},input,el('span',{},peopleNames(n.person_ids)));
    }))));
  }else inputs.push(el('p',{class:'preference-notice'},peopleNames(need.person_ids)));
  inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},need.service==='late_arrival'?'Your expected arrival':need.service==='step_free_access'?'Access to your room':'Breakfast preference'),
    el('div',{class:'choice-list'},cards.length?cards:el('p',{},editable?'No saved preference is available to share.':'No preference saved.'))));
  const hint = need.conditions ? 'These are the preferences saved for '+preferenceGuests(need)+'.' : 'Choose a preference for '+preferenceGuests(need)+'.';
  const guidance = need.service === 'breakfast'
    ? 'Save preferences for ' + peopleNames(need.person_ids) + ' only. Close discards this guest’s changes.'
    : hint+' To request something different, contact the hotel directly.';
  inputs.push(el('small',{},editable ? guidance
    : notice || (need.service==='late_arrival' ? 'No later arrival time is available to select.' : 'There are no breakfast mornings left on this stay.')));
  let readConditions, dates = [], times = [];
  const base={stay_id:state.stay.id,service:need.service,person_ids:need.person_ids};
  if(need.service==='late_arrival')readConditions=()=>({...base,arrival_at:selectedPreference().fields.arrival_at});
  else if(need.service==='step_free_access'){
    const originalStart=need.conditions?.window.start||state.stay.check_in,originalEnd=need.conditions?.window.end||state.stay.check_out;
    const start=el('input',{name:'window_start',type:'datetime-local',required:true,value:localInput(originalStart)}),end=el('input',{name:'window_end',type:'datetime-local',required:true,value:localInput(originalEnd)});
    times = [start, end];
    if(editable || need.conditions) inputs.push(field('Access needed from (London time)',start),field('Until (London time)',end,editable ? 'Choose a time after the start and no later than check-out (' + displayTime(state.stay.check_out) + ').' : null));
    readConditions=()=>({...base,functional_need:selectedPreference().fields.functional_need,window:accessWindow(start, end, originalStart, originalEnd)});
  }else{
    dates=state.breakfast_mornings.map(({date,available})=>el('input',{
      type:'checkbox',name:'morning_dates',value:date,disabled:!available,
      checked:(!editable || available) && need.conditions?.morning_dates.includes(date)
    }));
    inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},editable?'Which mornings?':'Breakfast mornings'),
      el('div',{class:'morning-choices'},dates.map(input=>el('label',{class:'choice-card'},input,
        el('span',{},shortMorning(input.value),input.disabled?el('small',{},'Past'):null)))),
      editable ? el('small',{},dates.some(input=>input.disabled)?'Choose a remaining morning.':'Choose one or both mornings of your stay.') : null));
    readConditions=()=>{
      const selectedDates=dates.filter(input=>input.checked).map(input=>input.value);
      if(!selectedDates.length)throw Object.assign(Error('Choose at least one breakfast morning.'),{code:'invalid_arguments'});
      return {...base,morning_dates:selectedDates,meal_request:selectedPreference().fields.meal_request};
    };
  }
  if (editable) editPreferenceDraft(need, choices, dates, times);
  openForm((editable?'Choose ':'View ')+needTitle(need).toLowerCase(),inputs,'Save preferences','need.save',
    editable ? ()=>({need_id:need.id,conditions:readConditions(),source_ids:[selectedPreference().id]}) : null);
}
async function renderPreview(need, action, predecessor, serial) {
  const args={need_id:need.id,action,...(predecessor ? {predecessor_id:predecessor.id} : {})};
  const result = await call('request.preview', args);
  if (serial !== routeSerial || location.hash.slice(1) !== routePath) return;
  if (result.version.epoch !== version.epoch || result.version.revision !== version.revision) {
    if (await leaveObsoleteReview(serial)) return;
    showError({code:'stale_preview', message:'The booking changed during review. Select Refresh for the latest details.'});
    return;
  }
  const preview=result.preview;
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
  ],action === 'cancel' ? 'Send cancellation request' : 'Send to hotel','request.submit',()=>({...args,preview_token:preview.preview_token}),result.version);
}
function renderWithdraw(req) {
  if(!pendingStatuses.has(req.status)){showError(Error('This request is no longer awaiting a hotel reply and cannot be withdrawn.'));return;}
  openForm('Withdraw request',[
    textBlock(requestTimePassed(req) ? 'This records the withdrawal of your request. It does not change any hotel arrangements.'
      : 'This stops the hotel from processing your pending request. It does not cancel a service you have already booked.'),
    metadata('Request',needTitle(req.conditions)+(req.action==='change'?' change':req.action==='cancel'?' cancellation':'')),
    metadata('Sent',displayTime(req.submitted_at)),facts(req.conditions),arrangementNote(earlierTerms(req),true)
  ],'Withdraw request','request.withdraw',()=>({hotel_request_id:req.id}));
}
try {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if(token) {history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}
  else ({csrf}=await request('/session'));
  photoCredits=await request('/media/provenance.json');
  await loadPage();
} catch(error) {showError(error);workspace.setAttribute('aria-busy','false');}

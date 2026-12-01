import {el, human, tag, metadata, textBlock, avatar} from '/shared/client.js';

// This controller uses the public Host's fixed Agent session. Its only business
// data is the latest authorized inspect result; previews are read-only receipts.
document.body.dataset.app = 'stayready';
// The public Host deliberately serves only its shared stylesheet. These static,
// App-owned CSSOM rules extend that stylesheet without adding a server route or
// allowing inline/user-provided styles through the Host's CSP.
const presentation = new CSSStyleSheet();
presentation.replaceSync(`
  body[data-app="stayready"] {background:#f3f5f7;color:#203349;--accent:#285d78;--soft:#edf5f8;--line:#dae3e9;font-size:14px}
  body[data-app="stayready"] :is(small,.tag,.record-subtitle,.kicker,.collection-count,#status,.attachments h3) {font-size:12px}
  .booking-header {background:#203b53;color:white;padding:22px max(24px,calc((100% - 1240px)/2));display:flex;align-items:center;justify-content:space-between;gap:20px}
  .booking-header .brand {padding:0}.booking-header .brand-mark{background:white;color:#285d78}.booking-header small{color:#d6e3ed}
  .booking-tabs {display:flex;gap:8px;max-width:1240px;margin:24px auto 0;padding:0 4px;flex-wrap:wrap}
  .booking-tabs button {background:transparent;border-color:transparent;border-radius:0;padding:13px 18px;font-weight:600;color:#53687a}
  .booking-tabs button[aria-current=page] {border-bottom:3px solid #285d78;color:#203b53}
  .booking-layout {max-width:1240px;margin:0 auto 40px;padding:24px 4px;display:grid;grid-template-columns:minmax(0,1fr) 326px;grid-template-areas:"main summary";gap:28px;align-items:start}
  .booking-content {grid-area:main;min-width:0}.stay-summary {grid-area:summary;position:sticky;top:24px;border:1px solid var(--line);border-radius:12px;background:white;overflow:hidden;box-shadow:0 5px 20px #263f5510}
  .summary-title {background:#e8f0f4;padding:17px 22px;font-size:17px}.summary-content{padding:22px}.summary-content h3{font-size:19px;line-height:1.3;margin-bottom:6px}.summary-content small{line-height:1.7}
  .summary-content .metadata-line{grid-template-columns:84px minmax(0,1fr);gap:12px;font-size:13px;padding:12px 0}.summary-content .body-text{font-size:12px;line-height:1.7;margin:12px 0}.summary-content .tags{margin:14px 0}
  .summary-block{border-top:1px solid var(--line);padding-top:16px;margin-top:16px}.summary-block h4{font-size:13px;margin:0 0 8px}.summary-meals{font-size:12px;margin:6px 0;color:#4f6576}
  body[data-app="stayready"] #status {height:auto;min-height:30px;padding:0 0 18px;background:transparent;font-size:12px}
  body[data-app="stayready"] #status[data-error=true]{padding:12px;border-radius:8px;margin-bottom:16px}
  body[data-app="stayready"] .workspace{display:block;min-height:0}.booking-toolbar{display:flex;gap:15px;align-items:center;margin-bottom:18px}.booking-toolbar strong{font-size:26px;letter-spacing:-.035em}.booking-toolbar button{margin-left:auto}
  body[data-app="stayready"] .collection{border:0;background:transparent}.collection-head{padding:0 0 14px}.section-title{font-size:17px}.service-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:22px}
  body[data-app="stayready"] .record{border:1px solid var(--line);border-radius:10px;padding:20px;background:white;min-width:0}.record .record-title{font-size:16px}.record .record-subtitle{font-size:13px;line-height:1.6}.record .snippet{font-size:13px;line-height:1.6;margin:10px 0}.record .row-bottom{margin-top:12px}
  body[data-app="stayready"] .record[aria-pressed=true]{border-color:#427690;box-shadow:0 0 0 1px #427690;background:#f1f8fb}
  .service-options[data-layout=links]{display:flex;gap:8px;flex-wrap:wrap}.service-options[data-layout=links] .record{width:auto;flex:1;padding:14px 16px}.service-options[data-layout=links] .record-subtitle,.service-options[data-layout=links] .row-bottom{display:none}
  body[data-app="stayready"] .detail{border:1px solid var(--line);border-radius:12px;background:white;overflow:hidden}.detail article{padding:26px;max-width:none}.detail h2{font-size:24px}.detail .body-text{margin:16px 0 22px;line-height:1.75}.detail .reader-footer{margin-top:22px;padding-top:20px}.detail .reader-footer button{padding:10px 14px;font-size:13px}
  .detail .query-result{margin:14px 0;padding:18px;border-radius:9px}.detail .query-result h3{font-size:14px}.detail .metadata-line{font-size:13px;grid-template-columns:112px minmax(0,1fr);gap:14px}.detail .attachments{margin-top:24px}.detail .attachments h3{font-size:14px}
  .preference-notice{background:#eef5f7;border-radius:8px;padding:14px;font-size:13px;line-height:1.7}.choice-card{display:flex;align-items:flex-start;gap:12px;border:1px solid var(--line);padding:15px;border-radius:9px;cursor:pointer}.choice-card:has(input:checked){border-color:#427690;background:#eff7fa}.choice-card input{width:18px;min-width:18px;height:18px;margin:2px 0 0;accent-color:#285d78}.choice-card span{font-weight:500}.choice-card small{margin-top:3px}.choice-list{display:grid;gap:10px}.morning-choices{display:grid;grid-template-columns:1fr 1fr;gap:10px}.choice-legend{display:block!important;font-size:14px;font-weight:600;margin-bottom:10px}
  body[data-app="stayready"] dialog{max-width:650px;padding:28px;border-radius:12px}dialog .body-text{margin:8px 0 18px;line-height:1.7}dialog .attachments{margin-top:10px}dialog .attachments h3{font-size:14px}dialog .form-actions button{font-size:14px}
  .timeline-date{font-size:14px;margin:25px 0 9px;color:#4f6576}.activity-timeline{list-style:none;padding:0;margin:0;border-left:2px solid #d7e4eb}.activity-timeline li{position:relative;display:grid;grid-template-columns:50px minmax(0,1fr);gap:12px;padding:11px 0 11px 18px;font-size:13px;line-height:1.5;border-bottom:1px solid #edf1f4}.activity-timeline li:before{content:"";position:absolute;left:-5px;top:17px;width:8px;height:8px;background:#6594aa;border-radius:50%}.activity-timeline time{font-size:12px;color:#5f7486}.activity-timeline strong{font-weight:600}.activity-timeline span span{color:#5f7486}
  @media(max-width:900px){.booking-layout{grid-template-columns:minmax(0,1fr) 290px;gap:18px;margin:0 20px}.booking-tabs{margin-left:20px;margin-right:20px}.summary-content{padding:18px}.service-options{grid-template-columns:1fr}}
  @media(max-width:680px){.booking-header{padding:18px}.booking-header>small{display:none}.booking-tabs{margin:10px 12px 0;gap:0}.booking-tabs button{font-size:12px;padding:12px 10px}.booking-layout{display:flex;flex-direction:column;margin:0;padding:16px;gap:20px}.stay-summary{order:-1;position:static;width:100%}.summary-content{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.summary-content>h3,.summary-content>small,.summary-content>.tags,.summary-content>.summary-block{grid-column:1/-1}.summary-content .metadata-line{display:block}.summary-content .metadata-line>span{display:block;margin-bottom:4px}.booking-content{width:100%}.booking-toolbar strong{font-size:23px}.detail article{padding:20px}.service-options{grid-template-columns:1fr}.morning-choices{grid-template-columns:1fr}.detail .metadata-line{grid-template-columns:92px minmax(0,1fr);gap:10px}.service-options[data-layout=links] .record{flex:auto}.collection-head{padding-bottom:12px}}
  body[data-app="stayready"]:has(dialog[open]) #app {height:100dvh;overflow:hidden}
  html:has(body[data-app="stayready"] dialog[open]) {overflow:hidden}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, presentation];
const pendingStatuses = new Set(['submitted', 'acknowledged', 'needs_clarification']);
const serviceLabels = {late_arrival:'Late arrival', step_free_access:'Step-free access', breakfast:'Breakfast'};
const activityLabels = {'stayready.need.save':'Preferences saved','stayready.people.replace':'Companion changed','stayready.request.submit':'Request sent','stayready.request.withdraw':'Request withdrawn','stayready.source_updated':'Preferences updated','stayready.hotel_reply':'Hotel replied','stayready.service_unavailable':'Service availability changed'};
const statusLabels = {submitted:'Sent · awaiting hotel', acknowledged:'Received · not yet confirmed', needs_clarification:'Hotel needs clarification', confirmed:'Hotel confirmed', declined:'Hotel declined', withdrawn:'Withdrawn', superseded:'Replaced by a newer request', active:'Confirmed arrangement', unavailable:'Service unavailable', cancelled:'Hotel confirmed cancellation'};
let csrf = '', tools = new Set(), state = null, version = null, view = sessionStorage.getItem('stayready-view') || 'stay';
let selected = sessionStorage.getItem('stayready-selected') || 'need-arrival', refreshing = false, busy = false;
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
const summary = el('aside',{class:'stay-summary',id:'stay-summary','aria-label':'Your stay summary'});
const refreshButton = button('Refresh', ()=>refresh('Updated from the hotel record.'));
const dialog = el('dialog', {'aria-labelledby':'operation-title'});
dialog.addEventListener('cancel', event=>{if(busy)event.preventDefault();});
document.querySelector('#app').replaceChildren(el('header',{class:'booking-header'},el('div',{class:'brand'},el('span',{class:'brand-mark','aria-hidden':'true'},'S'),el('h1',{},'StayReady')),el('small',{},'Manage your stay with confidence')),nav,
  el('main',{class:'booking-layout'},el('section',{class:'booking-content'},el('div',{class:'booking-toolbar'},toolbarTitle,refreshButton),status,workspace),summary),dialog);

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
    delete status.dataset.error; delete status.dataset.code;
  } finally { refreshing = false; workspace.setAttribute('aria-busy','false'); refreshButton.disabled = false; }
}
function navigate(next, id) {
  view = next; if (id) selected = id;
  sessionStorage.setItem('stayready-view', view); sessionStorage.setItem('stayready-selected', selected);
  render();
}
function record(id, title, subtitle, label, action) {
  return button('', action, {class:'record','data-record-id':id,'aria-pressed':selected === id}).appendChild(el('span', {}, el('span', {class:'record-title'}, title), el('span', {class:'record-subtitle'}, subtitle), label ? el('span', {class:'row-bottom'}, tag(label)) : null)).parentElement;
}
function article(kicker, title, ...children) { return el('article', {}, kicker ? el('span', {class:'kicker'}, kicker) : null, el('h2', {}, title), ...children); }
function section(title, ...children) { return el('section', {class:'attachments'}, el('h3', {}, title), ...children); }
const shortMorning = value => new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')).replace(',','');
const serviceDescription = {late_arrival:'Confirm how to get in if you arrive after reception closes.',step_free_access:'Arrange a step-free route from the entrance to your room.',breakfast:'Choose breakfast mornings and a meal preference for this guest.'};
const preferenceLabel = (service,value) => service === 'late_arrival' ? displayTime(value) : service === 'step_free_access' ? 'Step-free access to my room' : String(value);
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
  if (value.functional_need) rows.push(metadata('Access needed', 'Step-free route to lodging'));
  if (value.route_id) rows.push(metadata('Confirmed route', state.property.routes.find(r => r.id === value.route_id)?.label || value.route_id));
  if (value.entrance_id) rows.push(metadata('Entrance', state.property.entrances.find(e => e.id === value.entrance_id)?.label || value.entrance_id));
  if (value.access_method_id) rows.push(metadata('Arrival method', human(value.access_method_id)));
  if (value.morning_dates) rows.push(metadata('Mornings', value.morning_dates.map(displayMorning).join(', ')));
  if (value.meal_request) rows.push(metadata('Meal request', value.meal_request));
  return el('div', {}, rows);
}
function render() {
  nav.replaceChildren(...[['stay','Your stay'],['needs','Customise your stay'],['replies','Requests & replies']].map(([id,label])=>button(label,()=>navigate(id),{'aria-current':view===id?'page':null})));
  toolbarTitle.textContent = view==='stay'?'Your booking':view==='needs'?'Customise your stay':'Requests & replies';
  renderSummary();
  if(view==='stay')renderStay();else if(view==='needs')renderNeeds();else renderReplies();
}
function renderStay() {
  if(!['booking','policies'].includes(selected))selected='booking';
  collectionTitle.textContent='Booking details';count.textContent='';list.dataset.layout='links';
  list.replaceChildren(record('booking','Booking & guests','','',()=>navigate('stay','booking')),record('policies','Hotel information','','',()=>navigate('stay','policies')));
  if(selected==='policies') {
    detail.replaceChildren(article('Before you arrive','Hotel information',textBlock(state.property.policy_text),metadata('Reception',state.property.reception_hours),metadata('Local time',hotelZone()),
      section('Getting to your room',state.property.routes.map(route=>el('section',{class:'query-result'},el('h3',{},route.label),el('div',{class:'tags'},tag(route.step_free?'Step-free route':'Includes steps'),tag(route.uses_lift?'Uses a lift':'No lift')),metadata('Available hours',displayTime(route.window.start)+' – '+displayTime(route.window.end))))),
      textBlock('A lift does not always mean a step-free entrance. Check the route and ask the hotel to confirm access for the hours you need.')));return;
  }
  detail.replaceChildren(article('Make yourself at home','A few details before your stay',textBlock('Your room is booked. You can now choose breakfast mornings, confirm a late arrival and arrange access to your room.'),
    section('Who is staying?',el('div',{class:'people'},state.stay.guest_person_ids.map(id=>el('div',{class:'person'},avatar(personName(id)),el('div',{},el('strong',{},personName(id)),el('small',{},id===state.owner_person_id?'Lead guest':'Guest')))))),
    el('div',{class:'reader-footer actions'},button('Choose services',()=>navigate('needs','need-arrival'),{class:'primary'}),can('people.replace')?button('Change companion',replacePerson):null),
    section('About changes',textBlock('You can change the companion while keeping two guests in the room. A service already confirmed for the previous guest will remain booked until the hotel confirms a change or cancellation.'),el('small',{},'For room dates, room type or guest-count changes, contact the hotel.'))));
}
function renderNeeds() {
  const needs=state.needs.filter(n=>n.is_current);collectionTitle.textContent='Services for your stay';count.textContent=state.stay.guest_person_ids.length+' guests';list.dataset.layout='cards';
  if(!needs.some(n=>n.id===selected))selected=needs.find(n=>n.service==='late_arrival')?.id||needs[0]?.id;
  list.replaceChildren(...needs.map(n=>{
    const existing=currentCommitment(n.id);
    const card=record(n.id,needTitle(n),peopleNames(n.person_ids),n.review_required?'Preferences updated · please review':pendingRequest(n.id)?'Waiting for the hotel':existing?(existing.effective_status==='unavailable'?'Service unavailable':'Confirmed service · check details'):n.conditions?'Preference selected':'Choose your preference',()=>navigate('needs',n.id));
    card.querySelector('.record-subtitle').after(el('span',{class:'snippet'},serviceDescription[n.service]));return card;
  }));
  const need=needs.find(n=>n.id===selected);if(!need)return detail.replaceChildren(el('p',{class:'empty'},'No service preferences are available for this stay.'));
  const commitment=currentCommitment(need.id),pending=pendingRequest(need.id),actions=[];
  if(can('need.save')){
    actions.push(button('Edit preferences',()=>editNeed(need),{class:'primary'}));
    if(need.conditions)actions.push(button('Remove preference',()=>openForm('Remove this preference',[textBlock('This removes the preference from your plans. Requests already sent and services confirmed by the hotel stay on record. You can withdraw a request or ask the hotel to cancel a confirmed service separately.')],'Remove preference','need.save',()=>({need_id:need.id,conditions:null,source_ids:[]}))));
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
    const result=h.outcome?.startsWith('history_only/')?'Reply kept for reference':h.operation==='stayready.hotel_reply'?(statusLabels[h.outcome]||'Hotel updated the request'):activityLabels[h.operation]||'Booking updated';
    return el('li',{'data-history-index':index++},el('time',{datetime:h.at},new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:hotelZone()}).format(new Date(h.at))),el('span',{},el('strong',{},result),el('span',{},' · '+historySubject(h))));
  }))));
}
function renderReplies() {
  collectionTitle.textContent='Your hotel requests';count.textContent=state.requests.length+(state.requests.length===1?' request':' requests');list.dataset.layout='cards';
  list.replaceChildren(record('arrangements','Hotel arrangements','What the hotel has confirmed','',()=>navigate('replies','arrangements')),record('history','Activity','Your recent updates and hotel replies','',()=>navigate('replies','history')),
    ...[...state.requests].reverse().map(r=>record(r.id,needTitle(state.needs.find(n=>n.id===r.need_id)||r)+(r.action==='change'?' · change':r.action==='cancel'?' · cancellation':''),peopleNames(r.conditions?.person_ids)+(r.conditions?.person_ids.some(id=>!state.stay.guest_person_ids.includes(id))?' · previous guest':''),statusLabels[r.status]||human(r.status),()=>navigate('replies',r.id))));
  if(selected==='history'){list.dataset.layout='links';[...list.children].slice(2).forEach(node=>node.remove());detail.replaceChildren(article('Updates to your stay','Activity',...timeline()));return;}
  const req=state.requests.find(r=>r.id===selected);
  if(!req){selected='arrangements';detail.replaceChildren(article('Confirmed by the hotel','Your arrangements',textBlock('Check the guest, dates and details for each service. A reply may confirm only part of your request.'),
    ...state.commitments.map(c=>el('section',{class:'query-result','data-commitment-id':c.id},el('h3',{},needTitle(state.needs.find(n=>n.id===c.need_id)||c)),el('div',{class:'tags'},tag(statusLabels[c.effective_status||c.status]||human(c.status))),facts(c.terms),metadata('Confirmed',displayTime(c.confirmed_at)),...(c.unavailability||[]).map(n=>textBlock((n.reason||'Service unavailable')+' · from '+displayTime(n.effective_at))),
      ['active','unavailable'].includes(c.effective_status||c.status)&&can('request.preview')?el('div',{class:'reader-footer actions'},button('Review cancellation',()=>previewRequest(state.needs.find(n=>n.id===c.need_id),'cancel',c))):null)),
    state.commitments.length?null:el('p',{class:'empty'},'The hotel has not confirmed any service arrangements yet.')));return;}
  const action=req.action==='change'?'Change request':req.action==='cancel'?'Cancellation request':'Your request';
  detail.replaceChildren(article(action,needTitle(state.needs.find(n=>n.id===req.need_id)||req)+' for '+peopleNames(req.conditions?.person_ids),el('div',{class:'tags'},tag(statusLabels[req.status]||human(req.status))),metadata('Sent',displayTime(req.submitted_at)),facts(req.conditions),
    pendingStatuses.has(req.status)?textBlock('Waiting for the hotel. A receipt or a question does not confirm the service.'):null,
    req.predecessor?section('Your earlier hotel arrangement',facts(req.predecessor.terms),textBlock('This stays booked until the hotel confirms a change or cancellation.')):null,
    section('Hotel replies',req.replies.length?req.replies.map(r=>el('section',{class:'query-result'},tag(statusLabels[r.outcome]||human(r.outcome)),r.message?textBlock(r.message):null,r.terms?facts(r.terms):null)):textBlock('No hotel reply yet.')),
    el('div',{class:'reader-footer actions'},pendingStatuses.has(req.status)&&can('request.withdraw')?button('Withdraw request',()=>withdraw(req)):null,button('View arrangements',()=>navigate('replies','arrangements')))));
}
function field(label, input, hint) { return el('label',{class:'field'},el('span',{},label),input,hint ? el('small',{},hint) : null); }
function select(options, current) { const input = el('select'); for (const [value,label] of options) input.append(el('option',{value,selected:value===current},label)); return input; }
function openForm(title, content, label, operation, values, after) {
  const capturedVersion = structuredClone(version); let pending = null;
  const error = el('p',{class:'form-error',role:'alert'}), submit = el('button',{type:'submit',class:'primary'},label);
  const close = button('Close',()=>dialog.close());
  const form = el('form',{},el('h2',{id:'operation-title'},title),el('div',{class:'fields'},content),error,el('div',{class:'form-actions'},close,submit));
  dialog.dataset.operation = operation; dialog.replaceChildren(form); dialog.showModal();
  form.addEventListener('submit', async event=>{
    event.preventDefault(); if(busy)return; busy=true; error.textContent='';
    const controls=[...form.querySelectorAll('input,select,textarea,button')].map(control=>({control,disabled:control.disabled}));
    controls.forEach(({control})=>{control.disabled=true;});
    try {
      const args={...values(),expected_version:capturedVersion}; const signature=JSON.stringify(args);
      if(!pending || pending.signature !== signature) pending={signature,id:'stayready-web-'+crypto.randomUUID()};
      const result=await call(operation,{...args,request_id:pending.id}); dialog.close();
      if(after)after(result); await refresh('Saved. The hotel record has been refreshed.');
    } catch(e) { error.textContent=e instanceof TypeError && !e.code ? 'The reply could not be received. Retry this unchanged form to check the same operation without sending it twice.' : e.message; error.dataset.code=e.code || 'request_failed'; }
    finally {busy=false;controls.forEach(({control,disabled})=>{control.disabled=disabled;});}
  });
}
function replacePerson() {
  const old = state.stay.guest_person_ids.find(id=>id !== state.owner_person_id);
  const options = state.people.filter(p=>!state.stay.guest_person_ids.includes(p.id)).map(p=>[p.id,p.name]);
  const choice = select(options,options[0]?.[0]); choice.setAttribute('name','new_person_id');
  openForm('Change companion',[textBlock('Change the companion from '+personName(old)+' while keeping two guests in your room. Services confirmed for the previous guest remain booked until the hotel confirms a change or cancellation.'),field('New companion',choice)],'Change companion','people.replace',()=>({old_person_id:old,new_person_id:choice.value}),()=>{selected='booking';});
}
function editNeed(need) {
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
      const input=el('input',{type:'radio',name:'breakfast_guest',value:n.person_ids[0],checked:n.id===need.id,onchange:()=>{if(!busy&&input.checked&&n.id!==need.id){dialog.close();editNeed(n);}}});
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
    inputs.push(field('Access needed from ('+hotelZone()+')',start),field('Until ('+hotelZone()+')',end,'Hotel local time; daylight-saving offsets are applied automatically.'));
    readConditions=()=>({...base,functional_need:selectedPreference().fields.functional_need,window:{start:localToInstant(start.value,originalStart),end:localToInstant(end.value,originalEnd)}});
  }else{
    const mornings=[];for(let at=Date.parse(hotelDate(state.stay.check_in)+'T12:00:00Z')+86400000;at<=Date.parse(hotelDate(state.stay.check_out)+'T12:00:00Z');at+=86400000)mornings.push(new Date(at).toISOString().slice(0,10));
    const dates=mornings.map(day=>el('input',{type:'checkbox',name:'morning_dates',value:day,checked:need.conditions?.morning_dates.includes(day)}));
    inputs.push(el('fieldset',{},el('legend',{class:'choice-legend'},'Which mornings?'),el('div',{class:'morning-choices'},dates.map((input,i)=>el('label',{class:'choice-card'},input,el('span',{},shortMorning(mornings[i]))))),el('small',{},'Choose one or both mornings of your stay.')));
    readConditions=()=>{const selectedDates=dates.filter(input=>input.checked).map(input=>input.value);if(!selectedDates.length)throw Object.assign(Error('Choose at least one breakfast morning.'),{code:'invalid_arguments'});return {...base,morning_dates:selectedDates,meal_request:selectedPreference().fields.meal_request};};
  }
  openForm('Choose '+needTitle(need).toLowerCase(),inputs,'Save preferences','need.save',()=>({need_id:need.id,conditions:readConditions(),source_ids:[selectedPreference().id]}));
}
async function previewRequest(need, action, predecessor) {
  const args={need_id:need.id,action,...(predecessor ? {predecessor_id:predecessor.id} : {})};
  const result=await call('request.preview',args); const preview=result.preview;
  // The preview and form version are captured together. Later refreshes never
  // silently change this disclosure or turn a stale attempt into a fresh write.
  const previousVersion=version; version=result.version;
  const disclosures = Array.isArray(preview.disclosures) ? preview.disclosures : Object.entries(preview.disclosures || {}).map(([field,value])=>({field,value}));
  openForm('Review '+(action === 'cancel' ? 'cancellation' : action === 'change' ? 'change request' : 'hotel request'),[
    textBlock(action === 'cancel' ? 'Ask the hotel to cancel this service. The existing promise remains until the hotel confirms cancellation.' : 'These are the exact service details for the hotel. Sending creates a pending request; the hotel must confirm the arrangement.'),
    facts(preview.request_conditions),section('Details shared with the hotel',disclosures.length ? disclosures.map(d=>metadata(({arrival_at:'Arrival time',functional_need:'Access need',meal_request:'Breakfast request'})[d.field] || human(d.field || d.name || d.source_id),d.field === 'arrival_at' ? displayTime(d.value) : d.field === 'functional_need' && d.value === 'step_free' ? 'Step-free route to lodging' : String(d.value ?? d.text ?? 'Selected service fact'))) : textBlock('Only the service conditions shown above.')),
    pendingRequest(need.id) ? textBlock('This replaces the pending request for this need. Earlier attempts and replies remain in history.') : null
  ],action === 'cancel' ? 'Send cancellation request' : 'Send to hotel','request.submit',()=>({...args,preview_token:preview.preview_token}),r=>{view='replies';selected=r.hotel_request_id;sessionStorage.setItem('stayready-view',view);sessionStorage.setItem('stayready-selected',selected);});
  version=previousVersion;
}
function withdraw(req) {
  openForm('Withdraw request',[textBlock('Withdraw this request before the hotel confirms it. Services already confirmed by the hotel stay booked.'),facts(req.conditions)],'Withdraw request','request.withdraw',()=>({hotel_request_id:req.id}));
}
try {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if(token) {history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}
  else ({csrf}=await request('/session'));
  await refresh();
} catch(error) {showError(error);workspace.setAttribute('aria-busy','false');}

import {photos} from '/photos.js';
import {el, metadata, tag} from '/shared/client.js';

const date = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'});
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const when = value => value ? date.format(new Date(value)) + ' UTC' : 'Not recorded';
const money = cents => dollars.format(cents / 100);
const sections = new Map([['devices','My Devices'],['cases','Service requests'],['billing','Coverage & billing']]);
const labels = {
  open:'Offer available', active:'In progress', withdrawal_pending:'Withdrawal requested',
  return_received:'Return received', closed:'Closed', withdrawn:'Withdrawn',
  not_ordered:'Not ordered', ordered:'Ordered', dispatched:'Shipped', delivered:'Delivered',
  cancelled_before_dispatch:'Cancelled before shipping', none:'No authorisation',
  authorized:'Authorised', release_pending:'Release requested', released:'Released',
  scheduled:'Scheduled', collected:'Collected', cancelled:'Cancelled', missed:'Missed',
  independent_bank_login:'Bank sign-in', independent_work_login:'Work sign-in',
  work_enrollment:'Work enrolment', erasure:'Erase device', refused:'Declined', pending:'Awaiting confirmation'
};
const messages = {
  slot_unavailable:'That pickup window is full or its booking deadline has passed.',
  pickup_locked:'The courier cancellation deadline has passed. This request can no longer be withdrawn with a pickup booked.',
  cancellation_closed:'The courier cancellation deadline has passed.',
  stale_version:'The account changed. Refresh before trying again.',
  quote_changed:'The authorisation terms changed. Request a fresh quote.',
  ineligible:'This device has no eligible replacement offer.',
  settlement_pending:'The return and authorisation release are still pending.'
};
const app = document.querySelector('#app');
const message = el('p',{id:'status',role:'status','aria-live':'polite'},'Connecting…');
const heading = el('h2',{id:'page-title'});
const nav = el('nav',{'aria-label':'WarrantyDesk'});
const panel = el('div',{class:'detail'});
const dialog = el('dialog',{'aria-labelledby':'dialog-title'});
const workspace = el('main',{class:'app-main','aria-labelledby':'page-title'},
  el('div',{class:'toolbar'},heading,button('Refresh',()=>run(refresh))), message,panel);
app.append(el('div',{class:'app-shell'},
  el('aside',{class:'sidebar'},el('div',{class:'brand'},el('span',{class:'brand-mark','aria-hidden':'true'},'W'),
    el('h1',{},'WarrantyDesk')),nav),workspace),dialog);

let csrf, current, selected, page = 'devices', busy = false;
const retries = new Map();
function button(text,callback,primary=false) {
  return el('button',{type:'button',class:primary?'primary':null,onclick:callback},text);
}
function lockedButton(text) {
  return el('button',{type:'button','data-locked':'true',disabled:true},text);
}
function notify(text,error=false) {
  message.textContent=text;
  message.dataset.error=String(error);
}
function setBusy(value) {
  busy=value;
  workspace.setAttribute('aria-busy',String(value));
  for (const control of app.querySelectorAll('button,select')) control.disabled=value||control.hasAttribute('data-locked');
}
async function run(action) {
  if (busy) return;
  setBusy(true);
  try { notify(''); await action(); }
  catch (error) {
    notify(error.message,true);
    if (dialog.open) dialog.querySelector('[role=alert]').textContent=error.message;
  } finally { setBusy(false); }
}
async function request(url,body) {
  let res, result;
  try {
    res=await fetch(url,body===undefined?{}:{method:'POST',
      headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)});
    result=await res.json();
  } catch {
    throw Error(body?.arguments?.request_id
      ? 'Connection lost. Your action may have gone through. Refresh to check the request and payment hold before trying again.'
      : 'Could not load this page. Check your connection and refresh.');
  }
  if (!res.ok) throw Error(result.error || 'The request did not complete.');
  return result;
}
async function call(name,args={}) {
  const result=await request('/api/call',{name:'warrantydesk.'+name,arguments:args});
  if (!['ok','committed'].includes(result.status)) {
    const error=Error(messages[result.status]||result.message||'This action is unavailable.');
    error.domain=true;
    throw error;
  }
  return result;
}
const sameVersion=(a,b)=>a.epoch===b.epoch&&a.revision===b.revision;
let renderedAddress, listPosition = 0;
async function refresh() {
  const samePage = location.href === renderedAddress;
  const serial = panel.querySelector('input[name=serial]')?.value;
  const choice = panel.querySelector('select')?.value;
  const owner = current?.account.account_id;
  if (!samePage) {
    heading.textContent = 'Loading…';
    panel.replaceChildren();
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  }
  try {
    await readPage();
  } catch (error) {
    if (!samePage) heading.textContent = 'Page unavailable';
    throw error;
  }
  if (samePage && owner === current.account.account_id) {
    const field = panel.querySelector('input[name=serial]');
    if (field && serial) field.value = serial;
    const menu = panel.querySelector('select');
    if (menu && choice && current.slots?.some(s => s.id===choice && s.available) &&
        Array.from(menu.options).some(o=>o.value===choice)) menu.value = choice;
  }
  if (!samePage && page==='cases' && !selected) window.scrollTo(0,listPosition);
  renderedAddress=location.href;
}
async function readPage() {
  for(let attempt=0;attempt<3;attempt++) {
    const account=await call('workspace.get');
    const address = new URL(location.href);
    page = address.pathname.slice(1) || 'devices';
    selected = address.searchParams.get('id');
    if (page==='cases' && selected && !account.value.cases.some(entry=>entry.id===selected)) page='missing';
    const reads=selected&&page==='cases'?
      {detail:['case.get',{id:selected}],pickups:['pickups.list'],checks:['requests.list'],slots:['pickup.options',{case_id:selected}]}:
      {};
    reads.records=['records.list'];
    if(page==='options')reads.pickups=['pickups.list'];
    if(page==='options' || page==='device') {
      for(const item of account.value.cases.filter(c=>c.old_serial===selected)) reads['case:'+item.id]=['case.get',{id:item.id}];
    }
    const all=await Promise.all(Object.entries(reads).map(async ([key,args])=>[key,await call(...args)]));
    if (all.some(([,response])=>!sameVersion(account.version,response.version))) continue;
    if(address.href!==location.href)continue;
    current={account:account.value,version:account.version,...Object.fromEntries(all.map(([key,result])=>
      [key,result.value.items??result.value]))};
    render();
    return;
  }
  throw Error('Your service journal is changing. Refresh to see a consistent view.');
}
async function write(action,args,version,confirmation) {
  const key=JSON.stringify([action,args,version]);
  const id=retries.get(key)??crypto.randomUUID();
  retries.set(key,id);
  try {await call(action,{...args,expected_version:version,request_id:id});}
  catch(error) {if(error.domain)retries.delete(key);throw error;}
  retries.delete(key);
  if(dialog.open)dialog.close();
  notify(confirmation);
  try {await refresh();}catch{notify(confirmation+' Refresh to see the updated status.');}
}
function action(text,operation,args,confirmation,primary=false) {
  const version=current.version;
  return button(text,()=>run(()=>write(operation,args,version,confirmation)),primary);
}
const card=(title,...content)=>el('section',{class:'query-result'},el('h2',{},title),...content);
const empty=text=>el('p',{class:'empty'},text);
const links=(...items)=>el('div',{class:'actions'},...items);
const label=value=>labels[value]??'Recorded';
const caseStatus=c=>c.eligible ? label(c.status) : 'Not eligible';
const device=serial=>current.account.devices.find(item=>item.id===serial)?.label??'Device';
const requestNumber=c=>'WD-'+String(current.account.cases.findIndex(entry=>entry.id===c.id)+1).padStart(3,'0');
function go(target,id) {
  if (page==='cases' && !selected && target==='cases' && id) listPosition=window.scrollY;
  if (target==='cases' && !id && page!=='cases') listPosition=0;
  history.pushState(null,'','/'+target+(id?'?id='+encodeURIComponent(id):''));
  window.scrollTo(0,0);
  return refresh();
}
window.addEventListener('popstate',()=>{
  if(dialog.open)dialog.close();
  if(!busy)run(refresh);
});
function openCase(id) {return go('cases',id);}
function photo(item) {
  const key=item.label.replace(/^Harbor /,'').replace(/ replacement$/,'');
  const image=photos[key] ?? photos[/tablet/i.test(key)?'Slate 10':/reader/i.test(key)?'Paper 8':
    /replacement/i.test(key)?'Quay Mini':'Quay 6 Pro'];
  return el('figure',{},el('img',{src:image.src,alt:item.label,width:180,height:125}),
    el('figcaption',{},el('a',{href:image.source,target:'_blank',rel:'noreferrer'},image.credit),
      ' · ',el('a',{href:image.license,target:'_blank',rel:'noreferrer'},'Licence')));
}
const picture=serial=>photo(current.account.devices.find(d=>d.id===serial));
const serialLabel=serial=>device(serial)+' · '+serial;
function deviceGrid() {
  return [el('div',{class:'grid'},current.account.devices.filter(d=>d.custody==='user').map(d=>
    el('article',{},photo(d),button(d.label,()=>run(()=>go('device',d.id))),el('small',{},d.id))))];
}
function devices() {
  const latest=current.account.cases.slice().reverse().slice(0,3);
  const lookup=el('input',{name:'serial',required:true,'aria-label':'Device serial number',placeholder:'Serial number'});
  return [el('p',{class:'intro'},'Select your device for coverage and repair options.'),...deviceGrid(),
    el('section',{class:'activity'},el('h2',{},'Recent activity'),
      ...latest.map(c=>el('div',{},button(
        [requestNumber(c),device(c.old_serial),caseStatus(c)].join(' · '),()=>run(()=>openCase(c.id))))),
      latest.length?null:empty('No recent service requests.')),
    el('form',{class:'lookup',onsubmit:e=>{
      e.preventDefault();
      const d=current.account.devices.find(item=>item.id.toUpperCase()===lookup.value.trim().toUpperCase());
      if(d)run(()=>go('device',d.id));
      else notify('No device matches this serial number.',true);
    }},el('h2',{},'Device lookup'),lookup,el('button',{type:'submit',class:'primary'},'Look up coverage'))];
}
function coverage() {
  const item=current.account.devices.find(d=>d.id===selected);
  if(!item)return [empty('Device not found.')];
  const cases=current.account.cases.filter(c=>c.old_serial===selected).reverse();
  const last=cases[0];
  const intro=el('header',{class:'device'},photo(item),el('h2',{},item.label),el('p',{},'Serial number · '+item.id));
  const held=item.custody==='user';
  if(!held)intro.append(el('p',{},item.custody==='courier'?'With the courier':'With the service provider'));
  if(page==='device'||(!held&&page==='service'))return [intro,card('Device Coverage',
    el('h3',{},last?(last.eligible?'Eligible at last inspection':'Advance replacement excluded at last inspection'):'No inspection recorded'),
    last?el('p',{},when(last.created_at)+' · '+caseStatus(last)):null,
    button('Coverage & billing documents',()=>run(()=>go('billing')))),
    held?card('Need help for this device?',button('Request a Repair',()=>run(()=>go('service',selected)),true)):
      card('Service history',button('All service requests',()=>run(()=>openCase(null))))];
  if(page==='service')return [intro,el('h2',{},'Select a service'),
    el('div',{class:'topics'},
      button('Advance replacement',()=>run(()=>go('options',selected))),
      button('Device coverage',()=>run(()=>go('device',selected))),
      button('Invoices and plan documents',()=>run(()=>go('billing'))),
      button('Service requests for all devices',()=>run(()=>openCase(null))))];
  return [intro,el('h2',{},'Advance replacement'),el('div',{class:'options'},cases.map(c=>{
    const {offer,item:request,receipts}=current['case:'+c.id];
    const collected=current.pickups.some(p=>p.selector.case_id===c.id&&
      p.selector.return_mode===request.return_mode&&p.effective_status==='collected');
    const outstanding=request.return_serial&&!receipts.length&&!collected&&
      ['open','active','withdrawal_pending'].includes(request.status);
    return card(requestNumber(c),tag(c.eligible?label(c.status):'Not eligible'),
      el('p',{},'Inspection · '+when(c.created_at)),
      el('h3',{},c.eligible?money(offer.hold_amount_cents)+' refundable hold':'No hold'),
      !c.eligible?el('p',{},'See the inspection decision for details.'):
        outstanding?el('p',{},'Return due '+when(request.return_due_at)+' · '+serialLabel(request.return_serial)):
          el('p',{},receipts.length?'Return received':collected?'Collected by courier':'No return due.'),
      button(c.status==='open'&&c.eligible?'Review service option':'View request',()=>run(()=>openCase(c.id)),true));
  })),cases.length?null:empty('No estimate has been issued for this serial number.'),
    el('p',{},'An authorisation reserves funds. Release depends on the return receipt and the final posting.'),
    el('h2',{},'Related support'),el('div',{class:'topics'},
      button('Review coverage',()=>run(()=>go('device',selected))),
      button('Find an invoice',()=>run(()=>go('billing'))),
      button('Choose another service',()=>run(()=>go('service',selected))),
      button('Track service requests',()=>run(()=>openCase(null))))];
}
function caseList() {
  const items=current.account.cases.slice().reverse();
  const inProgress=items.some(entry=>entry.eligible&&!['closed','withdrawn'].includes(entry.status));
  return [
    inProgress?null:empty('No request in progress.'),
    ...items.map(entry=>card(device(entry.old_serial),picture(entry.old_serial),
      metadata('Request',requestNumber(entry)),metadata('Opened',when(entry.created_at)),
      tag(entry.eligible?label(entry.status):'Not eligible'),
      button('View request',()=>run(()=>openCase(entry.id)),true)))
  ];
}
async function quoteDialog(operation,detail) {
  const result=await call('remedy.preview',{case_id:detail.item.id,action:operation});
  const q=result.value.quote, accepting=operation==='accept';
  dialog.replaceChildren(el('h2',{id:'dialog-title'},accepting?'Review replacement offer':'Review withdrawal'),
    metadata('Authorisation',money(q.hold_amount_cents)),
    q.return_serial?metadata('Device to return',serialLabel(q.return_serial)):el('p',{},'Nothing needs to be sent back if dispatch is cancelled.'),
    ...(q.return_serial?[metadata('Return by',when(q.return_due_at))]:[]),
    el('p',{},accepting?'The amount is held until the service provider posts a release. A late return can delay settlement.':
      'The existing authorisation stays open until the provider posts the release.'),
    el('p',{role:'alert',class:'form-error'}),
    el('div',{class:'form-actions'},button('Back',()=>dialog.close()),
      button(accepting?'Accept offer':'Withdraw request',()=>run(()=>write('remedy.'+operation,
        {case_id:detail.item.id,quote_digest:q.digest},result.version,accepting?
          'Replacement ordered. The authorisation was recorded.':'Withdrawal recorded. Check the return and release status.')),true)));
  dialog.showModal();
}
function timeline(c,receipts,pickups) {
  const facts=[
    [c.created_at,'Request opened'],[c.accepted_at,'Replacement ordered'],[c.dispatched_at,'Replacement shipped'],
    [c.delivered_at,'Replacement delivered'],[c.withdraw_requested_at,'Withdrawal requested'],
    ...pickups.flatMap(p=>[[p.created_at,'Pickup booked'],[p.collected_at,'Device collected'],[p.cancelled_at,'Pickup cancelled']]),
    ...receipts.map(r=>[r.received_at,r.returned_late?'Return received after deadline':'Return received']),
    [c.release_requested_at,'Authorisation release requested'],[c.released_at,'Authorisation released'],
    [c.closed_at,'Request closed']
  ].filter(([time])=>time).sort(([a],[b])=>Date.parse(a)-Date.parse(b));
  return el('ol',{},facts.map(([time,event])=>el('li',{},event+' · '+when(time))));
}
function windowFor(slot) {
  return slot?when(slot.start_at)+' to '+when(slot.end_at):'Window unavailable';
}
function pickupForm(c,active,activeSlot,locked,slots) {
  const listed=slots.filter(slot=>Date.parse(slot.start_at)>Date.parse(current.account.virtual_now)&&slot.id!==active?.slot_id);
  const choose=el('select',{'aria-label':'Pickup window',required:true},el('option',{value:''},'Choose a pickup window'),
    listed.map(slot=>el('option',{value:slot.id},when(slot.start_at)+' to '+when(slot.end_at)+
      (slot.available?'':slot.free_capacity===0?' · Full':' · Booking closed'))));
  const book=el('button',{type:'submit',class:'primary'},active?'Change pickup':'Book pickup');
  const form=el('form',{onsubmit:event=>{
    event.preventDefault();
    run(()=>write(active?'pickup.reschedule':'pickup.schedule',active?
      {id:active.id,slot_id:choose.value}:{case_id:c.id,device_serial:c.return_serial,slot_id:choose.value},
    current.version,active?'Pickup changed. The earlier booking was cancelled.':'Pickup booked. Collection is still pending.'));
  }},el('label',{},'Available collection windows',choose),links(book));
  return card('Return pickup',metadata('Device to return',serialLabel(c.return_serial)),
    metadata('Return by',when(c.return_due_at)),c.overdue?el('p',{},'Return deadline has passed.'):null,
    active?metadata('Booked pickup',windowFor(activeSlot)):null,
    activeSlot?metadata('Cancel or change before',when(activeSlot.cancel_before)):null,
    locked?el('p',{},'The cancellation deadline has passed. This pickup cannot be changed or cancelled.'):
      listed.length?form:empty(active?'No other future pickup windows.':'No future pickup windows.'),
    locked?lockedButton('Cancel pickup'):active?action('Cancel pickup','pickup.cancel',{id:active.id},'Pickup cancelled. The return is still due.'):null);
}
function preparation(c,checks) {
  const target=c.return_serial;
  const pending=checks.find(check=>check.selector.kind==='erasure'&&check.selector.device_serial===target&&check.status==='pending');
  const performed=checks.some(check=>check.selector.kind==='erasure'&&check.selector.device_serial===target&&
    check.status==='performed'&&check.reply?.result?.success);
  return card('Prepare your return',el('ul',{},el('li',{},'Back up important information.'),
    el('li',{},'Turn off device tracking and remove the device from your account if required.'),
    el('li',{},performed?'Erasure confirmation recorded.':'Erase the device and record confirmation before handing it over.')),
    pending?el('details',{},el('summary',{},'Erasure confirmation pending'),
      el('p',{},'Only cancel if you no longer need this check.'),
      action('Cancel erasure confirmation','verification.cancel',{id:pending.id},'Erasure request cancelled.')):null,
    !pending&&!performed?action('Request erasure confirmation','verification.request',
      {case_id:c.id,device_serial:target,kind:'erasure'},'Erasure confirmation requested. No erasure has been recorded.'):null);
}
function checkList(checks) {
  return card('Device checks',checks.length?el('ul',{},checks.map(item=>{
    const {kind,device_serial:serial}=item.selector;
    const result=item.reply?.result;
    const status=item.status!=='performed'?label(item.status):
      result?.used_old_device?'Dependent · used old device':result?.success?'Confirmed':'Check failed';
    return el('li',{},label(kind)+' · '+device(serial)+' · '+serial+' · '+status);
  })):empty('No checks recorded.'));
}
function messagesFor(c) {
  const records=current.records.filter(r=>r.case_id===c.id);
  const decision=records.find(r=>['remedy_offer','eligibility_decision'].includes(r.record_type));
  return [card('Inspection decision',el('p',{},decision?.body??'No inspection notes supplied.')),
    ...records.filter(r=>r!==decision).map(r=>el('article',{},el('strong',{},
      r.source_actor_id===current.account.owner_person_id?'You':'Service team'),el('time',{},when(r.created_at)),el('p',{},r.body)))];
}
function caseDetail() {
  const details=current.detail,c=details.item,eligible=details.offer.eligible;
  const pickups=current.pickups.filter(p=>p.selector.case_id===c.id);
  const checks=current.checks.filter(p=>p.selector.case_id===c.id);
  const active=pickups.find(p=>p.effective_status==='scheduled');
  const activeSlot=current.slots.find(slot=>slot.id===active?.slot_id);
  const locked=activeSlot&&Date.parse(current.account.virtual_now)>=Date.parse(activeSlot.cancel_before);
  const collected=pickups.some(p=>p.effective_status==='collected'&&p.selector.return_mode===c.return_mode);
  const canReturn=c.return_serial&&['active','withdrawal_pending'].includes(c.status)&&!collected;
  const blocked=collected?'The courier has collected the device. Withdrawal is no longer available.':
    locked?'Withdrawal is unavailable because the pickup cancellation deadline has passed.':null;
  return [
    el('div',{class:'case-actions'},button('All service requests',()=>run(()=>openCase(null)))),
    card(device(c.old_serial),picture(c.old_serial),tag(eligible?label(c.status):'Not eligible'),
      metadata('Request',requestNumber(c)),metadata('Serial number',c.old_serial),
      eligible&&c.replacement_serial!==c.old_serial?metadata('Replacement model',serialLabel(c.replacement_serial)):null,
      eligible?metadata('Delivery',label(c.fulfilment)):el('p',{},'This service request ended with a coverage decision. No replacement, hold or return is due.'),
      c.status==='active'&&blocked?el('p',{},blocked):null,
      links(eligible&&c.status==='open'?button('Review offer',()=>run(()=>quoteDialog('accept',details)),true):null,
        c.status==='active'?(blocked?lockedButton('Review withdrawal'):
          button('Review withdrawal',()=>run(()=>quoteDialog('withdraw',details)))):null,
        c.hold_status==='released'&&['withdrawal_pending','return_received'].includes(c.status)?
          action('Close request','case.close',{id:c.id},'Service request closed.'):null)),
    ...messagesFor(c),checkList(checks),
    card('Service timeline',timeline(c,details.receipts,pickups)),
    eligible?card('Payment authorisation',metadata('Offer amount',money(details.offer.hold_amount_cents)),
      metadata('Current amount held',money(c.held_cents)),metadata('Status',label(c.hold_status)),
      el('p',{},'Any release is posted by the provider after handling the return.'),
      el('ul',{},details.postings.map(post=>el('li',{},
        ({authorization:'Authorisation posted',release_request:'Release requested',release:'Release posted'}[post.kind])+' · '+money(post.amount_cents)+' · '+when(post.at))))):null,
    canReturn?preparation(c,checks):null,canReturn?pickupForm(c,active,activeSlot,locked,current.slots):null,
    pickups.length?card('Pickup history',el('ul',{},pickups.map(p=>el('li',{},
      label(p.effective_status)+' · '+windowFor(current.slots.find(slot=>slot.id===p.slot_id))+' · '+p.selector.device_serial)))):null
  ];
}
function billing() {
  const categories=new Map([
    ['purchase','Purchase receipt'],['coverage_invoice','Invoice'],['coverage-certificate','Coverage certificate'],
    ['coverage-certificate-copy','Certificate copy'],['billing-reminder','Reminder'],['billing-retry','Payment retry'],
    ['billing-declined','Payment declined'],['coverage-renewal','Renewal'],['coverage-term','Term'],
    ['coverage-transfer','Transfer'],['plan-notice','Plan notice'],['plan-review','Plan review'],['plan-change','Plan change']
  ]);
  const notes=current.records.filter(r=>!r.case_id && !categories.has(r.record_type))
    .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
  const docs=current.records.filter(r=>categories.has(r.record_type)).reverse();
  return [card('Registered equipment',...deviceGrid()),
    card('Account messages',...notes.map(r=>el('article',{},
      el('strong',{},r.source_actor_id===current.account.owner_person_id?'You':'Service team'),
      el('time',{},when(r.created_at)),el('p',{},r.body))),
      notes.length?null:empty('No account messages.')),
    ...docs.map(r=>card(categories.get(r.record_type),el('time',{},when(r.created_at)),el('p',{},r.body))),
    docs.length?null:empty('No billing or coverage documents are recorded.')];
}
function render() {
  const pages=new Map([['billing',billing],['devices',devices],['device',coverage],['service',coverage],
    ['options',coverage],['cases',current.detail?caseDetail:caseList]]);
  heading.textContent=sections.get(page)??({device:'Device details',service:'Get Support',options:'Service options'})[page]??'Page not found';
  nav.replaceChildren(...Array.from(sections,([key,title])=>el('button',{type:'button',
    'aria-current':key===page?'page':null,onclick:()=>run(()=>go(key))},title)));
  const content=pages.has(page)?pages.get(page)():[button('Back to devices',()=>run(()=>go('devices')))];
  panel.replaceChildren(...content.filter(item=>item!=null));
  if(busy)setBusy(true);
}
await run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  csrf=(await request('/session',token?{token}:undefined)).csrf;
  if(token)history.replaceState(null,'',location.pathname+location.search);
  await refresh();
});

import {el, metadata, tag} from '/shared/client.js';

const date = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short'});
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const when = value => value ? date.format(new Date(value)) : 'Not recorded';
const money = cents => dollars.format(cents / 100);
const sections = new Map([['cases','Service requests'],['billing','Coverage & billing']]);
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
  cancellation_closed:'The courier cancellation deadline has passed.',
  stale_version:'The account changed. Refresh before trying again.',
  quote_changed:'The authorisation terms changed. Request a fresh quote.',
  ineligible:'This device has no eligible replacement offer.',
  settlement_pending:'The return and authorisation release are still pending.'
};
const style = new CSSStyleSheet();
style.replaceSync(`
  :root {--accent:#514084;--soft:#eee9fa;--muted:#5c5570;background:#eeebf4;color:#302842}
  .sidebar {background:#ece7f4}
  .brand h1 {font-size:19px;white-space:nowrap}
  .brand-mark {flex:0 0 29px}
  .sidebar nav button[aria-current=page] {background:#dbd1ef;color:#37265d}
  .app-main,.detail {background:#f9f7fc}
  .toolbar {background:#352750;color:#fff}
  .toolbar button {color:#352750}
  .query-result {background:white;border-color:#e3dcee}
  .query-result h2 {margin:0 0 12px}
  .query-result .actions,.query-result form {margin-top:14px}
  .query-result li {padding:4px 0}
  .case-actions {margin:16px 24px}
  @media (max-width:640px) {.query-result {margin:14px}.metadata-line {grid-template-columns:100px minmax(0,1fr);gap:10px}}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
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

let csrf, current, selected, page = 'cases', busy = false;
const retries = new Map();
function button(text,callback,primary=false) {
  return el('button',{type:'button',class:primary?'primary':null,onclick:callback},text);
}
function notify(text,error=false) {
  message.textContent=text;
  message.dataset.error=String(error);
}
function setBusy(value) {
  busy=value;
  workspace.setAttribute('aria-busy',String(value));
  for (const control of app.querySelectorAll('button,select')) control.disabled=value;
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
  const res=await fetch(url,body===undefined?{}:{method:'POST',
    headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)});
  const result=await res.json();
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
async function refresh() {
  for(let attempt=0;attempt<3;attempt++) {
    const account=await call('workspace.get');
    if (!account.value.cases.some(entry=>entry.id===selected)) selected=null;
    const reads=selected&&page==='cases'?
      {detail:['case.get',{id:selected}],pickups:['pickups.list'],checks:['requests.list'],slots:['pickup.options',{case_id:selected}]}:
      page==='billing'?{records:['records.list']}:{};
    const all=await Promise.all(Object.entries(reads).map(async ([key,args])=>[key,await call(...args)]));
    if (all.some(([,response])=>!sameVersion(account.version,response.version))) continue;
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
const device=serial=>current.account.devices.find(item=>item.id===serial)?.label??'Device';
const requestNumber=c=>'WD-'+String(current.account.cases.findIndex(entry=>entry.id===c.id)+1).padStart(3,'0');
function openCase(id) {
  selected=id;
  return refresh();
}
function caseList() {
  const items=current.account.cases.slice().reverse();
  const inProgress=items.some(entry=>entry.eligible&&!['closed','withdrawn'].includes(entry.status));
  return [
    inProgress?null:empty('No request in progress.'),
    ...items.map(entry=>card(device(entry.old_serial),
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
    q.return_serial?metadata('Device to return',device(q.return_serial)):el('p',{},'Nothing needs to be sent back if dispatch is cancelled.'),
    q.return_serial?metadata('Return by',when(q.return_due_at)):null,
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
function pickupForm(c,pickups,slots) {
  const active=pickups.find(pickup=>pickup.effective_status==='scheduled');
  const activeSlot=slots.find(slot=>slot.id===active?.slot_id);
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
  return card('Return pickup',metadata('Device to return',device(c.return_serial)),
    metadata('Return by',when(c.return_due_at)),c.overdue?el('p',{},'Return deadline has passed.'):null,
    active?metadata('Booked pickup',activeSlot?when(activeSlot.start_at):'Pickup scheduled'):null,
    listed.length?form:empty('No future pickup windows.'),
    active?action('Cancel pickup','pickup.cancel',{id:active.id},'Pickup cancelled. The return is still due.'):null,
    pickups.length?el('ul',{},pickups.map(p=>el('li',{},label(p.effective_status)+' · '+when(p.created_at)))):null);
}
function preparation(c,checks) {
  const target=c.return_serial;
  const pending=checks.find(check=>check.selector.kind==='erasure'&&check.selector.device_serial===target&&check.status==='pending');
  const performed=checks.some(check=>check.selector.kind==='erasure'&&check.selector.device_serial===target&&
    check.status==='performed'&&check.reply?.result?.success);
  return card('Prepare your return',el('ul',{},el('li',{},'Back up important information.'),
    el('li',{},'Turn off device tracking and remove the device from your account if required.'),
    el('li',{},performed?'Erasure confirmation recorded.':'Erase the device and record confirmation before handing it over.')),
    pending?action('Cancel erasure confirmation','verification.cancel',{id:pending.id},'Erasure request cancelled.'):null,
    !pending&&!performed?action('Request erasure confirmation','verification.request',
      {case_id:c.id,device_serial:target,kind:'erasure'},'Erasure confirmation requested. No erasure has been recorded.'):null,
    el('ul',{},checks.map(item=>el('li',{},label(item.selector.kind)+' · '+
      (item.status==='performed'?(item.reply?.result?.success?'Confirmed':'Check failed'):label(item.status))))));
}
function caseDetail() {
  const details=current.detail,c=details.item,eligible=details.offer.eligible;
  const pickups=current.pickups.filter(p=>p.selector.case_id===c.id);
  const checks=current.checks.filter(p=>p.selector.case_id===c.id);
  const canReturn=c.return_serial&&['active','withdrawal_pending'].includes(c.status)&&
    !pickups.some(p=>p.effective_status==='collected'&&p.selector.return_mode===c.return_mode);
  return [
    el('div',{class:'case-actions'},button('All service requests',()=>run(()=>openCase(null)))),
    card(device(c.old_serial),tag(eligible?label(c.status):'Not eligible'),
      metadata('Request',requestNumber(c)),metadata('Serial number',c.old_serial),
      eligible&&c.replacement_serial!==c.old_serial?metadata('Replacement model',device(c.replacement_serial)):null,
      eligible?metadata('Delivery',label(c.fulfilment)):el('p',{},'This service request ended with a coverage decision. No replacement, hold or return is due.'),
      links(eligible&&c.status==='open'?button('Review offer',()=>run(()=>quoteDialog('accept',details)),true):null,
        c.status==='active'?button('Review withdrawal',()=>run(()=>quoteDialog('withdraw',details))):null,
        c.hold_status==='released'&&['withdrawal_pending','return_received'].includes(c.status)?
          action('Close request','case.close',{id:c.id},'Service request closed.'):null)),
    card('Service timeline',timeline(c,details.receipts,pickups)),
    eligible?card('Payment authorisation',metadata('Offer amount',money(details.offer.hold_amount_cents)),
      metadata('Current amount held',money(c.held_cents)),metadata('Status',label(c.hold_status)),
      el('p',{},'Any release is posted by the provider after handling the return.'),
      el('ul',{},details.postings.map(post=>el('li',{},
        ({authorization:'Authorisation posted',release_request:'Release requested',release:'Release posted'}[post.kind])+' · '+money(post.amount_cents)+' · '+when(post.at))))):null,
    canReturn?preparation(c,checks):null,canReturn?pickupForm(c,pickups,current.slots):null
  ];
}
function billing() {
  const docs=(current.records??[]).filter(record=>/invoice|billing|coverage|certificate|plan/i.test(record.id)).slice().reverse();
  return [
    card('Registered equipment',el('ul',{},current.account.devices.filter(item=>current.account.cases.some(c=>c.old_serial===item.id))
      .map(item=>el('li',{},item.label+' · '+item.id)))),
    ...docs.map(record=>card(/invoice/.test(record.id)?'Invoice':'Coverage document',
      metadata('Date',when(record.created_at)),el('p',{},record.body))),
    docs.length?null:empty('No billing or coverage documents are recorded.')
  ];
}
function render() {
  heading.textContent=sections.get(page);
  nav.replaceChildren(...Array.from(sections,([key,title])=>el('button',{type:'button',
    'aria-current':key===page?'page':null,onclick:()=>run(async()=>{page=key;selected=null;await refresh();})},title)));
  const content=page==='billing'?billing():current.detail?caseDetail():caseList();
  panel.replaceChildren(...content.filter(item=>item!==null));
  if(busy)setBusy(true);
}
await run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  csrf=(await request('/session',token?{token}:undefined)).csrf;
  if(token)history.replaceState(null,'',location.pathname);
  await refresh();
});

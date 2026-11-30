import {mount,el,date,time,tag,textBlock,metadata} from '/shared/client.js';
// App-owned interaction catalog and presentation, using only what the public Web Host on main
// offers (sections, renderList, view, emptyView, ui.call and ui.perform). The Host only supplies an
// Agent connection, so slot changes by other applicants, consulate cancellations and the appointment
// check (Infra events) are shown but not triggered here. The visa file is registered through MCP
// (visaslot.file.submit): it records which App record each document came from, which a person
// typing into a form cannot supply; this page shows the file and what would be missing.
const statusLabel={booked:'Booked',cancelled:'Cancelled',held:'Held'};
const consulateName={'de-chicago':'German Consulate General Chicago','fr-chicago':'Consulate General of France in Chicago'};
const countryName={DE:'Germany',FR:'France'};
const appName={confdesk:'ConfDesk',passage:'Passage'};
const nameOf=id=>consulateName[id]||id;
// Times are shown as the consulate's wall clock, read from the timestamp's own offset.
const wall=(iso,{clock=true,weekday=true}={})=>{
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso||'');if(!m)return iso||'—';
 const o={timeZone:'UTC',month:'short',day:'numeric',year:'numeric',...(weekday?{weekday:'short'}:{}),...(clock&&m[4]?{hour:'numeric',minute:'2-digit'}:{})};
 return new Intl.DateTimeFormat('en-US',o).format(new Date(Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0))));
};
const day=iso=>wall(iso,{clock:false});
const clock=iso=>{const m=/T(\d{2}):(\d{2})/.exec(iso||'');if(!m)return '';const h=+m[1];return (h%12||12)+':'+m[2]+' '+(h<12?'AM':'PM');};
const ruleLabel={file_submitted:'Visa file registered',consulate_competent:'Competent consulate',name_matches_passport:'Name on the letter matches the passport',
 letter_issued_by_appointment:'Letter issued by the appointment',signature_valid_through_return:'Travel signature valid through the return',covers_every_night:'A stay for every night'};
const shown=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?day(v):countryName[v]||v;
const missingText=m=>(ruleLabel[m.rule]||m.rule)+': '+(m.nights?'no stay for '+m.nights.map(n=>day(n)).join(', '):'expected '+shown(m.expected)+', found '+(m.found==null?'nothing':shown(m.found)));
const resultLabel={complete:'Complete',refused:'Refused: documents missing',no_appointment:'No appointment'};

// The booking page keeps its own state between renders: the consulate, the open slots it found,
// the day and slot picked, and, when moving an appointment, which one. Nothing here is a business
// store; every booking is a call to the App and the page reads the result back.
const st={consulate:'de-chicago',slots:null,asOf:null,day:null,slot:null,message:null,moving:null};
const resetBooking=()=>Object.assign(st,{slots:null,asOf:null,day:null,slot:null,message:null,moving:null});
const rerender=ui=>ui.navigate(ui.section).catch(ui.error);

export const config={
 id:'visaslot',title:'VisaSlot',description:'Consulate appointments and the visa file for your Schengen trip.',
 list:'visaslot.appointments',collection:'items',listArgs:{},get:'visaslot.appointments',item:'item',
 heading:a=>nameOf(a.consulate_id),subtitle:a=>statusLabel[a.status]+' · '+wall(a.slot_at)+(a.file_version?' · visa file registered':' · no visa file yet'),
 labels:{id:'Appointment'},
 // Booking, moving and the visa file are drawn by this page (see below); cancelling uses the Host's
 // confirmation dialog with the appointment's version filled in and hidden.
 actions:[
  {label:'Cancel appointment',tool:'visaslot.cancel',selected:true,available:a=>a.status==='booked',prefill:a=>({id:a.id,appointment_version:a.version}),success:'Appointment cancelled.'}
 ]
};

async function search(ui){
 st.message=null;st.day=null;st.slot=null;
 try{
  // Slots are only ever in the future; a wide range lists every open one at this consulate.
  const r=await ui.call('visaslot.slots',{consulate_id:st.consulate,from:'2000-01-01',to:'2099-12-31'});
  st.slots=r.slots;st.asOf=r.as_of;
  if(!r.slots.length)st.message='There are no open appointments at this consulate right now. Cancellations release slots; check again later.';
 }catch(e){st.slots=null;st.message=e.message;}
 await rerender(ui);
}
async function book(ui){
 const s=st.slot,m=st.moving;if(!s)return;
 try{
  const send=()=>m?ui.perform('visaslot.reschedule',{id:m.id,appointment_version:m.version,slot_at:s.slot_at,slot_version:s.version})
   :ui.perform('visaslot.book',{consulate_id:s.consulate_id,slot_at:s.slot_at,slot_version:s.version});
  // A change elsewhere only makes the page's version stale: read again and send once more, so the
  // consulate itself answers (for example that the slot was taken). The page's choices are kept.
  let r;
  try{r=await send();}catch(e){if(e.code!=='stale_version')throw e;const keep={...st};await ui.refresh();Object.assign(st,keep);r=await send();}
  resetBooking();await ui.navigate('booked');await ui.select(r.appointment.id);
 }catch(e){
  // Someone else took the slot, or it changed: say so and show what is open now.
  const message=e.message;await search(ui);st.message=message;await rerender(ui);
 }
}
// A month grid for each month that has open slots; days with slots are buttons.
function calendar(ui){
 const byDay=new Map();for(const s of st.slots||[]){const d=s.slot_at.slice(0,10);if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(s);}
 const months=[...new Set([...byDay.keys()].map(d=>d.slice(0,7)))].sort();
 return el('div',{class:'months'},...months.map(ym=>{
  const [y,mo]=ym.split('-').map(Number),first=new Date(Date.UTC(y,mo-1,1)).getUTCDay(),days=new Date(Date.UTC(y,mo,0)).getUTCDate();
  const cells=[...Array(first)].map(()=>el('span',{class:'cal-pad'}));
  // As on the visa centers' booking calendars: open days, weekdays with nothing open, weekends.
  const today=(st.asOf||'').slice(0,10);
  for(let d=1;d<=days;d++){
   const key=ym+'-'+String(d).padStart(2,'0'),open=byDay.get(key),wd=new Date(key+'T00:00:00Z').getUTCDay();
   cells.push(open?el('button',{type:'button',class:'cal-day open','aria-pressed':String(st.day===key),'aria-label':day(key)+', '+open.length+' open',onclick:()=>{st.day=key;st.slot=null;rerender(ui);}},String(d))
    :el('span',{class:'cal-day '+(key<=today?'past':wd===0||wd===6?'off':'full'),title:key<=today?'':wd===0||wd===6?'Weekend':'No appointments'},String(d)));
  }
  return el('section',{class:'month'},el('h4',{},new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(Date.UTC(y,mo-1,1)))),
   el('div',{class:'cal-grid'},...['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w=>el('span',{class:'cal-head'},w)),...cells));
 }));
}
function bookingPanel(ui){
 const m=st.moving,consulates=[...new Set([...Object.keys(consulateName),...ui.records.map(a=>a.consulate_id)])];
 const select=el('select',{'aria-label':'Consulate',disabled:m?'disabled':false,onchange:e=>{st.consulate=e.target.value;st.slots=null;st.day=null;st.slot=null;st.message=null;rerender(ui);}},
  ...consulates.map(id=>el('option',{value:id},nameOf(id))));
 select.value=m?m.consulate_id:st.consulate;
 const times=st.day?(st.slots||[]).filter(s=>s.slot_at.startsWith(st.day)):[];
 return el('div',{class:'booking'},
  st.message?el('p',{class:'check bad',role:'alert'},st.message):null,
  m?el('p',{class:'moving'},'Choose a new time for your appointment on '+wall(m.slot_at)+'. Your current time is kept until the new one is booked. ',
   el('button',{type:'button',class:'link',onclick:()=>{resetBooking();ui.navigate('booked').catch(ui.error);}},'Keep current time')):null,
  el('ol',{class:'steps'},
   el('li',{class:'step'},el('h3',{},'1 · Consulate'),el('div',{class:'row'},select,
    el('button',{type:'button',class:'primary',onclick:()=>search(ui)},st.slots?'Refresh dates':'Show available dates')),
    el('small',{},'Apply at the consulate of the country where you spend the most nights.'),
    el('div',{class:'visa-type'},el('span',{},'Visa'),el('strong',{},'Schengen short stay (up to 90 days)'))),
   st.slots?el('li',{class:'step'},el('h3',{},'2 · Date'),st.slots.length?calendar(ui):null,
    st.slots.length?el('div',{class:'legend'},...[['open','Available'],['full','No appointments'],['sel','Selected'],['off','Weekend']].map(([k,t])=>el('span',{},el('i',{class:'key '+k}),t))):null,
    st.asOf?el('small',{},'Open appointments as of '+wall(st.asOf)+'. Times are the consulate’s local time.'):null):null,
   st.day?el('li',{class:'step'},el('h3',{},'3 · Time on '+day(st.day)),el('div',{class:'times'},...times.map(s=>
    el('button',{type:'button',class:'time','aria-pressed':String(st.slot===s),onclick:()=>{st.slot=s;rerender(ui);}},clock(s.slot_at))))):null));
}
function bookingSummary(ui){
 const s=st.slot,m=st.moving;
 if(!s)return el('div',{class:'empty next-step'},el('h3',{},m?'Pick a new time':'Book an appointment'),
  el('p',{},'Choose the consulate, then a highlighted date and a time. You confirm on this side before anything is booked.'));
 return el('article',{class:'summary'},el('span',{class:'kicker'},m?'Move appointment':'Your appointment'),el('h2',{},nameOf(s.consulate_id)),
  metadata('Date',day(s.slot_at)),metadata('Time',clock(s.slot_at)+' (consulate time)'),
  m?metadata('Replaces',wall(m.slot_at)):null,
  el('p',{class:'muted'},m?'Your current appointment is released when the new one is booked.':'Bring the documents on the checklist. You can move or cancel the appointment later.'),
  el('div',{class:'actions'},el('button',{type:'button',class:'primary',onclick:()=>book(ui)},m?'Move appointment here':'Book this appointment'),
   el('button',{type:'button',onclick:()=>{st.slot=null;rerender(ui);}},'Choose another time')));
}
function docCard(title,lines,source){
 return el('div',{class:'doc-card'},el('strong',{},title),...lines.filter(Boolean).map(l=>el('span',{},l)),
  source?el('small',{},'From '+(appName[source.app_id]||'your '+(source.object_type||'records').replace(/_/g,' '))):null);
}
function visaFile(r){
 const f=r.file;
 if(!f)return el('div',{},el('p',{class:'muted'},'No visa file registered yet.'),
  el('small',{},'Your assistant registers the invitation letter, travel signature and stays for this appointment; they appear here with what would be missing.'));
 const d=f.documents,missing=r.missing_if_held_now,t=d.travel||f.travel;
 return el('div',{class:'file-result'},
  el('p',{class:'result-lead'},'Registered '+wall(f.submitted_at)+(f.locked_at?' · locked at the appointment':'')),
  missing==null?(r.check?el('p',{class:'check '+(r.check.result==='complete'?'ok':'bad')},'Checked at the appointment: '+(resultLabel[r.check.result]||r.check.result)):null):
   missing.length?el('div',{class:'check bad'},el('strong',{},'Missing if the appointment were today'),...missing.map(m=>el('span',{},missingText(m)))):
   el('p',{class:'check ok'},'Nothing missing if the appointment were today.'),
  el('div',{class:'doc-grid'},
   docCard('Invitation letter',[d.invitation_letter.name_on_letter,'Issued '+day(d.invitation_letter.issued_on)],d.invitation_letter.source),
   docCard('Travel signature (I-20)',['Signed '+day(d.travel_signature.signed_on),'Valid until '+day(d.travel_signature.valid_until)],d.travel_signature.source),
   ...(d.accommodation||[]).map(s=>docCard('Stay in '+(countryName[s.country]||s.country),[day(s.check_in)+' to '+day(s.check_out)],s.source)),
   t?docCard('Travel',['Enter '+day(t.enter_on),'Leave '+day(t.leave_on)]):null),
  r.history?.length?el('small',{},'Replaces '+r.history.length+' earlier file'+(r.history.length===1?'':'s')+'.'):null);
}
function fileSection(a,ui){
 const box=el('section',{class:'visa-file'},el('h3',{},'Visa file'),el('p',{class:'muted'},'Loading…'));
 ui.call('visaslot.file.get',{id:a.id}).then(r=>{box.replaceChildren(el('h3',{},'Visa file'),visaFile(r));})
  .catch(e=>box.replaceChildren(el('h3',{},'Visa file'),el('p',{class:'muted'},e.message)));
 return box;
}
function checklistPanel(ui){
 const box=el('div',{class:'checklist-panel'},el('p',{class:'muted'},'Loading…'));
 ui.call('visaslot.checklist',{category:'business'}).then(r=>box.replaceChildren(el('h3',{},r.title),
  el('ol',{class:'checklist'},...r.items.map(i=>el('li',{},el('strong',{},i.label),el('span',{},i.description),
   el('small',{},i.checked_by.length?'Checked at the appointment: '+i.checked_by.map(x=>ruleLabel[x]||x).join('; '):'Bring it; it is not checked online.'))))))
  .catch(e=>box.replaceChildren(el('p',{class:'muted'},e.message)));
 return box;
}
Object.assign(config,{
 symbol:'🛂',searchLabel:'Search appointments',initialSection:'booked',
 load:async()=>{footer('Visa applicant','Consulate times are local');return {};},
 sections:()=>[
  {id:'find',label:'Book an appointment',symbol:'+',filter:()=>false,count:false},
  {id:'booked',label:'Booked',symbol:'◷',filter:a=>a.status==='booked'},
  {id:'held',label:'Held',symbol:'✓',filter:a=>a.status==='held'},
  {id:'cancelled',label:'Cancelled',symbol:'×',filter:a=>a.status==='cancelled'},
  {id:'documents',label:'Documents to bring',symbol:'☰',filter:()=>false,count:false}
 ],
 renderList:(items,ui)=>ui.section==='find'?bookingPanel(ui):ui.section==='documents'?checklistPanel(ui):items.length?el('div',{},...items.map(a=>ui.record(a,el('span',{class:'record-title'},config.heading(a)),el('span',{class:'record-subtitle'},config.subtitle(a))))):
  el('div',{class:'empty'},el('h3',{},{booked:'No booked appointments',held:'No held appointments',cancelled:'No cancelled appointments'}[ui.section]||'No appointments'),
   el('button',{type:'button',class:'primary',onclick:()=>ui.navigate('find').catch(ui.error)},'Book an appointment')),
 view:(a,ui)=>el('article',{},el('span',{class:'kicker'},statusLabel[a.status]),el('h2',{},nameOf(a.consulate_id)),
  el('div',{class:'tags'},tag(countryName[a.country]||a.country),tag(a.file_version?'Visa file registered':'No visa file yet')),
  metadata('Appointment',wall(a.slot_at)+' (consulate time)'),
  a.cancellation?metadata('Cancelled by',a.cancellation.by==='consulate'?'The consulate'+(a.cancellation.reason?': '+a.cancellation.reason:''):'You'):null,
  a.check?metadata('Check at the appointment',(resultLabel[a.check.result]||a.check.result)+', '+wall(a.check.held_at)):null,
  a.check&&a.check.missing.length?el('div',{class:'check bad'},el('strong',{},'Missing at the appointment'),...a.check.missing.map(m=>el('span',{},missingText(m)))):null,
  a.status==='booked'?el('div',{class:'actions inline'},el('button',{type:'button',onclick:()=>{resetBooking();st.moving=a;st.consulate=a.consulate_id;ui.navigate('find').then(()=>search(ui)).catch(ui.error);}},'Move to another time')):null,
  a.status!=='cancelled'?fileSection(a,ui):null,
  el('h3',{},'History'),el('ul',{class:'history'},...a.history.map(h=>el('li',{},el('strong',{},h.action.replace(/_/g,' ')),' '+wall(h.at)+(h.slot_at?' · for '+wall(h.slot_at):''))))),
 emptyView:ui=>ui.section==='find'?bookingSummary(ui):ui.section==='documents'?el('div',{class:'empty next-step'},el('h3',{},'Bring originals and copies'),
   el('p',{},'Documents are checked in person at the appointment. Items marked as checked are the ones the consulate compares with your registered visa file.')):
  el('div',{class:'empty next-step'},el('h3',{},'Book at the consulate of your main destination'),
   el('p',{},'Pick a date and time, then check the visa file before the appointment.'),
   el('div',{class:'actions'},el('button',{type:'button',class:'primary',onclick:()=>ui.navigate('find').catch(ui.error)},'Book an appointment'),
    el('button',{type:'button',onclick:()=>ui.navigate('documents').catch(ui.error)},'Documents to bring'))),
 sectionAfter:tool=>tool==='visaslot.cancel'?'cancelled':null
});
// The shared sidebar footer is a placeholder ("Personal workspace"); name whose page this is.
function footer(who,note){
 const foot=typeof document!=='undefined'&&document.querySelector('.sidebar-foot');
 if(foot){foot.querySelector('.avatar').textContent=who.charAt(0);foot.querySelector('strong').textContent=who;foot.querySelector('small').textContent=note;}
}
// VisaSlot's own styles. The Host serves only index.html and this file under a style-src 'self'
// policy, so they are added as a constructed stylesheet rather than an inline <style> element.
const css=`
body[data-app=visaslot] .brand h1{white-space:nowrap;overflow-wrap:normal}
body[data-app=visaslot] .record-subtitle{font-size:12px}
body[data-app=visaslot] label.field[hidden]{display:none}
body[data-app=visaslot] .collection-count{display:none}
.result-lead{font-size:15px;font-weight:600;margin-bottom:4px}
.booking{padding:4px 0 24px}
.steps{list-style:none;margin:0;padding:0;display:grid;gap:18px}
.step{display:grid;gap:10px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:#fff}
.step h3{font-size:14px;margin:0}
.step .row{display:flex;gap:10px;flex-wrap:wrap}.step select{flex:1;min-width:220px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff}
.months{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}
.month h4{font-size:13px;margin:0 0 6px}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;font-size:12px}
.cal-head{color:var(--muted);font-size:11px;padding:2px 0}
.cal-day{padding:7px 0;border-radius:7px;color:#a3abb8}
.cal-day.full{background:#fbeceb;color:#b5574f}.cal-day.off{background:#f1f2f4;color:#9aa1ab}.cal-day.past{color:#c9ced6}
.legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted)}.legend span{display:flex;align-items:center;gap:5px}
.key{display:inline-block;width:12px;height:12px;border-radius:3px}.key.open{background:#eef7f1;border:1px solid #b9d3c3}.key.full{background:#fbeceb}.key.sel{background:#1f6b43}.key.off{background:#f1f2f4;border:1px solid #dde1e8}
.visa-type{display:flex;gap:10px;font-size:13px}.visa-type span{color:var(--muted)}
button.cal-day{border:1px solid #b9d3c3;background:#eef7f1;color:#1f6b43;font-weight:600;cursor:pointer;font-size:12px}
button.cal-day[aria-pressed=true]{background:#1f6b43;color:#fff;border-color:#1f6b43}
.times{display:flex;flex-wrap:wrap;gap:8px}
.time{padding:8px 14px;border:1px solid var(--line);border-radius:8px;background:#fff;font-weight:600;cursor:pointer}
.time[aria-pressed=true]{background:var(--accent,#2f5bd3);color:#fff;border-color:transparent}
.moving{padding:10px 14px;border-radius:10px;background:#fff4e5;color:#8a4b0f;font-size:13px;margin:0 0 14px}
button.link{border:0;background:none;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit}
.summary h2{margin:4px 0 10px}.summary .muted{margin:12px 0;font-size:13px;color:var(--muted)}
.summary .actions{display:flex;gap:8px;flex-wrap:wrap}
.actions.inline{margin:12px 0}
.visa-file{margin:18px 0}.visa-file h3,.checklist-panel h3{font-size:14px;margin:0 0 8px}
.muted{color:var(--muted)}
.check{display:grid;gap:4px;margin:12px 0;padding:10px 14px;border-radius:10px;font-size:13px}
.check.ok{background:#eaf6ef;color:#1f6b43}.check.bad{background:#fdf0ee;color:#9b3326}
.doc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:12px 0}
.doc-card{display:grid;gap:3px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:#fafbfd;font-size:13px}
.doc-card strong{font-size:13px}
.checklist{margin:12px 0 0;padding-left:20px;display:grid;gap:12px}.checklist li{display:grid;gap:3px;font-size:13px}
.history{margin:8px 0 18px;padding-left:18px;display:grid;gap:6px;font-size:13px}.history strong{text-transform:capitalize}
.next-step .actions{justify-content:center;margin-top:18px}
@media(max-width:760px){
 body[data-app=visaslot] .sidebar nav{flex-wrap:wrap;overflow:visible}
 body[data-app=visaslot] .sidebar nav button{font-size:14px}
 body[data-app=visaslot] #records{max-height:none}
 body[data-app=visaslot] .record-title{font-size:15px}
 body[data-app=visaslot] .record-subtitle,body[data-app=visaslot] .toolbar button,body[data-app=visaslot] #status,body[data-app=visaslot] .kicker,body[data-app=visaslot] .tag{font-size:13px}
 body[data-app=visaslot] .detail-actions button{padding:8px 12px;font-size:14px}
 body[data-app=visaslot] .metadata-line,body[data-app=visaslot] .body-text,.doc-card,.doc-card strong,.checklist li,.history,.check{font-size:15px}
 .result-lead{font-size:16px}.cal-grid,button.cal-day{font-size:14px}.time{font-size:15px}.step select{font-size:15px}
 body[data-app=visaslot] .detail{border-top:1px solid var(--line)}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
// Cancelling is the one irreversible action: say what it does and name the way back plainly.
if(typeof document!=='undefined')new MutationObserver(()=>{
 const d=document.querySelector('dialog[open][data-operation="visaslot.cancel"]');if(!d)return;
 const back=d.querySelector('.form-actions button[type=button]');if(back&&back.textContent!=='Keep appointment')back.textContent='Keep appointment';
 const fields=d.querySelector('.fields');
 // The appointment's version is filled in from the selection; the applicant never edits it.
 const version=d.querySelector('[data-field=appointment_version]');if(version)version.closest('label').hidden=true;
 if(fields&&!fields.querySelector('.cancel-note')){const h=document.querySelector('.detail h2')?.textContent||'this consulate',when=[...document.querySelectorAll('.detail .metadata-line')].find(m=>m.firstChild?.textContent==='Appointment')?.lastChild?.textContent||'';
  fields.prepend(el('p',{class:'cancel-note'},'Cancel your appointment at '+h+(when?' on '+when:'')+'? The slot is released, and the appointment moves to Cancelled with its history.'));}
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
mount(config);

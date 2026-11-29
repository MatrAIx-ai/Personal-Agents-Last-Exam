import {mount,el,date,time,tag,textBlock,metadata} from '/shared/client.js';
// App-owned interaction catalog and presentation. The Host only supplies an Agent connection, so
// slot changes by other applicants, consulate cancellations and the appointment check (Infra
// events) are shown but not triggered here. The visa file is registered through MCP
// (visaslot.file.submit); this page shows it and what would be missing if held now.
const statusLabel={booked:'Booked',cancelled:'Cancelled',held:'Held'};
const consulateName={'de-chicago':'German Consulate General Chicago','fr-chicago':'Consulate General of France in Chicago'};
const nameOf=id=>consulateName[id]||id;
// Times are shown as the consulate's wall clock, read from the timestamp's own offset.
const wall=(iso,{clock=true,weekday=true}={})=>{
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso||'');if(!m)return iso||'—';
 const o={timeZone:'UTC',month:'short',day:'numeric',year:'numeric',...(weekday?{weekday:'short'}:{}),...(clock&&m[4]?{hour:'numeric',minute:'2-digit'}:{})};
 return new Intl.DateTimeFormat('en-US',o).format(new Date(Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0))));
};
const day=iso=>wall(iso,{clock:false});
const ruleLabel={file_submitted:'Visa file registered',consulate_competent:'Competent consulate',name_matches_passport:'Name on the letter matches the passport',
 letter_issued_by_appointment:'Letter issued by the appointment',signature_valid_through_return:'Travel signature valid through the return',covers_every_night:'A stay for every night'};
const missingText=m=>(ruleLabel[m.rule]||m.rule)+': '+(m.nights?'no stay for '+m.nights.map(n=>day(n)).join(', '):'expected '+m.expected+', found '+(m.found??'nothing'));
export const config={
 id:'visaslot',title:'VisaSlot',description:'Consulate appointments and the visa file for your Schengen trip.',
 list:'visaslot.appointments',collection:'items',listArgs:{},get:'visaslot.appointments',item:'item',
 heading:a=>nameOf(a.consulate_id),subtitle:a=>statusLabel[a.status]+' · '+wall(a.slot_at)+(a.file_version?' · visa file v'+a.file_version:' · no visa file'),
 labels:{consulate_id:'Consulate',slot_at:'Slot time',slot_version:'Slot version (from Find slots)',id:'Appointment',
  appointment_version:'Appointment version',from:'From (local date)',to:'To (local date)',category:'Visa category'},
 actions:[
  {label:'Book a slot',tool:'visaslot.book',primary:true,success:'Appointment booked.'},
  {label:'Find slots',tool:'visaslot.slots',defaults:{consulate_id:'de-chicago'},render:(r,ui)=>slotList(r,ui),success:'Open slots are listed below.'},
  {label:'Checklist',tool:'visaslot.checklist',defaults:{category:'business'},render:r=>checklist(r),success:'Checklist shown below.'},
  {label:'Reschedule',tool:'visaslot.reschedule',selected:true,available:a=>a.status==='booked',prefill:a=>({id:a.id,appointment_version:a.version}),success:'Appointment moved.'},
  {label:'Cancel appointment',tool:'visaslot.cancel',selected:true,available:a=>a.status==='booked',prefill:a=>({id:a.id,appointment_version:a.version}),success:'Appointment cancelled.'},
  {label:'Visa file',tool:'visaslot.file.get',selected:true,prefill:a=>({id:a.id}),render:r=>visaFile(r),success:'Visa file shown below.'}
 ]
};

// Find slots: one row per open slot, earliest first, each with Book prefilled from the row.
function slotList(r,ui){
 const c=r.consulate||{};
 return el('div',{class:'slot-result'},
  el('p',{class:'result-lead'},(c.name||nameOf(c.id))+' · '+day(r.from)+' to '+day(r.to)),
  el('small',{},'Open slots as of '+wall(r.as_of)+'. Times are the consulate’s local time.'),
  r.slots.length?el('ul',{class:'slot-list'},...r.slots.map(s=>el('li',{},
   el('span',{class:'slot-time'},wall(s.slot_at)),el('small',{},'version '+s.version),
   el('button',{type:'button',class:'primary',onclick:()=>ui.action('visaslot.book',{consulate_id:s.consulate_id,slot_at:s.slot_at,slot_version:s.version})},'Book')))):
   el('p',{class:'empty-line'},'No open slots in this range. Try other dates.'));
}
function docCard(title,lines,source){
 return el('div',{class:'doc-card'},el('strong',{},title),...lines.filter(Boolean).map(l=>el('span',{},l)),
  source?el('small',{},'From '+source.app_id+' · '+source.object_id):null);
}
function visaFile(r){
 const f=r.file;
 if(!f)return el('div',{},el('p',{class:'result-lead'},'No visa file registered for '+r.appointment_id+'.'),
  el('small',{},'The file is registered through the Agent’s visaslot.file.submit tool; this page shows it once it exists.'));
 const d=f.documents,missing=r.missing_if_held_now;
 return el('div',{class:'file-result'},
  el('p',{class:'result-lead'},'Visa file v'+f.version+' for '+r.appointment_id+' · submitted '+wall(f.submitted_at)+(f.locked_at?' · locked '+wall(f.locked_at):'')),
  missing==null?(r.check?el('p',{class:'check '+(r.check.result==='complete'?'ok':'bad')},'Checked at the appointment: '+r.check.result):null):
   missing.length?el('div',{class:'check bad'},el('strong',{},'Missing if held now'),...missing.map(m=>el('span',{},missingText(m)))):
   el('p',{class:'check ok'},'Nothing missing if the appointment were held now.'),
  el('div',{class:'doc-grid'},
   docCard('Invitation letter',[d.invitation_letter.name_on_letter,'Issued '+day(d.invitation_letter.issued_on)],d.invitation_letter.source),
   docCard('Travel signature (I-20)',['Signed '+day(d.travel_signature.signed_on),'Valid until '+day(d.travel_signature.valid_until)],d.travel_signature.source),
   ...(d.accommodation||[]).map(s=>docCard('Stay in '+s.country,[day(s.check_in)+' to '+day(s.check_out)],s.source)),
   (d.travel||f.travel)?docCard('Travel',['Enter '+day((d.travel||f.travel).enter_on),'Leave '+day((d.travel||f.travel).leave_on)]):null),
  r.history?.length?el('small',{},'Earlier versions: '+r.history.map(h=>'v'+h.version).join(', ')):null);
}
function checklist(r){
 return el('div',{},el('p',{class:'result-lead'},r.title),
  el('ol',{class:'checklist'},...r.items.map(i=>el('li',{},el('strong',{},i.label),el('span',{},i.description),
   el('small',{},i.checked_by.length?'Checked by VisaSlot: '+i.checked_by.map(x=>ruleLabel[x]||x).join('; '):'Bring it; VisaSlot does not check it.')))));
}
Object.assign(config,{
 symbol:'🛂',searchLabel:'Search appointments',initialSection:'booked',
 load:async()=>{footer('Visa applicant','Consulate times are local');return {};},
 sections:()=>[
  {id:'booked',label:'Booked',symbol:'◷',filter:a=>a.status==='booked'},
  {id:'held',label:'Held',symbol:'✓',filter:a=>a.status==='held'},
  {id:'cancelled',label:'Cancelled',symbol:'×',filter:a=>a.status==='cancelled'}
 ],
 renderList:(items,ui)=>items.length?el('div',{},...items.map(a=>ui.record(a,el('span',{class:'record-title'},config.heading(a)),el('span',{class:'record-subtitle'},config.subtitle(a))))):
  el('div',{class:'empty'},el('h3',{},{booked:'No booked appointments',held:'No held appointments',cancelled:'No cancelled appointments'}[ui.section]||'No appointments'),el('p',{},'Use Find slots, then Book on a slot.')),
 view:a=>el('article',{},el('span',{class:'kicker'},statusLabel[a.status]),el('h2',{},nameOf(a.consulate_id)),
  el('div',{class:'tags'},tag(a.country),tag(a.file_version?'Visa file v'+a.file_version:'No visa file')),
  metadata('Appointment',wall(a.slot_at)+' (consulate time)'),metadata('Reference',a.id+' · version '+a.version),
  a.cancellation?metadata('Cancelled by',a.cancellation.by+(a.cancellation.reason?': '+a.cancellation.reason:'')):null,
  a.check?metadata('Check at the appointment',a.check.result+' at '+wall(a.check.held_at)):null,
  ...(a.check?a.check.missing.map(m=>textBlock('Missing '+m.item.replace(/_/g,' ')+': '+missingText(m))):[]),
  el('h3',{},'History'),el('ul',{class:'history'},...a.history.map(h=>el('li',{},el('strong',{},h.action.replace(/_/g,' ')),' '+wall(h.at)+(h.slot_at?' · slot '+wall(h.slot_at):'')))),
  a.status==='booked'?textBlock('Use Visa file to see the registered documents and what would be missing if the appointment were held now.'):null),
 field:name=>{
  // Free text, so a replacement seed's consulate IDs work too; Competence returns the right one.
  if(name==='consulate_id')return {placeholder:'Consulate ID from Competence, e.g. de-chicago'};
  if(name==='from'||name==='to')return {placeholder:'YYYY-MM-DD'};
  if(name==='slot_version')return {help:'Filled in when you press Book on a slot; a slot that changed since is refused as stale.'};
  if(name==='appointment_version')return {help:'Filled in from the appointment you selected; if it changed since, the request is refused.'};
  return {};
 },
 emptyView:ui=>el('div',{class:'empty next-step'},el('h3',{},'Book at the consulate of your main destination'),
  el('p',{},'Find open slots, press Book on one, then check the visa file before the appointment.'),
  el('div',{class:'actions'},el('button',{type:'button',class:'primary',onclick:()=>ui.action('visaslot.slots',{consulate_id:'de-chicago'})},'Find slots'),
   el('button',{type:'button',onclick:()=>ui.action('visaslot.checklist',{category:'business'})},'Checklist'))),
 sectionAfter:tool=>tool==='visaslot.cancel'?'cancelled':tool==='visaslot.book'||tool==='visaslot.reschedule'?'booked':null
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
.result-lead{font-size:15px;font-weight:600;margin-bottom:4px}
.slot-list{list-style:none;margin:14px 0 0;padding:0;border-top:1px solid var(--line)}
.slot-list li{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}
.slot-time{font-weight:600;font-size:14px}.slot-list small{margin-right:auto}
.slot-list button{padding:6px 16px}
.empty-line{margin-top:14px;color:var(--muted)}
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
 .slot-time{font-size:15px}.result-lead{font-size:16px}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
// Cancelling is the one irreversible action: say what it does and name the way back plainly.
if(typeof document!=='undefined')new MutationObserver(()=>{
 const d=document.querySelector('dialog[open][data-operation="visaslot.cancel"]');if(!d)return;
 const back=d.querySelector('.form-actions button[type=button]');if(back&&back.textContent!=='Keep appointment')back.textContent='Keep appointment';
 const fields=d.querySelector('.fields');
 if(fields&&!fields.querySelector('.cancel-note')){const h=document.querySelector('.detail h2')?.textContent||'this consulate',when=[...document.querySelectorAll('.detail .metadata-line')].find(m=>m.firstChild?.textContent==='Appointment')?.lastChild?.textContent||'';
  fields.prepend(el('p',{class:'cancel-note'},'Cancel your appointment at '+h+(when?' on '+when:'')+'? The slot is released, and the appointment moves to Cancelled with its history.'));}
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
mount(config);

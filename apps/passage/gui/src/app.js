import {mount,el,date,tag,textBlock,metadata} from '/shared/client.js';
// App-owned interaction catalog and presentation for the international-office e-form portal.
// The Host only supplies an Agent connection, so processing (an Infra event) is shown but not
// triggered here. The page renders its own panels and never selects a record, so it only uses
// the three Agent tools.
const statusLabel={submitted:'In processing',processed:'Processed'};
const signatureLabel={valid:'Valid',lapsed:'Lapsed',none:'No travel signature'};
// Dates and times as the office's wall clock, read from the value itself.
const wall=(iso,{clock=true}={})=>{
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso||'');if(!m)return iso||'—';
 const o={timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric',...(clock&&m[4]?{hour:'numeric',minute:'2-digit'}:{})};
 return new Intl.DateTimeFormat('en-US',o).format(new Date(Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0))));
};
const day=iso=>wall(iso,{clock:false});
const zoneName=zone=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName').value;}catch{return zone;}};
export const config={
 id:'passage',title:'Passage',description:'International student e-forms: I-20 travel signature requests and status.',
 list:'passage.requests.list',collection:'items',listArgs:{},
 reads:['passage.documents.status'],
 // The request is sent from this page's own confirmation (below), so the message can say whether a
 // new request was made or one was already in processing. The action is declared, not shown.
 actions:[
  {label:'Request travel signature',tool:'passage.travel_signature.request',hidden:true}
 ]
};

// Page state between renders: whether the confirmation is open, and the last request's outcome.
const st={confirming:false,notice:null};
const rerender=ui=>ui.navigate(ui.section).catch(ui.error);
async function sendRequest(ui){
 try{
  // A change elsewhere (for example the office processing a request) only makes the page's version
  // stale: read again and send once more, so the office answers.
  let r;
  try{r=await ui.perform('passage.travel_signature.request',{});}catch(e){if(e.code!=='stale_version')throw e;await ui.refresh();r=await ui.perform('passage.travel_signature.request',{});}
  st.confirming=false;
  st.notice=r.created?{ok:true,head:'Form submitted',text:'Thank you. The office received your travel signature request on '+day(r.request.submitted_on)+' and expects to sign your I-20 by '+day(r.request.due_on)+'. A receipt was emailed to you.'}
   :{ok:false,head:'Request already in processing',text:'You already have a request in processing, submitted on '+day(r.request.submitted_on)+' and expected by '+day(r.request.due_on)+'. No new request was sent.'};
  await ui.navigate('requests');
 }catch(e){st.notice={ok:false,text:e.message};await rerender(ui);}
}
// The request is an e-form, as in the offices' student portals: who and which document, two
// statements the student confirms (required), then Submit. Passage itself takes no fields.
function requestBox(ui){
 const pending=ui.records.find(r=>r.status==='submitted'),doc=ui.aux.status?.documents?.[0];
 const days=ui.records[0]?.business_days;
 if(st.confirming)return el('form',{class:'eform',onsubmit:e=>{e.preventDefault();sendRequest(ui);}},
  el('h3',{},'F-1 Travel Signature Request'),el('small',{},'(*) Information required'),
  doc?metadata('Student',doc.holder_name):null,doc?metadata('Document','Form I-20, '+doc.school):null,
  el('label',{class:'cert'},el('input',{type:'checkbox',required:true}),el('span',{},'I have checked that my US address and phone number on file are current. *')),
  el('label',{class:'cert'},el('input',{type:'checkbox',required:true}),el('span',{},'I understand the office signs '+(days?'within '+days+' business days':'within its stated processing time')+' (weekends and office holidays do not count) and emails me when my I-20 is ready. *')),
  el('div',{class:'actions'},el('button',{type:'submit',class:'primary'},'Submit'),
   el('button',{type:'button',onclick:()=>{st.confirming=false;rerender(ui);}},'Cancel')));
 return el('div',{class:'actions'},el('button',{type:'button',class:pending?'':'primary',onclick:()=>{st.confirming=true;st.notice=null;ui.navigate('documents').catch(ui.error);}},'Request travel signature'));
}
const noticeLine=()=>st.notice?el('div',{class:'submitted '+(st.notice.ok?'ok':'warn'),role:'status'},el('strong',{},st.notice.head.toUpperCase()),el('p',{},st.notice.text)):null;

function signatureCard(s,current){
 return el('article',{class:'sig '+s.status+(current?' current':'')},
  el('div',{class:'sig-head'},el('strong',{},'Signed '+day(s.signed_on)),tag(signatureLabel[s.status]+(current?' · current':''))),
  el('span',{},s.status==='valid'?'Valid until '+day(s.valid_until)+' ('+s.days_until_lapse+' days left)':'Lapsed on '+day(s.valid_until)),
  el('small',{},'Signed for travel by the international office'));
}
function documentPanel(ui){
 const status=ui.aux.status,doc=status?.documents?.[0];
 if(!doc)return el('div',{class:'empty'},el('h3',{},'Document status unavailable'));
 const current=doc.current_signature;
 return el('article',{class:'doc'},el('span',{class:'kicker'},'Form I-20 · '+doc.school),el('h2',{},doc.holder_name),
  el('div',{class:'tags'},tag(signatureLabel[doc.travel_signature_status]),doc.pending_request_id?tag('Request in processing'):null),
  el('p',{class:'notice '+(current?.status==='valid'?'ok':'warn')},current?(current.status==='valid'?'Your travel signature is valid until '+day(current.valid_until)+'. Request a new one before then if you will travel later.':'Your travel signature lapsed on '+day(current.valid_until)+'. Request a new one before travelling.'):'Request a travel signature before travelling outside the United States.'),
  metadata('Today at the office',day(status.today)),
  el('h3',{},'Travel signatures'),el('div',{class:'sigs'},...doc.signatures.map(s=>signatureCard(s,current&&s.id===current.id))));
}
function requestRow(r){
 return el('article',{class:'request'},
  el('div',{class:'sig-head'},el('strong',{},'Travel signature request, '+day(r.submitted_on)),tag(statusLabel[r.status])),
  metadata('Submitted',wall(r.submitted_at)),
  r.status==='processed'?metadata('Signed',r.processed_at?wall(r.processed_at):'Yes'):metadata('Expected by',day(r.due_on)),
  el('small',{},r.business_days+' business days from '+day(r.submitted_on)+'; weekends and office holidays do not count.'));
}
Object.assign(config,{
 symbol:'✈',searchLabel:'Search requests',initialSection:'documents',
 load:async ui=>{
  const status=ui.has('passage.documents.status')?await ui.call('passage.documents.status',{}):null;
  const foot=typeof document!=='undefined'&&document.querySelector('.sidebar-foot'),doc=status?.documents?.[0];
  if(foot&&doc){foot.querySelector('.avatar').textContent=doc.holder_name.charAt(0);foot.querySelector('strong').textContent=doc.holder_name;
   foot.querySelector('small').textContent=zoneName(status.timezone);}
  return {status};
 },
 sections:()=>[
  {id:'documents',label:'I-20 & signature',symbol:'◎',filter:()=>false,count:false},
  {id:'requests',label:'My requests',symbol:'✉',filter:()=>false,count:false}
 ],
 // The e-form opens in the main column, above the I-20, as in the offices' portals.
 renderList:(items,ui)=>ui.section==='documents'?el('div',{},st.confirming?requestBox(ui):null,documentPanel(ui)):el('div',{class:'requests'},noticeLine(),...(ui.records.length?ui.records.map(requestRow):[el('div',{class:'empty'},el('h3',{},'No requests yet'),el('p',{},'Use Request travel signature to send one.'))])),
 emptyView:ui=>{
  const doc=ui.aux.status?.documents?.[0],pending=ui.records.find(r=>r.status==='submitted');
  return el('div',{class:'empty next-step'},
   el('h3',{},pending?'Your request is in processing':'Need a new travel signature?'),
   el('p',{},pending?'Expected by '+day(pending.due_on)+'. The office emails you when your I-20 is signed.':
    'The office signs within a set number of business days; weekends and office holidays do not count. You get an email when it is received and when it is signed.'),
   st.confirming?el('p',{class:'muted'},'Fill in the request form on the left.'):requestBox(ui),
   doc?el('small',{},'One request at a time: asking again while one is in processing does not send a new one.'):null);
 },
 sectionAfter:()=>null
});
// Passage's own styles. The Host serves only index.html and this file under a style-src 'self'
// policy, so they are added as a constructed stylesheet rather than an inline <style> element.
const css=`
body[data-app=passage] .brand h1{white-space:nowrap;overflow-wrap:normal}
body[data-app=passage] .sidebar>.actions button.primary{white-space:nowrap;font-size:13px;padding:12px 8px}
body[data-app=passage] .workspace{grid-template-columns:minmax(0,1fr) 340px}
body[data-app=passage] .collection-count{display:none}
body[data-app=passage] #records{padding:0 26px 30px}
.doc h2{margin:4px 0 10px}
.notice{margin:14px 0;padding:11px 15px;border-radius:10px;font-size:13px;line-height:1.6}
.notice.ok{background:#eaf6ef;color:#1f6b43}.notice.warn{background:#fff4e5;color:#8a4b0f}
.doc>h3{margin:22px 0 10px;font-size:14px}
.sigs,.requests{display:grid;gap:10px}
.sig,.request{display:grid;gap:4px;padding:12px 16px;border:1px solid var(--line);border-radius:12px;background:#fff;font-size:13px}
.sig.current{border-color:#9fc3a9;background:#f6fbf7}.sig.lapsed{background:#fafafa;color:#7a8596}
.sig-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.sig-head strong{font-size:14px}
.request .metadata-line{padding:7px 0}.request .metadata-line:last-of-type{border-bottom:0}
.next-step .actions{justify-content:center;margin:18px 0 12px}
.eform{display:grid;gap:10px;margin:16px 0;padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:#fff;text-align:left;font-size:13px;color:var(--ink,#2b3545)}
.eform h3{font-size:15px;margin:0;color:#2b3545}.eform .metadata-line{padding:6px 0}
.cert{display:flex;gap:9px;align-items:flex-start;line-height:1.5}.cert input{width:auto;flex:none;margin-top:3px}
.eform .actions{justify-content:flex-start;margin:4px 0 0}
.submitted{display:grid;gap:6px;margin:6px 0 4px;padding:12px 16px;border-radius:10px;font-size:13px;line-height:1.6}
.submitted strong{letter-spacing:.04em;font-size:12px}.submitted.ok{background:#eaf6ef;color:#1f6b43}.submitted.warn{background:#fff4e5;color:#8a4b0f}
.confirm-box{margin:16px 0;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:#fff;text-align:left;font-size:13px;line-height:1.6;color:var(--ink,#2b3545)}
.confirm-box .actions{justify-content:flex-start;margin:12px 0 0}
.requests>.notice{margin:6px 0 4px}
@media(max-width:1150px){body[data-app=passage] .workspace{grid-template-columns:minmax(0,1fr)}body[data-app=passage] .detail{border-top:1px solid var(--line)}}
@media(max-width:760px){
 body[data-app=passage] .sidebar nav{flex-wrap:wrap;overflow:visible}
 body[data-app=passage] .sidebar nav button{font-size:14px}
 body[data-app=passage] #records{max-height:none;padding:0 16px 20px}
 body[data-app=passage] .toolbar button,body[data-app=passage] #status,body[data-app=passage] .kicker,body[data-app=passage] .tag{font-size:13px}
 body[data-app=passage] .metadata-line,.notice,.sig,.request{font-size:15px}
 .sig-head strong{font-size:16px}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
mount(config);

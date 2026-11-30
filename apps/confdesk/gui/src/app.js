import {mount,el,tag,textBlock,metadata} from '/shared/client.js';
// App-owned interaction catalog and presentation. The Host only supplies an Agent connection,
// so the window opening, the deadline and letter issuing (Infra events) are shown but not triggered here.
// Every view is drawn from the read tools; no record is selected, so no per-record read is needed.
const money=r=>r.currency+' '+(r.amount_cents/100).toFixed(2);
const windowLabel={not_open:'Not open yet',open:'Open',closed:'Closed'};
const paperLabel={awaiting_registration:'Awaiting an author registration',in_program:'In the program',removed:'Removed from the program'};
// Times are shown as the desk's wall clock, read from the timestamp's own offset.
const wall=(iso,{clock=true}={})=>{
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso||'');if(!m)return iso||'—';
 const o={timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric',...(clock&&m[4]?{hour:'numeric',minute:'2-digit'}:{})};
 return new Intl.DateTimeFormat('en-US',o).format(new Date(Date.UTC(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0))));
};
const day=iso=>wall(iso,{clock:false});
const zoneName=zone=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName').value;}catch{return zone;}};
export const config={
 id:'confdesk',title:'ConfDesk',description:'Author registration, visa invitation letters and corrections for your accepted paper.',
 list:'confdesk.letter.get',collection:'letters',listArgs:{},get:'confdesk.letter.get',item:'current',
 heading:l=>l.name_on_letter,subtitle:l=>'Issued '+day(l.issued_at)+' · '+(l.status==='current'?'current':'superseded'),
 labels:{payment_label:'Pay with','fields.salutation':'Salutation','fields.surname':'Surname',
  'fields.given_names':'Given names','fields.date_of_birth':'Date of birth','fields.nationality':'Nationality'},
 // Registration is this page's own four-step form (below), as in ConfTool; the correction request
 // uses the Host's form, whose fields are the letter details a person can change.
 actions:[
  {label:'Request letter correction',tool:'confdesk.letter.request_correction',success:'Correction requested.'}
 ]
};

// The registration form keeps its step and choices between renders. The preview it holds is the
// App's answer to confdesk.register.preview; its ID goes back to confirm and is never shown.
const wz={step:1,paper:null,preview:null,payment:null,agree:false,message:null};
const resetWizard=()=>Object.assign(wz,{step:1,paper:null,preview:null,payment:null,agree:false,message:null});
const rerender=ui=>ui.navigate(ui.section).catch(ui.error);
const STEPS=['Participant status','Event and item selection','Payment details','Confirm registration'];
function stepBar(){
 return el('ol',{class:'stepbar'},...STEPS.map((label,i)=>el('li',{class:i+1===wz.step?'now':i+1<wz.step?'done':''},el('span',{class:'num'},String(i+1)),el('span',{},label))));
}
function feeTable(p){
 const amount=money(p.rate);
 return el('table',{class:'fees'},el('thead',{},el('tr',{},el('th',{},'Qty'),el('th',{},'Description'),el('th',{class:'num'},'Unit price'),el('th',{class:'num'},'Fee'))),
  el('tbody',{},el('tr',{},el('td',{},'1'),el('td',{},el('strong',{},'Author registration'),el('ul',{class:'covers'},...p.covers.map(x=>el('li',{},x)))),el('td',{class:'num'},amount),el('td',{class:'num'},amount))),
  el('tfoot',{},el('tr',{},el('td',{colspan:'3'},'Total'),el('td',{class:'num'},amount))));
}
async function toItems(ui){
 wz.message=null;
 try{wz.preview=await ui.call('confdesk.register.preview',{paper_id:wz.paper});wz.step=2;}
 catch(e){wz.message=e.message;}
 await rerender(ui);
}
async function confirmRegistration(ui){
 wz.message=null;
 const send=()=>ui.perform('confdesk.register.confirm',{preview_id:wz.preview.preview_id,payment_label:wz.payment});
 try{
  // Another change since the page last read the desk (for example the clock) only makes the page's
  // version stale; read again and send once more, so the desk itself answers.
  try{await send();}catch(e){if(e.code!=='stale_version')throw e;const keep={...wz};await ui.refresh();Object.assign(wz,keep);await send();}
  resetWizard();await ui.navigate('registration');
 }
 catch(e){
  wz.message=e.message;
  // An expired or outdated preview cannot be confirmed; start again from the items with a fresh one.
  if(['preview_expired','preview_mismatch','preview_used','not_found'].includes(e.code)){wz.preview=null;wz.step=1;}
  await rerender(ui);
 }
}
function wizard(ui){
 const {conference:c,paper:p,registration:r}=ui.aux,reg=r&&r.registration;
 if(!c||!p)return el('div',{class:'empty'},el('h3',{},'Conference unavailable'));
 if(reg)return el('div',{class:'empty'},el('h3',{},'You are registered'),el('p',{},'Registration '+reg.id+' was completed '+wall(reg.completed_at)+'.'),
  el('button',{type:'button',class:'primary',onclick:()=>ui.navigate('registration').catch(ui.error)},'View registration'));
 if(!wz.paper)wz.paper=p.paper.id;
 if(!wz.payment&&r)wz.payment=r.payment_labels[0];
 const next=(label,fn,disabled=false)=>el('button',{type:'button',class:'primary',disabled:disabled?'disabled':false,onclick:fn},label);
 const back=()=>el('button',{type:'button',onclick:()=>{wz.step--;wz.message=null;rerender(ui);}},'Back');
 let body;
 if(wz.step===1)body=el('div',{class:'wz-body'},
  el('h3',{},'Participant status'),
  el('label',{class:'choice'},el('input',{type:'radio',name:'status',checked:'checked'}),el('span',{},el('strong',{},'Author'),el('small',{},'Presenting author of an accepted paper. Each accepted paper needs one author registration.'))),
  el('label',{class:'field-line'},el('span',{},'Paper'),(()=>{const s=el('select',{onchange:e=>{wz.paper=e.target.value;}},el('option',{value:p.paper.id},'#'+p.paper.number+' '+p.paper.title));s.value=wz.paper;return s;})()),
  el('div',{class:'who'},metadata('Name',r?.attendee?.name_on_file),metadata('Organisation',r?.attendee?.affiliation)),
  el('div',{class:'wz-actions'},next('Next',()=>toItems(ui))));
 else if(wz.step===2)body=el('div',{class:'wz-body'},
  el('h3',{},'Event and item selection'),
  el('div',{class:'status-box'},el('h4',{},'Participant status information'),el('span',{},'Registration date: '+wall(wz.preview.previewed_at)),el('span',{},'Participant status: Author, paper #'+p.paper.number)),
  el('p',{class:'muted'},c.short_name+' · '+c.city+' · '+day(c.starts_on)+' to '+day(c.ends_on)),
  feeTable(wz.preview),el('small',{},'This price is held until '+wall(wz.preview.expires_at)+'. Registration closes '+wall(c.registration.closes_at)+'.'),
  el('div',{class:'wz-actions'},back(),next('Next',()=>{wz.step=3;rerender(ui);})));
 else if(wz.step===3)body=el('div',{class:'wz-body'},
  el('h3',{},'Payment details'),el('p',{class:'muted'},'Choose a saved payment method. Nothing is charged until you confirm on the next step.'),
  ...(r?.payment_labels||[]).map(l=>el('label',{class:'choice'},el('input',{type:'radio',name:'pay',value:l,checked:wz.payment===l?'checked':false,onchange:()=>{wz.payment=l;}}),el('span',{},el('strong',{},l)))),
  el('div',{class:'wz-actions'},back(),next('Next',()=>{wz.step=4;wz.agree=false;rerender(ui);},!wz.payment)));
 else{
  const box=el('input',{type:'checkbox',checked:wz.agree?'checked':false,onchange:e=>{wz.agree=e.target.checked;buy.disabled=!wz.agree;}});
  const buy=next('Confirm purchase',()=>confirmRegistration(ui),!wz.agree);
  body=el('div',{class:'wz-body'},
   el('h3',{},'Confirm registration'),
   el('p',{class:'confirm-note'},'Please confirm your entries with Confirm purchase. Only then are you registered.'),
   el('div',{class:'status-box'},el('h4',{},'Name and organization'),el('strong',{},r?.attendee?.name_on_file||''),el('span',{},r?.attendee?.affiliation||'')),
   el('div',{class:'status-box'},el('h4',{},'Participant status information'),el('span',{},'Registration date: '+wall(wz.preview.previewed_at)),el('span',{},'Status: Author, paper #'+p.paper.number)),
   feeTable(wz.preview),
   el('div',{class:'status-box'},el('h4',{},'Payment details'),el('span',{},wz.payment)),
   el('h4',{class:'terms-head'},'Confirmation of registration terms'),
   el('label',{class:'terms'},box,el('span',{},'I confirm the details above and agree to pay the fee shown with this payment method. The registration covers one presenting author; a paper without an author registration by the deadline is removed from the program.')),
   el('div',{class:'wz-actions'},back(),buy));
 }
 return el('div',{class:'wizard'},stepBar(),wz.message?el('p',{class:'alert',role:'alert'},wz.message):null,body);
}
function card(title,...rows){return el('section',{class:'card'},el('h3',{},title),...rows);}
function overview(ui){
 const {conference:c,paper:p,registration:r}=ui.aux;
 if(!c||!p)return el('div',{class:'empty'},el('h3',{},'Conference unavailable'));
 const reg=r&&r.registration;
 return el('article',{class:'overview'},el('span',{class:'kicker'},c.city+' · '+day(c.starts_on)+' to '+day(c.ends_on)),el('h2',{},c.short_name+', '+c.name),
  el('div',{class:'tags'},tag('Registration: '+windowLabel[c.registration.status]),tag(paperLabel[p.paper.status])),
  card('Author registration',metadata('Opens',wall(c.registration.opens_at)),metadata('Deadline',wall(c.registration.closes_at)),
   metadata('Author rate',c.author_rate?money(c.author_rate):'Set when registration opens'),
   el('div',{class:'metadata-line'},el('span',{},'Rate covers'),el('ul',{class:'covers'},...c.rate_covers.map(x=>el('li',{},x))))),
  card('Paper #'+p.paper.number,el('p',{class:'paper-title'},p.paper.title),metadata('Session',p.paper.session),metadata('Status',paperLabel[p.paper.status])),
  card('Your registration',...(reg?[metadata('Registration number',reg.id),metadata('Completed',wall(reg.completed_at)),
   metadata('Paid',money(reg.rate)+' with '+reg.payment_label)]:[el('p',{class:'muted'},'No author registration yet.')]),
   r?metadata('Name on file',r.attendee.name_on_file):null),
  el('small',{class:'fine'},'Invitation letters are issued '+c.letter_business_days+' business days after registration and corrections '+c.correction_business_days+
   ' business days after the request, on the desk’s calendar ('+zoneName(c.business_calendar.timezone)+', weekends and '+c.business_calendar.holidays.length+' holidays off).'));
}
function letterView(l){
 return el('article',{class:'letter'+(l.status==='current'?'':' superseded')},
  el('div',{class:'letter-head'},el('strong',{},l.name_on_letter),tag(l.status==='current'?(l.kind==='correction'||l.kind==='corrected'?'Corrected letter':'Current letter'):'Superseded')),
  el('small',{},'Issued '+wall(l.issued_at)),el('pre',{class:'letter-text'},l.text));
}
const fieldLabel={salutation:'Salutation',surname:'Surname',given_names:'Given names',date_of_birth:'Date of birth',nationality:'Nationality'};
function lettersPanel(ui){
 const out=ui.aux.letters;if(!out)return el('div',{class:'empty'},el('h3',{},'Letters unavailable'));
 return el('div',{class:'letters'},
  out.letter_expected_on?el('p',{class:'due'},'Your invitation letter is due on '+day(out.letter_expected_on)+'.'):null,
  ...out.correction_requests.map(r=>el('article',{class:'card correction'},el('h3',{},'Correction request'),
   tag(r.status==='pending'?'Pending':r.status==='issued'?'Issued':r.status),
   metadata('Requested',wall(r.at)),metadata('Expected',day(r.expected_on)),
   metadata('Change',Object.entries(r.fields).map(([k,v])=>(fieldLabel[k]||k.replace(/_/g,' '))+' → '+v).join(', ')))),
  ...out.letters.map(letterView),
  !out.letters.length&&!out.letter_expected_on?el('p',{class:'empty'},'No letter yet. A letter is issued after you register.'):null);
}
// The right-hand panel says what to do next, with the button for it.
function nextStep(ui){
 const {conference:c,registration:r,letters:l}=ui.aux,reg=r&&r.registration;
 const panel=(h,p,...buttons)=>el('div',{class:'empty next-step'},el('h3',{},h),el('p',{},p),buttons.length?el('div',{class:'actions'},...buttons):null);
 const button=(label,fn,primary=true)=>el('button',{type:'button',class:primary?'primary':'',onclick:fn},label);
 if(!c)return panel('Register, then check your letter','');
 if(ui.section==='register'&&!reg)return panel('Author registration','One registration per accepted paper. You see the fee and confirm it with a payment method before anything is charged.');
 if(!reg&&c.registration.status==='not_open')return panel('Registration opens '+wall(c.registration.opens_at),'Come back then to register your paper.');
 if(!reg&&c.registration.status==='open')return panel('Register your paper','Deadline '+wall(c.registration.closes_at)+'. Papers without an author registration are removed from the program.',
  button('Register now',()=>{resetWizard();ui.navigate('register').catch(ui.error);}));
 if(!reg)return panel('Registration is closed','The registration deadline has passed.');
 const pending=l?.correction_requests.find(x=>x.status==='pending');
 if(pending)return panel('Correction requested','A corrected letter is expected on '+day(pending.expected_on)+'.',button('Invitation letters',()=>ui.navigate('letters'),false));
 if(l?.current)return panel('Check your invitation letter','If a detail on it is wrong, request a correction. The consulate needs the name exactly as in your passport.',
  button('Request letter correction',()=>ui.action('confdesk.letter.request_correction',{})),button('Invitation letters',()=>ui.navigate('letters'),false));
 return panel('Registered','Your invitation letter is due on '+day(l?.letter_expected_on)+'.',button('Invitation letters',()=>ui.navigate('letters'),false));
}
Object.assign(config,{
 symbol:'✎',searchLabel:'Search letters',initialSection:'registration',
 load:async ui=>{
  // A refresh reads the desk again, so an earlier refusal no longer applies.
  wz.message=null;
  const aux={
   conference:ui.has('confdesk.conference.get')?(await ui.call('confdesk.conference.get',{})).conference:null,
   paper:ui.has('confdesk.paper.status')?await ui.call('confdesk.paper.status',{}):null,
   registration:ui.has('confdesk.registration.get')?await ui.call('confdesk.registration.get',{}):null,
   letters:ui.has('confdesk.letter.get')?await ui.call('confdesk.letter.get',{}):null
  };
  const foot=typeof document!=='undefined'&&document.querySelector('.sidebar-foot');
  if(foot&&aux.conference){foot.querySelector('.avatar').textContent='A';foot.querySelector('strong').textContent='Author account';
   foot.querySelector('small').textContent='Times in '+zoneName(aux.conference.business_calendar.timezone);}
  return aux;
 },
 sections:()=>[
  {id:'registration',label:'Overview',symbol:'◎',filter:()=>false,count:false},
  {id:'register',label:'Register',symbol:'＋',filter:()=>false,count:false},
  {id:'letters',label:'Invitation letters',symbol:'✉',filter:()=>false,count:false}
 ],
 renderList:(items,ui)=>ui.section==='letters'?lettersPanel(ui):ui.section==='register'?wizard(ui):overview(ui),
 field:(name,ui)=>{
  const r=ui?.aux?.registration;
  if(name==='payment_label'&&r)return {options:r.payment_labels.map(l=>({value:l,label:l}))};
  if(name==='fields.date_of_birth')return {placeholder:'YYYY-MM-DD'};
  if(name.startsWith('fields.'))return {help:'Leave empty unless this detail is wrong on the letter.'};
  return {};
 },
 emptyView:ui=>nextStep(ui),
 sectionAfter:tool=>tool==='confdesk.letter.request_correction'?'letters':null
});
// ConfDesk's own styles. The Host serves only index.html and this file under a style-src 'self'
// policy, so they are added as a constructed stylesheet rather than an inline <style> element.
const css=`
body[data-app=confdesk] .brand h1{white-space:nowrap;overflow-wrap:normal}
body[data-app=confdesk] .workspace{grid-template-columns:minmax(0,1fr) 340px}
body[data-app=confdesk] .collection-count{display:none}
body[data-app=confdesk] #records{padding:0 26px 30px}
.overview h2{margin:4px 0 12px}
.card{margin:16px 0;padding:6px 18px 10px;border:1px solid var(--line);border-radius:12px;background:#fff}
.card>h3{font-size:14px;padding:10px 0 4px}
.card .metadata-line:last-child{border-bottom:0}
.covers{margin:0;padding-left:18px;display:grid;gap:3px;font-size:12px}
.paper-title{font-size:15px;font-weight:600;margin:4px 0 6px}
.fine{display:block;margin-top:10px;line-height:1.6}
.wizard{padding:4px 0 24px;display:grid;gap:14px}
.stepbar{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;counter-reset:s}
.stepbar li{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;background:#f1f3f7;color:#6b7486;font-size:12px;font-weight:600;line-height:1.3}
.stepbar li .num{display:inline-grid;place-items:center;min-width:22px;height:22px;border-radius:50%;background:#fff;border:1px solid #cdd3de;font-size:12px}
.stepbar li.now{background:#24427a;color:#fff}.stepbar li.now .num{background:#fff;color:#24427a;border-color:#fff}
.stepbar li.done{background:#e3ebf8;color:#24427a}
.wz-body{display:grid;gap:12px;padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:#fff}
.wz-body h3{font-size:15px;margin:0}
.choice{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line);border-radius:10px;cursor:pointer}
.choice span{display:grid;gap:2px;font-size:13px}.choice small{color:var(--muted)}
.field-line{display:grid;gap:6px;font-size:13px;font-weight:600}.field-line select{padding:9px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-weight:400;background:#fff}
.who{display:block}.who .metadata-line:last-child{border-bottom:0}
.choice input,.terms input{width:auto;flex:none;margin-top:3px}
.fees{width:100%;border-collapse:collapse;font-size:13px}
.fees th{text-align:left;font-size:12px;color:var(--muted);font-weight:600;border-bottom:2px solid var(--line);padding:6px 8px}
.fees td{border-bottom:1px solid var(--line);padding:8px;vertical-align:top}
.fees .num{text-align:right;white-space:nowrap}
.fees tfoot td{font-weight:700;border-bottom:0;border-top:2px solid var(--line)}
.fees .covers{margin-top:4px}
.terms{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;padding:10px 12px;background:#f7f8fb;border-radius:10px}
.terms input{margin-top:3px}
.wz-actions{display:flex;gap:8px;justify-content:flex-end}
body[data-app=confdesk] .empty>button{margin-top:16px}
.status-box{display:grid;gap:3px;padding:10px 12px;border-radius:8px;background:#f4f6fa;font-size:13px}
.status-box h4,.terms-head{margin:0 0 2px;font-size:12px;font-weight:650;color:#24427a;text-transform:uppercase;letter-spacing:.04em}
.confirm-note{margin:0;padding:8px 12px;border-radius:8px;background:#fff8d6;color:#5f4b00;font-size:13px}
.alert{padding:10px 14px;border-radius:10px;background:#fdf0ee;color:#9b3326;font-size:13px;margin:0}
.muted{color:var(--muted)}
.letters{display:grid;gap:14px;padding-top:6px}
.due{padding:10px 14px;border-radius:10px;background:var(--soft);font-size:13px}
.letter{border:1px solid var(--line);border-radius:12px;padding:14px 18px;background:#fffdf8}
.letter.superseded{opacity:.6}
.letter-head{display:flex;align-items:center;gap:10px;justify-content:space-between}.letter-head strong{font-size:15px}
.letter-text{white-space:pre-wrap;font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.7;color:#3d4657;margin:12px 0 0}
.correction .tag{margin-bottom:4px}
.next-step .actions{justify-content:center;margin-top:18px}
@media(max-width:1150px){body[data-app=confdesk] .workspace{grid-template-columns:minmax(0,1fr)}body[data-app=confdesk] .detail{border-top:1px solid var(--line)}}
@media(max-width:760px){
 body[data-app=confdesk] .sidebar nav{flex-wrap:wrap;overflow:visible}
 body[data-app=confdesk] .sidebar nav button{font-size:14px}
 body[data-app=confdesk] #records{max-height:none;padding:0 16px 20px}
 body[data-app=confdesk] .toolbar button,body[data-app=confdesk] #status,body[data-app=confdesk] .kicker,body[data-app=confdesk] .tag,.covers,.fine{font-size:13px}
 body[data-app=confdesk] .metadata-line,.letter-text,.due{font-size:15px}
 .card>h3,.paper-title,.letter-head strong{font-size:16px}
 .stepbar{grid-template-columns:1fr 1fr}.stepbar li,.choice span,.fees,.terms,.alert,.field-line{font-size:14px}
 body[data-app=confdesk] .sidebar>.actions button:not(.primary){font-size:13px}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
mount(config);

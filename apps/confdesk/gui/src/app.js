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
 heading:l=>l.name_on_letter,subtitle:l=>l.id+' · issued '+l.issued_at.slice(0,10)+' · '+l.status,
 labels:{paper_id:'Paper',preview_id:'Preview ID',payment_label:'Pay with','fields.salutation':'Salutation','fields.surname':'Surname',
  'fields.given_names':'Given names','fields.date_of_birth':'Date of birth','fields.nationality':'Nationality'},
 actions:[
  {label:'Preview registration',tool:'confdesk.register.preview',primary:true,render:(r,ui)=>previewCard(r,ui),success:'Preview ready. Check it, then confirm.'},
  {label:'Confirm registration',tool:'confdesk.register.confirm',success:'Registration confirmed.'},
  {label:'Request letter correction',tool:'confdesk.letter.request_correction',success:'Correction requested.'}
 ]
};

function previewCard(r,ui){
 return el('div',{class:'preview'},el('p',{class:'result-lead'},'Author registration: '+money(r.rate)),
  el('small',{},'Preview '+r.preview_id+' · single use · expires '+wall(r.expires_at)),
  el('ul',{class:'covers'},...r.covers.map(x=>el('li',{},x))),
  el('p',{class:'muted'},'Nothing is registered or paid until you confirm.'),
  el('button',{type:'button',class:'primary',onclick:()=>ui.action('confdesk.register.confirm',{preview_id:r.preview_id})},'Confirm registration'));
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
  card('Your registration',...(reg?[metadata('Registration',reg.id),metadata('Completed',wall(reg.completed_at)),
   metadata('Paid',money(reg.rate)+' with '+reg.payment_label)]:[el('p',{class:'muted'},'No author registration yet.')]),
   r?metadata('Name on file',r.attendee.name_on_file):null),
  el('small',{class:'fine'},'Invitation letters are issued '+c.letter_business_days+' business days after registration and corrections '+c.correction_business_days+
   ' business days after the request, on the desk’s calendar ('+zoneName(c.business_calendar.timezone)+', weekends and '+c.business_calendar.holidays.length+' holidays off).'));
}
function letterView(l){
 return el('article',{class:'letter'+(l.status==='current'?'':' superseded')},
  el('div',{class:'letter-head'},el('strong',{},l.name_on_letter),tag(l.status==='current'?(l.kind==='correction'?'Corrected letter':'Current letter'):'Superseded')),
  el('small',{},l.id+' · issued '+wall(l.issued_at)),el('pre',{class:'letter-text'},l.text));
}
function lettersPanel(ui){
 const out=ui.aux.letters;if(!out)return el('div',{class:'empty'},el('h3',{},'Letters unavailable'));
 return el('div',{class:'letters'},
  out.letter_expected_on?el('p',{class:'due'},'Your invitation letter is due on '+day(out.letter_expected_on)+'.'):null,
  ...out.correction_requests.map(r=>el('article',{class:'card correction'},el('h3',{},'Correction '+r.id),
   tag(r.status==='pending'?'Pending':r.status==='issued'?'Issued':r.status),
   metadata('Requested',wall(r.at)),metadata('Expected',day(r.expected_on)),
   metadata('Change',Object.entries(r.fields).map(([k,v])=>k.replace(/_/g,' ')+' → '+v).join(', ')))),
  ...out.letters.map(letterView),
  !out.letters.length&&!out.letter_expected_on?el('p',{class:'empty'},'No letter yet. A letter is issued after you register.'):null);
}
// The right-hand panel says what to do next, with the button for it.
function nextStep(ui){
 const {conference:c,registration:r,letters:l}=ui.aux,reg=r&&r.registration;
 const panel=(h,p,...buttons)=>el('div',{class:'empty next-step'},el('h3',{},h),el('p',{},p),buttons.length?el('div',{class:'actions'},...buttons):null);
 const button=(label,fn,primary=true)=>el('button',{type:'button',class:primary?'primary':'',onclick:fn},label);
 if(!c)return panel('Register, then check your letter','');
 if(!reg&&c.registration.status==='not_open')return panel('Registration opens '+wall(c.registration.opens_at),'Come back then to preview the author rate and register your paper.');
 if(!reg&&c.registration.status==='open')return panel('Register your paper','Preview the author rate, then confirm it with a payment label. Deadline '+wall(c.registration.closes_at)+'.',
  button('Preview registration',()=>ui.action('confdesk.register.preview',{})));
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
  {id:'registration',label:'Registration',symbol:'◎',filter:()=>false,count:false},
  {id:'letters',label:'Invitation letters',symbol:'✉',filter:()=>false,count:false}
 ],
 renderList:(items,ui)=>ui.section==='letters'?lettersPanel(ui):overview(ui),
 field:(name,ui)=>{
  const r=ui?.aux?.registration,p=ui?.aux?.paper;
  if(name==='payment_label'&&r)return {options:r.payment_labels.map(l=>({value:l,label:l}))};
  if(name==='paper_id'&&p)return {options:[{value:p.paper.id,label:'#'+p.paper.number+' '+p.paper.title}]};
  if(name==='preview_id')return {placeholder:'pv-…',help:'Filled in when you press Confirm registration on a preview; it is single use and expires.'};
  if(name==='fields.date_of_birth')return {placeholder:'YYYY-MM-DD'};
  if(name.startsWith('fields.'))return {help:'Leave empty unless this detail is wrong on the letter.'};
  return {};
 },
 emptyView:ui=>nextStep(ui),
 sectionAfter:tool=>tool==='confdesk.letter.request_correction'?'letters':tool==='confdesk.register.confirm'?'registration':null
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
.result-lead{font-size:16px;font-weight:650;margin-bottom:4px}
.preview .covers{margin:12px 0}.preview .muted{margin:10px 0 14px;font-size:13px}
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
 body[data-app=confdesk] .sidebar>.actions button:not(.primary){font-size:13px}
}
`;
if(typeof document!=='undefined'){const sheet=new CSSStyleSheet();sheet.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}
mount(config);

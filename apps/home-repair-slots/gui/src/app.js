import {el} from '/shared/client.js';
const root=document.querySelector('#app'),nav=el('nav',{'aria-label':'Home Repair navigation'});
const live=el('p',{role:'status','aria-live':'polite'},'Loading appointments…');
const stage=el('article',{'aria-label':'Appointments'});
live.id='status';
const count=el('small',{},'');
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
:root{color-scheme:light;font-family:system-ui,sans-serif;color:#182924;background:#f6f8f6}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;min-width:0;line-height:1.45}
.app-shell{display:block;max-width:none;padding:0;margin:0}
.sidebar{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;background:#fff;border:0;border-bottom:1px solid #d7e1da;border-radius:0;padding:14px max(20px,calc((100vw - 1120px)/2));position:static;height:auto}
.brand h1{font-size:22px;line-height:1.15;color:#195646;margin:0}
.sidebar nav{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0}
.sidebar nav button{width:auto;min-height:38px;white-space:normal;margin:0;border-color:transparent}
.sidebar nav small{display:inline-block;margin-left:7px;font-size:12px;color:#436053}
.sidebar nav button[aria-current="page"]{background:#ddf0e6;color:#174f3e;border-color:#bad5c7}
.sidebar-foot{display:none}
header.service-banner{display:flex;align-items:center;gap:16px;margin:0 0 18px;padding:12px 0;border-bottom:1px solid #d7e1da}
.service-banner img{width:min(29%,220px);height:108px;object-fit:cover;border-radius:8px}
.offer-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:12px 0;padding:0;list-style:none}
.offer-card{display:flex;flex-direction:column;gap:10px;min-height:180px;padding:16px;border:1px solid #d7e1da;border-radius:14px;background:#fff}
.offer-card h3,.offer-card p{margin:0}
.offer-card .actions{margin:auto 0 0}
.offer-card .offer-amount{font-weight:750;color:#195646}
@media(max-width:700px){.offer-grid{grid-template-columns:1fr}.service-banner img{height:74px}}
.service-banner .section-title{margin:0}
.provider-name{display:inline-flex;gap:.55em;align-items:center}
.provider-monogram{display:inline-grid;place-items:center;width:2.25em;height:2.25em;border-radius:50%;background:#e3efe7;color:#225143;font-size:.8em;flex-shrink:0;font-weight:700}
 .offer-browser{display:grid;grid-template-columns:minmax(200px,26%) minmax(0,1fr);gap:22px;align-items:start}
.offer-filters,.quote-card,.calendar-panel,.request-panel{background:white;border:1px solid #d7e1da;border-radius:12px;padding:16px}
.offer-filters{display:grid;gap:14px}.offer-filters label,.request-panel label{display:grid;gap:6px}
.offer-filters select,.offer-filters input,.request-panel select{font:inherit;max-width:100%;padding:6px;border:1px solid #86aa99;border-radius:6px}
.quote-list{list-style:none;display:grid;gap:12px;padding:0;margin:0}.quote-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;min-height:116px;gap:10px}
.quote-card h3,.quote-card p{margin:0}.quote-actions{text-align:end}.quote-actions button{margin-top:6px}
.schedule-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(196px,1fr);gap:18px;align-items:start}
.calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}.calendar-grid button{min-width:0;width:100%;padding:4px 0}.calendar-grid button[aria-pressed="true"]{background:#ddf0e6;border-color:#196449}
.calendar-heading{font-size:12px}.calendar-empty{display:block}.calendar-panel h3{margin:0 0 12px}.request-panel p{margin:12px 0}
@media(max-width:700px){.offer-browser,.schedule-layout{grid-template-columns:1fr}.quote-card{grid-template-columns:minmax(0,1fr) auto}.calendar-grid button{font-size:12px}}

body[data-funnel="true"] .app-main{max-width:1176px}
.flow-step{display:block;background:white;border-block-end:1px solid #d7e1da}
.flow-step .flow-inner{max-width:1176px;margin:auto;padding:16px 20px}
.flow-progress{display:flex;justify-content:space-between;gap:8px;margin:0 0 8px;padding:0;list-style:none;position:relative}
.flow-progress li{flex:1;padding-top:9px;border-top:3px solid #d7e1da;font-size:13px;color:#436053}
.flow-progress li[aria-current]{border-color:#196449;color:#174f3e;font-weight:700}
.flow-hint{margin:0;font-size:14px}
.offer-browser{grid-template-columns:minmax(240px,32%) minmax(0,1fr);gap:22px;align-items:start}
.offer-filters{align-content:start;min-height:580px;padding:22px;gap:22px}
.offer-filters label{gap:9px;padding-block-end:16px;border-block-end:1px solid #e1e9e3}
.offer-filters label:last-of-type{border:0}
.offer-sort{display:flex;justify-content:end;align-items:center;margin:0 0 14px;gap:10px}
.offer-sort select{font:inherit;padding:8px;border:1px solid #86aa99;border-radius:8px;background:#fff}
.quote-list{gap:20px}.quote-card{grid-template-columns:minmax(108px,30%) minmax(0,1fr);align-items:start;padding:22px;gap:20px;min-height:260px}
.quote-identity{text-align:center}.quote-identity img{width:min(150px,100%);aspect-ratio:1;object-fit:cover;border-radius:12px}.quote-identity button{margin:8px auto;width:100%;max-width:185px}
.quote-information .quote-price{font-weight:700;white-space:nowrap}.quote-information p{margin:10px 0}
.quote-title{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;column-gap:12px}
.quote-summary{padding:12px;background:#f5f8f6;border-radius:8px}
article .schedule-modal{border:0;border-radius:12px;max-width:min(700px,calc(100% - 28px));width:700px;max-height:calc(100dvh - 32px);padding:22px}
.schedule-modal::backdrop{background:rgba(24,32,30,.58)}
.schedule-modal .schedule-layout{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:15px}
.schedule-modal section[aria-label]{border:0;border-radius:0;padding:10px 5px}
.schedule-modal section.request-panel{border-left:1px solid #d7e1da;padding-left:13px}
.schedule-title{display:flex;justify-content:space-between;align-items:start;gap:8px}
.schedule-title .dismiss{padding:6px 12px;min-height:32px}
.photosmall{font-size:12px;color:#436053}
@media(max-width:700px){.offer-browser,.schedule-modal .schedule-layout{grid-template-columns:1fr}.offer-filters{min-height:0;gap:12px}.quote-card{grid-template-columns:minmax(90px,30%) minmax(0,1fr);padding:12px;gap:12px;min-height:0}.flow-step .flow-inner{padding:10px 12px}.flow-progress li{font-size:11px}.schedule-modal section.request-panel{border-left:0;border-top:1px solid #d7e1da;padding-left:5px}}
.date-icon{display:inline-block;width:.78em;height:.75em;margin-inline-end:.4em;vertical-align:-.03em;border:1px solid currentColor;border-block-start-width:3px;border-radius:2px}
@media(max-width:640px){.booking-row .booking-price{grid-column:1;grid-row:3}}
.app-main{display:block;max-width:1040px;width:auto;min-width:0;margin:auto;padding:26px 20px 72px}
.detail{display:block;border:0;background:transparent;padding:0;min-width:0}
#status{margin:0 0 10px;color:#36574a;font-size:14px;min-height:21px}
article h2{font-size:clamp(25px,4vw,34px);letter-spacing:-.03em;margin:0 0 6px;overflow-wrap:anywhere}
article .muted{font-size:14px;margin:0 0 22px;color:#436053}
article section[aria-label],.offer-table,.booking-list,.confirm-box{background:#fff;border:1px solid #d7e1da;border-radius:14px;padding:18px;margin:12px 0;min-width:0}
.section-title{font-size:19px;margin:0 0 8px}
.fields{margin:0}
article table{width:100%;border-spacing:0}
article th,article td{overflow-wrap:anywhere;font-size:14px;text-align:left;padding:12px 8px;border-bottom:1px solid #e1e9e3}
article tr:last-child td,article tbody tr:last-child th{border-bottom:0}
article button,.sidebar button{font:inherit;font-size:14px;line-height:1.2;background:#fff;color:#174f3e;border:1px solid #86aa99;border-radius:999px;padding:10px 14px;min-height:40px;cursor:pointer}
article button:hover:not(:disabled),.sidebar button:hover:not(:disabled){background:#eaf4ee}
article button.primary{background:#196449;color:#fff;border-color:#196449}
article button.primary:hover:not(:disabled){background:#124a36}
article button:disabled{opacity:.55;cursor:default}
button:focus-visible{outline:3px solid #276b99;outline-offset:2px}
.tag{display:inline-block;border-radius:999px;background:#e4f2e9;color:#195646;padding:4px 10px;font-size:13px}
.tag.closed{background:#eef0ee;color:#405348}
.actions{display:flex;flex-wrap:wrap;align-items:center;align-content:start;gap:8px;margin:12px 0}
.actions>p{flex:1 0 100%;margin:0}
.metadata-line{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:10px;margin:0;padding:10px 0;border-bottom:1px solid #e1e9e3;font-size:14px}
.metadata-line:last-child{border-bottom:0}
.metadata-line dt{color:#436053}
.metadata-line dd{margin:0;overflow-wrap:anywhere}
.booking-list{list-style:none;padding:0;margin:12px 0}
.booking-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,10ch) auto;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid #e1e9e3}
.booking-row:last-child{border-bottom:0}
.booking-row[aria-current="true"]{background:#edf7f1}
.booking-row strong,.booking-row time{overflow-wrap:anywhere}
.booking-row time{font-size:14px;color:#36574a}
.confirm-box{background:#f3f8f3}
.confirm-box .actions{margin-bottom:0}
.review-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px}
.review-grid section{margin:0!important}
.review-appointment .section-title{font-size:21px}
.review-appointment .appointment-meta{margin:0;color:#36574a;font-size:14px}
.review-appointment .appointment-window{font-size:16px;margin:12px 0 0;font-weight:600}
.review-appointment .appointment-state{margin:12px 0 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.review-price-line{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 0;border-top:1px solid #e1e9e3}
.review-price-line .total-amount{margin:0;text-align:end}
.review-actions{margin-top:16px}
.review-actions .primary{min-width:190px}
.total-amount{font-size:clamp(23px,4vw,33px);font-weight:750;margin:.25rem 0 .5rem;color:#195646}
.total-note{color:#436053;font-size:14px;margin:0}
.alert{border-left:4px solid #926217;background:#fbf5e5;padding:12px 16px}
.booking-result{background:#e9f5ed!important;border-color:#bbd7c7!important}
.booking-result p{margin:0;font-size:14px;color:#36574a}
@media(max-width:640px){
 .review-grid{grid-template-columns:minmax(0,1fr);gap:0;background:#fff;border:1px solid #d7e1da;border-radius:14px;overflow:hidden}
 .review-grid section[aria-label]{border:0;border-radius:0;padding:16px}
 .review-grid section[aria-label]+section[aria-label]{border-top:1px solid #d7e1da}
 .review-price-line{font-size:14px}
 .review-price-line .total-amount{font-size:21px}
 .review-actions .primary{min-height:44px}
 .review-actions .primary{min-width:0;width:100%;order:-1}
 .sidebar{padding:12px 14px}
 .app-main{padding:17px 12px 44px}
 .booking-row{grid-template-columns:minmax(0,1fr) auto;padding:12px}
 .booking-row time{grid-column:1;grid-row:2}
 .booking-row .tag{grid-column:2;grid-row:1;justify-self:end}
 .booking-row button{grid-column:2;grid-row:2}
 .offer-table{padding:5px}
 article th,article td{font-size:13px;padding:8px 4px}
 article button{padding-inline:10px}
}
body[data-directory="true"]{background:white}
body[data-directory="true"] .app-main{max-width:1180px}
.directory-crumb{font-size:13px;color:#36574a;margin:0 0 22px}
.directory-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:center;gap:46px;margin:0 0 44px;padding:32px;background:#f3f8f5;border-radius:16px}
.directory-hero h3{font-size:clamp(28px,4vw,42px);letter-spacing:-.04em;line-height:1.1;margin:0 0 15px}
.directory-hero p{max-width:45ch;margin:0 0 13px}
.directory-hero ul{margin:14px 0;padding-left:22px}
.directory-hero img{display:block;width:100%;height:320px;object-fit:cover;border-radius:12px}
.directory-list-title{font-size:25px;margin:0 0 6px}
.quote-identity .provider-monogram{width:min(124px,100%);height:auto;aspect-ratio:1;font-size:clamp(20px,3.8vw,44px);margin:4px auto;display:grid}
.quote-identity .provider-monogram[data-tone="teal"]{background:#dcefe9;color:#16493d}
.quote-identity .provider-monogram[data-tone="blue"]{background:#e3ebf7;color:#253f66}
.quote-actions-note{font-size:12px;color:#436053;margin:5px 0 0}
.calendar-month{font-size:15px;margin:14px 0 7px}
.calendar-time{display:grid;gap:6px;margin:16px 0 8px;font-size:14px}
.calendar-time select{padding:8px;font:inherit;border:1px solid #86aa99;border-radius:999px;background:white;min-width:0;width:100%}
.request-summary-label{font-size:14px;color:#436053}
@media(max-width:700px){.directory-hero{grid-template-columns:1fr;padding:18px;gap:16px;margin-bottom:26px}.directory-hero img{height:190px}.directory-crumb{margin-bottom:12px}}


body[data-funnel="true"] .sidebar nav{display:none}
body[data-funnel="true"] .sidebar{min-height:68px}
body[data-funnel="true"] .flow-step .flow-inner{padding-block:20px}
body[data-funnel="true"] .flow-progress li{padding-top:12px}
body[data-funnel="true"] .app-main{padding-top:20px}
.brand a{color:inherit;text-decoration:none}
.flow-step .flow-inner{padding-block:13px}
.flow-progress{margin:0}.flow-progress li{font-size:14px}
.directory-hero{padding:0;gap:0;overflow:hidden}
.directory-hero>div{padding:clamp(24px,4vw,52px)}
.directory-hero img{height:clamp(340px,34vw,460px);min-height:0;border-radius:0;object-position:center 44%}
.directory-crumb{display:flex;gap:8px;flex-wrap:wrap}
.directory-crumb a,.service-links a,.inline-link{color:#195646;text-decoration:underline;text-underline-offset:3px}
.directory-section{padding:38px 0;scroll-margin-top:10px}
.directory-section h3{font-size:clamp(25px,3vw,36px);margin:0 0 14px;letter-spacing:-.03em}
.directory-section p{max-width:66ch}
.directory-section .quote-list{grid-template-columns:repeat(2,minmax(0,1fr));margin:22px 0}
.directory-section .quote-card{display:block;min-height:0}
.directory-section h4{margin:12px 0 6px;font-size:18px}
.feature-band{border-radius:18px;background:#eef7f1;padding:32px;margin:16px 0}
.assurance-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;list-style:none;padding:0;margin:16px 0 0}
.assurance-list h4,.assurance-list p{margin:0 0 6px}
@media(max-width:700px){.assurance-list{grid-template-columns:1fr}}
.steps-list,.prep-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;padding:0;list-style:none}
.steps-list>li,.prep-list>li{border:1px solid #d7e1da;border-radius:12px;padding:22px;background:#fff}
.directory-section details{padding:17px 0;border-bottom:1px solid #d7e1da}
.directory-section summary{cursor:pointer;font-weight:700}
.service-links{display:flex;gap:18px;flex-wrap:wrap;margin:0;padding:0;list-style:none}
.directory-footer{border-top:1px solid #d7e1da;margin-top:20px;padding:36px 0;color:#36574a}
.offer-filters{min-height:0;gap:20px}
.offer-filters fieldset{min-width:0;border:0;margin:0;padding:0 0 16px;border-bottom:1px solid #e1e9e3}
.offer-filters legend{margin-bottom:9px;font-weight:700}
.offer-filters fieldset label{display:flex;align-items:center;border:0;padding:4px 0;gap:8px}
.offer-filters fieldset label.range-control{display:grid}
.offer-filters input[type="range"]{width:100%;padding:0;accent-color:#195646}
.offer-filters input[type="checkbox"]{accent-color:#195646}
.filter-pills{display:flex;gap:6px;flex-wrap:wrap}
.filter-pills button[aria-pressed="true"]{background:#ddf0e6;color:#174f3e;outline:1px solid #196449}
.quote-card{min-height:0}
.quote-list>.quote-card{min-height:282px}
.quote-card .provider-meta{display:block;margin-top:12px}
.quote-card details{border-top:1px solid #e1e9e3;padding-top:11px;margin-top:12px}
.quote-card summary{cursor:pointer;color:#195646;font-weight:700;font-size:14px}
.price-chart{display:flex;align-items:end;gap:4px;height:36px;margin:10px 0 6px}
.price-chart span{flex:1;background:#25805c;min-height:1px;border-radius:3px 3px 0 0}
.price-chart span[data-count="0"]{height:2px;background:#d7e1da}
.price-chart span[data-count="1"]{height:14px}
.price-chart span[data-count="2"]{height:23px}
.price-chart span[data-count="3"]{height:30px}
.price-chart span[data-count="4"]{height:36px}
.price-caption{display:block;font-size:12px;color:#436053}
.compare-note{display:grid;gap:5px;font-size:13px;color:#36574a;margin:0}
.quote-card ul{margin:6px 0 13px;padding-left:20px}
.quote-card .quote-summary{background:none;padding:0}
.quote-card .provider-meta{font-size:14px;color:#36574a}
.quote-card .offer-cta{margin-top:10px}
.schedule-title .dismiss{border:0;font-size:25px;line-height:1}
article .calendar-grid button:disabled{border-color:transparent;background:none;color:#6d7a75;opacity:1}
@media(min-width:641px){.booking-row{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,10ch) minmax(0,11ch) auto}}
@media(max-width:700px){.directory-hero img{height:225px;min-height:0}.directory-section{padding:28px 0}.directory-section .quote-list,.steps-list,.prep-list{grid-template-columns:1fr}.feature-band{padding:20px}.quote-card ul{padding-left:15px}.quote-list>.quote-card{min-height:0}}

`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
root.className='app-shell';
const stepBar=el('div',{class:'flow-step',hidden:true});
stepBar.style.display='none';
root.replaceChildren(
 el('aside',{class:'sidebar'},el('div',{class:'brand'},el('h1',{},el('a',{href:'#view=slots'},'Home Repair Slots'))),nav),stepBar,
 el('section',{class:'app-main','aria-label':'Booking workspace'},live,el('div',{class:'detail'},stage)));
let csrf,tools=new Set(),screen='Slots',selectedReservation=null,selectedBooking=null,selectedProvider=null,turn=0;
const msg=t=>{live.textContent=t;};
const can=n=>tools.has('home-repair-slots.'+n);
const field=(label,value)=>el('div',{class:'metadata-line'},el('dt',{},label),el('dd',{},value));
const badge=text=>el('span',{class:'tag'+(['Cancelled','Past appointment'].includes(text)?' closed':'')},text);
const record=(label,fields)=>el('section',{'aria-label':label},el('h3',{class:'section-title'},label),el('dl',{class:'fields'},fields));
const actions=(...children)=>el('div',{class:'actions'},...children);
const button=(label,act,token)=>el('button',{type:'button',onclick:()=>Promise.resolve().then(act).catch(e=>{if(token==null||token===turn)msg(e.message);})},label);
async function request(route,method='GET',payload){
 const r=await fetch(route,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(payload)}:{})});
 const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Request failed'),{code:'http_error'});return d;
}
async function call(name,args={}){
 if(!can(name))throw Object.assign(Error('This operation is not allowed by the current policy.'),{code:'unavailable'});
 const r=await request('/api/call','POST',{name:'home-repair-slots.'+name,arguments:args});
 if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.message||r.status),{code:r.status});
 return r;
}
const end=(token,title,...nodes)=>{if(token===turn){stage.replaceChildren(title,...nodes.filter(node=>node!=null));msg('');}};
function write(area,label,tool,args,version,token,done){
 if(!can(tool))return;
 let sending=false,complete=false,pending;
 const go=button(label,async()=>{
  if(sending||complete||token!==turn||!area.isConnected)return;
  sending=true;pending??={...args,expected_version:version,request_id:crypto.randomUUID()};
  const locks=[...stage.querySelectorAll('button')].filter(x=>!x.disabled||x.dataset.writeLocked==='yes');
  for(const b of locks){b.disabled=true;b.dataset.writeLocked='yes';}
  let uncertain=false;
  try{
   const r=await call(tool,pending);complete=true;
   if(token===turn&&area.isConnected)await done(r);
  }catch(e){
   if(e.code){complete=true;if(token===turn)msg(e.message);}
   else if(token===turn){uncertain=true;go.textContent='Retry '+label;msg('No confirmation received. Retry or refresh to check the booking.');}
  }finally{
   sending=false;
   if(uncertain)go.disabled=false;
   else for(const b of locks){b.disabled=false;delete b.dataset.writeLocked;}
   if(complete)go.disabled=true;
  }
 },token);
 area.append(go);
 return go;
}
const amount=(s,c)=>new Intl.NumberFormat('en',{style:'currency',currency:c.currency,currencyDisplay:'code'}).format(s/100);
const provider=(s,state)=>state.providers.find(x=>x.id===s.provider_id)?.name??'Service provider';
function time(instant,state,format={dateStyle:'medium',timeStyle:'short'}){
 return new Intl.DateTimeFormat('en',{timeZone:state.constraints.timezone,...format}).format(new Date(instant));
}
const providerName=(s,state)=>{
 const name=provider(s,state);const initials=name.split(/\s+/).slice(0,2).map(x=>x[0]).join('');
 return el('span',{class:'provider-name'},el('span',{class:'provider-monogram','aria-hidden':'true'},initials),name);
};
const localDate=(value,state)=>new Intl.DateTimeFormat('sv-SE',{timeZone:state.constraints.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
const readDate=iso=>new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
const dateIcon=()=>el('span',{class:'date-icon','aria-hidden':'true'});
const appointmentTime=(s,state)=>el('time',{datetime:s.start},dateIcon(),windowText(s,state));
const windowText=(s,state)=>time(s.start,state)+' to '+time(s.end,state,{timeStyle:'short'});
const slotFields=(s,state)=>[field('Provider',provider(s,state)),field('Appointment window',appointmentTime(s,state)),field('All-inclusive estimate',amount(s.estimate_minor,state.constraints))];
const historyLabels={confirm_reservation:'Confirmed',reschedule_booking:'Rescheduled',cancel_booking:'Cancelled'};
const providerDescriptions={P1:'Focuses on cabinet alignment and loose hinges. A visit starts with checking how the door sits against the frame.',P2:'Handles everyday cabinet adjustments. Useful when a door rubs, sags or no longer closes flush.'};
const visitDetails={P1:'The provider checks hinge tension, screw seating and alignment, then tests how the door opens and closes.',P2:'The provider checks for rubbing at the cabinet frame and adjusts the hinge or mounting plate as needed.'};
const reviewDescriptions={
 P3:'Adjusts loose door hinges and checks screw seating. Offers a later appointment.',
 P4:'Focuses on door alignment, rubbing and uneven cabinet gaps.',
 P5:'Checks inset hinges and door clearance before making adjustments.',
 P6:'Handles loose mounting plates and misaligned cabinet doors.'
};
const providerDescription=(id)=>providerDescriptions[id]??reviewDescriptions[id]??'Cabinet hinge inspection and adjustment by appointment.';
const providerGroups=(slots)=>{const groups=new Map();for(const s of slots){if(!groups.has(s.provider_id))groups.set(s.provider_id,[]);groups.get(s.provider_id).push(s);}return [...groups.values()];};
const routes={Slots:'slots','Compare providers':'offers','Choose date and time':'availability','Review reservation':'review',Bookings:'bookings','Change or cancel':'manage'};
const currentRoute=()=>{const p=new URLSearchParams(location.hash.slice(1));
 return {view:Object.keys(routes).find(k=>routes[k]===p.get('view'))||'Slots',booking:p.get('booking'),provider:p.get('provider')};};
const locationFor=(view,booking,providerId)=>'#'+new URLSearchParams({view:routes[view],...(booking&&['Bookings','Change or cancel'].includes(view)?{booking}:{}),...(providerId&&view==='Choose date and time'?{provider:providerId}:{})});
const navigate=(view,outcome,booking=selectedBooking,providerId=selectedProvider)=>{
 const url=locationFor(view,booking,providerId);
 const entry=view==='Choose date and time'?{availabilityReturn:screen==='Slots'?location.hash||'#view=slots':'#view=offers'}:null;
 if(location.hash!==url) history.pushState(entry,'',url);
 selectedBooking=booking;selectedProvider=providerId;return show(view,outcome);
};
const restore=()=>{const {view,booking,provider}=currentRoute();selectedBooking=booking;selectedProvider=provider;selectedReservation=null;return show(view);};
const saved=(next,label)=>navigate(next,label);
const closeAvailability=()=>{
 const origin=history.state?.availabilityReturn;
 if(origin==='#view=slots'||origin?.startsWith('#view=slots&section=')){
  history.replaceState(null,'',origin);return restore();
 }
 return navigate('Compare providers');
};
async function show(next=screen,outcome){
 screen=next;const token=++turn;
 for(const b of nav.querySelectorAll('[data-screen]')){
  if(b.dataset.screen===next)b.setAttribute('aria-current','page');
  else b.removeAttribute('aria-current');
 }
 const offerFlow=next==='Compare providers'||next==='Choose date and time';
 document.body.dataset.funnel=String(offerFlow);
 stepBar.hidden=!offerFlow;stepBar.style.display=offerFlow?'block':'none';
 if(offerFlow){
  stepBar.replaceChildren(el('div',{class:'flow-inner'},el('ol',{class:'flow-progress','aria-label':'Appointment progress'},
   ['1. Repair details','2. Browse providers & prices','3. Choose date & time'].map((label,i)=>el('li',i===(next==='Choose date and time'?2:1)?{'aria-current':'step'}:{},label)))));
 }
 document.body.dataset.directory=String(next==='Slots');
 stage.replaceChildren();msg('Loading…');
 const title=el('h2',{},next);
 try{
  const state=await call('list_slots');if(token!==turn)return;
  count.textContent=String(state.booking_ids.length);
  const day=d=>new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  const notice=el('p',{class:'muted'},day(state.constraints.from_date)+' – '+day(state.constraints.through_date)+' · Budget '+amount(state.constraints.budget_minor,state.constraints));
  if(next==='Slots'){
   selectedReservation=state.reservation_id;
   const rows=state.slots.map(s=>{
    const bar=actions();
    const pick=write(bar,'Select appointment','select_slot',{slot_id:s.id},state.version,token,r=>{
     selectedReservation=r.reservation.id;return saved('Review reservation','Temporary preview saved. This slot is not held.');
    });
    if(pick){pick.dataset.testid='Select '+s.id;pick.setAttribute('aria-label','Select '+provider(s,state)+', '+windowText(s,state)+', '+amount(s.estimate_minor,state.constraints));}
    return el('li',{class:'offer-card'},el('h3',{class:'section-title'},providerName(s,state)),appointmentTime(s,state),el('p',{class:'offer-amount'},amount(s.estimate_minor,state.constraints)),bar);
   });
   const openQuotes=()=>navigate('Compare providers');
   const compare=button('Book now',openQuotes,token);compare.classList.add('primary');
   const fullList=button('See all available providers',openQuotes,token);
   const jump=(label,id)=>el('a',{href:'#view=slots&section='+id,onclick:event=>{
    event.preventDefault();const href='#view=slots&section='+id;
    if(location.hash!==href)history.pushState(null,'',href);
    document.getElementById(id)?.scrollIntoView();
   }},label);
   const titleService=el('h2',{id:'home-repairs'},'Home repairs');
   const crumbs=el('nav',{class:'directory-crumb','aria-label':'Breadcrumb'},
    jump('Home','home-repairs'),el('span',{'aria-hidden':'true'},'/'),
    jump('Services','available-appointments'),el('span',{'aria-hidden':'true'},'/'),
    el('span',{'aria-current':'page'},'Home repairs'));
   const service=el('div',{class:'directory-hero'},
    el('div',{},el('p',{class:'request-summary-label'},'Cabinets & fittings'),
     el('h3',{},'Book a home repair'),el('p',{},'Get a cabinet door closing properly again. Compare nearby repair appointments and see the full estimate before you choose.'),
     el('p',{},'Upfront estimates · Choose a time that works for you'),compare),
    el('img',{src:'/cabinet-repair-hero.jpg',alt:'A repair worker adjusting a cabinet hinge',width:'960',height:'720'}));
   const feature=providerGroups(state.slots).map(g=>{
    const id=g[0].provider_id;
    return el('li',{class:'quote-card'},providerName(g[0],state),el('h4',{},g.length===1?'1 appointment available':g.length+' appointments available'),
     el('p',{},providerDescription(id)),el('strong',{},'From '+amount(Math.min(...g.map(s=>s.estimate_minor)),state.constraints)),
     actions(button('View availability',()=>navigate('Choose date and time',undefined,null,id),token)));
   });
   const block=(id,heading,...children)=>el('section',{id,class:'directory-section'},el('h3',{},heading),...children);
   const tiles=(cls,items)=>el('ul',{class:cls},items.map(([h,t])=>el('li',{},el('h4',{},h),el('p',{},t))));
   const featured=block('featured-providers','Featured repair providers',el('p',{},'Compare specialties and appointment windows for your request.'),
    ...(feature.length?[el('ul',{class:'quote-list','aria-label':'Featured providers'},feature),fullList]:[el('p',{},'No providers have a matching appointment right now.')]));
   const assurance=el('section',{class:'feature-band'},el('h3',{},'Know what you’re booking'),tiles('assurance-list',[
    ['Clear estimates','See the total price for each appointment window.'],
    ['Choose your provider','Compare what’s included and pick a time that works.'],
    ['Manage your appointment','View, reschedule or cancel an eligible visit from Bookings.']
   ]));
   const faq=block('repair-questions','Frequently asked questions',...[
    ['What repairs can I book here?','Cabinet door alignment and hinge adjustment are available through this booking flow.'],
    ['What does the estimate include?','The displayed estimate covers the appointment shown. Review the total before confirming.'],
    ['Does previewing an appointment hold it?','No. An appointment is secured only when you confirm it and see it in Bookings.'],
    ['Can I move or cancel an appointment?','Yes, open the booking before its start time, then choose Change or cancel.']
   ].map(([q,a])=>el('details',{},el('summary',{},q),el('p',{},a))));
   const how=block('booking-guide','How it works',tiles('steps-list',[
    ['1. Compare providers','Browse current providers and total estimates for your repair.'],
    ['2. Pick an appointment','Choose a date and start time, then review the details.'],
    ['3. Confirm your booking','Once confirmed, view or manage your appointment from Bookings.']
   ]));
   const prep=block('prepare-repair','Before your appointment',tiles('prep-list',[
    ['Clear the work area','Move items out of the cabinet and leave room for the door to swing.'],
    ['Check which door needs help','Note where it rubs or where a hinge is loose.'],
    ['Plan for the time window','Check the appointment in Bookings if your availability changes.']
   ]));
   const footer=el('footer',{class:'directory-footer'},el('strong',{},'Home Repair Slots'),
    el('ul',{class:'service-links'},[['Providers','featured-providers'],['Booking guide','booking-guide'],['Repair questions','repair-questions'],['Prepare for the visit','prepare-repair']].map(([l,id])=>el('li',{},jump(l,id)))));
   end(token,titleService,crumbs,service,featured,assurance,faq,how,prep,
    block('available-appointments','Available home repair appointments',notice,
     rows.length?el('ul',{class:'offer-grid','aria-label':'Available appointment offers'},rows):el('p',{},'No suitable available slots within the requested dates and budget.')),footer);
   const section=new URLSearchParams(location.hash.slice(1)).get('section');
   if(section)document.getElementById(section)?.scrollIntoView();
  }else if(offerFlow){
   const list=el('ul',{class:'quote-list','aria-label':'Provider prices'});
   const options=[...new Set(state.slots.map(s=>localDate(s.start,state)))].sort();
   const dayFilter=el('select',{'aria-label':'Appointment date'},el('option',{value:''},'Any date'),options.map(d=>el('option',{value:d},readDate(d))));
   let dateMode='any';const pills=el('div',{class:'filter-pills'}),dateButtons=[];
   const firstDay=state.constraints.from_date;
   const changes=[['any','Any date'],['first','First day'],['three','First 3 days'],['custom','Choose date']];
   const shifts=[['am','Morning (before 12 pm)'],['pm','Afternoon (12–5 pm)'],['eve','Evening (from 5 pm)']].map(([value,label])=>{
    const control=el('input',{type:'checkbox',value});return [control,label];
   });
   const maxPrice=state.constraints.budget_minor/100;
   const counts=Array(12).fill(0);for(const slot of state.slots)counts[Math.min(11,Math.floor(slot.estimate_minor*12/Math.max(1,state.constraints.budget_minor)))]++;
   const chart=el('div',{class:'price-chart','aria-hidden':'true'},counts.map(count=>el('span',{'data-count':Math.min(4,count)})));
   const offered=state.slots.map(x=>x.estimate_minor);
   const minBudget=el('input',{type:'range',min:'0',max:maxPrice,step:'0.01',value:'0','aria-label':'Minimum price'});
   const budget=el('input',{type:'range',min:'0',max:maxPrice,step:'0.01',value:maxPrice,'aria-label':'Maximum price'});
   const priceReadout=el('output',{'aria-label':'Selected price range'});
   const sort=el('select',{'aria-label':'Sort quotes'},el('option',{value:'provider'},'By provider'),el('option',{value:'price'},'Lowest price'),el('option',{value:'time'},'Earliest time'));
   const render=()=>{
    const low=Math.round(Number(minBudget.value)*100),limit=Math.round(Number(budget.value)*100);
    priceReadout.textContent=amount(low,state.constraints)+' – '+amount(limit,state.constraints);
    for(const [id,b] of dateButtons)b.setAttribute('aria-pressed',String(dateMode===id));
    dayFilter.hidden=dateMode!=='custom';
    const active=new Set(shifts.map(([box])=>box).filter(x=>x.checked).map(x=>x.value));
    const matches=state.slots.filter(s=>{
     const date=localDate(s.start,state),offset=(Date.parse(date)-Date.parse(firstDay))/86400000;
     const dateMatches=dateMode==='first'?date===firstDay:dateMode==='three'?offset>=0&&offset<3:dateMode==='custom'&&dayFilter.value?date===dayFilter.value:true;
     return dateMatches&&s.estimate_minor>=low&&s.estimate_minor<=limit&&(!active.size||active.has((hour=>hour<12?'am':hour<17?'pm':'eve')(Number(time(s.start,state,{hour:'numeric',hourCycle:'h23'})))));
    }).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    const best=g=>Math.min(...g.map(s=>s.estimate_minor));
    const groups=providerGroups(matches).sort((a,b)=>sort.value==='price'?best(a)-best(b):sort.value==='time'?Date.parse(a[0].start)-Date.parse(b[0].start):a[0].provider_id.localeCompare(b[0].provider_id));
    const quotes=groups.map(g=>{
     const s=g[0],pick=button('View availability',()=>navigate('Choose date and time',undefined,null,s.provider_id),token);pick.classList.add('primary','offer-cta');
     return el('li',{class:'quote-card'},
      el('div',{class:'quote-identity'},el('span',{class:'provider-monogram','data-tone':s.provider_id.charCodeAt(s.provider_id.length-1)%2?'teal':'blue','aria-hidden':'true'},provider(s,state).split(/\s+/).slice(0,2).map(w=>w[0]).join(''))),
      el('div',{class:'quote-information'},
       el('div',{class:'quote-title'},el('h3',{class:'section-title'},provider(s,state)),
        el('strong',{class:'quote-price'},(g.length>1?'From ':'')+amount(best(g),state.constraints))),
       el('p',{class:'quote-summary'},providerDescription(s.provider_id)),el('strong',{class:'provider-meta'},'Available appointment windows'),
       el('ul',{},g.map(x=>el('li',{},appointmentTime(x,state),' · ',amount(x.estimate_minor,state.constraints)))),
       el('details',{},el('summary',{},'What’s included'),el('p',{},visitDetails[s.provider_id]??'The provider inspects the hinge and reviews adjustment options.')),pick));
    });
    list.replaceChildren(...(quotes.length?quotes:[el('li',{},'No appointments match these filters.')]));
   };
   for(const [mode,label] of changes){const b=button(label,()=>{dateMode=mode;render();},token);dateButtons.push([mode,b]);pills.append(b);}
   for(const [control] of shifts)control.addEventListener('change',render);
   for(const control of [dayFilter,sort])control.addEventListener('change',render);
   minBudget.addEventListener('input',()=>{if(+minBudget.value>+budget.value)budget.value=minBudget.value;render();});
   budget.addEventListener('input',()=>{if(+budget.value<+minBudget.value)minBudget.value=budget.value;render();});
   render();
   end(token,el('h2',{},'Compare providers'),notice,el('div',{class:'offer-sort'},el('label',{},'Sort by ',sort)),el('div',{class:'offer-browser'},
    el('aside',{class:'offer-filters','aria-label':'Filter offers'},
     el('fieldset',{class:'date-facet'},el('legend',{},'Appointment date'),pills,dayFilter),
     el('fieldset',{class:'time-facet'},el('legend',{},'Time of day'),shifts.map(([control,label])=>el('label',{},control,label))),
     el('fieldset',{class:'price-facet'},el('legend',{},'Appointment price'),
      ...(offered.length?[chart,el('small',{class:'price-caption'},'Available estimates: '+amount(Math.min(...offered),state.constraints)+' to '+amount(Math.max(...offered),state.constraints))]:[]),priceReadout,
      el('label',{class:'range-control'},'Minimum',minBudget),el('label',{class:'range-control'},'Maximum',budget)),
     el('p',{class:'compare-note'},el('strong',{},'Flexible about time?'),'Leave all time boxes unselected to see every available window.')),list));
   if(next==='Compare providers')return;
   const slots=state.slots.filter(s=>s.provider_id===selectedProvider).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
   const back=button('×',closeAvailability,token);back.setAttribute('aria-label','Close availability');
   if(!slots.length){stage.prepend(el('p',{role:'status'},'No available appointments for this provider.'));return;}
   const days=new Map();
   for(const slot of slots){const d=localDate(slot.start,state);if(!days.has(d))days.set(d,[]);days.get(d).push(slot);}
   let day=[...days.keys()][0],chosen=slots[0];
   const grid=el('div',{class:'calendar-grid','aria-label':'Appointment dates'}),requestPanel=el('section',{class:'request-panel','aria-label':'Selected time'});
   const start=new Date(day+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-start.getUTCDay());
   const dayButtons=[], timePicker=el('div',{});
   const month=el('p',{class:'calendar-month'},new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z')));
   const selectDay=d=>{day=d;chosen=days.get(d)[0];renderAvailability();};
   for(const heading of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(el('span',{class:'calendar-heading'},heading));
   const span=Math.max(14,Math.min(35,(Math.ceil((Date.parse([...days.keys()].at(-1)+'T12:00:00Z')-Number(start))/86400000/7)+1)*7));
   for(let i=0;i<span;i++){
    const date=new Date(+start+i*86400000).toISOString().slice(0,10);
    const btn=button(String(Number(date.slice(-2))),()=>selectDay(date),token);
    btn.disabled=!days.has(date);btn.setAttribute('aria-label',readDate(date));grid.append(btn);dayButtons.push([btn,date]);
   }
   const renderAvailability=()=>{
    for(const [btn,date] of dayButtons)btn.setAttribute('aria-pressed',String(date===day));
    const times=el('select',{'aria-label':'Appointment start time'},days.get(day).map(slot=>el('option',{value:slot.id},time(slot.start,state,{timeStyle:'short'}))));
    times.value=chosen.id;times.addEventListener('change',()=>{chosen=days.get(day).find(s=>s.id===times.value);renderAvailability();});
    const bar=actions();
    write(bar,'Continue to review','select_slot',{slot_id:chosen.id},state.version,token,r=>{
     selectedReservation=r.reservation.id;return saved('Review reservation','Temporary preview saved. This slot is not held.');
    })?.classList.add('primary');
    timePicker.replaceChildren(el('label',{class:'calendar-time'},'Start time',times));
    requestPanel.replaceChildren(el('strong',{class:'request-summary-label'},'Selected appointment'),el('p',{},appointmentTime(chosen,state)),
     el('strong',{},amount(chosen.estimate_minor,state.constraints)),el('p',{class:'provider-meta'},'The estimate is for this appointment window.'),bar);
   };
   renderAvailability();
   const dialog=el('dialog',{class:'schedule-modal','aria-labelledby':'appointment-picker-title'},
    el('div',{class:'schedule-title'},el('h2',{id:'appointment-picker-title'},'Choose date and time'),back),
    el('div',{class:'schedule-layout'},
     el('section',{class:'calendar-panel','aria-label':'Provider availability'},el('h3',{class:'section-title'},providerName(slots[0],state)),month,grid,timePicker),requestPanel));
   dialog.addEventListener('cancel',event=>{event.preventDefault();closeAvailability();});
   back.classList.add('dismiss');stage.append(dialog);dialog.showModal();
  }else if(next==='Review reservation'){
   selectedReservation=state.reservation_id||selectedReservation;
   if(!selectedReservation){end(token,title,notice,el('p',{},'No temporary reservation. Choose a suitable slot first.'));return;}
   const r=await call('get_reservation',{reservation_id:selectedReservation});if(token!==turn)return;
   const bar=actions(),status=r.reservation.status;
   const reviewStatus={open:'Ready to book',invalidated:'Slot unavailable',confirmed:'Booked',discarded:'Discarded'}[status]??'Appointment preview';
   bar.classList.add('review-actions');
   if(status==='open')write(bar,'Confirm reservation','confirm_reservation',{reservation_id:selectedReservation},r.version,token,c=>{
    selectedBooking=c.booking.id;return saved('Bookings','Appointment scheduled');
   })?.classList.add('primary');
   if(['open','invalidated'].includes(status))write(bar,'Discard reservation','discard_reservation',{reservation_id:selectedReservation},r.version,token,()=>{
    return saved('Review reservation','Reservation discarded. No booking created.');
   });
   bar.append(button('Back to available slots',()=>navigate('Slots'),token));
   const review=el('div',{class:'review-grid'},
    el('section',{class:'review-appointment','aria-label':'Appointment details'},
     el('h3',{class:'section-title'},provider(r.slot,state)),
     el('p',{class:'appointment-window'},windowText(r.slot,state)),
     el('p',{class:'appointment-state'},badge(reviewStatus))),
    el('section',{'aria-label':'Price details'},el('h3',{class:'section-title'},'Price details'),
     el('div',{class:'review-price-line'},el('strong',{},'Total estimate'),
      el('p',{class:'total-amount'},amount(r.slot.estimate_minor,state.constraints))),
     el('p',{class:'total-note'},'All-inclusive estimate.')));
   end(token,title,notice,review,
    status==='invalidated'?el('p',{class:'alert'},'This slot was taken before confirmation. Check alternatives or discard the reservation.'):null,bar);
  }else{
   if(!state.booking_ids.includes(selectedBooking))selectedBooking=null;
   const displayStatus=x=>x.booking.status==='confirmed'?(x.manageable?'Confirmed':'Past appointment'):'Cancelled';
   const rows=state.bookings.slice().sort((a,b)=>Number(b.manageable)-Number(a.manageable)||Date.parse(b.slot.start)-Date.parse(a.slot.start));
   const links=rows.length?el('ul',{class:'booking-list','aria-label':'Your bookings'},rows.map(x=>{
    const id=x.booking.id;
    const open=button('Details',()=>navigate('Bookings',undefined,id),token);
    open.dataset.testid='Open '+id;open.setAttribute('aria-label','Appointment with '+provider(x.slot,state)+', '+windowText(x.slot,state));
    return el('li',{class:'booking-row',...(id===selectedBooking?{'aria-current':'true'}:{})},
     el('strong',{},providerName(x.slot,state)),appointmentTime(x.slot,state),
     badge(displayStatus(x)),el('span',{class:'booking-price'},amount(x.slot.estimate_minor,state.constraints)),open);
   })):el('p',{},'No bookings yet.');
   if(!selectedBooking){end(token,title,notice,links,rows.length?el('p',{},'Choose a booking to view details.'):null);return;}
   const r=await call('get_booking',{booking_id:selectedBooking});if(token!==turn)return;
   const info=record('Appointment with '+provider(r.slot,state),[field('Status',badge(displayStatus(r))),...slotFields(r.slot,state)]);
   const timeline=r.history.length?record('Booking activity',r.history.map(h=>field(historyLabels[h.operation],el('time',{datetime:h.at},time(h.at,state))))):null;
   const bar=actions(), management=el('div',{},bar);
   if(next==='Bookings'&&r.manageable&&(can('reschedule_booking')||can('cancel_booking'))){
    const manage=button('Change or cancel',()=>navigate('Change or cancel'),token);manage.dataset.testid='Change or cancel '+r.booking.id;bar.append(manage);
   }else if(next==='Change or cancel'&&r.manageable){
    if(can('reschedule_booking')){
     bar.append(el('p',{},'Changing a booking releases the old slot only if the new slot is acquired.'));
     for(const s of state.slots){
      const reschedule=button('Choose '+windowText(s,state)+' · '+amount(s.estimate_minor,state.constraints),()=>{
       const confirm=actions(button('Keep existing booking',()=>show('Change or cancel'),token));
       const submit=write(confirm,'Confirm reschedule','reschedule_booking',{booking_id:r.booking.id,slot_id:s.id},r.version,token,()=>saved('Bookings','Appointment rescheduled.'));
       submit.classList.add('primary');
       management.replaceChildren(el('div',{class:'confirm-box'},record('Proposed new appointment',slotFields(s,state)),confirm));
      },token);reschedule.dataset.testid='Reschedule to '+s.id;bar.append(reschedule);
     }
    }
    if(can('cancel_booking'))bar.append(button('Cancel booking',()=>{
     const confirm=actions(button('Keep booking',()=>show('Change or cancel'),token));
     write(confirm,'Confirm cancellation','cancel_booking',{booking_id:r.booking.id},r.version,token,()=>saved('Bookings','Appointment cancelled.'));
     management.replaceChildren(el('div',{class:'confirm-box'},el('h3',{class:'section-title'},'Cancel this appointment?'),el('p',{},'Your appointment with '+provider(r.slot,state)+' will be cancelled.'),confirm));
    },token));
   }
   const past=r.booking.status==='confirmed'&&!r.manageable?el('p',{},'This appointment has already started. The record is available to view, but cannot be changed or cancelled.'):null;
   const confirmed=next==='Bookings'&&outcome==='Appointment scheduled'?
    el('section',{class:'booking-result','aria-label':'Appointment scheduled'},el('h3',{class:'section-title'},'Appointment scheduled'),
     el('p',{},provider(r.slot,state)+' · '+windowText(r.slot,state))):null;
   end(token,title,notice,confirmed,links,info,past,timeline,management);
  }
  if(token===turn&&outcome)msg(outcome);
 }catch(e){if(token===turn){stage.replaceChildren(title);msg(e.message);}}
}
async function init(){
 const access=new URLSearchParams(location.hash.slice(1)).get('access');
 if(access){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token:access}));}
 else ({csrf}=await request('/session'));
 tools=new Set((await request('/api/tools')).tools.map(t=>t.name));
 nav.replaceChildren(...['Slots','Compare providers','Review reservation','Bookings','Change or cancel'].map(n=>{
  const b=button(n,()=>navigate(n));b.dataset.screen=n;if(n==='Bookings')b.append(count);return b;
 }),button('Refresh',()=>show()));
 if(!location.hash)history.replaceState(null,'',locationFor('Slots'));
 addEventListener('hashchange',restore);
 await restore();
}
init().catch(e=>msg(e.message));

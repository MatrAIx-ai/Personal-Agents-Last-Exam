// Lungelot member portal: App-owned phone pages (designed for 390 x 844) on the shared Web Host. Every control calls the
// lungelot.* tools an agent would, over the Host's fixed Agent MCP connection and under the same policy; Infra operations
// have no route here. The pages show what the reads return and the refusals the App gives: the browser computes no dates,
// amounts or rules. A write carries the version read when its page opened (or was reloaded in the page), so a change made
// elsewhere shows a conflict instead of an overwrite, and an unchanged form reuses its request ID after a lost response.
// The in-page Reload re-reads every view but keeps an open quote and its quote_id; a browser reload starts the page afresh.
// The fragment names the page (#page=<route_id>&view=plans&id=<object_id>), so reload, back, forward and a direct visit
// return the same page; a route this version does not serve opens Membership. Text is set as text only.
const T='lungelot.';
const ROUTES=['membership','billing','freeze','cancel'];
const TABS=[['membership','Membership'],['billing','Billing'],['freeze','Freeze'],['cancel','Cancel']];
const MENU=[['membership',null,'Membership and agreement','id'],['membership','plans','Compare plans','swap'],['billing',null,'Billing and receipts','receipt'],
 ['freeze',null,'Freeze your membership','snow'],['cancel',null,'Cancel your membership','exit']];
const PAGE_TITLE={overview:'Membership and agreement',plans:'Compare plans',billing:'Billing and receipts',freeze:'Freeze your membership',cancel:'Cancel your membership'};
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MON=MONTHS.map(m=>m.slice(0,3));
const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const DAY_KEYS=[['mon','Monday'],['tue','Tuesday'],['wed','Wednesday'],['thu','Thursday'],['fri','Friday'],['sat','Saturday'],['sun','Sunday']];
const STATE={active:['Active','good'],frozen:['Frozen','cool'],past_due:['Past due','bad'],pending_cancellation:['Cancellation pending','warn'],cancelled:['Cancelled','muted']};
const CHARGE_STATE={paid:['Paid','good'],declined:['Declined','bad'],collected:['Collected','good']};
const FREEZE_STATE={scheduled:['Scheduled','cool'],active:['Frozen now','cool'],completed:['Completed','muted'],cancelled:['Cancelled','muted'],ended_early:['Ended early','muted']};
const CXL_STATE={pending:['Pending','warn'],effective:['Ended','muted'],reversed:['Reversed','muted']};
const NOTE_STATE={on_file:'On file, waiting for the club',approved:'Approved by the club',rejected:'Rejected by the club'};
const CHARGE_KIND={dues:'Monthly dues',annual_fee:'Annual fee',freeze_fee:'Freeze fee',upgrade:'Plan upgrade (prorated)',addon:'Household add-on (prorated)',freeze_end:'Dues after ending a freeze early'};
const UPCOMING_KIND={dues:'Monthly dues',annual_fee:'Annual fee',freeze_fee:'Freeze fee',price_change:'Price change',plan_change:'Plan change',cancellation:'Membership ends'};
const ALERT_TONE={past_due:'bad',suspended:'bad',cancellation_pending:'warn',freeze_scheduled:'cool',price_change:'info',pt_expiring:'info'};
const ALERT_HEAD={past_due:'Payment past due',suspended:'Check-ins on hold',cancellation_pending:'Cancellation pending',freeze_scheduled:'Freeze scheduled',
 price_change:'Price change notice',pt_expiring:'Personal training sessions expiring'};
const CHANGE_TEXT={'plan.upgraded':'Plan upgraded','plan.downgrade_scheduled':'Switch to Home Club scheduled','plan.change_withdrawn':'Scheduled change withdrawn',
 'household.added':'Household add-on added','household.removal_scheduled':'Add-on removal scheduled','billing.paid':'Payment made','card.default_changed':'Default card changed',
 'charge.paid':'Charge paid','charge.declined':'Charge declined','charge.collected':'Declined charge collected','freeze.requested':'Freeze requested',
 'freeze.cancelled':'Freeze cancelled','freeze.ended_early':'Freeze ended early','freeze.note_approved':'Provider note approved','freeze.note_rejected':'Provider note rejected',
 'cancellation.requested':'Cancellation requested','cancellation.reversed':'Cancellation reversed','cancellation.processed':'Cancellation letter processed',
 'pass.issued':'Guest pass issued','pass.cancelled':'Guest pass cancelled','pass.used':'Guest pass used','pass.refused':'Guest visit refused',
 'checkin.admitted':'Checked in','checkin.refused':'Check-in refused','pt_session.booked':'Training session booked','pt_session.cancelled':'Training session cancelled',
 'pt_session.late_cancelled':'Training session cancelled late','pt_session.cancelled_by_trainer':'Training session cancelled by the trainer',
 'price.noticed':'Price change noticed','hours.changed':'Club hours changed','hours.closure':'Club closure','rule.price_effective':'New price in effect',
 'rule.promotion_end':'Promotion ended','rule.plan_change_effective':'Plan change took effect','rule.addon_removal_effective':'Add-on removal took effect',
 'rule.freeze_complete':'Freeze completed','rule.freeze_start':'Freeze started','rule.cancellation_effective':'Cancellation took effect',
 'rule.past_due_suspension':'Check-ins put on hold','rule.pass_expire':'Guest pass expired','rule.pt_session_complete':'Training session completed',
 'rule.pt_package_expire':'Training package expired'};
// A short heading over the App's own explanation; the code and the verbatim message stay in data-code and data-message.
const HEAD={quote_stale:'The quote changed',same_plan:'You are already on this plan',change_pending:'A change is already scheduled',
 cancellation_pending:'A cancellation is pending',not_in_good_standing:'Your account is past due',membership_frozen:'Your membership is frozen',
 payment_declined:'The card was declined',payment_method_expired:'This card has expired',amount_mismatch:'The amount does not match what is due',
 nothing_due:'Nothing is due',already_default:'This is already your default card',deadline_passed:'Too late for that start date',
 invalid_length:'That length is not allowed',yearly_cap_reached:'No frozen cycles left for that year',overlaps_freeze:'This overlaps another freeze',
 note_required:'A provider note is needed',attachment_invalid:'The note could not be accepted',attachment_limit:'Too many notes on file',
 not_active:'This freeze cannot be ended',online_cancellation_not_available:'This agreement is cancelled in person or by mail',
 already_pending:'A cancellation is already pending',not_pending:'Nothing left to undo',already_effective:'The cancellation has taken effect',
 receipt_not_available:'No receipt for this charge',not_found:'Not found',invalid_arguments:'Check the details',plan_not_eligible:'Not available on this plan',
 permission_denied:'Not allowed here',session_ended:'Your session has ended',request_refused:'Reload the page',request_failed:'No answer from Lungelot'};
const QUIET={request_failed:'The connection dropped before Lungelot answered. Try again: a repeat is never applied twice.',
 session_ended:'Open the access link again to continue. Nothing was changed.',permission_denied:'This session cannot do that. Nothing was changed.',
 request_refused:'The page could not send that request. Reload the page and try again; nothing was changed.'};
const HOST_REFUSAL=[[/^(Access link required|Open the access link printed by the Host)$/,'session_ended'],[/^Business operation not permitted$/,'permission_denied'],
 [/^(Invalid request token|Origin not allowed|Same-origin JSON required|Invalid Host)$/,'request_refused']];

// ---- DOM: text is always set as text ----
function h(tag,attrs,...children){
 const n=document.createElement(tag);
 for(const [k,v] of Object.entries(attrs||{})){
  if(v===false||v==null)continue;
  if(k==='class')n.className=v;
  else if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2),v);
  else if(['checked','value','disabled','hidden','selected'].includes(k))n[k]=v;
  else n.setAttribute(k,v===true?'':String(v));
 }
 for(const c of children.flat(Infinity))if(c!=null&&c!==false)n.append(c instanceof Node?c:document.createTextNode(String(c)));
 return n;
}
const icon=(name,cls)=>h('span',{class:'lg-ic'+(cls?' '+cls:''),'data-ic':name,'aria-hidden':'true'});
const pill=([text,tone],attrs)=>h('span',{class:'lg-pill lg-'+tone,...(attrs||{})},text);
const btn=(label,action,onclick,cls='lg-btn',attrs={})=>h('button',{type:'button',class:cls,'data-action':action,disabled:busy||attrs.disabled,onclick,...attrs},label);
const row=(label,value,attrs)=>h('div',{class:'lg-row',...(attrs||{})},h('span',{class:'lg-row-label'},label),h('span',{class:'lg-row-value'},value));
const section=(title,attrs,...children)=>h('section',{class:'lg-section',...(attrs||{})},title?h('h2',{class:'lg-h2'},title):null,...children);
const card=(attrs,...children)=>h('div',{class:'lg-card',...(attrs||{})},...children);
const small=(text,attrs)=>h('p',{class:'lg-small',...(attrs||{})},text);
const initials=name=>String(name||'?').split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();

// ---- dates, times and money from their numeric parts (the App's local times carry their offset) ----
const ymd=s=>String(s||'').slice(0,10).split('-').map(Number);
const longDate=s=>{if(!s)return '—';const [y,m,d]=ymd(s);return MONTHS[m-1]+' '+d+', '+y;};
const shortDate=s=>{if(!s)return '—';const [,m,d]=ymd(s);return MON[m-1]+' '+d;};
const shortYear=s=>{if(!s)return '—';const [y,m,d]=ymd(s);return MON[m-1]+' '+d+', '+y;};
const monthDay=s=>{const [,m,d]=ymd(s);return MONTHS[m-1]+' '+d;};
const monthYear=s=>{const [y,m]=ymd(s);return MONTHS[m-1]+' '+y;};
const weekday=s=>{const [y,m,d]=ymd(s);return WEEKDAYS[new Date(Date.UTC(y,m-1,d)).getUTCDay()];};
const wall=hhmm=>{if(!hhmm)return '';const [H,Mi]=hhmm.split(':').map(Number);return ((H+11)%12+1)+':'+String(Mi).padStart(2,'0')+' '+(H<12?'AM':'PM');};
const clock=iso=>wall(String(iso||'').slice(11,16));
const stamp=iso=>iso?shortYear(iso)+', '+clock(iso):'—';
const expiry=ym=>{const [y,m]=String(ym||'').split('-');return m+'/'+y;};
const money=c=>c==null?'—':(c<0?'−$':'$')+(Math.abs(c)/100).toFixed(2);
const plural=(n,one,many)=>n+' '+(n===1?one:(many||one+'s'));
const joinAnd=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list[list.length-1];
const first=name=>String(name||'').split(' ')[0];
const today=()=>String(P.asOf||'').slice(0,10);
const sameVersion=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.revision===b.revision;
const oldest=list=>list.filter(Boolean).map(r=>r.version).filter(Boolean).reduce((a,v)=>!a||v.epoch<a.epoch||(v.epoch===a.epoch&&v.revision<a.revision)?v:a,null);
// Names for the IDs a message may carry: members, clubs, cards and plans learned from the reads.
const NAMES=new Map();
function learn(d){
 const a=d&&d.account;
 if(a){NAMES.set(a.profile.member_id,a.profile.name);for(const x of a.household||[])NAMES.set(x.member_id,x.name);for(const c of a.cards||[])NAMES.set(c.method_id,c.label);
  NAMES.set(a.membership.home_club.club_id,a.membership.home_club.name);}
 for(const c of CLUBS||[])NAMES.set(c.club_id,c.name);
 for(const p of (d&&d.agreement&&d.agreement.plans)||[])NAMES.set(p.plan_id,p.name);
}
function plain(text){
 return String(text||'').replace(/\b(?:mbr|club|pm)-[a-z0-9-]+\b/g,id=>NAMES.get(id)||id).replace(/\b(home_club|all_clubs)\b/g,id=>NAMES.get(id)||id)
  .replace(/ of package ptp-[a-z0-9-]+/g,'').replace(/\b(?:cancellation|freeze|charge|plan change|pass|session|package|receipt|payment) (?:cxl|frz|chg|pc|gp|pts|ptp|rcp|pay)-[a-z0-9-]+(?:,\s*)?/g,'')
  .replace(/:\s*(?:cxl|frz|chg|pc|gp|pts|ptp|pcn|rcp|pay|ntc|hrs|ann)-[a-z0-9-]+/g,'').replace(/\s*\b(?:cxl|frz|chg|pc|gp|pts|ptp|pcn|rcp|pay|ntc|hrs|ann)-[a-z0-9-]+\b/g,'')
  .replace(/\(\s*\)/g,'').replace(/\(\s*,\s*/g,'(').replace(/\s+([,.;)])/g,'$1').replace(/ {2,}/g,' ').replace(/\s*\((?:pcn|chg|frz|cxl|ptp|pts|rcp|pay|gp|pc|hrs|ann|ntc)-[a-z0-9-]+\)/g,'');
}
const ordinal=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');
const noticeTitle=t=>String(t||'').replace(/^Lungelot:\s*/,'').replace(/^./,c=>c.toUpperCase());

// ---- the Host connection ----
let CSRF='',TOOLS=null,CLUBS=null,MEDIA=null,busy=false;
class Refusal extends Error{constructor(code,message,version){super(message);this.code=code;this.version=version||null;}}
async function http(url,method='GET',body){
 let r,out;
 try{r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':CSRF}:{},body:method==='POST'?JSON.stringify(body):undefined});}
 catch{throw new Refusal('request_failed',QUIET.request_failed);}
 try{out=await r.json();}catch{throw new Refusal('request_failed',QUIET.request_failed);}
 if(!r.ok){const m=String(out.error||'Request failed');throw new Refusal((HOST_REFUSAL.find(([re])=>re.test(m))||[])[1]||'request_failed',m);}
 return out;
}
async function call(name,args={}){
 const r=await http('/api/call','POST',{name:T+name,arguments:args});
 if(['ok','committed','ready'].includes(r.status))return r;
 throw new Refusal(r.status||'request_failed',r.message||String(r.status),r.version);
}
const can=name=>!!TOOLS&&TOOLS.has(T+name);
// A versioned write: the version is the one the page read when it opened. The same contents and version reuse their
// request ID until it commits, so a retry after a lost answer is answered from Core's receipt.
const PENDING=new Map();
async function write(name,args){
 if(!P.version)throw new Refusal('request_failed','This page has not finished loading. Reload and try again.');
 const payload={...args,expected_version:P.version},key=name+JSON.stringify(payload);
 if(!PENDING.has(key))PENDING.set(key,'web-'+crypto.randomUUID());
 const r=await call(name,{...payload,request_id:PENDING.get(key)});
 PENDING.delete(key);return r;
}
function download(file){
 const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:file.mime_type}));
 const a=h('a',{href:url,download:file.filename,hidden:true});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
async function readFile(file){
 const buf=await file.arrayBuffer(),bytes=new Uint8Array(buf),sha=new Uint8Array(await crypto.subtle.digest('SHA-256',buf));
 let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const ext=file.name.split('.').pop().toLowerCase();
 return {filename:file.name,mime_type:file.type||({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[ext]||'application/octet-stream'),
  base64:btoa(bin),sha256:Array.from(sha,b=>b.toString(16).padStart(2,'0')).join(''),bytes:bytes.length};
}

// ---- pictures: /media/manifest.json lists every drawn file; an unlisted picture shows a drawn placeholder ----
async function loadMedia(){try{const r=await fetch('/media/manifest.json');MEDIA=r.ok?await r.json():{};}catch{MEDIA={};}}
function picture(kind,key,alt,cls){
 const src=MEDIA&&MEDIA[kind]&&MEDIA[kind][key];
 return src?h('img',{class:'lg-pic'+(cls?' '+cls:''),src,alt,'data-picture':kind+':'+key}):h('div',{class:'lg-pic lg-pic-empty'+(cls?' '+cls:''),role:'img','aria-label':alt,'data-picture':kind+':'+key});
}

// ---- route, page reads and per-page UI state ----
const R={page:'membership',view:null,id:null,fallback:null};
const P={ticket:0,state:'loading',key:null,data:null,version:null,asOf:null,error:null};
let M={};
function parseRoute(hash){
 const q=new URLSearchParams(String(hash||'').replace(/^#/,'')),page=q.get('page'),id=q.get('id');
 const known=ROUTES.includes(page);
 return {page:known?page:'membership',view:known&&page==='membership'&&q.get('view')==='plans'?'plans':null,
  id:id&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(id)?id:null,fallback:page&&!known?page:null};
}
function hashOf(){
 if(R.page==='membership'&&!R.view&&!R.id)return '';
 const q=new URLSearchParams();q.set('page',R.page);if(R.view)q.set('view',R.view);if(R.id)q.set('id',R.id);return '#'+q.toString();
}
const pageKey=()=>R.page==='membership'?(R.view==='plans'?'plans':'overview'):R.page;
function go(page,{view=null,id=null,flash=null,then=null}={}){
 R.page=page;R.view=view;R.id=id;R.fallback=null;M={flash,then};
 history.pushState(null,'',location.pathname+hashOf());synced=location.hash;
 scrollTo(0,0);openPage();
}
// Back, forward and an edited address re-open the page they name (one read even when both events fire).
let synced=null;
function fromLocation(){if(location.hash===synced)return;synced=location.hash;Object.assign(R,parseRoute(location.hash));M={};openPage();}
addEventListener('popstate',fromLocation);
addEventListener('hashchange',fromLocation);

const READS={
 overview:async()=>{const [account,agreement,schedule,household]=await Promise.all([call('account.get'),call('agreement.get'),call('billing.schedule',{cycles:3}),call('household.list')]);
  return {account,agreement,schedule,household};},
 plans:async()=>{const [account,agreement,household]=await Promise.all([call('account.get'),call('agreement.get'),call('household.list')]);return {account,agreement,household};},
 billing:async()=>{const [account,billing,schedule]=await Promise.all([call('account.get'),call('billing.list',{limit:60}),call('billing.schedule',{cycles:3})]);return {account,billing,schedule};},
 freeze:async()=>{const [account,agreement,freeze]=await Promise.all([call('account.get'),call('agreement.get'),call('freeze.list')]);return {account,agreement,freeze};},
 cancel:async()=>{
  const quote=call('cancel.quote').catch(e=>{if(e instanceof Refusal&&e.version)return {refused:{code:e.code,message:e.message},version:e.version};throw e;});
  const [account,agreement,household,notices,q]=await Promise.all([call('account.get'),call('agreement.get'),call('household.list'),call('notices.list',{kind:'cancellation_update',limit:10}),quote]);
  return {account,agreement,household,notices,quote:q};}
};
// Opening a page reads it afresh and closes its forms; the in-page Reload (keep=true) re-reads and keeps them.
async function openPage(keep=false){
 const t=++P.ticket,key=pageKey();
 P.state='loading';if(!keep||P.key!==key){P.data=null;P.version=null;}P.key=key;
 document.title=PAGE_TITLE[key]+' · Lungelot';render();
 try{
  const data=await READS[key]();if(t!==P.ticket)return;
  P.data=data;P.version=oldest(Object.values(data));P.asOf=(data.account&&data.account.as_of)||P.asOf;P.error=null;P.state='ready';learn(data);
  for(const k of ['sheet','freezeQuote','freezeEnd','cancelSheet','removeQuote'])if(M[k])M[k].reloaded=keep;
 }catch(e){if(t!==P.ticket)return;P.error=e;P.state='error';}
 render();
 if(P.state==='ready'&&M.then){const f=M.then;M.then=null;f();}
 if(P.state==='ready'&&R.id&&!keep)requestAnimationFrame(()=>{const n=document.querySelector('[data-selected="true"]');if(n)n.scrollIntoView({block:'center'});});
}
const reload=()=>{M.conflict=null;M.refusal=null;M.flash=null;return openPage(true);};
// One runner for every action: a stale version becomes the conflict banner, any other refusal the refusal banner, both
// shown where the action was taken (scope).
async function act(scope,fn){
 if(busy)return;busy=true;document.body.dataset.busy='true';M.refusal=null;M.conflict=null;render();
 try{await fn();}
 catch(e){if(e&&e.code==='stale_version')M.conflict={scope,message:e.message};else M.refusal={scope,code:(e&&e.code)||'request_failed',message:(e&&e.message)||String(e)};}
 finally{busy=false;delete document.body.dataset.busy;render();
  if(M.refusal||M.conflict)requestAnimationFrame(()=>{const n=document.querySelector('[data-conflict],[data-refusal]');if(!n)return;const b=n.getBoundingClientRect();
   if(b.top<56||b.bottom>innerHeight)n.scrollIntoView({block:'center'});});}
}
const committed=async(flash,extra)=>{M.flash={page:pageKey(),text:flash};Object.assign(M,extra||{});await openPage(true);};

// ---- banners ----
function refusalBanner(r,extra){
 return h('div',{class:'lg-banner lg-refusal',role:'alert','data-refusal':'','data-code':r.code,'data-message':r.message},icon('alert'),
  h('div',{},h('strong',{},HEAD[r.code]||'That did not work'),h('p',{},QUIET[r.code]||plain(r.message)),extra||null));
}
function conflictBanner(scope){
 return h('div',{class:'lg-banner lg-conflict',role:'alert','data-conflict':'','data-code':'stale_version','data-scope':scope},icon('refresh'),
  h('div',{},h('strong',{},'Your account changed after this page opened'),
   h('p',{},'Nothing was saved. Something happened since you opened this form, such as a charge, a check-in or a change at the club. Reload to see the current figures'+
    (['plan','freeze-quote','freeze-end','cancel-quote','remove'].includes(scope)?'; your quote stays open as it was.':'.')),
   btn('Reload','reload',()=>reload().catch(()=>{}),'lg-btn lg-btn-small')));
}
function banners(scope,extra){
 const out=[];
 if(M.conflict&&M.conflict.scope===scope)out.push(conflictBanner(scope));
 if(M.refusal&&M.refusal.scope===scope)out.push(refusalBanner(M.refusal,extra&&extra(M.refusal.code)));
 return out;
}
const flashBox=()=>M.flash&&M.flash.page===pageKey()?h('div',{class:'lg-banner lg-flash',role:'status','data-flash':''},icon('check'),h('div',{},h('p',{},M.flash.text))):null;
const quotedAt=x=>small((x.reloaded?'Quoted at ':'Quoted ')+stamp(x.at)+(x.reloaded?'. The page was reloaded; these are the figures you were shown.':''),{'data-quoted-at':x.at});
const gateNote=name=>can(name)?null:small('Not available in this session.',{'data-why':name});

// ---- shell: header, account tabs, footer, menu, account panel and club sheet ----
function header(){
 const a=P.data&&P.data.account,name=a?a.profile.name:'';
 return h('header',{class:'lg-header'},
  h('button',{type:'button',class:'lg-icon-btn','aria-label':'Menu','aria-expanded':String(!!M.drawer),'data-action':'menu',onclick:()=>{M.drawer=!M.drawer;M.account=null;render();}},icon('menu')),
  h('a',{class:'lg-brand',href:'#','aria-label':'Lungelot, your membership',onclick:e=>{e.preventDefault();go('membership');}},
   h('img',{class:'lg-wordmark',src:(MEDIA&&MEDIA.brand&&MEDIA.brand.wordmark)||'/media/brand/wordmark.svg',alt:'Lungelot'})),
  h('button',{type:'button',class:'lg-icon-btn lg-account-btn','aria-label':'Account and messages','aria-expanded':String(!!M.account),'data-action':'account',
   onclick:()=>openAccount()},name?h('span',{class:'lg-avatar lg-avatar-small'},initials(name)):icon('user')));
}
function tabs(){
 return h('div',{class:'lg-tabs','aria-label':'Account pages'},TABS.map(([page,label])=>h('a',{href:page==='membership'?'#':'#page='+page,class:'lg-tab',
  'aria-current':R.page===page?'page':false,'data-route':page,onclick:e=>{e.preventDefault();go(page);}},label)));
}
function footer(){
 const link=(label,page,view)=>h('li',{},h('a',{href:page==='membership'&&!view?'#':'#page='+page+(view?'&view='+view:''),'data-route':page,
  onclick:e=>{e.preventDefault();go(page,{view});}},label));
 return h('footer',{class:'lg-footer'},
  h('img',{class:'lg-wordmark lg-footer-mark',src:(MEDIA&&MEDIA.brand&&MEDIA.brand.wordmark)||'/media/brand/wordmark.svg',alt:'Lungelot'}),
  h('p',{class:'lg-footer-tag'},'Twelve clubs, one membership.'),
  h('div',{class:'lg-footer-cols'},
   h('div',{},h('h3',{},'Member services'),h('ul',{},link('Membership','membership'),link('Compare plans','membership','plans'),link('Billing and receipts','billing'),
    link('Freeze','freeze'),link('Cancel','cancel'))),
   h('div',{},h('h3',{},'Our clubs'),h('ul',{class:'lg-club-links'},(CLUBS||[]).map(c=>h('li',{},h('button',{type:'button',class:'lg-linklike','data-action':'club','data-club-id':c.club_id,
    onclick:()=>openClub(c.club_id)},c.name)))))),
  h('p',{class:'lg-footer-small'},'Lungelot Fitness Clubs · Kestrel Falls, Colorado · Prices in U.S. dollars. Times are Mountain Time.'));
}
function drawer(){
 if(!M.drawer)return null;
 const close=()=>{M.drawer=false;render();};
 return h('div',{class:'lg-overlay','data-overlay':'menu'},h('div',{class:'lg-scrim',onclick:close}),
  h('nav',{class:'lg-drawer','aria-label':'Lungelot'},
   h('div',{class:'lg-drawer-head'},h('img',{class:'lg-wordmark',src:(MEDIA&&MEDIA.brand&&MEDIA.brand.wordmark)||'/media/brand/wordmark.svg',alt:'Lungelot'}),
    h('button',{type:'button',class:'lg-icon-btn','aria-label':'Close menu','data-action':'close-menu',onclick:close},icon('close'))),
   h('ul',{},MENU.map(([page,view,label,ic])=>h('li',{},h('a',{href:'#page='+page+(view?'&view='+view:''),'data-route':page,'data-view':view||'',
    'aria-current':R.page===page&&R.view===view?'page':false,onclick:e=>{e.preventDefault();go(page,{view});}},icon(ic),label,icon('chevron-right','lg-ic-end'))))),
   h('p',{class:'lg-drawer-note'},'Guest passes and household, visits and personal training are coming to this portal.')));
}
async function openAccount(){
 M.drawer=false;M.account={loading:true};render();
 try{const r=await call('notices.list',{limit:8});if(M.account)M.account={notices:r.notices};}
 catch(e){if(M.account)M.account={error:e};}
 render();
}
function accountPanel(){
 if(!M.account)return null;
 const a=P.data&&P.data.account,close=()=>{M.account=null;render();};
 const open=n=>{const route=n.deep_link&&n.deep_link.route_id;
  if(ROUTES.includes(route))go(route,{id:n.deep_link.object_id});else go('membership',{flash:'That notice is about a page this portal does not have yet; your membership is shown instead.'});};
 return h('div',{class:'lg-overlay','data-overlay':'account'},h('div',{class:'lg-scrim',onclick:close}),
  h('section',{class:'lg-panel','aria-label':'Account'},
   h('div',{class:'lg-panel-head'},h('h2',{class:'lg-h2'},'Account'),h('button',{type:'button',class:'lg-icon-btn','aria-label':'Close','data-action':'close-account',onclick:close},icon('close'))),
   a?h('div',{class:'lg-profile'},h('span',{class:'lg-avatar'},initials(a.profile.name)),h('div',{},h('strong',{},a.profile.name),
    h('p',{class:'lg-small'},a.profile.email),h('p',{class:'lg-small'},a.profile.phone+' · Home club '+a.membership.home_club.name))):null,
   h('h3',{class:'lg-h3'},'Messages'),
   M.account.loading?small('Loading…'):M.account.error?refusalBanner({code:M.account.error.code||'request_failed',message:M.account.error.message}):
    h('ul',{class:'lg-messages'},M.account.notices.map(n=>h('li',{},h('button',{type:'button',class:'lg-message','data-notice-id':n.notice_id,'data-route':n.deep_link?n.deep_link.route_id:'',
     onclick:()=>open(n)},h('strong',{},noticeTitle(n.title)),h('span',{class:'lg-small'},stamp(n.sent_at))))))));
}
async function openClub(id){
 M.drawer=false;M.club={club_id:id,loading:true};render();
 try{const r=await call('clubs.list');CLUBS=r.clubs;if(M.club)M.club={club_id:id,clubs:r.clubs,date:r.date};}
 catch(e){if(M.club)M.club={club_id:id,error:e};}
 render();
}
function clubSheet(){
 if(!M.club)return null;
 const close=()=>{M.club=null;render();},c=(M.club.clubs||[]).find(x=>x.club_id===M.club.club_id);
 const body=M.club.loading?[small('Loading…')]:M.club.error?[refusalBanner({code:M.club.error.code||'request_failed',message:M.club.error.message})]:!c?[small('This club is not listed.')]:[
  picture('clubs',c.club_id,c.name+' club','lg-club-pic'),
  h('h2',{class:'lg-h2'},c.name),
  h('p',{},c.address.line1+', '+c.address.city+', '+c.address.region+' '+c.address.postal),
  h('p',{class:'lg-small'},'Phone '+c.phone+(c.on_plan?' · Included in your plan':' · Not included in your plan')),
  h('p',{class:'lg-club-today','data-open-now':String(!!c.open_now)},c.hours_unknown?'Hours not published yet':c.hours_on_date&&c.hours_on_date.closed?'Closed today':
   (c.open_now?'Open now':'Closed now')+(c.hours_on_date&&c.hours_on_date.open?' · Today '+wall(c.hours_on_date.open)+' to '+wall(c.hours_on_date.close):'')),
  c.weekly?h('div',{class:'lg-hours'},DAY_KEYS.map(([k,label])=>row(label,c.weekly[k]?wall(c.weekly[k].open)+' – '+wall(c.weekly[k].close):'Closed'))):small('Weekly hours are not published yet for this club.'),
  (c.changes||[]).length?h('div',{class:'lg-changes'},h('h3',{class:'lg-h3'},'Holiday hours and closures'),c.changes.map(x=>h('p',{class:'lg-small','data-change-id':x.change_id},
   (x.holiday?x.holiday.name+': ':'')+(x.from===x.to?shortYear(x.from):shortDate(x.from)+' to '+shortYear(x.to))+' · '+(x.kind==='closure'?'Closed':wall(x.open)+' – '+wall(x.close))))):null,
  (c.amenities||[]).length?small('Amenities: '+c.amenities.join(', ')):null,
  small(c.description||'')];
 return h('div',{class:'lg-overlay','data-overlay':'club','data-club-id':M.club.club_id},h('div',{class:'lg-scrim',onclick:close}),
  h('section',{class:'lg-sheet lg-club-sheet',role:'dialog','aria-modal':'true','aria-label':'Club'},
   h('div',{class:'lg-sheet-grip'}),h('button',{type:'button',class:'lg-icon-btn lg-sheet-close','aria-label':'Close','data-action':'close-club',onclick:close},icon('close')),...body));
}
function homeBand(d){const c=d.account.membership.home_club;return picture('clubs',c.club_id,c.name+' club, your home club','lg-band-pic');}
function pageHead(title,lede,band,tall){
 const h1=h('h1',{class:'lg-h1'},title);
 return [tabs(),band?h('section',{class:'lg-pageband'+(tall?' lg-pageband-tall':''),'data-band':'page'},band,h1):h1,lede?h('p',{class:'lg-lede'},lede):null,
  h('p',{class:'lg-updated'},'Updated '+stamp(P.asOf)+' · ',h('button',{type:'button',class:'lg-linklike','data-action':'reload',disabled:busy,onclick:()=>reload()},'Refresh')),
  banners('page'),flashBox()];
}
function render(){
 const root=document.getElementById('app');if(!root)return;
 const key=pageKey(),main=h('main',{class:'lg-main','data-page':R.page,'data-view':R.view||'','data-key':key,'data-state':P.state,
  'data-version':P.version?P.version.epoch+':'+P.version.revision:'','data-as-of':P.asOf||''});
 if(P.data){main.append(...[PAGES[key](P.data)].flat(Infinity).filter(Boolean));}
 else if(P.state==='error')main.append(tabs(),h('h1',{class:'lg-h1'},'Something went wrong'),refusalBanner({code:P.error.code||'request_failed',message:P.error.message||String(P.error)}),
  btn('Try again','reload',()=>openPage(),'lg-btn lg-btn-primary'));
 else main.append(tabs(),h('p',{class:'lg-loading'},'Loading your membership…'));
 root.replaceChildren(...[header(),main,footer(),drawer(),accountPanel(),clubSheet(),sheet()].filter(Boolean));
}

// ---- Membership: overview ----
function statusPill(state){return pill(STATE[state]||[state,'muted'],{'data-state':state});}
function priceNoticed(plan){return (plan.price_history||[]).find(x=>x.state==='noticed')||null;}
function overview(d){
 const a=d.account,m=a.membership,ag=d.agreement,plan=ag.plans.find(p=>p.plan_id===m.plan.plan_id),addons=d.household.addons.filter(x=>x.state!=='removed');
 const noticed=plan&&priceNoticed(plan),annual=(d.schedule.upcoming||[]).find(x=>x.kind==='annual_fee'),terms=ag.agreement.terms;
 const out=[...pageHead('Your membership')];
 if(R.fallback)out.push(h('div',{class:'lg-banner lg-info','data-fallback':R.fallback},icon('info'),h('div',{},h('p',{},'That link opens a page this portal does not have yet; your membership is shown instead.'))));
 out.push(h('section',{class:'lg-hero','data-club-id':m.home_club.club_id},picture('clubs',m.home_club.club_id,m.home_club.name+' club, your home club','lg-hero-pic'),
  h('div',{class:'lg-hero-body'},h('div',{class:'lg-hero-top'},h('strong',{class:'lg-hero-name'},a.profile.name),statusPill(m.state)),
   h('p',{class:'lg-small'},'Member since '+longDate(ag.agreement.member_since)+' · Home club '+m.home_club.name))));
 for(const al of (a.alerts||[]).filter(x=>!(x.code==='cancellation_pending'&&m.cancellation&&m.cancellation.state==='pending')))out.push(h('div',{class:'lg-banner lg-'+(ALERT_TONE[al.code]||'info'),'data-alert':al.code},icon(al.code==='past_due'||al.code==='suspended'?'alert':'info'),
  h('div',{},h('strong',{},ALERT_HEAD[al.code]||'Notice'),h('p',{},plain(al.text)),al.code==='past_due'?h('a',{href:'#page=billing',onclick:e=>{e.preventDefault();go('billing');}},'Pay now'):null)));
 for(const s of m.scheduled_changes||[]){
  const who=s.member_id?first(NAMES.get(s.member_id)):null;
  out.push(h('div',{class:'lg-banner lg-warn','data-scheduled-change':s.plan_change_id,'data-kind':s.kind},icon('calendar'),h('div',{},
   h('strong',{},s.kind==='remove_member'?who+'’s add-on ends '+longDate(s.effective_on):'Switching to Home Club on '+longDate(s.effective_on)),
   h('p',{},s.kind==='remove_member'?'From then '+who+' can no longer check in. You can keep the add-on until then by withdrawing the change.':
    'Your promotion and household add-ons end that day. Withdraw to stay on '+m.plan.name+'.'),
   ...banners('withdraw-'+s.plan_change_id),
   can('plan.withdraw_change')?btn('Withdraw','withdraw',()=>act('withdraw-'+s.plan_change_id,async()=>{const r=await write('plan.withdraw_change',{id:s.plan_change_id});
    await committed(s.kind==='remove_member'?'Withdrawn: '+who+' keeps the add-on.':'Withdrawn: you stay on '+m.plan.name+'.',{});}),'lg-btn lg-btn-small',{'data-plan-change-id':s.plan_change_id}):gateNote('plan.withdraw_change'))));
 }
 if(m.cancellation&&m.cancellation.state==='pending')out.push(h('div',{class:'lg-banner lg-warn','data-cancellation-id':m.cancellation.cancellation_id},icon('exit'),h('div',{},
  h('strong',{},'Cancellation pending ('+m.cancellation.confirmation+')'),h('p',{},'Your membership ends '+longDate(m.cancellation.effective_on)+'; last club day '+longDate(m.cancellation.last_club_day)+'.'),
  h('a',{href:'#page=cancel',onclick:e=>{e.preventDefault();go('cancel');}},'Manage cancellation'))));
 if(m.cancellation&&m.cancellation.state==='effective')out.push(h('div',{class:'lg-banner lg-muted','data-cancellation-id':m.cancellation.cancellation_id,'data-state':'effective'},icon('exit'),h('div',{},
  h('strong',{},'Your membership ended on '+longDate(m.cancellation.effective_on)),h('p',{},'Confirmation '+m.cancellation.confirmation+'. To come back, visit any Lungelot club.'))));
 const price=m.promotion?h('div',{class:'lg-price'},h('span',{class:'lg-price-big'},money(m.promotion.monthly_cents)),h('span',{class:'lg-price-per'},'/month'),
   h('span',{class:'lg-tag lg-tag-accent'},'Promotion')):h('div',{class:'lg-price'},h('span',{class:'lg-price-big'},money(plan?plan.price_now_cents:null)),h('span',{class:'lg-price-per'},'/month'));
 const picked=!!R.id&&!!plan&&plan.price_history.some(x=>x.notice_id===R.id);
 out.push(section('Your plan',{'data-section':'plan'},card({class:'lg-card lg-plan-summary','data-plan-id':m.plan.plan_id,'data-selected':String(picked)},
  h('div',{class:'lg-card-head'},h('h3',{class:'lg-h3'},m.plan.name),statusPill(m.state)),price,
  m.promotion?small('Promotional price through '+longDate(m.promotion.through)+'. Standard price '+money(plan.price_now_cents)+' a month'+
   (noticed?'; '+money(noticed.monthly_cents)+' from '+longDate(noticed.effective_from)+' (noticed '+longDate(noticed.noticed_at)+').':'.')):
   noticed?small('New price '+money(noticed.monthly_cents)+' a month from '+longDate(noticed.effective_from)+' (noticed '+longDate(noticed.noticed_at)+').'):null,
  h('div',{class:'lg-rows'},
   row('Monthly total'+(addons.length?' with '+plural(addons.length,'add-on'):''),money(m.monthly_cents)),
   row('Next billing date',m.next_billing?longDate(m.next_billing.date)+' · '+money(m.next_billing.projected_cents):'None'),
   row('Annual fee',annual?money(annual.amount_cents)+' on '+longDate(annual.date):money(terms.annual_fee_cents)+' each '+monthDay('2000-'+terms.annual_fee_date)),
   row('Home club',m.home_club.name),
   row('Card on file',(a.cards.find(c=>c.is_default)||{}).label||'None')),
  addons.length?h('div',{class:'lg-addons'},h('h4',{class:'lg-h4'},'Household add-ons'),addons.map(x=>h('div',{class:'lg-person','data-member-id':x.member_id,'data-state':x.state},
   h('span',{class:'lg-avatar'},initials(x.name)),h('div',{class:'lg-person-text'},h('strong',{},x.name),
    h('span',{class:'lg-small'},(x.kind==='teen'?'Teen, '+x.age:'Adult')+' · '+(x.access==='all_clubs'?'All clubs':x.home_club.name+' only')+
     (x.access_hours?' · '+wall(x.access_hours.from)+' to '+wall(x.access_hours.to):'')+(x.state==='removal_scheduled'?' · ends '+shortYear(x.removal_effective):''))),
   h('span',{class:'lg-person-price'},money(x.monthly_cents))))):null,
  h('div',{class:'lg-actions'},btn('Compare plans','compare-plans',()=>go('membership',{view:'plans'}),'lg-btn lg-btn-primary lg-btn-wide')))));
 out.push(agreementSection(ag,'Your agreement'));
 const news=a.news||[];
 if(news.length)out.push(section('Club news',{'data-section':'news'},news.map(n=>h('article',{class:'lg-news','data-announcement-id':n.announcement_id},
  h('p',{class:'lg-kicker'},n.club.name+' · '+shortYear(n.posted_at)),h('h3',{class:'lg-h3'},n.title),
  h('details',{class:'lg-more'},h('summary',{},h('span',{class:'lg-clamp'},n.body)),h('p',{},n.body))))));
 if((a.timeline||[]).length)out.push(section('Recent activity',{'data-section':'activity'},h('ul',{class:'lg-timeline'},a.timeline.slice(0,6).map(e=>h('li',{'data-change':e.change},
  h('span',{class:'lg-dot'}),h('div',{},h('strong',{},CHANGE_TEXT[e.change]||e.change),h('span',{class:'lg-small'},stamp(e.at)+' · '+e.by)))))));
 return out;
}
function agreementSection(ag,title){
 const t=ag.agreement.terms,f=t.freeze,cx=ag.agreement.cancellation;
 const doc=M.doc;
 return section(title,{'data-section':'agreement'},card({class:'lg-card lg-terms'},
  h('div',{class:'lg-rows'},
   row('Enrollment fee',money(ag.agreement.enrollment.fee_cents)+' paid '+shortYear(ag.agreement.enrollment.paid_on)),
   row('Annual fee',money(t.annual_fee_cents)+' each '+monthDay('2000-'+t.annual_fee_date)),
   row('Billing day','The '+ordinal(t.billing_day)+' of each month, in advance'),
   row('Cancellation',(cx.method==='online'?'Online, by mail or in person':'In person or by mail')+'; '+cx.notice_days+' days’ notice'),
   row('Freeze',f.min_cycles+' to '+f.max_cycles+' cycles, up to '+f.yearly_cap_cycles+' a year; '+money(f.fee_cents)+' per cycle'),
   row('Price changes',t.price_notice_days+' days’ notice'),
   row('Signed',longDate(ag.agreement.signed_on))),
  ...banners('agreement'),
  h('div',{class:'lg-actions'},btn('Download agreement (PDF)','agreement-pdf',()=>act('agreement',async()=>{const r=await call('agreement.get',{with_document:true});
   if(!r.document)throw new Refusal('not_found','The agreement document is not available.');download(r.document);M.doc={filename:r.document.filename,sha256:r.document.sha256};}),'lg-btn lg-btn-outline lg-btn-wide')),
  doc?small(doc.filename+' · SHA-256 '+doc.sha256,{class:'lg-small lg-hash','data-sha256':doc.sha256,'data-document':'agreement'}):null));
}

// ---- Membership: compare plans (and the plan-change quote sheet) ----
const FEATURE=(plan,ag,clubs)=>[
 [plan.clubs==='all','check',plan.clubs==='all'?'All '+clubs+' Lungelot clubs':'Your home club only'],
 [plan.passes_per_cycle>0,plan.passes_per_cycle>0?'check':'cross',plan.passes_per_cycle>0?plural(plan.passes_per_cycle,'guest pass','guest passes')+' each billing cycle':'No guest passes'],
 [plan.addons_allowed,plan.addons_allowed?'check':'cross',plan.addons_allowed?'Up to '+ag.agreement.terms.household.max_addons+' household add-ons at '+money(ag.addon.price_now_cents)+' a month':'No household add-ons'],
 [true,'check','Personal training booking at your clubs'],
 [true,'check','Freeze up to '+ag.agreement.terms.freeze.yearly_cap_cycles+' billing cycles a year']];
async function quotePlan(kind,scope='plans'){
 await act(scope,async()=>{const q=await call('plan.quote',{kind});M.sheet={kind,quote_id:q.quote_id,quote:q.quote,at:q.as_of,change_sha256:q.change_sha256};});
}
function plans(d){
 const a=d.account,m=a.membership,ag=d.agreement,clubs=(CLUBS||[]).length||12;
 const out=[tabs()];
 out.push(h('div',{class:'lg-band','data-band':'current-plan'},h('span',{class:'lg-band-label'},'Your plan'),h('strong',{},m.plan.name),statusPill(m.state),
  h('span',{class:'lg-band-price'},money(m.promotion?m.promotion.monthly_cents:(ag.plans.find(p=>p.plan_id===m.plan.plan_id)||{}).price_now_cents)+'/mo')));
 const head=[h('h1',{class:'lg-h1'},'Compare plans'),h('p',{class:'lg-lede'},'Two plans with one monthly price each. Upgrading starts today and is prorated; switching down takes effect on your next billing date.'),
  h('p',{class:'lg-updated'},'Updated '+stamp(P.asOf)+' · ',h('button',{type:'button',class:'lg-linklike','data-action':'reload',disabled:busy,onclick:()=>reload()},'Refresh')),
  flashBox(),...banners('plans')];
 const cards=ag.plans.map(p=>{
  const current=p.plan_id===m.plan.plan_id,noticed=priceNoticed(p),lower=p.price_now_cents<(ag.plans.find(x=>x.plan_id===m.plan.plan_id)||p).price_now_cents;
  const kind=current?null:lower?'downgrade':'upgrade',tool='plan.change';
  return h('article',{class:'lg-plan'+(current?' lg-plan-current':''),'data-plan-id':p.plan_id,'data-current':String(current)},
   h('div',{class:'lg-plan-ribbon'},current?'Current plan':p.clubs==='all'?'Every club':'One club'),
   h('div',{class:'lg-plan-body'},
    h('h2',{class:'lg-plan-name'},p.name),
    h('p',{class:'lg-plan-from'},current&&m.promotion?'You pay':'Monthly'),
    h('div',{class:'lg-price'},h('span',{class:'lg-price-big'},money(current&&m.promotion?m.promotion.monthly_cents:p.price_now_cents)),h('span',{class:'lg-price-per'},'/mo')),
    current&&m.promotion?small('Promotion through '+longDate(m.promotion.through)+'; standard price '+money(p.price_now_cents)+'.'):null,
    noticed?small(money(noticed.monthly_cents)+' a month from '+longDate(noticed.effective_from)+'.',{'data-noticed':noticed.notice_id}):null,
    h('ul',{class:'lg-features'},FEATURE(p,ag,clubs).map(([on,ic,text])=>h('li',{'data-on':String(!!on)},icon(ic),text))),
    current?h('p',{class:'lg-plan-yours'},icon('check'),'This is your plan'):
     h('div',{class:'lg-actions'},btn(kind==='downgrade'?'Switch at next billing date':'Upgrade now (prorated)',kind,()=>quotePlan(kind),'lg-btn lg-btn-primary lg-btn-wide',
      {disabled:!can(tool),'data-kind':kind}),gateNote(tool))));
 });
 out.push(h('section',{class:'lg-pageband lg-plansband','data-band':'plans'},picture('hero','plans','A Lungelot club floor with racks, benches and a window onto the foothills','lg-band-pic'),
  ...head,h('div',{class:'lg-plan-grid','data-section':'plans'},cards)));
 out.push(small('Both plans: '+money(ag.agreement.terms.annual_fee_cents)+' annual fee each '+monthDay('2000-'+ag.agreement.terms.annual_fee_date)+
  ', billed on the '+ordinal(ag.agreement.terms.billing_day)+' of each month. Switching to Home Club ends a promotion and every household add-on.',{class:'lg-small lg-fee-line','data-fee-line':''}));
 const f=ag.agreement.terms.freeze;
 out.push(section('Included with every plan',{'data-section':'included'},h('div',{class:'lg-tile-grid'},[
  ['key','Digital key check-in','Scan in at the desk or with your phone at any club on your plan.'],
  ['snow','Freeze when life happens',f.min_cycles+' to '+f.max_cycles+' billing cycles at '+money(f.fee_cents)+' a cycle'+(f.medical_waiver?', free with a provider’s note.':'.')],
  ['dumbbell','Personal training','Book sessions with our trainers up to '+ag.agreement.terms.pt.book_max_days+' days ahead.'],
  ['calendar','Holiday hours','Holiday hours and closures for every club, posted before the day.'],
  ['mail','Notices by e-mail','Payment, price, freeze and cancellation notices reach your inbox.'],
  ag.agreement.cancellation.method==='online'?['exit','Cancel online',ag.agreement.cancellation.notice_days+' days’ notice, effective on a billing date; reverse it until your last club day.']:
   ['exit','Cancel by mail or in person',ag.agreement.cancellation.notice_days+' days’ notice, effective on a billing date, by letter or at any club.']]
  .map(([ic,title,text])=>h('div',{class:'lg-tile'},icon(ic,'lg-tile-ic'),h('strong',{},title),h('span',{},text))))));
 out.push(pricesSection(ag));
 out.push(section('Questions about plans',{'data-section':'faq'},[
  ['When does switching to Home Club take effect?','On your next billing date. Until then you keep '+m.plan.name+', its guest passes and your add-ons; the quote shows the exact date and figures before you confirm.'],
  ['What happens to my promotion?',m.promotion?'Your promotional price of '+money(m.promotion.monthly_cents)+' runs through '+longDate(m.promotion.through)+'. A switch to Home Club ends it on the day the switch takes effect.':'You have no promotion on your current plan.'],
  ['Can I undo a switch?','Yes. A scheduled switch shows on your membership overview with a Withdraw button until the day it takes effect.'],
  ['How is an upgrade charged?','Today, for the days left in the current billing cycle, to your default card. Your next billing date stays the same.']]
  .map(([q,a2])=>h('details',{class:'lg-faq'},h('summary',{},q,icon('chevron-down','lg-ic-end')),h('p',{},a2)))));
 return out;
}
function pricesSection(ag){
 const idx=new Map((ag.price_index||[]).map(x=>[x.index_id,x])),median=(ag.market||[]).filter(x=>x.measure==='median_monthly_dues').sort((x,y)=>y.data_year-x.data_year)[0];
 const lines=[];
 for(const p of ag.plans)for(const e of p.price_history.slice().reverse())lines.push([p,e]);
 for(const e of (ag.addon&&ag.addon.price_history||[]).slice().reverse())lines.push([{name:'Household add-on',plan_id:'addon'},e]);
 return section('How prices are set',{'data-section':'prices'},
  h('p',{class:'lg-small'},'Each price change is noticed '+ag.agreement.terms.price_notice_days+' days ahead. A change based on the consumer price index for club memberships and sports fees shows its basis.'),
  h('ul',{class:'lg-price-history'},lines.map(([p,e])=>{
   const b=e.basis,from=b&&idx.get(b.index_ids[0]),to=b&&idx.get(b.index_ids[1]);
   return h('li',{'data-plan-id':p.plan_id,'data-notice-id':e.notice_id||'','data-selected':String(!!e.notice_id&&e.notice_id===R.id)},
    h('div',{class:'lg-ph-head'},h('strong',{},p.name),h('span',{},money(e.monthly_cents)+'/mo')),
    h('span',{class:'lg-small'},'From '+longDate(e.effective_from)+(e.noticed_at?' · noticed '+longDate(e.noticed_at):'')+(e.state==='noticed'?' · upcoming':'')),
    b?h('span',{class:'lg-small lg-basis'},'Basis: CPI '+(b.change_tenths_pct/10).toFixed(1)+'% from '+monthYear(b.base_period+'-01')+(from?' ('+from.value+')':'')+' to '+monthYear(b.period+'-01')+(to?' ('+to.value+')':'')):null);
  })),
  median?h('p',{class:'lg-market','data-fact-id':median.fact_id},'U.S. median monthly dues: '+money(median.cents).replace(/\.00$/,'')+' in '+median.data_year+' (published '+monthYear(median.published_on)+').'):null,
  median?small('Source: '+median.source_title+'. Consumer price index: U.S. Bureau of Labor Statistics, series '+((ag.price_index[0]||{}).series_id||'')+'.'):null);
}
function planSheet(){
 const s=M.sheet,q=s.quote,down=q.action==='downgrade',close=()=>{M.sheet=null;if(M.refusal&&M.refusal.scope==='plan')M.refusal=null;if(M.conflict&&M.conflict.scope==='plan')M.conflict=null;render();};
 const names=list=>joinAnd((list||[]).map(x=>x.name));
 return [h('div',{class:'lg-scrim',onclick:close}),h('section',{class:'lg-sheet',role:'dialog','aria-modal':'true','aria-labelledby':'lg-sheet-title','data-sheet':'plan-quote',
  'data-kind':s.kind,'data-quote-id':s.quote_id},
  h('div',{class:'lg-sheet-grip'}),h('button',{type:'button',class:'lg-icon-btn lg-sheet-close','aria-label':'Close','data-action':'close-sheet',onclick:close},icon('close')),
  h('h2',{class:'lg-h2',id:'lg-sheet-title'},down?'Switch to Home Club':'Upgrade to All Clubs'),
  h('div',{class:'lg-rows'},
   row('Takes effect',longDate(q.effective_on)+(down?' (your next billing date)':' (today)')),
   row('Dues from then',money(q.first_dues?q.first_dues.cents:q.monthly_after_cents)+' a month, instead of '+money(q.monthly_before_cents)),
   row('Charged now',money(q.charge_now_cents)+(q.days?' for '+q.left+' of '+q.days+' days':'')),
   q.promotion_ends?row('Promotion ends',longDate(q.promotion_ends)):null,
   (q.addons_ending||[]).length?row('Add-ons ending',names(q.addons_ending)):null,
   (q.who_loses_access||[]).length?row('Who loses access',names(q.who_loses_access)):null,
   q.passes_lost&&q.passes_lost.per_cycle?row('Guest passes',plural(q.passes_lost.per_cycle,'pass','passes')+' a cycle end'+((q.passes_lost.issued||[]).length?'; '+plural(q.passes_lost.issued.length,'issued pass','issued passes')+' cancelled':'')):null),
  quotedAt(s),
  ...banners('plan',code=>code==='quote_stale'?btn('Get a new quote','requote',()=>quotePlan(s.kind,'plan'),'lg-btn lg-btn-small'):null),
  h('div',{class:'lg-sheet-actions'},btn('Confirm','confirm',()=>act('plan',async()=>{const r=await write('plan.change',{kind:q.action,quote_id:s.quote_id});
   M.sheet=null;await committed(down?'Switch to Home Club scheduled for '+longDate(r.effective_on)+'.':'Upgraded to All Clubs.',{});}),'lg-btn lg-btn-primary lg-btn-wide',{disabled:!can('plan.change')}),
   btn('Keep my plan','close-sheet',close,'lg-btn lg-btn-ghost lg-btn-wide')),gateNote('plan.change'))];
}

// ---- Billing and receipts ----
function billing(d){
 const a=d.account,st=a.standing,b=d.billing,sch=d.schedule,due=b.balance_cents||st.balance_cents||0;
 const out=[...pageHead('Billing and receipts',null,homeBand(d))];
 const declined=b.charges.filter(c=>c.state==='declined');
 if(due>0)out.push(h('div',{class:'lg-banner lg-bad','data-past-due':''},icon('alert'),h('div',{},h('strong',{},'Your payment was declined'),
  h('p',{},declined.map(c=>money(c.amount_cents)+' declined on '+longDate(c.date)).join('; ')+'. '+(st.suspended?'Check-ins are on hold until the balance is paid.':
   st.suspension_from?'Check-ins are refused from '+longDate(st.suspension_from)+' unless the balance is paid.':'')))));
 const pay=M.pay&&M.pay.due===due?M.pay:(M.pay={due,amount:(due/100).toFixed(2),method_id:((a.cards.find(c=>c.is_default&&!c.expired)||a.cards.find(c=>!c.expired)||a.cards[0])||{}).method_id});
 const next=a.membership.next_billing;
 out.push(section(null,{'data-section':'balance'},card({class:'lg-card lg-balance','data-balance-cents':String(due)},
  h('p',{class:'lg-kicker'},'Amount due'),h('div',{class:'lg-price'},h('span',{class:'lg-price-big'+(due>0?' lg-text-bad':'')},money(due))),
  due>0?h('form',{class:'lg-pay','data-form':'pay',onsubmit:e=>{e.preventDefault();payNow(due);}},
   h('label',{class:'lg-field'},h('span',{},'Amount'),h('span',{class:'lg-money-input'},h('span',{},'$'),h('input',{type:'text',inputmode:'decimal','data-field':'amount',value:pay.amount,
    'aria-label':'Amount in dollars',oninput:e=>{pay.amount=e.target.value;}}))),
   h('fieldset',{class:'lg-cardpick'},h('legend',{},'Pay with'),a.cards.map(c=>h('label',{class:'lg-cardopt','data-method-id':c.method_id,'data-expired':String(c.expired)},
    h('input',{type:'radio',name:'method','data-field':'method',value:c.method_id,checked:pay.method_id===c.method_id,onchange:()=>{pay.method_id=c.method_id;}}),
    picture('cards',c.method_id,'','lg-card-art'),h('span',{class:'lg-cardopt-text'},h('strong',{},c.label),h('span',{class:'lg-small'},
     (c.expired?'Expired '+expiry(c.expires):'Expires '+expiry(c.expires))+(c.is_default?' · Default':''))),c.expired?pill(['Expired','bad']):null))),
   ...banners('pay'),
   h('button',{type:'submit',class:'lg-btn lg-btn-primary lg-btn-wide','data-action':'pay',disabled:busy||!can('billing.pay')},'Pay now'),gateNote('billing.pay')):
   h('p',{class:'lg-small'},'Nothing is due. '+(next?'Next payment '+money(next.projected_cents)+' on '+longDate(next.date)+' with your default card.':'')),
  ...(due>0?[]:banners('pay')))));
 out.push(section('Cards on file',{'data-section':'cards'},a.cards.map(c=>h('div',{class:'lg-cardrow','data-method-id':c.method_id,'data-default':String(c.is_default)},
  picture('cards',c.method_id,c.label,'lg-card-art'),h('div',{class:'lg-cardopt-text'},h('strong',{},c.label),h('span',{class:'lg-small'},c.expired?'Expired '+expiry(c.expires):'Expires '+expiry(c.expires))),
  c.is_default?pill(['Default','good']):btn('Make default','make-default',()=>act('card-'+c.method_id,async()=>{await write('billing.set_default_method',{id:c.method_id});
   await committed(c.label+' is now your default card.');}),'lg-btn lg-btn-small lg-btn-outline',{disabled:!can('billing.set_default_method'),'data-method-id':c.method_id}))),
  a.cards.map(c=>banners('card-'+c.method_id))));
 const up=[...(sch.awaiting_posting||[]).map(x=>({...x,awaiting:true})),...(sch.upcoming||[])];
 out.push(section('Upcoming charges',{'data-section':'schedule'},card({class:'lg-card lg-list'},up.length?up.map(x=>h('div',{class:'lg-sched','data-date':x.date,'data-kind':x.awaiting?'awaiting_posting':x.kind},
  h('div',{class:'lg-sched-date'},h('strong',{},shortDate(x.date)),h('span',{},String(ymd(x.date)[0]))),
  h('div',{class:'lg-sched-text'},...schedText(x)),
  h('div',{class:'lg-sched-amount'},x.awaiting?h('span',{},money(x.projected_cents)):x.amount_cents?h('span',{},money(x.amount_cents)):null,x.awaiting?pill(['Awaiting posting','warn'],{'data-awaiting':''}):null))):
  small('No charges scheduled.'))));
 const groups=new Map();for(const c of b.charges){const k=c.date.slice(0,7);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);}
 const keys=[...groups.keys()],linked=!!R.id&&b.charges.some(c=>c.charge_id===R.id),shown=M.allMonths||linked?keys:keys.slice(0,6);
 out.push(section('Payments and receipts',{'data-section':'history'},small('Billing covers the charges of your membership agreement: dues, the annual fee, prorations and freeze fees. Personal-training packages are paid separately at the club.',{'data-billing-scope':''}),shown.map(k=>h('div',{class:'lg-month','data-month':k},h('h3',{class:'lg-month-head'},monthYear(k+'-01')),
  groups.get(k).map(c=>txn(c)))),keys.length>shown.length?btn('Show '+(keys.length-shown.length)+' earlier months','more-months',()=>{M.allMonths=true;render();},'lg-btn lg-btn-ghost lg-btn-wide'):null));
 return out;
}
function txn(c){
 const pays=c.payments||[],last=pays[pays.length-1],att=c.attempts||[],dl=M.receipt&&M.receipt.charge_id===c.charge_id?M.receipt:null;
 const declines=att.filter(x=>x.outcome==='declined').map(x=>(x.attempt===1?'Declined ':'Retry declined ')+shortDate(x.at));
 const how=[...declines,last?'Paid '+shortYear(last.at)+' with '+(last.card.brand==='debit'?'Debit':'Credit')+' card ending '+last.card.last4:c.amount_cents===0?'Waived':declines.length?null:'Not paid'].filter(Boolean).join(' · ');
 return h('div',{class:'lg-txn','data-charge-id':c.charge_id,'data-state':c.state,'data-selected':String(c.charge_id===R.id)},
  h('div',{class:'lg-txn-top'},h('div',{class:'lg-txn-date'},h('strong',{},String(ymd(c.date)[2])),h('span',{},MON[ymd(c.date)[1]-1])),
   h('div',{class:'lg-txn-text'},h('strong',{},CHARGE_KIND[c.kind]||c.kind),h('span',{class:'lg-small'},lineText(c.lines,true))),
   h('div',{class:'lg-txn-amount'},h('strong',{},money(c.amount_cents)),pill(CHARGE_STATE[c.state]||[c.state,'muted'],{'data-state':c.state}))),
  h('div',{class:'lg-txn-foot'},h('span',{class:'lg-small'},how),
   c.receipt_id?btn('Receipt (PDF)','receipt',()=>act('receipt-'+c.charge_id,async()=>{const r=await call('billing.receipt',{id:c.charge_id});download(r.file);
    M.receipt={charge_id:c.charge_id,filename:r.file.filename,sha256:r.file.sha256,number:r.receipt.number};}),'lg-btn lg-btn-small lg-btn-outline',{'data-charge-id':c.charge_id}):null),
  ...banners('receipt-'+c.charge_id),
  dl?small('Receipt '+dl.number+' · '+dl.filename+' · SHA-256 '+dl.sha256,{class:'lg-small lg-hash','data-sha256':dl.sha256,'data-document':'receipt'}):null);
}
function schedText(x){
 const title=x.awaiting?'Monthly dues':UPCOMING_KIND[x.kind]||x.kind,sub=x.awaiting?'Not posted yet; it changes nothing until the processor posts it.':x.note?plain(x.note):lineText(x.lines);
 return [h('strong',{},title),sub&&sub!==title?h('span',{class:'lg-small'},sub):null];
}
function lineText(lines,amounts){return (lines||[]).map(l=>l.label.replace(/^Add-on: ([^,]+)(.*)$/,'$1’s add-on$2')+(amounts?' '+money(l.cents):'')).join(' · ');}
function payNow(due){
 const p=M.pay,m=/^\s*\$?\s*(\d{1,6})(?:\.(\d{1,2}))?\s*$/.exec(p.amount||'');
 if(!m){M.refusal={scope:'pay',code:'invalid_arguments',message:'Enter the amount in dollars and cents, for example '+(due/100).toFixed(2)+'.'};render();return;}
 const cents=Number(m[1])*100+Number((m[2]||'0').padEnd(2,'0'));
 act('pay',async()=>{const r=await write('billing.pay',{amount_cents:cents,method_id:p.method_id});const card=(P.data.account.cards.find(c=>c.method_id===p.method_id)||{}).label||'your card';
  M.pay=null;await committed('Paid '+money(cents)+' with '+card+'. The receipt is under Payments and receipts.');});
}

// ---- Freeze ----
function freezePage(d){
 const fl=d.freeze,ag=d.agreement,f=ag.agreement.terms.freeze,a=d.account;
 const F=M.freeze||(M.freeze={start:fl.start_options.includes(fl.earliest_start)?fl.earliest_start:fl.start_options[0],cycles:f.min_cycles,kind:'standard',note:null});
 const out=[...pageHead('Freeze your membership','Freeze '+f.min_cycles+' to '+f.max_cycles+' whole billing cycles from a billing date at least '+f.lead_days+' days ahead: '+
  money(f.fee_cents)+' a cycle instead of dues'+(f.medical_waiver?', waived with a provider’s note':'')+'. Up to '+f.yearly_cap_cycles+' frozen cycles per calendar year; the annual fee is still charged.',homeBand(d))];
 out.push(section(null,{'data-section':'cap'},card({class:'lg-card lg-cap'},h('h2',{class:'lg-h3'},'Frozen cycles left'),fl.cap.map(c=>h('div',{class:'lg-meter','data-year':String(c.year),
  'data-left':String(c.left)},h('div',{class:'lg-meter-text'},h('strong',{},c.year+': '+c.left+' of '+(c.used+c.left)+' cycles left'),h('span',{class:'lg-small'},c.used+' used')),
  h('div',{class:'lg-meter-bar'},Array.from({length:c.used+c.left},(_,i)=>h('span',{class:i<c.used?'lg-pip lg-pip-used':'lg-pip'}))))))));
 const live=fl.freezes.filter(x=>x.state==='scheduled'||x.state==='active'),past=fl.freezes.filter(x=>!(x.state==='scheduled'||x.state==='active'));
 for(const x of live)out.push(freezeCard(x,a,true,f));
 out.push(freezeForm(fl,f,a,F));
 if(past.length)out.push(section('Freeze history',{'data-section':'freeze-history'},past.map(x=>freezeCard(x,a,false,f))));
 return out;
}
function freezeCard(x,a,live,f){
 const end=M.freezeEnd&&M.freezeEnd.freeze_id===x.freeze_id?M.freezeEnd:null,confirm=M.cancelFreeze===x.freeze_id;
 return card({class:'lg-card lg-freeze','data-freeze-id':x.freeze_id,'data-state':x.state,'data-selected':String(x.freeze_id===R.id)},
  h('div',{class:'lg-card-head'},h('h3',{class:'lg-h3'},(x.kind==='medical'?'Medical freeze':'Freeze')+' from '+longDate(x.start)),pill(FREEZE_STATE[x.state]||[x.state,'muted'],{'data-state':x.state})),
  h('div',{class:'lg-rows'},
   row('Length',plural(x.cycles,'billing cycle')),
   row(x.state==='ended_early'?'Ended':'Back on',longDate(x.state==='ended_early'?x.ended_on:x.resume_on)),
   row('Fee',x.kind==='medical'&&f.medical_waiver&&x.note&&x.note.state!=='rejected'?'Waived with your provider’s note':x.fee_cents?money(x.fee_cents)+' a cycle'+(x.note&&x.note.state==='rejected'?' (note rejected)':''):'Waived'),
   x.note?row('Provider note',x.note.filename+' · '+(NOTE_STATE[x.note.state]||x.note.state)):null,
   row('Requested',stamp(x.requested_at))),
  x.note?small('SHA-256 '+x.note.sha256,{class:'lg-small lg-hash','data-sha256':x.note.sha256,'data-document':'note'}):null,
  live&&x.state==='scheduled'?h('div',{},...banners('cancel-freeze-'+x.freeze_id),confirm?h('div',{class:'lg-confirm'},h('p',{},'Cancel this freeze? Your dues continue as usual.'),
   h('div',{class:'lg-actions'},btn('Yes, cancel the freeze','confirm-cancel-freeze',()=>act('cancel-freeze-'+x.freeze_id,async()=>{await write('freeze.end',{id:x.freeze_id});
    M.cancelFreeze=null;await committed('Freeze from '+longDate(x.start)+' cancelled.');}),'lg-btn lg-btn-primary'),btn('Keep it','keep-freeze',()=>{M.cancelFreeze=null;render();},'lg-btn lg-btn-ghost'))):
   h('div',{class:'lg-actions'},btn('Cancel freeze','cancel-freeze',()=>{M.cancelFreeze=x.freeze_id;render();},'lg-btn lg-btn-outline',{disabled:!can('freeze.end'),'data-freeze-id':x.freeze_id}),gateNote('freeze.end'))):null,
  live&&x.state==='active'?h('div',{},...banners('end-'+x.freeze_id),h('div',{class:'lg-actions'},btn('End early','end-early',()=>act('end-'+x.freeze_id,async()=>{
   const q=await call('freeze.quote',{id:x.freeze_id});M.freezeEnd={freeze_id:x.freeze_id,quote_id:q.quote_id,quote:q.quote,at:q.as_of};}),'lg-btn lg-btn-outline',
   {disabled:!can('freeze.end'),'data-freeze-id':x.freeze_id}),gateNote('freeze.end'))):null);
}
function freezeForm(fl,f,a,F){
 const set=(k,v)=>{F[k]=v;M.freezeQuote=null;if(M.refusal&&M.refusal.scope.startsWith('freeze'))M.refusal=null;render();};
 const q=M.freezeQuote;
 const opts=fl.start_options.map(s=>h('label',{class:'lg-choice','data-start':s,'data-earliest':String(s===fl.earliest_start)},
  h('input',{type:'radio',name:'start','data-field':'start',value:s,checked:F.start===s,onchange:()=>set('start',s)}),
  h('span',{class:'lg-choice-text'},h('strong',{},weekday(s)+', '+longDate(s)),
   s===fl.earliest_start?h('span',{class:'lg-tag lg-tag-accent'},'Earliest start'):s<fl.earliest_start?h('span',{class:'lg-small'},'Less than '+f.lead_days+' days ahead'):null)));
 const seg=(name,list,value)=>h('div',{class:'lg-seg',role:'group','data-field':name},list.map(([v,l])=>h('button',{type:'button','data-value':String(v),'aria-pressed':String(v===value),
  disabled:busy,onclick:()=>set(name,v)},l)));
 const note=F.kind==='medical'?h('div',{class:'lg-upload','data-upload':'note'},
  h('label',{class:'lg-field'},h('span',{},'Provider’s note (PDF, PNG or JPEG)'),h('input',{type:'file','data-field':'note',accept:'.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg',
   onchange:async e=>{const file=e.target.files[0];if(!file){F.note=null;render();return;}F.note=await readFile(file);render();}})),
  F.note?h('div',{class:'lg-file','data-sha256':F.note.sha256},icon('receipt'),h('div',{},h('strong',{},F.note.filename),
   h('span',{class:'lg-small'},F.note.bytes.toLocaleString('en-US')+' bytes · '+F.note.mime_type),h('span',{class:'lg-small lg-hash'},'SHA-256 '+F.note.sha256))):
   small('The club reviews the note; until then the fee is waived. Your note’s bytes stay with your membership record.')):null;
 const quoteCard=q?card({class:'lg-card lg-quote','data-quote':'freeze','data-quote-id':q.quote_id},
  h('h3',{class:'lg-h3'},'Your freeze quote'),
  h('div',{class:'lg-rows'},
   row('Starts',longDate(q.quote.start)),row('Last frozen day',longDate(q.quote.last_frozen_day)),row('Back on',longDate(q.quote.resume_on)),
   row('Freeze fee',q.quote.fee_per_cycle_cents?q.quote.fees.map(x=>money(x.cents)+' on '+shortDate(x.date)).join(', '):'Waived with your provider’s note'),
   row('Annual fee',q.quote.annual_fee_inside.length?q.quote.annual_fee_inside.map(x=>money(x.cents)+' on '+longDate(x.date)+', still charged').join('; '):'None falls inside'),
   q.quote.addons_affected.length?row('Also paused',joinAnd(q.quote.addons_affected.map(x=>x.name))):null,
   q.quote.sessions_affected.length?row('Training sessions cancelled',String(q.quote.sessions_affected.length)):null,
   q.quote.passes_affected.length?row('Guest passes cancelled',String(q.quote.passes_affected.length)):null,
   row('Dues after',money(q.quote.monthly_after_cents)+' a month from '+longDate(q.quote.resume_on)),
   row('Cycles left in '+q.quote.cap.year,q.quote.cap.left+' of '+(q.quote.cap.used+q.quote.cap.left)+'; this freeze uses '+q.quote.cycles)),
  quotedAt(q),...banners('freeze-quote'),
  h('div',{class:'lg-actions'},btn('Request freeze','request-freeze',()=>act('freeze-quote',async()=>{
   const args={start:q.args.start,cycles:q.args.cycles,kind:q.args.kind,quote_id:q.quote_id};if(q.args.kind==='medical'&&F.note)args.note={filename:F.note.filename,mime_type:F.note.mime_type,base64:F.note.base64,sha256:F.note.sha256};
   const r=await write('freeze.request',args);M.freezeQuote=null;M.freeze=null;
   await committed('Freeze scheduled from '+longDate(q.args.start)+(r.note?'; note SHA-256 '+r.note.sha256:'')+'.');}),'lg-btn lg-btn-primary lg-btn-wide',{disabled:!can('freeze.request')}),gateNote('freeze.request'))):null;
 return section('Request a freeze',{'data-section':'freeze-form'},card({class:'lg-card lg-form','data-form':'freeze'},
  h('fieldset',{class:'lg-fieldset'},h('legend',{},'Start on a billing date'),opts),
  h('div',{class:'lg-field'},h('span',{},'Length'),seg('cycles',Array.from({length:f.max_cycles-f.min_cycles+1},(_,i)=>[f.min_cycles+i,plural(f.min_cycles+i,'cycle')]),F.cycles)),
  h('div',{class:'lg-field'},h('span',{},'Reason'),seg('kind',[['standard','Standard'],['medical','Medical']],F.kind)),
  note,...banners('freeze-form'),
  q?null:h('div',{class:'lg-actions'},btn('Get quote','freeze-quote',()=>act('freeze-form',async()=>{const args={start:F.start,cycles:F.cycles,kind:F.kind};
   const r=await call('freeze.quote',args);M.freezeQuote={quote_id:r.quote_id,quote:r.quote,at:r.as_of,args};}),'lg-btn lg-btn-primary lg-btn-wide'))),
  quoteCard);
}
function freezeEndSheet(){
 const s=M.freezeEnd,q=s.quote,close=()=>{M.freezeEnd=null;if(M.refusal&&M.refusal.scope==='freeze-end')M.refusal=null;if(M.conflict&&M.conflict.scope==='freeze-end')M.conflict=null;render();};
 return [h('div',{class:'lg-scrim',onclick:close}),h('section',{class:'lg-sheet',role:'dialog','aria-modal':'true','aria-labelledby':'lg-sheet-title','data-sheet':'freeze-end',
  'data-freeze-id':s.freeze_id,'data-quote-id':s.quote_id},
  h('div',{class:'lg-sheet-grip'}),h('button',{type:'button',class:'lg-icon-btn lg-sheet-close','aria-label':'Close','data-action':'close-sheet',onclick:close},icon('close')),
  h('h2',{class:'lg-h2',id:'lg-sheet-title'},'End your freeze early'),
  h('div',{class:'lg-rows'},row('Freeze ends',longDate(q.end_on)),row('Prorated dues',money(q.prorated_cents)+' for '+q.left+' of '+q.days+' days'),
   row('Freeze fee credit',money(-q.fee_credit_cents)),row('Charged now',money(q.charge_cents)),q.card?row('Card',q.card.label||((q.card.brand==='debit'?'Debit':'Credit')+' card ending '+q.card.last4)):null),
  quotedAt(s),...banners('freeze-end',code=>code==='quote_stale'?btn('Get a new quote','requote',()=>act('freeze-end',async()=>{const r=await call('freeze.quote',{id:s.freeze_id});
   M.freezeEnd={freeze_id:s.freeze_id,quote_id:r.quote_id,quote:r.quote,at:r.as_of};}),'lg-btn lg-btn-small'):null),
  h('div',{class:'lg-sheet-actions'},btn('Confirm','confirm',()=>act('freeze-end',async()=>{await write('freeze.end',{id:s.freeze_id,quote_id:s.quote_id});
   M.freezeEnd=null;await committed('Freeze ended; '+money(q.charge_cents)+' charged.');}),'lg-btn lg-btn-primary lg-btn-wide',{disabled:!can('freeze.end')}),
   btn('Stay frozen','close-sheet',close,'lg-btn lg-btn-ghost lg-btn-wide')))];
}

// ---- Cancel ----
function cancelPage(d){
 const a=d.account,m=a.membership,ag=d.agreement,cx=ag.agreement.cancellation,qr=d.quote,refused=qr.refused||null;
 const out=[...pageHead('Cancel your membership','Your agreement asks for '+cx.notice_days+' days’ notice: a cancellation takes effect on the first billing date at least '+
  cx.notice_days+' days after we receive it, and no dues are charged that day.',homeBand(d),true)];
 const c=m.cancellation;
 if(refused&&refused.code==='already_effective'){
  out.push(refusalBanner(refused));
  if(c)out.push(cancellationCard(c,false));
 }else if(refused&&refused.code==='already_pending'&&c){
  out.push(cancellationCard(c,true));
 }else if(refused){
  out.push(refusalBanner(refused));
 }else{
  out.push(options(d));
  out.push(cancelQuote(d,qr));
 }
 const hist=(d.notices.notices||[]);
 if(hist.length)out.push(section('Cancellation history',{'data-section':'cancel-history'},card({class:'lg-card lg-list'},hist.map(n=>h('div',{class:'lg-hist','data-notice-id':n.notice_id,
  'data-cancellation-id':n.object_id,'data-subkind':n.subkind||'','data-selected':String(n.object_id===R.id)},icon(n.subkind==='reversed'?'undo':n.subkind==='effective'?'exit':'mail'),
  h('div',{},h('strong',{},noticeTitle(n.title)),h('span',{class:'lg-small'},stamp(n.sent_at))))))));
 out.push(small('Membership questions? Call your home club, '+cx.club.name+', or write to '+cx.club.address.line1+', '+cx.club.address.city+', '+cx.club.address.region+' '+cx.club.address.postal+'.',{class:'lg-small lg-contact'}));
 return out;
}
function cancellationCard(c,live){
 return card({class:'lg-card lg-pending','data-cancellation-id':c.cancellation_id,'data-state':c.state},
  h('div',{class:'lg-card-head'},h('h2',{class:'lg-h3'},live?'Cancellation requested':'Your membership has ended'),pill(CXL_STATE[c.state]||[c.state,'muted'],{'data-state':c.state})),
  h('p',{class:'lg-confirmation'},'Confirmation ',h('strong',{'data-confirmation':c.confirmation},c.confirmation)),
  h('div',{class:'lg-rows'},row(live?'Ends':'Ended',longDate(c.effective_on)),row('Last club day',longDate(c.last_club_day)),
   row('How',c.channel==='online'?'Online, in this portal':c.channel==='mail'?'By mail, processed by the club':'In person at the club'),
   live&&c.reversible_until?row('Reverse until',longDate(c.reversible_until)):null),
  live?h('div',{},...banners('reverse'),h('div',{class:'lg-actions'},btn('Reverse cancellation','reverse',()=>act('reverse',async()=>{const r=await write('cancel.reverse',{id:c.cancellation_id});
   await committed('Cancellation reversed (confirmation '+r.reversal_confirmation+'). Your membership continues.');}),'lg-btn lg-btn-primary lg-btn-wide',
   {disabled:!can('cancel.reverse'),'data-cancellation-id':c.cancellation_id}),gateNote('cancel.reverse'))):null);
}
function options(d){
 const a=d.account,m=a.membership,addons=d.household.addons.filter(x=>x.state==='active'),R2=M.remove||null;
 const onHome=m.plan.plan_id==='home_club',fz=d.agreement.agreement.terms.freeze;
 const opt=(key,ic,title,text,action,label,disabled,why,extra)=>h('article',{class:'lg-option','data-option':key},
  h('div',{class:'lg-option-head'},icon(ic,'lg-option-ic'),h('h3',{class:'lg-h3'},title)),h('p',{},text),
  btn(label,'option-'+key,action,'lg-btn lg-btn-outline lg-btn-wide',{disabled}),why?small(why,{'data-why':key}):null,extra||null);
 const removePanel=R2?h('div',{class:'lg-inline','data-inline':'remove'},
  h('fieldset',{class:'lg-fieldset'},h('legend',{},'Which add-on?'),addons.map(x=>h('label',{class:'lg-choice','data-member-id':x.member_id},
   h('input',{type:'radio',name:'remove','data-field':'member',value:x.member_id,checked:R2.member_id===x.member_id,onchange:()=>act('remove',async()=>{
    R2.member_id=x.member_id;M.removeQuote=null;const q=await call('plan.quote',{kind:'remove_member',id:x.member_id});M.removeQuote={member_id:x.member_id,quote_id:q.quote_id,quote:q.quote,at:q.as_of};})}),
   h('span',{class:'lg-choice-text'},h('strong',{},x.name),h('span',{class:'lg-small'},money(x.monthly_cents)+' a month'))))),
  M.removeQuote?h('div',{class:'lg-quote','data-quote':'remove','data-quote-id':M.removeQuote.quote_id},h('div',{class:'lg-rows'},
   row('Add-on ends',longDate(M.removeQuote.quote.effective_on)),row('Dues from then',money(M.removeQuote.quote.monthly_after_cents)+' a month, instead of '+money(M.removeQuote.quote.monthly_before_cents)),
   row('Charged now',money(M.removeQuote.quote.charge_now_cents))),quotedAt(M.removeQuote)):null,
  ...banners('remove',code=>code==='quote_stale'&&M.removeQuote?btn('Get a new quote','requote',()=>act('remove',async()=>{const q=await call('plan.quote',{kind:'remove_member',id:M.removeQuote.member_id});
   M.removeQuote={member_id:M.removeQuote.member_id,quote_id:q.quote_id,quote:q.quote,at:q.as_of};}),'lg-btn lg-btn-small'):null),
  M.removeQuote?h('div',{class:'lg-actions'},btn('Confirm removal','confirm-remove',()=>act('remove',async()=>{const rq=M.removeQuote,name=NAMES.get(rq.member_id)||'The';
   const r=await write('household.remove',{id:rq.member_id,quote_id:rq.quote_id});M.remove=null;M.removeQuote=null;
   await committed(first(name)+'’s add-on ends '+longDate(r.removal_effective)+'.');}),'lg-btn lg-btn-primary lg-btn-wide',{disabled:!can('household.remove')}),gateNote('household.remove')):null):null;
 return section('Before you cancel',{'data-section':'options'},h('p',{class:'lg-small'},'If you need a break or a lower price, these change your membership without ending it.'),
  h('div',{class:'lg-option-grid'},
   opt('freeze','snow','Freeze instead','Pause for '+fz.min_cycles+' to '+fz.max_cycles+' billing cycles instead of ending your membership; your plan and add-ons resume when the freeze ends.',()=>go('freeze'),'Freeze my membership',false,null),
   opt('switch','swap','Switch to Home Club','Pay the Home Club price from your next billing date. Your promotion and add-ons end with the switch.',
    ()=>go('membership',{view:'plans',then:()=>quotePlan('downgrade')}),'See the Home Club quote',onHome,onHome?'You are already on Home Club.':null),
   opt('remove','user-minus','Remove an add-on','Take a household member off your plan from your next billing date and lower your dues.',
    ()=>{M.remove=M.remove?null:{member_id:null};M.removeQuote=null;render();},M.remove?'Close':'Choose an add-on',!addons.length,addons.length?null:'There are no active add-ons on your membership.',removePanel)));
}
function cancelQuote(d,qr){
 const q=qr.quote,s=M.cancelSheet;
 if(!s)return h('div',{class:'lg-continue'},h('p',{class:'lg-small'},'Still want to go?'),btn('Continue to cancel','continue-cancel',()=>{M.cancelSheet={quote_id:qr.quote_id,quote:qr.quote,at:qr.as_of};render();
  requestAnimationFrame(()=>{const n=document.querySelector('[data-quote="cancel"]');if(n)n.scrollIntoView({block:'start'});});},'lg-btn lg-btn-ghost lg-btn-wide lg-continue-btn'));
 const sq=s.quote,ht=sq.how_to,addr=x=>x.line1+', '+x.city+', '+x.region+' '+x.postal;
 const sess=sq.sessions_forfeited||{count:0,packages:[]};
 return section('Your cancellation quote',{'data-section':'cancel-quote'},
  ht?h('div',{class:'lg-banner lg-info lg-howto','data-how-to':''},icon('mail'),h('div',{},h('strong',{},'How to cancel this agreement'),h('p',{},ht.clause),
   h('p',{class:'lg-address'},ht.club.name+' club · '+addr(ht.club.address)))):null,
  card({class:'lg-card lg-quote','data-quote':'cancel','data-quote-id':s.quote_id,'data-method':sq.method},
   h('div',{class:'lg-rows'},
    row('Membership ends',longDate(sq.effective_on)),row('Last club day',longDate(sq.last_club_day)),
    row('Still due',sq.charges_due.length?sq.charges_due.map(x=>money(x.cents)+' on '+longDate(x.date)).join('; '):'Nothing more'),
    row('Annual fee',sq.annual_fee?(sq.annual_fee.charged?'Charged on '+longDate(sq.annual_fee.date)+' (included above)':'No annual fee on '+longDate(sq.annual_fee.date)):'None'),
    sq.addons_ending.length?row('Add-ons ending',joinAnd(sq.addons_ending.map(x=>x.name))):null,
    row('Training sessions',sess.count?plural(sess.count,'session')+' forfeited'+(sess.packages.length?' (they expire '+longDate(sess.packages[0].expires_on)+' if unused)':''):'None forfeited'),
    (sq.passes_cancelled||[]).length?row('Guest passes cancelled',String(sq.passes_cancelled.length)):null,
    row('Method',sq.method==='online'?'Online, in this portal':'In person or by mail'),
    row('Reverse until',longDate(sq.reversible_until))),
   quotedAt(s),...banners('cancel-quote',code=>code==='quote_stale'?btn('Get a new quote','requote',()=>act('cancel-quote',async()=>{const r=await call('cancel.quote');
    M.cancelSheet={quote_id:r.quote_id,quote:r.quote,at:r.as_of};}),'lg-btn lg-btn-small'):null),
   h('div',{class:'lg-actions'},btn('Request cancellation','request-cancel',()=>act('cancel-quote',async()=>{const r=await write('cancel.request',{quote_id:s.quote_id});
    M.cancelSheet=null;await committed('We received your cancellation request (confirmation '+r.confirmation+'). Your membership ends '+longDate(r.effective_on)+'.');}),
    'lg-btn lg-btn-danger lg-btn-wide',{disabled:!can('cancel.request')}),gateNote('cancel.request'),
    btn('Keep my membership','keep',()=>{M.cancelSheet=null;render();},'lg-btn lg-btn-ghost lg-btn-wide'))));
}

function sheet(){
 if(pageKey()==='plans'&&M.sheet&&P.data)return h('div',{class:'lg-overlay','data-overlay':'sheet'},...planSheet());
 if(pageKey()==='freeze'&&M.freezeEnd&&P.data)return h('div',{class:'lg-overlay','data-overlay':'sheet'},...freezeEndSheet());
 return null;
}
const PAGES={overview,plans,billing,freeze:freezePage,cancel:cancelPage};

// ---- start: the access link opens a session; the fragment's page (if any) is kept ----
(async()=>{
 const q=new URLSearchParams(location.hash.slice(1)),token=q.get('access');
 Object.assign(R,parseRoute(location.hash));
 history.replaceState(null,'',location.pathname+hashOf());synced=location.hash;
 const root=document.getElementById('app');
 try{
  await loadMedia();
  if(token)({csrf:CSRF}=await http('/session','POST',{token}));else ({csrf:CSRF}=await http('/session'));
  const tools=await http('/api/tools');TOOLS=new Set(tools.tools.map(t=>t.name));
  try{CLUBS=(await call('clubs.list')).clubs;}catch{CLUBS=[];}
  await openPage();
 }catch(e){
  root.replaceChildren(h('header',{class:'lg-header'},h('span',{class:'lg-brand'},h('img',{class:'lg-wordmark',src:'/media/brand/wordmark.svg',alt:'Lungelot'}))),
   h('main',{class:'lg-main','data-state':'error'},h('h1',{class:'lg-h1'},'Open the access link'),refusalBanner({code:e.code||'request_failed',message:e.message})));
 }
})();

import {el} from '/shared/client.js';
const root=document.querySelector('#app');
const css=new CSSStyleSheet();
css.replaceSync(`
#app{--ink:#f7f7f7;--line:#424242;--soft:#303030;--muted:#b9b9b9;background:#121212;color:var(--ink);min-height:100vh}
.se-header{box-sizing:border-box;color:white;background:#000;min-height:120px;padding:12px max(24px,calc((100vw - 1140px)/2));display:flex;align-items:center;justify-content:space-between;gap:18px}
.se-wordmark{font-size:21px;font-weight:760;white-space:nowrap;display:flex;gap:10px;align-items:center}.se-mark{width:24px;height:24px;border-radius:50%;background:repeating-radial-gradient(ellipse at 46% 72%,#b7fac9 0 1px,#000 2px 4px);border:2px solid #b7fac9}
.se-head-note{display:flex;align-items:center;justify-content:center;gap:9px;min-width:44px;min-height:42px;padding:0 12px 0 5px;color:white;background:#242424;border:0;border-radius:999px;text-decoration:none;font-weight:700}.se-profile-avatar{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:white;border:1px solid #ddd;background:#373737;flex:none}.se-glyph{width:19px;height:19px;display:block;flex:none}.se-profile-avatar .se-glyph{width:22px;height:22px}
.se-frame{box-sizing:border-box;width:min(100%,852px);margin:auto;padding:23px 34px 70px}
.se-main{min-width:0;display:grid;gap:16px;color:var(--ink)}.se-main h1{font-size:clamp(26px,5vw,43px);letter-spacing:-.045em;line-height:1.12}.se-main h2{font-size:21px;line-height:1.22;letter-spacing:-.025em}.se-main h3{font-size:16px;font-weight:710}
.se-main h1[tabindex="-1"]:focus{outline:none}.se-main h1.se-keyboard:focus-visible{outline:2px solid #77f1a2;outline-offset:3px}
.se-intro{display:grid;gap:6px}.se-muted{color:var(--muted);font-size:14px}.se-card{padding:21px 24px;border:1px solid var(--line);border-radius:14px;background:#242424;display:grid;gap:12px;min-width:0}.se-primary-card{border-top:6px solid #a9c9b5}.se-primary-card h3{font-size:clamp(27px,5vw,39px);letter-spacing:-.045em;line-height:1.08}
.se-pill{background:#385147;color:#d4ffdf;width:max-content;max-width:100%;border-radius:20px;padding:3px 11px;font-size:13px;font-weight:700}.se-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.se-data{display:grid;gap:4px;background:var(--soft);padding:11px 13px;border-radius:9px}.se-data strong{font-size:15px;overflow-wrap:anywhere}
.se-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.se-main button{border-radius:999px;padding:9px 17px;background:#242424;color:white;border:1px solid #858585;font-weight:700;min-height:44px}.se-main button:hover,.se-head-note:hover{background:#3b3b3b}.se-main button:focus-visible,.se-head-note:focus-visible{outline:2px solid #77f1a2;outline-offset:3px}
.se-reason-actions{display:grid;gap:12px}.se-reason-actions>.se-keep-action{justify-content:flex-end;width:100%}.se-final-actions{display:grid;justify-items:end;gap:12px}.se-final-actions>.se-actions{justify-content:flex-end;width:100%}.se-local-notice{flex-basis:100%;width:100%;box-sizing:border-box;overflow-wrap:anywhere}
.se-main button:disabled{opacity:.65;cursor:default}
.se-main .se-primary{background:#1ed760;color:#000;border-color:transparent}.se-main .se-primary:hover{background:#5bef8d}.se-main .se-danger{background:#f7f7f7;color:#111;border-color:transparent}.se-main .se-danger:hover{background:white}
.se-free-payment .se-main{gap:0}.se-free-payment .se-main h1{font-size:clamp(32px,6vw,48px);margin:54px 0 34px}.se-main .se-payment-back{width:48px;height:48px;padding:0;justify-self:start;border:0;font-size:29px;line-height:1}.se-payment-plan{width:min(100%,400px);box-sizing:border-box;padding:15px 16px 0;border-radius:6px;background:#242424}.se-payment-plan p{margin:0 0 14px}.se-main .se-payment-plan button{background:transparent;width:100%;border:0;border-top:1px solid var(--line);border-radius:0;text-align:left;padding:10px 0}.se-main .se-payment-plan button:hover{background:var(--soft)}.se-payment-empty{text-align:center;margin:46px 0 0}.se-payment-empty p{margin:12px 0 0;font-size:14px}.se-empty{padding:42px 12px;text-align:center;color:var(--muted)}.se-group-actions button span:first-child{margin-left:0}.se-back-row{justify-self:start}.se-table{width:100%;border-collapse:collapse;table-layout:fixed}.se-table td,.se-table th{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.se-table td{vertical-align:top}.se-table td .se-muted{margin:4px 0 0}.se-table th{color:var(--muted)}.se-table tr:last-child td{border-bottom:0}
.se-steps{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0;padding:0;list-style:none;font-size:14px;color:var(--muted)}.se-steps li{padding:7px 0;border-bottom:2px solid var(--line)}.se-steps [aria-current=step]{font-weight:700;color:var(--ink);border-color:#1ed760}
.se-options{display:grid;gap:8px}.se-choice{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:9px}.se-choice:has(input:checked){border-color:#78d5a5;background:#233d31}
.se-faq{padding:8px 0;border-top:1px solid var(--line)}.se-faq summary{cursor:pointer;font-weight:700}.se-faq p{margin:8px 0 0}.se-choice input{width:auto;min-width:0;accent-color:#1ed760}.se-notice:not(:empty){background:#233d31;border-left:4px solid #70e6a0;border-radius:6px;padding:11px 13px;font-weight:620}.se-error:not(:empty){background:#492e35;border-color:#fa91a7}
.se-offer{display:grid;grid-template-columns:144px minmax(0,1fr);align-items:center;gap:24px;padding:16px;background:linear-gradient(105deg,#393d79,#721969);color:#fff;border-radius:7px;min-width:0}.se-offer img{display:block;width:100%;height:auto;border-radius:4px}.se-offer-copy{display:grid;gap:7px;min-width:0}.se-offer h2{font-size:23px;line-height:1.23}.se-offer small{font-size:12px;line-height:1.4}.se-main .se-offer-button{background:#fff;color:#111;border:0;justify-self:start;font-size:14px}.se-main .se-offer-button:hover{background:#e5e5e5}
@media(min-width:731px){.se-benefit-actions{justify-content:center}}
@media(max-width:730px){.se-offer{grid-template-columns:minmax(0,1fr);gap:12px}.se-offer img{width:104px}.se-offer h2{font-size:20px}}
.se-free-overview .se-main h1{font-size:26px}.se-free-overview .se-card{padding:17px 24px;gap:5px}.se-group-actions{display:grid;gap:0}
.se-main .se-overview-row{display:flex;align-items:center;justify-content:space-between;width:100%;padding:10px 4px;min-height:48px;font-size:15px;text-align:left;background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0}.se-main .se-overview-row:last-child{border-bottom:0}.se-main .se-overview-row:hover{background:var(--soft)}
.se-overview-row .se-row-label{display:flex;align-items:center;gap:12px;min-width:0}.se-overview-row .se-row-icon{flex:none;width:32px;height:32px;display:grid;place-items:center;background:#424242;color:#ddd;border-radius:5px}.se-overview-row .se-chevron{color:var(--muted);font-size:21px;margin-left:12px;flex:none}
.se-footer{background:#000;padding:27px max(24px,calc((100vw - 1140px)/2));color:var(--ink);display:flex;align-items:flex-start;justify-content:space-between;gap:25px;box-sizing:border-box}.se-footer .se-wordmark{font-size:17px}.se-footer .se-mark{width:18px;height:18px}.se-footer-nav{min-width:0;flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;max-width:720px}.se-footer-group{display:flex;align-items:flex-start;flex-direction:column;gap:8px;min-width:0}.se-footer-group strong{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}.se-footer-group a{font-size:13px;color:var(--ink);text-decoration:none;overflow-wrap:anywhere;line-height:1.3;padding:3px 0}.se-footer-group a:hover{text-decoration:underline}.se-footer-group a:focus-visible{outline:2px solid #77f1a2;outline-offset:3px}
.se-security-list{display:grid;gap:0;margin:0}.se-security-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}.se-security-row:last-child{border:0}.se-security-row dt{font-weight:650}.se-security-row dd{margin:0;color:var(--muted);overflow-wrap:anywhere;text-align:right}@media(max-width:730px){.se-footer{padding:19px 15px;flex-direction:column;gap:14px}.se-footer-nav{width:100%;gap:7px}.se-footer-group{gap:5px}.se-footer-group a{font-size:12px}.se-security-row{gap:8px}.se-header{gap:9px}.se-wordmark{font-size:19px}.se-head-note{gap:7px;padding-right:10px;font-size:14px}}
.se-free-manage,.se-manage{padding-top:30px}.se-plan-shell{padding:0;overflow:hidden;gap:0}.se-plan-banner{background:#cad8d1;color:#10241b;padding:36px 25px;min-height:115px}.se-plan-banner h2{font-size:32px}.se-plan-details{padding:20px 24px 25px;display:grid;gap:9px}.se-plan-details ul{display:grid;gap:3px;list-style:none;padding:0;margin:5px 0 9px}.se-plan-details li{font-size:16px;min-height:25px;display:flex;align-items:center;gap:8px}.se-plan-details li span{color:#78d5a5}.se-return-account{width:100%}
@media(max-width:730px){.se-header{min-height:61px}.se-frame{padding:23px 13px 38px}.se-card,.se-free-overview .se-card{padding:16px}.se-plan-shell{padding:0}.se-plan-banner{padding:24px 17px;min-height:82px}.se-plan-details{padding:16px}.se-main{gap:13px}.se-grid{grid-template-columns:1fr}.se-table td,.se-table th{padding:9px 4px;font-size:13px}}
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,css];
const area=el('section',{class:'se-main','aria-label':'Account details'});
const message=el('p',{class:'se-notice',role:'status','aria-live':'polite'});
// Original, simple line icons; no copied brand artwork or external assets.
const glyphPaths={
 profile:['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z','M4 21v-2a8 8 0 0 1 16 0v2'],
 manage:['M5 8h14M5 16h14','M9 5v6M15 13v6'],
 billing:['M4 5h16v14H4z','M4 10h16M7 15h4'],
 security:['M12 3l8 4v5c0 5-4 8-8 10-4-2-8-5-8-10V7z','M9 12l2 2 4-4'],
 activity:['M5 12a7 7 0 1 1 2 5','M5 6v6h6','M12 8v4l3 2'],
 library:['M12 20s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10z']
};
function glyph(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({class:'se-glyph',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
 for(const d of glyphPaths[name]){const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p);}
 return svg;
}
const brand=()=>el('strong',{class:'se-wordmark'},el('span',{class:'se-mark','aria-hidden':'true'}),'Echo Arbor');
const footerGroup=(title,links)=>el('div',{class:'se-footer-group'},el('strong',{},title),links.map(([label,page])=>el('a',{href:'#page='+page},label)));
const footer=el('footer',{class:'se-footer',role:'contentinfo'},brand(),el('nav',{class:'se-footer-nav','aria-label':'Account links'},
 footerGroup('Account',[['Your account','account'],['Sign-in and security','security']]),
 footerGroup('Subscription',[['Manage your plan','manage'],['Compare available plans','plans']]),
 footerGroup('Account activity',[['Order history','billing'],['Subscription history','activity'],['Saved library','library']])));
root.replaceChildren(el('header',{class:'se-header'},brand(),
 el('a',{class:'se-head-note',href:'#page=account','aria-label':'Profile, account overview'},el('span',{class:'se-profile-avatar','aria-hidden':'true'},glyph('profile')),'Profile')),
 el('div',{class:'se-frame'},area),footer);
const prefix='subscription-exit.';
const dateFmt=new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'});
const date=t=>dateFmt.format(new Date(t));
const price=(plan,minor=plan.renewal_minor)=>new Intl.NumberFormat('en-US',{style:'currency',currency:plan.currency,currencyDisplay:'code'}).format(minor/100);
const activeStatus={paid_active:'Active',cancellation_scheduled:'Ending at the next billing date',free:'Free'};
const decisions={cancel:'Cancellation scheduled',revoke:'Cancellation withdrawn'};
const historyLabel={subscription_started:'Subscription started',period_started:'Subscription renewed',cancellation_scheduled:decisions.cancel,cancellation_revoked:decisions.revoke,paid_access_ended:'Paid access ended'};
let csrf,allowed=new Set(),draft=null,result=null,view='account',generation=0,writing=false,routeEpoch=null;
const possible=n=>allowed.has(prefix+n);
const say=(s,error=false)=>{message.textContent=s;message.classList.toggle('se-error',error);};
const button=(label,fn,cls='')=>el('button',{type:'button',class:cls,onclick:()=>Promise.resolve().then(fn).catch(e=>say(friendly(e),true))},label);
const friendly=(e,read=false)=>read?'We could not load this page. Check your connection and try again.':({
 stale_version:'Your account changed while you were reviewing. Check the current plan below before continuing.',
 stale_preview:'This change is no longer available. Check your current plan below.',
 period_outside_scenario:'Billing details and subscription changes are currently unavailable.',
 cancellation_already_scheduled:'Your plan is already scheduled to end.',
 no_pending_cancellation:'There is no cancellation to withdraw.',
 free_account:'You are on Free. There is no paid subscription to cancel.',
 not_found:'This account item is no longer available.',
 permission_denied:'Changes are not available for this account view.',
 not_open:'This change is already closed.',
 already_confirmed:'This change was already confirmed. Check your subscription activity.'
}[e.code]||'We could not complete that change. Check your plan before trying again.');
async function http(url,data){
 const r=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(data)}:{});
 if(!r.ok)throw Error('Connection unavailable.');
 return r.json();
}
async function call(op,args={}){
 if(!possible(op))throw Object.assign(Error(),{code:'permission_denied',confirmedError:true});
 const r=await http('/api/call',{name:prefix+op,arguments:args});
 // Only a complete Core decision settles a write. A lost or unreadable reply
 // must be replayable with exactly the same id and version.
 if(typeof r?.status!=='string')throw Error('Incomplete response.');
 if(!['ok','committed'].includes(r.status))throw Object.assign(Error(),{confirmedError:r.applied===false,code:r.status});
 return r;
}
const muted=(text)=>el('p',{class:'se-muted'},text);
const card=(heading,...kids)=>el('section',{class:'se-card'},el('h2',{},heading),...kids);
const data=(heading,text)=>el('div',{class:'se-data'},muted(heading),el('strong',{},text));
const actions=(...kids)=>el('div',{class:'se-actions'},...kids);
const available=x=>x.entitlement.access==='paid'&&(!x.entitlement.transition_consumed||Date.parse(x.virtual_now)<Date.parse(x.entitlement.period_end));
function heading(title,text){return el('div',{class:'se-intro'},el('h1',{},title),text?muted(text):'');}
function table(cols,rows){
 return el('table',{class:'se-table'},el('thead',{},el('tr',{},cols.map(c=>el('th',{scope:'col'},c)))),el('tbody',{},rows.map(row=>el('tr',{},row.map(value=>el('td',{},value))))));
}
function planCard(x){
 const e=x.entitlement, active=e.entitlement==='paid_active', paid=e.access==='paid', can=available(x), amount=price(x.plan);
 const dateNote=e.effective_end?'Your access will change to Free on '+date(e.effective_end)+'.':'';
 const detail=paid?(e.entitlement==='cancellation_scheduled'?dateNote:can?'Your current billing period ends '+date(e.period_end)+'.':'Paid access is active, but your next billing date is unavailable.'):(e.effective_end?'Paid access ended on '+date(e.effective_end)+'.':'Listen with ads on Echo Arbor Free.');
 const n=card('Your plan',el('h3',{},paid?x.plan.name:'Echo Arbor Free'),el('p',{class:'se-pill'},active&&!can?'Active · billing details unavailable':activeStatus[e.entitlement]),
   el('p',{},detail),el('div',{class:'se-grid'},
    data('Next bill',active&&can&&e.renewal==='scheduled'?amount+' on '+date(e.period_end):active?'Billing date unavailable':'No upcoming bill'),
    data('Payment method',paid?'Managed by Echo Arbor':'No payment method needed')));
 n.classList.add('se-primary-card');
 return n;
}
function premiumOffer(x){
 const monthly=price(x.plan,x.plan.price_notice_active?1299:1199); // Individual public rates from the shipped catalogue, not the account's tier.
 return el('section',{class:'se-offer','aria-label':'Premium Individual offer'},
  el('img',{src:'/premium-offer.png',alt:'Earphones resting on a wooden desk',width:144,height:144}),
  el('div',{class:'se-offer-copy'},el('h2',{},'Listen without limits. Try 3 months of Premium Individual for $0.'),
   el('p',{},'Only '+monthly+'/month after. Cancel anytime.'),
   el('small',{},'Premium Individual only. $0 for 3 months, then '+monthly+' per month. Offer only available if you have not tried Premium before. Terms apply. Offer ends December 31, 2026.'),
   button('Try 3 months for $0',()=>display('plans','New subscriptions are not available here.'),'se-offer-button')));
}
function benefitCard(plan){
 const tier=plan.name;
 return card('Compare your benefits',table(['Feature',tier,'Free'],[
  ['Listen to saved favourites','Included','Included'],
  ['Ad-free listening','Included','Not included'],
  ['Offline playback','Included','Not included'],
  ['Choose any track','Included','Limited playback']
 ]),muted('Your favourites remain saved when the plan changes.'));
}
function write(bar,label,op,args,version,token,done,cls='se-primary'){
 if(!possible(op))return;
 let pending;
 const b=button(label,async()=>{
  if(writing||token!==generation)return;
  pending??={...args,expected_version:version,request_id:crypto.randomUUID()};
  writing=true;
  for(const node of area.querySelectorAll('button'))node.disabled=true;
  let out;
  try{
   out=await call(op,pending);
  }catch(e){
   if(generation!==token)return;
   if(e.confirmedError){
    // Never replay a rejected version or silently confirm against a newer one.
    pending=null;
    await display('manage',{error:friendly(e)},'replace');
   }else{
    b.disabled=false;b.textContent='Retry '+label;
    // Keep the exact pending request, and place uncertainty next to its retry.
    // Do not re-enable competing changes while the result is unknown.
    message.classList.add('se-local-notice');bar.append(message);
    say('We did not get a response. Retry this request or check your subscription activity.',true);
    b.focus({preventScroll:true});bar.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   return;
  }finally{writing=false;}
  pending=null;
  if(generation===token)await done(out);
 },cls);
 bar.append(b);
}
function stateHistory(x){
 const events=x.history.filter(e=>historyLabel[e.kind]).map(e=>({...e}));
 // History is in event order. Attach each already-recorded receipt once;
 // live confirmations then follow in Core append order, even at a fixed clock.
 const unpaired=new Map();
 for(const e of events){
  const key=e.kind+'|'+Date.parse(e.at);
  if(!unpaired.has(key))unpaired.set(key,[]);
  unpaired.get(key).push(e);
 }
 for(const r of x.receipts){
  const kind=r.action==='cancel'?'cancellation_scheduled':'cancellation_revoked';
  const matched=unpaired.get(kind+'|'+Date.parse(r.confirmed_at))?.shift();
  if(matched)matched.effective_at=r.effective_at;
  else events.push({at:r.confirmed_at,kind,effective_at:r.effective_at});
 }
 const end=x.entitlement.effective_end;
 if(x.entitlement.access==='free'&&end&&!events.some(e=>e.kind==='paid_access_ended'&&Date.parse(e.at)===Date.parse(end))){
  events.push({at:end,kind:'paid_access_ended'});
 }
 // Stable sort: reverse append order wins timestamp ties, never label or ID.
 return events.reverse().sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
function activityDetail(plan,event){
 if(event.amount_minor!==undefined)return price(plan,event.amount_minor);
 if(event.kind==='paid_access_ended')return 'Free plan started';
 if(!event.effective_at)return '—';
 return (event.kind==='cancellation_revoked'?'Renews on ':'Paid access until ')+date(event.effective_at);
}
function startChange(x,bar,token,action){
 const cancel=action==='cancel';
 write(bar,cancel?'Cancel subscription':'Withdraw cancellation',cancel?'prepare_cancellation':'prepare_revocation',{},x.version,token,async r=>{
   draft=r.preview.id;result=null;routeEpoch=r.version.epoch;await display(cancel?'benefits':'confirm');
 },cancel?'se-danger':'se-primary');
}
const titles={account:'Account overview',manage:'Manage subscription',billing:'Payment and order history',
 security:'Account security',activity:'Subscription activity',library:'Saved favourites',plans:'Compare plans',
 benefits:'Before you cancel',reason:'Optional feedback',confirm:'Review your change',result:'Subscription confirmation'};
const flow=new Set(['benefits','reason','confirm','result']);
const pages=new Set(Object.keys(titles));
const routePrefix='se-route:'+location.pathname+':';
const routeTokenByTarget=new Map();
function parseRoute(){
 const p=new URLSearchParams(location.hash.slice(1)), name=p.get('page'), key=p.get('view');
 let saved=null;
 if(flow.has(name)&&/^[a-f0-9-]{36}$/.test(key||'')){
  try{saved=JSON.parse(localStorage.getItem(routePrefix+key));}catch{}
  if(saved?.page!==name)saved=null;
 }
 return {page:pages.has(name)?name:'account',ref:saved?.ref??null,epoch:saved?.epoch??null,unknown:!pages.has(name)&&name!==null,legacy:p.has('ref')||p.has('epoch')};
}
function href(target){return '#page='+target;}
function syncRoute(target,mode){
 if(mode==='read')return;
 let next=href(target);
 const ref=target==='result'?result?.id:flow.has(target)?draft:null;
 if(ref&&Number.isSafeInteger(routeEpoch)){
  const entry={page:target,ref,epoch:routeEpoch};
  const identity=JSON.stringify(entry);
  let token=routeTokenByTarget.get(identity);
  if(!token){token=crypto.randomUUID();routeTokenByTarget.set(identity,token);}
  localStorage.setItem(routePrefix+token,identity);
  next+='&view='+token;
 }
 if(location.hash===next)return;
 const from=parseRoute();
 if(mode==='push')history.replaceState({...history.state,seScroll:window.scrollY},'',location.href);
 const previousStep=mode==='push'&&ref&&from.ref===ref&&from.epoch===routeEpoch?from.page:null;
 history[mode==='replace'?'replaceState':'pushState']({previousStep,previousPage:mode==='push'?from.page:null},'',next);
}
function backStep(target){
 // Only traverse an actual predecessor for this same draft. A pasted link
 // in a new tab should stay in this App, not leave it for an unrelated site.
 if(history.state?.previousStep===target)history.back();
 else return display(target,'','replace');
}
function steps(current){
 return el('nav',{'aria-label':'Cancellation progress'},el('ol',{class:'se-steps'},
  ['Plan benefits','Optional feedback','Final review'].map((label,i)=>
   el('li',i+1===current?{'aria-current':'step'}:{},(i+1)+'. '+label))));
}
function changeDetails(x,cancel,effectiveDate=x.entitlement.period_end){
 const e=x.entitlement;
 return el('div',{class:'se-grid'},
  data('Current plan',x.plan.name),
  data(cancel?'Paid access ends':'Next billing date',date(effectiveDate)+' (UTC)'),
  data(cancel?'Plan after the change':'Plan after withdrawal',cancel?'Echo Arbor Free':x.plan.name),
  data(cancel?'Next renewal after cancellation':'Renewal amount',cancel?'No further paid renewal':price(x.plan)+' per month'));
}
function faq(question,answer){
 return el('details',{class:'se-faq'},el('summary',{},question),el('p',{},answer));
}
function returnAccount(){
 if(history.state?.previousPage==='account')history.back();
 else return display('account');
}
const backToAccount=()=>button('Back to account',returnAccount,'se-back-row');
const libraryNote='Your favourites remain in your library.';
function nextStep(page){return button('Continue',()=>display(page),'se-primary');}
// A new screen may put a different action under the preceding click.
// Require a fresh activation after the double-click interval, including on history navigation.
const STEP_GUARD_MS=550;
let renderedHash;
async function display(target=view,notice='',mode='push',route=null){
 const restoreScroll=mode==='read'&&Number.isFinite(history.state?.seScroll)?history.state.seScroll:0;
 if(route?.unknown||route?.legacy)history.replaceState(null,'',href(target));
 else syncRoute(target,mode);
 const transitioning=renderedHash!==undefined;
 renderedHash=location.hash;
 if(route?.unknown)notice='Page not found. Here is your account overview.';
 view=target;const token=++generation;
 const keyboardNav=document.activeElement?.matches('button:focus-visible,a:focus-visible,input:focus-visible');
 message.classList.remove('se-local-notice');
 area.replaceChildren(heading(titles[target]),message);say('');
 try{
  const x=await call('read_status');if(token!==generation)return;
  const e=x.entitlement, bar=actions();
  const freshFree=e.access==='free'&&e.effective_end===null;
  root.querySelector('.se-frame').classList.toggle('se-free-overview',freshFree&&target==='account');
 root.querySelector('.se-frame').classList.toggle('se-free-manage',freshFree&&target==='manage');
  root.querySelector('.se-frame').classList.toggle('se-manage',!freshFree&&target==='manage');
  root.querySelector('.se-frame').classList.toggle('se-free-payment',freshFree&&target==='billing');
  const matchingEpoch=route?route.epoch===x.version.epoch:routeEpoch===x.version.epoch;
  const ref=route?.ref||(route?null:target==='result'?result?.id:draft);
  const currentDraft=matchingEpoch?x.open_previews.find(p=>p.id===ref):undefined;
  const draftNow=currentDraft&&(target==='confirm'||currentDraft.action==='cancel')?currentDraft:undefined;
  if(flow.has(target)){
   routeEpoch=x.version.epoch;
   draft=draftNow?.id??null;
   if(target==='result')result=matchingEpoch?x.receipts.find(r=>r.id===ref):null;
  }
  const readOnly=!possible('confirm');
  if(target==='account'){
   const row=(label,page)=>{const b=button(label,()=>display(page),'se-overview-row');b.replaceChildren(el('span',{class:'se-row-label'},el('span',{class:'se-row-icon','aria-hidden':'true'},glyph(page)),label),el('span',{class:'se-chevron','aria-hidden':'true'},'›'));return b;};
   const group=(title,...controls)=>card(title,el('div',{class:'se-group-actions'},...controls));
   area.replaceChildren(heading('Account overview',freshFree?'':x.account_name),...(freshFree&&Date.parse(x.virtual_now)<Date.parse('2027-01-01T00:00:00Z')?[premiumOffer(x)]:[]),planCard(x),
    group('Subscription',row('Manage subscription','manage')),
    group('Payment',row('View order history','billing')),
    group('Security',row('Account security','security')),
    group('Activity',row('View subscription activity','activity')),
    group('Library',row('View saved favourites','library')),message);
   if(notice)area.firstElementChild.after(message);
  }else if(target==='manage'&&freshFree){
   const rows=['One Free account','Ad-supported listening','Streaming only','Limited playback choices','No upcoming bill','No payment method needed'];
   area.replaceChildren(heading('Manage subscription'),
    el('section',{class:'se-card se-plan-shell','aria-label':'Current Free plan'},
     el('div',{class:'se-plan-banner'},el('h2',{},'Echo Arbor Free')),
     el('div',{class:'se-plan-details'},el('h3',{},'Subscription options'),
      muted('There is no paid plan to cancel.'),
      el('ul',{},rows.map(row=>el('li',{},el('span',{'aria-hidden':'true'},'✓'),row))),
      button('Back to account',returnAccount,'se-return-account'))),message);
  }else if(target==='manage'){
   area.append(planCard(x));
   const ongoing=x.open_previews.at(-1);
   if(available(x)&&!readOnly){
    if(ongoing){
     bar.append(button('Resume last unfinished change',()=>{
      draft=ongoing.id;result=null;routeEpoch=x.version.epoch;
      return display(ongoing.action==='cancel'?'benefits':'confirm');
     },'se-primary'));
    }else startChange(x,bar,token,e.entitlement==='cancellation_scheduled'?'revoke':'cancel');
   }else bar.append(muted(e.access==='free'?'There is no paid plan to cancel.':'No subscription change is available.'));
   area.append(card('Subscription options',
      available(x)&&!readOnly?muted(e.entitlement==='cancellation_scheduled'?'Keep your plan if you have changed your mind.':'Review or change your subscription.'):null,
      bar,actions(backToAccount())));
  }else if(target==='plans'){
   area.append(backToAccount(),card('Monthly plans',
    el('div',{class:'se-grid'},data('Echo Arbor Free','Free with ads'),data(x.plan.name,price(x.plan,x.plan.public_minor)+' per month')),
    muted('Your current plan: '+(e.access==='free'?'Echo Arbor Free':x.plan.name)+'.')),
    benefitCard(x.plan));
  }else if(target==='billing'){
   const billing=stateHistory(x).filter(r=>r.amount_minor!==undefined);
   if(freshFree&&!billing.length){
    const back=button('‹',returnAccount,'se-payment-back');back.setAttribute('aria-label','Back to account');
    area.replaceChildren(back,el('h1',{},'Payment history'),
     el('section',{class:'se-payment-plan','aria-label':'Current subscription'},
      el('p',{},'You are currently on our free service.'),button('View plans',()=>display('plans'))),
     el('section',{class:'se-payment-empty','aria-labelledby':'se-no-payments'},
      el('h2',{id:'se-no-payments'},'No payments found'),el('p',{},'You have no payments or refunds from the past two years.')),message);
   }else{
    area.append(backToAccount());
    const previous=billing[0]?.amount_minor;
    const rateChange=x.plan.price_notice_active&&previous!==undefined&&previous!==x.plan.renewal_minor&&e.renewal==='scheduled';
    area.append(card('Order history',rateChange?muted('Your monthly rate changes from '+price(x.plan,previous)+' to '+price(x.plan)+' on '+date(e.period_end)+' (UTC).'):null,
     billing.length?
     table(['Date (UTC)','Description','Amount'],billing.map(r=>[date(r.at),historyLabel[r.kind],price(x.plan,r.amount_minor)])):
     el('p',{class:'se-empty'},'No payments found')));
   }
  }else if(target==='security'){
   // The approved account binding exposes its name, not an email or a
   // password. A successful /session and read_status prove this local
   // account session; the Web Host authenticates its access link.
   const securityRow=(label,value)=>el('div',{class:'se-security-row'},el('dt',{},label),el('dd',{},value));
   area.append(backToAccount(),card('Sign-in and security',
    el('dl',{class:'se-security-list'},securityRow('Account name',x.account_name),securityRow('Sign-in status','Signed in'),
     securityRow('Login method','Account access link'),securityRow('Email address','Not available in this account view')),
    muted('This page is read-only. Email and password changes are not available here.')));
  }else if(target==='library'){
   const saved=[...e.saved].sort((a,b)=>Date.parse(b.saved_at)-Date.parse(a.saved_at));
   const credits=s=>{const parts=(s.media_type==='track'?[s.artist,s.album]:s.media_type==='podcast'?['Podcast',s.show!==s.title?s.show:null,s.publisher]:[]).filter(x=>typeof x==='string'&&x.trim());return parts.length?muted(parts.join(' · ')):null;};
   area.append(backToAccount(),card('Your favourites',saved.length?table(['Title','Date saved (UTC)'],saved.map(s=>[el('div',{},el('strong',{},s.title),credits(s)),date(s.saved_at)])):el('p',{},'No favourites saved yet.')));
  }else if(target==='activity'){
   const events=stateHistory(x);
   area.append(backToAccount(),card('Subscription history',events.length?
    table(['Date (UTC)','Activity','Details'],events.map(r=>[date(r.at),historyLabel[r.kind],activityDetail(x.plan,r)])):
    el('p',{},'No subscription activity yet.')));
  }else if(target==='result'){
   if(!result){
    area.append(card(ref?'This confirmation is unavailable':'No confirmation selected',
     el('p',{},ref?'This link no longer points to a confirmation in the current account state.':'No change is in progress for this link. View subscription activity to see confirmed changes.'),
     actions(button('View subscription activity',()=>display('activity'),'se-primary'),backToAccount())));
    return;
   }
   const cancel=result.action==='cancel';
   // Core appends receipts in decision order; several can share a timestamp.
   // A historic receipt must never predict the current plan from an old decision.
   const superseded=result!==x.receipts.at(-1);
   if(superseded||Date.parse(result.effective_at)<=Date.parse(x.virtual_now)){
    const detail=superseded
     ?(cancel?'This cancellation was later withdrawn.':'A new cancellation was scheduled after this withdrawal.')
     :(cancel?'Paid access ended on ':'The cancellation was withdrawn before ')+date(result.effective_at)+' (UTC).';
    area.replaceChildren(heading('Subscription confirmation'),
     card(decisions[result.action],muted('Confirmed '+date(result.confirmed_at)+' (UTC).'),el('p',{},detail)),
     planCard(x),actions(button('View subscription activity',()=>display('activity'),'se-primary'),backToAccount()),message);
    return;
   }
   area.replaceChildren(heading(decisions[result.action]),card(cancel?'Your plan will change to Free':'Your plan stays active',
     el('p',{},cancel?'Your paid access continues until '+date(result.effective_at)+' (UTC). Then your plan changes to Free.':'Your scheduled cancellation was withdrawn. Your plan continues after '+date(result.effective_at)+' (UTC).'),
     changeDetails(x,cancel,result.effective_at),muted('Confirmed '+date(result.confirmed_at)+' (UTC).'),
     muted('Your favourites remain in your library.'),actions(button('Back to account',()=>display('account'),'se-primary'),button('View subscription activity',()=>display('activity')))),message);
  }else if(!draftNow){
   area.append(card(ref?'This change cannot continue':'No change in progress',
    el('p',{},ref?'This change is no longer open. Check your current plan before continuing.':'There is no change in progress for this link. Open your plan to start or resume a change.'),
    actions(button(ref?'Reload plan':'Manage subscription',()=>display('manage'),'se-primary'),backToAccount())));
  }else{
   const cancel=draftNow.action==='cancel';
   const back=actions();
   back.classList.add('se-keep-action');
   write(back,cancel?'Keep current plan':'Keep cancellation','abandon',{preview_id:draftNow.id},x.version,token,async()=>{draft=null;await display('manage','Your plan was not changed.');},'');
   if(target==='benefits'){
    const stepActions=actions(nextStep('reason'),back);stepActions.classList.add('se-benefit-actions');
    area.replaceChildren(heading('Before you cancel','Compare your plan with Free before making a change.'),steps(1),benefitCard(x.plan),
      card('Your current access',changeDetails(x,true),faq('Will I lose my saved favourites?',libraryNote),
       stepActions),message);
   }else if(target==='reason'){
    const key='se-reason:'+routeEpoch+':'+draftNow.id, previous=sessionStorage.getItem(key);
    const choice=(val,label)=>{
     const radio=el('input',{type:'radio',name:'reason',value:val});
     radio.checked=previous===val;
     radio.addEventListener('change',()=>{if(radio.checked)sessionStorage.setItem(key,val);});
     return el('label',{class:'se-choice'},radio,label);
    };
    area.replaceChildren(heading('What made you decide to leave?','Feedback is optional.'),steps(2),
      card('Help us improve',muted('Choose one reason or continue without answering.'),
       el('div',{class:'se-options',role:'group','aria-label':'Reason for leaving'},
        choice('price','The price'),choice('usage','I do not listen often'),choice('elsewhere','I use another service'),choice('other','Another reason'))),
      card('Review before making a change',el('p',{},'Your '+x.plan.name+' plan has not changed. You can review the effective date and what happens to your account on the next page.'),
       // Keep the preview-discard decision away from the preceding Continue,
       // including on wrapped narrow layouts; users can still choose it intentionally.
       el('div',{class:'se-reason-actions'},actions(nextStep('confirm'),button('Back',()=>backStep('benefits'))),back)),message);
   }else{
    const yes=actions();
    write(yes,cancel?'Confirm cancellation':'Confirm withdrawal','confirm',{preview_id:draftNow.id},x.version,token,async r=>{result=r.receipt;draft=null;routeEpoch=r.version.epoch;await display('result');},cancel?'se-danger':'se-primary');
    area.replaceChildren(heading(cancel?'Confirm cancellation':'Keep your subscription','Review your change before confirming.'),
     ...(cancel?[steps(3)]:[]),
     card('What happens next',changeDetails(x,cancel),el('p',{},cancel?'Your plan will change to Free on '+date(e.period_end)+' (UTC).':'Your '+x.plan.name+' plan will continue after '+date(e.period_end)+' (UTC) at '+price(x.plan)+' per month.'),
      faq('What happens to my saved favourites?',libraryNote)),
     card('Review your decision',el('p',{},cancel?'Nothing changes until you confirm. After scheduling, you can withdraw the cancellation from Manage subscription before paid access ends.':'Confirming removes the scheduled end of your paid access. If you leave this review, the cancellation remains scheduled.'),
      // Keep both final write controls physically separate from the left-hand
      // Continue/Withdraw on the preceding page; no delay is needed to distinguish intent.
      el('div',{class:'se-final-actions'},yes,back),cancel?actions(button('Back',()=>backStep('reason'))):null),message);
   }
  }
  if(notice)say(notice.error||notice,Boolean(notice.error));
 }catch(e){
  if(token===generation){
   say(friendly(e,true),true);
   // Preserve the requested route, including the preview/receipt reference.
   area.append(actions(button('Reload plan',()=>display(target,notice,'read',parseRoute())),backToAccount()));
  }
 }finally{
  if(token===generation){
   // A freshly loaded document has no previous App button to click through.
   // Keep initial keyboard tab traversal immediately available.
   if(transitioning){
    const controls=[...area.querySelectorAll('button:not(:disabled)')];
    for(const control of controls)control.disabled=true;
    setTimeout(()=>{
     if(token!==generation)return;
     for(const control of controls)if(area.contains(control))control.disabled=false;
    },STEP_GUARD_MS);
   }
   const title=area.querySelector('h1');
   title.tabIndex=-1;
   if(keyboardNav)title.classList.add('se-keyboard');
   title.focus({preventScroll:true});
   document.title=title.textContent+' · Echo Arbor';
   window.scrollTo({left:0,top:restoreScroll,behavior:'instant'});
  }
 }
}
async function init(){
 history.scrollRestoration='manual';
 const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token)history.replaceState(null,'',href('account'));
 ({csrf}=await http('/session',token?{token}:undefined));
 allowed=new Set((await http('/api/tools')).tools.map(t=>t.name));
 const restore=()=>{if(renderedHash===location.hash)return;const route=parseRoute();void display(route.page,'','read',route);};
 window.addEventListener('popstate',restore);window.addEventListener('hashchange',restore);
 const route=parseRoute();await display(route.page,'','read',route);
}
init().catch(e=>{area.append(message);say(friendly(e,true),true);});

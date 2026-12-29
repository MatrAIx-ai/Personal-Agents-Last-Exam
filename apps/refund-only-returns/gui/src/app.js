import {el} from '/shared/client.js';
// Web Host serves the App controller and the shared baseline CSS; declare the scoped layout here.
const layout=new CSSStyleSheet();
layout.replaceSync(`
#app { width:min(calc(100% - 32px),1120px); margin:0 auto; color:#22233b; font-size:16px; }
#app .toolbar { padding:22px 0; }
#app .brand small { color:#514c66; font-size:14px; }
#app article { padding:clamp(14px,3vw,28px); }
#app nav.actions { gap:8px; display:flex; justify-content:flex-start; align-items:center; margin:0 0 24px; }
#app button { font-size:14px; min-height:44px; }
#app button[aria-current] { box-shadow:inset 0 -3px #614bd6; font-weight:700; }
#app button:focus-visible,#app input:focus-visible { outline:3px solid #583dd2; outline-offset:3px; }
#app input { font-size:16px; min-height:44px; }
#app h2 { font-size:clamp(1.5rem,3vw,2rem); margin:0 0 18px; }
#app h2:focus { outline:none; }
#app h3 { font-size:18px; margin:0 0 12px; }
#app p,#app small { line-height:1.55; }
#app .quiet,#app .metadata-line span,#app small { color:#514c66; font-size:14px; }
#app .metadata-line { font-size:14px; flex-wrap:wrap; gap:4px 16px; }
#app .tag { background:#ede8ff; color:#3d2b85; min-height:28px; font-size:13px; }
#app .form-error { color:#9a2638; font-size:14px; }
#app .form-error:empty { display:none; }
#app .result { padding:12px 16px; border:1px solid #68a688; border-radius:8px; background:#eef8f1; color:#12593b; font-weight:650; font-size:16px; margin:0 0 18px; }
#app .result-error { padding:12px 16px; border:1px solid #b54d5d; border-radius:8px; background:#fff1f2; color:#9a2638; font-weight:650; margin:0 0 18px; }
#app [hidden].result-error,#app .result[hidden] { display:none; }
#app .lookup-panel { max-width:25rem; margin:28px auto; border-radius:6px; }
#app .lookup-panel h2 { text-align:center; }
#app .steps,#app .progress { display:flex; flex-wrap:wrap; list-style:none; gap:10px; padding:0; margin:12px 0 18px; }
#app .steps li,#app .progress li { padding:8px 12px; border-top:3px solid #d8d2e9; flex:1 1 110px; font-size:14px; }
#app .steps [aria-current],#app .progress [aria-current] { color:#382686; font-weight:700; border-color:#624bd2; }
#app .line-item { display:grid; grid-template-columns:1fr auto; gap:7px; padding:14px 0; border-bottom:1px solid #d8d2e9; margin-bottom:8px; }
#app .history { margin:18px 0; }
#app .history-list { display:grid; gap:12px; }
#app .history-list .row-bottom { margin-bottom:4px; }
#app .utility { margin:14px 0 0; }
#app .portal-grid { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); align-items:start; gap:clamp(12px,2vw,22px); }
#app .portal-card { background:white; min-width:0; border:1px solid #dfdbea; border-radius:12px; padding:clamp(14px,2vw,24px); }
#app .portal-summary { background:#f7f4ff; }
#app .brand-mark { display:grid; place-items:center; width:40px; height:40px; border-radius:11px; background:#37247c; color:#fff; font-size:23px; }
#app .merchandise.with-photo { align-items:center; display:grid; grid-template-columns:68px minmax(0,1fr); gap:14px; }
#app .item-photo { display:block; }
#app .item-art { display:block; object-fit:contain; background:white; width:68px; height:68px; border:1px solid #dfdbea; border-radius:9px; }
#app .lookup-panel .lead { color:#514c66; text-align:center; max-width:36ch; margin:0 auto 15px; }
#app .lookup-policy { border-top:1px solid #e3dfec; padding-top:13px; margin:0 auto 17px; color:#514c66; text-align:center; }
#app .lookup-policy p+p { margin-top:9px; }
#app .lookup-footnote { padding:12px 0 0; margin:15px 0 0; color:#514c66; border-top:1px solid #e3dfec; }
#app nav.actions:empty { display:none; }
#app .primary { background:#37247c; border-color:#37247c; }
#app .primary:hover { background:#4b3492; }
#app .lookup-panel form { display:grid; gap:12px; }
#app .lookup-panel .actions button { width:100%; }
#app .request-heading { font-size:clamp(1.5rem,3vw,2rem); }
#app .portal-summary .amount { margin:4px 0 12px; color:#312064; font-size:clamp(1.75rem,4vw,2.5rem); font-weight:750; line-height:1.1; }
#app .portal-actions { display:grid; gap:10px; margin-top:16px; }
#app .portal-actions button { width:100%; }
#app .next { background:#f6f3fe; border-radius:8px; padding:14px; margin-top:18px; }
#app .next h3 { margin:0 0 6px; }
#app .next p { margin:0; }

#app[data-view=review] .review-details { min-height:100vh; }
#app[data-view=review] .review-decisions { max-width:36rem; margin:24px 0; }
#app[data-view=status] .portal-grid { align-items:stretch; }
#app[data-view=status] .status-cards { display:grid; gap:8px; margin:12px 0; }
#app[data-view=status] .status-card { display:block; min-height:84px; border:1px solid #e0dcec; border-radius:8px; padding:10px 12px; background:#fff; }
#app[data-view=status] .status-card h3 { margin:0 0 4px; font-size:15px; }
#app[data-view=status] .status-card p { margin:0; color:#514c66; font-size:14px; }
@media (max-width:620px) { #app .portal-grid { grid-template-columns:minmax(0,1fr); } #app .toolbar { padding:16px 0; } }
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,layout];
const root=document.querySelector('#app'),stage=el('section',{'aria-label':'Refund request details'}),status=el('p',{role:'status','aria-live':'polite',class:'result'}),alert=el('p',{role:'alert',class:'result-error'}),nav=el('nav',{class:'actions','aria-label':'Navigation'});
status.hidden=true;alert.hidden=true;
root.replaceChildren(
 el('header',{class:'toolbar'},el('div',{class:'brand'},el('span',{class:'brand-mark','aria-hidden':'true'},'↶'),el('div',{},el('h1',{},'Paperfield Goods'),el('small',{},'Returns portal')))),
 el('section',{class:'detail'},el('article',{},nav,status,alert,stage)));
let csrf,tools=new Set(),orderId=null,orderNumberValue='',requestId=null,view='Order lookup',generation=0;
const app='refund-only-returns.';
const say=(s,failed=false)=>{status.textContent=failed?'':s;status.hidden=failed||!s;alert.hidden=!failed||!s;alert.textContent=failed?s:'';};
const can=n=>tools.has(app+n);
const btn=(label,action,kind='')=>el('button',{type:'button',class:kind,onclick:event=>Promise.resolve().then(()=>action(event)).catch(()=>say('Could not open this view. Please refresh.',true))},label);
async function http(path,body){
 const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)}:{});
 const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Host request failed.'),{known:r.status<500,httpStatus:r.status});return d;
}
async function call(op,args){
 if(!can(op))throw Object.assign(Error('Operation is unavailable in this session.'),{known:true});
 const r=await http('/api/call',{name:app+op,arguments:args});
 if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.message||r.status),{known:true,code:r.status});
 return r;
}
const eligibility=(o,requests)=>requests.some(q=>q.status==='dispatched')?'Request already dispatched':({eligible:'Eligible for refund request',expired:'Return deadline passed',ineligible:'Not eligible',already_requested:'An active request already exists'})[o.eligibility];
const pageLanguage=document.documentElement.lang||'en';
const fmtDate=new Intl.DateTimeFormat(pageLanguage,{year:'numeric',month:'short',day:'numeric'});
const fmtTime=new Intl.DateTimeFormat(pageLanguage,{hour:'numeric',minute:'2-digit'});
const fmtZone=new Intl.DateTimeFormat(pageLanguage,{timeZoneName:'short'});
const date=x=>{const d=new Date(x);return fmtDate.format(d)+' · '+fmtTime.format(d)+' '+(fmtZone.formatToParts(d).find(p=>p.type==='timeZoneName')?.value??'');};
const money=(o,n=o.refund_minor)=>new Intl.NumberFormat(pageLanguage,{style:'currency',currency:o.currency,currencyDisplay:'narrowSymbol'}).format(n/100);
const readError=e=>[401,403].includes(e.httpStatus)?'Your session has ended. Open the returns portal link again.':!e.known||e.httpStatus>=500?'Could not connect to the returns portal. Check your connection and retry.':e.message||'Could not load this view. Retry to see the latest details.';
const orderNumber=o=>o.order_number?'#'+o.order_number:o.id;
const requestName=q=>q.attempt?'Request '+q.attempt:'Refund request';
const statusName=s=>({draft:'Preview',confirmed:'Confirmed',cancelled:'Cancelled',discarded:'Discarded preview',dispatched:'Dispatched',rejected:'Rejected'})[s];
const field=(k,v)=>el('div',{class:'metadata-line'},el('span',{},k),el('strong',{},v));
const guidance=o=>o.exclusion_reason==='sale_item'?'Sale items are excluded from refunds.':!o.refundable?'This item is excluded by the store’s return policy. Check your order confirmation or look up a different order.':o.deadline_passed?'The refund request window for this item has closed. Check your order confirmation or look up another order.':'';
// Every shipped fixture product points to its exact, locally licensed marketplace photograph.
const productPhotos=new Map([["Arduino Mega 2560 Rev3","arduino-arduino-mega-2560-rev3.jpg"],["Arduino Nano 33 IoT","arduino-arduino-nano-33-iot.jpg"],["Arduino Nano RP2040 Connect","arduino-arduino-nano-rp2040-connect.jpg"],["Arduino Nano","arduino-arduino-nano.jpg"],["Arduino Starter Kit Multi-Language","arduino-arduino-starter-kit-multi-language.jpg"],["Arduino Student Kit","arduino-arduino-student-kit.jpg"],["Arduino Uno Rev3","arduino-arduino-uno-rev3.jpg"],["Arduino Due","arduino-due.jpg"],["Arduino Ethernet Shield 2","arduino-ethernet-shield-rev2.jpg"],["Arduino GIGA R1 WiFi","arduino-giga-r1-wifi.jpg"],["Arduino Micro","arduino-micro.jpg"],["Arduino MKR WiFi 1010","arduino-mkr-wifi-1010.jpg"],["Modulino™ Buttons","arduino-modulino-buttons.jpg"],["Modulino™ Distance","arduino-modulino-distance.jpg"],["Modulino™ Knob","arduino-modulino-knob.jpg"],["Arduino Motor Shield Rev3","arduino-motor-shield-rev3.jpg"],["Arduino® Nano ESP32","arduino-nano-esp32.jpg"],["Arduino Nano Every","arduino-nano-every.jpg"],["Arduino Plug and Make Kit","arduino-plug-and-make-kit.jpg"],["Arduino® UNO R4 Minima","arduino-uno-r4-minima.jpg"],["Arduino® UNO R4 WiFi","arduino-uno-r4-wifi.jpg"]]);
function productArt(name){
 const filename=productPhotos.get(name);
 if(!filename)return null;
 return el('a',{href:'/photos/credits.html?return='+encodeURIComponent('/#'+routeURL(view).split('#')[1])+'#'+encodeURIComponent(filename),class:'item-photo','aria-label':'Photo credit: '+name},
  el('img',{src:'/photos/'+filename,alt:name,class:'item-art',width:'68',height:'68',decoding:'async'}));
}
const productClass=name=>'merchandise'+(productPhotos.has(name)?' with-photo':'');
const item=(o)=>el('div',{class:'line-item'},el('div',{class:productClass(o.item_name)},productArt(o.item_name),el('div',{},el('strong',{},o.item_name),el('small',{},'Quantity '+(o.quantity??1)+' · '+money(o,o.unit_minor??o.refund_minor)+' each'))),el('strong',{},money(o)));
const payment=o=>({original_card:'Original card',digital_wallet:'Original digital wallet',store_credit:'Original store credit'})[o.payment_method]??'Original payment method';
const details=(o,requests=[])=>el('section',{class:'portal-card','aria-label':'Order summary'},
 el('h3',{},'Items in your order'),
 el('div',{class:'tags'},el('span',{class:'tag'},eligibility(o,requests))),
 item(o),field('Order number',orderNumber(o)),field('Ordered',date(o.ordered_at)),o.received_at?field('Received',date(o.received_at)):null,field('Return deadline',date(o.return_deadline)),
 field('Order total',money(o,o.order_total_minor??o.refund_minor)),
 o.shipping_method?field('Fulfillment',({standard:'Standard delivery',expedited:'Expedited delivery',pickup:'Store pickup'})[o.shipping_method]):null,
 o.exclusion_reason==='sale_item'?field('Return exclusion','Sale item'):null,
 o.exclusion_reason==='sale_item'?field('Listed unit price',money(o,o.listing_unit_minor)):null,
 !requests.some(q=>['confirmed','dispatched'].includes(q.status))&&guidance(o)?el('p',{class:'quiet'},guidance(o)):null);
const noRefund=()=>el('p',{class:'quiet'},'No refund is available for this order.');
const available=o=>o.refundable&&!o.deadline_passed;
const amount=o=>[field('Item subtotal',money(o)),field('Shipping in order',money(o,o.shipping_minor??0)),
 field('Refund fees',money(o,0)),
 el('div',{class:'quiet'},'Refund total'),el('div',{class:'amount'},money(o)),
 field('Refund goes to',payment(o))];
const nextBlock=message=>el('div',{class:'next'},el('h3',{},'What happens next'),el('p',{},message));
const slugByView={'Order lookup':'lookup','Order detail':'order','Request review':'review','Request status':'status'};
const ident=/^[A-Za-z0-9_-]{1,80}$/;
function routeURL(target){
 const route=new URLSearchParams({page:slugByView[target]});
 if(target!=='Order lookup'&&orderId)route.set('order',orderId);
 if((target==='Request review'||target==='Request status')&&requestId)route.set('request',requestId);
 return location.pathname+location.search+'#'+route;
}
function routeFromURL(){
 const so=new URLSearchParams(location.hash.slice(1)), slug=so.get('page'), order=so.get('order'), request=so.get('request');
 if(slug==='order'&&ident.test(order??''))return ['Order detail',order,null];
 if(['review','status'].includes(slug)&&ident.test(order??'')&&ident.test(request??''))return [slug==='review'?'Request review':'Request status',order,request];
 return ['Order lookup',null,null];
}
history.scrollRestoration='manual';
let restoring=false,historyTimer;
const historyEntries=new Map(),locationKey=()=>location.pathname+location.search+location.hash;
const entryState=()=>historyEntries.get(history.state?.entry)??history.state??{};
function saveHistory(extra={},flush=false){
 if(restoring)return;
 const state={...entryState(),entry:history.state?.entry??crypto.randomUUID(),scroll:window.scrollY,...extra};
 historyEntries.set(state.entry,state);
 clearTimeout(historyTimer);
 const entryURL=locationKey();
 const persist=()=>{if(!restoring&&locationKey()===entryURL&&(history.state?.entry===state.entry||!history.state?.entry))history.replaceState(state,'',entryURL);};
 if(flush||!history.state?.entry)persist();
 else historyTimer=setTimeout(persist,750);
}
addEventListener('scroll',()=>saveHistory(),{passive:true});
addEventListener('pagehide',()=>saveHistory({},true));
function changeRoute(target,mode){
 const to=routeURL(target);
 if(to!==locationKey()){
  const state=mode==='push'?{parent:locationKey(),scroll:0,entry:crypto.randomUUID()}:entryState();
  history[mode==='push'?'pushState':'replaceState'](state,'',to);
 }
}
function openRoute(mode='replace'){
 const [target,order,request]=routeFromURL();
 orderId=order;requestId=request;
 return render(target,'',true,mode,entryState().scroll??0);
}
// A pointer press on Back may return to a different page under the same
// physical location. Consume at most one subsequent click there within one
// second; movement, expiry and keyboard activation end the guard.
const backRepeatWindowMs=1000;
let backPointer=null;
const nearBack=e=>backPointer&&Math.abs(e.clientX-backPointer.x)<=4&&Math.abs(e.clientY-backPointer.y)<=4;
addEventListener('pointermove',e=>{if(backPointer&&!nearBack(e))backPointer=null;},{passive:true});
addEventListener('click',e=>{
 if(!backPointer)return;
 const repeated=e.detail>0&&nearBack(e)&&e.timeStamp<backPointer.until;
 backPointer=null;
 if(repeated){e.preventDefault();e.stopImmediatePropagation();}
},true);
function enterView(target){
 view=target;root.dataset.view=slugByView[target];document.title=target+' · Paperfield Goods';
 const previous=target==='Order detail'?'Order lookup':target==='Request review'||target==='Request status'?'Order detail':null;
 nav.replaceChildren(...(previous?[btn('Back',event=>{
  if(event.detail>0)backPointer={x:event.clientX,y:event.clientY,until:event.timeStamp+backRepeatWindowMs};
  const parent=entryState().parent;
  const route=new URLSearchParams(parent?.split('#')[1]??'');
  if(route.get('page')===slugByView[previous]&&(previous==='Order lookup'||route.get('order')===orderId)){saveHistory({},true);history.back();return;}
  return render(previous,'',true,'replace');
 })]:[]));
 const h=el('h2',{tabindex:'-1'},target);stage.replaceChildren(h);return h;
}
function progress(q){
 const terminal=['dispatched','cancelled','rejected'].includes(q.status);
 const step=(label,time,current)=>el('li',{'aria-current':current?'step':null},el('strong',{},label),
  el('small',{},time?date(time):'—'));
 if(q.status==='discarded')return el('ol',{class:'progress','aria-label':'Return progress'},step('Preview opened',q.created_at,false),step('Preview discarded',q.resolved_at,true));
 return el('ol',{class:'progress','aria-label':'Return progress'},step('Submitted',q.submitted_at??q.created_at,!terminal),
  terminal?step(statusName(q.status),q.resolved_at,true):el('li',{},el('strong',{},'Awaiting dispatch'),el('small',{},'Dispatch has not been recorded.')));
}
function returnsHistory(requests){
 const at=x=>x.resolved_at??x.submitted_at??x.created_at;
 const entries=requests.filter(x=>x.status!=='draft').sort((a,b)=>Date.parse(at(b))-Date.parse(at(a))||(b.attempt??0)-(a.attempt??0)||requests.indexOf(b)-requests.indexOf(a));
 const baseLabel=x=>'View '+requestName(x).toLowerCase()+' · '+statusName(x.status).toLowerCase();
 const repeated=x=>entries.some(other=>other!==x&&baseLabel(other)===baseLabel(x));
 const opened=x=>baseLabel(x)+(repeated(x)?' · '+date(at(x)):'');
 return el('section',{class:'portal-card history','aria-label':'My returns'},el('h3',{},'My returns'),
  entries.length?el('div',{class:'history-list'},entries.map(x=>el('div',{},
   el('div',{class:'row-bottom'},el('strong',{},statusName(x.status)),el('small',{},date(at(x)))),
   btn(opened(x),()=>{requestId=x.id;return render('Request status');})))):el('p',{class:'quiet'},'No previous return requests for this order.'));
}
const permittedErrors=new Set(['preview_exists','return_expired','ineligible','already_requested','already_dispatched','not_draft','not_confirmed','capacity_reached','not_found','permission_denied']);
const explain=(e,operation)=>[401,403].includes(e.httpStatus)?readError(e):e.code==='stale_version'?(operation==='prepare_preview'?'This order has changed. Refresh to see the latest details.':'This request has changed. Refresh to see the latest status.'):permittedErrors.has(e.code)?e.message:'Could not complete that action. Refresh and check the current request.';

// The runtime's revision is global. Only rebase a definitively refused write
// when fields relevant to this operation and the epoch are unchanged. The
// return window gates creation/confirmation, not cancelling an already
// confirmed request or discarding an open preview. A missing acknowledgement
// must reuse the exact original request ID/version.
function scoped(operation,r){
 const {deadline_passed,eligibility,...order}=r.order;
 if(operation==='cancel_request'||operation==='discard_preview')return JSON.stringify([order,r.request??null]);
 return JSON.stringify([r.order,r.request??null,r.requests??null,r.policy??null]);
}
async function writeCurrent(n,pending,observed){
 for(let attempt=0;;attempt++){
  try{return await call(n,pending);}
  catch(e){
   if(e.code!=='stale_version')throw e;
   const fresh=await call(n==='prepare_preview'?'read_order':'read_request',
    n==='prepare_preview'?{order_id:pending.order_id}:{refund_request_id:pending.refund_request_id});
   if(fresh.version.epoch!==observed.version.epoch||scoped(n,fresh)!==scoped(n,observed))throw e;
   if(attempt>=2)throw Object.assign(Error('The portal is busy. Retry the same action.'),{retryable:true});
   // The previous call was explicitly refused; preserve retry identity for the new attempt.
   pending.expected_version=fresh.version;pending.request_id=crypto.randomUUID();
  }
 }
}
function write(area,label,n,args,observed,token,done){
 if(!can(n))return;
 let pending,busy=false,finished=false;
 const error=el('p',{class:'form-error','aria-live':'polite',tabindex:'-1'});
 const b=btn(label,async()=>{
  if(b.disabled||busy||finished||token!==generation||!area.isConnected)return;
  pending??={...args,expected_version:observed.version,request_id:crypto.randomUUID()};
  error.textContent='';
  busy=true;const neighbors=[...area.querySelectorAll('button')].filter(x=>x!==b);for(const x of [b,...neighbors])x.disabled=true;
  try{const r=await writeCurrent(n,pending,observed);finished=true;if(token===generation)await done(r);}
  catch(e){
   if(token!==generation)return;
   if(e.known){finished=true;error.textContent=explain(e,n);error.focus({preventScroll:true});}
   else{b.textContent='Retry '+label;error.textContent=e.retryable?e.message:'No acknowledgement. Retry the same action or refresh to verify the current request.';}
  }finally{busy=false;b.disabled=finished;for(const x of neighbors)x.disabled=false;if(!finished&&token===generation)b.focus({preventScroll:true});}
 },/^(Confirm|Prepare)/.test(label)?'primary':'');
 area.append(b,error);
}
async function render(target=view,notice='',moveFocus=true,navMode='push',restoreScroll=null){
 if(target!=='Order lookup'&&!orderId)return render('Order lookup','Find an order first.',moveFocus,'replace');
 if((target==='Request review'||target==='Request status')&&!requestId)return render('Order detail','Open a preview or request first.',moveFocus,'replace');
 const same=routeURL(target)===locationKey();
 const priorScroll=restoreScroll??(same?window.scrollY:0);
 const priorFocus=!moveFocus?document.activeElement?.textContent:null;
 if(!same&&navMode==='push')saveHistory({},true);
 restoring=true;changeRoute(target,navMode);
 const settle=h=>{
  const focus=priorFocus&&[...stage.querySelectorAll('button')].find(b=>b.textContent===priorFocus&&!b.disabled);
  (focus||h).focus({preventScroll:true});
  window.scrollTo(0,priorScroll);
  // A new result is more important than preserving the old action's scroll.
  // Keep heading focus and the live announcement, but reveal the whole banner.
  if(notice&&!status.hidden)status.scrollIntoView({block:'nearest',inline:'nearest'});
  restoring=false;saveHistory();
 };
 const token=++generation;let h=enterView(target);say('');
 if(target==='Order lookup'){
  const input=el('input',{id:'order-id',type:'text',autocomplete:'off','aria-describedby':'order-help order-error'});input.value=entryState().lookupDraft??orderNumberValue??'';
  const error=el('p',{id:'order-error',class:'form-error','aria-live':'polite'});
  const invalid=s=>{input.setAttribute('aria-invalid','true');error.textContent=s;};
  input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');error.textContent='';orderNumberValue=input.value;saveHistory({lookupDraft:input.value});});
  const form=el('form',{class:'fields'},el('div',{class:'field'},el('label',{for:'order-id'},'Order number'),input,el('small',{id:'order-help'},'Use the number from your order confirmation. A leading # is optional.'),error),el('div',{class:'actions'},el('button',{type:'submit',class:'primary'},'Find order')));
  form.addEventListener('submit',async e=>{
   e.preventDefault();const id=input.value.trim().replace(/^#\s*/,'');
   if(!id){invalid('Enter your order number.');return;}
   if(!/^(?:[0-9]{5,12}|[A-Za-z][A-Za-z0-9_-]{0,79})$/.test(id)){invalid('That order number has the wrong format. Try a number like #10421.');return;}
   input.removeAttribute('aria-invalid');error.textContent='';saveHistory({lookupDraft:input.value});
   const op=++generation,button=form.querySelector('button');button.disabled=true;
   try{const r=await call('lookup_order',{order_id:id});if(op!==generation)return;orderId=r.order.id;orderNumberValue=orderNumber(r.order);requestId=null;await render('Order detail');}
   catch(e){if(op===generation){invalid(e.code==='not_found'?'No order matched that number in this account. Check it and try again.':readError(e));input.focus({preventScroll:true});}}
   finally{button.disabled=false;}
  });
  stage.replaceChildren(el('div',{class:'portal-card lookup-panel'},h,el('p',{class:'lead'},'Begin with the order number from your confirmation. We’ll show the refundable item and any requests already on file.'),el('div',{class:'lookup-policy'},el('p',{},el('strong',{},'Refund requests only.'),' Start within 30 days of receipt for an unused item in its original packaging.')),form,el('p',{class:'lookup-footnote'},el('strong',{},'Can’t find the number? '),'Check the order confirmation, including any leading #. See My returns after opening an order.')));if(notice)say(notice);settle(h);return;
 }
 if(!orderId)return render('Order lookup','Find an order first.');
 try{
  const bar=el('div',{class:'portal-actions'});
  if(target==='Order detail'){
   const r=await call('read_order',{order_id:orderId});if(token!==generation)return;orderId=r.order.id;changeRoute(target,'replace');orderNumberValue=orderNumber(r.order);
   const draft=r.requests.find(x=>x.status==='draft');
   if(draft)bar.append(btn('Review preview',()=>{requestId=draft.id;return render('Request review');}));
   else if(r.order.eligibility==='eligible')write(bar,'Prepare refund preview','prepare_preview',{order_id:orderId},r,token,async x=>{requestId=x.request.id;await render('Request review');});
   const dispatched=r.requests.find(x=>x.status==='dispatched');
   const pending=r.requests.find(x=>x.status==='confirmed');
   const refund=dispatched?[dispatched.resolved_at?field('Refund dispatched',date(dispatched.resolved_at)):el('p',{},'Refund dispatched'),...amount(r.order)]:pending?[field('Refund requested',date(pending.submitted_at??pending.created_at)),...amount(r.order)]:available(r.order)?amount(r.order):noRefund();
   stage.append(el('div',{class:'portal-grid'},details(r.order,r.requests),el('section',{class:'portal-card portal-summary','aria-label':'Refund summary'},el('h3',{},'Refund summary'),refund,el('p',{class:'quiet'},r.policy.summary),bar)),returnsHistory(r.requests));
  }else{
   if(!requestId)return render('Order detail','Open a preview or request first.');
   const r=await call('read_request',{refund_request_id:requestId});if(token!==generation)return;
   if(r.order.id!==orderId&&r.order.order_number!==orderId)throw Object.assign(Error('No matching refund request was found for this order.'),{code:'not_found',known:true});
   orderId=r.order.id;changeRoute(target,'replace');orderNumberValue=orderNumber(r.order);
   const q=r.request,args={refund_request_id:q.id};
   const requestView=q.status==='draft'?'Request review':'Request status';
   if(target!==requestView){target=requestView;changeRoute(target,'replace');h=enterView(target);}
   if(q.status==='draft'&&target==='Request review'){
    if(r.order.eligibility==='eligible')write(bar,'Confirm refund request','confirm_request',args,r,token,()=>render('Request status','Refund request submitted.',true,'replace'));
    write(bar,'Discard preview','discard_preview',args,r,token,()=>render('Order detail','Preview discarded. No refund request was submitted.'));
   }
   if(q.status==='confirmed'&&target==='Request status'&&can('cancel_request'))bar.append(btn('Cancel request…',()=>{
    const prompt=el('p',{tabindex:'-1'},'Cancel this refund request?');
    const confirm=el('div',{class:'portal-actions'},prompt,btn('Keep request',()=>render('Request status')));
    bar.replaceChildren(confirm);prompt.focus();write(confirm,'Confirm cancellation','cancel_request',args,r,token,()=>render('Request status','Refund request cancelled.'));
   }));
   const next={
    confirmed:'You can cancel this request before dispatch.',
    cancelled:'No action is needed. If this order is still eligible, you can start a new request.',
    discarded:'This preview was never submitted. '+(r.order.eligibility==='eligible'?'Go back to the order to start again.':r.order.deadline_passed?'The return deadline has passed.':r.order.eligibility==='already_requested'?'An active request already exists. View the current request from the order.':'This order is not eligible for a new request.'),
    rejected:'This request was not approved. Review the store policy before attempting a new request.',
    dispatched:'Dispatched requests cannot be cancelled.'
   };
   const review=target==='Request review';
   const stepCard=(title,body)=>el('div',{class:'status-card'},el('h3',{},title),el('p',{},body));
   const submittedSteps=q.status==='confirmed'&&!review?el('div',{class:'status-cards','aria-label':'What happens after submission'},
    stepCard('Request submitted',q.submitted_at?'Recorded '+date(q.submitted_at)+'.':'This request is on file.'),
    stepCard('Awaiting dispatch','Your return is awaiting dispatch.'),
    stepCard('Refund destination',payment(r.order))):null;
   const left=review?details(r.order):el('section',{class:'portal-card','aria-label':'Request progress'},
    el('div',{class:productClass(r.order.item_name)},productArt(r.order.item_name),el('h3',{},r.order.item_name)),
    el('div',{class:'tags'},el('span',{class:'tag'},statusName(q.status))),
    field('Order number',orderNumber(r.order)),field('Return deadline',date(r.order.return_deadline)),
    progress(q),
    submittedSteps,
    nextBlock(next[q.status]??'Open the preview to continue.'));
   const noPayout=['cancelled','rejected','discarded'].includes(q.status);
   const right=el('section',{class:'portal-card portal-summary','aria-label':'Refund summary'},
    el('h3',{},review?'Return summary':'Refund summary'),
    noPayout?el('p',{class:'quiet'},'No refund was issued.'):review&&!available(r.order)?noRefund():amount(r.order),
    bar);
   if(review){
    // Keep decision controls outside the initial viewport, independent of
    // how long the transition takes or where the previous button was clicked.
    right.append(el('p',{class:'quiet'},'Review the order details, then scroll down to confirm or discard the preview.'));
    const decisionPanel=el('section',{class:'portal-card review-decisions','aria-label':'Preview decision'},el('h3',{},'Decide on this refund preview'),bar);
    stage.append(el('div',{class:'portal-grid review-details'},left,right),decisionPanel);
   }else stage.append(el('div',{class:'portal-grid'},left,right));
  }
  stage.append(el('div',{class:'utility'},btn('Refresh status',()=>render(view,'',false))));
  if(notice)say(notice);settle(h);
 }catch(e){if(token===generation){stage.append(el('p',{class:'form-error',role:'alert'},readError(e)),btn('Retry',()=>render(view,'',false,'replace')));settle(h);}}
}
let access=new URLSearchParams(location.hash.slice(1)).get('access'),sessionReady=false,historyListening=false;
async function start(){
 if(!sessionReady){
  ({csrf}=await http('/session',access?{token:access}:undefined));sessionReady=true;
  if(access){
   const so=new URLSearchParams(location.hash.slice(1));so.delete('access');
   history.replaceState(history.state,'',location.pathname+location.search+(so.size?'#'+so:''));
   access=null;
  }
 }
 tools=new Set((await http('/api/tools')).tools.map(t=>t.name));
 if(!historyListening){addEventListener('popstate',()=>{void openRoute().catch(()=>say('Could not open this view. Please refresh.',true));});historyListening=true;}
 await openRoute();
}
function launch(){start().catch(e=>{
 say(readError(e),true);
 if(![401,403].includes(e.httpStatus))stage.replaceChildren(btn('Retry connection',launch));
 });}
launch();

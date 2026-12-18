import {mount,el,download} from '/shared/client.js';
// Mochadillo: App-owned phone pages (designed for 390 x 844) on the shared Web Host, over its fixed Agent MCP connection.
// Every control calls the mochadillo.* tools an agent would, under the same policy; Infra operations have no route here.
// Business rules stay in the App: pages show what the reads return and the refusals the App gives. A write carries the
// version read when its page or form opened, so a stale form shows the conflict, and an unchanged form reuses its request
// ID after a lost response. Each page keeps its route in the URL fragment (#page=<route_id>&id=<object_id>), so reload,
// back, forward and a direct visit return the same page. Pictures come from /media/manifest.json only; a picture the
// manifest does not list is never requested, and its slot shows a drawn placeholder. Record IDs, enum names and raw
// timestamps stay in data-* attributes and the fragment; the screen shows names, masked numbers and formatted times.
const T='mochadillo.',KEY='mochadillo-',ZONE='America/Denver';
const TABS=[['menu','Menu','☰'],['cart','Cart','◫'],['orders','Orders','◷'],['rewards','Rewards','★'],['cards','Cards','▭']];
const ROUTE_TAB={menu:'menu',item:'menu',cart:'cart',order:'orders',history:'orders',offers:'rewards',gift_cards:'cards'};
const MODE={in_store:'In store',drive_thru:'Drive-thru',curbside:'Curbside'};
const SIZE={S:'Small',M:'Medium',L:'Large',one:'One size'};
const ALLERGEN={milk:'Milk',egg:'Egg',fish:'Fish',crustacean_shellfish:'Crustacean shellfish',tree_nuts:'Tree nuts',peanuts:'Peanuts',wheat:'Wheat',soybeans:'Soybeans',sesame:'Sesame'};
const GROUP={milk:'Milk',shot:'Espresso shots',syrup:'Syrups',sauce:'Sauces',sweetness:'Sweetness',temperature:'Temperature',ice:'Ice',cold_foam:'Cold foam',topping:'Toppings',food:'Preparation'};
const NONE_CHOSEN={shot:'As made',syrup:'No added syrup',sauce:'No added sauce',sweetness:'As made',temperature:'As made',ice:'As made',cold_foam:'No cold foam',topping:'No added toppings',food:'As made'};
const STATUS={placed:'Placed',accepted:'Accepted',preparing:'Preparing',ready:'Ready',picked_up:'Picked up',cancelled:'Cancelled',unclaimed:'Not picked up'};
const STEPS=['placed','accepted','preparing','ready','picked_up'];
const HERO={placed:'We’ve got your order',accepted:'The store has your order',preparing:'Your order is being made',ready:'Ready for pickup',picked_up:'Picked up. Enjoy!',
 cancelled:'This order was cancelled',unclaimed:'This order wasn’t picked up'};
const TIMING={asap:'ASAP',scheduled:'Scheduled',on_arrival:'On arrival'};
const FLAG={sold_out:'Sold out at this store',out_of_season:'Out of season for this pickup',discontinued:'No longer on the menu'};
const ISSUE={missing:'Missing',wrong_item:'Wrong item',wrongly_made:'Made wrong'};
const RESOLUTION={refund:'Refund',credit:'Replacement credit'};
const TIER={addon:'an add-on',classic:'brewed coffee, tea or bakery',handcrafted:'a handcrafted drink or breakfast',lunch_beans:'lunch or beans'};
const BY={customer:'by you',store:'by the store',check_in_expired:'after the check-in deadline'};
const REASON={customer_request:'you cancelled it',customer_change:'you changed the order',store_hours:'the store’s hours changed',item_sold_out:'an item sold out',
 check_in_expired:'nobody checked in in time',store_issue:'a problem at the store',report_wrong_item:'wrong item',report_wrongly_made:'made wrong',report_missing:'missing item',
 card_reported_lost:'the card was reported lost',insufficient_balance:'the stored card was declined',store_closure:'the store closed'};
// Category names as menu.list gives them (learned from every menu.list read); CATEGORY only fills in before the first read.
const CAT_NAMES=new Map();
const CATEGORY={brewed:'brewed coffee',cold_brew:'cold brew',espresso:'espresso drinks',chai:'chai',tea:'tea',refresher:'coolers and lemonade',blended:'blended',bakery:'bakery',
 breakfast:'breakfast',lunch:'lunch',beans:'coffee beans',snack:'snacks'};
const catText=c=>CAT_NAMES.has(c)?CAT_NAMES.get(c).toLowerCase():CATEGORY[c]||String(c||'').replace(/_/g,' ');
const CAT_ONE={brewed:'brewed coffee',cold_brew:'cold brew',espresso:'espresso drink',chai:'chai',tea:'tea',refresher:'cooler or lemonade',blended:'blended drink',bakery:'bakery item',
 breakfast:'breakfast item',lunch:'lunch item',beans:'bag of coffee beans',snack:'snack'};
const CAT_KEYS=Object.keys(CAT_ONE).join('|'),CAT_RE=new RegExp('\\bcategory ((?:'+CAT_KEYS+')(?: or (?:'+CAT_KEYS+'))*)\\b','g');
const BIRTHDAY={upcoming:['Coming up','info'],available:['Ready to use','good'],used:['Used this year',''],not_eligible:['Not available','bad']};
const OFFER_TAG={available:['Not activated','info'],activated:['Activated','good'],used_up:['Used up',''],expired:['Ended','bad']};
const ORIGIN={registered:'Registered card',replacement:'Replacement card',egift:'Made from an eGift'};
// A short consumer heading over the App's explanation (its messages also serve agents, so some read as instructions).
const HEADING={not_found:'Not found',invalid_arguments:'Check the details',invalid_state:'Not possible for this order',limit_reached:'Limit reached',order_closed:'This order is closed',
 invalid_build:'This combination can’t be made',sold_out:'Sold out at this store',out_of_season:'Not available for that pickup date',store_closed:'The store is closed for this pickup',
 cart_empty:'Your cart is empty',mode_not_offered:'This pickup mode isn’t offered here',invalid_pickup_time:'Choose another pickup time',insufficient_balance:'Not enough on this card',
 card_expired:'The stored card has expired',payment_declined:'The card was declined',quote_changed:'Prices or availability changed',preparation_started:'The store has started this order',
 check_in_closed:'Check-in has closed',already_checked_in:'Already checked in',spot_required:'Choose a curbside spot',use_cancel:'Cancel the order instead',not_picked_up:'This order wasn’t picked up',
 report_window_closed:'Too late to report a problem',already_reported:'Already reported',credit_only:'Only a replacement credit is possible',already_activated:'Already activated',
 offer_not_activated:'Activate the offer first',offer_not_started:'This offer hasn’t started yet',offer_expired:'This offer has ended',offer_used_up:'This offer is used up',
 daily_limit_reached:'Already used today',offer_not_applicable:'The offer doesn’t apply to this order',one_offer_per_order:'One offer per order',insufficient_points:'Not enough points',
 reward_not_eligible:'This reward doesn’t fit this item',reward_not_available:'This reward isn’t available',amount_invalid:'Check the amount',balance_limit_exceeded:'That would pass the card limit',
 card_reported_lost:'This card was reported lost',same_card:'Choose two different cards',already_added:'Already added',stale_version:'Something changed since this page opened',
 permission_denied:'Not allowed here',request_failed:'No answer from Mochadillo',no_change:'Nothing to save',invalid_input:'Check the amount',
 session_ended:'Your session has ended',not_allowed:'Not allowed here',request_refused:'Reload the page'};
const QUIET={request_failed:'The connection dropped before Mochadillo answered. Try again: a repeat is never sent twice.',
 session_ended:'Open the access link again to continue. Nothing was changed.',not_allowed:'This account can’t do that here. Nothing was changed.',
 request_refused:'The page couldn’t send that request. Reload the page and try again; nothing was changed.'};
// The Host's own refusals reach the page through the shared client without a code: an ended session (401) and a request
// the Host does not let through (403) are told apart by its words; anything else without a code is a lost connection.
const HOST_REFUSAL=[[/^(Access link required|Open the access link printed by the Host)$/,'session_ended'],[/^Business operation not permitted$/,'not_allowed'],
 [/^(Invalid request token|Origin not allowed|Same-origin JSON required|Invalid Host)$/,'request_refused']];
const codeOf=e=>e?.code||(HOST_REFUSAL.find(([re])=>re.test(String(e?.message||'')))||[])[1]||'request_failed';

// ---- UI state: per-viewer conveniences only; every business value comes from a read. The pickup context (store, mode,
// timing, day and time) is kept in localStorage, so a new tab or a direct visit has the same pickup store; the rest of the
// view state stays with the tab (sessionStorage). ----
const DEFAULTS={store_id:null,mode:null,timing:'asap',day:null,time:'',menuView:'menu',menuTab:'menu',category:null,item:null,replace:null,order_id:null,ordersView:'status',
 filter:{mode:'',at:'',open_only:false,q:''},co:{tender:'',discounts:{},offer:''},selected:{offers:null,gift_cards:null},
 history:{store_id:'',order_status:'',limit:20},ledgerLimit:10,txnLimit:10};
const PICKUP=['store_id','mode','timing','day','time'];
const stored=(area,k)=>{try{const v=JSON.parse(globalThis[area].getItem(KEY+k)||'{}');return v&&typeof v==='object'?v:{};}catch{return {};}};
const S=(()=>{const s={...structuredClone(DEFAULTS),...stored('sessionStorage','ui')},p=stored('localStorage','pickup');for(const k of PICKUP)if(Object.hasOwn(p,k))s[k]=p[k];return s;})();
const persist=()=>{try{sessionStorage.setItem(KEY+'ui',JSON.stringify(S));}catch{}try{localStorage.setItem(KEY+'pickup',JSON.stringify(Object.fromEntries(PICKUP.map(k=>[k,S[k]]))));}catch{}};
const M={preview:null,flash:null,panel:null,form:{},added:null,savedOpen:false,pastOffers:false,scroll:null,storeInfo:null,storeFocus:null,locFilters:false,cards:{panel:null,form:{}},hist:{panel:null,form:{},receipt:null,added:null}};
let UI=null,lastAsOf=null,ticket=0,busy=false;

// ---- Routes: the fragment names the page and its object, e.g. #page=order&id=ord-0420 (next to #access=... or alone),
// and the view's filters, so a direct visit shows what a reload shows: the locator's mode, open-at time, open-only and
// search (#page=menu&view=stores&mode=curbside&at=09:30&open=1&q=larch), the history's store and status
// (#page=history&store=st-foothill&status=cancelled) and the ended offers (#page=offers&past=1). Defaults add nothing. ----
const LOC_MODES=['in_store','drive_thru','curbside','on_arrival'];
function route(page,p){
 const id=p.get('id')||null,view=p.get('view');
 if(page==='menu'){S.category=p.get('category')||null;S.menuView=view==='stores'?'stores':S.category?'category':'menu';S.menuTab=p.get('tab')==='seasonal'?'seasonal':'menu';
  if(view==='stores'){const m=p.get('mode')||'',a=p.get('at')||'';S.filter={mode:LOC_MODES.includes(m)?m:'',at:/^([01]\d|2[0-3]):[0-5]\d$/.test(a)?a:'',open_only:p.get('open')==='1',q:(p.get('q')||'').slice(0,60)};}}
 else if(page==='item'){
  if(!id)S.menuView='menu';
  else{
   if(!S.item||S.item.item_id!==id){const rep=S.replace;S.item={item_id:id,purpose:rep?'replace':'add',line_id:rep?rep.line_id:null,index:rep?rep.index:null,build:null,orig:rep?{label:rep.label,for_name:rep.for_name,qty:rep.qty}:null};}
   S.menuView='item';
  }
 }
 // A bare #page=order is always the order chooser, in any tab; with an id it is that order.
 else if(page==='order'){S.ordersView='status';if((id||null)!==S.order_id){S.order_id=id||null;M.panel=null;M.form={};}}
 else if(page==='history'){S.ordersView=view==='saved'?'saved':'history';M.hist.panel=null;
  if(view!=='saved'){const st=p.get('store')||'',os=p.get('status')||'',h=S.history,store_id=/^st-[a-z0-9-]+$/.test(st)?st:'',order_status=Object.hasOwn(STATUS,os)?os:'';
   if(store_id!==h.store_id||order_status!==h.order_status)S.history={...h,store_id,order_status,limit:20};}}
 else if(page==='offers'){S.selected.offers=id;if(id)M.scroll='[data-offer-id][data-selected=true]';M.pastOffers=p.get('past')==='1';}
 else if(page==='gift_cards'){if(id!==S.selected.gift_cards)M.cards={panel:null,form:{}};S.selected.gift_cards=id;if(id)M.scroll='[data-egift-id][data-selected=true]';}
 persist();
}
function readLink(hash){
 const p=new URLSearchParams(String(hash||'').replace(/^#/,'')),page=p.get('page');
 if(!Object.hasOwn(ROUTE_TAB,page))return null;
 route(page,p);
 try{sessionStorage.setItem(KEY+'section',ROUTE_TAB[page]);}catch{}
 return page;
}
// A visit without a page in the fragment is the menu's route ("/").
if(!readLink(location.hash)){route('menu',new URLSearchParams());try{sessionStorage.setItem(KEY+'section','menu');}catch{}}
function hashFor(name){
 const q=new URLSearchParams();
 if(name==='item'&&S.item){q.set('page','item');q.set('id',S.item.item_id);}
 else if(name==='stores'){const f=S.filter;q.set('page','menu');q.set('view','stores');if(f.mode)q.set('mode',f.mode);if(f.at)q.set('at',f.at);if(f.open_only)q.set('open','1');
  if((f.q||'').trim())q.set('q',f.q.trim());}
 else if(name==='menu'||name==='item'){q.set('page','menu');if(S.menuView==='category'&&S.category)q.set('category',S.category);else if(S.menuTab==='seasonal')q.set('tab','seasonal');}
 else if(name==='order'){q.set('page','order');if(S.order_id)q.set('id',S.order_id);}
 else if(name==='history'){q.set('page','history');if(S.ordersView==='saved')q.set('view','saved');else{if(S.history.store_id)q.set('store',S.history.store_id);if(S.history.order_status)q.set('status',S.history.order_status);}}
 else if(name==='offers'){q.set('page','offers');if(S.selected.offers)q.set('id',S.selected.offers);if(M.pastOffers)q.set('past','1');}
 else if(name==='gift_cards'){q.set('page','gift_cards');if(S.selected.gift_cards)q.set('id',S.selected.gift_cards);}
 else q.set('page',name);
 return '#'+q.toString();
}
// A new page pushes a history entry; the first render, a refresh and a visit from the address bar or back/forward replace.
// `linked` marks a render that follows a link (the first load, the address bar, Back or Forward).
let synced=null,replaceNext=true,linked=true,lastPage=null;
function syncRoute(name,replace=false){
 const h=hashFor(name);
 if(location.hash!==h){const url=location.pathname+h;if(replace||replaceNext)history.replaceState(null,'',url);else history.pushState(null,'',url);}
 synced=h;replaceNext=false;
}
function fromLocation(){
 if(!UI||location.hash===synced)return;
 const page=readLink(location.hash)||(route('menu',new URLSearchParams()),'menu');
 replaceNext=true;linked=true;
 UI.navigate(ROUTE_TAB[page]).catch(UI.error);
}
addEventListener('popstate',fromLocation);
addEventListener('hashchange',fromLocation);

// ---- time and money: every time is shown and typed in the account's zone, whatever the browser's zone ----
const zone=()=>UI?.aux?.account?.profile?.time_zone||ZONE;
const parts=ms=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone(),hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
const localDate=iso=>{const p=parts(Date.parse(iso));return p.year+'-'+p.month+'-'+p.day;};
const localTime=iso=>{const p=parts(Date.parse(iso));return p.hour+':'+p.minute;};
function zoned(date,time){
 const [y,m,d]=date.split('-').map(Number),[H,Mi]=time.split(':').map(Number),guess=Date.UTC(y,m-1,d,H,Mi);
 const off=ms=>{const p=parts(ms);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)-ms;};
 let ms=guess-off(guess);ms=guess-off(ms);
 const o=Math.round(off(ms)/60000),a=Math.abs(o),p=parts(ms);
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':00'+(o<0?'-':'+')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');
}
const fmt=(iso,o)=>iso?new Intl.DateTimeFormat('en-US',{timeZone:zone(),...o}).format(new Date(iso)).replace(/[\u202f\u00a0]/g,' '):'—';
const clock=iso=>fmt(iso,{hour:'numeric',minute:'2-digit'});
// The year shows for a past day of another year ("Thu, Aug 14, 2025") and for a day more than 300 days ahead.
const dayName=iso=>{const t=iso?new Date(iso).getTime():NaN,n=nowMs(),y=!!iso&&(t<n&&parts(t).year!==parts(n).year||t-n>300*864e5);
 return fmt(iso,{weekday:'short',month:'short',day:'numeric',...(y?{year:'numeric'}:{})});};
const when=iso=>iso?dayName(iso)+', '+clock(iso):'—';
// An end at local midnight reads as the day before: "through Thu, Dec 31".
const untilWhen=iso=>iso&&localTime(iso)==='00:00'?'through '+dayName(Date.parse(iso)-60000):'until '+when(iso);
const wall=h=>{const [H,Mi]=h.split(':').map(Number);return ((H+11)%12+1)+':'+String(Mi).padStart(2,'0')+' '+(H<12?'AM':'PM');};
const addDays=(date,n)=>{const x=new Date(date+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const dateLabel=date=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(new Date(date+'T12:00:00Z'));
const today=()=>localDate(lastAsOf||UI?.aux?.as_of||new Date().toISOString());
const nowMs=()=>Date.parse(lastAsOf||UI?.aux?.as_of||new Date().toISOString());
// "9:40 AM" today, "tomorrow at 9:52 AM", "Wed, Dec 2, 4:05 PM" otherwise.
const relAt=iso=>{if(!iso)return '—';const d=localDate(iso),t=today();return d===t?clock(iso):d===addDays(t,1)?'tomorrow at '+clock(iso):d===addDays(t,-1)?'yesterday at '+clock(iso):when(iso);};
// "at 9:40 AM" today, "tomorrow at 9:52 AM", "on Wed, Dec 2, 4:05 PM" otherwise.
const onAt=iso=>{if(!iso)return '';const d=localDate(iso),t=today();return d===t?'at '+clock(iso):d===addDays(t,1)?'tomorrow at '+clock(iso):d===addDays(t,-1)?'yesterday at '+clock(iso):'on '+when(iso);};
const relDay=iso=>{const d=localDate(iso),t=today();return d===t?'Today':d===addDays(t,-1)?'Yesterday':d===addDays(t,1)?'Tomorrow':dayName(iso);};
const money=c=>c==null?'—':(c<0?'−$':'$')+(Math.abs(c)/100).toFixed(2);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const cap=s=>String(s||'').replace(/^./,x=>x.toUpperCase());
const sameVersion=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.revision===b.revision;
const pickupAt=()=>S.timing==='scheduled'&&S.day&&/^\d\d:\d\d$/.test(S.time||'')?zoned(S.day,S.time):null;
const timingArg=()=>S.timing==='scheduled'?(pickupAt()?{kind:'scheduled',window_start:pickupAt()}:{kind:'scheduled'}):{kind:S.timing};
const timingText=()=>S.timing==='scheduled'?(S.time?(S.day===today()?'Today ':dateLabel(S.day)+' ')+wall(S.time):'Scheduled, no time yet'):TIMING[S.timing];
const storeOf=id=>(UI?.records||[]).find(s=>s.store_id===id)||null;
const words=id=>String(id||'').replace(/^[a-z]+-/,'').replace(/[-_]/g,' ');
const buildText=l=>[...(l.options||[]).map(o=>(o.qty>1?o.qty+' × ':'')+o.name),...(l.removed||[]).map(r=>'no '+words(r))].join(', ');
const labelText=l=>[l.label,l.for_name&&l.for_name!==l.label?'for '+l.for_name:null].filter(Boolean).join(' · ');
const units=lines=>lines.reduce((n,l)=>n+(l.qty||1),0);
const longDay=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const monthYear=iso=>fmt(iso,{month:'long',year:'numeric'});
const dayHeading=date=>date===today()?'Today':date===addDays(today(),-1)?'Yesterday':new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(date+'T12:00:00Z'));
const signed=c=>(c>0?'+':c<0?'−':'')+money(Math.abs(c));
// Points grouped by their expiry date, in the order the App lists them: "212 expiring Thu, Dec 31 and 88 expiring Sun, Jan 31".
function expiryGroups(lots){const m=new Map();for(const x of lots){const k=localDate(x.expires_at),g=m.get(k)||{expires_at:x.expires_at,points:0};g.points+=x.points;m.set(k,g);}return [...m.values()];}
const joinAnd=list=>list.length<2?list.join(''):list.slice(0,-1).join('; ')+' and '+list[list.length-1];
const joinOr=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' or '+list[list.length-1];
const expiryText=lots=>joinAnd(expiryGroups(lots).map(g=>Math.abs(g.points)+' expiring '+dayName(g.expires_at)));
// Several reads for one page: a write carries the oldest version among them, so nothing is written over unseen changes.
const oldest=(...rs)=>rs.filter(Boolean).map(r=>r.version).reduce((a,v)=>!a||(v.epoch===a.epoch&&v.revision<a.revision)?v:a,null);
async function pool(list,n,fn){const out=new Array(list.length);let i=0;await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(i<list.length){const k=i++;out[k]=await fn(list[k],k);}}));return out;}

// ---- Names for record IDs: what the screen shows wherever a read or a message would name an internal ID ----
const NAMES=new Map();
function learn(r){
 if(!r||typeof r!=='object')return;
 for(const s of UI?.records||[])NAMES.set(s.store_id,s.name);
 for(const it of r.items||[])if(it&&it.item_id&&it.name)NAMES.set(it.item_id,it.name);
 if(r.item?.item_id)NAMES.set(r.item.item_id,r.item.name);
 for(const c of [...(r.cards||[]),r.card,r.to_card,r.replacement].filter(Boolean))if(c.gift_card_id)NAMES.set(c.gift_card_id,'card •••• '+c.last4);
 for(const e of r.egifts||[])NAMES.set(e.egift_id,'the eGift from '+e.from.name);
 for(const o of [...(r.offers||[]),r.offer].filter(Boolean))if(o.offer_id&&o.title)NAMES.set(o.offer_id,'“'+o.title+'”');
 for(const s of [].concat(r.saved||[]))if(s&&s.saved_id)NAMES.set(s.saved_id,'“'+s.name+'”');
 for(const o of [...(r.orders||[]),r.order].filter(Boolean))if(o.order_id&&o.store)NAMES.set(o.order_id,'your order from '+o.store.name+' on '+dayName(o.placed_at));
 for(const c of r.credits||[])NAMES.set(c.credit_id,'the replacement credit for a '+c.name);
 for(const l of [...(r.cart?.lines||[]),...(r.lines||[])])if(l&&/^cl-/.test(l.line_id||'')&&l.name)NAMES.set(l.line_id,'the '+l.name);
 for(const c of Array.isArray(r.categories)?r.categories:[])if(c&&c.category&&c.name)CAT_NAMES.set(c.category,c.name);
}
const ID_RE=/\b(?:ord|of|gc|eg|cr|so|isp|rpt|adj|rfd|txn|pts|lot|cl|cal|clo|chg|pl|acct)-\d[0-9a-z-]*|\bevt-[0-9a-z][0-9a-z-]*|\b(?:st|itm|opt|ing)-[a-z][a-z0-9-]*/g;
const NOUN={ord:'this order',of:'this offer',gc:'this card',eg:'this eGift',cr:'a replacement credit',so:'this saved order',isp:'a store purchase',rpt:'your report',adj:'a points adjustment',
 rfd:'a refund',txn:'a card payment',pts:'a points entry',lot:'some points',cl:'a cart line',cal:'a calendar day',clo:'a closure',chg:'a menu change',pl:'the price list',acct:'your account',
 evt:'an update',st:'this store',itm:'this item',opt:'an option',ing:'an ingredient'};
const TOOLWORD={'orders.cancel':'Cancel order','orders.change':'Change order','offers.activate':'Activate','gift_cards.reload':'Add money','cart.add_line':'Add to cart'};
// Text from the App (refusals, issues, receipts) as the screen shows it: IDs become names, enum words become words, raw
// dates and year-months are written out.
function plain(text){
 return String(text??'')
  .replace(/\b[a-z_]+\.[a-z_.]+[a-z]\b/g,m=>TOOLWORD[m]||m)
  .replace(/\bPass a later pickup_at\b/g,'Choose a later pickup time').replace(/\bpickup_at\b/g,'pickup time')
  .replace(/\s*\((?:[a-z]{1,4})-\d[0-9a-z-]*\)/g,'')
  .replace(/\(((?:[a-z]{1,4})-\d[0-9a-z-]*), /g,'(')
  .replace(/\b(replacement credit) cr-\d[0-9a-z-]*/gi,'$1')
  .replace(/\bThere is no ([a-z ]+?) [a-z]{1,4}-[0-9a-z-]+( in this account)?\./g,'That $1 isn’t in this account.')
  .replace(/\bOrder ord-\d{4}(?!-)/g,'This order')
  .replace(/\b([Ll])ine ord-\d{4}-\d+/g,(m,l)=>l==='L'?'This item':'this item')
  .replace(/\b([Cc])redit cr-\d{4}/g,(m,c)=>c==='C'?'This credit':'this credit')
  .replace(/\bline (cl-\d+)/g,(m,id)=>NAMES.get(id)||'this item')
  .replace(CAT_RE,(m,list)=>'any '+joinOr(list.split(' or ').map(c=>CAT_ONE[c]||c)))
  .replace(/\bsize ((?:S|M|L|one)(?: or (?:S|M|L|one))*)\b/g,(m,list)=>joinOr(list.split(' or ').map(z=>z==='one'?'one size':SIZE[z])))
  .replace(/\border (ord-\d{4})(?!-)/g,(m,id)=>NAMES.get(id)||'this order')
  .replace(ID_RE,id=>NAMES.get(id)||NOUN[id.split('-')[0]]||'it')
  .replace(/\b(\d{4})-(\d{2})-(\d{2})(T[0-9:.]+(?:Z|[+-]\d{2}:\d{2})?)?\b/g,(m,y,mo,d,t)=>t?when(m):new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).format(new Date(y+'-'+mo+'-'+d+'T12:00:00Z')))
  .replace(/\b(\d{4})-(0[1-9]|1[0-2])\b(?!-\d)/g,(m,y,mo)=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(y+'-'+mo+'-15T12:00:00Z')))
  .replace(/\b([a-z]+(?:_[a-z]+)+)\b/g,m=>m.replace(/_/g,' '));
}
// Refusals and notes also read as a person would say them: a long date the App writes ("on Thursday, December 3, 2026")
// becomes today, tomorrow or a short date; "…; got 2 (Whole milk, Nonfat milk)" becomes "(you chose 2: …)", "; got $0.00"
// "(you entered $0.00)", and "Line 1" the page's "Item 1". The receipt keeps the App's own wording (plain only), since it
// is the App's document.
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const LONG_DAY=new RegExp('(\\bon )?\\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), ('+MONTHS.join('|')+') (\\d{1,2}), (\\d{4})\\b','g');
function say(text){
 return plain(text)
  .replace(LONG_DAY,(m,on,mon,d,y)=>{const date=y+'-'+String(MONTHS.indexOf(mon)+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),t=today();
   if(date===t)return 'today';if(date===addDays(t,1))return 'tomorrow';if(date===addDays(t,-1))return 'yesterday';
   return (on?'on ':'')+new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',...(y!==t.slice(0,4)?{year:'numeric'}:{})}).format(new Date(date+'T12:00:00Z'));})
  .replace(/ characters; got (\d+)/g,' characters (this one has $1)')
  .replace(/; got (−?\$[\d,]+\.\d\d)/g,' (you entered $1)')
  .replace(/; got (\d+)(?: \(([^)]*)\))?/g,(m,n,what)=>' (you chose '+n+(what?': '+what:'')+')')
  .replace(/\b([Ll])ine (\d+)\b/g,(m,l,n)=>(l==='L'?'Item ':'item ')+n);
}

// ---- Pictures: /media/manifest.json (mochadillo.media.v1) lists every file and the rules that pick one per record ----
const MEDIA={files:new Map(),items:{},categories:{},sizes:{},tiers:{},birthday:null,cards:{},offers:{},map:null};
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
let mediaLoad=null;
function loadMedia(){
 return mediaLoad||(mediaLoad=fetch('/media/manifest.json',{cache:'no-store',credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(m=>{
  if(!m||typeof m!=='object')return;
  for(const f of Array.isArray(m.files)?m.files:[])if(f&&typeof f.url==='string'&&/^\/media\/[\w./-]+\.(svg|png|jpe?g|webp)$/.test(f.url))MEDIA.files.set(f.url,f);
  Object.assign(MEDIA,{items:obj(m.items),categories:obj(m.categories),sizes:obj(m.sizes),tiers:obj(obj(m.rewards).tiers),birthday:obj(m.rewards).birthday||null,cards:obj(m.cards),offers:obj(m.offers)});
  const map=obj(m.map);MEDIA.map=MEDIA.files.has(map.url)&&+map.width&&+map.height?{url:map.url,width:+map.width,height:+map.height,pins:obj(map.pins)}:null;
  if(typeof obj(m.frame).color==='string'&&/^#[0-9a-f]{3,8}$/i.test(m.frame.color))document.body.style.setProperty('--frame',m.frame.color);
 }).catch(()=>{}));
}
// A file is used only when the manifest lists it, so a missing picture never becomes a failed request.
const listed=u=>typeof u==='string'&&MEDIA.files.get(u)||null;
const pinOf=id=>{const p=MEDIA.map&&MEDIA.map.pins[id];return Array.isArray(p)&&p.length>=2&&isFinite(p[0])&&isFinite(p[1])?{x:+p[0],y:+p[1]}:null;};
// Cards: by_id, else by_origin[origin kind], else default; an eGift: by_id, else by_origin.egift, else default.
function cardMedia(id,rec){const c=MEDIA.cards,by=obj(c.by_id),origin=obj(c.by_origin),name=by[id]||(rec&&rec.origin?origin[rec.origin.kind]:null)||c.default;return listed(obj(c.designs)[name]);}
// Offers: the first item's picture, else the picture of the first category, the store, the hours or any order, for the offer's reward.
function offerMedia(o){
 const x=MEDIA.offers,k=o.conditions||{},reward=obj(x.reward)[o.kind];
 if((k.item_ids||[]).length)return listed(MEDIA.items[k.item_ids[0]]);
 if(!reward)return null;
 if((k.categories||[]).length)return listed(obj(obj(x.by_category)[k.categories[0]])[reward]);
 return listed(obj((k.store_ids||[]).length?x.store:k.hours?x.hours:x.any)[reward]);
}
function mediaFor(kind,key,rec){
 if(kind==='item')return listed(MEDIA.items[key]);
 if(kind==='category')return listed(MEDIA.categories[key]);
 if(kind==='size')return listed(MEDIA.sizes[key]);
 if(kind==='tier')return listed(MEDIA.tiers[key]);
 if(kind==='birthday')return listed(MEDIA.birthday);
 if(kind==='card')return cardMedia(key,rec);
 if(kind==='offer')return rec?offerMedia(rec):null;
 return null;
}
const SIZES={xs:36,sm:48,line:60,md:72,tier:72,offer:76,tile:132,hero:300,size:36,mini:96,card:358};
// A picture slot: the listed file with its size and alt text, else a drawn placeholder of the same shape.
function picture(kind,key,alt,size='md',rec=null,ph=null){
 const f=mediaFor(kind,key,rec),px=SIZES[size]||64,shape=kind==='card'?'card':kind==='size'?'plain':size==='hero'?'band':'round';
 const box=el('span',{class:'mo-pic '+shape+' s-'+size,'data-pic':kind});
 if(f){
  const w=f.width||px,h=f.height||(shape==='card'?Math.round(px/1.586):px);
  box.append(el('img',{src:f.url,alt:f.alt||alt,width:String(w),height:String(h),decoding:'async'}));box.dataset.src=f.url;
 }else{box.classList.add('ph');box.setAttribute('role','img');box.setAttribute('aria-label',alt);if(ph)box.dataset.art=ph;box.append(el('i',{'aria-hidden':'true'}));}
 return box;
}
const thumbs=(lines,max=3)=>el('span',{class:'mo-stack'},...lines.slice(0,max).map(l=>picture('item',l.item_id,l.name,'xs')),
 lines.length>max?el('span',{class:'mo-stack-more','aria-label':(lines.length-max)+' more'},'+'+(lines.length-max)):null);

// ---- DOM helpers (text is always set as text) ----
// A drawn icon (gui/public/media/icons, listed in the manifest), shown by style.css as a mask in the text colour.
const icon=(name,cls='')=>el('span',{class:'mo-ic'+(cls?' '+cls:''),'data-ic':name,'aria-hidden':'true'});
const tag=(text,tone='')=>el('span',{class:'mo-tag'+(tone?' '+tone:'')},text);
const chip=(text,tone='',attrs={})=>el('span',{class:'mo-chip'+(tone?' '+tone:''),...attrs},text);
const alertBox=name=>el('p',{class:'mo-alert',role:'alert','data-alert':name,hidden:true});
// A link to something the account does not have: a short note at the top of the page it falls back to.
const notice=(name,text)=>el('p',{class:'mo-banner mo-linknote',role:'status','data-notice':name},text);
// A refusal: a short heading over the App's explanation in the page's words. The App's code and verbatim message stay
// in data-code and data-message. Core's own schema sentence ("Arguments do not match inputSchema") is not the App's
// explanation, so the page says what it means instead.
const SCHEMA_TEXT='Something in this form is missing or too long. Check it and try again.';
// A conflict says what to do on this page: Refresh, which keeps an open form as it was typed.
const staleText=box=>box.closest('.mo-panel,.mo-item-page')?'Tap Refresh to see what changed. What you entered stays in the form, ready to save again.'
 :'Tap Refresh to see what changed, then try again.';
const headingFor=(code,message)=>code==='invalid_build'&&/\ba label has at most\b/.test(message)?'Label too long'
 :code==='invalid_build'&&/\bthe quantity must be\b/.test(message)?'Check the quantity':HEADING[code]||'That didn’t work';
function fail(box,e){
 const code=codeOf(e),message=e?.message||String(e);
 const text=QUIET[code]||(code==='stale_version'?staleText(box):code==='invalid_arguments'&&/\binputSchema\b/.test(message)?SCHEMA_TEXT:say(message));
 box.replaceChildren(el('strong',{class:'mo-alert-head'},headingFor(code,message)),el('span',{class:'mo-alert-text'},text));
 box.dataset.code=code;box.dataset.message=message;box.hidden=false;
}
function clear(box){if(!box)return;box.replaceChildren();delete box.dataset.code;delete box.dataset.message;box.hidden=true;}
const field=(label,input,help)=>el('label',{class:'mo-field'},el('span',{},label),input,help?el('small',{},help):null);
// A save that needs something typed first stays disabled, with the reason beside it, until it is there.
function gate(btn,why){const hint=el('small',{class:'mo-why','data-why':''}),upd=()=>{const r=why();btn.disabled=!!r;hint.textContent=r||'';hint.hidden=!r;};upd();return {hint,upd};}
function choose(attrs,options,value,onchange){const s=el('select',{...attrs,onchange:e=>onchange(e.target.value)},options.map(([v,l])=>el('option',{value:v},l)));s.value=value??'';return s;}
const segmented=(name,options,value,pick)=>el('div',{class:'mo-seg',role:'group','data-field':name},options.map(([v,l])=>el('button',{type:'button','data-value':v,'aria-pressed':String(v===value),onclick:()=>pick(v)},l)));
const button=(label,action,onclick,cls='mo-btn')=>el('button',{type:'button',class:cls,'data-action':action,onclick},label);
const section=(title,...children)=>el('section',{class:'mo-section'},title?el('h2',{},title):null,...children);
const trow=(name,label,value)=>el('div',{class:'mo-trow','data-total':name},el('span',{},label),el('strong',{},value));
const modeChip=(m,text)=>el('span',{class:'mo-mode','data-mode':m},el('i',{'aria-hidden':'true'}),text||MODE[m]||'On arrival');
const at=(n,props)=>{for(const [k,v] of Object.entries(props))n.style.setProperty(k,v);return n;};

async function read(ui,name,args={}){const r=await ui.call(T+name,args);if(r.as_of)lastAsOf=r.as_of;learn(r);return r;}
// A versioned write: the version is the one read when the page or form opened. The same form contents and version
// reuse their request ID until it commits, so a retry after a lost response is answered from Core's receipt.
const pending=new Map();
async function write(ui,name,args,version){
 if(!version)throw Object.assign(Error('This page has no state version yet. Tap Refresh and try again.'),{code:'request_failed'});
 const payload={...structuredClone(args),expected_version:version},key=name+JSON.stringify(payload);
 if(!pending.has(key))pending.set(key,'web-'+crypto.randomUUID());
 payload.request_id=pending.get(key);
 const r=await ui.call(T+name,payload);pending.delete(key);learn(r);return r;
}
async function run(btn,box,fn){
 if(busy)return;busy=true;document.body.dataset.busy='true';if(btn)btn.disabled=true;clear(box);
 try{await fn();}catch(e){if(box&&box.isConnected)fail(box,e);else UI?.error(e);}
 finally{busy=false;delete document.body.dataset.busy;if(btn)btn.disabled=false;}
}
// After a write: refresh first (the current tab re-renders), then switch tabs, so the last render is the target page.
async function go(ui,tab,refresh=false){
 persist();
 if(refresh)await ui.refresh();
 if(!refresh||tab!==ui.section)await ui.navigate(tab);
}

// ---- shell: top bar, the page, the pickup-store bar and the five tabs (mount's section nav) ----
function pageName(tab){
 if(tab==='menu')return S.menuView==='item'&&S.item?'item':S.menuView==='stores'?'stores':'menu';
 if(tab==='orders')return S.ordersView==='history'||S.ordersView==='saved'?'history':'order';
 return {cart:'cart',rewards:'offers',cards:'gift_cards'}[tab]||'stores';
}
function topBar(ui){
 const t=lastAsOf||ui.aux?.as_of;
 return el('header',{class:'mo-top'},
  el('div',{class:'mo-bar'},el('img',{class:'mo-logo',src:'/favicon.svg',alt:'',width:'40',height:'40'}),el('strong',{class:'mo-brand'},'Mochadillo'),
   el('span',{class:'mo-clock','data-as-of':t||''},t?dayName(t)+' · '+clock(t):''),
   el('button',{type:'button',class:'mo-icon','aria-label':'Refresh','data-action':'refresh',onclick:()=>ui.refresh().catch(ui.error)},icon('refresh'))));
}
// The pickup-store bar docked above the tabs on the Menu (not the store list itself) and Cart tabs.
function chooserBar(ui){
 const st=storeOf(S.store_id);
 return el('div',{class:'mo-chooser'},el('button',{type:'button',class:'mo-chooser-btn','data-action':'choose-store','data-store-id':S.store_id||'','data-mode':S.mode||'','data-timing':S.timing,
   onclick:()=>{S.menuView='stores';go(ui,'menu').catch(ui.error);}},
  el('span',{class:'mo-pin','aria-hidden':'true'}),
  el('span',{class:'mo-chooser-text'},el('small',{},st?'Pickup at':'Prices and availability depend on the store'),el('strong',{'data-ctx':'store'},st?st.name:'Choose a pickup store'),
   st?el('small',{'data-ctx':'mode'},[MODE[S.mode],timingText()].filter(Boolean).join(' · ')):null),
  icon('chevron-down','mo-chevron')));
}
function dock(ui,tab,name){
 const bar=document.querySelector('.sidebar');if(!bar)return;
 bar.querySelector('.mo-chooser')?.remove();
 const show=(tab==='menu'&&name!=='stores')||tab==='cart';
 document.body.dataset.chooser=String(show);
 if(show)bar.prepend(chooserBar(ui));
}
// The browser tab names the page, as the reference's titles do ("Menu", the item's name, "Order status").
const PAGE_TITLE={menu:'Menu',stores:'Choose a pickup store',item:'Item',cart:'Cart',order:'Order status',history:'Order history',offers:'Rewards and offers',gift_cards:'Gift cards and payment'};
const setTitle=t=>{document.title=t+' · Mochadillo';};
function view(ui){
 UI=ui;const tab=ui.section,name=pageName(tab),n=++ticket;setTitle(PAGE_TITLE[name]);
 // A pickup store kept from another run or dataset that this one does not have is dropped.
 if(S.store_id&&(ui.records||[]).length&&!storeOf(S.store_id)){S.store_id=null;S.mode=null;persist();}
 // An offer stays selected while its page is open, refreshed or reloaded; coming to Rewards from another page (its tab)
 // shows the offers without one, unless a link names it.
 if(name==='offers'&&lastPage!=='offers'&&!linked&&S.selected.offers){S.selected.offers=null;persist();}
 lastPage=name;linked=false;
 syncRoute(name);
 document.body.dataset.page=name;dock(ui,tab,name);
 const box=el('div',{class:'mo-page','data-tab':tab,'data-page':name,'data-state':'loading'},topBar(ui),el('p',{class:'mo-muted mo-pad'},'Loading…'));
 const done=(nodes,version,title)=>{
  if(n!==ticket)return;
  setTitle(title||PAGE_TITLE[name]);
  const flash=M.flash&&M.flash.page===name?M.flash:null;if(flash)M.flash=null;
  if(version)box.dataset.version=version.epoch+':'+version.revision;
  box.replaceChildren(...[topBar(ui),flash?el('p',{class:'mo-flash',role:'status','data-flash':name},flash.text):null,...[nodes].flat(Infinity)].filter(Boolean));
  box.dataset.state='ready';dock(ui,tab,name);syncRoute(name,true);
  const badge=document.querySelectorAll('.sidebar nav button')[1]?.querySelector('small'),count=ui.aux?.account?.cart_line_count;
  if(badge)badge.textContent=count?String(count):'';
  if(M.scroll){const target=box.querySelector(M.scroll);M.scroll=null;if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'center'}));}
  for(const row of box.querySelectorAll('.mo-cardswitch')){const on=row.querySelector('[aria-pressed=true]');if(on)row.scrollLeft=Math.max(0,on.offsetLeft-(row.clientWidth-on.offsetWidth)/2);}
  for(const d of box.querySelectorAll('[data-clamp]')){const t=d.nextElementSibling;if(!t||t.dataset.action!=='more-offer-text')continue;
   const open=d.dataset.open;d.dataset.open='false';const cut=d.scrollHeight>d.clientHeight+1;d.dataset.open=open;t.hidden=!cut;}
 };
 PAGES[name](ui).then(r=>done(r.nodes,r.version,r.title),e=>{const a=alertBox('page');fail(a,e);done(section('Something went wrong',a),null,'Something went wrong');});
 return box;
}

// ---- Art: placeholders drawn in CSS where the manifest has no picture ----
const MENU_GROUPS=[['Coffee',['brewed','cold_brew','espresso']],['Tea and chai',['chai','tea']],['Coolers and blended',['refresher','blended']],['Food',['bakery','breakfast','lunch','snack']],
 ['To brew at home',['beans']]];
const ART={brewed:'hot',cold_brew:'iced',espresso:'hot',chai:'hot',tea:'hot',refresher:'iced',blended:'blended',bakery:'pastry',breakfast:'sandwich',lunch:'sandwich',beans:'beans',snack:'pastry'};
const artOf=x=>x.temperature==='iced'?(x.category==='blended'?'blended':'iced'):x.temperature==='hot'?'hot':ART[x.category]||'hot';
const catName=c=>CAT_NAMES.get(c)||cap(catText(c));

// ---- Stores and menu ----
function slots(){
 const [h,m]=(lastAsOf?localTime(lastAsOf):'00:00').split(':').map(Number),out=[];
 for(let t=Math.floor((h*60+m)/30)*30+30;t<24*60;t+=30)out.push(String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'));
 if(S.filter.at&&!out.includes(S.filter.at))out.unshift(S.filter.at);
 return out;
}
const WEEK=[['mon','Monday'],['tue','Tuesday'],['wed','Wednesday'],['thu','Thursday'],['fri','Friday'],['sat','Saturday'],['sun','Sunday']];
// The details of a store, opened from its card: the hold time, the weekly hours with their attribution, the special days
// coming up and what is sold out now.
function storeInfo(ui,row){
 const id=row.store_id,box=el('div',{class:'mo-store-info','data-store-info':id},el('p',{class:'mo-muted'},'Loading…')),a=alertBox('store-info');
 read(ui,'stores.get',{id}).then(({store:s})=>{
  const special=s.days.filter(d=>d.source!=='weekly'||d.closures.length);
  box.replaceChildren(...[s.description?el('p',{class:'mo-desc-full'},s.description):null,
   el('p',{class:'mo-store-hold','data-hold-min':String(row.hold_min)},'Orders are held '+row.hold_min+' min after they are ready.'),
   el('h4',{},'Weekly hours'),
   el('ul',{class:'mo-hours','data-list':'weekly'},WEEK.map(([k,l])=>el('li',{'data-day':k,'data-weekly':s.weekly[k]?s.weekly[k].open+'-'+s.weekly[k].close:'closed'},el('span',{},l),el('span',{},s.weekly[k]?wall(s.weekly[k].open)+' – '+wall(s.weekly[k].close):'Closed')))),
   special.length?el('h4',{},'Coming up'):null,
   special.length?el('ul',{class:'mo-hours','data-list':'special-days'},special.map(d=>el('li',{'data-date':d.date},el('span',{},dateLabel(d.date)+(d.entry?' · '+d.entry.name:'')),
    el('span',{},(d.hours?wall(d.hours.open)+' – '+wall(d.hours.close):'Closed')+(d.closures.length?' · closed until '+clock(d.closures[0].until):''))))):null,
   s.sold_out.length?el('p',{class:'mo-warn-text'},'Sold out now: '+s.sold_out.map(x=>x.name).join(', ')):null,
   el('p',{class:'mo-attrib'},'Store weekly hours derived from OpenStreetMap data, © OpenStreetMap contributors, ODbL 1.0')].filter(Boolean));
 },e=>{fail(a,e);box.replaceChildren(a);});
 return box;
}
// The map of the town with a pin per listed store and the count of stores shown. A pin selects its store card and
// brings it into view in the list, with no new read.
function storeMap(stores,focus,count,shown){
 const m=MEDIA.map;if(!m)return null;
 const box=at(el('div',{class:'mo-map','data-map':''},el('img',{src:m.url,alt:listed(m.url).alt||'Map of the town with the Mochadillo stores',width:String(m.width),height:String(m.height)})),{'aspect-ratio':m.width+' / '+m.height});
 for(const s of stores){
  const p=pinOf(s.store_id);if(!p)continue;
  box.append(at(el('button',{type:'button',class:'mo-map-pin','data-pin':s.store_id,'data-open':String(s.open_now),'aria-pressed':String(s.store_id===focus),'aria-label':s.name+(s.open_now?', open':', closed'),
   hidden:!shown(s),onclick:()=>focusStore(s.store_id,'start')},el('span',{'aria-hidden':'true'})),{left:p.x*100+'%',top:p.y*100+'%'}));
 }
 box.append(count);
 return box;
}
// Selecting a store (its card or its pin) marks it on the map and in the list, where its card offers Pick up here.
function focusStore(id,block='nearest'){
 M.storeFocus=id;
 for(const b of document.querySelectorAll('.mo-map-pin'))b.setAttribute('aria-pressed',String(b.dataset.pin===id));
 for(const c of document.querySelectorAll('[data-list=stores] > [data-store-id]')){c.dataset.focused=String(c.dataset.storeId===id);c.querySelector('[data-action=focus-store]')?.setAttribute('aria-pressed',c.dataset.focused);}
 document.querySelector('[data-list=stores] > [data-store-id="'+id+'"]')?.scrollIntoView({block,behavior:'smooth'});
}
// A pickup mode as the store cards show it: an icon over its name.
const amenity=(m,label,sub)=>el('span',{class:'mo-amenity','data-mode':m},el('i',{'aria-hidden':'true'}),el('span',{},label),sub?el('small',{},sub):null);
// The store list is a locator, like the reference's: the mode toggle, a search box with a Filter button (open at a time,
// open stores only) and the town map stay on screen, and the store cards scroll under them. A card gives the store's
// name and address, open or closed with today's hours, the kitchen lead and the pickup modes. Tapping a card or its pin
// selects the store; the selected card (at first the chosen store, else the first one listed) offers Pick up here. The
// search filters the listed stores by name and street on the page, without a new read.
async function storesPage(ui){
 const f=S.filter,args={};
 if(f.mode)args.mode=f.mode;
 if(f.at)args.at=zoned(today(),f.at);
 if(f.open_only)args.open_only=true;
 const r=await read(ui,'stores.list',args),home=ui.aux?.account?.profile?.home_store_id;
 const again=()=>{persist();go(ui,'menu').catch(ui.error);};
 const query=()=>(f.q||'').trim().toLowerCase();
 const shown=s=>!query()||[s.name,s.address.line1,s.address.city].some(x=>String(x||'').toLowerCase().includes(query()));
 const at1=f.at?' at '+wall(f.at):' now',nFilters=(f.at?1:0)+(f.open_only?1:0);
 const countText=n=>n+' of '+plural((ui.records||[]).length,'store')+(f.mode?' · '+(MODE[f.mode]||'On arrival'):'')+(query()?' · “'+f.q.trim()+'”':'')+' · '+(f.at?'open at '+wall(f.at)+' today':f.open_only?'open now':'as of now');
 const ids=r.stores.filter(shown).map(s=>s.store_id),want=M.storeFocus||S.store_id;
 const focus=want&&ids.includes(want)?want:ids[0]||null;
 const rows=r.stores.map(s=>{
  const cl=s.closure,chosen=s.store_id===S.store_id,info=M.storeInfo===s.store_id,on=s.store_id===focus;
  return el('article',{class:'mo-store','data-store-id':s.store_id,'data-open-now':String(s.open_now),'data-chosen':String(chosen),'data-focused':String(on),hidden:!shown(s),
    onclick:e=>{if(!e.target.closest('button,a,input,select'))focusStore(s.store_id);}},
   el('div',{class:'mo-store-head'},
    el('button',{type:'button',class:'mo-store-title','data-action':'focus-store','aria-pressed':String(on),onclick:()=>focusStore(s.store_id)},
     el('span',{class:'mo-name-row'},el('strong',{class:'mo-name'},s.name),s.store_id===home?el('span',{class:'mo-home'},'Your home store'):null),
     el('span',{class:'mo-addr'},s.address.line1+', '+s.address.city)),
    el('button',{type:'button',class:'mo-info','data-action':'store-info','aria-expanded':String(info),'aria-label':(info?'Hide the details of ':'Details of ')+s.name,
     onclick:()=>{M.storeInfo=info?null:s.store_id;M.storeFocus=s.store_id;M.scroll='[data-list=stores] > [data-store-id="'+s.store_id+'"]';go(ui,'menu').catch(ui.error);}},el('i',{'aria-hidden':'true'}))),
   el('span',{class:'mo-open','data-state':s.open_now?'open':'closed','data-hours':s.hours?s.hours.open+'-'+s.hours.close:'closed'},el('i',{'aria-hidden':'true'}),
    (s.open_now?'Open':'Closed')+at1+' · '+(s.hours?(s.date===today()?'Today ':dateLabel(s.date)+' ')+wall(s.hours.open)+' – '+wall(s.hours.close):'closed all day')),
   el('small',{class:'mo-store-lead','data-lead-min':String(s.lead_min)},'Ready in about '+s.lead_min+' min after you order'),
   cl?el('small',{class:'mo-warn-text mo-closure','data-closure':cl.closure_id},'Closed until '+when(cl.until)+(cl.reason?' · '+cl.reason:'')):null,
   el('div',{class:'mo-store-foot'},
    el('div',{class:'mo-amen'},...s.modes.map(m=>amenity(m,MODE[m],m==='curbside'&&s.curbside_spots?plural(s.curbside_spots,'spot'):null)),s.on_arrival?amenity('on_arrival','On arrival'):null),
    button(chosen?'Picking up here':'Pick up here','choose',()=>chooseStore(ui,s),'mo-btn primary mo-here')),
   info?storeInfo(ui,s):null);
 });
 const count=el('p',{class:'mo-loc-count','data-list-at':r.at,role:'status'},countText(ids.length));
 const none=el('p',{class:'mo-empty mo-loc-none','data-search-empty':'',hidden:!(r.stores.length&&!ids.length)},'No store matches “'+(f.q||'').trim()+'”.');
 // The search filters the cards and pins in place (focus stays in the box), and the URL keeps it.
 const applySearch=()=>{
  const list=r.stores.filter(shown);
  for(const c of rows)c.hidden=!list.some(s=>s.store_id===c.dataset.storeId);
  for(const b of document.querySelectorAll('.mo-map-pin'))b.hidden=!list.some(s=>s.store_id===b.dataset.pin);
  count.textContent=countText(list.length);none.textContent='No store matches “'+(f.q||'').trim()+'”.';none.hidden=!(r.stores.length&&!list.length);
  if(list.length&&!list.some(s=>s.store_id===M.storeFocus||(!M.storeFocus&&s.store_id===focus)))focusStore(list[0].store_id);
 };
 const search=el('input',{type:'search','data-field':'store-search',placeholder:'Store name or street','aria-label':'Find a store by name or street',value:f.q||'',autocomplete:'off',
  oninput:e=>{f.q=e.target.value;persist();applySearch();syncRoute('stores',true);}});
 const head=el('div',{class:'mo-loc-head'},
  segmented('mode',[['','Any'],['in_store','In store'],['drive_thru','Drive-thru'],['curbside','Curbside'],['on_arrival','On arrival']],f.mode,v=>{f.mode=v;again();}),
  el('div',{class:'mo-loc-row'},
   el('button',{type:'button',class:'mo-back-ic','data-action':'crumb-menu','aria-label':'Back to the menu',onclick:()=>{S.menuView='menu';M.storeFocus=null;go(ui,'menu').catch(ui.error);}},el('i',{'aria-hidden':'true'})),
   el('label',{class:'mo-loc-search'},el('span',{class:'mo-search-ic','aria-hidden':'true'}),search),
   el('button',{type:'button',class:'mo-loc-filter','data-action':'toggle-filters','aria-expanded':String(M.locFilters),'aria-label':'Filter'+(nFilters?', '+plural(nFilters,'filter')+' on':''),
    onclick:()=>{M.locFilters=!M.locFilters;go(ui,'menu').catch(ui.error);}},'Filter',nFilters?el('b',{'aria-hidden':'true'},String(nFilters)):null)),
  M.locFilters?el('div',{class:'mo-loc-row mo-loc-filters','data-filters':''},
   el('label',{class:'mo-loc-at'},el('span',{class:'mo-clock-ic','aria-hidden':'true'}),el('span',{class:'mo-loc-at-label'},'Open at'),
    choose({'data-field':'at','aria-label':'Open at, today'},[['','Now'],...slots().map(t=>[t,wall(t)])],f.at,v=>{f.at=v;again();})),
   el('label',{class:'mo-loc-open'},el('input',{type:'checkbox','data-field':'open_only',checked:!!f.open_only,onchange:e=>{f.open_only=e.target.checked;again();}}),'Open only')):null);
 const map=storeMap(r.stores,focus,count,shown);
 const list=el('div',{class:'mo-loc-list'},map?null:count,
  el('div',{class:'mo-storelist','data-list':'stores'},rows.length?rows:el('p',{class:'mo-empty'},'No store matches these filters.')),none,
  el('p',{class:'mo-attrib','data-attribution':'osm'},'Store weekly hours derived from OpenStreetMap data, © OpenStreetMap contributors, ODbL 1.0'));
 return {version:r.version,title:'Choose a pickup store',nodes:el('section',{class:'mo-locator','data-locator':''},head,map,list)};
}
function chooseStore(ui,s){
 const wanted=S.filter.mode&&S.filter.mode!=='on_arrival'?S.filter.mode:S.mode;
 S.store_id=s.store_id;S.mode=s.modes.includes(wanted)?wanted:s.modes[0];
 if(S.filter.mode==='on_arrival'&&s.on_arrival)S.timing='on_arrival';
 else if(S.filter.at){S.timing='scheduled';S.day=today();S.time=S.filter.at;}
 if(S.timing==='on_arrival'&&!s.on_arrival)S.timing='asap';
 S.menuView='menu';M.storeInfo=null;M.storeFocus=null;M.preview=null;go(ui,'menu').catch(ui.error);
}
function pickupControls(ui,st){
 const kinds=[['asap','ASAP'],['scheduled','Scheduled']];if(!st||st.on_arrival)kinds.push(['on_arrival','On arrival']);
 if(S.day&&S.day<today())S.day=today();
 const days=[0,1,2,3].map(i=>{const d=addDays(today(),i);return [d,(i===0?'Today, ':'')+dateLabel(d)];});
 const changed=()=>{M.preview=null;go(ui,ui.section).catch(ui.error);};
 const time=el('input',{type:'time',step:'300','data-field':'time',value:S.time||'',onchange:e=>{S.time=e.target.value;changed();}});
 return el('div',{class:'mo-pickup','data-pickup':S.timing},
  el('div',{class:'mo-pickup-row'},el('span',{class:'mo-label'},'Pickup'),segmented('timing',kinds,S.timing,v=>{S.timing=v;if(v==='scheduled'&&!S.day)S.day=today();changed();})),
  st?el('div',{class:'mo-pickup-row'},el('span',{class:'mo-label'},'How'),segmented('mode',st.modes.map(m=>[m,MODE[m]]),S.mode,v=>{S.mode=v;changed();})):null,
  S.timing==='scheduled'?el('div',{class:'mo-inline'},field('Day',choose({'data-field':'day'},days,S.day||today(),v=>{S.day=v;changed();})),field('Window starts',time,'5-minute windows')):null);
}
// A category page's sections, like the reference's: this season's items under the season's name, then the year-round
// ones (hot and iced drinks apart), then what is coming soon and what is out of season for the pickup. Menu order inside.
function catSections(items){
 const seasons=new Map(),by={hot:[],iced:[],year:[],soon:[],off:[]};
 for(const it of items){
  if(it.availability==='out_of_season')by.off.push(it);
  else if(it.availability==='upcoming')by.soon.push(it);
  else if(it.season){if(!seasons.has(it.season.name))seasons.set(it.season.name,{season:it.season,items:[]});seasons.get(it.season.name).items.push(it);}
  else by[it.temperature==='hot'||it.temperature==='iced'?it.temperature:'year'].push(it);
 }
 return [...[...seasons.values()].map(x=>({key:'season',title:x.season.name,sub:'Until '+dateLabel(x.season.until),items:x.items})),
  {key:'hot',title:'Hot',items:by.hot},{key:'iced',title:'Iced',items:by.iced},{key:'year',title:'Year-round',items:by.year},
  {key:'soon',title:'Coming soon',items:by.soon},{key:'off',title:'Out of season',sub:'Not available for this pickup',items:by.off}].filter(x=>x.items.length);
}
const seasonSections=items=>{const m=new Map();for(const it of items){if(!m.has(it.season.name))m.set(it.season.name,{key:'season',title:it.season.name,
 sub:dateLabel(it.season.from)+' – '+dateLabel(it.season.until),items:[]});m.get(it.season.name).items.push(it);}return [...m.values()];};
function menuTabs(ui){
 const t=S.menuView==='category'?'menu':S.menuTab||'menu';
 return el('nav',{class:'mo-menutabs','data-subnav':'menu'},[['menu','Menu'],['seasonal','Seasonal'],['history','Past orders'],['saved','Saved']].map(([k,l])=>
  el('button',{type:'button','data-menu-tab':k,'aria-pressed':String(t===k),onclick:()=>{
   if(k==='history'||k==='saved'){S.ordersView=k;M.hist.panel=null;go(ui,'orders').catch(ui.error);return;}
   S.menuTab=k;S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);}},l)));
}
async function menuPage(ui){
 const st=storeOf(S.store_id),args={},p=pickupAt();
 if(st)args.store_id=st.store_id;if(p)args.pickup_at=p;
 if(st&&!st.modes.includes(S.mode)){S.mode=st.modes[0];persist();}
 const replacing=S.replace?el('p',{class:'mo-banner','data-replacing':S.replace.line_id},'Choose a replacement for item '+S.replace.index+' ('+S.replace.name+(S.replace.label?', '+S.replace.label:'')+').',
  button('Keep it','cancel-replace',()=>{S.replace=null;go(ui,'cart').catch(ui.error);},'mo-link')):null;
 let r;
 try{r=await read(ui,'menu.list',args);}
 catch(e){
  if(!e.code)throw e;const a=alertBox('menu');fail(a,e);
  return {nodes:[menuTabs(ui),el('section',{class:'mo-section mo-menuhome','data-refusal':e.code},el('h2',{class:'mo-title'},st?st.name:'Menu'),pickupControls(ui,st),replacing,a,
   el('div',{class:'mo-actions'},button('Choose another store','other-store',()=>{S.menuView='stores';go(ui,'menu').catch(ui.error);},'mo-btn primary')))]};
 }
 const date=localDate(r.pickup_at),names=Object.fromEntries(r.categories.map(c=>[c.category,c.name])),byCat=new Map(r.categories.map(c=>[c.category,[]]));
 for(const it of r.items){if(!byCat.has(it.category))byCat.set(it.category,[]);byCat.get(it.category).push(it);}
 // A link to a category the menu does not have: say so on the menu home.
 const badCat=S.menuView==='category'&&!byCat.has(S.category);
 if(badCat){S.menuView='menu';S.category=null;persist();}
 const tile=(it,inSeason)=>{
  const s=it.season,sizes=it.sizes.filter(z=>it.prices[z]!=null),low=sizes.length?Math.min(...sizes.map(z=>it.prices[z])):null;
  const avail=it.availability==='sold_out'?tag('Sold out at '+(st?st.name:'this store'),'bad'):it.availability==='out_of_season'?tag(s&&s.until<date?'Season ended '+dateLabel(s.until):'Not in season','warn')
   :it.availability==='upcoming'?tag(s?'From '+dateLabel(s.from):'Coming soon','info'):null;
  return el('button',{type:'button',class:'mo-tile','data-item-id':it.item_id,'data-availability':it.availability,onclick:()=>openItem(ui,it.item_id)},
   picture('item',it.item_id,it.name,'tile',null,artOf(it)),el('strong',{class:'mo-tile-name'},it.name),el('span',{class:'mo-price'},low==null?'':(sizes.length>1?'from ':'')+money(low)),
   (s&&!inSeason)||avail?el('span',{class:'mo-tags'},s&&!inSeason?tag(s.name+(s.until>=date?' · until '+dateLabel(s.until):''),'season'):null,avail):null);
 };
 const sections=(list,attrs)=>el('div',{class:'mo-catsecs','data-list':'menu',...attrs},list.length?null:el('p',{class:'mo-empty'},'Nothing in this category right now.'),list.map(x=>el('section',{class:'mo-catsec','data-section':x.key},
  el('h3',{class:'mo-catsec-head'},el('span',{},x.title),x.sub?el('small',{},x.sub):null),el('div',{class:'mo-grid'},x.items.map(it=>tile(it,x.key==='season'&&!attrs['data-tab']))))));
 const ctx=st?el('p',{class:'mo-menu-ctx'},el('span',{class:'mo-pin','aria-hidden':'true'}),'Availability at '+st.name+' for '+(p?'pickup '+when(r.pickup_at):'pickup now')):null;
 let body,title='Menu';
 if(S.menuView==='category'&&byCat.has(S.category)){
  const cat=S.category;
  body=el('section',{class:'mo-section mo-catpage','data-category-page':cat},
   el('nav',{class:'mo-crumbs'},button('Menu','crumb-menu',()=>{S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-link'),el('span',{'aria-hidden':'true'},'/'),el('span',{},names[cat]||catName(cat))),
   el('h2',{class:'mo-title'},names[cat]||catName(cat)),ctx,replacing,
   sections(catSections(byCat.get(cat)),{'data-category':cat}));
  title=names[cat]||catName(cat);
 }else if((S.menuTab||'menu')==='seasonal'){
  title='Seasonal';
  const items=r.items.filter(it=>it.season);
  body=el('section',{class:'mo-section mo-catpage','data-tab':'seasonal'},el('h2',{class:'mo-title'},'Seasonal'),pickupControls(ui,st),ctx,replacing,
   el('p',{class:'mo-muted mo-seasonal-note'},'This season and the next; an ended season stays listed for a while.'),
   items.length?sections(seasonSections(items),{'data-tab':'seasonal'}):el('p',{class:'mo-empty'},'Nothing seasonal right now.'));
 }else{
  const grouped=new Set(MENU_GROUPS.flatMap(g=>g[1])),groups=[...MENU_GROUPS,['More',[...byCat.keys()].filter(c=>!grouped.has(c))]];
  const row=cat=>{
   const items=byCat.get(cat)||[];if(!items.length)return null;
   const sold=items.filter(i=>i.availability==='sold_out').length,ended=items.filter(i=>i.availability==='out_of_season').length;
   return el('button',{type:'button',class:'mo-catrow','data-category-link':cat,'data-count':String(items.length),'data-sold-out':String(sold),'data-out-of-season':String(ended),
     onclick:()=>{S.menuView='category';S.category=cat;go(ui,'menu').catch(ui.error);}},
    picture('category',cat,names[cat]||catName(cat),'md',null,ART[cat]||'hot'),el('span',{class:'mo-catrow-text'},el('strong',{},names[cat]||catName(cat)),
     el('small',{},[plural(items.length,'item'),sold?sold+' sold out':null,ended?ended+' out of season':null].filter(Boolean).join(' · '))));
  };
  // The first group, like the reference's newest drinks on top: one row per season of this menu that has not ended, opening
  // the Seasonal tab.
  const seasons=new Map();
  for(const it of r.items)if(it.season&&it.availability!=='out_of_season'){const x=seasons.get(it.season.name)||{season:it.season,items:[]};x.items.push(it);seasons.set(it.season.name,x);}
  const seasonRow=x=>el('button',{type:'button',class:'mo-catrow','data-season-link':x.season.name,'data-count':String(x.items.length),
    onclick:()=>{S.menuTab='seasonal';S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);}},
   picture('item',x.items[0].item_id,x.items[0].name,'md',null,artOf(x.items[0])),el('span',{class:'mo-catrow-text'},el('strong',{},x.season.name),
    el('small',{},plural(x.items.length,'item')+' · '+(x.season.from>date?'from '+dateLabel(x.season.from):'until '+dateLabel(x.season.until)))));
  body=el('section',{class:'mo-section mo-menuhome','data-list':'categories'},el('h2',{class:'mo-title'},'Menu'),badCat?notice('missing-category','That part of the menu isn’t available. Here is the whole menu.'):null,pickupControls(ui,st),ctx,replacing,
   seasons.size?el('div',{class:'mo-catgroup','data-group-title':'This season'},el('h3',{},'This season'),...[...seasons.values()].map(seasonRow)):null,
   ...groups.map(([gt,cats])=>{const rows=cats.map(row).filter(Boolean);return rows.length?el('div',{class:'mo-catgroup','data-group-title':gt},el('h3',{},gt),...rows):null;}).filter(Boolean));
 }
 return {version:r.version,title,nodes:[menuTabs(ui),el('div',{class:'mo-menu','data-store-id':r.store_id||'','data-pickup-at':r.pickup_at},body)]};
}
function openItem(ui,itemId){
 const rep=S.replace;
 S.item={item_id:itemId,purpose:rep?'replace':'add',line_id:rep?rep.line_id:null,index:rep?rep.index:null,build:null,
  orig:rep?{label:rep.label,for_name:rep.for_name,qty:rep.qty}:null};
 S.menuView='item';go(ui,'menu').catch(ui.error);
}

// ---- Item customization: every choice re-prices the build through menu.item.get (allergens and calories included) ----
// A link to an item that is not (or no longer) on the menu: the App's explanation and a way back, under the crumb strip.
function missingItem(ui,e){
 // The App's explanation when it says more than that the ID is unknown (a discontinued item names its last day).
 const why=el('p',{class:'mo-missing-text',role:'status','data-code':e.code||'','data-message':e.message||''},
  /^There is no /.test(e.message||'')?'The link may be old, or the item was never on the Mochadillo menu.':say(e.message||''));
 return {version:null,nodes:[el('div',{class:'mo-item-page','data-item-id':S.item?.item_id||'','data-missing':''},
  el('nav',{class:'mo-crumbs mo-crumbstrip'},button('Menu','crumb-menu',()=>{S.item=null;S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-link')),
  el('section',{class:'mo-section mo-missing'},el('span',{class:'mo-missing-art','aria-hidden':'true'}),el('h2',{},'This item isn’t on the menu'),why,
   button('Back to the menu','go-menu',()=>{S.item=null;S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-btn primary')))]};
}
async function itemPage(ui){
 const it=S.item;let base,rw;
 // Category names for the crumb come from menu.list; a direct visit reads it once.
 try{[base,rw]=await Promise.all([read(ui,'menu.item.get',{id:it.item_id}),ui.has(T+'rewards.get')?read(ui,'rewards.get').catch(()=>null):null,
  CAT_NAMES.size||!ui.has(T+'menu.list')?null:read(ui,'menu.list').catch(()=>null)]);}
 catch(e){if(e.code!=='not_found')throw e;return missingItem(ui,e);}
 const item=base.item,version=base.version,st=storeOf(S.store_id),p=pickupAt();
 if(!it.build){const o=it.orig||{};it.build={size:item.sizes.includes('M')?'M':item.sizes[0],options:[],removed:[],qty:o.qty||1,label:o.label||'',for_name:o.for_name||''};persist();}
 const b=it.build,summary=el('section',{class:'mo-summary','data-summary':'','data-state':'loading'}),readAlert=alertBox('build'),saveAlert=alertBox('save');
 const kcal=el('p',{class:'mo-hero-kcal','data-figure':'hero-kcal'},' '),controls=el('div',{class:'mo-controls'});
 const verb=it.purpose==='edit'?'Update item '+it.index:it.purpose==='replace'?'Replace item '+it.index:'Add to cart';
 const submit=button(verb,'save-line',null,'mo-btn primary mo-add');
 let pt=0;
 // Each choice re-prices the build. A refusal that appears after a choice is brought into view; while the build cannot be
 // made, the figures of the last build that could stay, dimmed under a note.
 const price=async(user=false)=>{
  const args={id:item.item_id,size:b.size,options:b.options.map(o=>({option_id:o.option_id,qty:o.qty})),removed:[...b.removed],qty:b.qty};
  if(S.store_id)args.store_id=S.store_id;if(p)args.pickup_at=p;
  const n=++pt;summary.dataset.state='loading';
  try{const r=await read(ui,'menu.item.get',args);if(n!==pt)return;clear(readAlert);paintSummary(summary,r.build,kcal);summary.dataset.stale='false';delete summary.dataset.code;
   submit.replaceChildren(el('span',{},verb),el('span',{class:'mo-add-price'},money(r.build.line_cents)));}
  catch(e){if(n!==pt)return;const was=readAlert.hidden;fail(readAlert,e);summary.dataset.stale='true';summary.dataset.code=e.code||'request_failed';submit.replaceChildren(el('span',{},verb));
   if(summary.childElementCount&&!summary.querySelector('[data-stale-note]'))summary.prepend(el('p',{class:'mo-stale-note','data-stale-note':''},'Can’t be made as chosen. The figures below are for your last choice that could be.'));
   if(user&&was)readAlert.scrollIntoView({block:'nearest'});}
  finally{if(n===pt)summary.dataset.state='ready';}
 };
 // A save alert that only points at the build alert goes away with the next choice.
 const changed=()=>{if(saveAlert.dataset.same){clear(saveAlert);delete saveAlert.dataset.same;}persist();paint();price(true);};
 const setQty=(id,q)=>{q=Math.max(0,Math.min(9,q));const i=b.options.findIndex(o=>o.option_id===id);if(q===0){if(i>=0)b.options.splice(i,1);}else if(i>=0)b.options[i].qty=q;else b.options.push({option_id:id,qty:q});changed();};
 // Steppers stop at the page's own bounds (0 or 1, and 9); the App's limits are its to enforce (invalid_build).
 const stepper=(name,label,value,set,help,min=0,max=9)=>el('div',{class:'mo-step','data-step':name,'data-qty':String(value)},el('span',{},label,help?el('small',{},help):null),
  el('button',{type:'button','aria-label':'Less '+label,'data-action':'less',disabled:value<=min,onclick:()=>set(value-1)},'−'),el('output',{},String(value)),
  el('button',{type:'button','aria-label':'More '+label,'data-action':'more',disabled:value>=max,onclick:()=>set(value+1)},'+'));
 const asMade=g=>{const x=g.group==='milk'?item.recipe.find(r=>r.role==='milk'):null;return x?x.name.toLowerCase()+' as made':null;};
 // Each option group is one row: the group's name on the frame, the current choice in the row, and the choices under it
 // once the row is opened. Opened rows stay open while this item is shown.
 if(!M.itemOpen||M.itemOpen.id!==item.item_id)M.itemOpen={id:item.item_id,groups:[]};
 const open=M.itemOpen.groups;
 const qtyOf=o=>(b.options.find(x=>x.option_id===o.option_id)||{qty:0}).qty;
 const choiceText=g=>{
  const chosen=g.options.filter(o=>qtyOf(o)>0);
  if(chosen.length)return chosen.map(o=>(qtyOf(o)>1?qtyOf(o)+' × ':'')+o.name).join(', ');
  const d=g.options.find(o=>o.option_id===g.default),m=asMade(g);
  return m?cap(m.replace(/ as made$/,', as made')):d?d.name+', standard':NONE_CHOSEN[g.group]||'As made';
 };
 const extra=g=>g.options.reduce((n,o)=>n+(o.delta_cents||0)*qtyOf(o),0);
 const groupRow=g=>{
  const on=open.includes(g.group),cents=extra(g);
  return el('div',{class:'mo-fieldrow'},el('fieldset',{class:'mo-group mo-field-box mo-acc','data-group':g.group,'data-open':String(on)},el('legend',{},GROUP[g.group]||cap(words(g.group))),
   el('button',{type:'button',class:'mo-acc-row','data-action':'expand-group','aria-expanded':String(on),onclick:()=>{const i=open.indexOf(g.group);if(i>=0)open.splice(i,1);else open.push(g.group);paint();}},
    el('span',{class:'mo-acc-value'},choiceText(g)),cents?el('small',{class:'mo-acc-extra'},'+'+money(cents)):null,el('span',{class:'mo-acc-chev','aria-hidden':'true'})),
   on?el('div',{class:'mo-acc-body'},el('small',{class:'mo-acc-hint'},[asMade(g),'choose up to '+g.max].filter(Boolean).join(' · ')),
    el('div',{class:'mo-opts'},g.options.map(o=>{
     const q=qtyOf(o);
     if(o.max_qty>1)return stepper(o.option_id,o.name+(g.group==='syrup'||g.group==='sauce'?' pumps':''),q,v=>setQty(o.option_id,v),(o.delta_cents?'+'+money(o.delta_cents)+' each · ':'')+'up to '+o.max_qty);
     return el('button',{type:'button',class:'mo-opt','data-option':o.option_id,'aria-pressed':String(q>0),onclick:()=>setQty(o.option_id,q>0?0:1)},o.name,
      o.delta_cents?el('small',{},' +'+money(o.delta_cents)):null,g.default===o.option_id?el('small',{},' · standard'):null);
    }))):null));
 };
 function paint(){
  const removable=item.recipe.filter(x=>x.removable);
  controls.replaceChildren(...[
   el('h3',{class:'mo-bar-head'},'Size'),
   el('fieldset',{class:'mo-group mo-sizes-group','data-group':'size'},el('legend',{class:'mo-vh'},'Size'),
    el('div',{class:'mo-sizes',role:'group','data-field':'size'},item.sizes.map(z=>el('button',{type:'button','data-value':z,'aria-pressed':String(z===b.size),onclick:()=>{b.size=z;changed();}},
     el('span',{class:'mo-size-ring'},mediaFor('size',z)?picture('size',z,SIZE[z]+' cup','size'):el('span',{class:'mo-cup','data-size':z,'aria-hidden':'true'})),
     el('strong',{},SIZE[z]),el('small',{},item.prices[z]!=null?money(item.prices[z]):''))))),
   el('p',{class:'mo-where','data-where':S.store_id||''},el('span',{class:'mo-pin','aria-hidden':'true'}),
    st?'Checked at '+st.name+' for '+(p?'pickup '+when(p):'pickup now'):'Choose a pickup store to check availability'),
   item.groups.length||removable.length?el('h3',{class:'mo-bar-head'},'Make it yours'):null,
   el('div',{class:'mo-fields'},...item.groups.map(groupRow),
    removable.length?el('div',{class:'mo-fieldrow'},el('fieldset',{class:'mo-group mo-field-box','data-group':'recipe'},el('legend',{},'Leave out'),el('div',{class:'mo-opts'},removable.map(x=>el('button',{type:'button',class:'mo-opt','data-remove':x.ingredient_id,
     'aria-pressed':String(b.removed.includes(x.ingredient_id)),onclick:()=>{const i=b.removed.indexOf(x.ingredient_id);if(i>=0)b.removed.splice(i,1);else b.removed.push(x.ingredient_id);changed();}},'No '+x.name.toLowerCase()))))):null,
    el('div',{class:'mo-fieldrow'},el('fieldset',{class:'mo-group mo-field-box','data-group':'qty'},el('legend',{},'Quantity'),stepper('qty','How many',b.qty,v=>{b.qty=Math.max(1,Math.min(9,v));changed();},'1 to 5 per item',1,9))))
  ].filter(Boolean));
 }
 const label=el('input',{type:'text','data-field':'label',value:b.label||'',placeholder:'e.g. Ruth · dairy-free',oninput:e=>{b.label=e.target.value;count.textContent=e.target.value.length+' of 24 characters';count.classList.toggle('over',e.target.value.length>24);persist();}});
 const count=el('small',{class:'mo-count'+((b.label||'').length>24?' over':'')},(b.label||'').length+' of 24 characters');
 const forName=el('input',{type:'text','data-field':'for_name',value:b.for_name||'',placeholder:'Name on the cup',oninput:e=>{b.for_name=e.target.value;persist();}});
 // When Add to cart is refused for the reason the build alert already shows, the second alert says so instead of
 // repeating it (its data-code and data-message keep the App's answer).
 const once=()=>{if(saveAlert.hidden||readAlert.hidden||saveAlert.dataset.code!==readAlert.dataset.code||saveAlert.dataset.message!==readAlert.dataset.message){delete saveAlert.dataset.same;return;}
  saveAlert.dataset.same='build';saveAlert.replaceChildren(el('strong',{class:'mo-alert-head'},it.purpose==='add'?'Not added to your cart':'Not saved'),el('span',{class:'mo-alert-text'},'The reason is shown above. Change the item, then try again.'));
  readAlert.scrollIntoView({block:'nearest'});};
 submit.onclick=()=>run(submit,saveAlert,async()=>{
  const line={item_id:item.item_id,size:b.size,options:b.options.map(o=>({option_id:o.option_id,qty:o.qty})),removed:[...b.removed],qty:b.qty};
  const lab=(b.label||'').trim()?b.label:null,who=(b.for_name||'').trim()?b.for_name.trim():null,what=item.name+' ('+SIZE[b.size]+')'+(lab?' · '+lab:'');
  if(it.purpose==='add'){
   await write(ui,'cart.add_line',{...line,...(lab!==null?{label:lab}:{}),...(who!==null?{for_name:who}:{})},version);
   M.flash={page:'cart',text:'Added to your order: '+what+'.'};
  }else{
   const o=it.orig||{},patch=it.purpose==='replace'?{...line}:{};
   if(it.purpose==='edit')for(const k of ['size','options','removed','qty'])if(JSON.stringify(line[k])!==JSON.stringify(o[k]))patch[k]=line[k];
   if(lab!==(o.label??null))patch.label=lab;
   if(who!==(o.for_name??null))patch.for_name=who;
   if(!Object.keys(patch).length)throw Object.assign(Error('Nothing changed on this item.'),{code:'no_change'});
   await write(ui,'cart.update_line',{id:it.line_id,patch},version);
   M.flash={page:'cart',text:(it.purpose==='replace'?'Item '+it.index+' is now ':'Item '+it.index+' updated: ')+what+'.'};
  }
  S.item=null;S.replace=null;S.menuView='menu';M.preview=null;
  await go(ui,'cart',true);
 }).then(once);
 const crumbs=it.purpose==='add'?el('nav',{class:'mo-crumbs mo-crumbstrip'},
   button('Menu','crumb-menu',()=>{S.item=null;S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-link'),el('span',{'aria-hidden':'true'},'/'),
   button(catName(item.category),'crumb-category',()=>{S.item=null;S.menuView='category';S.category=item.category;go(ui,'menu').catch(ui.error);},'mo-link'),el('span',{'aria-hidden':'true'},'/'),
   el('span',{},item.name))
  :el('nav',{class:'mo-crumbs mo-crumbstrip'},button('‹ Cart','back',()=>{S.item=null;S.replace=null;S.menuView='menu';go(ui,'cart').catch(ui.error);},'mo-link mo-back'));
 paint();price();
 const s=item.season,tier=(rw?.tiers||[]).find(t=>t.categories.includes(item.category));
 return {version,title:item.name,nodes:[el('div',{class:'mo-item-page','data-item-id':item.item_id,'data-purpose':it.purpose,'data-line-id':it.line_id||''},
  crumbs,
  el('div',{class:'mo-hero','data-art-kind':artOf(item)},picture('item',item.item_id,item.name,'hero',null,artOf(item)),el('h2',{},item.name),kcal,
   s?el('span',{class:'mo-tag season'},s.name+' · '+dateLabel(s.from)+' – '+dateLabel(s.until)):null),
  el('section',{class:'mo-item-body'},
   it.purpose!=='add'?el('p',{class:'mo-banner'},(it.purpose==='edit'?'Editing':'Replacing')+' item '+it.index+' of your order. It keeps its place in the cart.'):null,
   controls,
   el('div',{class:'mo-fieldrow'},el('fieldset',{class:'mo-group mo-field-box','data-group':'label'},el('legend',{},'Label and name'),field('Label',label,null),count,field('For',forName))),
   readAlert),
  el('section',{class:'mo-about'},tier?el('span',{class:'mo-badge','data-tier':String(tier.tier)},tier.tier+'-point reward item'):null,
   item.description?el('p',{class:'mo-about-text'},item.description):null,
   el('p',{class:'mo-about-made'},'Made with '+item.recipe.map(x=>x.name.toLowerCase()).join(', ')+'.'),summary),
  el('div',{class:'mo-item-end'},saveAlert),ui.has(T+(it.purpose==='add'?'cart.add_line':'cart.update_line'))?el('div',{class:'mo-sticky mo-addbar'},submit):null)]};
}
function paintSummary(box,bv,kcal){
 const a=bv.allergens,names=list=>list.map(x=>ALLERGEN[x]||cap(words(x))).join(', ');
 Object.assign(box.dataset,{unitCents:String(bv.unit_cents),lineCents:String(bv.line_cents),kcal:bv.kcal==null?'':String(bv.kcal),contains:a.contains.join(' '),
  mayContain:a.may_contain.join(' '),allergenStatus:a.status});
 // The hero shows calories only when the App has a figure; "not available" stays in the details below.
 if(kcal){kcal.textContent=bv.kcal==null?'':bv.kcal+' calories'+(bv.qty>1?' each':'');kcal.hidden=bv.kcal==null;}
 box.replaceChildren(...[
  el('div',{class:'mo-row mo-total'},el('span',{},bv.qty>1?bv.qty+' × '+money(bv.unit_cents):SIZE[bv.size]),el('strong',{'data-figure':'line'},money(bv.line_cents))),
  el('div',{class:'mo-nutri'},
   el('div',{},el('span',{},'Calories'),el('strong',{'data-figure':'kcal'},bv.kcal==null?(bv.kcal_note?say(bv.kcal_note):'not available'):String(bv.kcal)+(bv.qty>1?' each':''))),
   el('div',{},el('span',{},'Contains'),el('strong',{'data-figure':'contains'},a.contains.length?names(a.contains):a.status==='complete'?'None of the nine':'None declared')),
   el('div',{},el('span',{},'May contain'),el('strong',{'data-figure':'may-contain'},a.may_contain.length?names(a.may_contain):'—'))),
  a.status==='incomplete'?el('p',{class:'mo-warn-text','data-figure':'incomplete'},'Allergen information is incomplete: '+a.undeclared.map(x=>say(x)).join(', ')+' '+(a.undeclared.length===1?'has':'have')+' no declaration, so this is never shown as allergen-free.'):null,
  el('small',{class:'mo-notice-text'},say(a.notice))].filter(Boolean));
}

// ---- Cart and checkout: the review list with pictures, the pickup card, payment, totals and a docked place button ----
const allergenText=a=>(a.contains.length?'Contains '+a.contains.map(x=>ALLERGEN[x]||cap(words(x))).join(', '):'No declared allergens')+
 (a.may_contain.length?' · may contain '+a.may_contain.map(x=>ALLERGEN[x]||cap(words(x))).join(', '):'')+(a.status==='incomplete'?' · not fully declared':'');
const discountText=(d,offerTitle)=>d.kind==='reward'?(d.points||d.ref)+'-point reward':d.kind==='credit'?'Replacement credit':d.kind==='birthday'?'Birthday reward':(offerTitle?offerTitle(d.ref):null)||'Offer';
const storedName=sc=>sc?cap(sc.brand)+' card •••• '+sc.last4:'the stored card';
const debitArt=sc=>el('span',{class:'mo-debit','aria-hidden':'true'},el('i',{}),el('b',{},sc?sc.last4:''));
function addedBox(ui,added,toCart){
 return el('div',{class:'mo-notice'+(added.skipped.length?'':' good'),'data-added':String(added.added),'data-skipped':added.skipped.map(k=>k.index).join(' ')},
  el('strong',{},plural(added.added,'item')+' from '+added.name+' added'+(toCart?' to your cart':'')+(added.skipped.length?'; '+plural(added.skipped.length,'item')+' skipped':'')),
  added.skipped.length?el('ul',{},added.skipped.map(k=>el('li',{'data-skipped-index':String(k.index)},k.text))):null,
  toCart?button('Go to the cart','go-cart',()=>{go(ui,'cart').catch(ui.error);},'mo-link'):null);
}
const skippedText=(k,line)=>{const o=(line?.options||[]).find(y=>y.option_id===k.option_id);
 return 'Item '+(k.index+1)+' ('+(line?line.name:'an item')+(line&&line.for_name?', '+line.for_name:'')+'): '+(k.reason==='discontinued_option'?(o?o.name:'an option')+' is no longer offered':'no longer on the menu')+'; not added.';};
async function cartPage(ui){
 const st=storeOf(S.store_id),q0={};if(st)q0.store_id=st.store_id;const p=pickupAt();if(p)q0.pickup_at=p;
 if(st&&!st.modes.includes(S.mode)){S.mode=st.modes[0];persist();}
 const opt=(name,a)=>ui.has(T+name)?read(ui,name,a):Promise.resolve(null);
 const [cart,saved,cards,rw,offers]=await Promise.all([read(ui,'cart.get',q0),opt('saved.list'),opt('gift_cards.list'),opt('rewards.get'),opt('offers.list')]);
 const version=cart.version,lines=cart.lines,alert=alertBox('cart'),account=ui.aux?.account,sc=account?.stored_card;
 const added=M.added?addedBox(ui,M.added,false):null;M.added=null;
 const offerTitle=id=>(offers?.offers||[]).find(o=>o.offer_id===id)?.title||null;
 const savedList=()=>{
  const rows=(saved?.saved||[]).map(s=>{
   const gone=s.lines.filter(x=>x.unavailable).length,where=storeOf(s.store_id);
   return el('article',{class:'mo-card mo-mini-saved','data-saved-id':s.saved_id},
    thumbs(s.lines,4),
    el('div',{class:'mo-mini-saved-text'},el('strong',{},s.name),el('small',{},[plural(units(s.lines),'item'),where?where.name:null,gone?plural(gone,'item')+' no longer offered':null].filter(Boolean).join(' · '))),
    !ui.has(T+'cart.add_from')?null:button('Add','add-saved',e=>run(e.currentTarget,alert,async()=>{
     const r=await write(ui,'cart.add_from',{id:s.saved_id},version);
     M.added={name:'“'+s.name+'”',added:r.added.length,skipped:r.skipped.map(k=>({index:k.index,text:skippedText(k,s.lines.find(y=>y.index===k.index))}))};
     M.preview=null;M.savedOpen=false;
     await go(ui,'cart',true);}),'mo-btn small'));
  });
  return el('div',{class:'mo-list','data-list':'saved'},rows.length?rows:el('p',{class:'mo-empty'},'No saved orders yet.'));
 };
 if(!lines.length)return {version,nodes:[
  el('section',{class:'mo-section mo-empty-cart'},el('span',{class:'mo-bag','aria-hidden':'true'}),el('h2',{},'Your cart is empty'),
   el('p',{class:'mo-muted'},'Pick something from the menu, or start from one of your saved orders.'),alert,added,
   button('Browse the menu','go-menu',()=>{S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-btn primary')),
  section('Start from a saved order',savedList())]};
 const active=(cards?.cards||[]).filter(c=>c.card_status==='active');
 if(!['stored_card',...active.map(c=>c.gift_card_id)].includes(S.co.tender))S.co.tender=active.some(c=>c.balance_cents>0)?active.find(c=>c.balance_cents>0).gift_card_id:'stored_card';
 for(const id of Object.keys(S.co.discounts))if(!lines.some(l=>l.line_id===id))delete S.co.discounts[id];
 const usable=(offers?.offers||[]).filter(o=>o.offer_state==='available'||o.offer_state==='activated');
 if(S.co.offer&&!usable.some(o=>o.offer_id===S.co.offer))S.co.offer='';
 const tiers=rw?.tiers||[],credits=(rw?.credits||[]).filter(c=>c.credit_status==='available'),bday=rw?.birthday?.birthday_status==='available';
 const discountOptions=[['','No reward'],...tiers.map(t=>['reward:'+t.tier,t.tier+' points · up to '+money(t.cap_cents)+(t.affordable?'':' · not enough')]),
  ...credits.map(c=>['credit:'+c.credit_id,'Free '+c.name+' (credit)']),...(bday?[['birthday','Birthday reward']]:[])];
 const root=el('div',{class:'mo-cartpage'});
 const changed=()=>{M.preview=null;persist();paint();};
 function args(){
  const a={store_id:S.store_id,mode:S.mode,timing:timingArg(),tender:S.co.tender==='stored_card'?{kind:'stored_card'}:{kind:'gift_card',gift_card_id:S.co.tender}};
  const rewards=[],creds=[];let birthday=null;
  for(const l of lines){const d=S.co.discounts[l.line_id]||'';if(d.startsWith('reward:'))rewards.push({line_id:l.line_id,tier:Number(d.slice(7))});
   else if(d.startsWith('credit:'))creds.push({credit_id:d.slice(7),line_id:l.line_id});else if(d==='birthday'&&!birthday)birthday={line_id:l.line_id};}
  if(rewards.length)a.rewards=rewards;if(creds.length)a.credits=creds;if(birthday)a.birthday=birthday;if(S.co.offer)a.offers=[{offer_id:S.co.offer}];
  return a;
 }
 function lineItem(l,i,ql){
  const x=ql.get(l.line_id),d=x&&x.discount,canEdit=ui.has(T+'cart.update_line');
  const reward=rw&&st?choose({'data-field':'discount','data-line-id':l.line_id,'aria-label':'Reward for '+l.name},discountOptions,S.co.discounts[l.line_id]||'',
   v=>{if(v)S.co.discounts[l.line_id]=v;else delete S.co.discounts[l.line_id];changed();}):null;
  return el('li',{class:'mo-line','data-line-id':l.line_id,'data-item-id':l.item_id,'data-flags':l.flags.join(' '),'data-label':l.label||'',
    ...(x?{'data-paid-cents':String(x.paid_cents),'data-tax-cents':String(x.tax_cents)}:{}),...(d?{'data-discount':d.kind+':'+d.ref}:{})},
   picture('item',l.item_id,l.name,'line'),
   el('div',{class:'mo-line-body'},
    el('div',{class:'mo-line-top'},el('strong',{class:'mo-line-name'},(l.qty>1?l.qty+' × ':'')+l.name),
     el('span',{class:'mo-line-price'},d?el('s',{},money(l.price_cents)):null,el('strong',{},money(x?x.paid_cents:l.price_cents)))),
    el('small',{class:'mo-line-sub'},[SIZE[l.size],buildText(l)].filter(Boolean).join(' · ')),
    labelText(l)?el('span',{class:'mo-who'},labelText(l)):null,
    el('small',{class:'mo-line-allergens','data-allergens':l.allergens.contains.join(' ')},allergenText(l.allergens)),
    l.flags.length?el('div',{class:'mo-tags'},l.flags.map(f=>tag(f==='sold_out'&&st?'Sold out at '+st.name:FLAG[f]||'Not available',f==='sold_out'?'bad':'warn'))):null,
    d?chip(discountText(d,offerTitle)+' · −'+money(d.cents),'good',{'data-applied':d.kind}):null,
    reward?el('label',{class:'mo-line-reward'},icon('star-fill','mo-star'),reward):null,
    el('div',{class:'mo-line-actions'},
     canEdit?button('Edit','edit-line',()=>{S.item={item_id:l.item_id,purpose:'edit',line_id:l.line_id,index:i+1,orig:{size:l.size,options:l.options.map(o=>({option_id:o.option_id,qty:o.qty})),removed:[...l.removed],qty:l.qty,label:l.label,for_name:l.for_name},
      build:{size:l.size,options:l.options.map(o=>({option_id:o.option_id,qty:o.qty})),removed:[...l.removed],qty:l.qty,label:l.label||'',for_name:l.for_name||''}};S.menuView='item';go(ui,'menu').catch(ui.error);},'mo-mini'):null,
     canEdit?button('Replace','replace-line',()=>{S.replace={line_id:l.line_id,index:i+1,name:l.name,label:l.label,for_name:l.for_name,qty:l.qty};S.item=null;S.menuView=S.store_id?'menu':'stores';go(ui,'menu').catch(ui.error);},'mo-mini'):null,
     !ui.has(T+'cart.remove_line')?null:button('Remove','remove-line',e=>run(e.currentTarget,alert,async()=>{await write(ui,'cart.remove_line',{id:l.line_id},version);M.preview=null;delete S.co.discounts[l.line_id];
      M.flash={page:'cart',text:'Removed '+l.name+(l.label?' ('+l.label+')':'')+' from your order.'};await go(ui,'cart',true);}),'mo-mini danger'))));
 }
 function pickupCard(){
  if(!st)return el('div',{class:'mo-pickcard','data-pickup':''},el('div',{class:'mo-pickcard-store'},el('span',{class:'mo-pin-badge','aria-hidden':'true'}),
   el('div',{class:'mo-pickcard-text'},el('strong',{},'Choose a pickup store'),el('small',{},'Prices, availability and pickup times depend on the store.')),
   button('Choose','change-store',()=>{S.menuView='stores';go(ui,'menu').catch(ui.error);},'mo-btn small primary')));
  const kinds=[['asap','ASAP'],['scheduled','Schedule']];if(st.on_arrival)kinds.push(['on_arrival','On arrival']);
  if(S.day&&S.day<today())S.day=today();
  const days=[0,1,2,3].map(i=>{const d=addDays(today(),i);return [d,(i===0?'Today, ':'')+dateLabel(d)];});
  const reread=()=>{M.preview=null;go(ui,'cart').catch(ui.error);};
  const time=el('input',{type:'time',step:'300','data-field':'time',value:S.time||'',onchange:e=>{S.time=e.target.value;reread();}});
  return el('div',{class:'mo-pickcard','data-pickup':S.timing},
   el('div',{class:'mo-pickcard-store'},el('span',{class:'mo-pin-badge','aria-hidden':'true'}),
    el('div',{class:'mo-pickcard-text'},el('small',{},'Pickup store'),el('strong',{},st.name),el('small',{},st.address.line1+', '+st.address.city)),
    button('Change','change-store',()=>{S.menuView='stores';go(ui,'menu').catch(ui.error);},'mo-btn small')),
   el('div',{class:'mo-pickcard-row'},el('span',{class:'mo-label'},'How'),segmented('mode',st.modes.map(m=>[m,MODE[m]]),S.mode,v=>{S.mode=v;reread();})),
   el('div',{class:'mo-pickcard-row'},el('span',{class:'mo-label'},'When'),segmented('timing',kinds,S.timing,v=>{S.timing=v;if(v==='scheduled'&&!S.day)S.day=today();reread();})),
   S.timing==='scheduled'?el('div',{class:'mo-inline'},field('Day',choose({'data-field':'day'},days,S.day||today(),v=>{S.day=v;reread();})),field('Window starts',time,'5-minute windows')):null,
   el('p',{class:'mo-pickcard-note'},S.timing==='on_arrival'?'The store starts your order when you check in on arrival.':S.timing==='scheduled'?(S.time?'Your pickup window starts '+(S.day===today()?'today':'on '+dateLabel(S.day))+' at '+wall(S.time)+'.':'Choose a start time for your pickup window.'):'Ready as soon as the store can make it, about '+st.lead_min+' minutes.'));
 }
 function payList(){
  const option=(v,art,name,sub)=>el('label',{class:'mo-pay','data-tender':v},el('input',{type:'radio',name:'tender',value:v,checked:S.co.tender===v,onchange:()=>{S.co.tender=v;changed();}}),
   art,el('span',{class:'mo-pay-text'},el('strong',{},name),sub?el('small',{},sub):null),el('span',{class:'mo-pay-dot','aria-hidden':'true'}));
  return el('div',{class:'mo-paylist',role:'radiogroup','aria-label':'Pay with'},
   ...active.map(c=>option(c.gift_card_id,picture('card',c.gift_card_id,c.nickname+' gift card','xs',c),c.nickname+' •••• '+c.last4,'Balance '+money(c.balance_cents)+(c.label?' · '+c.label:''))),
   option('stored_card',debitArt(sc),storedName(sc),sc&&sc.card_state==='expired'?'Expired':'Pays the order total'));
 }
 function offerRow(){
  const offer=usable.find(o=>o.offer_id===S.co.offer),activateAlert=alertBox('activate');
  let act=null;
  if(offer&&offer.offer_state==='available'&&ui.has(T+'offers.activate')){
   act=button('Activate this offer','activate-offer',null,'mo-btn small primary');
   act.onclick=()=>run(act,activateAlert,async()=>{await write(ui,'offers.activate',{id:offer.offer_id},version);M.preview=null;M.flash={page:'cart',text:'Activated “'+offer.title+'”.'};await go(ui,'cart',true);});
  }
  return el('div',{class:'mo-offer-pick','data-offer-pick':offer?offer.offer_state:''},
   offer?picture('offer',offer.offer_id,offer.title,'sm',offer):el('span',{class:'mo-pct','aria-hidden':'true'},icon('tag')),
   el('div',{class:'mo-offer-pick-body'},
    choose({'data-field':'offer','aria-label':'Offer for this order'},[['','No offer'],...usable.map(o=>[o.offer_id,o.title+(o.offer_state==='available'?' · not activated yet':'')])],S.co.offer,v=>{S.co.offer=v;changed();}),
    offer?el('small',{'data-offer-state':offer.offer_state},offerValue(offer)+(offer.conditions.text?' · '+say(offer.conditions.text):'')+(offer.offer_state==='available'?' · activate it to use it':'')):
     el('small',{},usable.length?plural(usable.length,'offer')+' you can use · one per order':'No offers to use right now'),
    act,activateAlert));
 }
 function paint(){
  const pv=M.preview,q=pv&&pv.r.quote,ql=new Map((q?.lines||[]).map(l=>[l.line_id,l])),placeAlert=alertBox('place');
  const previewBtn=button(pv&&q?'Update total':'Review total','preview',null,pv&&q?'mo-btn small':'mo-btn primary wide');
  previewBtn.onclick=()=>run(previewBtn,placeAlert,async()=>{const a=args(),r=await read(ui,'checkout.preview',a);M.preview={args:a,r,version:r.version,at:r.as_of};paint();});
  let place=null;
  if(pv&&q){
   place=button('Place order · '+money(q.totals.total_cents),'place',null,'mo-btn primary wide');
   place.disabled=!pv.r.quote_token||!ui.has(T+'orders.place');
   place.onclick=()=>run(place,placeAlert,async()=>{
    const res=await write(ui,'orders.place',{...pv.args,quote_token:pv.r.quote_token},version),o=res.order;
    M.preview=null;S.co.discounts={};S.co.offer='';S.order_id=o.order_id;S.ordersView='status';M.panel=null;M.form={};
    M.flash={page:'order',text:'Order placed: '+money(o.totals.total_cents)+' on '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4+'.'+(o.pickup_code?' Your pickup code is '+o.pickup_code+'.':'')};
    await go(ui,'orders',true);
   });
  }
  root.replaceChildren(...[
   el('section',{class:'mo-section mo-review'},
    el('div',{class:'mo-head-row'},el('h2',{},'Review order'),chip(plural(units(lines),'item')+' · '+money(cart.subtotal_cents))),
    added,alert,pickupCard(),
    el('ul',{class:'mo-lines','data-list':'cart'},lines.map((l,i)=>lineItem(l,i,ql))),
    el('div',{class:'mo-cart-more'},
     button('+ Add items','add-items',()=>{S.menuView='menu';S.category=null;go(ui,'menu').catch(ui.error);},'mo-link'),
     button(M.savedOpen?'Hide saved orders':'Add a saved order','toggle-saved',()=>{M.savedOpen=!M.savedOpen;go(ui,'cart').catch(ui.error);},'mo-link')),
    M.savedOpen?savedList():null),
   st?el('section',{class:'mo-section mo-checkout','data-checkout':''},
    el('h3',{class:'mo-h3'},'Offer'),offerRow(),
    el('h3',{class:'mo-h3'},'Pay with'),payList(),
    pv?quoteBlock(pv,version,offerTitle,sc):el('p',{class:'mo-muted mo-sum-hint'},'Review the total to see your rewards, tax and when it will be ready.'),
    pv&&q?el('div',{class:'mo-actions mo-update'},previewBtn):null,
    placeAlert):null,
   st?el('div',{class:'mo-sticky mo-placebar'},place||previewBtn,place&&place.disabled?el('small',{class:'mo-place-why'},ui.has(T+'orders.place')?'Review the total again before placing the order.':'Placing orders is not allowed for this account.'):null):null].filter(Boolean));
 }
 paint();
 return {version,nodes:[root]};
}
const payNote=(q,sc)=>q.tender.kind==='gift_card'?'Gift card •••• '+(q.tender.last4||'')+(q.tender.balance_before_cents==null?'.':q.tender.balance_after_cents<0?' has '+money(q.tender.balance_before_cents)+', '+money(-q.tender.balance_after_cents)+' short of the total.':': '+money(q.tender.balance_before_cents)+' now, '+money(q.tender.balance_after_cents)+' after this order.')
 :'Charged to your '+storedName(sc&&sc.last4===q.tender.last4?sc:{brand:'stored',last4:q.tender.last4})+'.';
const pointsNote=pt=>(pt.redeem?'This order uses '+pt.redeem+' points: '+expiryText(pt.lots)+'. ':'')+'You earn '+(pt.earn+pt.bonus)+' points'+(pt.bonus?' ('+pt.bonus+' bonus)':'')+' and will have '+pt.balance_after+'.';
function timingNote(q){
 if(q.timing.kind==='on_arrival')return 'Check in when you arrive'+(q.check_in_by?', by '+relAt(q.check_in_by):'')+'; the store starts your order then.';
 const ready=q.ready_estimate?'Ready around '+relAt(q.ready_estimate):q.timing.window_start?'Pickup from '+relAt(q.timing.window_start):'Ready soon';
 return ready+(q.modify_until?' · you can change or cancel until '+relAt(q.modify_until)+', when the kitchen starts':'')+'.';
}
function quoteBlock(pv,version,offerTitle,sc){
 const r=pv.r,q=r.quote;
 const issues=r.issues.length?el('ul',{class:'mo-issues','data-list':'issues'},r.issues.map(i=>el('li',{'data-issue-code':i.code,'data-line-id':i.line_id||''},
  el('strong',{},HEADING[i.code]||'Check this'),el('span',{},say(i.message))))):null;
 if(!q)return el('div',{class:'mo-quote','data-quote':'','data-ok':'false'},issues);
 const t=q.totals,off=q.offers[0];
 return el('div',{class:'mo-quote','data-quote':r.quote_token||'','data-ok':String(r.ok),'data-total-cents':String(t.total_cents),'data-subtotal-cents':String(t.subtotal_cents),
   'data-discount-cents':String(t.discount_cents),'data-tax-cents':String(t.tax_cents),'data-redeem':String(q.points.redeem),'data-earn':String(q.points.earn),'data-bonus':String(q.points.bonus),
   'data-preview-version':pv.version.epoch+':'+pv.version.revision,'data-release-at':q.release_at||'','data-modify-until':q.modify_until||'','data-check-in-by':q.check_in_by||''},
  el('h3',{class:'mo-h3'},'Order total'),
  el('div',{class:'mo-totals'},trow('subtotal','Subtotal',money(t.subtotal_cents)),t.discount_cents?trow('discounts','Rewards and offers','−'+money(t.discount_cents)):null,
   trow('tax','Tax',money(t.tax_cents)),trow('total','Total',money(t.total_cents))),
  off?el('p',{class:'mo-note','data-offer-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('tag')),el('span',{},(offerTitle(off.offer_id)||'Your offer')+(off.cents?' saves '+money(off.cents):'')+(off.bonus?' adds '+off.bonus+' bonus points':'')+'.')):null,
  el('p',{class:'mo-note','data-pay-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('card')),el('span',{},payNote(q,sc))),
  el('p',{class:'mo-note','data-points-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('star')),el('span',{},pointsNote(q.points))),
  el('p',{class:'mo-note','data-timing-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('clock')),el('span',{},timingNote(q))),
  issues||el('p',{class:'mo-ok','data-ok-note':''},'Everything checks out. Place the order to pay and send it to '+q.store.name+'.'),
  !sameVersion(pv.version,version)?el('p',{class:'mo-muted','data-preview-stale':''},'This total was worked out before your last refresh; placing the order checks it again.'):null,
  el('small',{class:'mo-quote-at'},'Total worked out at '+clock(pv.at)+' for '+q.store.name+' · '+MODE[q.mode]));
}

// ---- Order status: status hero with the pickup code and tracker, the store, actions, items, totals and updates ----
function timelineText(e,offerTitle){
 const d=e.detail||{},refund=x=>x.refund_cents?' · '+money(x.refund_cents)+' refunded':'',pts=x=>(x.points_returned?' · '+x.points_returned+' points returned':'')+(x.points_reversed?' · '+x.points_reversed+' points taken back':'');
 switch(e.kind){
  case 'placed':return 'Order placed'+(d.total_cents!=null?' · '+money(d.total_cents):'');
  case 'accepted':return 'The store accepted it'+(d.quoted_ready_at?' · ready around '+clock(d.quoted_ready_at):'');
  case 'preparing':return e.event_id?'The store started making it':'Sent to the kitchen';
  case 'ready':return 'Ready for pickup'+(d.hold_until?' · held until '+clock(d.hold_until):'');
  case 'delayed':return 'Running late'+(d.quoted_ready_at?' · now ready around '+clock(d.quoted_ready_at):'');
  case 'picked_up':return 'Picked up';
  case 'changed':return 'You changed the order'+[d.window_start?'pickup '+clock(d.window_start):null,d.mode?MODE[d.mode]:null,d.lines?plural(d.lines.length,'item')+' changed':null].filter(Boolean).map(x=>' · '+x).join('')+refund(d)+pts(d);
  case 'cancelled':return 'Cancelled '+(BY[d.by]||'')+(d.closure_until?' (the store is closed until '+clock(d.closure_until)+')':'')+refund(d)+pts(d);
  case 'lines_cancelled':return 'The store cancelled '+plural((d.line_ids||[]).length,'item')+refund(d)+pts(d);
  case 'checked_in':return 'You checked in · '+(MODE[d.mode]||'on arrival')+(d.spot?', spot '+d.spot:'');
  case 'check_in_by_changed':return 'Check-in now closes at '+clock(d.to);
  case 'issue_reported':return 'You reported a problem · '+(ISSUE[d.issue]||'an item').toLowerCase()+' · '+(d.resolution==='refund'?money(d.refund_cents)+' refunded':'replacement credit added')+(d.points_reversed?' · '+d.points_reversed+' points taken back':'');
  case 'unclaimed':return 'Not picked up before the hold ended';
  default:return cap(words(e.kind));
 }
}
function statusSentence(o){
 const s=o.order_status,tl=o.timing;
 if(s==='cancelled'){const k=o.cancellation,back=o.refunds.reduce((n,x)=>n+x.cents+x.tax_cents,0);
  return 'Cancelled '+(k?(BY[k.by]||'')+' '+onAt(k.at):'')+(k&&REASON[k.reason]&&k.by!=='customer'?' because '+REASON[k.reason]:'')+'.'+(back?' '+money(back)+' went back to '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4+'.':'');}
 if(s==='unclaimed')return 'It was ready'+(o.ready_at?' '+onAt(o.ready_at):'')+' and held until '+relAt(o.hold_until)+'.';
 if(s==='picked_up')return 'Picked up '+onAt(o.picked_up_at)+'.'+(o.report_window_until&&Date.parse(o.report_window_until)>nowMs()?' Something not right? Report a problem until '+relAt(o.report_window_until)+'.':'');
 if(s==='ready')return 'Ready since '+relAt(o.ready_at)+(o.hold_until?' · held for you until '+relAt(o.hold_until):'')+'.';
 if(tl.kind==='on_arrival'&&!o.check_in)return 'Check in when you arrive'+(o.check_in_by?', by '+relAt(o.check_in_by):'')+'. The store starts your order then.';
 const ready=o.quoted_ready_at?'Ready around '+relAt(o.quoted_ready_at):null;
 if(s==='preparing')return [o.release_at?'The kitchen started '+onAt(o.release_at):'The store is making it',ready].filter(Boolean).join(' · ')+'.';
 return [ready,o.modify_until?'you can change or cancel until '+relAt(o.modify_until):null].filter(Boolean).join(' · ')+'.';
}
const pickupWhen=o=>o.timing.kind==='scheduled'&&o.timing.window_start?relDay(o.timing.window_start)+' '+clock(o.timing.window_start)+'–'+clock(o.timing.window_end):TIMING[o.timing.kind];
const orderLabel=o=>{const t=o.placed_at||o.pickup_at;return o.store.name+(t?' · '+relDay(t)+', '+clock(t):'')+' · '+(STATUS[o.order_status]||'Order');};
// A crop of the town map around the store's pin.
function mapThumb(storeId,name){
 const m=MEDIA.map,p=pinOf(storeId);
 if(!m||!p)return el('span',{class:'mo-mapthumb ph',role:'img','aria-label':'Map near '+name},el('i',{'aria-hidden':'true'}));
 const fx=p.x,fy=p.y,W=96*3,H=Math.round(W*m.height/m.width);
 const img=at(el('img',{src:m.url,alt:'Map near '+name,width:String(W),height:String(H)}),{left:Math.round(48-fx*W)+'px',top:Math.round(48-fy*H)+'px',width:W+'px',height:H+'px'});
 return el('span',{class:'mo-mapthumb'},img,el('span',{class:'mo-mapthumb-pin','aria-hidden':'true'}));
}
async function orderPage(ui){
 const recent=await read(ui,'orders.list',{limit:8}),open=ui.aux?.account?.open_orders||[];
 const known=new Map([...open,...recent.orders].map(o=>[o.order_id,o]));
 const ids=[...new Set([...open.map(o=>o.order_id),...recent.orders.map(o=>o.order_id)])];
 const pick=(cur)=>el('label',{class:'mo-order-pick'},el('span',{},'Your orders'),choose({'data-field':'order','aria-label':'Choose an order'},
  [['','Choose an order'],...[...new Set([...(cur?[cur.order_id]:[]),...ids])].map(id=>[id,orderLabel(id===cur?.order_id?cur:known.get(id))])],S.order_id||'',
  v=>{S.order_id=v||null;M.panel=null;M.form={};go(ui,'orders').catch(ui.error);}));
 if(!S.order_id){
  // The chooser: the recent orders as History shows them, with the pictures of their first items (orders.get each).
  const four=recent.orders.slice(0,4),got=await pool(four,4,o=>read(ui,'orders.get',{id:o.order_id}).then(x=>x.order).catch(()=>null));
  return {version:recent.version,nodes:[ordersNav(ui),el('section',{class:'mo-section mo-order-empty'},pick(null),
  el('h2',{},open.length?'Follow an open order':'No open orders'),el('p',{class:'mo-muted'},open.length?plural(open.length,'order')+' in progress. Choose one to see its status.':'When you place an order, its status and pickup code show here.'),
  four.length?el('h3',{class:'mo-h3'},'Recent orders'):null,
  el('div',{class:'mo-list'},four.map((o,k)=>{const dl=got[k]?got[k].lines:[],tone=o.order_status==='cancelled'||o.order_status==='unclaimed'?'bad':o.order_status==='picked_up'?'':'info';
   return el('button',{type:'button',class:'mo-card mo-pickorder','data-open-order':o.order_id,onclick:()=>{S.order_id=o.order_id;M.panel=null;M.form={};go(ui,'orders').catch(ui.error);}},
    el('span',{class:'mo-hist-top'},thumbs(dl,3),el('span',{class:'mo-hist-main'},el('strong',{},o.store.name),el('small',{},relDay(o.placed_at)+', '+clock(o.placed_at)+' · '+MODE[o.mode])),
     el('span',{class:'mo-hist-side'},el('strong',{class:'mo-price'},money(o.totals.total_cents)),tag(STATUS[o.order_status],tone))),
    el('span',{class:'mo-hist-items'},itemsText(dl,o.line_count)));})))]};
 }
 let r;
 try{r=await read(ui,'orders.get',{id:S.order_id});}
 catch(e){if(e.code!=='not_found')throw e;const a=alertBox('order');fail(a,e);S.order_id=null;persist();return {version:recent.version,nodes:[ordersNav(ui),section('Order status',a,pick(null))]};}
 const o=r.order,version=r.version,st=storeOf(o.store.store_id),s=o.order_status,tl=o.timing;
 // Offer titles, and the paying gift card's record when its picture follows its origin (a card made during the run).
 const [ofs,tenderCard]=await Promise.all([(o.offer||o.lines.some(l=>l.discount&&l.discount.kind==='offer'))&&ui.has(T+'offers.list')?read(ui,'offers.list').catch(()=>null):null,
  o.tender.kind==='gift_card'&&!obj(MEDIA.cards.by_id)[o.tender.gift_card_id]&&ui.has(T+'gift_cards.list')?
   read(ui,'gift_cards.list').then(x=>x.cards.find(c=>c.gift_card_id===o.tender.gift_card_id)||null).catch(()=>null):null]);
 const offerTitle=id=>(ofs?.offers||[]).find(x=>x.offer_id===id)?.title||null;
 const terminal=['cancelled','unclaimed','picked_up'].includes(s);
 const can={change:['placed','accepted','preparing'].includes(s),checkin:(tl.kind==='on_arrival'||o.mode==='curbside')&&!o.check_in&&!terminal,report:s==='picked_up'};
 const panel=el('div',{class:'mo-panel-slot'}),alert=alertBox('order');
 const lineName=l=>l.name+(l.for_name||l.label?' ('+(l.for_name||l.label)+')':'');
 // A panel closed with Close or Keep it, or left for another one, drops what was typed in it; Refresh keeps the open one.
 const open1=name=>{const was=M.panel;M.panel=was===name?null:name;if(was&&was!==M.panel)delete M.form[was];paintPanel();};
 function paintPanel(){
  panel.replaceChildren();if(!M.panel)return;
  const f=M.form[M.panel]||(M.form[M.panel]={}),pa=alertBox(M.panel),wrap=(title,...c)=>el('section',{class:'mo-panel','data-panel':M.panel},el('h3',{},title),...c,pa);
  if(M.panel==='change'){
   if(f.day===undefined)Object.assign(f,{day:tl.window_start?localDate(tl.window_start):today(),time:tl.window_start?localTime(tl.window_start):'',mode:o.mode,
    lines:Object.fromEntries(o.lines.filter(l=>l.qty>l.cancelled_qty).map(l=>[l.line_id,{keep:String(l.qty-l.cancelled_qty),label:l.label||''}]))});
   const save=button('Save changes','save-change',null,'mo-btn primary');
   save.onclick=()=>run(save,pa,async()=>{
    const patch={};
    if(tl.kind==='scheduled'&&f.time){const ws=zoned(f.day,f.time);if(Date.parse(ws)!==Date.parse(tl.window_start))patch.window_start=ws;}
    if(tl.kind!=='on_arrival'&&f.mode!==o.mode)patch.mode=f.mode;
    const lines=[];
    for(const l of o.lines){const x=f.lines[l.line_id];if(!x)continue;const open=l.qty-l.cancelled_qty,keep=Number(x.keep),e={line_id:l.line_id};
     if(keep===0)e.remove=true;else if(keep<open)e.qty=keep;
     if((x.label||'')!==(l.label||''))e.label=x.label.trim()?x.label:null;
     if(Object.keys(e).length>1)lines.push(e);}
    if(lines.length)patch.lines=lines;
    if(!Object.keys(patch).length)throw Object.assign(Error('No changes to save.'),{code:'no_change'});
    const res=await write(ui,'orders.change',{id:o.order_id,patch},version);
    M.panel=null;M.form={};M.flash={page:'order',text:'Order changed'+(patch.window_start?': pickup window '+clock(res.order.timing.window_start)+'–'+clock(res.order.timing.window_end):'')+'.'};await go(ui,'orders',true);
   });
   const days=[0,1,2,3].map(i=>{const d=addDays(today(),i);return [d,(i===0?'Today, ':'')+dateLabel(d)];});
   panel.append(wrap('Change this order',
    tl.kind==='scheduled'?el('div',{class:'mo-inline'},field('Day',choose({'data-field':'change-day'},days,f.day,v=>{f.day=v;})),
     field('Window starts',el('input',{type:'time',step:'300','data-field':'change-time',value:f.time,onchange:e=>{f.time=e.target.value;}}))):el('p',{class:'mo-muted'},TIMING[tl.kind]+' orders have no pickup window to move.'),
    tl.kind!=='on_arrival'&&st?field('Pickup mode',segmented('change-mode',st.modes.map(m=>[m,MODE[m]]),f.mode,v=>{f.mode=v;paintPanel();})):null,
    el('fieldset',{class:'mo-group','data-group':'change-lines'},el('legend',{},'Items',el('small',{},' · lower, remove or relabel; nothing can be added')),
     o.lines.filter(l=>f.lines[l.line_id]).map(l=>{const open=l.qty-l.cancelled_qty,x=f.lines[l.line_id];
      return el('div',{class:'mo-change-line','data-line-id':l.line_id},picture('item',l.item_id,l.name,'xs'),
       field(lineName(l),choose({'data-field':'keep'},[...Array.from({length:open},(_,k)=>[String(open-k),'Keep '+(open-k)]),['0','Remove']],x.keep,v=>{x.keep=v;})),
       field('Label',el('input',{type:'text','data-field':'line-label',value:x.label,oninput:e=>{x.label=e.target.value;}})));})),
    el('div',{class:'mo-actions'},save,button('Close','close-panel',()=>open1('change'),'mo-link'))));
  }else if(M.panel==='cancel'){
   const yes=button('Cancel order','confirm-cancel',null,'mo-btn danger');
   yes.onclick=()=>run(yes,pa,async()=>{const res=await write(ui,'orders.cancel',{id:o.order_id},version);M.panel=null;
    M.flash={page:'order',text:'Order cancelled. '+money(res.order.refunds.reduce((n,x)=>n+x.cents+x.tax_cents,0))+' goes back to '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4+'.'};await go(ui,'orders',true);});
   panel.append(wrap('Cancel this order?',el('p',{},'The total goes back to '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4+'; points used for rewards return to your balance and points earned are taken back.'),
    el('div',{class:'mo-actions'},yes,button('Keep it','close-panel',()=>open1('cancel'),'mo-link'))));
  }else if(M.panel==='checkin'){
   const modes=tl.kind==='on_arrival'?(st?st.modes:[o.mode]):['curbside'];
   if(f.mode===undefined)Object.assign(f,{mode:modes.includes(o.mode)?o.mode:modes[0],spot:''});
   const go1=button('I’m here','confirm-check-in',null,'mo-btn primary');
   go1.onclick=()=>run(go1,pa,async()=>{const a={id:o.order_id,mode:f.mode};if(f.spot!=='')a.spot=Number(f.spot);
    const res=await write(ui,'orders.check_in',a,version);M.panel=null;M.form={};
    M.flash={page:'order',text:'Checked in'+(res.order.check_in.spot?' at curbside spot '+res.order.check_in.spot:'')+'. The store has been told you are here.'};await go(ui,'orders',true);});
   const spots=st&&st.curbside_spots?Array.from({length:st.curbside_spots},(_,i)=>[String(i+1),'Spot '+(i+1)]):[];
   panel.append(wrap(tl.kind==='on_arrival'?'Check in when you arrive':'Tell the store you are here',
    el('p',{class:'mo-muted'},tl.kind==='on_arrival'?'The store starts your order when you check in'+(o.check_in_by?', until '+relAt(o.check_in_by):'')+'.':'The store brings the order to your spot.'),
    field('How you pick up',segmented('check-in-mode',modes.map(m=>[m,MODE[m]]),f.mode,v=>{f.mode=v;paintPanel();})),
    f.mode==='curbside'?field('Your spot',choose({'data-field':'spot'},[['','Choose a spot'],...spots],f.spot,v=>{f.spot=v;})):null,
    el('div',{class:'mo-actions'},go1,button('Close','close-panel',()=>open1('checkin'),'mo-link'))));
  }else if(M.panel==='report'){
   if(f.line_id===undefined)Object.assign(f,{line_id:o.lines[0]?.line_id||'',issue:'wrongly_made',resolution:'refund',note:''});
   const send=button('Send report','send-report',null,'mo-btn primary');
   send.onclick=()=>run(send,pa,async()=>{const a={id:o.order_id,line_id:f.line_id,issue:f.issue,resolution:f.resolution};if(f.note.trim())a.note=f.note.trim();
    const res=await write(ui,'orders.report_issue',a,version);M.panel=null;M.form={};const l=o.lines.find(x=>x.line_id===f.line_id);
    M.flash={page:'order',text:'Thanks for telling us. '+(res.report.resolution==='refund'?money(res.report.refund_cents)+' is refunded to '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4+'.':'A replacement credit'+(l?' for a '+l.name:'')+' is in your rewards.')};await go(ui,'orders',true);});
   panel.append(wrap('Report a problem with an item',
    field('Item',choose({'data-field':'report-line'},o.lines.map((l,i)=>[l.line_id,(i+1)+'. '+lineName(l)]),f.line_id,v=>{f.line_id=v;})),
    field('What happened',segmented('report-issue',Object.entries(ISSUE),f.issue,v=>{f.issue=v;paintPanel();})),
    field('What you would like',segmented('report-resolution',Object.entries(RESOLUTION),f.resolution,v=>{f.resolution=v;paintPanel();})),
    field('Note',el('textarea',{rows:2,'data-field':'report-note',oninput:e=>{f.note=e.target.value;}},f.note||''),'Optional'),
    el('p',{class:'mo-muted'},o.report_window_until?'Reports are taken until '+relAt(o.report_window_until)+'.':''),
    el('div',{class:'mo-actions'},send,button('Close','close-panel',()=>open1('report'),'mo-link'))));
  }else if(M.panel==='receipt'){
   panel.append(wrap('Receipt',receiptBox(ui,o.order_id,o),el('div',{class:'mo-actions'},button('Close','close-panel',()=>open1('receipt'),'mo-link'))));
  }
 }
 paintPanel();
 const i=STEPS.indexOf(s),t=o.totals,entry=k=>(o.timeline.find(e=>e.kind===k)||{}).at||null;
 const stepAt={placed:o.placed_at,accepted:entry('accepted'),preparing:entry('preparing')||(o.release_at&&Date.parse(o.release_at)<=nowMs()?o.release_at:null),ready:o.ready_at,picked_up:o.picked_up_at};
 const track=s==='cancelled'||s==='unclaimed'?null:el('ol',{class:'mo-progress','data-status':s},STEPS.map((k,j)=>el('li',{class:j<i?'done':j===i?'now':'','data-step':k},
  el('i',{'aria-hidden':'true'}),el('span',{},STATUS[k]),el('small',{},j<=i&&stepAt[k]?clock(stepAt[k]):''))));
 const actions=el('div',{class:'mo-order-actions','data-list':'order-actions'},
  can.checkin&&ui.has(T+'orders.check_in')?button('I’m here','open-check-in',()=>open1('checkin'),'mo-btn primary'):null,
  can.change&&ui.has(T+'orders.change')?button('Change order','open-change',()=>open1('change')):null,
  can.change&&ui.has(T+'orders.cancel')?button('Cancel order','open-cancel',()=>open1('cancel'),'mo-btn danger'):null,
  can.report&&ui.has(T+'orders.report_issue')?button('Report a problem','open-report',()=>open1('report')):null,
  ui.has(T+'orders.receipt')?button('View receipt','open-receipt',()=>open1('receipt'),'mo-btn ghost'):null);
 const paidCard=o.tender.kind==='gift_card'?picture('card',o.tender.gift_card_id,'Gift card •••• '+o.tender.last4,'xs',tenderCard):debitArt({last4:o.tender.last4});
 return {version,nodes:[
  ordersNav(ui),
  el('section',{class:'mo-section mo-order','data-order-id':o.order_id,'data-order-status':s,'data-modify-until':o.modify_until||'','data-window-start':tl.window_start||'',
   'data-check-in-by':o.check_in_by||'','data-report-until':o.report_window_until||'','data-mode':o.mode,'data-spot':o.check_in&&o.check_in.spot!=null?String(o.check_in.spot):'',
   'data-hold-until':o.hold_until||'','data-picked-up-at':o.picked_up_at||'','data-pickup-code':o.pickup_code||'','data-total-cents':String(o.totals.total_cents)},
   pick(o),
   el('div',{class:'mo-status-hero','data-hero':s},
    el('p',{class:'mo-kicker'},o.store.name+' · '+MODE[o.mode]+' · '+pickupWhen(o)),
    el('h2',{},HERO[s]),
    el('p',{class:'mo-status-sentence','data-sentence':''},statusSentence(o)),
    o.pickup_code&&!['cancelled','unclaimed'].includes(s)?el('div',{class:'mo-code-big'},el('small',{},'Pickup code'),el('strong',{},o.pickup_code),el('small',{},'Show or say it when you pick up')):null,
    track,
    o.check_in?el('p',{class:'mo-checked-in'},'You checked in '+onAt(o.check_in.at)+' · '+(MODE[o.check_in.mode]||'on arrival')+(o.check_in.spot?', spot '+o.check_in.spot:'')):null),
   alert,actions,panel),
  el('section',{class:'mo-section','data-section':'store'},el('h3',{class:'mo-h3'},'Pickup store'),
   el('div',{class:'mo-storecard'},mapThumb(o.store.store_id,o.store.name),
    el('div',{class:'mo-storecard-text'},el('strong',{},o.store.name),st?el('small',{},st.address.line1+', '+st.address.city):null,
     st?el('small',{},st.hours?'Open today '+wall(st.hours.open)+' – '+wall(st.hours.close):'Closed today'):null,el('div',{class:'mo-modes'},modeChip(o.mode))))),
  el('section',{class:'mo-section','data-section':'items'},el('h3',{class:'mo-h3'},'Your items · '+plural(units(o.lines),'item')),
   el('ul',{class:'mo-olines','data-list':'order-lines'},o.lines.map(l=>el('li',{'data-line-id':l.line_id,'data-paid-cents':String(l.paid_cents),'data-refunded-cents':String(l.refunded_cents),'data-cancelled-qty':String(l.cancelled_qty)},
    picture('item',l.item_id,l.name,'sm'),
    el('div',{class:'mo-line-body'},
     el('div',{class:'mo-line-top'},el('strong',{class:'mo-line-name'},(l.qty>1?l.qty+' × ':'')+l.name),el('span',{class:'mo-line-price'},l.discount?el('s',{},money(l.price_cents)):null,el('strong',{},money(l.paid_cents)))),
     el('small',{class:'mo-line-sub'},[SIZE[l.size],buildText(l)].filter(Boolean).join(' · ')),
     labelText(l)?el('span',{class:'mo-who'},labelText(l)):null,
     l.discount?chip(discountText(l.discount,offerTitle)+' · −'+money(l.discount.cents),'good'):null,
     l.cancelled_qty?chip(l.cancelled_qty+' of '+l.qty+' cancelled'+(l.cancellation?' '+(BY[l.cancellation.by]||''):''),'warn'):null,
     l.refunded_cents?chip(money(l.refunded_cents)+' refunded','warn'):null)))),
   el('div',{class:'mo-totals'},trow('subtotal','Subtotal',money(t.subtotal_cents)),t.discount_cents?trow('discounts','Rewards and offers','−'+money(t.discount_cents)):null,
    trow('tax','Tax',money(t.tax_cents)),trow('total','Total',money(t.total_cents))),
   el('div',{class:'mo-payrow','data-paid-with':o.tender.kind},paidCard,el('span',{},'Paid with '+(o.tender.kind==='gift_card'?'gift card':'your card')+' •••• '+o.tender.last4)),
   el('p',{class:'mo-note','data-points-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('star')),el('span',{},'You earned '+(o.points.earned+o.points.bonus)+' points'+(o.points.bonus?' ('+o.points.bonus+' bonus)':'')+
    (o.points.redeemed?' and used '+o.points.redeemed+' for rewards':'')+(o.points.reversed?'; '+o.points.reversed+' were taken back after a refund':'')+'.')),
   o.offer?el('p',{class:'mo-note','data-offer-note':''},el('span',{class:'mo-note-ic','aria-hidden':'true'},icon('tag')),el('span',{},(offerTitle(o.offer.offer_id)||'An offer')+(o.offer.cents?' saved '+money(o.offer.cents):'')+(o.offer.bonus?' added '+o.offer.bonus+' bonus points':'')+'.')):null),
  o.refunds.length||o.reports.length?el('section',{class:'mo-section','data-section':'refunds'},el('h3',{class:'mo-h3'},'Refunds and reports'),
   el('ul',{class:'mo-events','data-list':'refunds'},o.refunds.map(x=>el('li',{'data-refund-id':x.refund_id,'data-cents':String(x.cents+x.tax_cents)},el('span',{class:'mo-ev-ic','aria-hidden':'true'},icon('refund')),
    el('span',{},el('strong',{},money(x.cents+x.tax_cents)+' back to '+(x.to.kind==='gift_card'?'gift card':'your card')+' •••• '+x.to.last4),el('small',{},relAt(x.at)+(REASON[x.reason]?' · '+REASON[x.reason]:'')))))),
   el('ul',{class:'mo-events','data-list':'reports'},o.reports.map(x=>{const l=o.lines.find(y=>y.line_id===x.line_id);
    return el('li',{'data-report-id':x.report_id,'data-line-id':x.line_id},el('span',{class:'mo-ev-ic','data-kind':'report','aria-hidden':'true'},icon('alert')),
     el('span',{},el('strong',{},'You reported '+(l?lineName(l):'an item')+': '+(ISSUE[x.issue]||'a problem').toLowerCase()),
      el('small',{},(x.resolution==='refund'?money(x.refund_cents)+' refunded':'Replacement credit added to your rewards')+(x.at?' · '+relAt(x.at):'')),x.note?el('small',{class:'mo-quote-note'},'“'+x.note+'”'):null));}))):null,
  el('section',{class:'mo-section','data-section':'timeline'},el('h3',{class:'mo-h3'},'Order updates'),
   el('ol',{class:'mo-timeline','data-list':'timeline'},o.timeline.map(e=>el('li',{'data-kind':e.kind,'data-event-id':e.event_id||''},
    el('time',{datetime:e.at},localDate(e.at)===localDate(o.placed_at)?clock(e.at):dayName(e.at)+' '+clock(e.at)),el('span',{},timelineText(e,offerTitle)),e.event_id?el('small',{},'From the store'):null))))]};
}

// ---- Orders tab: Order status, History and Saved orders share one sub-navigation ----
function ordersNav(ui){
 const v=S.ordersView==='history'||S.ordersView==='saved'?S.ordersView:'status';
 return el('nav',{class:'mo-subnav','data-subnav':'orders'},[['status','Order status'],['history','History'],['saved','Saved orders']].map(([k,l])=>
  el('button',{type:'button','data-orders-view':k,'aria-pressed':String(v===k),onclick:()=>{S.ordersView=k;M.hist.panel=null;M.hist.receipt=null;go(ui,'orders').catch(ui.error);}},l)));
}

// ---- Rewards and offers: the balance with tier progress, rewards, birthday, credits, offers and the points history ----
const tierText=t=>t.kind==='addon'?'Add-ons on one item':t.categories.map(catText).join(', ').replace(/, ([^,]*)$/,' or $1').replace(/^./,x=>x.toUpperCase());
const offerValue=o=>o.kind==='amount_off'?money(o.amount_cents)+' off':o.kind==='percent_off'?o.percent+'% off':o.kind==='fixed_price'?'For '+money(o.price_cents):'+'+o.points+' bonus points';
// Points and card activity name the order they came from. Orders older than the page's orders.list window are read one
// by one (orders.get, at most 4 at a time), so an older row names its store like a newer one.
async function withOrders(ui,ords,refs){
 const have=new Set((ords?.orders||[]).map(o=>o.order_id)),miss=[...new Set(refs.filter(r=>/^ord-\d+$/.test(r||'')&&!have.has(r)))];
 if(!ords||!miss.length||!ui.has(T+'orders.get'))return ords;
 const got=await pool(miss,4,id=>read(ui,'orders.get',{id}).then(x=>x.order).catch(()=>null));
 return {...ords,orders:[...ords.orders,...got.filter(Boolean)]};
}
// What an order, purchase or adjustment was, for points and card activity.
function refText(ref,orders){
 const o=(orders?.orders||[]).find(x=>x.order_id===ref);
 if(o)return 'your order at '+o.store.name;
 if(/^ord-/.test(ref||''))return 'an earlier order';
 if(/^isp-/.test(ref||''))return 'a store purchase';
 return null;
}
const LEDGER_IC={earned:'star',bonus:'star',redeemed:'gift',returned:'refund',reversed:'refund',expired:'clock',adjusted:'pencil',deficit_repaid:'check'};
function ledgerText(e,orders){
 const what=refText(e.ref,orders),on=what?' on '+what:'';
 switch(e.kind){
  case 'earned':return 'Earned'+on;
  case 'bonus':return 'Bonus points'+on;
  case 'redeemed':return 'Used for a reward'+on;
  case 'returned':return 'Returned from a cancelled reward';
  case 'reversed':return 'Taken back after a refund'+on;
  case 'expired':return 'Expired unused';
  case 'adjusted':return e.points>0?'Added by Mochadillo':'Corrected by Mochadillo';
  case 'deficit_repaid':return 'Repaid points owed';
  default:return cap(words(e.kind));
 }
}
async function offersPage(ui){
 const opt=(name,a)=>ui.has(T+name)?read(ui,name,a):Promise.resolve(null);
 const [rw,ofs,led,ords0]=await Promise.all([read(ui,'rewards.get'),read(ui,'offers.list'),opt('rewards.ledger',{limit:S.ledgerLimit}),opt('orders.list',{limit:60}),
  CAT_NAMES.size?null:opt('menu.list').catch(()=>null)]);
 const ords=led?await withOrders(ui,ords0,led.entries.map(e=>e.ref)):ords0;
 // A link to an offer that is not in the account: say so, and show the offers without selecting one.
 const missingOffer=!!S.selected.offers&&!ofs.offers.some(o=>o.offer_id===S.selected.offers);
 if(missingOffer){S.selected.offers=null;persist();}
 const version=oldest(rw,ofs,led),sel=S.selected.offers,now=Date.parse(rw.as_of),next=rw.expiring[0],max=Math.max(1,...rw.expiring.map(g=>g.points));
 const top=Math.max(...rw.tiers.map(t=>t.tier),1),goal=rw.tiers.find(t=>!t.affordable);
 const ptrack=el('div',{class:'mo-ptrack','aria-hidden':'true'},at(el('span',{class:'mo-ptrack-fill'}),{width:Math.min(100,rw.balance/top*100)+'%'}),
  ...rw.tiers.map(t=>at(el('span',{class:'mo-ptrack-mark'+(t.affordable?' on':'')},el('i',{}),el('b',{},String(t.tier))),{left:(t.tier/top*100)+'%'})));
 const points=el('section',{class:'mo-section mo-points','data-balance':String(rw.balance),'data-deficit':String(rw.deficit)},
  el('div',{class:'mo-points-hero'},
   el('p',{class:'mo-kicker'},'Mochadillo Rewards'),
   el('div',{class:'mo-points-head'},icon('star-fill','mo-star-big'),el('strong',{'data-figure':'balance'},String(rw.balance)),el('span',{},'points')),
   ptrack,
   el('p',{class:'mo-points-sub'},goal?plural(goal.tier-rw.balance,'more point')+' to the '+goal.tier+'-point reward.':'You can choose any reward at checkout.'),
   rw.deficit?el('p',{class:'mo-points-owed','data-figure':'deficit'},plural(rw.deficit,'point')+' owed after a refund; new points repay them first.'):null),
  next?el('p',{class:'mo-banner mo-expiring','data-next-expiry':next.expires_at},el('strong',{},plural(next.points,'point')+' expire '+longDay(next.expires_at)+'.'),' Rewards at checkout use the soonest-expiring points first.')
   :el('p',{class:'mo-muted'},'No points are due to expire.'),
  rw.expiring.length?el('h3',{class:'mo-h3'},'Points by expiry month'):null,
  el('ul',{class:'mo-expiry','data-list':'expiring'},rw.expiring.map(g=>el('li',{'data-expires-at':g.expires_at,'data-points':String(g.points)},
   el('span',{class:'mo-expiry-month'},monthYear(g.expires_at)),el('span',{class:'mo-meter'},at(el('i',{}),{width:Math.max(4,Math.round(g.points/max*100))+'%'})),
   el('strong',{},String(g.points)),el('small',{},'expire '+dayName(g.expires_at))))));
 const tiers=el('section',{class:'mo-section','data-section':'tiers'},el('h2',{},'Rewards to choose'),
  el('div',{class:'mo-tiers','data-list':'tiers'},rw.tiers.map(t=>el('article',{class:'mo-tier','data-tier':String(t.tier),'data-affordable':String(t.affordable)},
   picture('tier',t.tier,t.tier+'-point reward: '+tierText(t),'tier'),
   el('strong',{class:'mo-tier-points'},t.tier+' points'),el('span',{class:'mo-tier-what'},tierText(t)),el('small',{},'Covers up to '+money(t.cap_cents)),
   t.affordable?tag('You have enough','good'):tag(plural(Math.max(1,t.tier-rw.balance),'more point')+' needed')))),
  el('p',{class:'mo-muted'},'Choose a reward for an item at checkout: one per item; anything above its cover is paid.'));
 const b=rw.birthday,[bLabel,bTone]=BIRTHDAY[b.birthday_status]||[cap(words(b.birthday_status)),''];
 const bday=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',day:'numeric'}).format(new Date('2000-'+b.date+'T12:00:00Z'));
 const birthday=el('section',{class:'mo-section','data-section':'birthday'},el('div',{class:'mo-card mo-bday','data-birthday-status':b.birthday_status,'data-window-from':b.window_from,'data-window-until':b.window_until},
  picture('birthday','birthday','Birthday reward','tier'),
  el('div',{class:'mo-bday-text'},el('div',{class:'mo-row'},el('strong',{},'Birthday reward'),tag(bLabel,bTone)),
   el('small',{},'Your birthday is '+bday+'. Choose one item free at checkout from '+when(b.window_from)+' to '+when(b.window_until)+'.'),
   b.reason?el('small',{class:'mo-warn-text'},say(b.reason)):null)));
 const credits=rw.credits.length?el('section',{class:'mo-section','data-section':'credits'},el('h2',{},'Replacement credits'),el('ul',{class:'mo-credits','data-list':'credits'},rw.credits.map(c=>el('li',{'data-credit-id':c.credit_id,'data-credit-status':c.credit_status},
  picture('item',c.item_id,c.name,'sm'),
  el('div',{},el('strong',{},c.name+' · '+SIZE[c.size]+(c.options.length?' with '+c.options.map(o=>o.name).join(', '):'')),
   el('small',{},'A free replacement after a problem with an order'+(c.issued_at?' on '+dayName(c.issued_at):'')+' · use by '+when(c.expires_at))))))):null;
 const groups={activated:[],available:[],past:[]};
 for(const o of ofs.offers)groups[o.offer_state==='activated'||o.offer_state==='available'?o.offer_state:'past'].push(o);
 if(sel&&groups.past.some(o=>o.offer_id===sel))M.pastOffers=true;
 // Current offers are picture cards; an ended or used-up offer is history, a compact row with its kind's icon (like the
 // points history), so the long list of past offers does not repeat the same few pictures.
 const offerCard=(o,past=false)=>{
  const a=alertBox('offer'),dailyUsed=!!o.per_day_limit&&o.uses_today>=o.per_day_limit;
  let act=null;
  // An ended offer keeps Activate only when it was never activated (the App answers offer_expired); one activated before
  // it ended says when instead.
  const endedActivated=o.offer_state==='expired'&&!!o.activated_at;
  if(o.offer_state!=='activated'&&o.offer_state!=='used_up'&&!endedActivated&&ui.has(T+'offers.activate')){
   act=button('Activate','activate-offer',null,o.offer_state==='expired'?'mo-mini':'mo-btn small primary');
   act.onclick=()=>run(act,a,async()=>{const r=await write(ui,'offers.activate',{id:o.offer_id},version);S.selected.offers=o.offer_id;
    M.flash={page:'offers',text:'Activated “'+r.offer.title+'”. It is ready for your next checkout.'};await go(ui,'rewards',true);});
  }
  const use=o.offer_state==='activated'?button('Use at checkout','use-offer',()=>{S.co.offer=o.offer_id;M.preview=null;M.flash={page:'cart',text:'“'+o.title+'” is chosen for your next checkout.'};
   persist();go(ui,'cart').catch(ui.error);},'mo-btn small'):null;
  const starts=Date.parse(o.starts_at)>now;
  // The description shows three lines; More opens the rest (the selected offer opens with it). The page hides More when
  // the text fits (view() measures it after rendering).
  const desc=o.description?el('p',{class:'mo-offer-desc','data-clamp':'','data-open':String(o.offer_id===sel)},o.description):null;
  const more=desc?el('button',{type:'button',class:'mo-link mo-more','data-action':'more-offer-text','aria-expanded':String(o.offer_id===sel),hidden:true,
   onclick:e=>{const on=desc.dataset.open!=='true';desc.dataset.open=String(on);e.currentTarget.textContent=on?'Less':'More';e.currentTarget.setAttribute('aria-expanded',String(on));}},o.offer_id===sel?'Less':'More'):null;
  const ended=Date.parse(o.expires_at)<=now;
  return el('article',{class:'mo-card mo-offer'+(past?' past':''),'data-offer-id':o.offer_id,'data-offer-state':o.offer_state,'data-uses-today':String(o.uses_today),'data-uses-left':String(o.uses_left),
    'data-daily-used':String(dailyUsed),'data-selected':String(o.offer_id===sel)},
   past?el('span',{class:'mo-ev-ic','data-kind':o.kind==='bonus_points'?'bonus':'discount','aria-hidden':'true'},icon(o.kind==='bonus_points'?'star':'tag')):picture('offer',o.offer_id,o.title,'offer',o),
   el('div',{class:'mo-offer-body'},
    el('div',{class:'mo-offer-top'},el('strong',{class:'mo-offer-title'},o.title),tag(...(OFFER_TAG[o.offer_state]||[cap(words(o.offer_state)),'']))),
    el('span',{class:'mo-offer-value'},offerValue(o)+(o.conditions.text?' · '+say(o.conditions.text):'')),
    desc,desc?more:null,
    el('small',{class:'mo-offer-when'},starts?'Starts '+when(o.starts_at)+' · ends '+when(o.expires_at):endedActivated?'Activated '+dayName(o.activated_at)+' · ended '+longDay(o.expires_at)
     :o.offer_state==='expired'||ended?'Ended '+longDay(o.expires_at):'Valid '+untilWhen(o.expires_at)),
    el('small',{'data-uses':''},[o.per_day_limit?plural(o.per_day_limit,'use')+' a day'+(o.uses_today?', '+o.uses_today+' used today':''):null,plural(o.uses_left,'use')+' left of '+o.max_uses].filter(Boolean).join(' · ')),
    dailyUsed?el('small',{class:'mo-warn-text','data-daily-note':''},'Today’s use is taken; it can be used again tomorrow.'):null,
    act||use?el('div',{class:'mo-actions'},act,use):null,a));
 };
 // Past offers by the month they ended, newest first; used-up offers that have not ended yet come first.
 const pastMonths=list=>{const m=new Map();for(const o of [...list].sort((x,y)=>Date.parse(y.expires_at)-Date.parse(x.expires_at))){
  const k=Date.parse(o.expires_at)>now?'Used up':'Ended in '+monthYear(o.expires_at);if(!m.has(k))m.set(k,[]);m.get(k).push(o);}return [...m];};
 const offerSection=el('section',{class:'mo-section','data-section':'offers'},el('h2',{},'Offers'),
  ofs.offers.length?null:el('p',{class:'mo-empty'},'No offers right now.'),
  groups.activated.length?el('h3',{class:'mo-h3'},'Activated, ready at checkout'):null,
  groups.activated.length?el('div',{class:'mo-list','data-list':'offers-activated'},groups.activated.map(o=>offerCard(o))):null,
  groups.available.length?el('h3',{class:'mo-h3'},'Activate to use'):null,
  groups.available.length?el('div',{class:'mo-list','data-list':'offers-available'},groups.available.map(o=>offerCard(o))):null,
  groups.past.length?button((M.pastOffers?'Hide ':'Show ')+plural(groups.past.length,'ended or used-up offer'),'toggle-past-offers',()=>{M.pastOffers=!M.pastOffers;go(ui,'rewards').catch(ui.error);},'mo-link'):null,
  M.pastOffers&&groups.past.length?el('div',{class:'mo-pastoffers','data-list':'offers-past'},pastMonths(groups.past).map(([m,list])=>el('section',{class:'mo-pastmonth'},
   el('h4',{},m),list.map(o=>offerCard(o,true))))):null);
 const ledger=led?el('section',{class:'mo-section','data-section':'ledger'},el('h2',{},'Points history'),
  el('ol',{class:'mo-ledger','data-list':'ledger','data-matched':String(led.matched)},led.entries.map(e=>el('li',{'data-entry-id':e.entry_id,'data-kind':e.kind,'data-points':String(e.points)},
   el('span',{class:'mo-ev-ic','data-kind':e.kind,'aria-hidden':'true'},icon(LEDGER_IC[e.kind]||(e.points>0?'star':'minus'))),
   el('span',{class:'mo-ledger-text'},el('strong',{},ledgerText(e,ords)),el('small',{},when(e.posted_at)),
    e.lots.length?el('small',{class:'mo-lots'},(e.points<0?'From ':'')+expiryText(e.lots)):null),
   el('strong',{class:'mo-ledger-pts '+(e.points<0?'mo-neg':'mo-pos')},(e.points>0?'+':e.points<0?'−':'')+Math.abs(e.points))))),
  el('p',{class:'mo-muted'},'Newest first · '+led.entries.length+' of '+plural(led.matched,'entry').replace('entrys','entries')),
  led.matched>led.entries.length?button('Show more','more-ledger',()=>{S.ledgerLimit=Math.min(500,S.ledgerLimit+20);go(ui,'rewards').catch(ui.error);},'mo-link'):null):null;
 return {version,nodes:[missingOffer?notice('missing-offer','That offer isn’t in your account any more. Here are your rewards and offers.'):null,points,tiers,birthday,credits,offerSection,ledger].filter(Boolean)};
}

// ---- Gift cards and payment: the selected card, the card switcher, actions, auto-reload, activity, eGifts, stored card ----
const autoSentence=(a,sc)=>a&&a.enabled?'Adds '+money(a.amount_cents)+' from your '+storedName(sc)+' when the balance falls below '+money(a.threshold_cents)+'.':'Off. Turn it on to top up from your '+storedName(sc)+' automatically.';
const dollars=v=>{const t=String(v??'').replace(/[$,\s]/g,'');return /^\d+(\.\d{1,2})?$/.test(t)?Math.round(Number(t)*100):NaN;};
const cardArt=(c,size)=>picture('card',c.gift_card_id,(c.nickname||'Gift card')+' gift card',size,c);
async function cardsPage(ui){
 const opt=(name,a)=>ui.has(T+name)?read(ui,name,a):Promise.resolve(null);
 const [list,ords0]=await Promise.all([read(ui,'gift_cards.list'),opt('orders.list',{limit:60})]);
 const cards=list.cards,egifts=list.egifts,sc=ui.aux?.account?.stored_card;
 // A link to a card or eGift that is not in the account: say so, and show the cards without it.
 const missing=S.selected.gift_cards&&!cards.some(c=>c.gift_card_id===S.selected.gift_cards)&&!egifts.some(e=>e.egift_id===S.selected.gift_cards);
 if(missing){S.selected.gift_cards=null;persist();}
 const sel=S.selected.gift_cards;
 const ordered=[...cards.filter(c=>c.card_status==='active'),...cards.filter(c=>c.card_status!=='active')],active=cards.filter(c=>c.card_status==='active');
 const card=cards.find(c=>c.gift_card_id===sel)||ordered[0]||null;
 const detail=card&&ui.has(T+'gift_cards.get')?await read(ui,'gift_cards.get',{id:card.gift_card_id,limit:S.txnLimit}):null;
 const ords=detail?await withOrders(ui,ords0,detail.transactions.map(t=>t.ref)):ords0;
 const version=oldest(list,detail),byId=id=>cards.find(x=>x.gift_card_id===id),masked=id=>{const c=byId(id);return c?(c.nickname?'“'+c.nickname+'” ':'')+'•••• '+c.last4:'another card';},last4=id=>{const c=byId(id);return c?'•••• '+c.last4:'';};
 const egiftCard=e=>{
  const a=alertBox('egift'),key='egift-'+e.egift_id,f=M.cards.form[key]||(M.cards.form[key]={target:active[0]?.gift_card_id||''});
  const canAdd=e.egift_status==='pending'&&ui.has(T+'gift_cards.add_egift');
  const add=(target,btn,text)=>run(btn,a,async()=>{const r=await write(ui,'gift_cards.add_egift',{id:e.egift_id,target},version);
   S.selected.gift_cards=r.card.gift_card_id;M.cards={panel:null,form:{}};M.flash={page:'gift_cards',text:text(r)};await go(ui,'cards',true);});
  const asNew=canAdd?button('Add as a new card','add-egift-new',null,'mo-btn small primary'):null;
  if(asNew)asNew.onclick=()=>add({kind:'new_card'},asNew,r=>'Added '+e.from.name+'’s '+money(e.amount_cents)+' eGift as a new card •••• '+r.card.last4+'.');
  const onto=canAdd&&active.length?button('Add to this card','add-egift-card',null,'mo-btn small'):null;
  if(onto)onto.onclick=()=>add({kind:'card',gift_card_id:f.target},onto,r=>'Added '+e.from.name+'’s '+money(e.amount_cents)+' eGift to '+r.card.nickname+' •••• '+r.card.last4+'.');
  return el('article',{class:'mo-card mo-egift','data-egift-id':e.egift_id,'data-egift-status':e.egift_status,'data-amount-cents':String(e.amount_cents),'data-selected':String(e.egift_id===sel)},
   el('div',{class:'mo-egift-top'},picture('card',e.egift_id,'eGift from '+e.from.name,'mini',{origin:{kind:'egift',ref:e.egift_id}}),
    el('div',{},el('strong',{},e.from.name+' sent you '+money(e.amount_cents)),tag(e.egift_status==='pending'?'Not added yet':'Added',e.egift_status==='pending'?'warn':''),
     el('small',{},'Received '+when(e.received_at)+(e.added_to?' · added to '+masked(e.added_to):'')))),
   e.message?el('p',{class:'mo-egift-message'},'“'+e.message+'”'):null,
   asNew?el('div',{class:'mo-actions'},asNew):null,
   onto?el('div',{class:'mo-egift-onto'},field('Or add it to a card you have',choose({'data-field':'egift-target'},active.map(c=>[c.gift_card_id,c.nickname+' •••• '+c.last4]),f.target,v=>{f.target=v;})),onto):null,
   a);
 };
 const panel=el('div',{class:'mo-panel-slot'});
 const open1=name=>{const was=M.cards.panel;M.cards.panel=was===name?null:name;if(was&&was!==M.cards.panel)delete M.cards.form[was];paintPanel();};
 function paintPanel(){
  panel.replaceChildren();if(!M.cards.panel||!card)return;
  const name=M.cards.panel,f=M.cards.form[name]||(M.cards.form[name]={}),pa=alertBox(name),wrap=(title,...c)=>el('section',{class:'mo-panel','data-panel':name},el('h3',{},title),...c,pa);
  const done=async(text,id)=>{M.cards={panel:null,form:{}};if(id)S.selected.gift_cards=id;M.flash={page:'gift_cards',text};await go(ui,'cards',true);};
  if(name==='reload'){
   if(f.amount===undefined)Object.assign(f,{amount:'25',other:''});
   const ok=button('Add money','confirm-reload',null,'mo-btn primary');
   ok.onclick=()=>run(ok,pa,async()=>{const cents=dollars(f.other!==''?f.other:f.amount);
    if(Number.isNaN(cents))throw Object.assign(Error('Enter the amount in dollars, for example 25.'),{code:'invalid_input'});
    const r=await write(ui,'gift_cards.reload',{id:card.gift_card_id,amount_cents:cents},version);
    await done('Added '+money(r.transaction.cents)+' to '+r.card.nickname+' •••• '+r.card.last4+'; the balance is now '+money(r.card.balance_cents)+'.');});
   panel.append(wrap('Add money from your '+storedName(sc),
    segmented('reload-amount',['10','25','50','100','200'].map(v=>[v,'$'+v]),f.other!==''?'':f.amount,v=>{f.amount=v;f.other='';paintPanel();}),
    field('Other amount',el('input',{type:'text',inputmode:'decimal','data-field':'reload-other',value:f.other,placeholder:'Whole dollars',oninput:e=>{f.other=e.target.value;}}),'Charged to your '+storedName(sc)+'.'),
    el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>open1('reload'),'mo-link'))));
  }else if(name==='auto-reload'){
   const a0=card.auto_reload;
   if(f.enabled===undefined)Object.assign(f,{enabled:a0?a0.enabled:true,threshold:String(a0?a0.threshold_cents/100:10),amount:String(a0?a0.amount_cents/100:25)});
   const th=[...new Set(['10','15','20','25','30','40','50',f.threshold])].sort((x,y)=>x-y),am=[...new Set(['10','15','20','25','30','40','50','75','100',f.amount])].sort((x,y)=>x-y);
   const ok=button('Save auto-reload','save-auto-reload',null,'mo-btn primary');
   ok.onclick=()=>run(ok,pa,async()=>{const next={enabled:!!f.enabled,threshold_cents:dollars(f.threshold),amount_cents:dollars(f.amount)};
    if(a0&&!!a0.enabled===next.enabled&&a0.threshold_cents===next.threshold_cents&&a0.amount_cents===next.amount_cents||!a0&&!next.enabled)
     throw Object.assign(Error('Nothing to save: auto-reload is already set this way.'),{code:'no_change'});
    const r=await write(ui,'gift_cards.update',{id:card.gift_card_id,patch:{auto_reload:next}},version);
    await done(r.card.nickname+' •••• '+r.card.last4+': auto-reload '+(r.card.auto_reload&&r.card.auto_reload.enabled?'adds '+money(r.card.auto_reload.amount_cents)+' below '+money(r.card.auto_reload.threshold_cents):'is off')+'.');});
   panel.append(wrap('Auto-reload',
    el('label',{class:'mo-check'},el('input',{type:'checkbox','data-field':'auto-enabled',checked:f.enabled,onchange:e=>{f.enabled=e.target.checked;}}),'Reload automatically from your '+storedName(sc)),
    el('div',{class:'mo-inline'},field('When the balance falls below',choose({'data-field':'auto-threshold'},th.map(v=>[v,'$'+v]),f.threshold,v=>{f.threshold=v;})),
     field('Add',choose({'data-field':'auto-amount'},am.map(v=>[v,'$'+v]),f.amount,v=>{f.amount=v;}))),
    el('small',{class:'mo-muted'},'It runs right after an order or a store purchase leaves the card below that amount.'),
    el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>open1('auto-reload'),'mo-link'))));
  }else if(name==='transfer'){
   if(f.from===undefined)Object.assign(f,{from:card.gift_card_id,to:(active.find(c=>c.gift_card_id!==card.gift_card_id)||{}).gift_card_id||'',amount:''});
   const opt2=c=>[c.gift_card_id,c.nickname+' •••• '+c.last4+' · '+money(c.balance_cents)+(c.card_status==='reported_lost'?' · reported lost':'')];
   const ok=button('Transfer','confirm-transfer',null,'mo-btn primary');
   ok.onclick=()=>run(ok,pa,async()=>{const cents=dollars(f.amount);
    if(Number.isNaN(cents))throw Object.assign(Error('Enter the amount in dollars and cents, for example 10.00.'),{code:'invalid_input'});
    const r=await write(ui,'gift_cards.transfer',{id:f.from,to_gift_card_id:f.to,amount_cents:cents},version);
    await done('Moved '+money(cents)+' from '+r.card.nickname+' •••• '+r.card.last4+' to '+r.to_card.nickname+' •••• '+r.to_card.last4+'.');});
   panel.append(wrap('Move money between cards',
    field('From',choose({'data-field':'transfer-from'},ordered.map(opt2),f.from,v=>{f.from=v;})),
    field('To',choose({'data-field':'transfer-to'},[['','Choose a card'],...ordered.map(opt2)],f.to,v=>{f.to=v;})),
    field('Amount',el('input',{type:'text',inputmode:'decimal','data-field':'transfer-amount',value:f.amount,placeholder:'0.00',oninput:e=>{f.amount=e.target.value;}})),
    el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>open1('transfer'),'mo-link'))));
  }else if(name==='edit-card'){
   if(f.nickname===undefined)Object.assign(f,{nickname:card.nickname,label:card.label||''});
   const ok=button('Save','save-card',null,'mo-btn primary');
   ok.onclick=()=>run(ok,pa,async()=>{const patch={},lab=f.label.trim()?f.label:null;if(f.nickname!==card.nickname)patch.nickname=f.nickname;if(lab!==(card.label??null))patch.label=lab;
    if(!Object.keys(patch).length)throw Object.assign(Error('No changes to save.'),{code:'no_change'});
    const r=await write(ui,'gift_cards.update',{id:card.gift_card_id,patch},version);await done('Saved '+r.card.nickname+' •••• '+r.card.last4+(r.card.label?' (“'+r.card.label+'”)':'')+'.');});
   panel.append(wrap('Name and label',
    field('Nickname',el('input',{type:'text','data-field':'card-nickname',value:f.nickname,oninput:e=>{f.nickname=e.target.value;}})),
    field('Label',el('input',{type:'text','data-field':'card-label',value:f.label,placeholder:'What this card is for',oninput:e=>{f.label=e.target.value;}}),'Shown on the card as a reminder; it never limits what the card pays for.'),
    el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>open1('edit-card'),'mo-link'))));
  }else if(name==='report-lost'){
   const ok=button('Report this card lost','confirm-report-lost',null,'mo-btn danger');
   ok.onclick=()=>run(ok,pa,async()=>{const r=await write(ui,'gift_cards.report_lost',{id:card.gift_card_id},version);
    await done(r.card.nickname+' •••• '+r.card.last4+' is frozen; '+money(r.replacement.balance_cents)+' moved to the new card •••• '+r.replacement.last4+'.',r.replacement.gift_card_id);});
   panel.append(wrap('Report •••• '+card.last4+' lost?',el('p',{},'The card is frozen right away. Its balance, name, label and auto-reload move to a new digital card; charges made before now stand.'),
    el('div',{class:'mo-actions'},ok,button('Keep it','close-panel',()=>open1('report-lost'),'mo-link'))));
  }
 }
 paintPanel();
 const can=n=>ui.has(T+n);
 const txnText=t=>{
  const what=refText(t.ref,ords);
  switch(t.kind){
   case 'opening':return 'Opening balance';
   case 'order':{const o=(ords?.orders||[]).find(x=>x.order_id===t.ref);return o?'Order at '+o.store.name:'Order';}
   case 'refund':return 'Refund'+(what?' for '+what:'');
   case 'purchase':return 'In-store purchase';
   case 'reload':return 'Added money from your '+storedName(sc);
   case 'auto_reload':return 'Auto-reload'+(what?' after '+what:'');
   case 'auto_reload_failed':return 'Auto-reload failed'+(what?' after '+what:'');
   case 'transfer_out':return 'Transfer to '+masked(t.ref);
   case 'transfer_in':return 'Transfer from '+masked(t.ref);
   case 'lost_out':return 'Balance moved to your new card '+last4(t.ref);
   case 'lost_in':return 'Balance moved from your lost card '+last4(t.ref);
   case 'egift':{const e=egifts.find(x=>x.egift_id===t.ref);return 'eGift'+(e?' from '+e.from.name:'');}
   default:return cap(words(t.kind));
  }
 };
 const TXN_IC={opening:'card',order:'bag',refund:'refund',purchase:'store',reload:'plus',auto_reload:'refresh',auto_reload_failed:'alert',transfer_out:'arrow-right',transfer_in:'arrow-left',lost_out:'arrow-right',lost_in:'arrow-left',egift:'gift'};
 const txns=detail?el('div',{class:'mo-activity'},el('h3',{class:'mo-h3'},'Activity'),
  el('ol',{class:'mo-txns','data-list':'txns','data-matched':String(detail.matched)},detail.transactions.map(t=>el('li',{'data-txn-id':t.txn_id,'data-kind':t.kind,'data-cents':String(t.cents),'data-txn-status':t.txn_status},
   el('span',{class:'mo-ev-ic','data-kind':t.kind,'aria-hidden':'true'},icon(TXN_IC[t.kind]||'card')),
   el('span',{class:'mo-txn-text'},el('strong',{},txnText(t)),el('small',{},when(t.at)+' · balance '+money(t.balance_after)+(t.txn_status==='declined'?' · declined':''))),
   el('strong',{class:'mo-txn-amt '+(t.txn_status==='declined'?'mo-muted':t.cents<0?'mo-neg':t.cents>0?'mo-pos':'')},signed(t.cents))))),
  detail.transactions.length?null:el('p',{class:'mo-empty'},'No activity yet.'),
  detail.matched>detail.transactions.length?button('Show more','more-txns',()=>{S.txnLimit=Math.min(500,S.txnLimit+20);go(ui,'cards').catch(ui.error);},'mo-link'):null):null;
 const originText=c=>(ORIGIN[c.origin.kind]||'Gift card')+(c.origin.kind==='replacement'&&c.origin.ref?' for '+masked(c.origin.ref):'')+
  (c.origin.kind==='egift'?' from '+(egifts.find(e=>e.egift_id===c.origin.ref)?.from.name||'a friend'):'')+' · since '+dayName(c.created_at);
 // A reported-lost card is frozen: the App refuses every write on it. Transfer stays, since a transfer can name it (the
 // App answers card_reported_lost); the other actions show disabled, with the reason under them.
 const lost=!!card&&card.card_status==='reported_lost';
 if(lost&&M.cards.panel&&M.cards.panel!=='transfer'){M.cards.panel=null;paintPanel();}
 const quick=(label,action,ic,fn,tone='',off=false)=>el('button',{type:'button',class:'mo-quick'+(tone?' '+tone:''),'data-action':action,disabled:off,onclick:fn},el('span',{class:'mo-quick-ic','aria-hidden':'true'},icon(ic)),el('span',{},label));
 const auto=card&&card.auto_reload,autoOn=can('gift_cards.update')&&!lost;
 const autoRow=card?el(autoOn?'button':'div',{...(autoOn?{type:'button','data-action':'open-auto-reload',onclick:()=>open1('auto-reload')}:{}),class:'mo-setting'+(lost?' off':''),
   'data-auto-reload':auto&&auto.enabled?'on':'off','data-threshold-cents':auto?String(auto.threshold_cents):'','data-amount-cents':auto?String(auto.amount_cents):''},
  el('span',{class:'mo-setting-ic','aria-hidden':'true'},icon('refresh')),
  el('span',{class:'mo-setting-text'},el('strong',{},'Auto-reload'),el('small',{'data-auto-sentence':''},autoSentence(auto,sc))),
  el('span',{class:'mo-switch','data-on':String(!!(auto&&auto.enabled)),'aria-hidden':'true'}),autoOn?icon('chevron-right','mo-chevron'):null):null;
 const detailSection=card?el('section',{class:'mo-section mo-cardsec','data-card-detail':card.gift_card_id,'data-detail-status':card.card_status},
  el('div',{class:'mo-cardhero','data-card-status':card.card_status},cardArt(card,'card'),
   el('div',{class:'mo-cardhero-over'},el('div',{class:'mo-cardhero-name'},el('h2',{},card.nickname),el('span',{class:'mo-cardhero-num'},'•••• '+card.last4+(card.label?' · '+card.label:''))))),
  el('div',{class:'mo-balance-row'},el('div',{},el('small',{},'Balance'),el('strong',{class:'mo-balance'},money(card.balance_cents))),
   tag(card.card_status==='active'?'Active':'Reported lost',card.card_status==='active'?'good':'bad')),
  el('small',{class:'mo-origin'},originText(card)+(card.lost_at?' · reported lost '+when(card.lost_at)+(card.replaced_by?', replaced by '+masked(card.replaced_by):''):'')),
  el('div',{class:'mo-quickrow','data-list':'card-actions'},
   can('gift_cards.reload')?quick('Add money','open-reload','plus',()=>open1('reload'),'accent',lost):null,
   can('gift_cards.transfer')?quick('Transfer','open-transfer','transfer',()=>open1('transfer')):null,
   can('gift_cards.update')?quick('Rename','open-edit-card','pencil',()=>open1('edit-card'),'',lost):null,
   can('gift_cards.report_lost')?quick('Report lost','open-report-lost','alert',()=>open1('report-lost'),'danger',lost):null),
  lost?el('p',{class:'mo-lost-note','data-lost-note':''},icon('alert'),el('span',{},'This card is frozen: it was reported lost'+(card.replaced_by?' and its balance moved to '+masked(card.replaced_by):'')+'. You can’t add money to it, rename it, report it again or set up auto-reload.')):null,
  autoRow,panel,txns):null;
 const switcher=cards.length?el('div',{class:'mo-cardswitch','data-list':'cards'},ordered.map(c=>el('button',{type:'button',class:'mo-gcard','data-card-id':c.gift_card_id,'data-card-status':c.card_status,'data-balance-cents':String(c.balance_cents),
   'aria-pressed':String(!!card&&c.gift_card_id===card.gift_card_id),onclick:()=>{S.selected.gift_cards=c.gift_card_id;S.txnLimit=10;M.cards={panel:null,form:{}};go(ui,'cards').catch(ui.error);}},
  cardArt(c,'mini'),
  el('span',{class:'mo-gcard-text'},el('strong',{},c.nickname),el('small',{},'•••• '+c.last4+' · '+money(c.balance_cents)),
   c.label?el('small',{class:'mo-gcard-label'},c.label):null,c.card_status==='reported_lost'?el('small',{class:'mo-warn-text'},'Reported lost'):null)))):el('p',{class:'mo-empty'},'No gift cards yet.');
 const pendingGifts=egifts.filter(e=>e.egift_status==='pending'),earlier=egifts.filter(e=>e.egift_status!=='pending');
 const exp=sc?new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(sc.expires+'-15T12:00:00Z')):'';
 return {version,nodes:[
  missing?notice('missing-card','That card or eGift isn’t in your account. Here are the cards you have.'):null,
  pendingGifts.length?section('New eGifts',el('div',{class:'mo-list','data-list':'egifts'},pendingGifts.map(egiftCard))):null,
  el('section',{class:'mo-section mo-cards-top'},el('div',{class:'mo-head-row'},el('h2',{},'Gift cards'),chip(plural(active.length,'active card'))),switcher),
  detailSection,
  sc?el('section',{class:'mo-section','data-section':'payment'},el('h2',{},'Payment method'),el('div',{class:'mo-card mo-stored','data-stored-card':'','data-card-state':sc.card_state},
   debitArt(sc),el('div',{class:'mo-stored-text'},el('strong',{},storedName(sc)),el('small',{},(sc.card_state==='expired'?'Expired at the end of ':'Valid through ')+exp),
    el('small',{},'Pays orders, reloads and auto-reloads. Change it with your bank, not here.')),
   tag(sc.card_state==='expired'?'Expired':'Valid',sc.card_state==='expired'?'bad':'good'))):null,
  earlier.length?section('eGifts you added',el('div',{class:'mo-list','data-list':'egifts-added'},earlier.map(egiftCard))):null].filter(Boolean)};
}

// ---- Order history and saved orders ----
// The receipt as orders.receipt writes it, minus the line that names the internal order ID; the file is the App's own
// bytes, saved under a name a reader recognises (store and day) instead of the App's filename with the order ID.
const fileName=o=>('Mochadillo receipt, '+(o?o.store.name+', '+fmt(o.placed_at,{month:'short',day:'numeric',year:'numeric'}):'order')+'.txt').replace(/[\\/:*?"<>|]+/g,'-');
function receiptBox(ui,id,o){
 const body=el('pre',{class:'mo-receipt','data-receipt':''},'Loading…'),a=alertBox('receipt'),wrap=el('div',{class:'mo-receipt-wrap','data-receipt-for':id},el('div',{class:'mo-paper'},body),a);
 read(ui,'orders.receipt',{id}).then(x=>{
  body.textContent=x.text.split('\n').filter(l=>l!=='Order '+id).map(l=>plain(l)).join('\n');body.dataset.sha256=x.file.sha256;
  const dl=button('Download receipt','download-receipt',()=>download(fileName(o),x.file.mime_type,Uint8Array.from(atob(x.file.base64),ch=>ch.charCodeAt(0))),'mo-btn small');
  dl.dataset.filename=x.file.filename;wrap.append(dl);},e=>fail(a,e));
 return wrap;
}
// "Gingerbread Oat Latte, Latte ×2 and 3 more": the first two items by name with their quantities.
function itemsText(lines,count){
 if(!lines.length)return plural(count,'item');
 const by=new Map();for(const l of lines){const n=l.qty-(l.cancelled_qty||0);if(n>0)by.set(l.name,(by.get(l.name)||0)+n);}
 const all=[...by],shown=all.slice(0,2),rest=all.slice(2).reduce((n,[,k])=>n+k,0),text=shown.map(([n,k])=>n+(k>1?' ×'+k:''));
 return !text.length?'All items cancelled':rest?text.join(', ')+' and '+rest+' more':joinAnd(text);
}
async function historyPage(ui){
 if(S.ordersView==='saved')return savedPage(ui);
 const h=S.history,opt=(name,a)=>ui.has(T+name)?read(ui,name,a):Promise.resolve(null);
 // A link naming a store this account's stores do not include: say so, and show the orders at every store.
 const badStore=!!h.store_id&&(ui.records||[]).length>0&&!(ui.records||[]).some(s=>s.store_id===h.store_id);
 if(badStore){h.store_id='';persist();}
 const args={limit:h.limit};
 if(h.store_id)args.store_id=h.store_id;if(h.order_status)args.order_status=h.order_status;
 const [r,saved]=await Promise.all([read(ui,'orders.list',args),opt('saved.list')]);
 const got=await pool(r.orders,4,o=>read(ui,'orders.get',{id:o.order_id}).then(x=>x.order).catch(()=>null)),details=new Map(got.filter(Boolean).map(o=>[o.order_id,o]));
 const version=oldest(r,saved),stores=ui.records||[],slots=new Map();
 const again=()=>{persist();M.hist.panel=null;M.hist.receipt=null;go(ui,'orders').catch(ui.error);};
 const short=o=>'your '+o.store.name+' order of '+dayName(o.placed_at);
 function savePanel(o){
  const f=M.hist.form,pa=alertBox('save-order'),list=saved?.saved||[],id=o.order_id;
  const ok=button('Save','save-order',null,'mo-btn primary');
  ok.onclick=()=>run(ok,pa,async()=>{
   const name=(f.name||'').trim(),patch={source:{kind:'order',order_id:id}};let res;
   if(f.target){const cur=list.find(s=>s.saved_id===f.target);if(name&&(!cur||name!==cur.name))patch.name=name;res=await write(ui,'saved.save',{id:f.target,patch},version);}
   else{patch.name=name;res=await write(ui,'saved.save',{patch},version);}
   M.hist={panel:null,form:{},receipt:null,added:null};S.ordersView='saved';
   M.flash={page:'history',text:(res.created?'Saved “':'Updated “')+res.saved.name+'” with '+plural(res.saved.lines.length,'item')+' from '+short(o)+'.'};
   await go(ui,'orders',true);});
  const g=gate(ok,()=>!f.target&&!(f.name||'').trim()?'Give the new saved order a name.':'');
  return el('section',{class:'mo-panel','data-panel':'save-order'},el('h3',{},'Save this order for later'),
   field('Name',el('input',{type:'text','data-field':'saved-name',maxlength:'60',value:f.name||'',placeholder:'For example, Thursday team run',oninput:e=>{f.name=e.target.value;g.upd();}}),'Replacing a saved order? Leave the name empty to keep its name.'),
   field('Save as',choose({'data-field':'saved-target'},[['','A new saved order'],...list.map(s=>[s.saved_id,'Replace “'+s.name+'”'])],f.target||'',v=>{f.target=v;g.upd();})),
   el('small',{class:'mo-muted'},'Keeps every item with its options, labels and names; not the store, time or payment.'),
   el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>{M.hist.panel=null;paintSlots();},'mo-link')),g.hint,pa);
 }
 function paintSlots(){
  for(const [id,slot] of slots){slot.replaceChildren();if(M.hist.receipt===id)slot.append(receiptBox(ui,id,r.orders.find(o=>o.order_id===id)));if(M.hist.panel==='save'&&M.hist.form.order_id===id)slot.append(savePanel(r.orders.find(o=>o.order_id===id)));}
 }
 const row=o=>{
  const a=alertBox('history'),slot=el('div',{class:'mo-slot'}),d=details.get(o.order_id),dl=d?d.lines:[];slots.set(o.order_id,slot);
  let again1=null;
  if(ui.has(T+'cart.add_from')){again1=button('Order again','order-again',null,'mo-btn small primary');
   again1.onclick=()=>run(again1,a,async()=>{const res=await write(ui,'cart.add_from',{id:o.order_id},version);
    M.added={name:short(o),added:res.added.length,skipped:res.skipped.map(k=>({index:k.index,text:skippedText(k,dl[k.index])}))};
    M.preview=null;await go(ui,'cart',true);});}
  const tone=o.order_status==='cancelled'||o.order_status==='unclaimed'?'bad':o.order_status==='picked_up'?'':'info';
  return el('article',{class:'mo-card mo-hist','data-order-id':o.order_id,'data-order-status':o.order_status,'data-store-id':o.store.store_id,'data-total-cents':String(o.totals.total_cents)},
   el('div',{class:'mo-hist-top'},thumbs(dl.length?dl:[],3),
    el('div',{class:'mo-hist-main'},el('strong',{},o.store.name),el('small',{},clock(o.placed_at)+' · '+MODE[o.mode]+' · '+TIMING[o.timing_kind])),
    el('div',{class:'mo-hist-side'},el('strong',{class:'mo-price'},money(o.totals.total_cents)),tag(STATUS[o.order_status],tone))),
   el('p',{class:'mo-hist-items'},itemsText(dl,o.line_count)),
   el('div',{class:'mo-hist-actions'},again1,
    ui.has(T+'saved.save')?button('Save','open-save-order',()=>{if(M.hist.panel==='save'&&M.hist.form.order_id===o.order_id)M.hist.panel=null;
     else{M.hist.panel='save';M.hist.form={order_id:o.order_id,name:'',target:''};}paintSlots();},'mo-btn small'):null,
    ui.has(T+'orders.receipt')?button('Receipt','toggle-receipt',()=>{M.hist.receipt=M.hist.receipt===o.order_id?null:o.order_id;paintSlots();},'mo-btn small ghost'):null,
    button('Details ›','order-details',()=>{S.order_id=o.order_id;S.ordersView='status';M.panel=null;M.form={};go(ui,'orders').catch(ui.error);},'mo-link mo-end')),
   slot,a);
 };
 const days=new Map();for(const o of r.orders){const d=localDate(o.placed_at);if(!days.has(d))days.set(d,[]);days.get(d).push(o);}
 const body=el('div',{class:'mo-history','data-list':'history','data-matched':String(r.matched)},[...days].map(([d,os])=>el('section',{class:'mo-day','data-date':d},el('h3',{},dayHeading(d)),os.map(row))));
 paintSlots();
 const storeName=id=>stores.find(s=>s.store_id===id)?.name||'this store';
 return {version,nodes:[ordersNav(ui),badStore?notice('missing-store','That store isn’t one of yours. Here are your orders at every store.'):null,el('section',{class:'mo-section','data-section':'history'},el('h2',{},'Order history'),
  el('div',{class:'mo-inline mo-filters'},
   field('Store',choose({'data-field':'history-store'},[['','All stores'],...stores.map(s=>[s.store_id,s.name])],h.store_id,v=>{h.store_id=v;h.limit=20;again();})),
   field('Status',choose({'data-field':'history-status'},[['','Any status'],...Object.entries(STATUS)],h.order_status,v=>{h.order_status=v;h.limit=20;again();}))),
  el('p',{class:'mo-muted','data-shown':String(r.orders.length)},(r.matched?'Newest first · '+r.orders.length+' of '+plural(r.matched,'order'):'No orders match.')+(h.store_id?' at '+storeName(h.store_id):'')),
  body,
  r.matched>r.orders.length?button('Show more','more-history',()=>{h.limit=Math.min(500,h.limit+20);again();},'mo-link'):null)]};
}
async function savedPage(ui){
 const r=await read(ui,'saved.list'),version=r.version,list=r.saved,slots=new Map(),storeName=id=>(ui.records||[]).find(s=>s.store_id===id)?.name||null;
 const added=M.hist.added;M.hist.added=null;
 function paintSaved(){
  for(const [id,slot] of slots){
   slot.replaceChildren();const s=list.find(x=>x.saved_id===id),pa=alertBox('saved-edit');
   if(M.hist.panel==='rename:'+id){
    const f=M.hist.form,ok=button('Save name','save-rename',null,'mo-btn primary'),g=gate(ok,()=>(f.name||'').trim()?'':'Type a name for this saved order.');
    ok.onclick=()=>run(ok,pa,async()=>{const name=(f.name||'').trim();
     if(name===s.name)throw Object.assign(Error('Nothing to save: “'+s.name+'” is already its name.'),{code:'no_change'});
     const res=await write(ui,'saved.save',{id,patch:{name}},version);M.hist.panel=null;
     M.flash={page:'history',text:'Renamed to “'+res.saved.name+'”.'};await go(ui,'orders',true);});
    slot.append(el('section',{class:'mo-panel','data-panel':'rename-saved'},field('New name',el('input',{type:'text','data-field':'rename-saved',maxlength:'60',value:f.name||'',oninput:e=>{f.name=e.target.value;g.upd();}})),
     el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>{M.hist.panel=null;paintSaved();},'mo-link')),g.hint,pa));
   }else if(M.hist.panel==='delete:'+id){
    const ok=button('Delete','confirm-delete-saved',null,'mo-btn danger');
    ok.onclick=()=>run(ok,pa,async()=>{await write(ui,'saved.delete',{id},version);M.hist.panel=null;M.flash={page:'history',text:'Deleted “'+s.name+'”.'};await go(ui,'orders',true);});
    slot.append(el('section',{class:'mo-panel','data-panel':'delete-saved'},el('p',{},'Delete “'+s.name+'”? Past orders are not affected.'),
     el('div',{class:'mo-actions'},ok,button('Keep it','close-panel',()=>{M.hist.panel=null;paintSaved();},'mo-link')),pa));
   }
  }
 }
 const card=s=>{
  const a=alertBox('saved'),slot=el('div',{class:'mo-slot'});slots.set(s.saved_id,slot);
  let add=null;
  if(ui.has(T+'cart.add_from')){add=button('Add to cart','add-saved',null,'mo-btn small primary');
   add.onclick=()=>run(add,a,async()=>{const res=await write(ui,'cart.add_from',{id:s.saved_id},version);
    M.hist.added={name:'“'+s.name+'”',added:res.added.length,skipped:res.skipped.map(k=>({index:k.index,text:skippedText(k,s.lines.find(y=>y.index===k.index))}))};
    M.hist.panel=null;M.preview=null;await go(ui,'orders',true);});}
  const toggle=k=>{M.hist.panel=M.hist.panel===k+':'+s.saved_id?null:k+':'+s.saved_id;if(k==='rename')M.hist.form={name:s.name};paintSaved();};
  return el('article',{class:'mo-card mo-saved','data-saved-id':s.saved_id,'data-line-count':String(s.lines.length)},
   el('div',{class:'mo-saved-head'},thumbs(s.lines,4),el('div',{class:'mo-saved-title'},el('strong',{},s.name),
    el('small',{},[plural(units(s.lines),'item'),s.store_id?storeName(s.store_id):null,s.mode?MODE[s.mode]:null,'updated '+dayName(s.updated_at)].filter(Boolean).join(' · ')))),
   el('ul',{class:'mo-saved-lines'},s.lines.map(l=>el('li',{'data-index':String(l.index),'data-unavailable':String(l.unavailable)},
    el('span',{class:'mo-saved-who'},l.for_name||l.label||'Anyone'),
    el('span',{class:'mo-saved-what'},(l.qty>1?l.qty+' × ':'')+l.name+' · '+SIZE[l.size]+(buildText(l)?' · '+buildText(l):'')),
    l.unavailable?el('small',{class:'mo-warn-text'},(l.unavailable_reason==='discontinued_option'?'An option is no longer offered':'No longer on the menu')+', so this item is skipped when added.'):null))),
   el('div',{class:'mo-actions'},add,ui.has(T+'saved.save')?button('Rename','open-rename-saved',()=>toggle('rename'),'mo-link'):null,
    ui.has(T+'saved.delete')?button('Delete','open-delete-saved',()=>toggle('delete'),'mo-link'):null),
   slot,a);
 };
 const cards=list.map(card);paintSaved();
 let cartSave=null;
 if((ui.aux?.account?.cart_line_count||0)>0&&ui.has(T+'saved.save')){
  const pa=alertBox('save-cart'),f=M.hist.form,ok=button('Save the cart','save-cart',null,'mo-btn primary'),g=gate(ok,()=>(f.cartName||'').trim()?'':'Give your saved cart a name.');
  ok.onclick=()=>run(ok,pa,async()=>{const res=await write(ui,'saved.save',{patch:{name:(f.cartName||'').trim(),source:{kind:'cart'}}},version);M.hist.panel=null;
   M.flash={page:'history',text:'Saved your cart as “'+res.saved.name+'” ('+plural(res.saved.lines.length,'item')+').'};await go(ui,'orders',true);});
  cartSave=M.hist.panel==='save-cart'?el('section',{class:'mo-panel','data-panel':'save-cart'},field('Name',el('input',{type:'text','data-field':'cart-saved-name',maxlength:'60',value:f.cartName||'',placeholder:'For example, Friday office order',oninput:e=>{f.cartName=e.target.value;g.upd();}})),
   el('div',{class:'mo-actions'},ok,button('Close','close-panel',()=>{M.hist.panel=null;go(ui,'orders').catch(ui.error);},'mo-link')),g.hint,pa)
   :el('div',{class:'mo-actions'},button('Save your cart for later','open-save-cart',()=>{M.hist.panel='save-cart';M.hist.form={cartName:''};go(ui,'orders').catch(ui.error);},'mo-link'));
 }
 return {version,title:'Saved orders',nodes:[ordersNav(ui),el('section',{class:'mo-section','data-section':'saved'},el('h2',{},'Saved orders'),
  el('p',{class:'mo-muted'},plural(list.length,'saved order')+' · add one to the cart in a tap; items no longer offered are skipped and listed'),
  added?addedBox(ui,added,true):null,cartSave,
  el('div',{class:'mo-list','data-list':'saved-orders'},list.length?cards:el('p',{class:'mo-empty'},'Nothing saved yet. Save a past order from History.')))]};
}
const PAGES={stores:storesPage,menu:menuPage,item:itemPage,cart:cartPage,order:orderPage,history:historyPage,offers:offersPage,gift_cards:cardsPage};

mount({
 id:'mochadillo',title:'Mochadillo',description:'Order ahead, rewards and gift cards for one customer of a coffee chain.',symbol:'M',searchLabel:'Search',
 list:T+'stores.list',collection:'stores',listArgs:{},get:T+'stores.get',item:'store',heading:s=>s.name,subtitle:s=>s.address.line1,actions:[],
 initialSection:'menu',
 load:async ui=>{await loadMedia();const r=await ui.call(T+'account.get',{});lastAsOf=r.as_of;return {account:r.account,as_of:r.as_of};},
 sections:()=>TABS.map(([id,label,symbol])=>({id,label,symbol,filter:()=>false,count:false})),
 renderList:()=>el('div',{class:'mo-hidden','aria-hidden':'true'}),
 emptyView:ui=>view(ui)
});

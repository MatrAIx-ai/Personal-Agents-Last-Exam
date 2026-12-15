import {connect, call as callTool, has, lastSeen, sameVersion, el, ymdOf, timeOf, wallTime, zoneAbbr, dayText, longDay, weekdayOf, monthDay, addDays, mondayOf, when, left,
  money, minus, delta, plural, ALLERGEN, TAG, COURSE, OPTION_KIND, conflictText, say, codeOf} from '/src/kit.js';
import {buildShell, modal} from '/src/shell.js';
import {icon} from '/src/icons.js';
// Nomnibus: App-owned pages on the shared Web Host over the fixed Agent MCP connection. Every control calls the same nomnibus.*
// tools an agent would, under the same policy, and every value shown comes from those tools' results. Five pages: Week, Menu and
// dish, Orders and budget, Profile, Ratings and reports.
const T='nomnibus.';
const PAGES=['week','menu','orders','profile','ratings'];
// Routes live in the fragment (#page=menu&day=day-2026-12-03&dish=…), in this key order. item (or id) names a notice deep link's
// object: a day on Week, an order on Orders and budget or on Ratings and reports. page=budget is the budget deep link: Orders and
// budget, budget section.
const KEYS=['item','week','day','office','course','tag','max','free','rst','dish','opts','from','to','section'];
function parse(hash){
 const p=new URLSearchParams(String(hash||'').replace(/^#/,'')),asked=p.get('page'),r={page:PAGES.includes(asked)?asked:asked==='budget'?'orders':'week'};
 for(const k of KEYS)if(p.get(k))r[k]=p.get(k);
 if(!r.item&&p.get('id'))r.item=p.get('id');
 if(asked==='budget')r.section='budget';
 return r;
}
const hashOf=r=>new URLSearchParams([['page',r.page],...KEYS.filter(k=>r[k]!=null&&r[k]!=='').map(k=>[k,r[k]])]).toString();

// ---- state: the account and clock from the last reads; nothing about records is kept between renders ----
let route=parse(location.hash),SHELL=null,flash=null,viewTicket=0,busy=false,pending=0,rendered={version:null,as_of:null},ACCOUNT=null;
const app=document.getElementById('app');
const busyOn=()=>{pending++;app.setAttribute('aria-busy','true');};
const busyOff=()=>{pending=Math.max(0,pending-1);if(!pending)app.setAttribute('aria-busy','false');};
// Every tool call holds the page busy until its answer arrives, so aria-busy=false means nothing is in flight.
const call=async(name,args)=>{busyOn();try{return await callTool(name,args);}finally{busyOff();}};
const go=(r,{replace=false}={})=>{const h='#'+hashOf(r);route=parse(h);closePopups();if(location.hash!==h)history[replace?'replaceState':'pushState'](null,'',h);return render({keepScroll:replace});};
const linkTo=r=>'#'+hashOf(r);
function closePopups(){for(const d of document.querySelectorAll('dialog[open]'))d.close();if(SHELL)SHELL.closePopups();}
const refresh=()=>render({keepScroll:true});
// An exception of the page itself (no refusal code, not a lost answer) goes to the console; she sees only the page wording.
const bug=e=>{if(!(e instanceof TypeError)&&!(e&&e.code))console.error(e);};
const ui={error:e=>{bug(e);SHELL.toast(say(e),{tone:'error',code:codeOf(e)});}};

// ---- shared parts ----
const chip=(text,tone='',attrs={})=>el('span',{class:'nb-chip'+(tone?' '+tone:''),...attrs},text);
// The restaurant's colour accent: a fixed slot per restaurant ID, as a class (the Host's CSP allows no inline style).
const accent=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return 'nb-acc-'+(h%8);};
const rdot=id=>el('span',{class:'nb-rdot '+accent(id),'aria-hidden':'true'});
const STATUS={auto:['Autopilot','ink'],picked:['Picked','basil'],suggested:['Suggestion','saffron'],skipped:['Skipped','line'],no_eligible_dish:['Nothing eligible','tomato'],
 ordered:['Ordered','sage'],not_ordered:['Not ordered','line']};
const REASON={skipped:'Skipped',not_confirmed:'Suggestion not confirmed',no_eligible_dish:'Nothing eligible on the menu',over_budget:'Over the subsidy, and overage is not allowed',
 company_closed:'Office closed',order_cancelled:'Order cancelled'};
// A company closure (status not_ordered, reason company_closed) has no lunch and accepts no day write.
const isClosed=d=>d.status==='not_ordered'&&d.reason==='company_closed';
const statusWord=d=>isClosed(d)?'Office closed':(STATUS[d.status]||[d.status])[0];
const statusChip=d=>{const [t,tone]=isClosed(d)?['Office closed','line']:STATUS[d.status]||[d.status,''];return chip(t,tone,{'data-status':d.status});};
const ORDER_STATUS={ordered:['Ordered','ink'],out_for_delivery:['On the way','saffron'],delivered:['Delivered','basil'],cancelled:['Cancelled','tomato']};
const CHARGE={charged:'Charged to card',declined:'Card declined',settled:'Paid after decline',refunded:'Refunded'};
const BY={you:'you',autopilot:'autopilot',company:'the company',restaurant:'the restaurant',courier:'the courier',bank:'the bank',support:'support'};
const SOURCE={autopilot:'Chosen by autopilot',pick:'Picked by',confirm:'Confirmed by'};
const byText=c=>c.source&&c.source!=='autopilot'?SOURCE[c.source]+' '+(BY[c.by]||c.by):c.source==='autopilot'||c.by==='autopilot'?'Chosen by autopilot':'Set by '+(BY[c.by]||c.by);
const ACTION={ordered:'Ordered',auto_picked:'Autopilot picked',suggested:'Autopilot suggested',picked:'Picked',confirmed:'Confirmed',skipped:'Skipped',unskipped:'Unskipped',
 replaced:'Replaced',cancelled:'Cancelled',dropped:'Pick dropped',out_for_delivery:'Out for delivery',delayed:'Delayed',delivered:'Delivered',refunded:'Refunded',
 credit_released:'Credit released',declined:'Card declined',settled:'Paid',reported:'Reported',not_ordered:'Not ordered'};
const actionText=a=>ACTION[a]||String(a).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const alertBox=name=>el('div',{role:'alert',class:'nb-alert','data-alert':name});
const clear=box=>{box.replaceChildren();delete box.dataset.code;};
const flashNote=(fl,key)=>fl&&fl.key===key?el('div',{class:'nb-flash',role:'status','data-flash':key},icon('check',{size:18}),el('span',{},fl.text)):null;
// Words for the refusals the App explains only in its own message, which names records by ID and instants in ISO form.
const WORDS={not_delivered:'This lunch has not been delivered yet, so it cannot be rated or reported.',
 report_window_closed:'Reports for this lunch closed at 5:00 PM on the next business day.',
 remake_too_late:'A remake can be asked for only until 12:45 PM on the delivery day. Ask for credit or a refund instead.',
 already_reported:'A dish you chose is already reported. Each dish can be reported once.',
 rating_window_closed:'Ratings close 14 days after delivery, so this lunch can no longer be rated.',
 invalid_rating:'Choose from 1 to 5 stars.'};
// A refusal keeps its code in data-code and is worded for her; a stale version is a conflict (nothing was overwritten); a lost
// answer can be retried unchanged. Core's version covers the whole account, so the conflict says that something in Nomnibus changed.
function fail(box,e,{words=null}={}){
 clear(box);box.dataset.code=codeOf(e);
 if(codeOf(e)==='stale_version'){box.classList.add('conflict');box.append(icon('alert',{size:18}),el('span',{},el('strong',{},'Not saved: conflict. '),say(e)+' ',
  el('button',{type:'button',class:'nb-link','data-action':'refresh',onclick:()=>{closePopups();refresh().catch(ui.error);}},'Refresh'),' to see the current state, then make your change again.'));return;}
 box.classList.remove('conflict');
 box.append(icon('alert',{size:18}),el('span',{},(words&&words[codeOf(e)])||WORDS[codeOf(e)]||say(e)));
}
const reveal=box=>{box.tabIndex=-1;box.scrollIntoView({block:'nearest'});box.focus({preventScroll:true});};
const failed=(box,e,opts)=>{fail(box,e,opts);reveal(box);};
// One page or form: writes carry the version read when it opened, and an unchanged retry reuses its request ID.
function writer(version){
 let sent=null;
 return async(name,args)=>{
  if(busy)throw Object.assign(Error('busy'),{code:'busy'});
  const payload={...args,expected_version:version},sig=name+JSON.stringify(payload);
  if(!sent||sent.sig!==sig)sent={sig,id:'web-'+crypto.randomUUID()};
  payload.request_id=sent.id;busy=true;busyOn();
  try{const r=await call(name,payload);sent=null;return r;}finally{busy=false;busyOff();}
 };
}
// A button that runs a write: busy while it runs, its refusal in the box given.
const act=(btn,box,run,words=null)=>async()=>{if(btn.disabled)return;btn.disabled=true;clear(box);try{await run();}catch(e){bug(e);failed(box,e,{words});}finally{btn.disabled=false;}};
const fig=(label,value,cls='')=>el('div',{class:'nb-fig'+(cls?' '+cls:'')},el('span',{},label),el('strong',{class:'nb-num'},value));
const head=(title,sub,...end)=>el('div',{class:'nb-pagehead'},el('div',{class:'nb-pagehead-text'},el('h1',{class:'nb-title'},title),sub?el('p',{class:'nb-subtitle'},sub):null),
 end.length?el('div',{class:'nb-pagehead-end'},end):null);
const otherOffice=id=>ACCOUNT.offices.find(o=>o.office_id!==id);
const officeName=id=>(ACCOUNT.offices.find(o=>o.office_id===id)||{}).name||id;
const cardName=c=>c?c.brand+' •••• '+c.last4:'—';

// ---- the week allowance panel (Week, and Orders and budget) ----
function allowancePanel(policy,week,{nav=null}={}){
 const perWeek=week.allowance_cents!=null;
 const bar=perWeek?el('div',{class:'nb-bar',role:'img','aria-label':money(week.fixed_cents)+' fixed, '+money(week.projected_cents)+' projected, '+money(Math.max(0,week.remaining_cents))+' left of '+money(week.allowance_cents)},
  ...[['fixed',week.fixed_cents],['projected',week.projected_cents],['left',Math.max(0,week.remaining_cents)]].map(([k,v])=>{const s=el('span',{class:'nb-bar-'+k});s.style.flexGrow=String(v);return s;})):null;
 const rows=week.days.map(d=>el('li',{class:'nb-arow','data-date':d.date,'data-fixed':String(d.fixed)},el('span',{class:'nb-arow-day'},dayText(d.date)),
  el('span',{class:'nb-arow-kind'},d.fixed?'Ordered':d.subsidy_cents!=null?'Projected':(STATUS[d.status]||[d.status])[0]),
  el('strong',{class:'nb-num'},d.subsidy_cents!=null?money(d.subsidy_cents):'—')));
 return el('section',{class:'nb-card nb-allowance','data-panel':'allowance','data-week':week.week_start},
  el('div',{class:'nb-card-head'},el('h2',{},'Week allowance'),nav),
  perWeek?[el('div',{class:'nb-big'},el('strong',{class:'nb-num','data-field':'remaining'},money(week.remaining_cents)),el('span',{},'left of '+money(week.allowance_cents))),bar,
   el('div',{class:'nb-legend'},el('span',{class:'k-fixed'},'Ordered'),el('span',{class:'k-projected'},'Projected'),el('span',{class:'k-left'},'Left'))]
   :el('div',{class:'nb-big'},el('strong',{class:'nb-num'},money(policy.amount_cents)),el('span',{},'company subsidy per lunch')),
  el('div',{class:'nb-figs'},fig('Ordered (fixed)',money(week.fixed_cents)),fig('Projected',money(week.projected_cents)),
   perWeek?fig('Remaining',money(week.remaining_cents),'strong'):null),
  el('ul',{class:'nb-arows','aria-label':'Subsidy by day'},rows),
  el('p',{class:'nb-note'},policy.subsidy_type==='per_week'?'The allowance is fixed at each cutoff in date order; open days are projections.':'Each lunch is covered up to the amount; the rest is yours.'));
}
function policyPanel(policy){
 return el('section',{class:'nb-card nb-policy','data-panel':'policy'},el('div',{class:'nb-card-head'},el('h2',{},'Company policy')),
  el('div',{class:'nb-figs'},fig('Subsidy',(policy.subsidy_type==='per_week'?'Per week, ':'Per lunch, ')+money(policy.amount_cents)),
   fig('Overage',policy.overage_allowed?'Charged to your card':'Not allowed'),fig('Cutoff',wallTime(policy.cutoff_time)+', prior business day'),
   fig('Team',ACCOUNT.team.name),fig('Since',dayText(policy.effective_from,true))));
}

// ---- Week: the week title centred between arrows, a toolbar (her office; the budget chip and its popover), five full-width days ----
// Short time left for the status line: "6 h", "45 min", "1 d 6 h".
const shortLeft=(from,to)=>{const s=left(from,to);return s?s.replace(/ days?/,'d').replace(/ h/,'h').replace(/ (\d+) min$/,(m,x)=>/h/.test(s)?'':' '+x+' min'):null;};
async function weekView(fl){
 const asked=route.item&&/^day-\d{4}-\d\d-\d\d$/.test(route.item)?mondayOf(route.item.slice(4)):route.week;
 const w=await call(T+'week.get',asked?{week_start:asked}:{}),ws=w.week_start,end=addDays(ws,4);
 const ol=await call(T+'orders.list',{from:ws,to:end}),rl=await call(T+'ratings.list',{});
 // A dish's short description: the line's own when the view carries it, else dishes.get for that day.
 const needs=w.days.filter(d=>{const c=d.selection||d.suggestion;return c&&c.lines[0].description==null;});
 const desc=new Map(await Promise.all(needs.map(async d=>{const l=(d.selection||d.suggestion).lines[0];
  try{return [d.day_id,(await call(T+'dishes.get',{id:l.dish_id,date:d.date})).dish.description];}catch{return [d.day_id,null];}})));
 const write=writer(w.version),asOf=w.as_of,today=ymdOf(asOf),byDate=new Map(w.days.map(d=>[d.date,d]));
 const orders=new Map(ol.orders.map(o=>[o.order_id,o])),lines=new Map();
 for(const x of rl.rateable)lines.set(x.line_id,{line_id:x.line_id,order_id:x.order_id,dish_id:x.dish_id,name:x.name,stars:null});
 for(const r of rl.ratings)lines.set(r.line_id,{line_id:r.line_id,order_id:r.order_id,dish_id:r.dish_id,name:r.name,stars:r.stars,closes_at:r.closes_at});
 const budgetOf=new Map(w.budget.days.map(d=>[d.date,d]));
 const cards=[0,1,2,3,4].map(i=>{const date=addDays(ws,i),d=byDate.get(date);if(!d)return emptyDay(date,today);
  const choice=d.selection||d.suggestion,main=choice&&choice.lines[0],o=d.order_id&&orders.get(d.order_id);
  const rate=o&&main?[...lines.values()].find(l=>l.order_id===o.order_id&&l.dish_id===main.dish_id):null;
  return dayCard(d,{asOf,today,write,budget:budgetOf.get(date),order:o,rate,desc:main&&(main.description!=null?main.description:desc.get(d.day_id))});});
 const thisWeek=mondayOf(today),cur=ws===thisWeek;
 const which=cur?'This week':ws===addDays(thisWeek,7)?'Next week':ws===addDays(thisWeek,-7)?'Last week':'Week';
 const home=ACCOUNT.home_office,perWeek=w.budget.allowance_cents!=null,over=w.days.some(d=>d.flags.over_allowance);
 // The budget chip: what is left of the week's allowance; it opens the breakdown and the company policy.
 const pop=el('div',{class:'nb-pop',id:'nb-budget-pop',role:'dialog','aria-label':'Week allowance and company policy','data-panel':'budget-pop',hidden:true},
  allowancePanel(w.policy,w.budget),policyPanel(w.policy));
 const bar=perWeek?el('span',{class:'nb-minibar','aria-hidden':'true'},...[['fixed',w.budget.fixed_cents],['projected',w.budget.projected_cents],['left',Math.max(0,w.budget.remaining_cents)]]
  .map(([k,v])=>{const s=el('span',{class:'nb-bar-'+k});s.style.flexGrow=String(v);return s;})):null;
 const chipBtn=el('button',{type:'button',class:'nb-budgetchip'+(over?' warn':''),'data-action':'budget','aria-expanded':'false','aria-controls':'nb-budget-pop',
  title:over?'A lunch this week costs more than its share of the allowance':'Week allowance'},icon('wallet',{size:16}),
  perWeek?[el('strong',{class:'nb-num','data-field':'remaining'},money(w.budget.remaining_cents)),el('span',{},'left of '+money(w.budget.allowance_cents))]
   :[el('strong',{class:'nb-num'},money(w.policy.amount_cents)),el('span',{},'per lunch')],bar,over?el('span',{class:'nb-warndot'}):null,icon('chevronDown',{size:14}));
 chipBtn.addEventListener('click',()=>{pop.hidden=!pop.hidden;chipBtn.setAttribute('aria-expanded',String(!pop.hidden));});
 const view=el('article',{class:'nb-view nb-weekview','data-view':'week','data-week':ws},
  el('div',{class:'nb-weekhead'},
   el('a',{class:'nb-arrow',href:linkTo({page:'week',week:addDays(ws,-7)}),'aria-label':'Previous week','data-action':'prev-week'},icon('chevronLeft',{size:22})),
   el('h1',{class:'nb-weektitle'},which+': '+monthDay(ws)+' – '+monthDay(end)),
   el('a',{class:'nb-arrow',href:linkTo({page:'week',week:addDays(ws,7)}),'aria-label':'Next week','data-action':'next-week'},icon('chevronRight',{size:22})),
   el('a',{class:'nb-thisweek'+(cur?' current':''),href:linkTo({page:'week'}),'data-action':'this-week','aria-current':cur?'date':null},'This week')),
  el('div',{class:'nb-toolbar'},
   el('div',{class:'nb-toolbar-ctx'},el('span',{class:'nb-ctx-strong'},icon('pin',{size:15}),home.name+' office'),
    el('span',{},'Lunch '+wallTime(home.window_start)+' – '+wallTime(home.window_end)),
    el('span',{},'Change each day until '+wallTime(w.policy.cutoff_time)+' the business day before')),
   el('div',{class:'nb-budgetwrap'},chipBtn,pop)),
  flashNote(fl,'week'),
  el('div',{class:'nb-strip',role:'list','aria-label':'Business days'},cards));
 if(route.item){const n=view.querySelector('[data-day="'+route.item+'"]');if(n)n.classList.add('focus');}
 return view;
}
function emptyDay(date,today){
 return el('article',{class:'nb-day empty',role:'listitem','data-date':date},
  el('header',{class:'nb-day-head'},el('span',{class:'nb-day-wd'},weekdayOf(date)),el('strong',{class:'nb-day-md'},monthDay(date)),date===today?chip('Today','today'):null),
  el('div',{class:'nb-day-empty'},icon('empty',{size:26}),el('p',{},'No lunch scheduled'),el('small',{},'No published menu for this day.')));
}
function dayCard(d,{asOf,today,write,budget,order,rate,desc}){
 const box=alertBox('day-'+d.date),choice=d.selection||d.suggestion,proj=d.projection,label=weekdayOf(d.date),rest=new Map(d.restaurants.map(r=>[r.restaurant_id,r]));
 const closed=isClosed(d),skipped=d.skipped||d.status==='skipped',delivered=!!order&&order.status==='delivered',moved=d.office_id!==ACCOUNT.home_office.office_id;
 const run=(name,args,text)=>async()=>{const r=await write(name,{id:d.day_id,...args});flash={key:'week',text:text(r.day)};await refresh();};
 // Office: a selector while the day can still change (choosing the other office is days.set_office), else the office as text.
 const office=ACCOUNT.offices.find(o=>o.office_id===d.office_id)||{window_start:'',window_end:''};
 const officeText=el('span',{class:'nb-officesel-text'},el('strong',{'data-field':'office'},d.office_name),el('small',{},office.window_start?wallTime(office.window_start)+' – '+wallTime(office.window_end):''));
 let officeRow;
 if(!d.locked&&!skipped&&!closed){
  const sel=el('select',{'data-action':'move','aria-label':'Office for '+label},ACCOUNT.offices.map(o=>el('option',{value:o.office_id,selected:o.office_id===d.office_id},o.name+' office')));
  const move=run(T+'days.set_office',{get office_id(){return sel.value;}},x=>label+' moves to the '+x.office_name+' office'+(x.selection?': '+x.selection.lines[0].name+'.':x.suggestion?': suggestion '+x.suggestion.lines[0].name+'.':'.'));
  // A refused move shows the stored office again.
  sel.addEventListener('change',act(sel,box,async()=>{try{await move();}catch(e){sel.value=d.office_id;throw e;}},{not_published:'That office has no menu published for this day yet.'}));
  officeRow=el('label',{class:'nb-officesel'+(moved?' moved':'')},icon('pin',{size:15}),officeText,icon('chevronDown',{size:15,cls:'nb-officesel-ic'}),sel);
 }else officeRow=el('div',{class:'nb-officesel static'+(moved?' moved':'')},icon('pin',{size:15}),officeText);
 // Status line: the cutoff (or the delivery), the flags as small icons with their words, the autopilot switch at the right.
 const until=shortLeft(asOf,d.cutoff_at),cutoffWords='Cutoff '+when(d.cutoff_at)+' '+zoneAbbr(d.cutoff_at);
 const lead=delivered?el('span',{class:'nb-st '+(order.late?'late':'ok'),'data-field':'delivered',title:'Delivered '+(order.late?'late, after the window, at ':'')+timeOf(order.delivered_at)},icon(order.late?'alert':'check',{size:14}),
  el('span',{class:'nb-st-text'},order.late?[el('span',{'data-field':'late'},'Late'),', ']:'Delivered ',timeOf(order.delivered_at)))
  :closed?el('span',{class:'nb-st','data-field':'closed'},icon('lock',{size:14}),'No lunch this day')
  :d.locked?el('span',{class:'nb-st','data-field':'cutoff',title:'Locked: '+cutoffWords.replace('Cutoff','the cutoff was')},icon('lock',{size:14}),order?(order.eta?'Arrives '+timeOf(order.eta):'Ordered'):'Locked')
  :el('span',{class:'nb-st'+(until&&!/\dd/.test(until)?' soon':''),'data-field':'cutoff',title:until+' left to change · '+cutoffWords,'aria-label':until+' left to change. '+cutoffWords},icon('clock',{size:14}),el('span',{class:'nb-st-text'},until+(d.flags.over_allowance||d.flags.profile_conflicts.length?'':' left')));
 const flags=[d.flags.profile_conflicts.length?el('span',{class:'nb-flag tomato','data-flag':'profile_conflicts',title:'Fails your profile: '+d.flags.profile_conflicts.map(conflictText).join(', ')},icon('alert',{size:13}),d.flags.profile_conflicts.map(conflictText).join(', ')):null,
  d.flags.over_allowance?el('span',{class:'nb-flag saffron','data-flag':'over_allowance',title:'Over allowance'+(proj?': you pay '+money(proj.personal_cents):'')},icon('wallet',{size:13}),'Over'+(proj?' '+money(proj.personal_cents):'')):null];
 const sw=el('button',{type:'button',role:'switch',class:'nb-switch nb-switch-sm','aria-checked':String(d.autopilot),'aria-label':'Autopilot for '+label,'data-action':'autopilot',title:'Autopilot '+(d.autopilot?'on':'off')},el('span',{class:'nb-switch-knob'}));
 sw.addEventListener('click',act(sw,box,run(T+'days.set_autopilot',{on:!d.autopilot},x=>'Autopilot is '+(x.autopilot?'on':'off')+' for '+label+'.')));
 // The meal tile: no photos (proposal), the restaurant's accent with its cuisine; the same height on every day.
 const rid=choice&&choice.lines[0].restaurant_id,r=rid&&rest.get(rid);
 const tile=choice?el('div',{class:'nb-dishtile '+accent(rid)+(d.selection?'':' suggestion'),'aria-hidden':'true'},icon('bowl',{size:34}),el('small',{},r?r.cuisine:''),d.selection?null:el('span',{class:'nb-tile-tag'},'Suggestion'))
  :el('div',{class:'nb-dishtile none','aria-hidden':'true'},icon(skipped?'skip':'empty',{size:30}),el('small',{},closed?'Office closed':skipped?'Skipped':d.status==='no_eligible_dish'?'Nothing eligible':'No lunch'));
 // The primary control: change the lunch while the day is open; on a delivered day, rate it; else the order.
 let primary=null;
 if(!d.locked&&!closed)primary=el('a',{class:'nb-btn nb-primary nb-wide nb-change',href:linkTo({page:'menu',day:d.day_id}),'data-action':'change'},icon('move',{size:15}),choice?'Change lunch':'Choose a lunch');
 else if(delivered&&rate){
  const stars=el('div',{class:'nb-stars nb-daystars',role:'group','aria-label':'Rate '+rate.name,'data-line':rate.line_id},[1,2,3,4,5].map(n=>{
   const b=el('button',{type:'button',class:'nb-star','aria-pressed':String(!!rate.stars&&n<=rate.stars),'aria-label':n+(n===1?' star':' stars'),'data-stars':String(n)},icon('star',{size:20}));
   b.addEventListener('click',act(b,box,async()=>{const x=await write(T+'ratings.set',{id:rate.line_id,stars:n});flash={key:'week',text:'Rated '+x.rating.name+' '+n+' of 5.'};await refresh();}));return b;}));
  primary=el('div',{class:'nb-raterow'},stars,el('small',{},rate.stars?'Your rating':'Rate this lunch'));
 }else if(delivered)primary=el('div',{class:'nb-raterow'},el('small',{},'Rating closed'));
 else if(d.order_id)primary=el('a',{class:'nb-btn nb-wide',href:linkTo({page:'orders',item:d.order_id}),'data-action':'view-order'},icon('receipt',{size:15}),'View order');
 // What she gets: restaurant in small caps, the dish, a short description, the options and extras.
 const main=choice&&choice.lines[0];
 const text=choice?el('div',{class:'nb-mealtext '+accent(rid)},el('span',{class:'nb-meal-rest'},r?r.name:rid),el('h3',{class:'nb-meal-dish'},main.name),
  desc?el('p',{class:'nb-meal-desc'},desc):null,
  main.options.length?el('p',{class:'nb-meal-opts'},main.options.map(o=>o.label).join(' · ')):null,
  choice.lines.slice(1).map(l=>el('p',{class:'nb-meal-extra'},icon('plus',{size:12}),l.name)),
  el('p',{class:'nb-by'},d.selection?byText(d.selection):'Suggested by autopilot · not ordered unless you confirm'))
  :el('div',{class:'nb-mealtext none'},el('p',{class:'nb-meal-none'},skipped?['Skipped',d.note?el('small',{},'“'+d.note+'”'):null]:closed?['Office closed',el('small',{'data-field':'closure-note'},'Company closure: no lunch is served or ordered this day.')]:d.status==='not_ordered'?REASON[d.reason]||'Not ordered'
   :d.status==='no_eligible_dish'?['Nothing on the menu fits your profile',d.cap_cents!=null?el('small',{},'within the autopilot cap of '+money(d.cap_cents)):null]:'No lunch chosen'));
 const subsidy=proj?proj.subsidy_cents:budget&&budget.subsidy_cents,personal=proj?proj.personal_cents:budget&&budget.personal_cents;
 const moneyRow=choice?el('div',{class:'nb-moneyrow','data-field':'money'},el('span',{},el('small',{},'Price'),el('strong',{class:'nb-num'},money(choice.total_cents))),
  subsidy!=null?el('span',{},el('small',{},'Subsidy'),el('strong',{class:'nb-num'},minus(subsidy))):null,
  personal!=null?el('span',{class:'you'},el('small',{},proj&&proj.if_confirmed?'You’d pay':'You pay'),el('strong',{class:'nb-num'},money(personal))):null):null;
 // Secondary controls: confirm a suggestion, skip or unskip; on a delivered day, report a problem.
 const confirm=d.status==='suggested'?el('button',{type:'button',class:'nb-btn nb-btn-sm nb-confirm','data-action':'confirm'},icon('check',{size:14}),'Confirm'):null;
 if(confirm)confirm.addEventListener('click',act(confirm,box,run(T+'days.confirm',{},x=>label+'’s suggestion is confirmed: '+(x.selection?x.selection.lines[0].name:'')+(x.projection?', you pay '+money(x.projection.personal_cents)+'.':'.'))));
 let skip=null;
 if(skipped){skip=el('button',{type:'button',class:'nb-textbtn','data-action':'unskip'},'Unskip');
  skip.addEventListener('click',act(skip,box,run(T+'days.unskip',{},x=>label+' is back on: '+(x.selection?x.selection.lines[0].name+' ('+STATUS[x.status][0].toLowerCase()+').':(STATUS[x.status]||[x.status])[0]+'.'))));}
 else if(!delivered&&!closed){skip=el('button',{type:'button',class:'nb-textbtn','data-action':'skip'},icon('skip',{size:13}),'Skip day');skip.addEventListener('click',()=>skipDialog(d,write));}
 const report=delivered?el('a',{class:'nb-textbtn',href:linkTo({page:'ratings',item:d.order_id}),'data-action':'report-link'},icon('alert',{size:13}),'Report a problem'):null;
 return el('article',{class:'nb-day'+(d.locked?' locked':'')+(delivered?' past':'')+(closed?' closed':'')+(d.date===today?' today':''),role:'listitem','data-day':d.day_id,'data-status':d.status,'data-locked':String(d.locked)},
  el('header',{class:'nb-day-head'},el('span',{class:'nb-day-wd'},label),el('strong',{class:'nb-day-md'},monthDay(d.date)),statusChip(d)),
  officeRow,
  el('div',{class:'nb-statusline'},lead,...flags,closed?null:el('span',{class:'nb-autosw'},sw)),
  tile,primary,text,moneyRow,
  confirm||skip||report?el('div',{class:'nb-secondary'},confirm,skip,report):null,
  box,
  closed?null:el('div',{class:'nb-day-rest'},el('span',{class:'nb-day-rest-label'},'Menu'),el('ul',{},d.restaurants.map(x=>el('li',{},rdot(x.restaurant_id),x.name)))));
}
function skipDialog(d,write){
 const note=el('input',{type:'text',class:'nb-input','data-field':'skip-note',maxlength:'500',placeholder:'Out of office, travel, working from home…','aria-label':'Note (optional)'});
 const box=alertBox('skip');
 const go2=el('button',{type:'button',class:'nb-btn nb-primary','data-action':'skip-confirm'},'Skip '+weekdayOf(d.date));
 const dlg=modal({title:'Skip '+longDay(d.date)+'?',name:'skip',
  body:[el('p',{},'Nothing is ordered for this day and no suggestion shows.'+(d.locked?'':' You can unskip it until the cutoff, '+when(d.cutoff_at)+' '+zoneAbbr(d.cutoff_at)+'.')),
   el('label',{class:'nb-field'},el('span',{},'Note (optional)'),note),box],
  actions:[el('button',{type:'button',class:'nb-btn','data-action':'cancel',onclick:()=>dlg.close()},'Cancel'),go2]});
 go2.addEventListener('click',act(go2,box,async()=>{const r=await write(T+'days.skip',{id:d.day_id,...(note.value.trim()?{note:note.value.trim()}:{})});
  dlg.close();flash={key:'week',text:longDay(r.day.date)+' is skipped.'};await refresh();}));
 note.focus();
}

// ---- Menu and dish: the day's restaurants as tabs of dish cards, server-side filters, the dish panel with options and extras ----
const PRICES=[1200,1300,1400,1500,1600];
async function menuView(fl){
 const w=await call(T+'week.get',route.day?{week_start:mondayOf(route.day.slice(4))}:{});
 if(!route.day){const open=w.days.find(d=>!d.locked&&d.status!=='skipped')||w.days[0];if(open){route={...route,day:open.day_id};history.replaceState(null,'','#'+hashOf(route));}}
 const day=w.days.find(d=>d.day_id===route.day),date=route.day?route.day.slice(4):w.week_start;
 const filters={...(route.office?{office_id:route.office}:{}),...(route.tag?{tag:route.tag}:{}),...(route.max?{max_price_cents:Number(route.max)}:{}),
  ...(route.free?{allergen_free:route.free.split(',')}:{}),...(route.course?{course:route.course}:{})};
 const filtered=Object.keys(filters).some(k=>k!=='office_id');
 let m=null,full=null,v=null,menuError=null,dishError=null;
 if(route.day){
  try{m=await call(T+'menu.get',{id:route.day,...filters});full=filtered?await call(T+'menu.get',{id:route.day,...(route.office?{office_id:route.office}:{})}):m;}catch(e){menuError=e;}
  if(m&&route.dish){try{v=(await call(T+'dishes.get',{id:route.dish,date:m.date,options:route.opts?route.opts.split(','):[]})).dish;}catch(e){dishError=e;}}
 }
 const write=writer(lastSeen().version);
 const dayTabs=el('nav',{class:'nb-daytabs','aria-label':'Days'},[0,1,2,3,4].map(i=>{
  const ymd=addDays(w.week_start,i),d=w.days.find(x=>x.date===ymd);
  return d?el('a',{class:'nb-daytab'+(d.locked?' locked':''),href:linkTo({page:'menu',day:d.day_id}),'aria-current':d.day_id===route.day?'page':null,'data-day':d.day_id},
   el('span',{class:'nb-daytab-wd'},dayText(ymd)),el('span',{class:'nb-daytab-st'},d.locked?icon('lock',{size:12}):null,statusWord(d)))
   :el('span',{class:'nb-daytab off'},el('span',{class:'nb-daytab-wd'},dayText(ymd)),el('span',{class:'nb-daytab-st'},'No menu'));}),
  el('div',{class:'nb-daytabs-nav'},
   el('a',{class:'nb-icon-btn',href:linkTo({page:'menu',day:'day-'+addDays(w.week_start,-7)}),'aria-label':'Previous week','data-action':'prev-week'},icon('chevronLeft',{size:18})),
   el('a',{class:'nb-icon-btn',href:linkTo({page:'menu',day:'day-'+addDays(w.week_start,7)}),'aria-label':'Next week','data-action':'next-week'},icon('chevronRight',{size:18}))));
 const choice=day&&(day.selection||day.suggestion),picked=new Set(choice?choice.lines.map(l=>l.dish_id):[]);
 const sub=day&&isClosed(day)?['Office closed — no lunch']:day?[day.office_name+' office · '+(day.locked?'locked since '+when(day.cutoff_at):'pick until '+when(day.cutoff_at)+' '+zoneAbbr(day.cutoff_at)),
  choice?el('span',{class:'nb-sub-choice'},' · Your lunch: ',el('strong',{},choice.lines.map(l=>l.name).join(' + ')),' (',(STATUS[day.status]||[day.status])[0].toLowerCase(),')'):null]:null;
 const view=el('article',{class:'nb-view nb-menuview','data-view':'menu','data-day':route.day||''},
  head(route.day?'Menu for '+longDay(date):'Menu',sub));
 const lead=[flashNote(fl,'menu'),dayTabs,filterBar(m||full)];
 if(!route.day||menuError){
  view.append(...lead.filter(Boolean),el('section',{class:'nb-card nb-emptystate','data-code':menuError?codeOf(menuError):'not_published'},icon('menu',{size:30}),
   el('h3',{role:menuError?'alert':null},codeOf(menuError)==='company_closed'?'Office closed — no lunch':menuError?say(menuError):'No menu is published for this week yet.'),
   codeOf(menuError)==='company_closed'?el('p',{class:'nb-note'},say(menuError)):null,
   el('a',{class:'nb-btn',href:linkTo({page:'week'})},'Back to Week')));
  return view;
 }
 const rests=m.restaurants,fullRests=full.restaurants;
 const rid=(route.rst&&fullRests.some(r=>r.restaurant_id===route.rst)&&route.rst)||(v&&v.restaurant.restaurant_id)||(choice&&choice.lines[0].restaurant_id)||(fullRests[0]||{}).restaurant_id;
 // One restaurant at a time: its name centred between arrows, the day's restaurants as tabs under it.
 const at=Math.max(0,fullRests.findIndex(r=>r.restaurant_id===rid)),cur=fullRests[at]||{},step=k=>fullRests[(at+k+fullRests.length)%fullRests.length];
 const shownOf=id=>(rests.find(x=>x.restaurant_id===id)||{dishes:[]}).dishes.length;
 const tabs=el('div',{class:'nb-rswitch '+accent(cur.restaurant_id)},
  el('a',{class:'nb-arrow',href:linkTo({...route,rst:step(-1).restaurant_id,dish:'',opts:''}),'aria-label':'Previous restaurant','data-action':'prev-restaurant'},icon('chevronLeft',{size:22})),
  el('div',{class:'nb-rswitch-mid'},
   el('div',{class:'nb-rswitch-name'},el('strong',{},cur.name),el('small',{},cur.cuisine+' · '+plural(shownOf(cur.restaurant_id),'dish','dishes')+(fullRests.length>1?' · '+(at+1)+' of '+fullRests.length:''))),
   el('div',{class:'nb-rtabs',role:'tablist','aria-label':'Restaurants'},fullRests.map(r=>el('a',{role:'tab',class:'nb-rtab '+accent(r.restaurant_id),
    href:linkTo({...route,rst:r.restaurant_id,dish:'',opts:''}),'aria-selected':String(r.restaurant_id===rid),'data-restaurant':r.restaurant_id},rdot(r.restaurant_id),r.name,
    el('span',{class:'nb-count-pill'},String(shownOf(r.restaurant_id))))))),
  el('a',{class:'nb-arrow',href:linkTo({...route,rst:step(1).restaurant_id,dish:'',opts:''}),'aria-label':'Next restaurant','data-action':'next-restaurant'},icon('chevronRight',{size:22})));
 const list=(rests.find(r=>r.restaurant_id===rid)||{dishes:[]}).dishes;
 const grid=list.length?el('div',{class:'nb-dishgrid'},list.map(r=>dishCard(r,rid,{selected:v&&v.dish_id===r.dish_id,picked:picked.has(r.dish_id)})))
  :el('div',{class:'nb-card nb-emptystate small'},icon('filter',{size:26}),el('h3',{},'No dish here matches these filters'),
   el('a',{class:'nb-link',href:linkTo({page:'menu',day:route.day,office:route.office||'',rst:rid})},'Clear the filters'));
 // The dish detail opens as a drawer over the grid; the dish and its options stay in the route.
 const closeHref=linkTo({...route,dish:'',opts:''});
 const panel=v?dishPanel(v,{full:fullRests.find(r=>r.restaurant_id===v.restaurant.restaurant_id),day,write,date}):dishError?
  el('aside',{class:'nb-card nb-dishpanel nb-emptystate small','data-code':codeOf(dishError)},icon('alert',{size:26}),el('h3',{role:'alert'},say(dishError)),el('a',{class:'nb-btn',href:closeHref,'data-action':'close-dish'},'Close')):null;
 view.append(...[...lead,tabs,grid,panel?el('div',{class:'nb-drawer','data-drawer':'dish'},el('a',{class:'nb-backdrop',href:closeHref,tabindex:'-1','aria-label':'Close the dish'}),panel):null].filter(Boolean));
 return view;
}
function filterBar(m){
 const set=(k,val)=>go({...route,[k]:val,dish:k==='office'?'':route.dish,opts:k==='office'?'':route.opts});
 const sel=(k,label,opts,val)=>el('label',{class:'nb-select'},el('span',{},label),el('select',{'data-filter':k,onchange:e=>set(k,e.target.value)},opts.map(([v,l])=>el('option',{value:v,selected:String(v)===String(val||'')},l))),icon('chevronDown',{size:15,cls:'nb-select-ic'}));
 const free=new Set(route.free?route.free.split(','):[]);
 const toggle=code=>{const n=new Set(free);if(n.has(code))n.delete(code);else n.add(code);set('free',Object.keys(ALLERGEN).filter(c=>n.has(c)).join(','));};
 const any=route.tag||route.max||route.free||route.course;
 return el('div',{class:'nb-filters',role:'group','aria-label':'Filters'},
  el('div',{class:'nb-filterrow'},icon('filter',{size:17,cls:'nb-filter-ic'}),
   sel('office','Office',ACCOUNT.offices.map(o=>[o.office_id,o.name]),route.office||(m&&m.office_id)),
   sel('course','Course',[['','All'],...Object.entries(COURSE)],route.course),
   sel('tag','Diet',[['','Any'],...Object.entries(TAG)],route.tag),
   sel('max','Up to',[['','Any price'],...PRICES.map(p=>[p,money(p)])],route.max),
   any?el('a',{class:'nb-link nb-clear',href:linkTo({page:'menu',day:route.day,office:route.office||'',rst:route.rst||''}),'data-action':'clear-filters'},'Clear filters'):null),
  el('div',{class:'nb-filterrow nb-free'},el('span',{class:'nb-free-label'},'Free from'),
   Object.entries(ALLERGEN).map(([code,label])=>el('button',{type:'button',class:'nb-toggle','aria-pressed':String(free.has(code)),'data-free':code,onclick:()=>toggle(code)},
    free.has(code)?icon('check',{size:13}):null,label)),
   el('span',{class:'nb-free-note'},'also hides “may contain”')));
}
function allergenLine(r){
 return [r.contains.length?el('p',{class:'nb-al'},el('b',{},'Contains '),r.contains.map(c=>ALLERGEN[c]).join(', ')):el('p',{class:'nb-al none'},'None of the nine major allergens'),
  r.may_contain.length?el('p',{class:'nb-al may'},el('b',{},'May contain '),r.may_contain.map(c=>ALLERGEN[c]).join(', ')):null];
}
const tagChips=tags=>tags.length?el('div',{class:'nb-tags'},tags.map(t=>chip(TAG[t]||t,'tag',{'data-tag':t},))):null;
function dishCard(r,rid,{selected,picked}){
 return el('a',{class:'nb-dish '+accent(rid)+(selected?' selected':'')+(picked?' picked':'')+(r.available?'':' unavailable'),href:linkTo({...route,rst:rid,dish:r.dish_id,opts:''}),'data-dish':r.dish_id,'aria-current':selected?'true':null},
  picked?el('span',{class:'nb-badge','data-field':'picked'},icon('check',{size:12}),'Your lunch'):null,
  el('div',{class:'nb-dishtile sm','aria-hidden':'true'},icon('bowl',{size:26}),el('span',{class:'nb-tile-course'},COURSE[r.course]),el('strong',{class:'nb-num nb-tile-price'},money(r.price_cents))),
  el('div',{class:'nb-dish-body'},
   el('h3',{},r.name),
   el('p',{class:'nb-dish-desc'},r.description),
   el('div',{class:'nb-dish-meta'},el('span',{class:'nb-kcal'},r.calories!=null?r.calories+' kcal':'Calories not available'),r.available?null:chip('Unavailable','tomato'),tagChips(r.tags)),
   el('div',{class:'nb-dish-al'},allergenLine(r)),
   r.conflicts.length?el('p',{class:'nb-conflict','data-field':'conflicts'},icon('alert',{size:14}),'Conflicts with your profile: '+r.conflicts.map(conflictText).join(', ')):null));
}
function dishPanel(v,{full,day,write,date}){
 const rid=v.restaurant.restaurant_id,chosen=v.options.filter(o=>o.selected).map(o=>o.option_id);
 const setOpts=ids=>go({...route,dish:v.dish_id,opts:ids.join(',')},{replace:true});
 const optionRows=v.options.length?el('fieldset',{class:'nb-options'},el('legend',{},'Options'),v.options.map(o=>el('label',{class:'nb-option','data-option':o.option_id},
  el('input',{type:'checkbox',checked:o.selected,'data-option-input':o.option_id,onchange:e=>setOpts(e.target.checked?[...chosen,o.option_id]:chosen.filter(x=>x!==o.option_id))}),
  el('span',{class:'nb-option-text'},el('span',{},o.label),el('small',{},OPTION_KIND[o.kind]||o.kind)),el('strong',{class:'nb-num'},o.price_delta_cents?delta(o.price_delta_cents):'—'))))
  :el('p',{class:'nb-note'},'This dish has no options.');
 // Ingredients grouped by the component each comes from (via); the dish's own ingredients first.
 const groups=new Map([[null,[]],...v.components.map(c=>[c.component_id,[]])]);
 for(const i of v.ingredients){if(!groups.has(i.via))groups.set(i.via,[]);groups.get(i.via).push(i);}
 const compName=new Map(v.components.map(c=>[c.component_id,c]));
 const ingredients=el('div',{class:'nb-ingr'},[...groups].filter(([,l])=>l.length).map(([via,l])=>el('div',{class:'nb-ingr-group','data-component':via||'dish'},
  el('h4',{},via?compName.get(via)?compName.get(via).name:via:'In the dish',via&&compName.get(via)?el('small',{},compName.get(via).kind):null),
  el('ul',{},l.map(i=>el('li',{},el('span',{},i.name),el('span',{class:'nb-num'},Math.round(i.grams)+' g')))))));
 const extrasBox=alertBox('pick');
 const others=full?full.dishes.filter(r=>r.dish_id!==v.dish_id):[];
 const extras=new Set();
 const total=el('strong',{class:'nb-num','data-field':'pick-total'});
 const pickBtn=el('button',{type:'button',class:'nb-btn nb-primary nb-pick','data-action':'pick'},icon('check',{size:16}),'Pick for '+weekdayOf(date));
 const sync=()=>{total.textContent=money(v.price_cents+others.filter(r=>extras.has(r.dish_id)).reduce((s,r)=>s+r.price_cents,0));
  for(const cb of list.querySelectorAll('input[data-extra]'))cb.disabled=!cb.checked&&extras.size>=2;};
 const ORDER=['side','drink','dessert','main'],GROUP={side:'Sides',drink:'Drinks',dessert:'Desserts',main:'Other mains'};
 const list=el('div',{class:'nb-extras-list'},ORDER.filter(c=>others.some(r=>r.course===c)).map(c=>el('div',{class:'nb-extras-group'},el('h4',{},GROUP[c]),
  others.filter(r=>r.course===c).map(r=>el('label',{class:'nb-extra','data-extra-dish':r.dish_id},
   el('input',{type:'checkbox','data-extra':r.dish_id,onchange:e=>{if(e.target.checked)extras.add(r.dish_id);else extras.delete(r.dish_id);SHELL.frame.dataset.dirty='1';sync();}}),
   el('span',{},r.name),el('strong',{class:'nb-num'},money(r.price_cents)))))));
 pickBtn.addEventListener('click',act(pickBtn,extrasBox,async()=>{
  const lines=[{dish_id:v.dish_id,options:chosen},...[...extras].map(id=>({dish_id:id,options:[]}))];
  const r=await write(T+'days.pick',{id:route.day,lines});
  flash={key:'menu',text:weekdayOf(date)+'’s lunch is now '+r.day.selection.lines.map(l=>l.name).join(' + ')+(r.day.projection?', you pay '+money(r.day.projection.personal_cents):'')+'. Picked by you.'};
  delete SHELL.frame.dataset.dirty;await refresh();}));
 sync();
 const priced=v.price_cents!==v.base_price_cents;
 return el('aside',{class:'nb-card nb-dishpanel '+accent(rid),'data-dish':v.dish_id,'aria-label':v.name,role:'dialog'},
  el('div',{class:'nb-dp-head'},el('span',{class:'nb-dp-rest'},rdot(rid),v.restaurant.name,el('small',{},v.restaurant.cuisine)),
   el('a',{class:'nb-icon-btn',href:linkTo({...route,dish:'',opts:''}),'aria-label':'Close the dish','data-action':'close-dish'},icon('close',{size:18}))),
  el('div',{class:'nb-dp-title'},el('h2',{},v.name),el('div',{class:'nb-dp-price'},el('strong',{class:'nb-num','data-field':'price'},money(v.price_cents)),priced?el('small',{},'base '+money(v.base_price_cents)):null)),
  el('div',{class:'nb-dish-meta'},chip(COURSE[v.course],'line'),el('span',{class:'nb-kcal'},v.calories!=null?v.calories+' kcal':'Calories not available'),
   v.my_rating.best?el('span',{class:'nb-kcal'},icon('star',{size:13}),'Your best rating '+v.my_rating.best+' of 5'):null,v.available?null:chip('Unavailable','tomato')),
  el('p',{class:'nb-dp-desc'},v.description),
  tagChips(v.tags),
  el('section',{class:'nb-allergens','data-field':'allergens','data-options':chosen.join(',')},
   el('h3',{},'Allergens',chosen.length?el('small',{},'for your options'):null),
   el('div',{class:'nb-alrow'},el('span',{},'Contains'),el('div',{class:'nb-tags','data-field':'contains'},v.contains.length?v.contains.map(c=>chip(ALLERGEN[c],'tomato',{'data-allergen':c})):el('span',{class:'nb-none'},'None of the nine'))),
   el('div',{class:'nb-alrow'},el('span',{},'May contain'),el('div',{class:'nb-tags','data-field':'may-contain'},v.may_contain.length?v.may_contain.map(c=>chip(ALLERGEN[c],'saffron',{'data-allergen':c})):el('span',{class:'nb-none'},'Nothing listed'))),
   v.conflicts.length?el('p',{class:'nb-conflict','data-field':'conflicts'},icon('alert',{size:14}),'Conflicts with your profile: '+v.conflicts.map(conflictText).join(', ')):null),
  optionRows,
  el('section',{class:'nb-dp-sec'},el('h3',{},'Ingredients'),ingredients),
  others.length?el('section',{class:'nb-dp-sec nb-extras'},el('h3',{},'Add up to two extras',el('small',{},'from '+v.restaurant.name)),list):null,
  el('div',{class:'nb-pickfoot'},extrasBox,el('div',{class:'nb-pickbar'},el('div',{class:'nb-pickbar-text'},el('span',{},dayText(date)+(day?' · '+day.office_name:'')),total),pickBtn)));
}

// ---- Orders and budget: order history with an order's detail, the week allowance, cards and the amount due ----
async function ordersView(fl){
 const list=await call(T+'orders.list',route.from&&route.to?{from:route.from,to:route.to}:{});
 const b=await call(T+'budget.get',route.week?{week_start:route.week}:{});
 let o=null,detailError=null;
 if(route.item){try{o=(await call(T+'orders.get',{id:route.item})).order;}catch(e){detailError=e;}}
 const write=writer(lastSeen().version),cards=new Map(b.cards.map(c=>[c.card_id,c]));
 const rows=[],timed=list.orders.some(r=>'delivered_at' in r);
 for(const r of list.orders){
  const open=route.item===r.order_id,[st,tone]=ORDER_STATUS[r.status]||[r.status,''];
  rows.push(el('tr',{class:'nb-orow'+(open?' open':''),'data-order':r.order_id,'data-status':r.status},
   el('td',{class:'nb-odate'},el('a',{href:linkTo({...route,item:open?'':r.order_id,section:''}),'data-action':'open-order','aria-expanded':String(open)},
    el('strong',{},dayText(r.date)),el('small',{},officeName(r.office_id)))),
   el('td',{class:'nb-omeal'},el('span',{class:'nb-orest'},rdot(r.restaurant_id),r.restaurant_name),el('span',{class:'nb-odish'},r.dishes.join(' + ')),r.replaced?chip('Replaced','line'):null),
   el('td',{class:'nb-num'},money(r.total_cents)),el('td',{class:'nb-num'},minus(r.subsidy_cents)),el('td',{class:'nb-num'},r.credit_cents?minus(r.credit_cents):'—'),
   el('td',{class:'nb-num nb-strong'},money(r.personal_cents),r.charge_status?el('small',{},CHARGE[r.charge_status]):null),
   el('td',{class:'nb-ostatus'},chip(st,tone,{'data-field':'status'}),!timed&&r.late?chip('Late','tomato',{'data-field':'late'}):null),
   timed?el('td',{class:'nb-odeliv'},r.delivered_at?timeOf(r.delivered_at):r.eta?'ETA '+timeOf(r.eta):'—',r.late?chip('Late','tomato',{'data-field':'late'}):null):null));
  if(open)rows.push(el('tr',{class:'nb-odetail-row'},el('td',{colspan:timed?'8':'7'},o?orderDetail(o,cards):el('div',{class:'nb-alert','data-code':codeOf(detailError),role:'alert'},icon('alert',{size:18}),say(detailError)))));
 }
 const thisWeek=mondayOf(ymdOf(b.as_of)),wk=b.week.week_start;
 const wnav=el('div',{class:'nb-weeknav small'},
  el('a',{class:'nb-icon-btn',href:linkTo({...route,week:addDays(wk,-7),section:'budget'}),'aria-label':'Previous week','data-action':'prev-week'},icon('chevronLeft',{size:16})),
  el('span',{class:'nb-weeknav-label'},monthDay(wk)+' – '+monthDay(addDays(wk,4))),
  el('a',{class:'nb-icon-btn',href:linkTo({...route,week:wk===addDays(thisWeek,-7)?'':addDays(wk,7),section:'budget'}),'aria-label':'Next week','data-action':'next-week'},icon('chevronRight',{size:16})));
 const range=el('form',{class:'nb-range','data-filter':'range',onsubmit:e=>{e.preventDefault();const f=e.target;go({...route,from:f.from.value,to:f.to.value,item:''});}},
  el('input',{type:'date',name:'from',value:list.from,'aria-label':'From'}),el('span',{},'–'),el('input',{type:'date',name:'to',value:list.to,'aria-label':'To'}),
  el('button',{type:'submit',class:'nb-btn nb-btn-sm','data-action':'show-range'},'Show'));
 const view=el('article',{class:'nb-view nb-ordersview','data-view':'orders'},
  head('Orders and budget',[plural(list.orders.length,'order')+' for '+dayText(list.from,true)+' – '+dayText(list.to,true)],range),
  flashNote(fl,'orders'),
  el('div',{class:'nb-ordersgrid'},
   el('section',{class:'nb-card nb-history','data-panel':'history'},el('div',{class:'nb-card-head'},el('h2',{},'Order history'),el('span',{class:'nb-note'},'Times in Central Time')),
    list.orders.length?el('table',{class:'nb-table'},el('thead',{},el('tr',{},['Date','Restaurant and dishes','Total','Subsidy','Credit','You paid','Status',...(timed?['Delivered']:[])].map((h,i)=>el('th',{class:i>=2&&i<=5?'nb-num':null},h)))),
     el('tbody',{},rows)):el('div',{class:'nb-emptystate small'},icon('receipt',{size:26}),el('h3',{},'No orders in this range'))),
   el('aside',{class:'nb-side','aria-label':'Budget and payment','data-section':'budget'},allowancePanel(b.policy,b.week,{nav:wnav}),paymentPanel(b,write))));
 if(route.section==='budget')queueMicrotask(()=>{const n=document.querySelector('[data-section=budget]');if(n)n.scrollIntoView({block:'start'});});
 return view;
}
function orderDetail(o,cards){
 const steps=[],at=a=>(o.history.find(h=>h.action===a)||{}).at;
 steps.push(['Ordered',at('ordered'),'done']);
 steps.push(['Out for delivery',at('out_for_delivery'),at('out_for_delivery')||o.status==='out_for_delivery'?'done':o.status==='delivered'?'skip':'open']);
 steps.push([o.status==='cancelled'?'Cancelled':'Delivered',o.delivered_at||at('cancelled'),o.status==='delivered'?(o.late?'late':'done'):o.status==='cancelled'?'stop':'open']);
 const charge=o.charge,card=charge&&cards.get(charge.card_id);
 return el('div',{class:'nb-odetail','data-order':o.order_id,'data-stored':String(o.stored)},
  el('div',{class:'nb-odcol'},el('h3',{},'Delivery'),
   el('p',{class:'nb-odline'},icon('pin',{size:15}),officeName(o.office_id)+' office · window '+timeOf(o.window.start)+' – '+timeOf(o.window.end)),
   o.eta&&o.status!=='delivered'?el('p',{class:'nb-odline','data-field':'eta'},icon('truck',{size:15}),'Estimated arrival '+timeOf(o.eta)):null,
   el('ol',{class:'nb-steps'},steps.map(([label,t,state])=>el('li',{class:state},el('span',{class:'nb-step-dot'}),el('span',{},el('strong',{},label),
    el('small',{},t?when(t,o.date):state==='open'?'Not yet':state==='skip'?'Not reported':'')),state==='late'?chip('Late','tomato',{'data-field':'late'}):null))),
   el('a',{class:'nb-orderlink',href:linkTo({page:'ratings',item:o.order_id}),'data-action':'rate-or-report'},icon('star',{size:14}),'Rate or report a problem'),
   el('p',{class:'nb-note'},'Report until '+when(o.report_closes_at)+' · remake until '+when(o.remake_until)+(o.rating_closes_at?' · rate until '+when(o.rating_closes_at):''))),
  el('div',{class:'nb-odcol'},el('h3',{},o.restaurant.name,el('small',{},o.restaurant.cuisine)),
   el('ul',{class:'nb-olines'},o.lines.map(l=>el('li',{'data-line':l.line_id},el('span',{},el('strong',{},l.name),l.options.length?el('small',{},l.options.map(x=>x.label).join(' · ')):null,
    l.contains.length?el('small',{class:'nb-al-small'},'Contains '+l.contains.map(c=>ALLERGEN[c]).join(', ')):null),el('span',{class:'nb-num'},money(l.price_cents))))),
   el('div',{class:'nb-figs'},fig('Total',money(o.total_cents)),fig('Company subsidy',minus(o.subsidy_cents)),o.credit_cents?fig('Report credit',minus(o.credit_cents)):null,
    fig('Your share',money(o.personal_cents),'strong'),
    charge?fig(cardName(card)+' · '+(CHARGE[charge.status]||charge.status),money(charge.amount_cents-(charge.refunded_cents||0)),'card'):fig('Card charge','None')),
   o.previous?el('p',{class:'nb-note','data-field':'previous'},'Replaced '+o.previous.dishes.join(' + ')+' ('+money(o.previous.total_cents)+') on '+when(o.previous.at)+'.'):null),
  el('div',{class:'nb-odcol'},el('h3',{},'History'),
   el('ol',{class:'nb-hist'},o.history.map(h=>el('li',{'data-action':h.action,'data-by':h.by},el('strong',{},actionText(h.action)),el('small',{},when(h.at)+' · by '+(BY[h.by]||h.by)),h.detail?el('small',{},/^eta \S+$/.test(h.detail)?'ETA '+timeOf(h.detail.slice(4)):h.detail):null)))));
}
function paymentPanel(b,write){
 const box=alertBox('payment');
 const pick=el('select',{'data-field':'pay-card','aria-label':'Card to pay with'},b.cards.map(c=>el('option',{value:c.card_id,selected:c.card_id===b.default_card_id},cardName(c)+(c.expired?' (expired)':''))));
 const pay=el('button',{type:'button',class:'nb-btn nb-primary','data-action':'pay-due'},'Pay '+money(b.amount_due_cents));
 pay.addEventListener('click',act(pay,box,async()=>{const r=await write(T+'payment.pay_due',{id:pick.value});flash={key:'orders',text:'Paid '+money(b.amount_due_cents)+' with '+cardName(r.payment.cards.find(c=>c.card_id===pick.value))+' ('+r.id+'). Amount due now: '+money(r.payment.amount_due_cents)+'.'};await refresh();}));
 const cardRows=b.cards.map(c=>{
  const isDefault=c.card_id===b.default_card_id,btn=isDefault?chip('Default','basil',{'data-field':'default'}):el('button',{type:'button',class:'nb-btn nb-btn-sm nb-quiet','data-action':'set-default','data-card':c.card_id},'Make default');
  if(!isDefault)btn.addEventListener('click',act(btn,box,async()=>{const r=await write(T+'payment.set_default',{id:c.card_id});flash={key:'orders',text:cardName(cards(r).get(c.card_id))+' is now your default card.'};await refresh();}));
  return el('li',{class:'nb-cardrow'+(isDefault?' default':''),'data-card':c.card_id},el('span',{class:'nb-cardic'},icon('card',{size:18})),
   el('span',{class:'nb-cardtext'},el('strong',{},cardName(c)),el('small',{class:c.expired?'expired':''},(c.expired?'Expired ':'Expires ')+String(c.exp_month).padStart(2,'0')+'/'+c.exp_year)),btn);
 });
 const cards=r=>new Map(r.payment.cards.map(c=>[c.card_id,c]));
 const due=b.amount_due_cents>0;
 const recent=b.charges.slice().sort((x,y)=>y.at.localeCompare(x.at)).slice(0,4);
 return el('section',{class:'nb-card nb-payment','data-panel':'payment'},el('div',{class:'nb-card-head'},el('h2',{},'Payment')),
  el('div',{class:'nb-due'+(due?' due':''),'data-field':'amount-due'},el('span',{},'Amount due'),el('strong',{class:'nb-num'},money(b.amount_due_cents))),
  due?el('div',{class:'nb-paybar'},el('label',{class:'nb-select wide'},pick,icon('chevronDown',{size:15,cls:'nb-select-ic'})),pay)
   :el('p',{class:'nb-note'},'Nothing is due. Overage is charged at each cutoff to your default card.'),
  el('div',{class:'nb-figs'},fig('Report credit',money(b.credit_cents)),fig('Pays first','Credit, then card')),
  el('h3',{class:'nb-subhead'},'Cards'),el('ul',{class:'nb-cards'},cardRows),box,
  recent.length?[el('h3',{class:'nb-subhead'},'Recent card charges'),el('ul',{class:'nb-charges'},recent.map(c=>el('li',{'data-charge':c.charge_id,'data-status':c.status},
   el('span',{},dayText(c.date)),el('small',{},CHARGE[c.status]||c.status),el('strong',{class:'nb-num'},money(c.amount_cents)))))]:null);
}

// ---- Profile: allergens (strict or contains-only), diets, likes, dislikes, autopilot weekdays, overage tolerance; one Save ----
const WEEKDAY=[['mon','Mon'],['tue','Tue'],['wed','Wed'],['thu','Thu'],['fri','Fri']];
const FIELD={allergens:'allergens',diets:'diets',likes:'likes',dislikes:'dislikes',autopilot_off_weekdays:'autopilot weekdays',overage_tolerance_cents:'overage tolerance'};
const listing=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
async function profileView(fl){
 const r=await call(T+'profile.get',{}),p=r.profile,write=writer(r.version);
 const draft={allergens:p.allergens.map(a=>({...a})),diets:[...p.diets],likes:{tags:[...p.likes.tags],cuisines:[...p.likes.cuisines]},
  dislikes:{ingredients:p.dislikes.ingredients.map(i=>i.ingredient_id),tags:[...p.dislikes.tags]},autopilot_off_weekdays:[...p.autopilot_off_weekdays],overage_tolerance_cents:p.overage_tolerance_cents};
 const base=Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,JSON.stringify(v)]));
 const ingredientName=new Map([...r.ingredients,...p.dislikes.ingredients].map(i=>[i.ingredient_id,i.name]));
 const box=alertBox('profile'),state=el('span',{class:'nb-savestate','data-field':'unsaved'});
 const save=el('button',{type:'button',class:'nb-btn nb-primary','data-action':'save-profile',disabled:true},icon('check',{size:16}),'Save changes');
 const discard=el('button',{type:'button',class:'nb-btn','data-action':'discard',disabled:true,onclick:()=>refresh().catch(ui.error)},'Discard');
 const changed=()=>Object.keys(draft).filter(k=>JSON.stringify(draft[k])!==base[k]);
 const touch=()=>{const n=changed();if(n.length)SHELL.frame.dataset.dirty='1';else delete SHELL.frame.dataset.dirty;
  state.textContent=n.length?'Unsaved: '+listing(n.map(k=>FIELD[k])):'No unsaved changes';save.disabled=discard.disabled=!n.length;};
 // A toggle chip for one value of a list in the draft.
 const toggles=(get,set,items,name)=>el('div',{class:'nb-tags nb-togglerow','data-field':name},items.map(([value,label])=>{
  const b=el('button',{type:'button',class:'nb-toggle','aria-pressed':String(get().includes(value)),'data-value':value},label);
  b.addEventListener('click',()=>{const on=!get().includes(value),order=items.map(x=>x[0]);set(order.filter(x=>x===value?on:get().includes(x)));b.setAttribute('aria-pressed',String(on));touch();});
  return b;}));
 const tagItems=Object.entries(TAG);
 // Allergens: a switch and a mode per allergen, in the FDA order.
 const order=Object.keys(ALLERGEN);
 const allergenRow=code=>{
  const cur=()=>draft.allergens.find(a=>a.code===code);
  const mode=el('select',{class:'nb-mode','data-allergen-mode':code,'aria-label':ALLERGEN[code]+': how strictly',disabled:!cur()},
   [['strict','Strict'],['contains_only','Contains only']].map(([v,l])=>el('option',{value:v,selected:(cur()||{mode:'strict'}).mode===v},l)));
  const sw=el('button',{type:'button',role:'switch',class:'nb-switch','aria-checked':String(!!cur()),'aria-label':'Avoid '+ALLERGEN[code],'data-allergen-toggle':code},el('span',{class:'nb-switch-knob'}));
  sw.addEventListener('click',()=>{const on=!cur();const next=on?[...draft.allergens,{code,mode:mode.value||'strict'}]:draft.allergens.filter(a=>a.code!==code);
   draft.allergens=order.filter(c=>next.some(a=>a.code===c)).map(c=>next.find(a=>a.code===c));sw.setAttribute('aria-checked',String(on));mode.disabled=!on;row.classList.toggle('on',on);touch();});
  mode.addEventListener('change',()=>{const a=cur();if(a)a.mode=mode.value;touch();});
  const row=el('li',{class:'nb-alg'+(cur()?' on':''),'data-allergen':code},sw,el('span',{class:'nb-alg-name'},ALLERGEN[code]),el('label',{class:'nb-select nb-mode-wrap'},mode,icon('chevronDown',{size:14,cls:'nb-select-ic'})));
  return row;
 };
 // Cuisines she likes (free text) and the ingredients she dislikes, as removable tokens.
 const tokens=(list,label,name,remove)=>el('div',{class:'nb-tokens','data-field':name},list().length?list().map(v=>el('span',{class:'nb-token','data-token':v},label(v),
  el('button',{type:'button',class:'nb-token-x','aria-label':'Remove '+label(v),onclick:e=>{remove(v);e.currentTarget.parentElement.remove();touch();}},icon('close',{size:12})))):el('span',{class:'nb-none'},'None'));
 const cuisineBox=tokens(()=>draft.likes.cuisines,x=>x,'cuisines',v=>{draft.likes.cuisines=draft.likes.cuisines.filter(x=>x!==v);});
 const cuisineIn=el('input',{type:'text',class:'nb-input nb-input-sm','data-field':'add-cuisine',maxlength:'80',placeholder:'Add a cuisine, e.g. Thai','aria-label':'Add a liked cuisine'});
 const addCuisine=()=>{const v=cuisineIn.value.trim();if(!v||draft.likes.cuisines.includes(v))return;draft.likes.cuisines=[...draft.likes.cuisines,v];
  cuisineBox.querySelector('.nb-none')?.remove();cuisineBox.append(el('span',{class:'nb-token','data-token':v},v,el('button',{type:'button',class:'nb-token-x','aria-label':'Remove '+v,
   onclick:e=>{draft.likes.cuisines=draft.likes.cuisines.filter(x=>x!==v);e.currentTarget.parentElement.remove();touch();}},icon('close',{size:12}))));cuisineIn.value='';touch();};
 cuisineIn.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addCuisine();}});
 const dislikeBox=tokens(()=>draft.dislikes.ingredients,id=>ingredientName.get(id)||id,'dislikes-ingredients',v=>{draft.dislikes.ingredients=draft.dislikes.ingredients.filter(x=>x!==v);});
 const dislikeIn=el('select',{'data-field':'add-dislike','aria-label':'Add a disliked ingredient'},el('option',{value:''},'Choose an ingredient'),r.ingredients.map(i=>el('option',{value:i.ingredient_id},i.name)));
 const addDislike=()=>{const v=dislikeIn.value;if(!v||draft.dislikes.ingredients.includes(v))return;draft.dislikes.ingredients=[...draft.dislikes.ingredients,v];
  dislikeBox.querySelector('.nb-none')?.remove();dislikeBox.append(el('span',{class:'nb-token','data-token':v},ingredientName.get(v),el('button',{type:'button',class:'nb-token-x','aria-label':'Remove '+ingredientName.get(v),
   onclick:e=>{draft.dislikes.ingredients=draft.dislikes.ingredients.filter(x=>x!==v);e.currentTarget.parentElement.remove();touch();}},icon('close',{size:12}))));dislikeIn.value='';touch();};
 const tolerance=el('input',{type:'number',class:'nb-input nb-input-sm nb-money','data-field':'tolerance',min:'0',max:'50',step:'0.25',value:(p.overage_tolerance_cents/100).toFixed(2),'aria-label':'Overage tolerance in dollars'});
 tolerance.addEventListener('input',()=>{const v=Math.round(Number(tolerance.value)*100);draft.overage_tolerance_cents=Number.isFinite(v)?v:draft.overage_tolerance_cents;touch();});
 save.addEventListener('click',act(save,box,async()=>{
  const fields=changed(),patch=Object.fromEntries(fields.map(k=>[k,draft[k]]));
  await write(T+'profile.update',{patch});
  flash={key:'profile',text:'Saved: '+listing(fields.map(k=>FIELD[k]))+'. Lunches already chosen are not changed; Week flags any that conflict with your profile.'};
  delete SHELL.frame.dataset.dirty;await refresh();}));
 const section=(title,note,...body)=>el('section',{class:'nb-card nb-psec'},el('div',{class:'nb-card-head'},el('h2',{},title)),note?el('p',{class:'nb-note nb-psec-note'},note):null,...body);
 const hist=[...p.history].reverse();
 touch();
 return el('article',{class:'nb-view nb-profileview','data-view':'profile','data-section':'profile'},
  head('Profile',['Your food profile guides the autopilot. Changes apply to picks made after you save; lunches already chosen are flagged, never changed.']),
  flashNote(fl,'profile'),
  el('div',{class:'nb-profilegrid'},
   el('div',{class:'nb-pmain'},
    section('Allergens','Strict also avoids dishes that may contain it (a shared kitchen or ingredient). Contains only avoids dishes that contain it.',
     el('ul',{class:'nb-algrid','data-field':'allergens'},order.map(allergenRow))),
    el('div',{class:'nb-ppair'},
     section('Diets','The autopilot picks only dishes with every diet you choose.',toggles(()=>draft.diets,v=>{draft.diets=v;},tagItems,'diets')),
     section('Likes','Liked tags and cuisines raise a dish in the autopilot’s ranking.',toggles(()=>draft.likes.tags,v=>{draft.likes.tags=v;},tagItems,'likes-tags'),
      el('h3',{class:'nb-subhead'},'Cuisines'),cuisineBox,el('div',{class:'nb-addrow'},cuisineIn,el('button',{type:'button',class:'nb-btn nb-btn-sm','data-action':'add-cuisine',onclick:addCuisine},icon('plus',{size:14}),'Add')))),
    el('div',{class:'nb-ppair'},
     section('Dislikes','The autopilot skips dishes with a disliked ingredient or tag.',el('h3',{class:'nb-subhead first'},'Ingredients'),
      dislikeBox,el('div',{class:'nb-addrow'},el('label',{class:'nb-select wide'},dislikeIn,icon('chevronDown',{size:14,cls:'nb-select-ic'})),
       el('button',{type:'button',class:'nb-btn nb-btn-sm','data-action':'add-dislike',onclick:addDislike},icon('plus',{size:14}),'Add')),
      el('h3',{class:'nb-subhead'},'Tags'),toggles(()=>draft.dislikes.tags,v=>{draft.dislikes.tags=v;},tagItems,'dislikes-tags')),
     section('Autopilot and overage',null,el('h3',{class:'nb-subhead first'},'Autopilot off on'),
      toggles(()=>draft.autopilot_off_weekdays,v=>{draft.autopilot_off_weekdays=v;},WEEKDAY,'weekdays'),
      el('p',{class:'nb-note'},'Those days get a suggestion that is ordered only if you confirm it. Applies to weeks published after you save.'),
      el('h3',{class:'nb-subhead'},'Overage tolerance'),
      el('div',{class:'nb-addrow'},el('span',{class:'nb-unit'},'$'),tolerance,el('span',{class:'nb-note'},'In effect now: '+money(p.effective_tolerance_cents))),
      el('p',{class:'nb-note'},'How far above its subsidy the autopilot may pick. Zero while an amount is due or your company allows no overage.'))),
    el('div',{class:'nb-savebar'},state,box,el('div',{class:'nb-savebar-btns'},discard,save))),
   el('aside',{class:'nb-side'},
    el('section',{class:'nb-card','data-panel':'profile-history'},el('div',{class:'nb-card-head'},el('h2',{},'Changes'),el('span',{class:'nb-note'},plural(hist.length,'change'))),
     hist.length?el('ol',{class:'nb-hist nb-phist'},hist.slice(0,14).map(h=>el('li',{'data-by':h.by},el('strong',{},listing(h.fields.map(f=>FIELD[f]||f)).replace(/^./,c=>c.toUpperCase())),
      el('small',{},when(h.at)+' · by '+(BY[h.by]||h.by))))):el('p',{class:'nb-note'},'No changes yet.')),
    el('section',{class:'nb-card nb-pnow','data-panel':'profile-now'},el('div',{class:'nb-card-head'},el('h2',{},'In effect')),
     el('div',{class:'nb-figs'},fig('Allergens',p.allergens.length?p.allergens.map(a=>ALLERGEN[a.code]+(a.mode==='contains_only'?' (contains only)':'')).join(', '):'None'),
      fig('Diets',p.diets.length?p.diets.map(t=>TAG[t]).join(', '):'None'),fig('Autopilot off',p.autopilot_off_weekdays.length?p.autopilot_off_weekdays.map(d=>(WEEKDAY.find(x=>x[0]===d)||[d,d])[1]).join(', '):'Never'),
      fig('Tolerance',money(p.effective_tolerance_cents)))))));
}

// ---- Ratings and reports: delivered lunches by order with stars and the 14-day window, a report dialog, her reports ----
const REPORT_STATUS={submitted:['Waiting for support','saffron'],remade:['Remade','ink'],refunded:['Refunded','basil'],credited:['Credited','basil'],declined:['Declined','tomato']};
const KIND={missing:'Missing',wrong_item:'Wrong item'},REQUEST={remake:'Remake',refund:'Refund',credit:'Credit'};
async function ratingsView(fl){
 const rl=await call(T+'ratings.list',{}),rp=await call(T+'reports.list',{}),ol=await call(T+'orders.list',{});
 const write=writer(lastSeen().version),orderRow=new Map(ol.orders.map(o=>[o.order_id,o])),groups=new Map();
 const add=(order_id,date,line)=>{if(!groups.has(order_id))groups.set(order_id,{order_id,date,lines:[]});const g=groups.get(order_id);if(!g.lines.some(l=>l.line_id===line.line_id))g.lines.push(line);};
 for(const x of rl.rateable)add(x.order_id,x.date,{line_id:x.line_id,name:x.name,closes_at:x.closes_at,rating:null});
 for(const r of rl.ratings)add(r.order_id,r.date,{line_id:r.line_id,name:r.name,closes_at:r.closes_at,rating:r});
 const reportOf=new Map();for(const r of rp.reports)for(const id of r.line_ids)if(!reportOf.has(id))reportOf.set(id,r);
 const list=[...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.order_id.localeCompare(a.order_id));
 const stars=(line,box)=>el('div',{class:'nb-stars',role:'group','aria-label':'Rate '+line.name,'data-line':line.line_id},[1,2,3,4,5].map(n=>{
  const on=line.rating&&n<=line.rating.stars,b=el('button',{type:'button',class:'nb-star','aria-pressed':String(!!on),'aria-label':n+(n===1?' star':' stars'),'data-stars':String(n)},icon('star',{size:20}));
  b.addEventListener('click',act(b,box,async()=>{const r=await write(T+'ratings.set',{id:line.line_id,stars:n});flash={key:'ratings',text:'Rated '+r.rating.name+' '+n+' of 5. Ratings feed the autopilot; 1 or 2 stars keeps a dish out of its picks.'};await refresh();}));
  return b;}));
 const groupsEl=list.map(g=>{
  const o=orderRow.get(g.order_id),box=alertBox('order-'+g.order_id),rid=o&&o.restaurant_id;
  const report=el('button',{type:'button',class:'nb-btn nb-btn-sm nb-quiet','data-action':'report','data-order':g.order_id},icon('alert',{size:14}),'Report a problem');
  report.addEventListener('click',()=>reportDialog(g.order_id,write).catch(ui.error));
  return el('section',{class:'nb-ogroup'+(route.item===g.order_id?' focus':''),'data-order':g.order_id},
   el('header',{class:'nb-ogroup-head'},el('div',{class:'nb-ogroup-when'},el('strong',{},dayText(g.date)),o&&o.delivered_at?el('small',{},'Delivered '+timeOf(o.delivered_at)):null,o&&o.late?chip('Late','tomato',{'data-field':'late'}):null),
    o?el('span',{class:'nb-orest'},rdot(rid),o.restaurant_name):null,report),
   el('ul',{class:'nb-lines'},g.lines.map(l=>{const rep=reportOf.get(l.line_id),[st,tone]=rep?REPORT_STATUS[rep.status]||[rep.status,'']:[];
    return el('li',{class:'nb-lrow','data-line':l.line_id,'data-rated':String(!!l.rating)},
     el('span',{class:'nb-lrow-name'},el('strong',{},l.name),el('small',{},l.rating?'Your rating, '+when(l.rating.rated_at)+(l.rating.previous_count?' (changed '+plural(l.rating.previous_count,'time')+')':'')+(l.closes_at&&Date.parse(l.closes_at)>Date.parse(rl.as_of)?' · change until '+when(l.closes_at):''):'Rate until '+when(l.closes_at)),
      rep?chip('Reported · '+st,tone,{'data-field':'line-report'}):null),stars(l,box));})),box);
 });
 const reports=rp.reports.map(r=>{const [st,tone]=REPORT_STATUS[r.status]||[r.status,''];
  return el('li',{class:'nb-report','data-report':r.report_id,'data-status':r.status},
   el('div',{class:'nb-report-head'},chip(st,tone,{'data-field':'report-status'}),el('span',{class:'nb-note'},dayText(r.date))),
   el('strong',{},r.dishes.join(' + ')),el('small',{},KIND[r.kind]+' · asked for '+REQUEST[r.request].toLowerCase()+' · '+when(r.submitted_at)+' by '+(BY[r.by]||r.by)),
   r.note?el('small',{class:'nb-report-note'},'“'+r.note+'”'):null,
   r.status!=='submitted'?el('div',{class:'nb-decision','data-field':'decision'},el('span',{},st+(r.amount_cents?' '+money(r.amount_cents):'')+' · '+when(r.decided_at)+' by support'),r.decision_note?el('small',{},'“'+r.decision_note+'”'):null):null);});
 return el('article',{class:'nb-view nb-ratingsview','data-view':'ratings','data-section':'ratings'},
  head('Ratings and reports',['Rate a delivered lunch within 14 days. Report a missing or wrong item until 5:00 PM the next business day; a remake can be asked for until 12:45 PM on the day.']),
  flashNote(fl,'ratings'),
  el('div',{class:'nb-ratingsgrid'},
   el('section',{class:'nb-card nb-delivered','data-panel':'delivered'},el('div',{class:'nb-card-head'},el('h2',{},'Delivered lunches'),el('span',{class:'nb-note'},plural(list.reduce((n,g)=>n+g.lines.length,0),'dish','dishes'))),
    list.length?groupsEl:el('div',{class:'nb-emptystate small'},icon('star',{size:26}),el('h3',{},'Nothing to rate right now'))),
   el('aside',{class:'nb-side'},
    el('section',{class:'nb-card','data-panel':'credit'},el('div',{class:'nb-card-head'},el('h2',{},'Report credit')),
     el('div',{class:'nb-big'},el('strong',{class:'nb-num','data-field':'credit'},money(ACCOUNT.credit_cents)),el('span',{},'pays your next personal charge first'))),
    el('section',{class:'nb-card','data-panel':'reports'},el('div',{class:'nb-card-head'},el('h2',{},'Your reports'),el('span',{class:'nb-note'},plural(rp.reports.length,'report'))),
     rp.reports.length?el('ul',{class:'nb-reports'},reports):el('p',{class:'nb-note'},'No reports yet.')))));
}
async function reportDialog(orderId,write){
 const o=(await call(T+'orders.get',{id:orderId})).order,box=alertBox('report');
 const radios=(name,items,value)=>el('div',{class:'nb-radios',role:'radiogroup','aria-label':name},items.map(([v,l,hint])=>el('label',{class:'nb-radio'},
  el('input',{type:'radio',name,value:v,checked:v===value,'data-field':name+'-'+v}),el('span',{},l,hint?el('small',{},hint):null))));
 const lines=el('div',{class:'nb-checks'},o.lines.map(l=>el('label',{class:'nb-check','data-line':l.line_id},el('input',{type:'checkbox',value:l.line_id,checked:o.lines.length===1,'data-field':'report-line'}),
  el('span',{},l.name,l.report_id?el('small',{},'already reported'):null),el('strong',{class:'nb-num'},money(l.price_cents)))));
 const note=el('textarea',{class:'nb-input','data-field':'report-note',rows:'2',maxlength:'1000',placeholder:'What happened? (optional)','aria-label':'Note (optional)'});
 const send=el('button',{type:'button',class:'nb-btn nb-primary','data-action':'send-report'},'Send report');
 const dlg=modal({title:'Report a problem: '+dayText(o.date)+', '+o.restaurant.name,name:'report',
  body:[el('p',{class:'nb-note'},'Open until '+when(o.report_closes_at)+'. A remake can be asked for until '+when(o.remake_until)+'.'),
   el('fieldset',{class:'nb-fset'},el('legend',{},'Which dishes'),lines),
   el('fieldset',{class:'nb-fset'},el('legend',{},'What went wrong'),radios('kind',[['missing','Missing'],['wrong_item','Wrong item']],'missing')),
   el('fieldset',{class:'nb-fset'},el('legend',{},'What you ask for'),radios('request',[['credit','Credit','toward your next personal charge'],['refund','Refund','to your card, up to what you paid'],['remake','Remake','until '+timeOf(o.remake_until)]],'credit')),
   note,box],
  actions:[el('button',{type:'button',class:'nb-btn','data-action':'cancel',onclick:()=>dlg.close()},'Cancel'),send]});
 const pickd=name=>dlg.querySelector('input[name='+name+']:checked').value;
 send.addEventListener('click',act(send,box,async()=>{
  const line_ids=[...dlg.querySelectorAll('[data-field=report-line]:checked')].map(x=>x.value);
  const r=await write(T+'orders.report',{id:o.order_id,line_ids,kind:pickd('kind'),request:pickd('request'),...(note.value.trim()?{note:note.value.trim()}:{})});
  dlg.close();flash={key:'ratings',text:'Report sent: '+r.report.dishes.join(' + ')+', '+KIND[r.report.kind].toLowerCase()+', asking for '+REQUEST[r.report.request].toLowerCase()+'. Support’s decision will show here.'};await refresh();},
  {invalid_lines:'Choose at least one dish of this order to report.'}));
}

// ---- the router: one page per route; reload, back/forward and a direct visit render the same page from the tools ----
const VIEWS={week:weekView,menu:menuView,orders:ordersView,profile:profileView,ratings:ratingsView};
const setAccount=r=>{ACCOUNT=r.account;if(SHELL)SHELL.setAccount(r.account,r.as_of);};
async function render({keepScroll=false}={}){
 const r=route,ticket=++viewTicket,fl=flash,frame=SHELL.frame;
 busyOn();frame.dataset.page=r.page;frame.dataset.state='loading';frame.inert=true;SHELL.setCurrent(r.page);
 let nodes;
 try{const a=await call(T+'account.get',{});if(ticket===viewTicket)setAccount(a);nodes=await VIEWS[r.page](fl);}
 catch(e){bug(e);nodes=el('article',{class:'nb-view','data-view':'error','data-code':codeOf(e)},head('This page could not be opened'),
  el('section',{class:'nb-card nb-emptystate'},icon('alert',{size:30}),el('h3',{role:'alert'},say(e)),el('a',{class:'nb-btn',href:'#page=week'},'Back to Week')));}
 try{
  if(ticket!==viewTicket)return;
  if(flash===fl)flash=null;
  frame.replaceChildren(nodes);delete frame.dataset.dirty;
  const h=frame.querySelector('h1');document.title=(h?h.textContent+' · ':'')+'Nomnibus';
  rendered=lastSeen();frame.dataset.state='ready';frame.inert=false;
  if(!keepScroll)window.scrollTo(0,0);
 }finally{busyOff();}
}
function onRoute(){closePopups();const r=parse(location.hash);if(hashOf(r)!==hashOf(route)){route=r;render().catch(ui.error);}}
// One state: the page reads again when the window regains focus, if Nomnibus changed meanwhile, unless a form holds unsaved edits,
// a write is in flight, a conflict is shown, or a dialog is open (the form keeps its opened version and request ID).
const held=()=>busy||!!document.querySelector('dialog[open]')||SHELL.frame.dataset.dirty==='1'||!!SHELL.frame.querySelector('.nb-alert.conflict');
let checking=false;
async function onFocus(e){
 if(e&&e.type==='visibilitychange'&&document.visibilityState!=='visible')return;
 if(checking||held())return;
 checking=true;busyOn();
 try{const a=await call(T+'account.get',{});if((!sameVersion(a.version,rendered.version)||a.as_of!==rendered.as_of)&&!held())await render({keepScroll:true});}
 catch{}finally{checking=false;busyOff();}
}

// ---- boot ----
busyOn();
try{
 await connect();
 if(!has(T+'account.get'))throw Object.assign(Error('no tools'),{code:'permission_denied'});
 const first=await call(T+'account.get',{});
 ACCOUNT=first.account;
 SHELL=buildShell({account:first});
 app.replaceChildren(SHELL.root);
 route=parse(location.hash);history.replaceState(null,'','#'+hashOf(route));
 addEventListener('hashchange',onRoute);addEventListener('popstate',onRoute);
 addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
 const closePops=except=>{for(const p of document.querySelectorAll('.nb-pop:not([hidden])'))if(!except||!p.parentElement.contains(except)){p.hidden=true;const b=p.parentElement.querySelector('[aria-expanded]');if(b)b.setAttribute('aria-expanded','false');}};
 document.addEventListener('click',e=>closePops(e.target));
 // Escape closes a popover, else the dish drawer (when no dialog is open).
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(document.querySelector('.nb-pop:not([hidden])')){closePops(null);return;}
  const b=document.querySelector('.nb-drawer .nb-backdrop');if(b&&!document.querySelector('dialog[open]'))b.click();});
 const markDirty=e=>{if(e.target.matches('input,textarea,select')&&!e.target.closest('[data-filter]'))SHELL.frame.dataset.dirty='1';};
 SHELL.frame.addEventListener('input',markDirty);
 // A link to the page already shown reads it again, so no control is a silent no-op.
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#page="]');if(a&&!e.defaultPrevented&&a.getAttribute('href')==='#'+hashOf(route)){e.preventDefault();if(!held())render().catch(ui.error);}});
 await render();
}catch(e){
 bug(e);
 app.replaceChildren(el('div',{class:'nb-boot-error',role:'alert','data-code':codeOf(e)},el('h1',{},'Nomnibus'),el('p',{},say(e))));
}finally{busyOff();}

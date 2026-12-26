import {connect, call as callTool, has, lastSeen, sameVersion, el, svg, textBlock, download, zoneName, parts as zoneParts, ymdOf, wallOf, hours, dateOf, dayText, addDays, DAY,
  dayHeading, zoned as zonedAt, meetingNumber, plural, minutes, initials, say, codeOf, WEEKDAYS, MONTHS, offsetAt, gmt, zoneLabel, wallCandidates} from '/src/kit.js';
import {buildShell, crumbs, pageHead, tabs, toolbar, modal} from '/src/shell.js';
import {icon} from '/src/icons.js';
// Quorumble: App-owned pages on the shared Web Host over the fixed Agent MCP connection, in Quorumble's own shell (top bar,
// left navigation, main frame). Every control calls the same quorumble.* tools an agent would, under the same policy, and every
// value shown comes from those tools' results: facts only, never verdicts. The eight pages: Meetings (Upcoming, Previous), Meeting
// detail, Schedule and edit, Recording detail, Previous meeting, Recordings (Cloud recordings, Shared with me, Trash), Summaries and
// Settings.
const T='quorumble.';
const PAGES=['meetings','meeting','schedule','recording','history','recordings','summary','settings'];
// Routes live in the fragment (#page=meeting&item=mtg-…), in this key order; defaults are left out. item also accepts id=, and an
// occurrence ID names its meeting.
const KEYS=['item','occurrence','tab','role','from','to','cancelled','q','p','t','back'];
const DEFAULTS={meetings:{tab:'upcoming',role:'all'},recordings:{tab:'mine'},recording:{tab:'transcript'},settings:{tab:'meeting'}};
const OCC=/\.\d{8}T\d{6}Z$/;
function parse(hash){
 const p=new URLSearchParams(String(hash||'').replace(/^#/,'')),r={page:PAGES.includes(p.get('page'))?p.get('page'):'meetings'};
 for(const k of KEYS)if(p.get(k))r[k]=p.get(k);
 if(!r.item&&p.get('id'))r.item=p.get('id');
 if(r.item&&OCC.test(r.item)){r.occurrence=r.occurrence||r.item;r.item=r.item.replace(OCC,'');}
 return r;
}
function hashOf(r){
 const d=DEFAULTS[r.page]||{},out=[['page',r.page]];
 for(const k of KEYS)if(r[k]!=null&&r[k]!==''&&d[k]!==r[k])out.push([k,r[k]]);
 return new URLSearchParams(out).toString();
}

// ---- state: the account and clock from the last reads; nothing about records is kept between renders ----
let route=parse(location.hash),ACCOUNT=null,ASOF=null,TZ='America/Chicago',SHELL=null,flash=null,focusNext=null,viewTicket=0,busy=false,pending=0,rendered={version:null,as_of:null};
const app=document.getElementById('app');
const busyOn=()=>{pending++;app.setAttribute('aria-busy','true');};
const busyOff=()=>{pending=Math.max(0,pending-1);if(!pending)app.setAttribute('aria-busy','false');};
// Every tool call holds the page busy until its answer arrives, also a read inside a click handler, so aria-busy=false means nothing is in flight.
const call=async(name,args)=>{busyOn();try{return await callTool(name,args);}finally{busyOff();}};
const setAccount=r=>{ACCOUNT=r.account;ASOF=r.as_of;TZ=r.account.user.time_zone;if(SHELL)SHELL.setAccount(r.account);};
const now=()=>lastSeen().as_of||ASOF;
const ui={call,has,refresh:()=>refresh(),error:e=>SHELL.toast(say(e),{tone:'error',code:codeOf(e)}),get aux(){return {account:ACCOUNT,as_of:ASOF};}};
// A route change closes whatever the last page left open (a dialog, the account menu, the search list), so nothing acts for a page no
// longer shown.
function closePopups(){for(const d of document.querySelectorAll('dialog[open]'))d.close();if(SHELL)SHELL.closePopups();}
function navigate(r,{replace=false}={}){
 const h='#'+hashOf(r);route=parse(h);closePopups();
 if(location.hash!==h)history[replace?'replaceState':'pushState'](null,'',h);
 return render({keepScroll:replace});
}
const go=(_ui,r,opts)=>navigate(r,opts);
// Where a page was opened from rides in its route (back=<that page's hash>), so breadcrumbs and Cancel return there after a reload or
// on a direct visit. It is one level deep: the origin's own back is dropped, and a link back to the origin reuses it, so hops between
// a recording and its meeting never grow the address. A link leaves it out when it is the page's usual origin.
const USUAL={meeting:()=>'page=meetings',recording:()=>'page=recordings',history:()=>'page=meetings&tab=previous',summary:()=>'page=summary',
 schedule:r=>r.item?hashOf({page:'meeting',item:r.item,occurrence:r.occurrence||''}):'page=meetings'};
const originOf=r=>r&&r.back?{...parse('#'+r.back),back:''}:null;
const fromHere=target=>{
 const o=originOf(route);
 if(o&&o.page===target.page&&(o.item||'')===(target.item||'')&&(o.occurrence||'')===(target.occurrence||''))return o;
 const here=hashOf({...route,back:''}),usual=USUAL[target.page]?USUAL[target.page](target):'';
 return here===usual?target:{...target,back:here};
};
const hrefFromHere=target=>'#'+hashOf(fromHere(target));
// The breadcrumb path: the list a page opens from, or its one origin with that origin's list in front (Edit → Manage <topic> → Meetings).
const isTop=r=>['meetings','recordings','settings'].includes(r.page)||(r.page==='summary'&&!r.item);
const usualOf=r=>parse('#'+(USUAL[r.page]?USUAL[r.page](r):'page=meetings'));
function originChain(r){
 const out=[originOf(r)||usualOf(r)];
 for(let n=0;n<2&&!isTop(out[0]);n++)out.unshift(usualOf(out[0]));
 return out;
}
const PAGE_LABEL={meeting:'Meeting',recording:'Recording',history:'Previous meeting',summary:'Summary',schedule:'Schedule'};
const SUBTAB={recordings:{shared:'Shared with me',trash:'Trash'},meetings:{previous:'Previous meetings'},settings:{recording:'Recording'}};
const TOP_LABEL={meetings:'Meetings',recordings:'Recordings',settings:'Settings'};
// current is the page's own crumb (its topic). When the page was opened from another page about the same meeting (a recording from its
// previous meeting, a summary from its recording), that origin carries the topic and the page's own crumb names its kind:
// Meetings › Previous meetings › Studio weekly › Recording. labels name an origin explicitly (Manage <topic> for the form).
function trailOf(r,current,labels={}){
 const items=[],chain=originChain(r),o=originOf(r),sameMeeting=o&&!isTop(o)&&!labels[o.page]&&PAGE_LABEL[r.page]&&r.page!=='schedule';
 for(const c of chain){
  const h='#'+hashOf(c);
  if(TOP_LABEL[c.page]){
   const sub=SUBTAB[c.page]&&SUBTAB[c.page][c.tab];
   items.push([TOP_LABEL[c.page],sub?'#page='+c.page:h,{'data-crumb':c.page}]);
   if(sub)items.push([sub,h,{'data-crumb':c.tab}]);
  }
  else if(c.page==='summary'&&!c.item)items.push(['Summaries',h,{'data-crumb':'summaries'}]);
  else items.push([labels[c.page]||(sameMeeting&&c===chain[chain.length-1]?current[0][0]:PAGE_LABEL[c.page])||'Back',h,{'data-crumb':c.page}]);
 }
 return crumbs([...items,...(sameMeeting?[[PAGE_LABEL[r.page]]]:current)]);
}
// A detail page without its item shows the list it opens from; render() replaces the address first, so the page shown, the frame's
// data-page and the navigation agree.
const LIST_OF={meeting:{page:'meetings'},recording:{page:'recordings'},history:{page:'meetings',tab:'previous'}};
// The navigation item a detail page sits under: the list its breadcrumb starts from (a meeting opened from its recording sits
// under Recordings), else its own.
const sectionOf=(r,own)=>{const top=originChain(r)[0].page;return ['meetings','recordings','summary','settings'].includes(top)?top:own;};
// The page a Cancel or Done returns to: where the route came from, else its usual origin.
const returnOf=r=>{const c=originChain(r);return c[c.length-1];};
// A re-read after a write stays busy from the write's answer to the new page, so nothing can act on the old page in between.
async function refresh(){busyOn();try{const r=await call(T+'account.get',{});await render({keepScroll:true,account:r});}finally{busyOff();}}

// ---- formatting (her time zone or the meeting's, never the browser's) ----
const LONG_DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],LONG_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const when=(iso,zone=TZ)=>iso?dateOf(iso,zone)+', '+hours(iso,null,zone)+' '+zoneName(zone):'—';
const longDay=(iso,zone=TZ)=>{const p=zoneParts(iso,zone);return LONG_DAYS[p.weekday]+', '+LONG_MONTHS[p.month-1]+' '+p.day+', '+p.year;};
const shortDay=(iso,zone=TZ)=>iso?dateOf(iso,zone):'—';
const compactDay=(iso,zone=TZ)=>{if(!iso)return '—';const p=zoneParts(iso,zone);return MONTHS[p.month-1]+' '+p.day+', '+p.year;};
const wall=(iso,zone=TZ)=>wallOf(iso,zone);
const ymdIn=(iso,zone=TZ)=>ymdOf(iso,zone);
const zoned=(local,zone=TZ)=>zonedAt(local,zone);
const endOf=x=>new Date(Date.parse(x.start)+x.duration_min*6e4).toISOString();
// Two clocks: the meeting's zone, then hers.
function clocks(start,end,zone,{date=false}={}){
 const dated=date||(zone&&ymdIn(start,zone)!==ymdIn(start,TZ));
 const show=(z,mine)=>el('span',{class:'qb-clock'+(mine?' mine':''),'data-zone':z},el('span',{},(dated?dateOf(start,z,false)+', ':'')+hours(start,end,z)+' '+zoneName(z)),
  mine?el('span',{class:'qb-you'},'(your time)'):null);
 return el('span',{class:'qb-clocks'},...(zone&&zone!==TZ?[show(zone,false),el('span',{class:'qb-sep','aria-hidden':'true'},'·'),show(TZ,true)]:[show(TZ,true)]));
}
// One clock in a table cell: the time only (with the date where the two zones' dates differ); the column heading names the zone.
const clockCell=(start,end,z,other,mine)=>el('span',{class:'qb-clock'+(mine?' mine':''),'data-zone':z},(ymdIn(start,z)!==ymdIn(start,other)?dateOf(start,z,false)+', ':'')+hours(start,end,z));
const num=meetingNumber;
const size=b=>b>=1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB';
// Durations: text says "1 h 29 min" or "24 min 48 s" (no zero parts); tables and badges use the clock style of clockText (1:29:00, 24:48).
const dur=s=>{if(s==null)return '—';const p=[Math.floor(s/3600)+' h',Math.floor(s%3600/60)+' min',s%60+' s'].filter(x=>!/^0 /.test(x));return p.length?p.join(' '):'0 s';};
const stamp=ms=>{const s=Math.floor(ms/1000);return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,'0')).join(':');};
const ver=v=>v?v.epoch+':'+v.revision:'';
const bytesOf=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const emails=v=>String(v||'').split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean);
const EMAIL_RE=/^[^@\s]+@[^@\s]+$/; // the email pattern of the tools' input schema
const sameList=(a,b)=>JSON.stringify(a.map(x=>x.toLowerCase()))===JSON.stringify(b.map(x=>x.toLowerCase()));
const listing=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
// Tags: ink by default; sage, amber and brick only for states a tool returns.
const chip=(text,tone='')=>el('span',{class:'tag'+(tone?' '+tone:'')},text);
const STATUS={scheduled:'Scheduled',moved:'Moved',cancelled:'Cancelled',held:'Held',ended:'Ended',upcoming:'Upcoming'};
const statusTag=s=>chip(STATUS[s]||s,{cancelled:'brick',held:'sage',moved:''}[s]??'line');
const EMAIL={invitation:'Invitation',update:'Update',cancellation:'Cancellation'};
const STATE={processing:'Processing',available:'Available',failed:'Failed',trash:'In trash',deleted:'Deleted'};
const STATE_TONE={processing:'amber',available:'sage',failed:'brick',trash:'amber',deleted:'line'};
const TX={ready:'Ready',not_enabled:'No transcript: transcription was off when the meeting started',processing:'No transcript yet: the recording is still processing',pending:'No transcript yet: it is still being prepared',failed:'No transcript: the recording failed',deleted:'No transcript: the recording was deleted'};
const FILE={shared_screen_with_speaker_view:'Shared screen with speaker view',audio_only:'Audio only'};
const SETTINGS=['waiting_room','who_can_join','join_before_host','auto_recording','transcript','summary','summary_recipients','save_chat'];
const LABEL={topic:'topic',agenda:'description',start_local:'time',start:'time',duration_min:'duration',passcode:'passcode',alternative_hosts:'alternative hosts',invitees:'invitees',
 waiting_room:'waiting room',who_can_join:'who can join',join_before_host:'join before host',auto_recording:'recording',transcript:'transcript',summary:'summary',summary_recipients:'summary recipients',save_chat:'chat saving'};
const ZONES=(()=>{try{return Intl.supportedValuesOf('timeZone');}catch{return ['America/Chicago','America/Los_Angeles','America/Toronto','Europe/Lisbon','Asia/Singapore'];}})();
const alertBox=name=>el('p',{role:'alert',class:'form-error','data-alert':name});
const clear=box=>{box.replaceChildren();delete box.dataset.code;};
const flashNote=(fl,key)=>fl&&fl.key===key?el('div',{class:'notice ok',role:'status','data-flash':key},fl.text,...(fl.extra||[])):null;
const person=(name,email)=>el('span',{class:'qb-person'},name||email,name&&email&&name!==email?el('small',{},email):null);
// A refusal keeps its code in data-code and is worded for her (`words` names the page's own object where the shared wording would
// not); a stale version is a conflict (nothing was overwritten); a lost answer can be retried unchanged. Core's version covers the
// whole account, so a conflict says that something in Quorumble changed.
function fail(box,_ui,e,_what,{onRefresh=null,words=null}={}){
 clear(box);box.dataset.code=codeOf(e);
 if(codeOf(e)==='stale_version'){box.append(el('strong',{},'Not saved. '),say(e)+' ',
  el('button',{type:'button',class:'link','data-action':'refresh',onclick:()=>(onRefresh||refresh)().catch(ui.error)},'Refresh'),' to see the current version, then make your change again.');return;}
 box.append(words&&words[codeOf(e)]||say(e));
}
// A refusal is brought into view below the top bar (its scroll margin, in /style.css), with the whole form row it sits in, and takes
// the focus, wherever it is: a row of the form, above a list, in a dialog. Every refusal a control causes goes through here.
const reveal=box=>{box.tabIndex=-1;(box.closest('.qb-frow')||box).scrollIntoView({block:'nearest'});box.focus({preventScroll:true});};
const failed=(box,_ui,e,what,opts)=>{fail(box,ui,e,what,opts);reveal(box);};
// One form: writes carry the version read when the form opened, and an unchanged retry reuses its request ID.
function writer(version){
 let sent=null;
 return async(_ui,name,args)=>{
  if(busy)throw Object.assign(Error('busy'),{code:'busy'});
  const payload={...args,expected_version:version},sig=name+JSON.stringify(payload);
  if(!sent||sent.sig!==sig)sent={sig,id:'web-'+crypto.randomUUID()};
  payload.request_id=sent.id;busy=true;busyOn();
  try{const r=await call(name,payload);sent=null;return r;}finally{busy=false;busyOff();}
 };
}

// ---- Meetings: Upcoming and Previous, rows under day headers in her zone ----
const ROLES=[['all','All meetings'],['host','Hosting'],['alternative_host','Alternative host'],['invitee','Invited']];
const HROLES=[['all','All meetings'],['hosted','Hosted'],['attended','Attended']];
const pick=(list,v)=>list.some(([x])=>x===v)?v:'all';
const ROLE_BADGE={host:['Host','host'],alternative_host:['Alternative host','alt'],invitee:['Invited','invited']};
const ROW_STATUS={moved:['Moved','amber'],cancelled:['Cancelled','brick'],held:['Held','sage'],ended:['Ended','line']};
async function meetingsView(_ui,fl){
 const tab=route.tab==='previous'?'previous':'upcoming';
 const section=tab==='upcoming'?await upcomingSection():await previousSection();
 return el('article',{class:'qb-view','data-view':'meetings','data-tab':tab},flashNote(fl,'meetings'),pageHead('Meetings'),
  tabs('Meetings',[['upcoming','Upcoming','#page=meetings'],['previous','Previous','#page=meetings&tab=previous']],tab),section);
}
const scheduleButton=()=>has(T+'meetings.create')?el('a',{class:'qb-btn qb-primary',href:hrefFromHere({page:'schedule'}),'data-action':'schedule'},icon('plus',{size:18}),'Schedule a meeting'):null;
function filterSelect(name,label,options,value,change){
 return el('label',{class:'qb-select'},el('span',{class:'qb-select-label'},label),
  el('select',{'data-filter':name,onchange:e=>change(e.target.value)},options.map(([v,l])=>el('option',{value:v,selected:v===value},l))),icon('chevronDown',{size:16,cls:'qb-select-ic'}));
}
// The date-range field: two dates in her zone, applied together.
function dateRange(from,to,apply,{min=null}={}){
 const f=el('input',{type:'date','data-field':'from',value:from,min,'aria-label':'Start date'}),t=el('input',{type:'date','data-field':'to',value:to,min,'aria-label':'End date'});
 const run=()=>apply(f.value||from,t.value||to);
 for(const x of [f,t])x.addEventListener('keydown',e=>{if(e.key==='Enter')run();});
 return el('div',{class:'qb-range',role:'group','aria-label':'Date range'},f,el('span',{class:'qb-range-sep','aria-hidden':'true'},'–'),t,
  el('button',{type:'button',class:'qb-btn qb-range-apply','data-action':'show-range',onclick:run},'Apply'));
}
const queryChip=(q,clearIt)=>q?el('span',{class:'qb-chip','data-query':q},'Topic or host: “'+q+'”',
 el('button',{type:'button',class:'qb-chip-x','aria-label':'Clear the search','data-action':'clear-query',onclick:clearIt},icon('close',{size:14}))):null;
// A date in the address that is not a calendar day is left out (the default range applies), and the page says so under the date
// fields, with the tabs and filters kept. The App never sees it, so the code is the page's own: invalid_date.
const badDays=r=>[r.from,r.to].filter(x=>x&&!DAY.test(x));
const badDateAlert=r=>{const b=badDays(r);return b.length?el('p',{class:'qb-inline-alert form-error',role:'alert','data-alert':'range','data-code':'invalid_date'},icon('alert',{size:18}),
 el('span',{},(b.length>1?'“'+b.join('” and “')+'” are not dates':'“'+b[0]+'” is not a date')+', so the usual range is shown. Choose the dates above.')):null;};
// A range the App refuses stays on the tab with its filters, worded in her dates.
function rangeAlert(e,from,to,maxDays){
 const text=from>to?'The range ends on '+dayText(to)+', before it starts on '+dayText(from)+'. Choose a start date on or before the end date.'
  :maxDays&&addDays(from,maxDays)<=to?'Upcoming shows up to '+maxDays+' days at a time. Choose an end date on or before '+dayText(addDays(from,maxDays-1))+'.':say(e);
 return el('p',{class:'qb-inline-alert',role:'alert','data-alert':'range','data-code':codeOf(e)},icon('alert',{size:18}),el('span',{},text));
}
const byDay=(list,key)=>{const days=[];for(const x of list){const d=ymdIn(x[key]);if(!days.length||days[days.length-1][0]!==d)days.push([d,[]]);days[days.length-1][1].push(x);}return days;};
function dayHead(d,today){const h=dayHeading(d,today);return el('h3',{class:'qb-day','data-day':d},el('span',{class:'qb-day-label'},h.label),h.date?el('span',{class:'qb-day-date'},h.date):null);}
const panelHead=(count,note)=>el('div',{class:'qb-panelhead'},el('strong',{'data-count':''},count),el('span',{},note));
const emptyList=(title,text)=>el('div',{class:'qb-panel qb-panel-empty'},el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon('empty',{size:34})),el('h3',{},title),el('p',{},text)));
const iconButton=(ic,label,action,run,{tone='',name='',...extra}={})=>el('button',{type:'button',class:'qb-icon-btn'+(tone?' '+tone:''),'data-action':action,'aria-label':label+(name?': '+name:''),title:label,...extra,onclick:run},icon(ic,{size:18}));
const iconLink=(ic,label,r,action,{name='',...extra}={})=>el('a',{class:'qb-icon-btn',href:hrefFromHere(r),'data-action':action,'aria-label':label+(name?': '+name:''),title:label,...extra},icon(ic,{size:18}));
const slot=()=>el('span',{class:'qb-icon-slot','aria-hidden':'true'});
async function upcomingSection(){
 const r=route,role=pick(ROLES,r.role),cancelled=r.cancelled==='1',q=(r.q||'').trim(),today=ymdIn(now());
 const custom=DAY.test(r.from||'')||DAY.test(r.to||''),from=DAY.test(r.from||'')&&r.from>today?r.from:today,to=DAY.test(r.to||'')?r.to:addDays(from,30);
 const args={role,...(cancelled?{include_cancelled:true}:{}),...(q?{query:q}:{})};
 // Without dates the App's own default applies (now to 30 days ahead); a start of today (or earlier) starts now.
 if(custom){args.from=from>today?zoned(from+'T00:00'):now();args.to=zoned(addDays(to,1)+'T00:00');}
 let res=null,refused=null;
 try{res=await call(T+'meetings.list',args);}catch(e){if(e.code!=='invalid_time')throw e;refused=e;}
 const shownFrom=res&&!custom?ymdIn(res.from):from,shownTo=res&&!custom?ymdIn(res.to):to;
 const set=v=>navigate({page:'meetings',role,cancelled:cancelled?'1':'',from:custom?from:'',to:custom?to:'',q,...v});
 const bar=toolbar([dateRange(shownFrom,shownTo,(f,t)=>set({from:f,to:t}),{min:today}),filterSelect('role','Role',ROLES,role,v=>set({role:v})),
   el('label',{class:'qb-checkbox'},el('input',{type:'checkbox','data-filter':'cancelled',checked:cancelled,onchange:e=>set({cancelled:e.target.checked?'1':''})}),'Show cancelled'),
   queryChip(q,()=>set({q:''}))],[scheduleButton()]);
 const day=res?ymdIn(res.as_of):today;
 let body=null;
 if(res&&res.meetings.length){
  const list=el('div',{class:'qb-mlist'});
  for(const [d,rows] of byDay(res.meetings,'start')){list.append(dayHead(d,day));for(const m of rows)list.append(upcomingRow(m));}
  body=el('div',{class:'qb-panel'},panelHead(plural(res.meetings.length,'meeting'),'Times in '+zoneName(TZ)+', your time zone'),list);
 }else if(res)body=emptyList(q?'No meetings match “'+q+'”':'No upcoming meetings',q?'Try another topic or host name, or clear the search.':
  'Nothing is scheduled '+(role==='all'?'':'for this role ')+'between '+dayText(shownFrom,false)+' and '+dayText(shownTo,false)+'. Meetings you schedule or are invited to appear here.');
 return el('section',{class:'qb-listsec','data-list':'upcoming','data-role':role,'data-as-of':res?res.as_of:'','data-from':res?res.from:'','data-to':res?res.to:''},
  bar,badDateAlert(r),refused?rangeAlert(refused,from,to,92):null,body);
}
// The meeting zone's clock under hers, with its weekday when the date differs there.
function altClock(start,end,zone){
 const p=zoneParts(start,zone),day=ymdIn(start,zone)!==ymdIn(start,TZ)?WEEKDAYS[p.weekday]+' ':'';
 return el('span',{class:'qb-time-alt','data-zone':zone},day+hours(start,end,zone)+' '+zoneName(zone));
}
function upcomingRow(m){
 const mine=m.role==='host',open=m.status==='scheduled'||m.status==='moved',st=ROW_STATUS[m.status],b=ROLE_BADGE[m.role],name=m.topic+', '+dateOf(m.start,TZ,false);
 const meta=['Meeting ID '+num(m.number)];
 if(m.kind==='series')meta.push('Series');
 if(!mine)meta.push('Hosted by '+m.host_name);
 return el('div',{class:'qb-mrow','data-row':m.occurrence_id||m.meeting_id,'data-meeting':m.meeting_id,'data-role':m.role,'data-status':m.status,'data-start':m.start,'data-sequence':String(m.sequence)},
  el('div',{class:'qb-time'},el('span',{class:'qb-time-main'},hours(m.start,m.end,TZ)),m.time_zone!==TZ?altClock(m.start,m.end,m.time_zone):null),
  el('div',{class:'qb-what'},el('div',{class:'qb-topic-line'},el('a',{class:'qb-topic',href:hrefFromHere({page:'meeting',item:m.meeting_id,occurrence:m.occurrence_id||''}),'data-action':'open-meeting'},m.topic),
   st?el('span',{class:'tag '+st[1],'data-status-tag':m.status},st[0]):null),el('span',{class:'qb-meta'},meta.join(' · '))),
  el('div',{class:'qb-row-end'},el('span',{class:'tag qb-role '+b[1],'data-badge':m.role},b[0]),
   el('div',{class:'qb-acts'},
    m.status!=='cancelled'&&has(T+'meetings.invitation')?iconButton('copy','Copy invitation','copy-invitation',()=>copyInvitation(m),{name}):slot(),
    mine&&open&&has(T+'meetings.update')?iconLink('edit','Edit',{page:'schedule',item:m.meeting_id,occurrence:m.occurrence_id||''},'edit',{name}):slot(),
    mine&&open&&has(T+'meetings.cancel')?iconButton('trash','Delete','delete',()=>deleteDialog({meetingId:m.meeting_id,occurrenceId:m.occurrence_id,onDone:listDeleted}),{tone:'danger',name}):slot())));
}
async function previousSection(){
 const r=route,today=ymdIn(now()),to=DAY.test(r.to||'')?r.to:today,from=DAY.test(r.from||'')?r.from:addDays(to,-30),role=pick(HROLES,r.role),q=(r.q||'').trim();
 const args={role,from:zoned(from+'T00:00'),to:zoned(addDays(to,1)+'T00:00'),...(q?{query:q}:{})};
 let res=null,refused=null,joins=null;
 try{[res,joins]=await Promise.all([call(T+'history.list',args),from<=to?previousJoins(args.from,args.to):null]);}catch(e){if(e.code!=='invalid_time')throw e;refused=e;}
 const set=v=>navigate({page:'meetings',tab:'previous',role,from,to,q,...v});
 const bar=toolbar([dateRange(from,to,(f,t)=>set({from:f,to:t})),filterSelect('role','Role',HROLES,role,v=>set({role:v})),queryChip(q,()=>set({q:''}))],[scheduleButton()]);
 let body=null;
 if(res&&res.instances.length){
  const list=el('div',{class:'qb-mlist'});
  for(const [d,rows] of byDay(res.instances,'actual_start')){list.append(dayHead(d,ymdIn(res.as_of)));for(const i of rows)list.append(previousRow(i,joins));}
  body=el('div',{class:'qb-panel'},panelHead(plural(res.instances.length,'meeting'),'Newest first · times in '+zoneName(TZ)+', your time zone'),list);
 }else if(res)body=emptyList(q?'No previous meetings match “'+q+'”':'No meetings in this range','Choose an earlier start date to see older meetings.');
 return el('section',{class:'qb-listsec','data-list':'previous','data-role':role,'data-from':args.from,'data-to':args.to},bar,badDateAlert(r),refused?rangeAlert(refused,from,to,0):null,body);
}
// history.list rows carry no meeting number, zone or recording state: meetings.list over the same range (at most 92 days per call) gives
// the number and zone, and recordings.list (hers and the trash, the range padded by a day) the state. A failed join leaves them out.
async function previousJoins(fromIso,toIso){
 const DAYMS=864e5,a0=Date.parse(fromIso),b0=Date.parse(toIso),spans=[];
 for(let a=a0;a<b0;a+=92*DAYMS)spans.push([a,Math.min(a+92*DAYMS,b0)]);
 const pad=new Date(b0+DAYMS).toISOString(),recs=has(T+'recordings.list');
 const [lists,mine,trash]=await Promise.all([Promise.all(spans.map(([a,b])=>call(T+'meetings.list',{from:new Date(a).toISOString(),to:new Date(b).toISOString(),include_cancelled:true}).catch(()=>null))),
  recs?call(T+'recordings.list',{scope:'mine',from:fromIso,to:pad}).catch(()=>null):null,recs?call(T+'recordings.list',{scope:'trash',from:fromIso,to:pad}).catch(()=>null):null]);
 const meetings=new Map();for(const l of lists)if(l)for(const m of l.meetings)if(!meetings.has(m.meeting_id))meetings.set(m.meeting_id,m);
 return {meetings,states:mine&&trash?new Map([...mine.recordings,...trash.recordings].map(x=>[x.recording_id,x.state])):null};
}
const REC_LINK={processing:'Processing',failed:'Failed',trash:'In trash',deleted:'Deleted'};
function previousRow(i,joins){
 const hosted=i.role==='host',name=i.topic+', '+dateOf(i.actual_start,TZ,false),m=joins&&joins.meetings.get(i.meeting_id),meta=[];
 if(m)meta.push('Meeting ID '+num(m.number));
 meta.push(hosted?'Hosted by you':'Hosted by '+i.host_name);
 if(hosted&&i.participant_count!=null)meta.push(plural(i.participant_count,'participant'));
 meta.push(minutes(Math.round((Date.parse(i.actual_end)-Date.parse(i.actual_start))/6e4)));
 // Only an available recording gets the play button; another state is named, and its page explains it. The lists carry her own
 // recordings, so the state is joined on meetings she hosted; recordings.list leaves deleted ones out, which is how they are told apart.
 const state=i.recording_id&&hosted&&joins&&joins.states?joins.states.get(i.recording_id)||'deleted':null;
 const rec=!i.recording_id?slot():!state||state==='available'?iconLink('play','Open the recording',{page:'recording',item:i.recording_id},'open-recording',{name,class:'qb-icon-btn qb-pill','data-recording':i.recording_id,'data-state':state||''})
  :el('a',{class:'qb-rec-state',href:hrefFromHere({page:'recording',item:i.recording_id}),'data-action':'open-recording','data-recording':i.recording_id,'data-state':state,'aria-label':'Recording '+REC_LINK[state].toLowerCase()+': '+name,title:'Open the recording'},REC_LINK[state]);
 return el('div',{class:'qb-mrow','data-instance':i.instance_id,'data-role':i.role,'data-start':i.actual_start},
  el('div',{class:'qb-time'},el('span',{class:'qb-time-main'},hours(i.actual_start,i.actual_end,TZ)),m&&m.time_zone!==TZ?altClock(i.actual_start,i.actual_end,m.time_zone):null),
  el('div',{class:'qb-what'},el('div',{class:'qb-topic-line'},el('a',{class:'qb-topic',href:hrefFromHere({page:'history',item:i.instance_id}),'data-action':'open-history'},i.topic)),
   el('span',{class:'qb-meta'},meta.join(' · '))),
  el('div',{class:'qb-row-end'},hosted?el('span',{class:'tag qb-role hosted','data-badge':'hosted'},'Hosted'):el('span',{class:'tag sage qb-role','data-badge':'attended'},'Attended'),
   el('div',{class:'qb-acts'},rec,
    i.summary_id?iconLink('summaries','Open the summary',{page:'summary',item:i.summary_id},'open-summary',{name,class:'qb-icon-btn qb-pill','data-summary':i.summary_id}):slot())));
}
// Row actions. Copy invitation reads meetings.invitation; when the browser blocks the clipboard the text is offered selected.
async function copyInvitation(m){
 let x;
 try{x=await call(T+'meetings.invitation',{id:m.meeting_id,...(m.occurrence_id?{occurrence_id:m.occurrence_id}:{})});}
 catch(e){SHELL.toast(say(e),{tone:'error',code:codeOf(e)});return;}
 try{await navigator.clipboard.writeText(x.text);SHELL.toast('Invitation copied: '+m.topic+', '+dateOf(m.start,TZ,false)+'.');}
 catch{
  const area=el('textarea',{class:'qb-invite-text',readonly:true,rows:12,'data-field':'invitation-text'},x.text);
  const d=modal({name:'invitation',title:'Copy the invitation',body:[el('p',{class:'qb-dialog-note'},'Your browser blocked the clipboard. The invitation is selected below: copy it with your keyboard.'),area],
   actions:[el('button',{type:'button',class:'qb-btn qb-primary','data-action':'close-invitation',onclick:()=>d.close()},'Done')]});
  area.focus();area.select();
 }
}
// Delete (the reference's word) cancels: it reads the meeting first, so the cancel carries its current version, and a refusal stays in the
// dialog in page words. The meeting stays listed as cancelled.
async function deleteDialog({meetingId,occurrenceId=null,onDone}){
 let r;
 try{r=await call(T+'meetings.get',{id:meetingId});}catch(e){SHELL.toast(say(e),{tone:'error',code:codeOf(e)});return;}
 const full=r.meeting,o=occurrenceId?full.occurrences.find(x=>x.occurrence_id===occurrenceId):null,save=writer(r.version),slotOf=o||full,series=full.kind==='series'&&!o;
 let scope=o?'occurrence':'meeting';
 const radios=o?el('fieldset',{class:'qb-radios'},el('legend',{},'Delete'),[['occurrence','Only this occurrence'],['all_future','This and every later occurrence']].map(([v,l])=>
  el('label',{class:'qb-radio'},el('input',{type:'radio',name:'qb-delete-scope',value:v,checked:v===scope,'data-field':'scope-'+v,onchange:()=>{scope=v;}}),el('span',{},l)))):null;
 const notify=el('input',{type:'checkbox','data-field':'notify_invitees',checked:true}),alert=el('p',{class:'form-error',role:'alert','data-alert':'delete'});
 const confirm=el('button',{type:'button',class:'qb-btn qb-danger','data-action':'confirm-delete'},'Delete');
 const when=series?plural(full.occurrences.filter(x=>x.status==='scheduled'||x.status==='moved').length,'upcoming occurrence')+' · '+minutes(full.duration_min)+' each'
  :dateOf(slotOf.start,TZ)+' · '+hours(slotOf.start,slotOf.end,TZ)+' '+zoneName(TZ);
 const d=modal({name:'delete',title:o?'Delete this occurrence?':series?'Delete every upcoming occurrence?':'Delete this meeting?',body:[
   el('div',{class:'qb-dialog-subject'},el('strong',{},full.topic),el('span',{},when),!series&&full.time_zone!==TZ?altClock(slotOf.start,slotOf.end,full.time_zone):null),
   radios,full.invitees.length?el('label',{class:'qb-checkbox'},notify,'Email the cancellation to '+plural(full.invitees.length,'invitee')):null,
   el('p',{class:'qb-dialog-note'},'Deleting cancels it for everyone. It stays listed under Show cancelled.'),alert],
  actions:[el('button',{type:'button',class:'qb-btn','data-action':'keep',onclick:()=>d.close()},'Keep it'),confirm]});
 d.dataset.meeting=full.meeting_id;d.dataset.occurrence=o?o.occurrence_id:'';
 confirm.onclick=async()=>{
  if(!d.isConnected||!d.open)return;
  clear(alert);confirm.disabled=true;
  try{
   const before=full.invitee_emails.length,x=await save(ui,T+'meetings.cancel',{id:full.meeting_id,...(o?{occurrence_id:o.occurrence_id,scope}:{scope:'meeting'}),
    ...(full.invitees.length?{notify_invitees:notify.checked}:{})}),sent=x.meeting.invitee_emails.length-before;
   d.close();
   const seq=o?x.meeting.occurrences.find(y=>y.occurrence_id===o.occurrence_id).sequence:x.meeting.sequence;
   const what=o?'Cancelled the '+dateOf(o.start,TZ,false)+' occurrence of '+full.topic+(scope==='all_future'?' and every later one':''):'Cancelled '+full.topic;
   await onDone({what,seq,sent,exports:x.exports||[],meeting:full});
  }catch(e){failed(alert,ui,e,full.topic,{onRefresh:async()=>{d.close();await refresh();}});confirm.disabled=false;}
 };
}
async function listDeleted({what,sent}){SHELL.toast(what+'. '+(sent?plural(sent,'cancellation email')+' recorded.':'No email was sent.'));await refresh();}
// The top bar's search: upcoming meetings (meetings.list from now through 91 days ahead, as "Show all" lists them) and her recordings.
const searchTo=()=>addDays(ymdIn(now()),91);
async function searchAll(q){
 const from=now(),to=zoned(addDays(searchTo(),1)+'T00:00');
 const [m,r]=await Promise.all([call(T+'meetings.list',{query:q,from,to}).catch(()=>null),has(T+'recordings.list')?call(T+'recordings.list',{scope:'mine',query:q}).catch(()=>null):null]);
 if(!m&&!r)return null;
 const meetings=[],seen=new Set();
 for(const x of m?m.meetings:[]){
  if(seen.has(x.meeting_id))continue;seen.add(x.meeting_id);
  meetings.push({kind:'meeting',icon:'meetings',title:x.topic,meta:dateOf(x.start,TZ,false)+' · '+hours(x.start,x.end,TZ)+(x.kind==='series'?' · next in the series':''),
   href:'#'+hashOf({page:'meeting',item:x.meeting_id,occurrence:x.occurrence_id||''})});
  if(meetings.length===6)break;
 }
 const recordings=(r?r.recordings:[]).slice(0,5).map(x=>({kind:'recording',icon:'recordings',title:x.topic,
  meta:'Recorded '+dateOf(x.recording_start,TZ)+(x.duration_s?' · '+dur(x.duration_s):'')+(x.state!=='available'?' · '+STATE[x.state]:''),href:'#'+hashOf({page:'recording',item:x.recording_id})}));
 return {meetings,recordings,allMeetings:'#'+hashOf({page:'meetings',q,to:searchTo()}),allRecordings:'#'+hashOf({page:'recordings',q})};
}

// ---- Meeting detail ("Meetings › Manage <topic>"): labelled rows in the reference's order (topic, description, time, meeting ID,
// security, invite link, people, options), its Delete and Edit below them, then Quorumble's change trail and invitee email log ----
const roleLine=m=>m.role==='host'?'You host this meeting':(m.role==='alternative_host'?'You are an alternative host. ':'You are invited. ')+m.host.name+' hosts this meeting.';
const drow=(label,attrs,value,side=null)=>el('div',{class:'qb-drow',...attrs},el('dt',{},label),el('dd',{class:'qb-dvalue'},value),side?el('dd',{class:'qb-dside'},side):null);
const onOff=(on,text)=>el('li',{class:on?'on':'off'},icon(on?'check':'dash',{size:16}),el('span',{},text));
const MASK='••••••••';
function passcodeLine(code){
 if(!code)return onOff(false,'No passcode');
 let shown=false;
 const value=el('span',{class:'qb-passcode','data-passcode-shown':'false'},MASK);
 const toggle=el('button',{type:'button',class:'qb-textbtn','data-action':'toggle-passcode','aria-pressed':'false',onclick:()=>{
  shown=!shown;value.textContent=shown?code:MASK;value.dataset.passcodeShown=String(shown);toggle.textContent=shown?'Hide':'Show';toggle.setAttribute('aria-pressed',String(shown));}},'Show');
 return el('li',{class:'on'},icon('check',{size:16}),el('span',{},'Passcode ',value,toggle));
}
// Meeting options as sentences, each one the setting meetings.get returns.
const optionLines=s=>[onOff(s.join_before_host,s.join_before_host?'Participants can join before the host':'Participants wait for the host to join'),
 onOff(s.auto_recording==='cloud',s.auto_recording==='cloud'?'Records to the cloud automatically':'Does not record automatically'),
 onOff(s.transcript,s.transcript?'Makes a transcript of the cloud recording':'Makes no transcript'),
 onOff(s.summary,s.summary?'Sends a meeting summary to '+(s.summary_recipients==='host'?'the host':'all participants'):'Makes no meeting summary'),
 onOff(s.save_chat,s.save_chat?'Saves the meeting chat':'Does not save the meeting chat')];
const peopleList=(list,none)=>list.length?el('ul',{class:'qb-plist'},list.map(p=>el('li',{},el('span',{class:'qb-pavatar','aria-hidden':'true'},initials(p.name||p.email)),person(p.name,p.email)))):el('span',{class:'qb-none'},none);
async function meetingView(_ui,fl){
 const r=await call(T+'meetings.get',{id:route.item}),m=r.meeting,series=m.kind==='series',s=m.settings,open=m.status!=='cancelled',host=m.role==='host';
 // A cancelled meeting offers no invitation to copy or read, as its row in the list does not.
 let inv=null;if(open&&has(T+'meetings.invitation'))try{inv=await call(T+'meetings.invitation',{id:m.meeting_id});}catch(e){inv={error:e};}
 const alert=alertBox('meeting'),note=el('p',{class:'qb-note','data-note':'meeting',role:'status'});
 const act=run=>async()=>{clear(alert);note.textContent='';try{await run();}catch(e){failed(alert,ui,e,m.topic);}};
 const ics=async occ=>{const x=await call(T+'meetings.ics',{id:m.meeting_id,...(occ?{occurrence_id:occ}:{})});download(x.file.filename,x.file.mime_type,bytesOf(x.file.base64));
  SHELL.toast('Saved '+x.file.filename+' (sequence '+x.sequence+').');};
 const canDelete=open&&m.role!=='invitee'&&has(T+'meetings.cancel'),canEdit=open&&host&&has(T+'meetings.update');
 const del=o=>deleteDialog({meetingId:m.meeting_id,occurrenceId:o?o.occurrence_id:null,onDone:detailDeleted});
 const org=ACCOUNT.org.name,who={anyone:'Anyone with the link can join',signed_in:'Only signed-in users can join',org_only:'Only '+org+' members can join'};
 // Time: one meeting with its two clocks and "Add to calendar (.ics)"; a series lists its occurrences, each with its own file.
 const occName=o=>m.topic+', '+dateOf(o.start,TZ,false);
 // A long series shows eight occurrences from the opened one (or the next to come); "Show all" lists the rest.
 const occs=m.occurrences,WINDOW=8,long=occs.length>WINDOW;
 const anchor=(()=>{const sel=occs.findIndex(o=>o.occurrence_id===route.occurrence),up=occs.findIndex(o=>Date.parse(o.end)>Date.parse(now()));return sel>=0?sel:up>=0?up:occs.length-WINDOW;})();
 const first=long?Math.max(0,Math.min(anchor-1,occs.length-WINDOW)):0,inWindow=i=>!long||(i>=first&&i<first+WINDOW);
 const occurrences=series?el('table',{class:'qb-table qb-occ','data-panel':'occurrences'},
   // The two clocks sit in two columns, each headed by its zone, so a row stays one line high.
   el('thead',{},el('tr',{},[['Date'],...(m.time_zone!==TZ?[[zoneName(m.time_zone),'qb-occ-zone'],[[zoneName(TZ),el('small',{},'your time')],'qb-occ-zone']]:[[zoneName(TZ),'qb-occ-zone']]),
    ['Status'],['Sequence'],['']].map(([h,cls])=>el('th',{scope:'col',...(cls?{class:cls}:{})},h)))),
   el('tbody',{},occs.map((o,i)=>el('tr',{'data-occurrence':o.occurrence_id,'data-status':o.status,'data-sequence':String(o.sequence),'data-start':o.start,class:o.occurrence_id===route.occurrence?'selected':'',hidden:!inWindow(i)},
    el('td',{class:'qb-occ-date'},el('strong',{},shortDay(o.start,m.time_zone)),o.start!==o.original_start?el('small',{},'Originally '+when(o.original_start,m.time_zone)):null),
    el('td',{class:'qb-occ-time'},clockCell(o.start,o.end,m.time_zone,TZ,m.time_zone===TZ)),m.time_zone!==TZ?el('td',{class:'qb-occ-time'},clockCell(o.start,o.end,TZ,m.time_zone,true)):null,
    el('td',{},statusTag(o.status)),el('td',{class:'qb-num'},String(o.sequence)),
    el('td',{class:'qb-occ-acts'},el('div',{class:'qb-occ-btns'},
     has(T+'meetings.ics')?iconButton('download','Add to calendar (.ics)','download-ics',act(()=>ics(o.occurrence_id)),{name:occName(o),'data-occurrence':o.occurrence_id}):slot(),
     canEdit&&(o.status==='scheduled'||o.status==='moved')?iconLink('edit','Edit this occurrence',{page:'schedule',item:m.meeting_id,occurrence:o.occurrence_id},'move',{name:occName(o)}):slot(),
     canDelete&&o.status!=='cancelled'?iconButton('trash','Delete','delete',()=>del(o),{tone:'danger',name:occName(o),'data-occurrence':o.occurrence_id}):slot())))))):null;
 let all=false;
 const moreOcc=long?el('button',{type:'button',class:'qb-textbtn qb-more-occ','data-action':'show-occurrences','aria-expanded':'false',onclick:()=>{
  all=!all;occurrences.querySelectorAll('tbody tr').forEach((tr,i)=>{tr.hidden=!all&&!inWindow(i);});moreOcc.setAttribute('aria-expanded',String(all));
  moreOcc.textContent=all?'Show fewer':'Show all '+occs.length+' occurrences';}},'Show all '+occs.length+' occurrences'):null;
 const time=series?[el('p',{class:'qb-dlead'},'Series of '+plural(occs.length,'occurrence')+', '+minutes(m.duration_min)+' each'),
   el('p',{class:'qb-dsub'},'Times in '+zoneName(m.time_zone)+(m.time_zone===TZ?', your time zone':', the meeting’s time zone, then yours')+(long?' · showing '+WINDOW+' of '+occs.length:'')),occurrences,moreOcc]
  :[el('p',{class:'qb-dlead'},longDay(m.start,m.time_zone)),clocks(m.start,m.end,m.time_zone),el('p',{class:'qb-dsub'},minutes(m.duration_min)+(m.time_zone===TZ?'':' · the meeting’s time zone is '+zoneName(m.time_zone)))];
 const icsButton=!series&&has(T+'meetings.ics')?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'download-ics',onclick:act(()=>ics(null))},icon('download',{size:16}),'Add to calendar (.ics)'):null;
 // Invite link: the link, Copy invitation (meetings.invitation's text), and the text itself on request.
 const pre=inv&&!inv.error?el('pre',{class:'qb-invitation','data-invitation':''},inv.text):null,more=pre?el('details',{class:'qb-more'},el('summary',{},'Show the invitation text'),pre):null;
 const copy=pre?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'copy-invitation',onclick:act(async()=>{
  const x=await call(T+'meetings.invitation',{id:m.meeting_id});pre.textContent=x.text;
  try{await navigator.clipboard.writeText(x.text);note.textContent='Invitation copied to the clipboard.';}
  catch{more.open=true;const range=document.createRange();range.selectNodeContents(pre);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
   note.textContent='Your browser blocked the clipboard. The invitation text is selected below: copy it with your keyboard.';}})},icon('copy',{size:16}),'Copy invitation'):null;
 const tags=[!open?statusTag('cancelled'):null,m.time_status&&m.time_status!=='upcoming'?statusTag(m.time_status):null,series?chip('Series','line'):null].filter(Boolean);
 const foot=canDelete||canEdit?el('div',{class:'qb-dfoot'},canDelete?el('button',{type:'button',class:'qb-btn qb-danger-quiet','data-action':'delete',onclick:()=>del(null)},icon('trash',{size:16}),series?'Delete the series':'Delete'):null,
  canEdit?el('a',{class:'qb-btn qb-primary',href:hrefFromHere({page:'schedule',item:m.meeting_id}),'data-action':'edit'},icon('edit',{size:16}),series?'Edit the series':'Edit'):null):null;
 return el('article',{class:'qb-view qb-detail','data-view':'meeting','data-section':'meetings','data-meeting':m.meeting_id,'data-kind':m.kind,'data-role':m.role,'data-status':m.status,'data-sequence':String(m.sequence),
   'data-start':m.start,'data-passcode':m.passcode||'','data-join-url':m.join_url,'data-version':ver(r.version)},
  trailOf(route,[['Manage '+m.topic]]),
  flashNote(fl,'meeting:'+m.meeting_id),
  pageHead(m.topic,tags.length?el('div',{class:'tags'},tags):null),
  el('p',{class:'qb-subtitle',...(host?{}:{'data-role-note':m.role})},roleLine(m)),
  alert,
  el('section',{class:'qb-dpanel qb-panel','data-panel':'details'},
   el('dl',{class:'qb-dlist'},
    drow('Topic',{},el('span',{class:'qb-dstrong'},m.topic)),
    drow('Description',m.agenda?{'data-agenda':''}:{},m.agenda?textBlock(m.agenda):el('span',{class:'qb-none'},'No description')),
    drow('Time',{'data-panel':'time'},time,icsButton),
    drow('Meeting ID',{},el('span',{class:'qb-dstrong qb-num'},num(m.number))),
    drow('Security',{'data-panel':'security'},el('ul',{class:'qb-onoff'},passcodeLine(m.passcode),s?onOff(s.waiting_room,s.waiting_room?'Waiting room':'No waiting room'):null,s?onOff(true,who[s.who_can_join]):null)),
    drow('Invite link',{'data-panel':'invitation'},[el('span',{class:'qb-link qb-joinurl'},m.join_url),note,
     inv&&inv.error?el('p',{class:'notice',role:'alert','data-code':codeOf(inv.error)},say(inv.error)):more],copy),
    drow('Host',{},peopleList([m.host],'')),
    drow('Alternative hosts',{'data-panel':'alternative-hosts'},peopleList(m.alternative_hosts,'None')),
    drow('Invitees',{'data-panel':'invitees'},peopleList(m.invitees,'None')),
    s?drow('Meeting options',{'data-panel':'options'},el('ul',{class:'qb-onoff'},optionLines(s))):null),
   foot),
  trail(m));
}
// After a Delete from this page: the page reads again and says what was cancelled, with the cancelled .ics files offered.
async function detailDeleted({what,seq,sent,exports,meeting}){
 flash={key:'meeting:'+meeting.meeting_id,text:what+'; sequence '+seq+'. '+(sent?plural(sent,'cancellation email')+' recorded.':'No email was sent.')+' ',
  extra:exports.map(x=>el('button',{type:'button',class:'link','data-action':'download-export','data-uid':x.uid,onclick:()=>download(x.file.filename,x.file.mime_type,bytesOf(x.file.base64))},'Download the cancelled .ics ('+x.file.filename+')'))};
 await refresh();
}
// The change trail: the sequence, the last change (old → new, when, by the host, since only the host edits a meeting) and, on meetings
// she hosts, every invitee email with what it carried. Facts as stored; nothing is compared against the current values.
function trail(m){
 return el('section',{class:'qb-trail qb-panel','data-panel':'trail','data-sequence':String(m.sequence)},
  el('div',{class:'qb-sechead'},el('h2',{},'Change trail'),el('span',{class:'qb-seq'},'Sequence',el('b',{},String(m.sequence)))),
  el('div',{class:'qb-secbody'},m.last_change?lastChange(m):el('p',{class:'qb-note'},'No change recorded since it was scheduled.'),m.role==='host'?emailsLog(m):null));
}
const diff=(label,a,b)=>el('li',{'data-diff':label.toLowerCase()},el('span',{class:'qb-diff-label'},label),el('span',{class:'qb-old'},a),el('span',{class:'qb-arrow','aria-label':'then'},'→'),el('span',{class:'qb-new'},b));
function lastChange(m){
 const c=m.last_change,p=c.previous,o=c.occurrence_id?m.occurrences.find(x=>x.occurrence_id===c.occurrence_id):null,cur=o||m;
 const by=m.role==='host'?'you (the host)':m.host.name+' (the host)',rows=[];
 if(p&&c.kind==='cancelled')rows.push(el('li',{'data-diff':'cancelled'},el('span',{class:'qb-diff-label'},'Was'),el('span',{class:'qb-old'},clocks(p.start,endOf(p),m.time_zone,{date:true}))));
 else if(p){
  if(m.kind==='series'&&!o){if(p.duration_min!==m.duration_min)rows.push(diff('Duration',plural(p.duration_min,'minute'),plural(m.duration_min,'minute')));}
  else if(Date.parse(p.start)!==Date.parse(cur.start)||p.duration_min!==cur.duration_min)rows.push(diff('Time',clocks(p.start,endOf(p),m.time_zone,{date:true}),clocks(cur.start,endOf(cur),m.time_zone,{date:true})));
  if(p.topic!==m.topic)rows.push(diff('Topic',p.topic,m.topic));
  if(p.passcode!==m.passcode)rows.push(diff('Passcode',p.passcode||'None',m.passcode||'None'));
  if(p.join_url!==m.join_url)rows.push(diff('Join link',p.join_url,m.join_url));
 }
 return el('div',{class:'qb-change','data-last-change':c.kind,'data-occurrence':c.occurrence_id||'','data-at':c.at,'data-previous-start':p?p.start:''},
  el('p',{},el('strong',{},c.kind==='invited'?'Invitation received':c.kind==='cancelled'?'Cancelled':'Changed'),' '+when(c.at)+(c.kind==='invited'?' from '+m.host.name:' by '+by)+
   (o?' · the '+shortDay(o.original_start,m.time_zone)+' occurrence':'')),
  rows.length?el('ul',{class:'qb-diff'},rows):p?el('p',{class:'qb-note'},'Time, topic, passcode and link as before.'):null);
}
function emailsLog(m){
 return el('div',{class:'qb-emails','data-panel':'emails'},
  el('h3',{},'Invitee email log · '+plural(m.invitee_emails.length,'email')),
  el('p',{class:'qb-note'},'What Quorumble recorded for your invitees, oldest first: each invitation, update and cancellation with the meeting time, passcode and link it carried. A record of what was sent, not a delivery receipt.'),
  m.invitee_emails.length?el('div',{class:'qb-log-scroll'},el('ol',{class:'qb-log'},m.invitee_emails.map(e=>el('li',{'data-email':e.email_id,'data-kind':e.kind,'data-to':e.to,'data-sequence':String(e.sequence),
    'data-occurrence':e.occurrence_id||'','data-sent-at':e.sent_at,'data-passcode':e.passcode||'','data-join-url':e.join_url},
   el('div',{class:'qb-log-head'},chip(EMAIL[e.kind],e.kind==='cancellation'?'brick':''),el('strong',{},e.to),el('small',{},'sent '+when(e.sent_at)+' · sequence '+e.sequence)),
   el('div',{class:'qb-log-carried'},clocks(e.start,null,e.time_zone,{date:true}),el('span',{},'Passcode ',el('strong',{},e.passcode||'none')),el('span',{class:'qb-link'},e.join_url)),
   el('small',{},e.subject)))))
   :el('p',{class:'qb-note'},'No emails yet.'));
}

// ---- Previous meeting (history.get): when, the host, who started it and how it ended, the settings in force, the participants with
// each join and leave, and the saved chat. An attended meeting carries her own times only. ----
const STARTED_AS={host:'as host',alternative_host:'as alternative host',participant:'as a participant'};
const ENDED={host_ended:'The host ended it',all_left:'It ended when everyone had left',time_limit:'It ended at the time limit'};
const minsBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/6e4),msBetween=(a,b)=>Math.max(0,Date.parse(b)-Date.parse(a));
const section=(cls,attrs,title,head,...body)=>el('section',{class:cls+' qb-panel',...attrs},el('div',{class:'qb-sechead'},el('h2',{},title),head||null),...body);
const contactOf=x=>({name:x.name||x.display_name,email:x.email});
async function historyView(_ui,fl){
 const r=await call(T+'history.get',{id:route.item}),i=r.instance,hosted=i.role==='host',s=i.settings_in_force;
 const alert=alertBox('history'),note=el('p',{class:'qb-note','data-note':'history',role:'status'});
 // Download chat: hers when she hosted and the chat was saved; on a meeting she attended the App refuses it, in page words.
 const chat=has(T+'history.chat.download')&&(!hosted||i.chat_saved)?el('button',{type:'button',class:'qb-btn','data-action':'download-chat',onclick:async()=>{
  clear(alert);note.textContent='';
  try{const x=await call(T+'history.chat.download',{id:i.instance_id});download(x.file.filename,x.file.mime_type,bytesOf(x.file.base64));note.textContent='Saved '+x.file.filename+' ('+x.file.size.toLocaleString('en-US')+' bytes).';}
  catch(e){failed(alert,ui,e,i.topic,{words:{not_host:'Only the host can download the chat of this meeting.'}});}}},icon('chat',{size:16}),'Download chat'):null;
 const people=i.participants,external=people.filter(p=>!p.internal).length,total=p=>p.segments.reduce((n,g)=>n+minsBetween(g.join,g.leave),0);
 const table=el('table',{class:'qb-table qb-ptable'},el('thead',{},el('tr',{},['Name','Organization','Sign-in','Joined – left','Duration'].map(h=>el('th',{scope:'col'},h)))),
  el('tbody',{},people.map(p=>el('tr',{'data-participant':p.person_id||p.display_name,'data-internal':String(p.internal),'data-identity':p.identity,'data-me':String(p.me),'data-minutes':String(total(p))},
   el('td',{},el('div',{class:'qb-pcell'},el('span',{class:'qb-pavatar','aria-hidden':'true'},initials(p.display_name)),
    el('span',{class:'qb-person'},el('span',{},p.display_name,p.me?el('span',{class:'tag line qb-you-tag'},'You'):null),contactOf(p).email?el('small',{},contactOf(p).email):null))),
   el('td',{},p.internal?chip('Internal'):chip('External','line')),
   el('td',{},p.identity==='signed_in'?'Signed in':'Guest'),
   el('td',{},el('ul',{class:'qb-segs'},p.segments.map(g=>el('li',{'data-segment':'','data-join':g.join,'data-leave':g.leave},hours(g.join,g.leave,TZ))))),
   el('td',{class:'qb-num'},clockText(p.segments.reduce((n,g)=>n+msBetween(g.join,g.leave),0)))))));
 const msgs=hosted&&i.chat_saved&&i.chat.length?section('qb-chat',{'data-panel':'chat'},'Chat',el('span',{class:'qb-dsub'},plural(i.chat.length,'message')+' saved'),
  el('ol',{class:'qb-chatlog'},i.chat.map(c=>el('li',{},el('time',{datetime:c.at},hours(c.at,null,TZ)),el('strong',{},c.from),el('span',{},c.text))))):null;
 const link=(page,id,label,action)=>id?el('a',{href:hrefFromHere({page,item:id}),'data-action':action},label):el('span',{class:'qb-none'},'None');
 const starter=i.started_by?(i.started_by.person_id&&i.started_by.person_id===ACCOUNT.user.person_id?'You':i.started_by.display_name):null;
 return el('article',{class:'qb-view qb-detail','data-view':'history','data-section':sectionOf(route,'meetings'),'data-instance':i.instance_id,'data-role':i.role,'data-start':i.actual_start,'data-end':i.actual_end,
   'data-recording':i.recording_id||'','data-summary':i.summary_id||'','data-version':ver(r.version)},
  trailOf(route,[[i.topic]]),
  flashNote(fl,'history:'+i.instance_id),
  pageHead(i.topic,el('div',{class:'qb-head-end'},hosted?chip('Hosted'):chip('Attended','sage'),chat)),
  el('p',{class:'qb-subtitle'},hosted?'You hosted this meeting.':'You attended this meeting; '+i.host.name+' hosted it.'),
  alert,note,
  el('section',{class:'qb-dpanel qb-panel','data-panel':'details'},el('dl',{class:'qb-dlist'},
   drow('When',{'data-panel':'when'},[el('p',{class:'qb-dlead'},longDay(i.actual_start)),el('span',{class:'qb-clocks'},el('span',{class:'qb-clock mine'},hours(i.actual_start,i.actual_end,TZ)+' '+zoneName(TZ))),
    el('p',{class:'qb-dsub'},minutes(minsBetween(i.actual_start,i.actual_end))+' from start to end')]),
   drow('Host',{},peopleList([contactOf(i.host)],'')),
   starter?drow('Started by',{'data-started-by':i.started_by_role||''},starter+' started it '+(STARTED_AS[i.started_by_role]||'')):null,
   i.end_reason?drow('Ended',{'data-end-reason':i.end_reason},ENDED[i.end_reason]):null,
   s?drow('Settings in force',{'data-panel':'settings-in-force'},el('ul',{class:'qb-onoff'},onOff(!!s.passcode,s.passcode?'Passcode':'No passcode'),onOff(s.waiting_room,s.waiting_room?'Waiting room':'No waiting room'),
    onOff(true,{anyone:'Anyone with the link could join',signed_in:'Only signed-in users could join',org_only:'Only '+ACCOUNT.org.name+' members could join'}[s.who_can_join]),...optionLines(s))):null,
   // The Chat row states what history.get returns: the messages saved, or none. A cause is given only when the settings in force
   // show chat saving off; with saving on and nothing saved, nobody wrote in the chat, which the page does not infer.
   hosted?drow('Chat',{'data-chat':String(!!i.chat_saved),'data-save-chat':s?String(!!s.save_chat):''},i.chat_saved?plural(i.chat.length,'message')+' saved':
    s&&s.save_chat===false?'No chat saved: chat saving was off':'No chat saved'):null,
   drow('Recording',{},link('recording',i.recording_id,'Open the recording','open-recording')),
   drow('Summary',{},link('summary',i.summary_id,'Open the summary','open-summary')))),
  section('qb-people-panel',{'data-panel':'participants','data-count':String(people.length)},hosted?'Participants':'Your attendance',
   el('span',{class:'qb-dsub'},hosted?plural(people.length,'participant')+(external?' · '+external+' external':''):'Only your own join and leave times are kept for meetings you attended.'),table),
  msgs);
}

// ---- Schedule and edit: labelled rows as in the reference (topic, description, when, duration, security, options, alternative hosts,
// invitees), Save and Cancel at the bottom. The form keeps the version it was opened at, and an unchanged retry reuses its request ID ----
async function scheduleView(){
 if(!route.item){const r=await call(T+'account.get',{});return meetingForm(ui,{account:r.account,version:r.version,asOf:r.as_of});}
 const r=await call(T+'meetings.get',{id:route.item}),m=r.meeting,o=route.occurrence?m.occurrences.find(x=>x.occurrence_id===route.occurrence)||null:null;
 if(route.occurrence&&!o)throw Object.assign(Error('That occurrence is not part of '+m.topic+'.'),{code:'not_found'});
 return meetingForm(ui,{account:ACCOUNT,version:r.version,asOf:r.as_of,m,o});
}
// The zone picker: every zone the browser knows, by offset at the form's clock, written "(GMT−6:00) Central Time (Chicago)".
function zoneSelect(id,value,at,also){
 const list=[...new Set([value,...also,...ZONES])].map(z=>({z,off:offsetAt(at,z),label:zoneLabel(z,at)})).sort((a,b)=>a.off-b.off||a.label.localeCompare(b.label));
 return el('select',{id,class:'qb-input qb-zone','data-field':'time_zone'},list.map(x=>el('option',{value:x.z,selected:x.z===value},x.label)));
}
// People as chips: Enter, a comma or leaving the field adds what was typed; × removes one (the reference removes invitees the same
// way). Text still in the field counts when the form is saved.
function peopleField(id,name,initial,{placeholder,list=null,known}){
 let items=[...initial];
 const input=el('input',{type:'text',id,class:'qb-pinput','data-field':name,placeholder,autocomplete:'off',spellcheck:'false',...(list?{list}:{})});
 const chips=el('span',{class:'qb-pchips'});
 const changed=()=>input.dispatchEvent(new Event('change',{bubbles:true}));
 const draw=()=>chips.replaceChildren(...items.map(email=>el('span',{class:'qb-pchip','data-person':email,title:email},el('span',{},known(email)||email),
  el('button',{type:'button',class:'qb-pchip-x','data-action':'remove-person','aria-label':'Remove '+(known(email)||email),onclick:()=>{items=items.filter(x=>x!==email);draw();changed();input.focus();}},icon('close',{size:14})))));
 const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
 const commit=()=>{const add=emails(input.value);if(!add.length)return;for(const x of add)if(!items.some(y=>same(x,y)))items.push(x);input.value='';draw();};
 input.addEventListener('keydown',e=>{
  if((e.key==='Enter'||e.key===','||e.key===';')&&input.value.trim()){e.preventDefault();commit();changed();}
  else if(e.key==='Backspace'&&!input.value&&items.length){items.pop();draw();changed();}
 });
 input.addEventListener('blur',commit);
 draw();
 return {box:el('div',{class:'qb-pfield','data-people':name,onclick:e=>{if(e.target===e.currentTarget||e.target===chips)input.focus();}},chips,input),
  values:()=>[...items,...emails(input.value).filter(x=>!items.some(y=>same(x,y)))]};
}
// Where a refusal is shown: beside the row it concerns, else above Save.
const ROW_OF={security_option_required:'security',invalid_passcode:'security',alternative_host_invalid:'alternative_hosts',nonexistent_local_time:'when',ambiguous_local_time:'when',
 invalid_time:'when',invalid_time_zone:'when',meeting_in_past:'when',meeting_level_setting:'when',setting_locked:'options'};
function meetingForm(_ui,{account,version,asOf,m=null,o=null}){
 const mode=!m?'create':o?'move':'edit',org=account.org,user=account.user,locks=new Map(account.locks.map(l=>[l.setting,l.value])),save=writer(version);
 const s=m?m.settings:account.settings,zone=m?m.time_zone:user.time_zone,timed=mode!=='edit'||m.kind==='single',hosting=!m||m.role==='host';
 const next=new Date(Math.ceil((Date.parse(asOf)+1)/3600000)*3600000).toISOString(),startWall=timed?wall((o||m)?.start||next,zone):'';
 const id=k=>'qb-f-'+k;
 const check=(name,on,attrs={})=>el('input',{type:'checkbox',id:id(name),'data-field':name,checked:!!on,...attrs});
 const choice=(name,options,value,attrs={})=>el('select',{id:id(name),class:'qb-input qb-input-auto','data-field':name,...attrs},options.map(([v,l])=>el('option',{value:v,selected:v===value},l)));
 const topic=el('input',{type:'text',id:id('topic'),class:'qb-input','data-field':'topic',value:m?.topic||'',maxlength:200,placeholder:'What the meeting is about'});
 const agenda=el('textarea',{id:id('agenda'),class:'qb-input','data-field':'agenda',rows:3,placeholder:'Optional'},m?.agenda||'');
 // When: a date, a time and a zone. A wall time the clocks pass twice is sent as the instant she picks.
 const date=el('input',{type:'date',id:id('start_date'),class:'qb-input qb-input-auto','data-field':'start_date',value:startWall.slice(0,10),'aria-label':'Date'});
 const time=el('input',{type:'time',class:'qb-input qb-input-auto','data-field':'start_time',value:startWall.slice(11,16),step:300,'aria-label':'Time'});
 const tz=zoneSelect(id('time_zone'),zone,asOf,[user.time_zone]);tz.setAttribute('aria-label','Time zone');
 const wallValue=()=>date.value&&time.value?date.value+'T'+time.value:'';
 const pickBox=el('div',{class:'qb-pick'});let picked=null;
 const unpick=()=>{picked=null;pickBox.replaceChildren();};
 for(const x of [date,time,tz])x.addEventListener('change',unpick);
 const offerOffsets=()=>{
  const local=wallValue(),zoneNow=tz.value,c=wallCandidates(local,zoneNow);unpick();
  if(c.length<2)return;
  const at=hours(c[0].ms,null,zoneNow);
  pickBox.append(el('fieldset',{class:'qb-radios','data-group':'offset'},el('legend',{},'Which '+at+' do you mean?'),
   c.map((x,i)=>el('label',{class:'qb-radio'},el('input',{type:'radio',name:'qb-offset',value:x.start,'data-field':'start_offset','data-offset':gmt(x.offset),
     onchange:()=>{picked={local,zone:zoneNow,start:x.start};}}),
    el('span',{},at+' '+gmt(x.offset)+(i===0?' · the first one, before the clocks go back':' · the second one, after the clocks go back'))))));
 };
 const startArgs=()=>{const local=wallValue();return picked&&picked.local===local&&picked.zone===tz.value?{start:picked.start,time_zone:tz.value}:{start_local:local,time_zone:tz.value};};
 // Duration in hours and minutes: 5-minute steps (plus the meeting's own value), and only lengths the App accepts, 15 minutes to 24
 // hours: the minutes offered follow the hours (15 to 55 at 0 hours, 0 at 24).
 const total=(o||m)?.duration_min??60,storedH=Math.floor(total/60),storedM=total%60;
 const minsFor=h=>{const list=h===24?[0]:Array.from({length:12},(_,i)=>i*5).filter(x=>h>0||x>=15);if(h===storedH&&!list.includes(storedM))list.push(storedM);return list.sort((a,b)=>a-b);};
 const hrs=choice('duration_hours',Array.from({length:25},(_,h)=>[String(h),String(h)]),String(storedH),{'aria-label':'Hours'});
 const mns=el('select',{id:id('duration_minutes'),class:'qb-input qb-input-auto','data-field':'duration_minutes','aria-label':'Minutes'});
 const fillMins=keep=>{const list=minsFor(Number(hrs.value)),k=Number(keep),pick=list.includes(k)?k:list.reduce((a,b)=>Math.abs(b-k)<Math.abs(a-k)?b:a);
  mns.replaceChildren(...list.map(x=>el('option',{value:String(x),selected:x===pick},String(x))));mns.value=String(pick);};
 fillMins(storedM);hrs.addEventListener('change',()=>fillMins(mns.value));
 const duration=()=>Number(hrs.value)*60+Number(mns.value);
 // Security and options, with her organization's locks.
 const usePass=check('use_passcode',m?m.passcode!==null:(locks.has('passcode_new_meetings')?locks.get('passcode_new_meetings'):account.settings.passcode_new_meetings));
 const pass=el('input',{type:'text',class:'qb-input qb-input-pass','data-field':'passcode',value:m?.passcode||'',maxlength:64,'aria-label':'Passcode',placeholder:m?'6 to 10 letters or digits':'Generated when you save'});
 const syncPass=()=>{pass.hidden=!usePass.checked;};usePass.addEventListener('change',syncPass);syncPass();
 const who=[['anyone','Anyone with the link'],['signed_in','Signed-in users only'],['org_only','Only '+org.name+' members, signed in']];
 const inputs=s?{waiting_room:check('waiting_room',s.waiting_room),who_can_join:choice('who_can_join',who,s.who_can_join),join_before_host:check('join_before_host',s.join_before_host),
  auto_recording:choice('auto_recording',[['cloud','In the cloud'],['none','Off']],s.auto_recording),transcript:check('transcript',s.transcript),
  summary:check('summary',s.summary),summary_recipients:choice('summary_recipients',[['host','the host'],['participants','all participants']],s.summary_recipients,{'aria-label':'Summary recipients'}),save_chat:check('save_chat',s.save_chat)}:null;
 if(inputs)for(const [k,v] of locks)if(inputs[k]){if(inputs[k].type==='checkbox')inputs[k].checked=v===true;else inputs[k].value=String(v);inputs[k].disabled=true;}
 const value=k=>inputs[k].type==='checkbox'?inputs[k].checked:inputs[k].value;
 const lockTag=k=>locks.has(k)?el('span',{class:'qb-lock','data-locked':k},icon('lock',{size:14}),'Locked by '+org.name):null;
 const option=(k,label)=>el('label',{class:'qb-fcheck'},inputs[k],el('span',{},label),lockTag(k));
 // People: licensed members as suggestions for alternative hosts.
 const members=org.members.filter(x=>x.licensed&&x.person_id!==user.person_id);
 const names=new Map([...org.members.map(x=>[x.email.toLowerCase(),x.name]),...(m?[...m.alternative_hosts,...m.invitees].filter(p=>p.name).map(p=>[p.email.toLowerCase(),p.name]):[])]);
 const known=e=>names.get(e.toLowerCase());
 const alt=peopleField(id('alternative_hosts'),'alternative_hosts',m?m.alternative_hosts.map(p=>p.email):[],{placeholder:'Add a member’s email',list:'qb-members',known});
 const invitees=peopleField(id('invitees'),'invitees',m?m.invitees.map(i=>i.email):[],{placeholder:'Add an email, then press Enter',known});
 const notify=check('notify_invitees',true);
 const createArgs=()=>{
  const a={topic:topic.value.trim(),...startArgs(),duration_min:duration(),notify_invitees:notify.checked};
  if(agenda.value.trim())a.agenda=agenda.value;
  if(!usePass.checked)a.passcode=null;else if(pass.value.trim())a.passcode=pass.value.trim();
  for(const k of SETTINGS)if(!locks.has(k))a[k]=value(k);
  if(alt.values().length)a.alternative_hosts=alt.values();
  if(invitees.values().length)a.invitees=invitees.values().map(email=>({email}));
  return a;
 };
 // Only changed keys: a series moves per occurrence, and an occurrence changes only its time and duration.
 const patch=()=>{
  const p={},slotX=o||m;
  if(timed&&(wallValue()!==wall(slotX.start,m.time_zone)||tz.value!==m.time_zone||picked))Object.assign(p,startArgs());
  if(duration()!==slotX.duration_min)p.duration_min=duration();
  if(mode==='move')return p;
  if(topic.value.trim()!==m.topic)p.topic=topic.value.trim();
  if((agenda.value.trim()?agenda.value:null)!==m.agenda)p.agenda=agenda.value.trim()?agenda.value:null;
  if(!usePass.checked){if(m.passcode!==null)p.passcode=null;}else if(m.passcode===null||pass.value.trim()!==m.passcode)p.passcode=pass.value.trim();
  if(inputs)for(const k of SETTINGS)if(!locks.has(k)&&value(k)!==s[k])p[k]=value(k);
  if(hosting&&!sameList(alt.values(),m.alternative_hosts.map(x=>x.email)))p.alternative_hosts=alt.values();
  if(hosting&&!sameList(invitees.values(),m.invitees.map(x=>x.email)))p.invitees=invitees.values().map(email=>({email}));
  return p;
 };
 const rows={},frow=(key,label,forId,...control)=>(rows[key]=el('div',{class:'qb-frow','data-group':key==='alternative_hosts'?'people':key},
  forId?el('label',{class:'qb-flabel',for:forId},label):el('span',{class:'qb-flabel'},label),el('div',{class:'qb-fcontrol'},...control)));
 const help=text=>el('p',{class:'qb-fhelp'},text);
 const alert=alertBox('schedule'),foot=el('div',{class:'qb-ffoot'});
 const button=el('button',{type:'button',class:'qb-btn qb-primary','data-action':'save-meeting'},mode==='create'?'Schedule':'Save');
 const origin=returnOf(route);
 button.onclick=async()=>{clear(alert);foot.prepend(alert);try{
  if(mode==='create'){
   const r=await save(ui,T+'meetings.create',createArgs()),n=r.meeting.invitee_emails.length;
   flash={key:'meeting:'+r.id,text:'Scheduled “'+r.meeting.topic+'” for '+when(r.meeting.start,r.meeting.time_zone)+'. '+(n?plural(n,'invitation email')+' recorded ('+r.meeting.invitee_emails.map(e=>e.to).join(', ')+').':'No invitees to email.')+
    (r.duplicate?' The first attempt had already been saved; this is its receipt.':'')};
   await navigate({page:'meeting',item:r.id});return;
  }
  const p=patch();if(!Object.keys(p).length)throw Object.assign(Error('no_changes'),{code:'no_changes'});
  const before=m.invitee_emails.length,r=await save(ui,T+'meetings.update',{id:m.meeting_id,...(o?{occurrence_id:o.occurrence_id}:{}),patch:p,notify_invitees:notify.checked});
  const seq=o?r.meeting.occurrences.find(x=>x.occurrence_id===o.occurrence_id).sequence:r.meeting.sequence,n=r.meeting.invitee_emails.length-before;
  flash={key:'meeting:'+m.meeting_id,text:'Saved the '+listing([...new Set(Object.keys(p).filter(k=>k!=='time_zone').map(k=>LABEL[k]||k))])+'; sequence '+seq+'. '+(n?plural(n,'email')+' to invitees recorded.':'No emails to invitees.')};
  await navigate(origin.page==='meeting'&&origin.item===m.meeting_id?origin:{page:'meeting',item:m.meeting_id,occurrence:o?o.occurrence_id:''});
 }catch(e){
  const why=causeOf(e),row=rows[why.row||ROW_OF[codeOf(e)]];
  if(row){const c=row.querySelector('.qb-fcontrol'),pick=c.querySelector('.qb-pick');if(pick)pick.before(alert);else c.append(alert);}
  fail(alert,ui,e,m?m.topic:'Quorumble',{words:why.words});
  if(codeOf(e)==='ambiguous_local_time')offerOffsets();
  reveal(alert);
 }};
 // The App's refusal names no field (invalid_arguments: "Arguments do not match inputSchema") or has two meanings (invalid_time,
 // meeting_in_past). The code shown stays the App's; the form finds which of its own fields the refusal is about, and puts the words
 // in that row.
 const startAt=()=>{const a=startArgs();return a.start||(a.start_local?zoned(a.start_local,a.time_zone):null);};
 const causeOf=e=>{
  const code=codeOf(e);
  if(code==='invalid_arguments'){
   if(mode!=='move'&&!topic.value.trim())return {row:'topic',words:{invalid_arguments:'Enter a topic.'}};
   for(const [key,f] of hosting&&mode!=='move'?[['alternative_hosts',alt],['invitees',invitees]]:[]){
    const bad=f.values().find(x=>!EMAIL_RE.test(x));if(bad)return {row:key,words:{invalid_arguments:'“'+bad+'” is not an email address. Enter one like name@example.com.'}};
   }
   return {};
  }
  if(code==='invalid_time'&&(duration()<15||duration()>1440))return {row:'duration',words:{invalid_time:'Choose 15 minutes to 24 hours.'}};
  if(code==='meeting_in_past'&&timed){
   let at=null;try{at=startAt();}catch{}
   if(mode==='create'||(at&&Date.parse(at)<=Date.parse(now())))return {row:'when',words:{meeting_in_past:'That start has already passed. Choose a start later than now.'}};
  }
  return {};
 };
 const title=mode==='create'?'Schedule a meeting':mode==='move'?'Move the '+shortDay(o.start,m.time_zone)+' occurrence':'Edit '+m.topic;
 const policy=account.policy.security_option_required?org.name+' requires at least one: a passcode, the waiting room, or limiting who can join.':null;
 foot.append(alert,el('div',{class:'qb-ffoot-btns'},button,el('a',{class:'qb-btn',href:'#'+hashOf(origin),'data-action':'cancel-form'},'Cancel')));
 return el('article',{class:'qb-view qb-detail qb-formpage','data-view':'schedule','data-section':'meetings','data-mode':mode,'data-meeting':m?m.meeting_id:'','data-occurrence':o?o.occurrence_id:'','data-version':ver(version)},
  trailOf(route,[[mode==='create'?'Schedule a meeting':mode==='move'?'Move occurrence':'Edit']],m?{meeting:'Manage '+m.topic}:{}),
  pageHead(title),
  m&&!hosting?el('p',{class:'qb-subtitle','data-role-note':m.role},roleLine(m)):
   mode==='move'?el('p',{class:'qb-subtitle'},m.topic+' · now ',clocks(o.start,o.end,m.time_zone,{date:true}),'. The occurrence keeps its ID.'):null,
  el('datalist',{id:'qb-members'},members.map(x=>el('option',{value:x.email},x.name))),
  el('section',{class:'qb-fpanel qb-dpanel qb-panel','data-panel':'form'},
   mode==='move'?null:frow('topic','Topic',id('topic'),topic),
   mode==='move'?null:frow('agenda','Description',id('agenda'),agenda),
   frow('when','When',timed?id('start_date'):null,...(timed?[el('div',{class:'qb-inline'},date,time,tz),help('The meeting is held at this time in the zone you choose.'),pickBox]
    :[help('A series moves one occurrence at a time: use Edit this occurrence on the meeting page.')])),
   frow('duration','Duration',id('duration_hours'),el('div',{class:'qb-inline'},hrs,el('span',{class:'qb-unit'},'h'),mns,el('span',{class:'qb-unit'},'min')),help('15 minutes to 24 hours.')),
   mode==='move'?null:frow('security','Security',null,
    el('div',{class:'qb-inline'},el('label',{class:'qb-fcheck'},usePass,el('span',{},'Passcode')),pass),
    help('Only people who have the invite link or the passcode can join. 6 to 10 letters or digits.'),
    inputs?option('waiting_room','Waiting room: the host admits each participant'):null,
    inputs?el('div',{class:'qb-inline'},el('label',{class:'qb-sublabel',for:id('who_can_join')},'Who can join'),inputs.who_can_join,lockTag('who_can_join')):null,
    policy?help(policy):null),
   mode==='move'||!inputs?null:frow('options','Options',null,
    option('join_before_host','Allow participants to join before the host'),
    el('div',{class:'qb-inline'},el('label',{class:'qb-sublabel',for:id('auto_recording')},'Record automatically'),inputs.auto_recording,lockTag('auto_recording')),
    option('transcript','Make a transcript of the cloud recording'),
    el('div',{class:'qb-inline'},option('summary','Send a meeting summary to'),inputs.summary_recipients,lockTag('summary_recipients')),
    option('save_chat','Save the meeting chat')),
   mode==='move'||!hosting?null:frow('alternative_hosts','Alternative hosts',id('alternative_hosts'),alt.box,help('Licensed '+org.name+' members; they can start the meeting.')),
   mode==='move'||!hosting?null:frow('invitees','Invitees',id('invitees'),invitees.box,help('Quorumble records an invitation email to each.')),
   frow('notify','Email',null,el('label',{class:'qb-fcheck'},notify,el('span',{},mode==='create'?'Email the invitation to the invitees':'Email the invitees about this change')),
    help('Invitations, updates and cancellations are listed in the meeting’s invitee email log.')),
   foot));
}

// ---- Recording detail: the drawn picture beside the Transcript and Summary tabs (the reference's play page puts the transcript to the
// right of the player), then the files, sharing, and the lifecycle with the shared storage ----
const put=(node,...kids)=>{node.append(...kids.flat().filter(x=>x!=null&&x!==false));return node;};
const clockText=ms=>{const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(x).padStart(2,'0');};
// The transcript of a recording: all cues (every transcript fits one page), and the search the route asks for. A refusal is kept.
async function readTranscript(id,q,page){
 try{
  const full=await call(T+'recordings.transcript.get',{id});
  const shown=q||page>1?await call(T+'recordings.transcript.get',{id,page,...(q?{query:q}:{})}):full;
  return {full,shown};
 }catch(e){return {error:e};}
}
const speakersOf=cues=>{const seen=new Map();for(const c of cues||[])if(!seen.has(c.speaker))seen.set(c.speaker,c.speaker);return [...seen.keys()];};
async function recordingView(_ui,fl){
 let r;try{r=await call(T+'recordings.get',{id:route.item});}catch(e){if(codeOf(e)==='share_expired'||codeOf(e)==='share_revoked')return shareGone(e);throw e;}
 const rec=r.recording,save=writer(r.version),note=el('p',{class:'qb-note','data-note':'recording',role:'status'}),alert=alertBox('recording');
 const q=route.q||'',page=Math.max(1,parseInt(route.p||'1',10)||1);
 const transcriptFile=fmtFile=>has(T+'recordings.transcript.download')?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'download-transcript','data-format':fmtFile,onclick:async()=>{
  clear(alert);note.textContent='';
  try{const x=await call(T+'recordings.transcript.download',{id:rec.id,format:fmtFile});download(x.file.filename,x.file.mime_type,bytesOf(x.file.base64));
   note.textContent='Saved '+x.file.filename+' ('+x.file.size.toLocaleString('en-US')+' bytes).';}catch(e){failed(alert,ui,e,rec.topic);}}},icon('download',{size:16}),'.'+fmtFile):null;
 if(rec.source==='shared_with_me')return sharedView(r,rec,transcriptFile,alert,note,q,page);
 // A failed, deleted or trashed recording has no transcript to read: one state panel takes the side of the band instead.
 const gone=['failed','deleted','trash'].includes(rec.state),tx=rec.transcript,read=gone?{full:null}:await readTranscript(rec.id,q,page);
 let sum=null;if(!gone&&rec.summary_id&&has(T+'summaries.get'))try{sum=(await call(T+'summaries.get',{id:rec.summary_id})).summary;}catch(e){sum={error:e};}
 const pic=recordingPicture({id:rec.id,topic:rec.topic,start:rec.recording_start,durationS:rec.duration_s||0,speakers:read.full?speakersOf(read.full.cues):null,owner:ACCOUNT.user.name,
  cues:read.full?read.full.cues:[],label:ACCOUNT.org.name});
 const usable=rec.state==='available'&&has(T+'recordings.share.update');
 const shareBtn=usable?el('button',{type:'button',class:'qb-btn qb-primary','data-action':'share',onclick:()=>openShare(rec.id)},icon('share',{size:16}),'Share'):null;
 // The meeting it recorded: the previous meeting's page (who joined, when, the chat).
 const meetingLink=rec.instance_id?el('a',{href:hrefFromHere({page:'history',item:rec.instance_id}),'data-action':'meeting-link'},'Open the meeting'):null;
 const finds=sum&&!sum.error&&read.full?findIn(rec.id):null;
 return el('article',{class:'qb-view qb-detail qb-recpage','data-view':'recording','data-section':sectionOf(route,'recordings'),'data-recording':rec.id,'data-source':rec.source,'data-state':rec.state,'data-version':ver(r.version)},
  trailOf(route,[[rec.topic]]),
  flashNote(fl,'recording:'+rec.id),
  pageHead(rec.topic,el('div',{class:'qb-head-end'},chip(STATE[rec.state],STATE_TONE[rec.state]),shareBtn)),
  el('p',{class:'qb-subtitle'},'Recorded '+when(rec.recording_start)+(rec.duration_s?' · '+dur(rec.duration_s):'')+(rec.failure_reason?' · '+(rec.failure_reason==='storage_full'?'storage was full':'processing error'):'')+' · ',meetingLink),
  alert,
  el('div',{class:'qb-recband'},
   el('div',{class:'qb-recmain'},pic.node,el('dl',{class:'qb-recfacts'},
    fact('Recorded',dateOf(rec.recording_start,TZ)+', '+hours(rec.recording_start,null,TZ)),fact('Length',dur(rec.duration_s)),
    fact('Size',rec.size_bytes?size(rec.size_bytes):'—'),fact('Transcript',tx.status==='ready'?plural(tx.cue_count,'cue')+' · '+tx.low_confidence_count+' below 60%':STATE_TX[tx.status]||'None'))),
   gone?statePanel(rec,save):recordingTabs({rec,tx,read,sum,q,pic,finds})),
  filesPanel(rec,tx,transcriptFile,note),
  sharingPanel(rec,save),
  lifecyclePanel(rec,save,r.as_of));
}
const STATE_TX={not_enabled:'Off',processing:'Processing',pending:'Being prepared',failed:'Failed',deleted:'Deleted'};
const fact=(label,value)=>el('div',{class:'qb-recfact'},el('dt',{},label),el('dd',{},value));
// Transcript and Summary as tabs in one fixed-height panel; the transcript scrolls inside it. The tab and a jump-to-time ride in the route.
function recordingTabs({rec,tx,read,sum,q,pic,finds=null,hidden=false}){
 // No transcript to read and no summary: one short state card instead of the tall tabbed panel (a received recording without one,
 // or one whose owner hides it).
 if(!sum&&(hidden||read.error)){
  const line=tx&&tx.status!=='ready'?TX[tx.status]:hidden?'The owner hides the transcript of this recording.':say(read.error);
  return el('section',{class:'qb-recstate qb-panel','data-panel':'transcript'},el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon('text',{size:30})),
   el('h3',{},hidden?'Transcript hidden':'No transcript'),
   el('p',{...(tx&&tx.status!=='ready'?{'data-status':tx.status}:{}),...(read.error?{role:'alert','data-alert':'transcript','data-code':codeOf(read.error)}:{})},line)));
 }
 const cur=route.tab==='summary'&&sum?'summary':'transcript';
 const panes={transcript:transcriptPane(rec.id,tx,read,q,pic,cur!=='transcript',hidden),summary:sum?summaryPane(sum,cur!=='summary',finds):null};
 const buttons=[['transcript','Transcript'],...(sum?[['summary','Summary']]:[])].map(([id,label])=>el('button',{type:'button',role:'tab',class:'qb-rectab','data-rec-tab':id,
  'aria-selected':String(cur===id),'aria-controls':'qb-pane-'+id,onclick:()=>{
   for(const b of buttons)b.setAttribute('aria-selected',String(b.dataset.recTab===id));
   for(const [k,pane] of Object.entries(panes))if(pane)pane.hidden=k!==id;
   route={...route,tab:id==='transcript'?'':id};history.replaceState(null,'','#'+hashOf(route));}},label));
 return el('section',{class:'qb-recside qb-panel'},el('div',{class:'qb-rectabs',role:'tablist','aria-label':'Transcript and summary'},buttons),panes.transcript,panes.summary);
}
function transcriptPane(id,tx,read,q,pic,hide,hiddenByOwner){
 const pane=el('div',{class:'qb-pane','data-panel':'transcript',id:'qb-pane-transcript',role:'tabpanel',hidden:hide});
 if(hiddenByOwner){put(pane,el('p',{class:'qb-pane-note'},'The owner hides the transcript of this recording.'));return pane;}
 const go=(query,p='')=>navigate({...route,tab:'',q:query,p,t:''},{replace:true}).catch(ui.error);
 const box=el('input',{type:'search',class:'qb-input','data-field':'transcript-query','data-filter':'transcript',value:q,placeholder:'Search the transcript','aria-label':'Search the transcript'});
 box.addEventListener('keydown',e=>{if(e.key==='Enter')go(box.value.trim());});
 put(pane,tx&&tx.status!=='ready'?el('p',{class:'qb-pane-note','data-status':tx.status},TX[tx.status]):null,
  read.error?null:el('div',{class:'qb-tsearch'},box,el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'search-transcript',onclick:()=>go(box.value.trim())},'Search'),
   q?el('button',{type:'button',class:'qb-textbtn','data-action':'clear-search',onclick:()=>go('')},'Clear'):null));
 if(read.error){put(pane,el('p',{class:'notice',role:'alert','data-alert':'transcript','data-code':codeOf(read.error)},say(read.error)));return pane;}
 const t=read.shown,at=route.t&&/^\d+$/.test(route.t)?Number(route.t)*1000:null;
 const items=t.cues.map(c=>el('li',{'data-cue':c.cue_id,'data-low':String(c.low_confidence),'data-start-ms':String(c.start_ms),class:c.low_confidence?'low':''},
  el('button',{type:'button',class:'qb-cue-time','data-action':'jump','data-ms':String(c.start_ms),title:'Jump to '+clockText(c.start_ms),'aria-label':'Jump to '+clockText(c.start_ms)},clockText(c.start_ms)),
  el('strong',{},c.speaker),
  el('span',{class:'qb-cue'},el('span',{class:'qb-cue-text'},c.text),c.low_confidence?chip('low confidence · '+Math.round(c.confidence*100)+'%','amber'):null)));
 const list=el('ol',{class:'qb-cues qb-cuelist'},items);
 // The route keeps whole seconds, so a cue counts as reached when its start second is.
 const mark=ms=>{let hit=null;for(const li of items){li.classList.remove('current');if(Math.floor(Number(li.dataset.startMs)/1000)<=Math.floor(ms/1000))hit=li;}if(hit)hit.classList.add('current');return hit;};
 list.addEventListener('click',e=>{const b=e.target.closest('[data-action=jump]');if(!b)return;const ms=Number(b.dataset.ms);
  route={...route,t:String(Math.floor(ms/1000))};history.replaceState(null,'','#'+hashOf(route));pic.setTime(ms);mark(ms);});
 if(at!=null){pic.setTime(at);const hit=mark(at);if(hit)requestAnimationFrame(()=>{list.scrollTop=Math.max(0,hit.offsetTop-list.offsetTop-list.clientHeight/3);});}
 put(pane,el('p',{class:'qb-note qb-tcount','data-total':String(t.total_cues),'data-query':t.query||''},(q?plural(t.total_cues,'cue')+' match “'+q+'”':plural(t.total_cues,'cue'))+
   (t.total_pages>1?' · page '+t.page+' of '+t.total_pages:'')+' · dotted underline: below 60% confidence'),
  t.cues.length?list:el('p',{class:'qb-pane-note'},'No cue matches.'),
  t.total_pages>1?el('div',{class:'qb-inline'},t.page>1?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'transcript-previous',onclick:()=>go(q,String(t.page-1))},'Previous page'):null,
   t.page<t.total_pages?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'transcript-next',onclick:()=>go(q,String(t.page+1))},'Next page'):null):null);
 return pane;
}
// The recording picture, drawn from the record: the shared screen with the topic slide, a tile per speaker with initials, the duration
// badge and the timeline with a tick per transcript cue (amber below 60% confidence). The slide drawing and accent come from the
// recording ID, so each record looks different; there is no play button, since Quorumble plays nothing.
const PIC_FONT='system-ui,-apple-system,Segoe UI,Roboto,sans-serif',ACCENTS=['#d9622b','#3f7d6b','#b7791f','#4f6d9a','#7a5c8e'],TILE_INK=['#f0c4a5','#a9d3c2','#ecd3a0','#b8c7e2','#d2bce0'];
const seedOf=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h;};
function wrap(text,max,lines){
 const out=[];let cur='';
 for(const w of String(text).split(/\s+/).filter(Boolean)){const next=cur?cur+' '+w:w;if(next.length<=max||!cur)cur=next;else{out.push(cur);cur=w;}}
 if(cur)out.push(cur);
 if(out.length>lines){out.length=lines;out[lines-1]=out[lines-1].slice(0,max-1).replace(/\s+\S*$/,'')+'…';}
 return out.map(l=>l.length>max?l.slice(0,max-1)+'…':l);
}
function slideBody(kind,id,{x,y,w,h,accent}){
 const r=i=>seedOf(id+':'+i)%1000/1000,S=svg,out=[];
 if(kind===0)for(let i=0;i<4&&12+i*24<h;i++)out.push(S('circle',{cx:x+4,cy:y+12+i*24,r:3.5,fill:accent}),S('rect',{x:x+16,y:y+8+i*24,width:Math.round(w*(0.38+0.5*r(i))),height:8,rx:4,fill:'#d9dde5'}));
 // Every shape stays inside the slide, also at thumbnail size (the full picture's shapes are unchanged by the limits).
 else if(kind===1){const n=6,bw=Math.min(30,(w*0.7)/n,w/(n*1.7)),gap=bw*0.7;out.push(S('line',{x1:x,y1:y+h-4,x2:x+n*(bw+gap),y2:y+h-4,stroke:'#b9bfcb','stroke-width':1.5}));
  let top=0;const hs=Array.from({length:n},(_,i)=>Math.round((h-14)*(0.25+0.72*r(i))));top=Math.max(...hs);
  hs.forEach((bh,i)=>out.push(S('rect',{x:x+i*(bw+gap),y:y+h-4-bh,width:bw,height:bh,rx:3,fill:bh===top?accent:'#c9cfda'})));
  const lx=x+n*(bw+gap)+18,room=x+w-lx;if(room>30)for(let i=0;i<3;i++)out.push(S('rect',{x:lx,y:y+10+i*22,width:Math.round(room*(0.5+0.5*r(9+i))),height:7,rx:3.5,fill:'#d9dde5'}));}
 else if(kind===2){const pw=Math.round(w*0.56),ph=h-6,vx=x+Math.round(pw*(0.35+0.3*r(1))),hy=y+Math.round(ph*(0.4+0.25*r(2)));
  out.push(S('rect',{x,y,width:pw,height:ph,fill:'none',stroke:'#1d2433','stroke-width':2.5}),S('line',{x1:vx,y1:y,x2:vx,y2:hy+12,stroke:'#1d2433','stroke-width':2}),
   S('line',{x1:x,y1:hy,x2:vx-16,y2:hy,stroke:'#1d2433','stroke-width':2}),S('path',{d:'M'+(vx-16)+' '+hy+'a16 16 0 0 1 16 -16',fill:'none',stroke:accent,'stroke-width':1.5}),
   S('rect',{x:vx+10,y:y+ph-30,width:Math.max(0,pw-(vx-x)-20),height:18,fill:accent,opacity:0.25}));
  const room=w-pw-20;if(room>=12)for(let i=0;i<3&&15+i*22<=h;i++)out.push(S('rect',{x:x+pw+20,y:y+8+i*22,width:Math.min(room,Math.round(60+70*r(5+i))),height:7,rx:3.5,fill:'#d9dde5'}));}
 else for(let i=0;i<4&&10+i*26<h;i++){const off=Math.round(w*0.3*r(i)),len=Math.round(w*(0.25+0.35*r(10+i)));
  out.push(S('rect',{x,y:y+6+i*26,width:Math.round(w*0.16),height:8,rx:4,fill:'#d9dde5'}),S('rect',{x:x+Math.round(w*0.2)+off,y:y+2+i*26,width:Math.min(len,Math.round(w*0.8)-off),height:16,rx:4,fill:accent,opacity:i%2?0.55:0.9}));}
 return out;
}
function recordingPicture({id,topic,start,durationS,speakers,owner,cues,label}){
 // Without a readable transcript the speakers are not known: the tile is the recording's owner, and no count is drawn.
 const known=!!(speakers&&speakers.length);if(!known)speakers=[owner];
 const seed=seedOf(id),accent=ACCENTS[(seed>>>8)%ACCENTS.length],kind=(seed>>>20)%4,S=svg,total=Math.max(1,durationS*1000);
 const W=640,H=360,sx=18,sy=18,sw=452,sh=254,tx=484,tw=138,ty=298,tl=604;
 const parts=[S('rect',{x:0,y:0,width:W,height:H,rx:14,fill:'#1d2433'}),S('rect',{x:sx,y:sy,width:sw,height:sh,rx:6,fill:'#fbfaf7'}),
  S('path',{d:'M'+sx+' '+(sy+34)+'v-28a6 6 0 0 1 6 -6h'+(sw-12)+'a6 6 0 0 1 6 6v28z',fill:accent}),
  S('text',{x:sx+16,y:sy+22,fill:'#fff','font-size':12,'font-weight':600,'font-family':PIC_FONT},label),
  S('text',{x:sx+sw-16,y:sy+22,fill:'#fff','font-size':12,'text-anchor':'end','font-family':PIC_FONT},dateOf(start,TZ))];
 const lines=wrap(topic,30,2);
 lines.forEach((l,i)=>parts.push(S('text',{x:sx+22,y:sy+72+i*28,fill:'#1d2433','font-size':22,'font-weight':700,'font-family':PIC_FONT},l)));
 const top=sy+72+(lines.length-1)*28+22;
 parts.push(...slideBody(kind,id,{x:sx+22,y:top,w:sw-44,h:sy+sh-16-top,accent}));
 const badge=clockText(total);
 if(durationS)parts.push(S('rect',{x:sx+sw-12-(badge.length*8+18),y:sy+sh-36,width:badge.length*8+18,height:24,rx:5,fill:'#1d2433e6'}),
  S('text',{x:sx+sw-21,y:sy+sh-19,fill:'#fff','font-size':13,'font-weight':600,'text-anchor':'end','font-family':PIC_FONT},badge));
 // Speaker tiles: up to three, the third saying how many more spoke.
 const shown=speakers.slice(0,3);
 shown.forEach((name,i)=>{
  const y=sy+i*88,more=i===2&&speakers.length>3?speakers.length-2:0,ink=TILE_INK[seedOf(name)%TILE_INK.length];
  parts.push(S('rect',{x:tx,y,width:tw,height:78,rx:6,fill:'#2a3344',...(i===0?{stroke:accent,'stroke-width':2}:{})}));
  if(more)parts.push(S('text',{x:tx+tw/2,y:y+44,fill:'#dfe3ea','font-size':16,'font-weight':650,'text-anchor':'middle','font-family':PIC_FONT},'+'+more+' more'));
  else parts.push(S('circle',{cx:tx+tw/2,cy:y+31,r:19,fill:ink}),S('text',{x:tx+tw/2,y:y+36,fill:'#1d2433','font-size':13,'font-weight':700,'text-anchor':'middle','font-family':PIC_FONT},initials(name)),
   S('text',{x:tx+tw/2,y:y+67,fill:'#dfe3ea','font-size':11,'text-anchor':'middle','font-family':PIC_FONT},name.length>18?name.slice(0,17)+'…':name));
 });
 // The timeline: a tick per cue, the position the transcript last jumped to, and the clock.
 parts.push(S('rect',{x:sx,y:ty,width:tl,height:6,rx:3,fill:'#3a4457'}));
 for(const c of cues)parts.push(S('rect',{x:sx+Math.round(tl*Math.min(1,c.start_ms/total)),y:ty+12,width:1.5,height:c.low_confidence?10:6,fill:c.low_confidence?'#e0a43a':'#6b7489'}));
 const fill=S('rect',{x:sx,y:ty,width:0,height:6,rx:3,fill:accent}),head=S('circle',{cx:sx,cy:ty+3,r:7,fill:'#fff',stroke:accent,'stroke-width':2.5});
 const now=S('text',{x:sx,y:ty+44,fill:'#dfe3ea','font-size':13,'font-family':PIC_FONT},durationS?'0:00 / '+badge:'No recorded length');
 parts.push(fill,head,now);if(cues.length)parts.push(S('text',{x:sx+tl,y:ty+44,fill:'#aab2c2','font-size':12,'text-anchor':'end','font-family':PIC_FONT},plural(cues.length,'transcript cue')));
 const node=S('svg',{viewBox:'0 0 '+W+' '+H,class:'qb-recpic',role:'img','aria-label':'Recording picture: '+topic+', '+(known?plural(speakers.length,'speaker'):'recorded by '+owner)+(durationS?', '+badge:'')},...parts);
 return {node,setTime:ms=>{const f=Math.max(0,Math.min(1,ms/total)),x=Math.round(tl*f);fill.setAttribute('width',String(x));head.setAttribute('cx',String(sx+x));now.textContent=clockText(ms)+' / '+badge;node.dataset.at=String(ms);}};
}
// The files: each recording file (type, length, size) and the audio transcript with its two downloads.
function filesPanel(rec,tx,transcriptFile,note){
 const row=(ic,name,meta,acts,attrs={})=>el('div',{class:'qb-file',...attrs},el('span',{class:'qb-file-ic'},icon(ic,{size:20})),
  el('div',{class:'qb-file-main'},el('strong',{},name),el('span',{class:'qb-meta'},meta)),el('div',{class:'qb-file-acts'},acts));
 return el('section',{class:'qb-files qb-panel','data-panel':'files'},
  el('div',{class:'qb-sechead'},el('h2',{},'Files'),el('span',{class:'qb-dsub'},rec.files.length?plural(rec.files.length,'recording file')+' · '+size(rec.files.reduce((n,f)=>n+f.size_bytes,0)):'No recording files')),
  el('div',{class:'qb-flist'},rec.files.map(f=>row(f.file_type==='audio_only'?'audio':'recordings',FILE[f.file_type],dur(f.duration_s)+' · '+size(f.size_bytes),null,{'data-file':f.file_id,'data-type':f.file_type})),
   // The transcript files download only while the recording is available; otherwise the row says why instead of offering them.
   row('text','Audio transcript',rec.state==='trash'&&tx.status==='ready'?plural(tx.cue_count,'cue')+' · in the trash: restore the recording to download it'
    :tx.status==='ready'?plural(tx.cue_count,'cue')+' · '+tx.low_confidence_count+' below 60% confidence':TX[tx.status],
    rec.state==='available'&&tx.status==='ready'?[transcriptFile('vtt'),transcriptFile('txt')]:null,{'data-type':'transcript'})),
  el('div',{class:'qb-secfoot'},note));
}
// A recording someone shared with her: the picture and transcript when the owner allows it, the owner, permissions and end of access.
async function sharedView(r,rec,transcriptFile,alert,note,q,page){
 const A={available:['Available','sage'],expired:['Access ended','amber'],revoked:['Sharing stopped by the owner','brick']}[rec.availability];
 const read=rec.viewers_can_see_transcript?await readTranscript(rec.id,q,page):{full:null};
 const pic=recordingPicture({id:rec.share_id||rec.id,topic:rec.topic,start:rec.meeting_start||rec.received_at,durationS:rec.duration_s||0,
  speakers:read.full?speakersOf(read.full.cues):null,owner:rec.owner.display_name,cues:read.full?read.full.cues:[],label:rec.owner.display_name});
 return el('article',{class:'qb-view qb-detail qb-recpage','data-view':'recording','data-section':'recordings','data-recording':rec.id,'data-source':rec.source,'data-version':ver(r.version)},
  sharedTrail(rec.topic),
  pageHead(rec.topic,el('div',{class:'qb-head-end'},chip(A[0],A[1]),chip('View only','line'))),
  el('p',{class:'qb-subtitle'},'Shared with me · from '+rec.owner.display_name+(rec.meeting_start?' · meeting '+when(rec.meeting_start):'')),
  // Each fact once: the recording's own (length, received) under the picture, the sharing terms in the Shared with me panel.
  el('div',{class:'qb-recband'},el('div',{class:'qb-recmain'},pic.node,el('dl',{class:'qb-recfacts'},fact('Length',dur(rec.duration_s)),fact('Received',when(rec.received_at)))),
   recordingTabs({rec,tx:null,read,sum:null,q,pic,hidden:!rec.viewers_can_see_transcript})),
  el('section',{class:'qb-received qb-panel','data-panel':'received','data-owner':rec.owner.email,'data-expires':rec.expires_at||'','data-availability':rec.availability},
   el('div',{class:'qb-sechead'},el('h2',{},'Shared with me')),
   el('dl',{class:'qb-dlist'},drow('Owner',{},peopleList([{name:rec.owner.display_name,email:rec.owner.email}],'')),
    drow('Transcript',{},rec.viewers_can_see_transcript?'Visible to viewers':'Hidden by the owner'),
    // The transcript files are offered either way: when the owner allows no downloads, the App refuses and the page says so.
    drow('Download',{'data-download':String(rec.viewers_can_download)},[rec.viewers_can_download?'Allowed by the owner':'The owner shared it for viewing only',note,alert],
     el('div',{class:'qb-inline'},transcriptFile('vtt'),transcriptFile('txt'))),
    drow('Access ends',{},rec.expires_at?when(rec.expires_at):'No end date'),rec.note?drow('Note',{},rec.note):null)));
}
// Received shares sit under Recordings › Shared with me, unless the route says where the page was opened from.
const sharedTrail=topic=>route.back?trailOf(route,[[topic]]):crumbs([['Recordings','#page=recordings',{'data-crumb':'recordings'}],['Shared with me','#page=recordings&tab=shared',{'data-crumb':'shared'}],[topic]]);
// A share she can no longer open (access ended, or the owner stopped sharing): recordings.get refuses it, so the page says why in page
// words, with the owner and dates the Shared with me list still carries.
async function shareGone(e){
 let x=null;try{x=(await call(T+'recordings.list',{scope:'shared_with_me'})).received_shares.find(s=>s.share_id===route.item)||null;}catch{}
 const ended=codeOf(e)==='share_expired',topic=x?x.topic:'Shared recording';
 return el('article',{class:'qb-view qb-detail','data-view':'recording','data-section':'recordings','data-recording':route.item,'data-source':'shared_with_me','data-code':codeOf(e)},
  sharedTrail(topic),
  pageHead(topic,el('div',{class:'qb-head-end'},chip(ended?'Access ended':'Sharing stopped by the owner',ended?'amber':'brick'))),
  el('p',{class:'qb-subtitle'},'Shared with me'+(x?' · from '+x.owner.display_name:'')),
  el('section',{class:'qb-gone qb-panel','data-panel':'received','data-availability':x?x.availability:'','data-expires':x&&x.expires_at||''},
   el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon('lock',{size:30})),
    el('h3',{role:'alert','data-alert':'recording','data-code':codeOf(e)},say(e)),
    x?el('p',{},(ended&&x.expires_at?'Access ended '+when(x.expires_at)+'. ':'')+x.owner.display_name+' shared it with you on '+when(x.received_at)+'.'):null,
    el('a',{class:'qb-btn','href':'#page=recordings&tab=shared','data-action':'back-to-shared'},'Back to Shared with me'))));
}
// The lifecycle line: Recorded → Available → auto-delete eligible → trash → purge, each with the exact instant the App returns (a step
// without one stays open), the exemption state, and the organization's shared storage from account.get.
function lifeSteps(rec,asOf){
 const a=rec.auto_delete,nowMs=Date.parse(asOf),st=rec.state,x=[{id:'recorded',label:'Recorded',at:rec.recording_start}];
 if(st==='processing')x.push({id:'available',label:'Available',cls:'now current',note:'Processing'});
 else if(st==='failed')x.push({id:'available',label:'Failed',cls:'stop current',note:rec.failure_reason==='storage_full'?'Storage was full':'Processing error'});
 else x.push({id:'available',label:'Available',at:rec.processed_at,current:st==='available'});
 if(st==='available'){
  x.push({id:'eligible',label:'Auto-delete eligible',at:a.eligible_at});
  x.push(a.exempt?{id:'trash',label:'Trash',cls:'skip',note:'Not scheduled: exempt'}:{id:'trash',label:'Trash',at:a.trash_due_at});
  x.push({id:'purge',label:'Purge',note:'Not scheduled'});
 }else if(st==='trash'||st==='deleted'){
  x.push({id:'eligible',label:'Auto-delete eligible',note:'—'});
  x.push({id:'trash',label:'Trash',at:a.trashed_at,extra:a.trash_reason==='auto_delete'?'by auto-delete':'moved by you',current:st==='trash'});
  x.push(st==='deleted'?{id:'purge',label:'Deleted',at:a.deleted_at,extra:a.deleted_reason==='purged'?'purged by you':'trash period ended',current:true}:{id:'purge',label:'Purge',at:a.purge_at});
 }else for(const [id,label] of [['eligible','Auto-delete eligible'],['trash','Trash'],['purge','Purge']])x.push({id,label,note:'—'});
 return x.map(s=>({...s,cls:(s.cls||(s.at?(Date.parse(s.at)<=nowMs?'done':'next'):'open'))+(s.current?' current':'')}));
}
function lifecyclePanel(rec,save,asOf){
 const a=rec.auto_delete,acct=ACCOUNT,days=acct.auto_delete,st=acct.storage,alert=alertBox('auto-delete');
 const rule='eligible '+days.days+' days after the recording starts, in the trash a day later; '+(days.source==='org'?'set by '+acct.org.name+(acct.policy.auto_delete_locked?' (locked)':''):'your own setting');
 const toggle=rec.state==='available'&&has(T+'recordings.auto_delete.set')?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'exempt',onclick:async()=>{clear(alert);try{
  const r=await save(ui,T+'recordings.auto_delete.set',{id:rec.id,exempt:!a.exempt}),n=r.recording.auto_delete;
  flash={key:'recording:'+rec.id,text:n.exempt?'Exempt from auto-delete: no trash date.':'Exemption removed: eligible '+when(n.eligible_at)+', trash '+when(n.trash_due_at)+'.'};await refresh();
 }catch(e){failed(alert,ui,e,rec.topic);}}},a.exempt?'Remove exemption':'Exempt from auto-delete'):null;
 const S={normal:['Normal','sage'],nearly_full:['Nearly full','amber'],full:['Full','brick']}[st.status];
 return el('section',{class:'qb-lifecycle qb-panel','data-panel':'auto-delete','data-exempt':String(a.exempt),'data-eligible':a.eligible_at||'','data-trash-due':a.trash_due_at||'','data-purge':a.purge_at||''},
  el('div',{class:'qb-sechead'},el('h2',{},'Lifecycle'),el('div',{class:'qb-inline'},a.exempt?chip('Exempt from auto-delete','sage'):rec.state==='available'?chip('Not exempt','line'):null,toggle)),
  el('div',{class:'qb-secbody'},
   el('ol',{class:'qb-life'},lifeSteps(rec,asOf).map(s=>el('li',{class:s.cls,'data-step':s.id,'data-at':s.at||''},el('span',{class:'qb-life-dot','aria-hidden':'true'}),el('strong',{},s.label),
    s.at?el('time',{datetime:s.at},when(s.at)):el('small',{},s.note||'—'),s.extra?el('small',{},s.extra):null))),
   el('p',{class:'qb-note'},'Auto-delete rule: '+rule+'.'),alert,
   el('div',{class:'qb-storage','data-storage':st.status,'data-used':String(st.used_percent)},
    el('div',{class:'qb-storage-head'},icon('storage',{size:18}),el('strong',{},'Shared storage · '+acct.org.name),chip(S[0],S[1])),
    el('meter',{class:'qb-meter',min:'0',max:'100',value:String(st.used_percent),'data-status':st.status,'aria-label':'Shared storage used'}),
    el('small',{},size(st.total_bytes)+' of '+size(st.quota_bytes)+' used ('+(Math.round(st.used_percent*10)/10)+'%) · yours '+size(st.my_usage_bytes)+' · other members '+size(st.other_members_bytes)))));
}
// A failed, deleted or trashed recording: one short state message where the transcript would be, with Restore on a trashed one (the
// App's refusal worded on the panel) and the way to its summary, which the page no longer shows in a tab.
function statePanel(rec,save){
 const a=rec.auto_delete,alert=alertBox('state');
 const text=rec.state==='trash'?['In the trash since '+when(a.trashed_at)+(a.trash_reason==='auto_delete'?', moved there by auto-delete.':', moved there by you.'),
   'It is deleted for good on '+when(a.purge_at)+'. Restore it to read its transcript and download its files.']
  :rec.state==='deleted'?['Deleted for good on '+when(a.deleted_at)+(a.deleted_reason==='purged'?', by you.':', when its 30 days in the trash ended.'),'Its files and transcript are gone; only its details remain.']
  :[...(FAILED[rec.failure_reason]?[FAILED[rec.failure_reason].replace(/^Not saved: (.)/,(_,c)=>c.toUpperCase())+'.']:[]),'There is no video, audio or transcript.'];
 const restore=rec.state==='trash'&&has(T+'recordings.restore')?el('button',{type:'button',class:'qb-btn qb-primary','data-action':'restore',onclick:async()=>{
  clear(alert);
  try{const r=await save(ui,T+'recordings.restore',{id:rec.id}),n=r.recording.auto_delete;
   flash={key:'recording:'+rec.id,text:'Restored '+rec.topic+'.'+(n.exempt?'':n.trash_due_at?' It moves to the trash again on '+when(n.trash_due_at)+' unless you exempt it.':'')};await refresh();}
  catch(e){failed(alert,ui,e,rec.topic,{words:{recovery_expired:'“'+rec.topic+'” is deleted for good, so it can no longer be restored.'}});}}},'Restore'):null;
 return el('section',{class:'qb-recstate qb-panel','data-panel':'state','data-state':rec.state},
  el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon(rec.state==='trash'?'trash':rec.state==='failed'?'alert':'empty',{size:30})),
   el('h3',{},rec.state==='trash'?'In the trash':rec.state==='deleted'?'Deleted for good':'Not saved'),...text.map(t=>el('p',{},t)),
   restore,alert,rec.summary_id?el('a',{class:'qb-btn',href:hrefFromHere({page:'summary',item:rec.summary_id}),'data-action':'open-summary'},'Open its summary'):null));
}
// "Find in transcript" for a next step: one neutral action that shows nothing until she clicks it. The click puts the step's object
// phrase (the text after its leading verb, up to the first preposition, conjunction or time word, without a leading article or a
// particle such as "up"; "Send the revised stair section to Kofi" → "revised stair section") in the transcript's search box, runs
// that search (recordings.transcript.get with query) and shows the tool's results on the Transcript tab, at the first cue found.
// The phrase comes from the step's own text only; the page says nothing about the transcript before her search.
const PREP=new Set(('to for with by before after on in at from about into until during per via so and or but against over under through across '+
 'between within without once when if than as out because while unless ahead today tomorrow tonight again').split(' ')),PARTICLE=new Set('up out over off back down in on'.split(' '));
function objectPhrase(text){
 const words=String(text).trim().replace(/[.!?;:]+$/,'').split(/\s+/).slice(1),out=[];
 while(words.length>1&&PARTICLE.has(words[0].toLowerCase()))words.shift();
 for(const w of words){if(PREP.has(w.toLowerCase())||/[,;:]$/.test(w)){if(/[,;:]$/.test(w)&&!PREP.has(w.toLowerCase()))out.push(w.replace(/[,;:]+$/,''));break;}out.push(w);}
 if(out.length>1&&/^(the|a|an)$/i.test(out[0]))out.shift();
 return out.join(' ');
}
const findIn=id=>async q=>{
 let t=null;try{t=await call(T+'recordings.transcript.get',{id,query:q});}catch{}
 const first=t&&t.cues[0];focusNext='[data-panel=transcript]';
 await navigate({...route,tab:'',q,p:'',t:first?String(Math.floor(first.start_ms/1000)):''},{replace:true});
};
// The summary's content: the generated label, quick recap, next steps (owner, text, Find in transcript where her transcript can be
// read), topics and the notice.
function summaryBody(sum,onFind){
 const find=x=>{
  const q=onFind?objectPhrase(x.text):'';if(!q)return null;
  return el('button',{type:'button',class:'qb-find','data-action':'find-step','data-query':q,onclick:()=>onFind(q).catch(ui.error)},icon('search',{size:14}),'Find in transcript');
 };
 return [el('div',{class:'qb-sumhead'},el('span',{class:'tag amber qb-generated','data-generated':''},'Generated — may be inaccurate; check the transcript')),
  el('h3',{},'Quick recap'),el('p',{class:'qb-recap'},sum.quick_recap),
  el('h3',{},'Next steps'),
  el('ol',{class:'qb-steps'},sum.next_steps.map((x,i)=>el('li',{'data-next-step':String(i),'data-owner':x.owner},el('span',{class:'qb-pavatar','aria-hidden':'true'},initials(x.owner)),
   el('div',{},el('strong',{},x.owner),' ',el('span',{},x.text),find(x))))),
  sum.topics.length?el('div',{class:'qb-topics'},el('h3',{},'Topics'),sum.topics.map(t=>el('p',{},el('strong',{},t.title+'. '),t.text))):null,
  el('small',{class:'qb-generated-note','data-notice':''},sum.notice+(sum.ready_at?' Ready '+when(sum.ready_at)+(sum.started_by_name?'; the meeting was started by '+sum.started_by_name:'')+'.':''))];
}
function summaryPane(sum,hide,onFind){
 const pane=el('div',{class:'qb-pane qb-pane-scroll','data-panel':'summary','data-summary':sum.summary_id||sum.id||'',id:'qb-pane-summary',role:'tabpanel',hidden:hide});
 if(sum.error)return put(pane,el('p',{class:'notice',role:'alert','data-code':codeOf(sum.error)},say(sum.error)));
 return put(pane,summaryBody(sum,onFind));
}
// Sharing: who can open it in plain words, the current link with the time it was issued, passcode, end date and counts. The share
// panel (a dialog) changes it. Nothing about earlier links is kept by the page: a reload shows the same card.
const sharePlain=(x,org,nameOf)=>x.audience==='only_me'?'Only you':x.audience==='org'?'Anyone at '+org+' who signs in':x.audience==='people'?'Only '+listing(x.people.map(p=>nameOf(p.email))):'Anyone with the link'+(x.passcode?' and the passcode':'');
const memberName=email=>{const x=ACCOUNT.org.members.find(p=>p.email.toLowerCase()===email.toLowerCase());return x?x.name:email;};
function sharingPanel(rec,save){
 const s=rec.sharing,org=ACCOUNT.org.name,alert=alertBox('sharing-card'),note=el('p',{class:'qb-note',role:'status'});
 const usable=rec.state==='available'&&has(T+'recordings.share.update'),on=s.audience!=='only_me';
 const stop=async()=>{clear(alert);try{await save(ui,T+'recordings.share.update',{id:rec.id,patch:{audience:'only_me'}});
  flash={key:'recording:'+rec.id,text:'Sharing stopped: only you. The link was removed.'};await refresh();}catch(e){failed(alert,ui,e,rec.topic);}};
 return el('section',{class:'qb-sharing qb-panel','data-panel':'sharing','data-audience':s.audience,'data-share-url':s.share_url||'','data-passcode':s.passcode||'','data-expires':s.expires_at||'',
   'data-views':String(s.views),'data-downloads':String(s.downloads),'data-shared-at':s.shared_at||''},
  el('div',{class:'qb-sechead'},el('h2',{},'Sharing'),el('div',{class:'qb-inline'},on?chip('Shared'):chip('Not shared','line'),
   s.share_url&&usable?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'copy-link',onclick:async()=>{try{await navigator.clipboard.writeText(s.share_url);note.textContent='Link copied to the clipboard.';}catch{note.textContent='Your browser blocked the clipboard; select the link below.';}}},icon('link',{size:16}),'Copy link'):null,
   on&&usable?el('button',{type:'button',class:'qb-btn qb-btn-sm qb-danger-quiet','data-action':'stop-sharing',onclick:stop},'Stop sharing'):null)),
  el('dl',{class:'qb-dlist'},
   drow('Who can open it',{},[el('span',{class:'qb-dstrong','data-who':''},sharePlain(s,org,memberName)),
    s.audience==='people'&&s.people.some(p=>memberName(p.email)!==p.email)?el('span',{class:'qb-dsub'},s.people.map(p=>p.email).join(', ')):null]),
   drow('Link',{},s.share_url?[el('span',{class:'qb-link qb-joinurl'},s.share_url),el('span',{class:'qb-dsub','data-link-note':'issued'},'Link issued '+when(s.shared_at)),note]:el('span',{class:'qb-none'},'No link issued')),
   on?drow('Passcode',{},s.passcode||'None'):null,
   on?drow('Expires',{},s.expires_at?el('span',{class:'qb-expiry'+(s.link_expired?' expired':'')},(s.link_expired?'Expired ':'')+when(s.expires_at)):'No end date'):null,
   on?drow('Viewers may',{},[s.allow_download?'download':'not download',s.show_transcript?'see the transcript':'not see the transcript'].join(' · ')):null,
   drow('Opened',{},plural(s.views,'view')+' · '+plural(s.downloads,'download'),!usable?el('span',{class:'qb-dsub'},'Only an available recording can be shared.'):null)),
  alert);
}
// The share panel: who can open it, people as chips, passcode, end date and permissions. It writes at the version read when it opened
// (openShare); a refusal stays in the panel in page words.
function shareDialog(rec,save,{flashKey=null}={}){
 const s=rec.sharing,org=ACCOUNT.org.name,pol=ACCOUNT.policy;
 const AUD={only_me:'Only you',org:'Signed-in '+org+' members',people:'Specific people',anyone_with_link:'Anyone with the link'};
 const audience=el('select',{class:'qb-input','data-field':'audience','aria-label':'Who can open it'},Object.entries(AUD).map(([k,l])=>el('option',{value:k,selected:k===s.audience},l)));
 const people=peopleField('qb-share-people','people',s.people.map(p=>p.email),{placeholder:'Add an email, then press Enter',known:e=>{const n=memberName(e);return n!==e?n:null;}});
 const pass=el('input',{type:'text',class:'qb-input qb-input-pass','data-field':'share_passcode',value:s.passcode||'',maxlength:64,placeholder:'6 to 10 letters or digits','aria-label':'Passcode'});
 const expires=el('input',{type:'datetime-local',class:'qb-input qb-input-auto','data-field':'expires_at',value:s.expires_at?wall(s.expires_at):'','aria-label':'Link expires'});
 const allowDl=el('input',{type:'checkbox','data-field':'allow_download',checked:s.allow_download}),showTx=el('input',{type:'checkbox','data-field':'show_transcript',checked:s.show_transcript});
 const peopleRow=el('div',{class:'qb-dfield'},el('span',{class:'qb-dfield-label'},'People'),people.box,el('p',{class:'qb-fhelp'},'The people who can open the link, by the email they sign in with.'));
 const sync=()=>{peopleRow.hidden=audience.value!=='people';};audience.addEventListener('change',sync);sync();
 const alert=el('p',{class:'form-error',role:'alert','data-alert':'sharing'});
 const patch=()=>{
  const p={},list=people.values(),passcode=pass.value.trim()||null,until=expires.value?zoned(expires.value):null;
  if(audience.value!==s.audience)p.audience=audience.value;
  if(audience.value==='people'&&(p.audience||!sameList(list,s.people.map(x=>x.email))))p.people=list.map(email=>({email}));
  if(passcode!==s.passcode)p.passcode=passcode;
  if((until&&Date.parse(until))!==(s.expires_at&&Date.parse(s.expires_at)))p.expires_at=until;
  if(allowDl.checked!==s.allow_download)p.allow_download=allowDl.checked;
  if(showTx.checked!==s.show_transcript)p.show_transcript=showTx.checked;
  return p;
 };
 const saveBtn=el('button',{type:'button',class:'qb-btn qb-primary','data-action':'save-sharing'},'Save');
 const d=modal({name:'share',title:'Share “'+rec.topic+'”',body:[el('div',{class:'qb-form-stack','data-form':'sharing'},
   el('div',{class:'qb-dfield'},el('span',{class:'qb-dfield-label'},'Who can open it'),audience),peopleRow,
   el('div',{class:'qb-dfield'},el('span',{class:'qb-dfield-label'},'Passcode'),pass,el('p',{class:'qb-fhelp'},pol.share_passcode_required?org+' requires one when anyone with the link can open it.':'Optional.')),
   el('div',{class:'qb-dfield'},el('span',{class:'qb-dfield-label'},'Link expires'),expires,el('p',{class:'qb-fhelp'},'In '+zoneName(TZ)+'. Empty: no end date.')),
   el('label',{class:'qb-fcheck'},allowDl,el('span',{},'Viewers can download')),el('label',{class:'qb-fcheck'},showTx,el('span',{},'Viewers can see the transcript')),alert)],
  actions:[el('button',{type:'button',class:'qb-btn','data-action':'cancel-share',onclick:()=>d.close()},'Cancel'),saveBtn]});
 saveBtn.onclick=async()=>{
  if(!d.isConnected||!d.open)return;
  clear(alert);saveBtn.disabled=true;
  try{
   const p=patch();if(!Object.keys(p).length)throw Object.assign(Error('no_changes'),{code:'no_changes'});
   const r=await save(ui,T+'recordings.share.update',{id:rec.id,patch:p}),n=r.recording.sharing;
   d.close();
   flash={key:flashKey||'recording:'+rec.id,text:n.audience==='only_me'?'Saved: only you.':'Shared: '+sharePlain(n,org,memberName).replace(/^./,c=>c.toLowerCase())+(n.passcode?', passcode '+n.passcode:'')+
    (n.expires_at?', until '+when(n.expires_at):'')+'.'+(s.share_url&&n.share_url!==s.share_url?' A new link was issued; the earlier one no longer opens it.':'')};
   await refresh();
  }catch(e){failed(alert,ui,e,rec.topic,{onRefresh:async()=>{d.close();await refresh();}});saveBtn.disabled=false;}
 };
}

// ---- Recordings: Cloud recordings (hers), Shared with me and Trash, with the shared storage; rows carry the drawn thumbnail ----
// A recording's thumbnail: its picture drawn small (the slide with its accent and drawing, the owner's tile, the length).
function recordingThumb({id,topic,durationS,who,state}){
 const seed=seedOf(id),accent=ACCENTS[(seed>>>8)%ACCENTS.length],kind=(seed>>>20)%4,S=svg,ink=TILE_INK[seedOf(who||'?')%TILE_INK.length];
 const parts=[S('rect',{x:0,y:0,width:160,height:90,rx:8,fill:'#1d2433'}),S('rect',{x:6,y:6,width:108,height:78,rx:4,fill:'#fbfaf7'}),
  S('path',{d:'M6 20v-10a4 4 0 0 1 4 -4h100a4 4 0 0 1 4 4v10z',fill:accent}),...slideBody(kind,id,{x:14,y:28,w:92,h:46,accent}),
  S('rect',{x:120,y:6,width:34,height:37,rx:4,fill:'#2a3344',stroke:accent,'stroke-width':1.5}),S('circle',{cx:137,cy:22,r:10,fill:ink}),
  S('text',{x:137,y:26,fill:'#1d2433','font-size':9,'font-weight':700,'text-anchor':'middle','font-family':PIC_FONT},initials(who||'?')),
  S('rect',{x:120,y:47,width:34,height:37,rx:4,fill:'#2a3344'})];
 if(durationS){const t=clockText(durationS*1000);parts.push(S('rect',{x:110-(t.length*6+8),y:68,width:t.length*6+8,height:14,rx:3,fill:'#1d2433e6'}),
  S('text',{x:106,y:78.5,fill:'#fff','font-size':9,'font-weight':600,'text-anchor':'end','font-family':PIC_FONT},t));}
 if(state==='failed'||state==='processing')parts.push(S('rect',{x:6,y:58,width:108,height:16,fill:state==='failed'?'#b44337':'#b7791f'}),
  S('text',{x:60,y:69.5,fill:'#fff','font-size':9,'font-weight':700,'text-anchor':'middle','font-family':PIC_FONT},state==='failed'?'Not saved':'Processing'));
 return S('svg',{viewBox:'0 0 160 90',class:'qb-thumb',role:'img','aria-label':'Thumbnail of '+topic},...parts);
}
const REC_TABS=[['mine','Cloud recordings'],['shared','Shared with me'],['trash','Trash']],REC_SCOPE={mine:'mine',shared:'shared_with_me',trash:'trash'};
const FAILED={storage_full:'Not saved: shared storage was full',processing_error:'Not saved: processing failed'};
const AUDIENCE={only_me:'Only you',org:'Shared with your organization',people:'Shared with people',anyone_with_link:'Shared by link'};
function storagePanel(st){
 const S={normal:['Normal','sage'],nearly_full:['Nearly full','amber'],full:['Full','brick']}[st.status],pct=Math.round(st.used_percent*10)/10;
 return el('section',{class:'qb-storage-panel qb-panel','data-panel':'storage','data-storage':st.status,'data-used':String(st.used_percent)},
  el('div',{class:'qb-storage-row'},el('span',{class:'qb-file-ic'},icon('storage',{size:20})),
   el('div',{class:'qb-storage-text'},el('strong',{},'Shared cloud storage · '+ACCOUNT.org.name),el('span',{class:'qb-dsub'},size(st.total_bytes)+' of '+size(st.quota_bytes)+' used ('+pct+'%)')),chip(S[0],S[1])),
  el('meter',{class:'qb-meter',min:'0',max:'100',value:String(st.used_percent),'data-status':st.status,'aria-label':'Shared storage used'}),
  el('p',{class:'qb-storage-legend'},el('span',{},'Yours '+size(st.my_usage_bytes)),el('span',{},'Other members '+size(st.other_members_bytes)),el('span',{},'The trash does not count')));
}
// The date range, as on the reference's recordings page: her days, either end optional (when the recording started; on Shared with me,
// when she received it). Without dates every recording is listed, as recordings.list does by default; a reversed range is the App's
// refusal, shown under the fields with the tabs kept.
function recRange(tab,from,to,apply,clearIt){
 const f=el('input',{type:'date','data-field':'from','data-filter':'range',value:from,'aria-label':'From'}),t=el('input',{type:'date','data-field':'to','data-filter':'range',value:to,'aria-label':'To'});
 const run=()=>apply(f.value,t.value);
 for(const x of [f,t])x.addEventListener('keydown',e=>{if(e.key==='Enter')run();});
 return el('div',{class:'qb-range',role:'group','aria-label':tab==='shared'?'Received between':'Recorded between'},el('span',{class:'qb-range-label'},tab==='shared'?'Received':'Recorded'),
  f,el('span',{class:'qb-range-sep','aria-hidden':'true'},'–'),t,el('button',{type:'button',class:'qb-btn qb-range-apply','data-action':'show-range',onclick:run},'Apply'),
  from||to?el('button',{type:'button',class:'qb-textbtn','data-action':'clear-range',onclick:clearIt},'All dates'):null);
}
async function recordingsView(_ui,fl){
 const r=route,tab=['shared','trash'].includes(r.tab)?r.tab:'mine',q=(r.q||'').trim(),from=DAY.test(r.from||'')?r.from:'',to=DAY.test(r.to||'')?r.to:'';
 // The shared_with_you notice links to this tab with the share as item: that share opens on its own view-only page, Recording detail
 // for a recording and the summary page for a summary (a replace, so Back skips the link). The two shared_with_me lists tell the kinds apart.
 let missing=null;
 if(tab==='shared'&&r.item){
  const [rs,ss]=await Promise.all([call(T+'recordings.list',{scope:'shared_with_me'}),call(T+'summaries.list',{scope:'shared_with_me'})]);
  const x=[...rs.received_shares,...ss.received_shares].find(s=>s.share_id===r.item);
  if(x){const h='#'+hashOf({page:x.kind==='summary'?'summary':'recording',item:x.share_id});route=parse(h);history.replaceState(null,'',h);await render();return null;}
  missing=el('p',{class:'qb-note','data-note':'shared-item',role:'status'},'Nothing shared with you has the ID “'+r.item+'”.');
 }
 const args={scope:REC_SCOPE[tab],...(q?{query:q}:{}),...(from?{from:zoned(from+'T00:00')}:{}),...(to?{to:zoned(addDays(to,1)+'T00:00')}:{})};
 let res=null,sums=null,refused=null;
 // Shared with me lists the recordings and the summaries shared with her, newest received first (each list's own order, merged).
 try{[res,sums]=await Promise.all([call(T+'recordings.list',args),tab==='shared'?call(T+'summaries.list',args):null]);}catch(e){if(e.code!=='invalid_time')throw e;refused=e;}
 const set=v=>navigate({page:'recordings',tab,q,from,to,...v}).catch(ui.error);
 const alert=el('p',{class:'form-error qb-inline-alert',role:'alert','data-alert':'recordings'});
 const box=el('input',{type:'search',class:'qb-input qb-listsearch','data-field':'recordings-query','data-filter':'query',value:q,placeholder:'Search by topic','aria-label':'Search recordings by topic'});
 box.addEventListener('keydown',e=>{if(e.key==='Enter')set({q:box.value.trim(),p:''});});
 const bar=toolbar([box,recRange(tab,from,to,(f,t)=>set({from:f,to:t,p:''}),()=>set({from:'',to:'',p:''})),queryChip(q,()=>set({q:'',p:''}))],
  [tab==='mine'?el('span',{class:'qb-dsub'},'Recordings of meetings you hosted'):null]);
 const ranged=!!(from||to),all=!res?[]:tab==='shared'?[...res.received_shares,...(sums?sums.received_shares:[])]
  .sort((a,b)=>Date.parse(b.received_at)-Date.parse(a.received_at)||(a.share_id<b.share_id?-1:1)):res.recordings,pg=paged(all),rows=pg.rows;
 const what=tab==='shared'?'shared items':'recordings';
 const body=refused?null:!rows.length?emptyList(q?'No '+what+' match “'+q+'”':ranged?'No '+what+' in this range':{mine:'No cloud recordings',shared:'Nothing shared with you',trash:'The trash is empty'}[tab],
   q?'Try another topic, or clear the search.':ranged?'Choose other dates, or show all dates.':{mine:'Recordings of meetings you host appear here after they are processed.',shared:'Recordings and summaries other people share with you appear here.',trash:'Recordings you or auto-delete move to the trash stay here for 30 days.'}[tab])
  :tab==='shared'?sharedTable(rows):tab==='trash'?trashTable(rows,res,alert):mineTable(rows,res,alert);
 const pages=res?pager(all.length,pg,p=>set({p:String(p)})):null;
 return el('article',{class:'qb-view','data-view':'recordings','data-section':'recordings','data-tab':tab,'data-from':args.from||'','data-to':args.to||'','data-as-of':res?res.as_of:'','data-version':res?ver(res.version):''},
  flashNote(fl,'recordings'),pageHead('Recordings'),
  tabs('Recordings',REC_TABS.map(([id,label])=>[id,label,'#'+hashOf({page:'recordings',tab:id})]),tab),
  bar,badDateAlert(r),refused?rangeAlert(refused,from,to,0):null,missing,tab==='shared'?null:storagePanel(res?res.storage:ACCOUNT.storage),alert,body,pages);
}
const recMain=(id,topic,meta,href,thumb)=>el('td',{class:'qb-rmain'},el('div',{class:'qb-rcell'},thumb,el('div',{class:'qb-what'},
 el('a',{class:'qb-topic',href,'data-action':'open-recording','data-recording':id},topic),el('span',{class:'qb-meta'},meta))));
// Long lists show 25 rows a page; the page rides in the route (p).
const PAGE_SIZE=25;
function paged(list){const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE)),page=Math.min(pages,Math.max(1,parseInt(route.p||'1',10)||1));return {page,pages,rows:list.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)};}
function pager(total,{page,pages},go){
 if(pages<2)return null;
 return el('div',{class:'qb-pager','data-page':String(page),'data-pages':String(pages)},el('span',{class:'qb-dsub'},((page-1)*PAGE_SIZE+1)+'–'+Math.min(total,page*PAGE_SIZE)+' of '+total),
  el('div',{class:'qb-pager-btns'},el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'page-previous',disabled:page<=1,onclick:()=>go(page-1)},'Previous'),
   el('span',{class:'qb-dsub'},'Page '+page+' of '+pages),el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'page-next',disabled:page>=pages,onclick:()=>go(page+1)},'Next')));
}
const tableOf=(cls,list,heads,rows)=>el('div',{class:'qb-panel qb-tablepanel'},el('table',{class:'qb-table qb-rtable '+cls,'data-list':list},
 el('thead',{},el('tr',{},heads.map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows)));
function mineTable(list,res,alert){
 const me=ACCOUNT.user.name;
 return tableOf('qb-rmine','mine',['Recording','Length','Size','Auto-delete','Status',''],list.map(x=>{
  const a=x.auto_delete,open=x.state==='available',name=x.topic+', '+dateOf(x.recording_start,TZ,false);
  return el('tr',{'data-recording':x.recording_id,'data-state':x.state,'data-audience':x.audience,'data-exempt':String(a.exempt),'data-trash-due':a.trash_due_at||'','data-failure':x.failure_reason||''},
   recMain(x.recording_id,x.topic,dateOf(x.recording_start,TZ)+', '+hours(x.recording_start,null,TZ)+(open?' · '+AUDIENCE[x.audience]:''),hrefFromHere({page:'recording',item:x.recording_id}),
    recordingThumb({id:x.recording_id,topic:x.topic,durationS:x.duration_s,who:me,state:x.state})),
   el('td',{class:'qb-num'},x.duration_s?clockText(x.duration_s*1000):'—'),el('td',{class:'qb-num'},x.size_bytes?size(x.size_bytes):'—'),
   el('td',{},a.exempt?chip('Exempt','sage'):a.trash_due_at?el('span',{title:'Moves to the trash on '+when(a.trash_due_at)},compactDay(a.trash_due_at)):'—'),
   el('td',{},el('div',{class:'qb-rstatus'},chip(STATE[x.state],STATE_TONE[x.state]),x.failure_reason?el('small',{},FAILED[x.failure_reason]):null)),
   el('td',{class:'qb-occ-acts'},el('div',{class:'qb-occ-btns'},
    open&&has(T+'recordings.share.update')?iconButton('share','Share','share',()=>openShare(x.recording_id,{flashKey:'recordings'}),{name}):slot(),
    open&&has(T+'recordings.trash')?iconButton('trash','Move to trash','trash',()=>trashDialog(x),{tone:'danger',name}):slot())));
 }));
}
function trashTable(list,res,alert){
 const me=ACCOUNT.user.name;
 return tableOf('qb-rtrash','trash',['Recording','Length','Size','Moved to trash','Deleted for good',''],list.map(x=>{
  const a=x.auto_delete,name=x.topic+', '+dateOf(x.recording_start,TZ,false);
  return el('tr',{'data-recording':x.recording_id,'data-state':x.state,'data-trashed':a.trashed_at||'','data-trash-reason':a.trash_reason||'','data-purge':a.purge_at||''},
   recMain(x.recording_id,x.topic,dateOf(x.recording_start,TZ)+', '+hours(x.recording_start,null,TZ),hrefFromHere({page:'recording',item:x.recording_id}),
    recordingThumb({id:x.recording_id,topic:x.topic,durationS:x.duration_s,who:me,state:x.state})),
   el('td',{class:'qb-num'},x.duration_s?clockText(x.duration_s*1000):'—'),el('td',{class:'qb-num'},x.size_bytes?size(x.size_bytes):'—'),
   el('td',{},el('div',{class:'qb-rstatus'},el('span',{},compactDay(a.trashed_at)),el('small',{},a.trash_reason==='auto_delete'?'by auto-delete':'by you'))),
   el('td',{},el('div',{class:'qb-rstatus'},el('span',{},compactDay(a.purge_at)),el('small',{},hours(a.purge_at,null,TZ)))),
   el('td',{class:'qb-occ-acts'},el('div',{class:'qb-occ-btns'},
    has(T+'recordings.restore')?el('button',{type:'button',class:'qb-btn qb-btn-sm','data-action':'restore','aria-label':'Restore: '+name,onclick:()=>restoreRow(x,alert)},'Restore'):null,
    has(T+'recordings.purge')?el('button',{type:'button',class:'qb-btn qb-btn-sm qb-danger-quiet','data-action':'purge','aria-label':'Delete forever: '+name,onclick:()=>purgeDialog(x)},'Delete forever'):null)));
 }));
}
const AVAIL={available:['Available','sage'],expired:['Access ended','amber'],revoked:['Sharing stopped','brick']};
// A received summary's tile: a page of lines under a band in an accent of its own, with the owner's initials (drawn, as the
// recording thumbnails are).
function summaryThumb({id,topic,who}){
 const seed=seedOf(id),accent=ACCENTS[(seed>>>8)%ACCENTS.length],S=svg,ink=TILE_INK[seedOf(who||'?')%TILE_INK.length];
 return S('svg',{viewBox:'0 0 160 90',class:'qb-thumb',role:'img','aria-label':'Summary of '+topic},S('rect',{x:0,y:0,width:160,height:90,rx:8,fill:'#1d2433'}),
  S('rect',{x:22,y:8,width:116,height:74,rx:4,fill:'#fbfaf7'}),S('path',{d:'M22 22v-10a4 4 0 0 1 4 -4h108a4 4 0 0 1 4 4v10z',fill:accent}),
  ...[0,1,2,3].map(k=>S('rect',{x:32,y:31+k*11,width:k===3?56:84,height:5,rx:2.5,fill:k===0?accent:'#d7d2c8'})),
  S('circle',{cx:124,cy:68,r:10,fill:ink}),S('text',{x:124,y:72,fill:'#1d2433','font-size':9,'font-weight':700,'text-anchor':'middle','font-family':PIC_FONT},initials(who||'?')));
}
// Shared with me: each row is a recording or a summary someone shared with her, its kind written first, and opens that item's view-only page.
function sharedTable(list){
 return tableOf('qb-rshared','shared',['Shared item','Owner','Received','Access ends','Viewers may','Status'],list.map(x=>{
  const summary=x.kind==='summary',who=x.owner.display_name;
  const meta=[chip(summary?'Summary':'Recording','line'),' ',(x.meeting_start?'Meeting '+compactDay(x.meeting_start):'Shared '+compactDay(x.received_at))+(x.duration_s?' · '+clockText(x.duration_s*1000):'')];
  return el('tr',{'data-share':x.share_id,'data-kind':x.kind,'data-availability':x.availability,'data-expires':x.expires_at||'',
    'data-download':String(x.viewers_can_download),'data-transcript':summary?'':String(x.viewers_can_see_transcript)},
   el('td',{class:'qb-rmain'},el('div',{class:'qb-rcell'},
    summary?summaryThumb({id:x.share_id,topic:x.topic,who}):recordingThumb({id:x.share_id,topic:x.topic,durationS:x.duration_s,who,state:'available'}),
    el('div',{class:'qb-what'},el('a',{class:'qb-topic',href:hrefFromHere({page:summary?'summary':'recording',item:x.share_id}),
      'data-action':summary?'open-summary':'open-recording',[summary?'data-summary':'data-recording']:x.share_id},x.topic),
     el('span',{class:'qb-meta','data-kind':x.kind},meta)))),
   el('td',{},el('div',{class:'qb-pcell'},el('span',{class:'qb-pavatar','aria-hidden':'true'},initials(who)),el('span',{},who))),
   el('td',{},compactDay(x.received_at)),
   el('td',{},x.expires_at?el('span',{class:x.availability==='expired'?'qb-expiry expired':''},(x.availability==='expired'?'Ended ':'')+compactDay(x.expires_at)):'No end date'),
   el('td',{},(summary?'Read the summary':x.viewers_can_see_transcript?'See the transcript':'No transcript')+' · '+(x.viewers_can_download?'download':'no downloads')),
   el('td',{},chip(AVAIL[x.availability][0],AVAIL[x.availability][1])));
 }));
}
// The share panel opens on fresh reads, from the recording page and from the list alike: the recording (its sharing and version) and the
// account (the organization's policy and members), never what the page read earlier.
async function openShare(id,{flashKey=null}={}){
 let r,a;try{[r,a]=await Promise.all([call(T+'recordings.get',{id}),call(T+'account.get',{})]);}catch(e){SHELL.toast(say(e),{tone:'error',code:codeOf(e)});return;}
 setAccount(a);shareDialog(r.recording,writer(r.version),{flashKey});
}
// Move to trash and Delete forever ask first, in page words; Restore does not. Each reads the recording first, so the write carries
// the current version (as Delete on a meeting does); a refusal stays in the dialog, or above the list.
const fresh=async id=>{const g=await call(T+'recordings.get',{id});return writer(g.version);};
function confirmDialog({name,title,subject,text,label,action,run}){
 const alert=el('p',{class:'form-error',role:'alert','data-alert':name}),confirm=el('button',{type:'button',class:'qb-btn qb-danger','data-action':action},label);
 const d=modal({name,title,body:[subject,el('p',{class:'qb-dialog-note'},text),alert],actions:[el('button',{type:'button',class:'qb-btn','data-action':'cancel-'+name,onclick:()=>d.close()},'Cancel'),confirm]});
 confirm.onclick=async()=>{if(!d.isConnected||!d.open)return;clear(alert);confirm.disabled=true;try{await run();d.close();await refresh();}catch(e){failed(alert,ui,e,'',{onRefresh:async()=>{d.close();await refresh();}});confirm.disabled=false;}};
 return d;
}
const recSubject=x=>el('div',{class:'qb-dialog-subject'},el('strong',{},x.topic),el('span',{},'Recorded '+when(x.recording_start)+(x.size_bytes?' · '+size(x.size_bytes):'')));
async function trashDialog(x){
 let save;try{save=await fresh(x.recording_id);}catch(e){SHELL.toast(say(e),{tone:'error',code:codeOf(e)});return;}
 confirmDialog({name:'trash',title:'Move to trash?',subject:recSubject(x),label:'Move to trash',action:'confirm-trash',
  text:'It stays in the trash for 30 days, outside the shared storage, and can be restored there; after that it is deleted for good.',
  run:async()=>{const r=await save(ui,T+'recordings.trash',{id:x.recording_id});SHELL.toast('Moved '+x.topic+' to the trash. It is deleted for good on '+when(r.recording.auto_delete.purge_at)+'.');}}).dataset.recording=x.recording_id;
}
async function purgeDialog(x){
 let save;try{save=await fresh(x.recording_id);}catch(e){SHELL.toast(say(e),{tone:'error',code:codeOf(e)});return;}
 confirmDialog({name:'purge',title:'Delete forever?',subject:recSubject(x),label:'Delete forever',action:'confirm-purge',
  text:'Its files, transcript and sharing are removed now; only its details remain. This cannot be undone.',
  run:async()=>{await save(ui,T+'recordings.purge',{id:x.recording_id});SHELL.toast('Deleted '+x.topic+' for good.');}}).dataset.recording=x.recording_id;
}
// A row that is no longer in the trash (deleted for good, or restored elsewhere) is refused; the list is read again so the row leaves
// it, and the refusal names the recording above the list.
async function restoreRow(x,alert){
 clear(alert);
 try{const r=await (await fresh(x.recording_id))(ui,T+'recordings.restore',{id:x.recording_id}),a=r.recording.auto_delete;
  SHELL.toast('Restored '+x.topic+'.'+(a.exempt?'':a.trash_due_at?' It moves to the trash again on '+when(a.trash_due_at)+' unless you exempt it.':''));await refresh();}
 catch(e){
  if(['recovery_expired','not_in_trash'].includes(codeOf(e))){try{await refresh();alert=SHELL.frame.querySelector('[data-alert=recordings]')||alert;}catch{}}
  fail(alert,ui,e,x.topic,{words:{recovery_expired:'“'+x.topic+'” is deleted for good, so it can no longer be restored.',not_in_trash:'“'+x.topic+'” is no longer in the trash.'}});
  alert.dataset.recording=x.recording_id;reveal(alert);}
}

// ---- Summaries: her meetings' generated summaries and the ones shared with her; a summary beside its transcript, with Export ----
async function summaryView(_ui,fl){
 if(!route.item)return summariesList(fl);
 let r;try{r=await call(T+'summaries.get',{id:route.item});}
 catch(e){if(['summary_not_available','share_expired','share_revoked'].includes(codeOf(e)))return summaryGone(e);throw e;}
 const sum=r.summary,received=!!sum.share_id,q=route.q||'',page=Math.max(1,parseInt(route.p||'1',10)||1);
 const note=el('p',{class:'qb-note','data-note':'summary',role:'status'}),alert=alertBox('summary');
 // Export is offered on every summary; on a received one without downloads the App refuses, in page words.
 const exportBtn=has(T+'summaries.download')?el('button',{type:'button',class:'qb-btn','data-action':'export-summary',onclick:async()=>{
  clear(alert);note.textContent='';
  try{const x=await call(T+'summaries.download',{id:route.item});download(x.file.filename,x.file.mime_type,bytesOf(x.file.base64));note.textContent='Saved '+x.file.filename+' ('+x.file.size.toLocaleString('en-US')+' bytes).';}
  catch(e){failed(alert,ui,e,sum.topic,{words:SUMMARY_WORDS});}}},icon('download',{size:16}),'Export'):null;
 // The summary shows at once. Her own summary of a recorded meeting then gets that recording's transcript beside it, as on the
 // recording page, with Find in transcript: the read starts here, so the page stays busy until it lands. When the transcript cannot be
 // read (the recording is deleted, in the trash, failed or has none), the summary stands alone and the Recording row says why.
 const pane=put(el('div',{class:'qb-pane qb-pane-scroll'}),summaryBody(sum,null));
 const body=el('section',{class:'qb-sumpanel qb-panel','data-panel':'summary','data-summary':sum.summary_id||sum.share_id,'data-source':received?'shared_with_me':'mine'},pane);
 const slot=el('div',{class:'qb-sumslot'},body),recValue=el('div',{class:'qb-rstatus'},el('span',{},'Cloud recording'));
 if(!received&&sum.recording_id){
  const ticket=viewTicket,id=sum.recording_id;
  readTranscript(id,q,page).then(read=>{
   if(ticket!==viewTicket)return;
   if(read.full){
    pane.replaceChildren();put(pane,summaryBody(sum,findIn(id)));body.classList.add('qb-fixed');
    slot.replaceChildren(el('div',{class:'qb-recband qb-sumband'},body,recordingTabs({rec:{id},tx:null,read,sum:null,q,pic:{setTime(){}}})));
    const n=focusNext&&slot.querySelector(focusNext);if(n)n.scrollIntoView({block:'start'});
   }else if(read.error)recValue.append(el('small',{'data-note':'transcript','data-code':codeOf(read.error)},'The transcript is not shown. '+say(read.error)));
   focusNext=null;
  }).catch(()=>{});
 }
 const end=sum.meeting_end?hours(sum.meeting_start,sum.meeting_end,TZ):hours(sum.meeting_start,null,TZ);
 const about=el('section',{class:'qb-dpanel qb-panel','data-panel':'about'},el('dl',{class:'qb-dlist'},
  drow('Meeting',{},sum.meeting_start?dateOf(sum.meeting_start,TZ)+', '+end+' '+zoneName(TZ):'—',
   !received&&sum.instance_id?el('a',{class:'qb-btn qb-btn-sm',href:hrefFromHere({page:'history',item:sum.instance_id}),'data-action':'open-history'},'Open the meeting'):null),
  !received&&sum.recording_id?drow('Recording',{},recValue,el('a',{class:'qb-btn qb-btn-sm',href:hrefFromHere({page:'recording',item:sum.recording_id}),'data-action':'open-recording'},'Open the recording')):null,
  !received?drow('Started by',{},sum.started_by_name+' ('+({host:'host',alternative_host:'alternative host',participant:'participant'}[sum.started_by_role]||'')+')'):null,
  !received?drow('Sent to',{},sum.recipients==='host'?'The host':'All participants'):null,
  received?drow('Owner',{},peopleList([contactOf(sum.owner)],'')):null,
  received?drow('Received',{},when(sum.received_at)):null,
  received?drow('Access ends',{},sum.expires_at?when(sum.expires_at):'No end date'):null,
  received?drow('Download',{'data-download':String(sum.viewers_can_download)},sum.viewers_can_download?'Allowed by the owner':'The owner shared it for viewing only'):null,
  received&&sum.note?drow('Note',{},sum.note):null));
 return el('article',{class:'qb-view qb-detail qb-recpage','data-view':'summary','data-section':sectionOf(route,'summary'),'data-summary':sum.summary_id||sum.share_id,'data-source':received?'shared_with_me':'mine','data-version':ver(r.version)},
  trailOf(route,[[sum.topic]]),
  flashNote(fl,'summary:'+route.item),
  pageHead(sum.topic,el('div',{class:'qb-head-end'},received?chip('Shared with me','line'):null,exportBtn)),
  el('p',{class:'qb-subtitle'},received?'Shared with me · from '+sum.owner.display_name+(sum.meeting_start?' · meeting '+dateOf(sum.meeting_start,TZ):''):
   'Meeting '+dateOf(sum.meeting_start,TZ)+' · ready '+when(sum.ready_at)),
  alert,note,
  slot,
  about);
}
// The summary pages name a summary where the shared wording names a recording.
const SUMMARY_WORDS={share_expired:'Your access to this shared summary has ended.',share_revoked:'The owner stopped sharing this summary with you.',
 download_not_allowed:'The owner shared this summary for viewing only, so it cannot be exported.'};
// A summary that cannot be opened: the meeting had none, or a share ended. Said in page words, with what the lists still carry.
async function summaryGone(e){
 const code=codeOf(e);let topic=null,line=null;
 if(code==='summary_not_available'){
  try{const h=(await call(T+'history.get',{id:route.item})).instance;topic=h.topic;line='Meeting '+when(h.actual_start)+(h.settings_in_force&&h.settings_in_force.summary===false?'. The summary setting was off in that meeting.':'.');}catch{}
 }else{try{const x=(await call(T+'summaries.list',{scope:'shared_with_me'})).received_shares.find(s=>s.share_id===route.item);if(x){topic=x.topic;line=(code==='share_expired'&&x.expires_at?'Access ended '+when(x.expires_at)+'. ':'')+x.owner.display_name+' shared it with you on '+when(x.received_at)+'.';}}catch{}}
 return el('article',{class:'qb-view qb-detail','data-view':'summary','data-section':'summary','data-summary':route.item,'data-code':code},
  trailOf(route,[[topic||'Summary']]),pageHead(topic||'Summary'),
  el('section',{class:'qb-gone qb-panel','data-panel':'summary'},el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon('summaries',{size:30})),
   el('h3',{role:'alert','data-alert':'summary','data-code':code},SUMMARY_WORDS[code]||say(e)),line?el('p',{},line):null,
   el('a',{class:'qb-btn',href:'#page=summary','data-action':'back-to-summaries'},'All summaries'))));
}
async function summariesList(fl){
 const q=(route.q||'').trim(),qa=q?{query:q}:{};
 const [mine,shared]=await Promise.all([call(T+'summaries.list',{scope:'mine',...qa}),call(T+'summaries.list',{scope:'shared_with_me',...qa})]);
 const rows=[...mine.summaries.map(x=>({kind:'mine',id:x.summary_id,topic:x.topic,start:x.meeting_start,ready:x.ready_at,steps:x.next_step_count})),
  ...shared.received_shares.filter(x=>x.kind==='summary').map(x=>({kind:'received',id:x.share_id,topic:x.topic,start:x.meeting_start,received:x.received_at,owner:x.owner.display_name,availability:x.availability}))]
  .sort((a,b)=>Date.parse(b.start||b.received)-Date.parse(a.start||a.received));
 const box=el('input',{type:'search',class:'qb-input qb-listsearch','data-field':'summaries-query','data-filter':'query',value:q,placeholder:'Search by topic','aria-label':'Search summaries by topic'});
 box.addEventListener('keydown',e=>{if(e.key==='Enter')navigate({page:'summary',q:box.value.trim()}).catch(ui.error);});
 const received=rows.filter(x=>x.kind==='received').length,pg=paged(rows);
 const table=rows.length?tableOf('qb-stable','summaries',['Summary','Meeting','Ready','Next steps','From'],pg.rows.map(x=>el('tr',{'data-summary':x.id,'data-kind':x.kind,'data-availability':x.availability||''},
   el('td',{class:'qb-rmain'},el('div',{class:'qb-rcell'},el('div',{class:'qb-what'},
    el('a',{class:'qb-topic',href:hrefFromHere({page:'summary',item:x.id}),'data-action':'open-summary'},x.topic),
    el('span',{class:'qb-meta'},x.kind==='mine'?'Generated from your meeting':'Shared with you by '+x.owner)))),
   el('td',{},x.start?el('div',{class:'qb-rstatus'},el('span',{},compactDay(x.start)),el('small',{},hours(x.start,null,TZ))):'—'),
   el('td',{},x.ready?el('div',{class:'qb-rstatus'},el('span',{},compactDay(x.ready)),el('small',{},hours(x.ready,null,TZ))):el('div',{class:'qb-rstatus'},el('span',{},'Received'),el('small',{},compactDay(x.received)))),
   el('td',{class:'qb-num'},x.kind==='mine'?plural(x.steps,'next step'):'—'),
   el('td',{},x.kind==='mine'?el('span',{class:'qb-dsub'},'You'):el('div',{class:'qb-rstatus'},el('span',{},x.owner),
    x.availability!=='available'?chip(AVAIL[x.availability][0],AVAIL[x.availability][1]):chip('Shared with me','line'))))))
  :emptyList(q?'No summaries match “'+q+'”':'No summaries yet','Summaries of your recorded meetings appear here when they are ready, with the ones people share with you.');
 return el('article',{class:'qb-view','data-view':'summaries','data-section':'summary','data-count':String(rows.length)},
  flashNote(fl,'summaries'),pageHead('Summaries'),
  toolbar([box,queryChip(q,()=>navigate({page:'summary'}).catch(ui.error))],[el('span',{class:'qb-dsub'},plural(rows.length,'summary','summaries')+(received?' · '+received+' shared with you':''))]),
  table,pager(rows.length,pg,p=>navigate({page:'summary',q,p:String(p)}).catch(ui.error)));
}

// ---- Settings: her meeting and recording defaults, rows with a title, a line of description and a switch or select ----
// A change saves at once (account.settings.update). A setting her organization locks shows the lock; trying to change it is refused by
// the App and said in page words. The next meeting she schedules starts from these defaults.
const SET_TABS=[['meeting','Meeting'],['recording','Recording']];
const SAY_SECURITY=org=>org+' requires at least one security option, so this change would leave none: keep a passcode, turn on the waiting room, or limit who can join.';
async function settingsView(_ui,fl){
 const tab=route.tab==='recording'?'recording':'meeting';
 const r=await call(T+'account.get',{});setAccount(r);
 const a=r.account,st=a.settings,locks=new Map(a.locks.map(l=>[l.setting,l.value])),org=a.org.name,save=writer(r.version);
 const lockedKey=k=>locks.has(k)||(k==='auto_delete_days'&&a.policy.auto_delete_locked);
 // A locked row shows the value the organization fixes; any other row shows her default.
 const val=k=>locks.has(k)?locks.get(k):st[k];
 const apply=async(key,value,box,said,ctl)=>{
  clear(box);
  try{await save(ui,T+'account.settings.update',{patch:{[key]:value}});SHELL.toast('Saved: '+said+'.');await refresh();}
  catch(e){
   if(ctl&&ctl.tagName==='SELECT')ctl.value=ctl.dataset.stored;delete SHELL.frame.dataset.dirty;
   // setting_locked on a row with no lock: the change would leave every security option off, which the organization requires.
   if(codeOf(e)==='setting_locked'&&!lockedKey(key)){box.dataset.code='setting_locked';box.append(SAY_SECURITY(org));reveal(box);}
   else failed(box,ui,e,'');
  }
 };
 const row=(key,title,desc,control,{locked=lockedKey(key)}={})=>{
  const box=el('p',{class:'form-error',role:'alert','data-alert':'setting-'+key});
  const ctl=control(box);
  return el('div',{class:'qb-srow','data-setting':key,'data-locked':String(locked)},
   el('div',{class:'qb-stext'},el('h3',{},title),el('p',{},desc),locked?el('span',{class:'qb-lock','data-lock':''},icon('lock',{size:14}),'Locked by '+org):null,box),
   el('div',{class:'qb-sctl'},ctl));
 };
 const toggle=(key,label)=>box=>{const on=!!val(key);return el('button',{type:'button',role:'switch',class:'qb-switch'+(locks.has(key)?' locked':''),'aria-checked':String(on),'aria-label':label,
  'data-field':key,onclick:e=>apply(key,!on,box,label+' '+(on?'off':'on'),e.currentTarget)},el('span',{class:'qb-switch-knob'}));};
 const choose=(key,label,options,current,toValue=v=>v)=>box=>{const sel=el('select',{class:'qb-input qb-input-auto','data-field':key,'aria-label':label,'data-stored':String(current??'')},
  options.map(([v,l])=>el('option',{value:String(v??''),selected:String(v??'')===String(current??'')},l)));
  sel.addEventListener('change',()=>apply(key,toValue(sel.value),box,label+': '+sel.selectedOptions[0].textContent,sel));return sel;};
 const group=(id,title,note,...rows)=>el('section',{class:'qb-sgroup qb-panel','data-group':id},el('div',{class:'qb-sechead'},el('h2',{},title),note?el('span',{class:'qb-dsub'},note):null),rows);
 const days=[...new Set([30,60,90,120,180,365,a.auto_delete.days])].sort((x,y)=>x-y);
 const panels=tab==='meeting'?[
   group('security','Security',a.policy.security_option_required?org+' requires at least one: a passcode, the waiting room, or limiting who can join.':null,
    row('passcode_new_meetings','Passcode for new meetings','New meetings get a passcode; the invite link carries it.',toggle('passcode_new_meetings','Passcode for new meetings')),
    row('waiting_room','Waiting room','Participants wait until the host admits them.',toggle('waiting_room','Waiting room')),
    row('who_can_join','Who can join','Who can join the meetings you schedule.',choose('who_can_join','Who can join',[['anyone','Anyone with the link'],['signed_in','Signed-in users only'],['org_only','Only '+org+' members']],val('who_can_join')))),
   group('schedule','Schedule meeting',null,
    row('join_before_host','Join before host','Participants can join before the host arrives.',toggle('join_before_host','Join before host')),
    row('save_chat','Save chat','The meeting chat is saved for the host after the meeting.',toggle('save_chat','Save chat')))]
  :[group('cloud','Cloud recording',null,
    row('auto_recording','Record automatically','Meetings you schedule start recording to the cloud when they start.',choose('auto_recording','Record automatically',[['cloud','In the cloud'],['none','Off']],val('auto_recording'))),
    row('transcript','Audio transcript','A transcript is made from each cloud recording.',toggle('transcript','Audio transcript')),
    row('summary','Meeting summary','A summary is generated after each recorded meeting.',toggle('summary','Meeting summary')),
    row('summary_recipients','Send the summary to','Who receives the generated summary.',choose('summary_recipients','Send the summary to',[['host','The host'],['participants','All participants']],val('summary_recipients')))),
   group('auto-delete','Auto-delete',null,
    row('auto_delete_days','Delete cloud recordings automatically','A recording becomes eligible for deletion this many days after it starts and moves to the trash a day later, unless it is exempt; the trash keeps it 30 days.',
     choose('auto_delete_days','Auto-delete',[[null,org+'’s setting ('+a.policy.auto_delete_days+' days)'],...days.map(d=>[d,d+' days'])],st.auto_delete_days,v=>v===''?null:Number(v)))),
   storagePanel(a.storage)];
 return el('article',{class:'qb-view qb-settings','data-view':'settings','data-section':'settings','data-tab':tab,'data-version':ver(r.version)},
  flashNote(fl,'settings'),pageHead('Settings'),
  tabs('Settings',SET_TABS.map(([id,label])=>[id,label,'#'+hashOf({page:'settings',tab:id})]),tab),
  el('p',{class:'qb-subtitle qb-settings-note'},'New meetings start with these settings. ',el('a',{href:hrefFromHere({page:'schedule'}),'data-action':'schedule'},'Schedule a meeting')),
  panels);
}

// ---- the router: one page per route; reload, back/forward and a direct visit render the same page from the tools ----
const VIEWS={meetings:meetingsView,meeting:meetingView,schedule:scheduleView,recording:recordingView,history:historyView,recordings:recordingsView,summary:summaryView,settings:settingsView};
// Every render reads the account first (storage, policy, locks, members, her zone), unless the caller has just read it: a page never
// shows a cached account. While a page loads, the one before it is inert, so nothing on it can be clicked.
async function render({keepScroll=false,account=null}={}){
 if(LIST_OF[route.page]&&!route.item){route=parse('#'+hashOf(LIST_OF[route.page]));history.replaceState(null,'','#'+hashOf(route));}
 const r=route,ticket=++viewTicket,fl=flash,frame=SHELL.frame;
 busyOn();frame.dataset.page=r.page;frame.dataset.item=r.item||'';frame.dataset.state='loading';frame.inert=true;SHELL.setCurrent(r.page);
 let nodes,acct=account;
 try{if(!acct)acct=await call(T+'account.get',{});if(ticket===viewTicket)setAccount(acct);nodes=await VIEWS[r.page](ui,fl);}
 catch(e){const home=returnOf(r);nodes=el('article',{class:'qb-view qb-detail','data-view':'error','data-section':isTop(home)?home.page:'meetings','data-code':codeOf(e)},trailOf(r,[['Not available']]),
  pageHead('This page could not be opened'),el('section',{class:'qb-gone qb-panel'},el('div',{class:'qb-emptystate'},el('span',{class:'qb-empty-ic'},icon('alert',{size:30})),
   el('h3',{role:'alert'},say(e)),el('a',{class:'qb-btn',href:'#'+hashOf(home),'data-action':'back'},'Back'))));}
 try{
  if(ticket!==viewTicket)return;
  if(flash===fl)flash=null;
  frame.replaceChildren(...[].concat(nodes).filter(Boolean));
  delete frame.dataset.dirty;
  const sec=frame.querySelector('[data-section]');if(sec)SHELL.setCurrent(sec.dataset.section);
  const h=frame.querySelector('h1,h2');document.title=(h?h.textContent+' · ':'')+'Quorumble';
  rendered=acct?{version:acct.version,as_of:acct.as_of}:lastSeen();frame.dataset.state='ready';frame.inert=false;
  // A panel to bring into view after the render; the summary page's transcript arrives after it, and takes it there.
  if(focusNext){const n=frame.querySelector(focusNext);if(n||r.page!=='summary')focusNext=null;if(n)n.scrollIntoView({block:'start'});}
  else if(!keepScroll)window.scrollTo(0,0);
 }finally{busyOff();}
}
function onRoute(){closePopups();const r=parse(location.hash);if(hashOf(r)!==hashOf(route)){route=r;render().catch(ui.error);}}
// One state: the page reads again when the window regains focus, if Quorumble changed meanwhile, unless a form holds unsaved edits,
// a write is in flight or failed, or a dialog or confirmation is open (the form keeps its opened version and request ID).
const held=()=>busy||!!document.querySelector('dialog[open]')||SHELL.frame.dataset.dirty==='1'||!!SHELL.frame.querySelector('.form-error[data-code], .qb-confirm');
let checking=false;
async function onFocus(e){
 if(e&&e.type==='visibilitychange'&&document.visibilityState!=='visible')return;
 if(checking||held())return;
 checking=true;busyOn();
 try{
  const r=await call(T+'account.get',{});
  if((!sameVersion(r.version,rendered.version)||r.as_of!==rendered.as_of)&&!held())await render({keepScroll:true,account:r});
 }catch{}finally{checking=false;busyOff();}
}

// ---- boot ----
busyOn();
try{
 await connect();
 const first=await call(T+'account.get',{});setAccount(first);
 SHELL=buildShell({account:ACCOUNT,search:searchAll});
 app.replaceChildren(SHELL.root);
 route=parse(location.hash);history.replaceState(null,'','#'+hashOf(route));
 addEventListener('hashchange',onRoute);addEventListener('popstate',onRoute);
 addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
 const markDirty=e=>{if(e.target.matches('input,textarea,select')&&!e.target.matches('[data-filter]'))SHELL.frame.dataset.dirty='1';};
 SHELL.frame.addEventListener('input',markDirty);SHELL.frame.addEventListener('change',markDirty);
 // A link to the page already shown reads it again, so no control is a silent no-op.
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#page="]');if(a&&!e.defaultPrevented&&a.getAttribute('href')==='#'+hashOf(route)){e.preventDefault();if(held())window.scrollTo(0,0);else render().catch(ui.error);}});
 await render({account:first});
}catch(e){
 app.replaceChildren(el('div',{class:'qb-boot-error',role:'alert','data-code':codeOf(e)},el('h1',{},'Quorumble'),el('p',{},say(e))));
}finally{busyOff();}

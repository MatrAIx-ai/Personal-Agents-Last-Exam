import {el} from '/shared/client.js';
const root=document.querySelector('#app'), live=el('p',{role:'status','aria-live':'polite'}),
 nav=el('nav',{'aria-label':'Service navigation'}),out=el('article',{id:'content'});
const heading=el('h2',{tabindex:'-1'}), lead=el('p',{}), crumb=el('p',{class:'trail'});
const fastField=el('input',{type:'search','aria-label':'Search by service request number',placeholder:'Request number',maxlength:'80',required:true});
const fast=el('form',{class:'quick-search',role:'search'},fastField,el('button',{type:'submit'},'Search'));
fast.addEventListener('submit',e=>{e.preventDefault();if(findRequest(fastField))fast.reset()});
const toLookup=target=>{id=null;offset=0;filters={};lookupDraft=null;return navTo('Lookup').then(()=>focusTarget(target));};
const focusTarget=target=>{const e=document.getElementById(target);if(e){e.focus();e.scrollIntoView({block:'start'});}};
const brand=el('a',{href:'#/lookup',class:'brand','aria-label':'NYC 311 home',onclick:e=>{e.preventDefault();void toLookup('lookup-number')}},el('span',{},'NYC'),el('span',{},'311'));
function footerColumn(name,links){
 return el('section',{},el('h3',{},name),el('ul',{},...links.map(([title,action])=>el('li',{},btn(title,action)))));
}
root.replaceChildren(
 el('header',{class:'site-head'},el('div',{class:'wrap masthead'},brand,fast),
 el('div',{class:'nav-bar'},el('div',{class:'wrap'},nav))),
 el('section',{class:'title-band'},el('div',{class:'wrap'},heading,lead)),
 el('div',{class:'wrap workspace'},crumb,live,out),
 el('footer',{},el('div',{class:'wrap footer-grid'},
  footerColumn('Service requests', [['Check request status',()=>toLookup('lookup-number')],['Browse matching requests',()=>toLookup('matches')]]),
  footerColumn('Neighborhoods', [['Service request map',()=>toLookup('service-map')],['Filter requests',()=>toLookup('borough-filter')]]),
  footerColumn('Subscriptions', [['Your watches',()=>navTo('Watches and activity').then(()=>focusTarget('subscriptions'))],['Activity',()=>navTo('Watches and activity').then(()=>focusTarget('activity'))]]),
  footerColumn('Help', [['Finding your request number',()=>navTo('Help').then(()=>focusTarget('number-help'))],['How to follow a request',()=>navTo('Help').then(()=>focusTarget('subscription-help'))]]))));
const label={'in_progress':'In progress',open:'Open',closed:'Closed',unknown:'—',resolved:'Agency closure',reopened:'Reopened',agency_changed:'Agency changed',admin_update:'Administrative update'};
const choices=['resolved','reopened','agency_changed','admin_update'];
const ordered=types=>choices.filter(x=>types.includes(x));
const watchLabel=types=>ordered(types).map(x=>label[x]).join(', ');
const agencyNames=new Map([['DOT','Department of Transportation'],['DEP','Department of Environmental Protection'],
 ['DSNY','Department of Sanitation'],['DPR','Department of Parks and Recreation'],['DOB','Department of Buildings'],
 ['NYPD','New York City Police Department'],['HPD','Department of Housing Preservation and Development'],
 ['DOHMH','Department of Health and Mental Hygiene'],['DHS','Department of Homeless Services'],
 ['TLC','Taxi and Limousine Commission'],['DCWP','Department of Consumer and Worker Protection'],
 ['OOS','Office of the Sheriff'],['EDC','Economic Development Corporation'],['OTI','Office of Technology and Innovation'],
 ['DCA','Department of Consumer Affairs'],['DOE','Department of Education'],['DOF','Department of Finance'],
 ['NYCHA','New York City Housing Authority'],['FDNY','Fire Department of the City of New York'],
 ['HRA','Human Resources Administration'],['DFTA','Department for the Aging'],['ACS',"Administration for Children's Services"]]);
const agencyLabel=code=>code?(agencyNames.get(code)??'Agency name unavailable'):'Not observed';
const feedback=new Map([['inspection_logged','The agency logged an inspection.'],
 ['record_corrected','The agency corrected this record.']]);
const boroughs=['BRONX','BROOKLYN','MANHATTAN','QUEENS','STATEN ISLAND'];
const when=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'});
const boroughName=b=>b.toLowerCase().replace(/(^| )\p{L}/gu,m=>m.toUpperCase());
const date=at=>at?when.format(new Date(at))+' (New York time)':'—';
let csrf,allowed=new Set(),page='Lookup',id=null,step=0,busy=false,offset=0,filters={},draft=[],lookupDraft=null;
const routeNames={'Page not found':'page-not-found',Lookup:'lookup',Case:'request','Not found':'not-found','Watches and activity':'activity','Watch settings':'watch','Watch preview':'preview','Remove watch':'remove',Help:'help'};
const titles={'Page not found':'Page not found',Lookup:'Look Up Service Requests',Case:'Service Request Status','Not found':'Service Request Not Found','Watches and activity':'Watches and activity','Watch settings':'Watch Request Changes','Watch preview':'Review Watch','Remove watch':'Remove Watch',Help:'Help with Service Requests'};
const summaries={'Page not found':'',Lookup:'Check the status of a service request or browse requests on a map.',Case:'Review the request details and the latest agency status.','Not found':'','Watches and activity':'See the street-condition requests you are watching and recent updates.','Watch settings':'Choose the changes you want to follow.','Watch preview':'Review your selections before saving.','Remove watch':'Review the change before removing this watch.',Help:''};
function href(next=page){
 const q=new URLSearchParams();
 if(id&&['Case','Watch settings','Watch preview','Remove watch'].includes(next))q.set('request',id);
 if(next!=='Help')for(const [k,v] of Object.entries(filters))q.set(k,v);
 if(offset&&next!=='Help')q.set('offset',offset);
 if(['Watch settings','Watch preview'].includes(next)&&draft.length)q.set('changes',draft.join(','));
 const suffix=q.toString();
 return '#/'+routeNames[next]+(suffix?'?'+suffix:'');
}
function restoreRoute(){
 const [path,query]=location.hash.replace(/^#\/?/,'').split('?',2),q=new URLSearchParams(query);
 page=Object.keys(routeNames).find(k=>routeNames[k]===(path||'lookup'))||'Page not found';
 if(page==='Page not found'){
  id=null;offset=0;filters={};draft=[];
  if(location.hash!==href())history.replaceState(null,'',href());
  return;
 }
 id=q.get('request')?parseNumber(q.get('request')):null;
 const status=q.get('status'),borough=q.get('borough'),caseId=q.get('case_id'),rawOffset=q.get('offset'),from=q.get('from'),to=q.get('to'),kind=q.get('kind'),problem=q.get('problem');
 offset=/^\d+$/.test(rawOffset??'')?Math.min(Number(rawOffset),Number.MAX_SAFE_INTEGER):0;
 filters={...(caseId?{case_id:parseNumber(caseId)}:{}),...(boroughs.includes(borough)?{borough}:{}),
  ...(['open','in_progress','closed'].includes(status)?{status}:{}),
  ...(validDay(from)?{from}:{}),...(validDay(to)?{to}:{}),...(kind?{kind:kind.slice(0,120)}:{}),...(problem?{problem:problem.slice(0,160)}:{})};
 // A malformed byte sequence can decode to U+FFFD. Keep only valid IDs
 // in the not-found link, including when an old link is opened directly.
 if(page==='Not found'&&!validID(filters.case_id))delete filters.case_id;
 const reversed=filters.from&&filters.to&&filters.from>filters.to;
 if(reversed){delete filters.from;delete filters.to;offset=0;}
 draft=ordered((q.get('changes')||'').split(','));
 // Canonicalize visible filters and IDs in place; never create a second Back entry.
 if(location.hash!==href())history.replaceState(history.state,'',href());
 if(reversed)return 'The date range was removed. Choose an end date on or after the start date.';
}
// Store scroll with the history entry, not with a route name (the same
// lookup route may occur several times with different filters or offsets).
history.scrollRestoration='manual';
let renderedHash=null,scrollTimer;
function rememberScroll(){
 clearTimeout(scrollTimer);scrollTimer=undefined;
 if(root.dataset.ready!=='true'||renderedHash!==location.hash)return;
 const scrollY=window.scrollY;
 if(history.state?.scrollY!==scrollY)history.replaceState({...history.state,scrollY},'',location.href);
}
// Chrome rate-limits history mutations. Coalesce continuous scrolling and
// flush the departing entry exactly once on app navigation.
addEventListener('scroll',()=>{
 clearTimeout(scrollTimer);
 scrollTimer=setTimeout(rememberScroll,400);
},{passive:true});
addEventListener('pagehide',rememberScroll);
function navigation(next,replace=false,viewState=null){
 rememberScroll();
 page=next;const target=href(next);
 if(location.hash!==target)history[replace?'replaceState':'pushState'](viewState,'',target);
 else if(replace||viewState)history.replaceState(viewState,'',target);
}
function navTo(next,message,options){
 navigation(next,options?.replace,options?.state??null);return show(next,message);
}
const has=n=>allowed.has('civic311.'+n);
const say=t=>{live.textContent=t};
function btn(title,cb){return el('button',{type:'button',onclick:event=>{if(!busy)Promise.resolve().then(()=>cb(event)).catch(()=>say('Please try again.'));}},title);}
async function req(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf??''},body:JSON.stringify(body)}:{});
 const j=await res.json();
 if(!res.ok)throw Object.assign(Error('Please try again.'),{known:res.status===401||res.status===403});
 return j;
}
async function call(n,args={}){
 if(!has(n))throw Object.assign(Error('This option is not available right now.'),{known:true});
 const j=await req('/api/call',{name:'civic311.'+n,arguments:args});
 if(!['ok','committed'].includes(j.status))throw Object.assign(Error('Please try again.'),{code:j.status,known:typeof j.status==='string'});
 return j;
}
function section(...items){const row=el('div',{class:'actions'},...items);return row}
const sameVersion=(x,y)=>x.epoch===y.epoch&&x.revision===y.revision;
// A write from another client may land between the two public reads.
async function pairedRead(token,left,right){
 for(let n=0;n<3&&token===step;n++){
  const pair=await Promise.all([left(),right()]);
  if(sameVersion(pair[0].version,pair[1].version))return pair;
 }
 throw Error('The request changed. Try again.');
}
const changedWatch='This watch changed in another window. Review it again.';
const watchSnapshot=w=>w?{id:w.watch_id,version:w.version,choices:ordered(w.change_types)}:null;
const sameWatch=(a,b)=>a===b||!!(a&&b&&a.id===b.id&&a.version===b.version&&
 a.choices.length===b.choices.length&&a.choices.every((x,i)=>x===b.choices[i]));
const watchState=(target,watch,expected)=>({target,watch,expected});
const retryConfirmation='The account was updated. Review this confirmation and try again.';
const ownWatchChanges=new Map();
function rememberOwnWatch(caseId,epoch,before,after){
 const list=ownWatchChanges.get(caseId)??[];
 list.push({epoch,before,after});ownWatchChanges.set(caseId,list);
}
function isOwnWatchChange(caseId,prior,snapshot,expected){
 if(prior.expected?.epoch!==expected.epoch)return false;
 const list=ownWatchChanges.get(caseId)??[];
 let cursor,started=false;
 for(const item of list){
  if(item.epoch!==expected.epoch){started=false;continue;}
  if((started&&sameWatch(cursor,item.before))||sameWatch(prior.watch,item.before)){
   cursor=item.after;started=true;
   if(sameWatch(cursor,snapshot))return true;
  }else started=false;
 }
 return false;
}
let previewActivation,lastPointer;
const pointerPositions=new WeakMap();
// Touch hit testing may adjust a click onto a nearby control. Remember the
// original press coordinates so a redraw cannot change the gesture's identity.
root.addEventListener('pointerdown',event=>{
 lastPointer={x:event.clientX,y:event.clientY,at:event.timeStamp};
},{capture:true});
root.addEventListener('touchstart',event=>{
 const t=event.changedTouches[0];
 if(t&&event.touches.length===1)lastPointer={x:t.clientX,y:t.clientY,at:event.timeStamp};
},{capture:true,passive:true});
function separatePreviewConfirmation(){
 const p=previewActivation,panel=out.querySelector('.form-panel');
 if(!p||!panel)return;
 const rects=[...panel.querySelectorAll('button')].map(action=>action.getBoundingClientRect());
 if(!rects.length)return;
 // Keep every preview action, including discard and Back, outside the old
 // pointer area even after the short gesture guard has expired.
 const top=Math.min(...rects.map(r=>r.top)),bottom=Math.max(...rects.map(r=>r.bottom));
 if(p.y>=top-24&&p.y<=bottom+24&&rects.some(r=>p.x>=r.left-24&&p.x<=r.right+24)){
  panel.style.paddingBlockStart=(parseFloat(getComputedStyle(panel).paddingBlockStart)+Math.ceil(p.y-top+40))+'px';
 }
}
// The document can redraw and scroll between two taps: the second tap may
// hit a breadcrumb, the header menu, or a footer link rather than the form.
// Capture every pointer click inside the app while that preview gesture is
// active. Keyboard/assistive clicks (detail=0) and different positions remain
// available. The short guard lasts from preview readiness, not from the
// outgoing request, so a slow load cannot consume it.
root.addEventListener('click',event=>{
 const pointer=event.detail>0?(lastPointer&&event.timeStamp-lastPointer.at<2000?lastPointer:
  {x:event.clientX,y:event.clientY,at:event.timeStamp}):null;
 lastPointer=null;
 if(pointer)pointerPositions.set(event,pointer);
 const p=previewActivation;
 if(page!=='Watch preview'||!pointer||!p||
    (p.readyAt!==undefined&&pointer.at-p.readyAt>=2500)||
    Math.hypot(pointer.x-p.x,pointer.y-p.y)>=24)return;
 event.preventDefault();
 event.stopImmediatePropagation();
},{capture:true});
function confirmation(panel,caption,operation,params,version,done,token,watch,actions=panel){
 let args,finished=false;
 const error=el('p',{role:'alert',class:'form-error'});
 const action=btn(caption,async()=>{
  if(busy||finished||token!==step||!panel.isConnected)return;
  // Freeze all arguments on first attempt. A lost response is not a rejected write.
  args??={...params,expected_version:version,request_id:crypto.randomUUID()};
  busy=true;action.disabled=true;error.textContent='';
  try{
   const result=await call(operation,args);finished=true;delete panel.dataset.retry;
   if(operation==='save_watch'||operation==='remove_watch')rememberOwnWatch(id,version.epoch,watch,operation==='save_watch'?watchSnapshot(result.watch):null);
  }catch(e){
   if(token!==step||!panel.isConnected)return;
   if(!e.known){
    panel.dataset.retry='true';
    error.textContent='No confirmation received. Try again to check this same request.';
    return;
   }
   finished=true;busy=false;delete panel.dataset.retry;
   if(['stale_version','not_found','already_watched','already_acknowledged'].includes(e.code)){
    // Rebuild from fresh public reads, never replay a rejected change automatically.
    const target=id;
    const fresh=await call('list_watches');
    if(token!==step||!panel.isConnected)return;
    const current=watchSnapshot(fresh.items.find(x=>x.case_id===target));
    const changed=!sameWatch(watch,current);
    return navTo(changed&&operation==='save_watch'?'Watch settings':page,changed?changedWatch:retryConfirmation,
     {replace:true,state:watchState(target,current,fresh.version)});
   }
   error.textContent='This change is unavailable. Return to the request and try again.';
   return;
  }finally{
   busy=false;action.disabled=finished;
   if(!finished&&action.isConnected)action.focus({preventScroll:true});
  }
  if(token===step&&panel.isConnected)await done();
 });
 action.className='primary';actions.append(action);panel.append(error);
 return action;
}
const open=caseId=>{id=caseId;return navTo('Case')};
const select=(title,values,selected)=>el('select',{'aria-label':title},el('option',{value:''},'Any'),...values.map(v=>el('option',{value:v,...(v===selected?{selected:true}:{})},label[v]??(boroughs.includes(v)?boroughName(v):v))));
// Use the same case namespace and ID grammar as read_case and search_cases.
function parseNumber(text){
 const cleaned=text.trim();
 return /^(?:c\d{1,5}|[rs]20\d{4}-\d{2})$/i.test(cleaned)?cleaned.toUpperCase():cleaned;
}
const validID=value=>typeof value==='string'&&/^[A-Za-z0-9][-A-Za-z0-9_]{0,79}$/.test(value);
function missing(value){
 id=null;offset=0;filters=validID(value)?{case_id:value}:{};
 return navTo('Not found',undefined,{replace:true});
}
const mapBoroughs=['BRONX','MANHATTAN','QUEENS','BROOKLYN','STATEN ISLAND'];
function boroughMap(selected,countByBorough,choose){
 const map=el('div',{class:'map-graphic',role:'group','aria-label':'Map of the five New York City boroughs'},
   el('img',{src:'/nyc-basemap.jpg',alt:'New York City street map by OpenStreetMap contributors',width:960,height:1004}));
 mapBoroughs.forEach((key,i)=>{
  const name=boroughName(key),count=countByBorough.get(key)||0,active=selected===key;
  map.append(el('button',{type:'button',id:'map-'+i,class:'borough borough-'+i,title:name+' · '+count+' matching requests','aria-pressed':String(active),
    'aria-label':name+' on map: '+count+' matching requests',onclick:()=>choose(active?'':key,'map-'+i)},String(count)));
 });
 return el('div',{class:'map-panel'},map,el('p',{},'Matching requests by borough · © OpenStreetMap contributors · CC BY 4.0 / ODbL'));
}
// The dataset includes borough names only, not individual request coordinates.
function requestLocationMap(borough){
 const index=mapBoroughs.indexOf(borough),name=boroughName(borough);
 const graphic=el('div',{class:'map-graphic',role:'img','aria-label':index<0?'New York City map; borough not recorded':'Approximate borough location: '+name},
  el('img',{src:'/nyc-basemap.jpg',alt:'',width:960,height:1004}));
 if(index>=0)graphic.append(el('span',{class:'request-borough-marker borough-'+index,'aria-hidden':'true'},''));
 return el('section',{class:'request-location','aria-labelledby':'request-location-title'},
  el('h3',{id:'request-location-title'},'Request location'),
  el('p',{class:'location-context'},index<0?'Borough not recorded.':'Borough: '+name+' (approximate area, not an exact address).'),
  el('div',{class:'map-panel'},graphic,el('p',{},'© OpenStreetMap contributors · CC BY 4.0 / ODbL')));
}
function findRequest(field){
 if(busy)return false;
 const case_id=parseNumber(field.value);
 if(!case_id){
  say('Enter a service request number.');field.focus();return false;
 }
 filters={case_id};offset=0;id=null;lookupDraft=null;void navTo('Lookup').then(()=>focusTarget('matches'));return true;
}
const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v??'')&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const localDay=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/New_York'});
function localDayKey(value){
 const d=Object.fromEntries(localDay.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return d.year+'-'+d.month+'-'+d.day;
}
const uniqueSorted=v=>[...new Set(v)].sort((a,b)=>a.localeCompare(b));
const detail=c=>c.descriptor||c.category;
async function browseCases(token,case_id){
 // Read all currently visible matches; pagination below is a view, not the map denominator.
 const all=[];
 let cursor=0;
 do{
  const batch=await call('search_cases',{...(case_id?{case_id}:{}),offset:cursor,limit:100});
  if(token!==step)return;
  all.push(...batch.items);cursor=batch.next_offset;
 }while(cursor!==null);
 const f=filters;
 const areas=uniqueSorted(all.map(c=>c.category));
 const problems=kind=>uniqueSorted(all.filter(c=>!kind||c.category===kind).map(detail));
 if(!areas.includes(f.kind))delete f.kind;
 if(!problems(f.kind).includes(f.problem))delete f.problem;
 const matching=all.filter(c=>{
  if(f.borough&&f.borough!==c.borough||f.status&&f.status!==c.status||f.kind&&f.kind!==c.category||f.problem&&f.problem!==detail(c))return false;
  const day=localDayKey(c.created_at);
  return (!f.from||day>=f.from)&&(!f.to||day<=f.to);
 });
 const last=Math.max(0,Math.floor((matching.length-1)/15)*15);
 offset=Math.min(last,Math.floor(offset/15)*15);
 if(location.hash!==href())history.replaceState(history.state,'',href());
 const counts=new Map();
 for(const c of matching)counts.set(c.borough,(counts.get(c.borough)||0)+1);
 return {items:matching.slice(offset,offset+15),total:matching.length,counts,next_offset:matching.length>offset+15?offset+15:null,
  areas,problems};
}
async function lookup(token){
 const {case_id,borough:area,status:condition}=filters;
 if(case_id&&!validID(case_id))return missing(case_id);
 const r=await browseCases(token,case_id);if(token!==step||!r)return;
 if(case_id&&!r.items.length)return missing(case_id);
 const field=el('input',{id:'lookup-number',type:'text',maxlength:'80','aria-label':'Service request number',value:case_id??'',placeholder:'e.g. R202611-13',required:true});
 const numberHelp=el('a',{href:'#/help',onclick:e=>{e.preventDefault();void navTo('Help').then(()=>focusTarget('number-help'))}},'Where is my request number?');
 const appliedKey=JSON.stringify(filters);
 const edit=lookupDraft?.base===appliedKey?lookupDraft.values:filters;
 const borough=select('Borough',boroughs,edit.borough),status=select('Status',['open','in_progress','closed'],edit.status);
 borough.id='borough-filter';
 const from=el('input',{type:'date','aria-label':'Date from',value:edit.from??''});
 const to=el('input',{type:'date','aria-label':'Date to',value:edit.to??''});
 const kind=select('Problem Area',r.areas,edit.kind);
 let problem=select('Problem',r.problems(kind.value),edit.problem);
 const problemLabel=el('label',{},'Problem',problem);
 const messages=el('p',{role:'alert',class:'form-error'});
 kind.addEventListener('change',()=>{const next=select('Problem',r.problems(kind.value),problem.value);problem.replaceWith(next);problem=next;});
 const readFilters=()=>({borough:borough.value,status:status.value,from:from.value,to:to.value,kind:kind.value,problem:problem.value});
 const apply=(bors=borough.value,marker)=>{
  if(busy)return;
  if([from,to].some(x=>x.validity.badInput||x.value&&!validDay(x.value))){messages.textContent='Enter a valid date with a four-digit year.';return;}
  if(from.value&&to.value&&from.value>to.value){messages.textContent='Choose an end date on or after the start date.';return;}
  filters=Object.fromEntries(Object.entries({...readFilters(),borough:bors}).filter(([,v])=>v));offset=0;id=null;lookupDraft=null;
  void navTo('Lookup').then(()=>focusTarget(marker||'matches'));
 };
 const form=el('form',{class:'request-lookup'},el('label',{},'Service request number',field),el('button',{type:'submit',class:'primary'},'Search cases'));
 form.addEventListener('submit',e=>{e.preventDefault();findRequest(field)});
 const activeFilters=el('form',{class:'browse-filters'},el('h4',{},'Filter service requests'),
  el('label',{},'Borough',borough),el('fieldset',{class:'date-filter'},el('legend',{},'Date'),el('label',{},'From',from),el('label',{},'To',to)),
  el('label',{},'Problem Area',kind),problemLabel,el('label',{},'Status',status),messages,
  el('button',{type:'submit',class:'primary'},'Apply filters'),el('button',{type:'reset'},'Clear filters'));
 activeFilters.addEventListener('input',()=>{lookupDraft={base:appliedKey,values:readFilters()};});
 activeFilters.addEventListener('change',()=>{lookupDraft={base:appliedKey,values:readFilters()};});
 activeFilters.addEventListener('submit',e=>{e.preventDefault();apply()});
 activeFilters.addEventListener('reset',e=>{e.preventDefault();borough.value='';status.value='';from.value='';to.value='';kind.value='';problem.value='';apply()});
 const paging=section();
 const count=r.total+' matching request'+(r.total===1?'':'s');
 const range=r.total?' · Showing '+(offset+1)+'–'+(offset+r.items.length)+' of '+r.total:'';
 const goPage=start=>{offset=start;return navTo('Lookup').then(()=>focusTarget('matches'))};
 if(offset>0)paging.append(btn('Previous cases',()=>goPage(Math.max(0,offset-15))));
 if(r.next_offset!==null)paging.append(btn('Next cases',()=>goPage(r.next_offset)));
 out.append(el('section',{class:'search-pane'},el('h3',{},'Check Service Request Status'),
  el('p',{},'Enter your service request number to view its status.'),form,el('p',{},numberHelp)),
  el('section',{class:'browse-pane','aria-label':'Browse service requests'},el('h3',{id:'service-map',tabindex:'-1'},'See Service Requests on a Map'),
   el('p',{},'Choose a borough on the map or use the filters to find requests.'),
   el('div',{class:'browse-grid'},boroughMap(area,r.counts,apply),activeFilters),
   el('section',{class:'results-pane','aria-label':'Matching service requests'},el('header',{class:'section-head'},el('h4',{id:'matches',tabindex:'-1'},'Matching service requests'),el('p',{},count+range)),
    r.items.length?el('ul',{class:'results'},r.items.map(c=>el('li',{},el('div',{},el('strong',{},detail(c)),el('p',{},boroughName(c.borough)+' · '+date(c.created_at))),
     el('span',{class:'badge','data-status':c.status},label[c.status]??c.status),btn('Open '+c.case_id,()=>open(c.case_id))))):el('p',{class:'empty'},'No matching case.'),paging)));
}
function helpView(){
 out.append(el('section',{class:'request-help'},el('h3',{id:'number-help',tabindex:'-1'},'Finding your request number'),el('p',{},'Use the number next to Open in the results list or under Service request number on the details page. For example, R202611-13.'),
  el('h3',{id:'subscription-help',tabindex:'-1'},'How to follow a request'),el('p',{},'Open the request and choose Subscribe. Select the changes you want to follow, then review and confirm. Updates appear under Watches and activity.'),btn('Back to lookup',()=>toLookup('lookup-number'))));
}
const fact=(name,value)=>el('div',{class:'fact'},el('dt',{},name),el('dd',{},value));
async function loadCase(token){
 if(!validID(id)){await missing(id);return false;}
 const key=id;
 const [r,w]=await pairedRead(token,()=>call('read_case',{id:key}),()=>call('list_watches'));if(token!==step)return false;
 return [r.item,w.items.find(x=>x.case_id===key),w.version];
}
async function caseView(token){
 const info=await loadCase(token);if(!info)return;
 const [c,current,version]=info;
 const state=watchState(c.case_id,watchSnapshot(current),version);
 const row=el('div',{class:'request-actions'});
 if(has('save_watch'))row.append(btn(current?'Edit watch':'Subscribe',()=>{draft=current?[...current.change_types]:[];return navTo('Watch settings',undefined,{state})}));
 if(current&&has('remove_watch'))row.append(btn('Remove watch',()=>navTo('Remove watch',undefined,{state})));
 out.append(el('div',{class:'request-head'},el('h3',{},'Service Request '+c.case_id),row),
  el('dl',{class:'request-detail','aria-label':'Service request detail'},
   el('div',{class:'fact-row'},fact('Service request number',c.case_id),fact('Request status',label[c.status])),
   el('div',{class:'fact-row'},fact('Date reported',date(c.created_at)),fact('Date Closed',date(c.closed_at))),
   el('div',{class:'fact-row'},fact('Problem',c.category),fact('Agency',agencyLabel(c.agency))),
   el('div',{class:'fact-row'},fact('Problem details',c.descriptor??'Not recorded'),fact('Last updated',date(c.last_updated_at))),
   el('div',{class:'fact-row'},fact('Borough',boroughName(c.borough)))),
  requestLocationMap(c.borough),
  el('section',{class:'agency-feedback','aria-labelledby':'agency-feedback'},el('h3',{id:'agency-feedback'},'Agency Feedback'),
   el('p',{},feedback.get(c.admin_update_code)??'No agency feedback available.')));

 if(current)out.append(el('p',{class:'notice'},'Watching: '+watchLabel(current.change_types)));
}
async function watchView(token){
 const info=await loadCase(token);if(!info)return;
 if(!has(page==='Remove watch'?'remove_watch':'save_watch')){
  out.append(el('p',{class:'empty'},"You can't change this watch right now."),btn('Back to request',()=>navTo('Case')));return;
 }
 const [c,w,expected]=info;
 const snapshot=watchSnapshot(w);
 const state=watchState(c.case_id,snapshot,expected);
 const prior=history.state;
 // Core's account version still guards each write; navigation tracks only this watch.
 if(prior?.target===c.case_id&&!sameWatch(prior.watch,snapshot)){
  const ownChange=isOwnWatchChange(c.case_id,prior,snapshot,expected);
  if(ownChange)draft=w?ordered(w.change_types):[];
  return navTo(page==='Remove watch'?'Remove watch':'Watch settings',ownChange?'Your watch was updated.':changedWatch,{replace:true,state});
 }
 if(page==='Watch settings'&&!prior&&!draft.length&&w)draft=ordered(w.change_types);
 history.replaceState({...history.state,...state},'',href());
 if(page==='Remove watch'){
  if(!w){out.append(el('p',{class:'empty'},'No active watch to remove.'),btn('Back to request',()=>navTo('Case')));return;}
  const actions=section(btn('Keep watch',()=>navTo('Case')));
  const panel=el('section',{class:'form-panel'},el('h3',{},'Remove watch for '+id+'?'),el('p',{},'Your previous updates will stay in Activity.'),actions);
  out.append(panel);
  confirmation(panel,'Confirm removal','remove_watch',{id:w.watch_id},expected,()=>navTo('Case','Watch removed.',{replace:true}),token,snapshot,actions);return;
 }
 if(page==='Watch preview'){
  if(!draft.length){out.append(el('p',{class:'empty'},'No changes selected. Choose changes before previewing.'),btn('Back to watch settings',()=>navTo('Watch settings',undefined,{state})));return;}
  const preview=el('section',{class:'form-panel'},el('h3',{},'Review watch for '+c.case_id),
    el('ul',{},draft.map(x=>el('li',{},label[x]))),el('p',{},'Updates will appear under Watches and activity.'),
    section(btn('Back to watch settings',()=>navTo('Watch settings',undefined,{state})),btn('Discard preview',()=>navTo('Case','Nothing saved.'))));
  out.append(preview);
  const confirm=confirmation(preview,'Confirm watch','save_watch',{id:c.case_id,change_types:draft,...(w?{watch_id:w.watch_id}:{})},expected,()=>navTo('Case','Watch saved.',{replace:true}),token,snapshot);
  confirm.dataset.watchConfirm='true';return;
 }
 const checks=choices.map(x=>el('input',{type:'checkbox',value:x,'aria-label':label[x],...(draft.includes(x)?{checked:true}:{})}));
 const err=el('p',{role:'alert',class:'form-error'});
 const card=el('section',{class:'form-panel'},el('h3',{},'Watch settings for '+c.case_id),
  el('fieldset',{},el('legend',{},'Changes to watch'),...checks.map(x=>el('label',{class:'choice'},x,label[x.value]))),
  err);
 function readDraft(){return checks.filter(x=>x.checked).map(x=>x.value)}
 for(const check of checks)check.addEventListener('change',()=>{draft=readDraft();history.replaceState(state,'',href());err.textContent=''});
 const preview=btn('Preview watch',event=>{
  draft=readDraft();
  if(!draft.length){err.textContent='Select at least one change.';return;}
  if(w&&w.change_types.length===draft.length&&w.change_types.every(x=>draft.includes(x))){err.textContent='Choose a different set of changes to update this watch.';return;}
  previewActivation=pointerPositions.get(event)??null;
  return navTo('Watch preview',undefined,{state});
 });
 preview.className='primary';card.append(section(btn('Cancel',()=>navTo('Case','Nothing saved.')),preview));out.append(card);
}
// Only a visible activity page owns a refresh cycle. Drafts and requests
// awaiting a retry are never replaced by background work.
let refreshFeed=null;const pendingAcks=new Map(),ackNotices=new Map();
function checkFeed(){
 if(document.visibilityState==='visible')void refreshFeed?.();
}
async function dashboard(token){
 let reading=false,requested=false,pending=false,previous,protectedPointer;
 const refresh=btn('Refresh',()=>read(true));
 const content=el('div',{class:'feed'});
 content.addEventListener('pointermove',event=>{
  if(protectedPointer&&Math.hypot(event.clientX-protectedPointer.x,event.clientY-protectedPointer.y)>=24)protectedPointer=null;
 });
 const current=()=>token===step&&page==='Watches and activity'&&!busy;
 async function read(manual=false,afterWrite=false,anchor=null){
  if(!current())return;
  requested ||= manual;
  if(reading){pending ||= afterWrite;return;}
  reading=true;
  try{
   const [w,a]=await pairedRead(token,()=>call('list_watches'),()=>call('list_activity'));
   if(!current())return;
   // A fresh authoritative read resolves a lost response without sending
   // another request when the acknowledgement already exists.
   for(const x of a.items)if(x.acknowledged_at){pendingAcks.delete(x.activity_id);ackNotices.delete(x.activity_id);}
   const signature=JSON.stringify([w.version,w.items,a.items,[...pendingAcks.keys()],[...ackNotices]]);
   if(previous!==signature){
    const focused=document.activeElement,scrollY=window.scrollY;
    const restore=content.contains(focused);
    const key=focused.dataset?.feedKey,sectionId=focused.closest('.activity-block')?.querySelector('h3')?.id;
    const active=el('section',{class:'activity-block'},el('h3',{id:'subscriptions',tabindex:'-1'},'Your watches'));
    if(!w.items.length)active.append(el('p',{class:'empty'},'No active watches.'));
    else active.append(el('ul',{class:'watches'},w.items.map(x=>{
     const link=btn('Open '+x.case_id,()=>open(x.case_id));link.dataset.feedKey='watch:'+x.watch_id;
     return el('li',{},el('span',{},watchLabel(x.change_types)),link);
    })));
    const activity=el('section',{class:'activity-block'},el('h3',{id:'activity',tabindex:'-1'},'Activity'));
    if(!a.items.length)activity.append(el('p',{class:'empty'},'No activity yet.'));
    else for(const x of a.items){
     const card=el('section',{class:'reminder','data-activity-id':x.activity_id},el('h4',{},x.case_id+' · '+label[x.change_type]),el('p',{},x.message),el('p',{},date(x.at)));
     const retry=pendingAcks.get(x.activity_id);
     if(x.acknowledged_at)card.append(el('p',{class:'acknowledged',tabindex:'-1','data-feed-key':'activity:'+x.activity_id},'Acknowledged'));
     if(has('ack_activity')&&!x.acknowledged_at){
      const ack=btn('Acknowledge '+x.case_id,async event=>{
       if(busy||!card.isConnected)return;
       // A quick repeat in the same screen area must not write to a
       // different reminder even if the browser cannot fully restore position.
       const pp=protectedPointer;
       if(event.detail>0&&pp&&pp.id!==x.activity_id&&Math.hypot(event.clientX-pp.x,event.clientY-pp.y)<24)return;
       protectedPointer=null;
       const args=pendingAcks.get(x.activity_id)??{id:x.activity_id,expected_version:a.version,request_id:crypto.randomUUID()};
       const wasFocused=document.activeElement===ack;
       const anchor={id:x.activity_id,top:ack.getBoundingClientRect().top,cardTop:card.getBoundingClientRect().top};
       busy=true;ack.disabled=true;
       let message;
       try{
        await call('ack_activity',args);pendingAcks.delete(x.activity_id);ackNotices.delete(x.activity_id);message='Activity acknowledged.';
       }catch(e){
        if(!e.known){
         pendingAcks.set(x.activity_id,args);message='No confirmation received. Try again to check this same request.';ackNotices.set(x.activity_id,message);
        }else{
         pendingAcks.delete(x.activity_id);
         message=['stale_version','not_found','already_acknowledged'].includes(e.code)?'Activity was updated before this acknowledgement. Review it again.':'This change is unavailable. Refresh and try again.';
         ackNotices.set(x.activity_id,message);
         if(event.detail>0)protectedPointer={id:x.activity_id,x:event.clientX,y:event.clientY};
        }
       }finally{busy=false;ack.disabled=false;}
       if(token===step&&card.isConnected){
        // Use a fresh paired read without replacing the page or its scroll/focus.
        while(reading&&token===step)await new Promise(resolve=>setTimeout(resolve,20));
        await read(false,true,anchor);
        const target=[...content.querySelectorAll('[data-feed-key]')].find(e=>e.dataset.feedKey==='activity:'+x.activity_id);
        // If the read confirms an acknowledged state after an uncertain
        // response, remove the warning everywhere, including the live region.
        if(target?.classList.contains('acknowledged'))message='Activity acknowledged.';
        // A card-local alert is enough for a refusal; avoid two identical alerts.
        say(ackNotices.has(x.activity_id)?'':message);
        if(wasFocused&&token===step&&document.activeElement===document.body){
         const target=[...content.querySelectorAll('[data-feed-key]')].find(e=>e.dataset.feedKey==='activity:'+x.activity_id)||document.getElementById('activity');
         target?.focus({preventScroll:true});
        }
        // If the refresh failed, preserve the old card and its actionable notice.
        if(ackNotices.has(x.activity_id)&&card.isConnected)error.textContent=message;
       }
      });
      ack.className='primary';ack.dataset.feedKey='activity:'+x.activity_id;
      const error=el('p',{role:'alert',class:'form-error'},ackNotices.get(x.activity_id)??(retry?'No confirmation received. Try again to check this same request.':''));
      card.append(ack,error);
     }
     activity.append(card);
    }
    content.replaceChildren(active,activity);
    if(restore){
     const target=(key&&[...content.querySelectorAll('[data-feed-key]')].find(x=>x.dataset.feedKey===key))||document.getElementById(sectionId)||heading;
     target.focus({preventScroll:true});
    }
    if(previous)say('Watches and activity updated.');
    window.scrollTo(0,scrollY);
    if(anchor){
     const card=[...content.querySelectorAll('[data-activity-id]')].find(e=>e.dataset.activityId===anchor.id);
     if(card){
      const action=card.querySelector('button[data-feed-key]');
      const delta=(action??card).getBoundingClientRect().top-(action?anchor.top:anchor.cardTop);
      window.scrollBy(0,delta);
     }
    }
    previous=signature;
   }
   if(requested)say('Watches and activity refreshed.');
  }catch(e){
   if(!previous)throw e;
   if(current())say('Could not update activity. Try Refresh.');
  }finally{reading=requested=false;if(pending){pending=false;void read(false,true);}}
 }
 out.append(refresh,content);
 await read();
 if(current())refreshFeed=read;
}
function missingPage(){
 out.append(el('section',{class:'not-found'},el('p',{class:'notice'},'This link does not lead to a service request page.'),
  btn('Back to lookup',()=>toLookup('lookup-number'))));
}
function notFound(){
 const number=filters.case_id;
 out.append(el('section',{class:'not-found'},el('p',{class:'notice'},number?'Service request '+number+' was not found.':'Enter a valid service request number.'),
  btn('Try again',()=>toLookup('lookup-number'))));
}
async function show(next=page,message,scrollY=0){
 page=next;const token=++step;refreshFeed=null;
 if(next!=='Watch preview')previewActivation=null;
 for(const b of nav.querySelectorAll('[data-page]')){
  if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 heading.textContent=titles[page];lead.textContent=summaries[page];lead.hidden=!lead.textContent;root.dataset.route=routeNames[page];
 crumb.replaceChildren('Home / ',el('a',{href:next==='Not found'?'#/lookup':href('Lookup'),onclick:e=>{
  e.preventDefault();
  if(next==='Not found'){void toLookup('lookup-number');return;}
  id=null;void navTo('Lookup').then(()=>focusTarget('matches'));
 }},'Service Requests'));
 if(['Watch settings','Watch preview','Remove watch'].includes(next)&&id)
  crumb.append(' / ',el('a',{href:href('Case'),onclick:e=>{e.preventDefault();void navTo('Case')}},'Service Request Status'));
 if(next!=='Lookup')crumb.append(' / '+titles[next]);
 out.replaceChildren();root.dataset.ready='false';say('Loading…');
 heading.focus({preventScroll:true});window.scrollTo(0,0);
 try{await (next==='Lookup'?lookup(token):next==='Case'?caseView(token):next==='Not found'?notFound():next==='Page not found'?missingPage():next==='Help'?helpView():next==='Watches and activity'?dashboard(token):watchView(token));if(token===step){say(message??'');renderedHash=location.hash;window.scrollTo(0,scrollY);if(next==='Watch preview'){separatePreviewConfirmation();if(previewActivation)previewActivation.readyAt=performance.now();}root.dataset.ready='true';rememberScroll();}}
 catch(e){
  if(token!==step)return;
  if(e.code==='not_found'&&['Case','Watch settings','Watch preview','Remove watch'].includes(next))return missing(id);
  say('Could not load this page. Please try again.');
  out.replaceChildren(btn('Try again',()=>show(next)),btn('Back to lookup',()=>toLookup('lookup-number')));
  renderedHash=location.hash;if(next==='Watch preview'&&previewActivation)previewActivation.readyAt=performance.now();root.dataset.ready='true';rememberScroll();
 }
}
async function init(){
 const access=new URLSearchParams(location.hash.slice(1)).get('access');
 if(access){const destination=new URLSearchParams(location.hash.slice(1)).get('route');history.replaceState(null,'',location.pathname+(destination?.startsWith('/')?'#'+destination:'#/lookup'));({csrf}=await req('/session',{token:access}));}
 else ({csrf}=await req('/session'));
 allowed=new Set((await req('/api/tools')).tools.map(x=>x.name));
 const initialMessage=restoreRoute();
 const mainLink=btn('Look Up Service Requests',()=>toLookup('lookup-number'));mainLink.dataset.page='Lookup';
 const updates=btn('Watches and activity',()=>navTo('Watches and activity'));updates.dataset.page='Watches and activity';
 const helpLink=btn('Help',()=>{id=null;filters={};offset=0;return navTo('Help')});helpLink.dataset.page='Help';
 nav.replaceChildren(mainLink,updates,helpLink);
 addEventListener('popstate',()=>{clearTimeout(scrollTimer);const message=restoreRoute();void show(page,message,history.state?.scrollY??0)});
 addEventListener('focus',checkFeed);
 addEventListener('pageshow',checkFeed);
 document.addEventListener('visibilitychange',checkFeed);
 setInterval(checkFeed,5000);
 await show(page,initialMessage,history.state?.scrollY??0);
}
init().catch(()=>say('Could not connect. Reopen the service link to try again.'));

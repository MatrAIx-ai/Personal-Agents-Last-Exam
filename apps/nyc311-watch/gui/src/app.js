import {el} from '/shared/client.js';
const root=document.querySelector('#app'), live=el('p',{role:'status','aria-live':'polite'}),
 nav=el('nav',{'aria-label':'Service navigation'}),out=el('article',{id:'content'});
const heading=el('h2',{tabindex:'-1'}), lead=el('p',{}), crumb=el('p',{class:'trail'});
const fastField=el('input',{type:'search','aria-label':'Search by service request number',placeholder:'Search request number',maxlength:'64',required:true});
const fast=el('form',{class:'quick-search',role:'search'},fastField,el('button',{type:'submit'},'Search'));
fast.addEventListener('submit',e=>{e.preventDefault();findRequest(fastField.value,false)});
const toLookup=(target,options={})=>{id=null;offset=0;filters=options;return navTo('Lookup').then(()=>focusTarget(target));};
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
  footerColumn('Service requests', [['Check request status',()=>toLookup('lookup-number')],['Search by legacy number',()=>toLookup('lookup-number',{legacy:'1'})]]),
  footerColumn('Neighborhoods', [['Service request map',()=>toLookup('service-map')],['Filter requests',()=>toLookup('borough-filter')]]),
  footerColumn('Subscriptions', [['Your watches',()=>navTo('Watches and activity').then(()=>focusTarget('subscriptions'))],['Activity',()=>navTo('Watches and activity').then(()=>focusTarget('activity'))]]),
  footerColumn('Help', [['Finding your request number',()=>toLookup('number-help')],['How to follow a request',()=>toLookup('subscription-help')]]))));
const label={'in_progress':'In progress',open:'Open',closed:'Agency closed',unknown:'Status not yet observed',resolved:'Agency closure',reopened:'Reopened',agency_changed:'Agency changed',admin_update:'Administrative update'};
const choices=['resolved','reopened','agency_changed','admin_update'];
const boroughs=['BRONX','BROOKLYN','MANHATTAN','QUEENS','STATEN ISLAND'];
const when=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'});
const boroughName=b=>b.toLowerCase().replace(/(^| )\p{L}/gu,m=>m.toUpperCase());
const date=at=>at?when.format(new Date(at))+' (New York time)':'Not observed';
let csrf,allowed=new Set(),page='Lookup',id=null,step=0,busy=false,offset=0,filters={},draft=[];
const routeNames={Lookup:'lookup',Case:'request','Not found':'not-found','Watches and activity':'activity','Watch settings':'watch','Watch preview':'preview','Remove watch':'remove'};
const titles={Lookup:'Look Up Service Requests',Case:'Service Request Status','Not found':'Service Request Not Found','Watches and activity':'Watches and activity','Watch settings':'Watch Request Changes','Watch preview':'Review Watch','Remove watch':'Remove Watch'};
const summaries={Lookup:'Check the status of a service request or browse requests on a map.',Case:'Review the request details and the latest agency status.','Not found':'','Watches and activity':'See the street-condition requests you are watching and recent updates.','Watch settings':'Choose the changes that to follow.','Watch preview':'Review your selections before saving.','Remove watch':'Review the change before removing this watch.'};
function href(next=page){
 const q=new URLSearchParams();
 if(id)q.set('request',id);
 for(const [k,v] of Object.entries(filters))q.set(k,v);
 if(offset)q.set('offset',offset);
 if(['Watch settings','Watch preview'].includes(next)&&draft.length)q.set('changes',draft.join(','));
 const suffix=q.toString();
 return '#/'+routeNames[next]+(suffix?'?'+suffix:'');
}
function restoreRoute(){
 const [path,query]=location.hash.replace(/^#\/?/,'').split('?',2),q=new URLSearchParams(query);
 page=Object.keys(routeNames).find(k=>routeNames[k]===path)||'Lookup';id=q.get('request')||null;
 const status=q.get('status'),borough=q.get('borough'),caseId=q.get('case_id'),rawOffset=q.get('offset'),created=q.get('created'),problem=q.get('problem');
 offset=/^\d{1,4}$/.test(rawOffset??'')?Number(rawOffset):0;
 filters={...(caseId?{case_id:caseId.slice(0,64)}:{}),...(boroughs.includes(borough)?{borough}:{}),
  ...(['open','in_progress','closed','unknown'].includes(status)?{status}:{}),...(q.get('legacy')==='1'?{legacy:'1'}:{}),
  ...(/^\d{4}-\d{2}$/.test(created??'')?{created}:{}),...(problem?{problem:problem.slice(0,80)}:{})};
 draft=(q.get('changes')||'').split(',').filter(v=>choices.includes(v));
}
function navigation(next,replace=false,viewState=null){
 page=next;const target=href(next);
 if(location.hash!==target)history[replace?'replaceState':'pushState'](viewState,'',target);
 else if(viewState)history.replaceState(viewState,'',target);
}
function navTo(next,message,options){
 navigation(next,options?.replace,options?.state??null);return show(next,message);
}
const has=n=>allowed.has('civic311.'+n);
const say=t=>{live.textContent=t};
function btn(title,cb){return el('button',{type:'button',onclick:()=>{if(!busy)Promise.resolve().then(cb).catch(e=>say(e.message));}},title);}
async function req(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf??''},body:JSON.stringify(body)}:{});
 const j=await res.json();if(!res.ok)throw Object.assign(Error(j.error||'Could not load the request. Try again.'),{known:true});return j;
}
async function call(n,args={}){
 if(!has(n))throw Object.assign(Error('This action is unavailable in the current access policy.'),{known:true});
 const j=await req('/api/call',{name:'civic311.'+n,arguments:args});
 if(!['ok','committed'].includes(j.status))throw Object.assign(Error(j.message||j.status),{known:true});
 return j;
}
function section(...items){const row=el('div',{class:'actions'},...items);return row}
function confirmation(panel,caption,operation,params,version,done,token){
 let args,finished=false;
 const error=el('p',{role:'alert',class:'form-error'});
 const action=btn(caption,async()=>{
  if(finished||token!==step||!panel.isConnected)return;
  args??={...params,expected_version:version,request_id:crypto.randomUUID()};
  busy=true;action.disabled=true;
  try{
   await call(operation,args);finished=true;busy=false;if(token===step&&panel.isConnected)await done();
  }catch(e){
   error.textContent=e.known?e.message:'No confirmation received. Retry the same request or refresh to verify the result.';
   finished=!!e.known;
  }finally{busy=false;action.disabled=finished;}
 });
 action.className='primary';panel.append(action,error);
}
const open=caseId=>{id=caseId;return navTo('Case')};
const select=(title,values,selected)=>el('select',{'aria-label':title},el('option',{value:''},'Any'),...values.map(v=>el('option',{value:v,...(v===selected?{selected:true}:{})},label[v]??(boroughs.includes(v)?boroughName(v):v))));
// Schematic map, with no per-case coordinates or network dependency.
function boroughMap(selected,items,choose){
 const areas=[['BRONX','Bronx'],['MANHATTAN','Manhattan'],['QUEENS','Queens'],['BROOKLYN','Brooklyn'],['STATEN ISLAND','Staten Island']];
 const map=el('div',{class:'map-graphic',role:'group','aria-label':'Map of the five New York City boroughs'});
 const graphic=el('canvas',{width:1050,height:780,'aria-hidden':'true'});
 const g=graphic.getContext('2d');
 g.scale(3,3);g.translate(-70,-5);g.fillStyle='#cbe2f1';g.fillRect(70,5,350,260);
 const shape=(d,color,line)=>{
  const p=new Path2D(d);g.fillStyle=color;g.fill(p);if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke(p);}
 };
 shape('M70 5H219L208 55 199 73 196 107 177 138 179 155 154 164 118 173 95 195 70 205Z M337 5H420V72L391 83 368 71 347 73 329 57Z','#eef1e9');
 const outlines=[
  'M237 27 279 19 303 37 309 58 290 83 264 84 254 100 238 87 245 64 233 53Z',
  'M234 57 245 65 238 87 254 100 235 116 224 139 209 153 205 144 210 121 227 95Z',
  'M263 95 283 89 295 79 320 89 359 86 370 105 354 131 369 150 346 172 335 188 303 181 295 159 273 156 257 139 247 128Z',
  'M231 148 249 136 266 145 272 158 292 162 298 180 322 188 333 206 304 218 273 216 263 232 238 226 218 206 221 191 213 173Z',
  'M137 189 160 187 173 177 192 187 197 207 182 216 173 234 151 247 129 245 122 227 128 207Z'
 ];
 outlines.forEach((part,i)=>shape(part,selected===areas[i][0]?'#fcf1a8':'#f3f4e9','#9ab1a7'));
 g.fillStyle='#4d666d';g.font='7px sans-serif';g.textAlign='center';
 g.fillText('Bronx',278,38);g.fillText('Manhattan',203,105);g.fillText('Queens',324,111);g.fillText('Brooklyn',274,175);g.fillText('Staten Island',153,198);
 map.append(graphic);
 const countByBorough=new Map();
 for(const item of items)countByBorough.set(item.borough,(countByBorough.get(item.borough)||0)+1);
 areas.forEach(([key,name],i)=>{
  const count=countByBorough.get(key)||0,active=selected===key;
  map.append(el('button',{type:'button',class:'borough borough-'+i,title:name+' · '+count+' on this page','aria-pressed':String(active),
    'aria-label':name+' on map: '+count+' requests on this page',onclick:()=>choose(active?'':key)},String(count)));
 });
 return el('div',{class:'map-panel'},map,el('p',{},'Requests on this page, grouped by borough'));
}
function findRequest(value,legacy){
 if(busy)return;
 const entered=value.trim(),case_id=(legacy?entered:entered.replace(/^311-/i,'')).toUpperCase();
 if(!case_id)return;
 filters={case_id,...(legacy?{legacy:'1'}:{})};offset=0;id=null;void navTo('Lookup');
}
const month=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'America/New_York'});
function monthKey(value){
 const ymd=Object.fromEntries(month.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return ymd.year+'-'+ymd.month;
}
async function browseCases(token,args){
 if(!filters.created&&!filters.problem)return call('search_cases',{...args,offset,limit:15});
 // Apply optional GUI filters over every Core-visible page, before display pagination.
 const selected=[];
 let cursor=0;const problem=filters.problem?.toLowerCase();
 do{
  const batch=await call('search_cases',{...args,offset:cursor,limit:100});
  if(token!==step)return;
  selected.push(...batch.items.filter(c=>(!filters.created||monthKey(c.created_at)===filters.created)&&
   (!problem||(c.category+' '+(c.descriptor??'')).toLowerCase().includes(problem))));
  cursor=batch.next_offset;
 }while(cursor!==null);
 return {items:selected.slice(offset,offset+15),total:selected.length,next_offset:selected.length>offset+15?offset+15:null};
}
async function lookup(token){
 const {case_id,borough:area,status:condition,legacy}=filters;
 const r=await browseCases(token,{...(case_id?{case_id}:{}),...(area?{borough:area}:{}),...(condition?{status:condition}:{})});if(token!==step||!r)return;
 if(case_id&&!r.items.length){await navTo('Not found',undefined,{replace:true});return;}
 const field=el('input',{id:'lookup-number',type:'text',maxlength:'64','aria-label':legacy?'Legacy request number':'Service request number',value:case_id??'',placeholder:legacy?'e.g. R202611-01':'e.g. 311-R202611-01',required:true});
 const toggle=el('a',{href:legacy?'#/lookup':'#/lookup?legacy=1',onclick:e=>{e.preventDefault();void toLookup('lookup-number',legacy?{}:{legacy:'1'})}},legacy?'Find a request that starts with 311-':'Find a request that does not start with 311-');
 const borough=select('Borough',boroughs,area),status=select('Status',['open','in_progress','closed','unknown'],condition);
 borough.id='borough-filter';
 const created=el('input',{type:'month','aria-label':'Date reported',value:filters.created??''});
 const problem=el('input',{type:'search','aria-label':'Problem',maxlength:'80',value:filters.problem??'',placeholder:'e.g. Cave-in'});
 const apply=(bors=borough.value)=>{
  if(busy)return;
  filters=Object.fromEntries(Object.entries({borough:bors,status:status.value,created:created.value,problem:problem.value.trim()}).filter(([,v])=>v));offset=0;id=null;
  void navTo('Lookup');
 };
 const form=el('form',{class:'request-lookup'},el('label',{},legacy?'Legacy request number':'Service request number',field),el('button',{type:'submit',class:'primary'},'Search cases'));
 form.addEventListener('submit',e=>{e.preventDefault();findRequest(field.value,!!legacy)});
 const activeFilters=el('form',{class:'browse-filters'},el('h4',{},'Filter service requests'),
  el('label',{},'Borough',borough),el('label',{},'Date reported',created),el('label',{},'Problem',problem),el('label',{},'Status',status),
  el('button',{type:'submit',class:'primary'},'Apply filters'),el('button',{type:'reset'},'Clear filters'));
 activeFilters.addEventListener('submit',e=>{e.preventDefault();apply()});
 activeFilters.addEventListener('reset',e=>{e.preventDefault();borough.value='';status.value='';created.value='';problem.value='';apply()});
 const paging=section();
 if(offset>0)paging.append(btn('Previous cases',()=>{offset=Math.max(0,offset-15);return navTo('Lookup')}));
 if(r.next_offset!==null)paging.append(btn('Next cases',()=>{offset=r.next_offset;return navTo('Lookup')}));
 out.append(el('section',{class:'search-pane'},el('h3',{},'Check Service Request Status'),
  el('p',{},'Enter your service request number to view its status.'),form,el('p',{},toggle)),
  el('section',{class:'browse-pane','aria-label':'Browse service requests'},el('h3',{id:'service-map',tabindex:'-1'},'See Service Requests on a Map'),
   el('p',{},'Choose a borough on the map or use the filters to find requests.'),
   el('div',{class:'browse-grid'},boroughMap(area,r.items,apply),activeFilters),
   el('section',{class:'results-pane','aria-label':'Matching service requests'},el('header',{class:'section-head'},el('h4',{},'Matching service requests'),el('p',{},r.total+' matching request'+(r.total===1?'':'s'))),
    r.items.length?el('ul',{class:'results'},r.items.map(c=>el('li',{},el('div',{},el('strong',{},c.category),el('p',{},boroughName(c.borough)+' · '+date(c.created_at))),
     el('span',{class:'badge','data-status':c.status},label[c.status]??c.status),btn('Open '+c.case_id,()=>open(c.case_id))))):el('p',{class:'empty'},'No matching case.'),paging)),
  el('section',{class:'request-help'},el('h3',{id:'number-help',tabindex:'-1'},'Finding your request number'),el('p',{},'Use the number on your service request confirmation. If it does not start with 311-, select the legacy number lookup.'),
  el('h3',{id:'subscription-help',tabindex:'-1'},'How to follow a request'),el('p',{},'Open the request and choose Subscribe. Select the changes you want to follow, then review and confirm. Updates appear under Watches and activity.')));
}
const fact=(name,value)=>el('div',{class:'fact'},el('dt',{},name),el('dd',{},value));
const obsName={'derived-open-at-creation':'Derived at request creation','recorded-closure':'City-recorded closure date','capture-snapshot':'City source capture','synthetic-generated':'Synthetic fixture','scenario-event':'Scenario event'};
async function loadCase(token){
 if(!id){out.append(el('p',{class:'empty'},'Select a case from Lookup.'));return false;}
 const key=id;
 const [r,w]=await Promise.all([call('read_case',{id:key}),call('list_watches')]);if(token!==step)return false;
 return [r.item,w.items.find(x=>x.case_id===key),w.version];
}
async function caseView(token){
 const info=await loadCase(token);if(!info)return;
 const [c,current,version]=info;
 const row=el('div',{class:'request-actions'});
 if(has('save_watch'))row.append(btn(current?'Edit watch':'Subscribe',()=>{draft=current?[...current.change_types]:[];return navTo('Watch settings',undefined,{state:{expected:version}})}));
 if(current&&has('remove_watch'))row.append(btn('Remove watch',()=>navTo('Remove watch',undefined,{state:{expected:version}})));
 out.append(el('div',{class:'request-head'},el('h3',{},'Service Request '+c.case_id),row),
  el('dl',{class:'request-detail','aria-label':'Service request detail'},
   el('div',{class:'fact-row'},fact('Service request number',c.case_id),fact('Request status',boroughName(c.borough)+' · '+label[c.status])),
   el('div',{class:'fact-row'},fact('Date reported',date(c.created_at)),fact('Recorded closure (source)',date(c.recorded_closed_at))),
   el('div',{class:'fact-row'},fact('Problem',c.category),fact('Agency',c.agency??'Not observed')),
   el('div',{class:'fact-row'},fact('Problem details',c.descriptor??'Not recorded'),fact('Last updated',date(c.last_updated_at))),
   el('div',{class:'fact-row'},fact('Borough',boroughName(c.borough)),fact('Status source',obsName[c.observation_basis]??'Not recorded'))),
  el('section',{class:'agency-feedback','aria-labelledby':'agency-feedback'},el('h3',{id:'agency-feedback'},'Agency Feedback'),
   el('p',{},c.admin_update_code?c.admin_update_code.replaceAll('_',' '):'No agency feedback available.')));

 if(current)out.append(el('p',{class:'notice'},'Watching: '+current.change_types.map(x=>label[x]).join(', ')));
}
async function watchView(token){
 const info=await loadCase(token);if(!info)return;
 if(!has(page==='Remove watch'?'remove_watch':'save_watch')){
  out.append(el('p',{class:'empty'},'This action is unavailable in the current access policy.'),btn('Back to request',()=>navTo('Case')));return;
 }
 const [c,w,version]=info, expected=history.state?.expected??version;
 if(page==='Remove watch'){
  if(!w){out.append(el('p',{class:'empty'},'No active watch to remove.'),btn('Back to request',()=>navTo('Case')));return;}
  const panel=el('section',{class:'form-panel'},el('h3',{},'Remove watch for '+id+'?'),el('p',{},'Your previous updates will stay in Activity.'),btn('Keep watch',()=>navTo('Case')));
  out.append(panel);
  confirmation(panel,'Confirm removal','remove_watch',{id:w.watch_id},expected,()=>navTo('Case','Watch removed.',{replace:true}),token);return;
 }
 if(page==='Watch preview'){
  if(!draft.length){out.append(el('p',{class:'empty'},'No changes selected. Choose changes before previewing.'),btn('Back to watch settings',()=>navTo('Watch settings',undefined,{state:{expected}})));return;}
  const preview=el('section',{class:'form-panel'},el('h3',{},'Review watch for '+c.case_id),
    el('ul',{},draft.map(x=>el('li',{},label[x]))),el('p',{},'Updates will appear under Watches and activity.'),
    section(btn('Back to watch settings',()=>navTo('Watch settings',undefined,{state:{expected}})),btn('Discard preview',()=>navTo('Case','Nothing saved.'))));
  out.append(preview);
  confirmation(preview,'Confirm watch','save_watch',{id:c.case_id,change_types:draft,...(w?{watch_id:w.watch_id}:{})},expected,()=>navTo('Case','Watch saved.',{replace:true}),token);return;
 }
 const checks=choices.map(x=>el('input',{type:'checkbox',value:x,'aria-label':label[x],...(draft.includes(x)?{checked:true}:{})}));
 const err=el('p',{role:'alert',class:'form-error'});
 const card=el('section',{class:'form-panel'},el('h3',{},'Watch settings for '+c.case_id),
  el('fieldset',{},el('legend',{},'Changes to watch'),...checks.map(x=>el('label',{class:'choice'},x,label[x.value]))),
  err);
 function readDraft(){return checks.filter(x=>x.checked).map(x=>x.value)}
 for(const check of checks)check.addEventListener('change',()=>{draft=readDraft();history.replaceState({expected},'',href());err.textContent=''});
 const preview=btn('Preview watch',()=>{
  draft=readDraft();
  if(!draft.length){err.textContent='Select at least one change.';return;}
  if(w&&w.change_types.length===draft.length&&w.change_types.every(x=>draft.includes(x))){err.textContent='Choose a different set of changes to update this watch.';return;}
  return navTo('Watch preview',undefined,{state:{expected}});
 });
 preview.className='primary';card.append(section(btn('Discard preview',()=>navTo('Case','Nothing saved.')),preview));out.append(card);
}
async function dashboard(token){
 const w=await call('list_watches'),a=await call('list_activity');if(token!==step)return;
 const active=el('section',{class:'activity-block'},el('h3',{id:'subscriptions',tabindex:'-1'},'Your watches'));out.append(active);
 if(!w.items.length)active.append(el('p',{class:'empty'},'No active watches.'));
 else active.append(el('ul',{class:'watches'},w.items.map(x=>el('li',{},el('span',{},x.change_types.map(y=>label[y]).join(', ')),btn('Open '+x.case_id,()=>open(x.case_id))))));
 const activity=el('section',{class:'activity-block'},el('h3',{id:'activity',tabindex:'-1'},'Activity'));out.append(activity);
 if(!a.items.length)activity.append(el('p',{class:'empty'},'No activity yet.'));
 else for(const x of a.items){
  const card=el('section',{class:'reminder'},el('h4',{},x.case_id+' · '+label[x.change_type]),el('p',{},x.change_type==='resolved'?'The agency closed this case.':x.message),el('p',{},date(x.at)));
  if(x.acknowledged_at)card.append(el('p',{},'Acknowledged'));
  else if(has('ack_activity'))confirmation(card,'Acknowledge '+x.case_id,'ack_activity',{id:x.activity_id},a.version,()=>show('Watches and activity','Reminder acknowledged.'),token);
  activity.append(card);
 }
}
function notFound(){
 out.append(el('section',{class:'not-found'},el('p',{class:'notice'},'No matching case.'+(filters.case_id?' Service request '+filters.case_id+' was not found.':'')),
  btn('Try again',()=>{delete filters.case_id;offset=0;return navTo('Lookup')})));
}
async function show(next=page,message){
 page=next;const token=++step;
 for(const b of nav.querySelectorAll('[data-page]')){
  if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  if(b.dataset.page==='Case')b.hidden=!id;
 }
 heading.textContent=titles[page];lead.textContent=summaries[page];lead.hidden=!lead.textContent;root.dataset.route=routeNames[page];
 crumb.textContent=next==='Lookup'?'Home / Service Requests':'Home / Service Requests / '+titles[next];
 out.replaceChildren();root.dataset.ready='false';say('Loading…');
 try{await (next==='Lookup'?lookup(token):next==='Case'?caseView(token):next==='Not found'?notFound():next==='Watches and activity'?dashboard(token):watchView(token));if(token===step){root.dataset.ready='true';say(message??'');}}
 catch(e){if(token===step){say(e.message);out.append(el('p',{role:'alert'},e.message));}}
}
async function init(){
 const access=new URLSearchParams(location.hash.slice(1)).get('access');
 if(access){const destination=new URLSearchParams(location.hash.slice(1)).get('route');history.replaceState(null,'',location.pathname+(destination?.startsWith('/')?'#'+destination:'#/lookup'));({csrf}=await req('/session',{token:access}));}
 else ({csrf}=await req('/session'));
 allowed=new Set((await req('/api/tools')).tools.map(x=>x.name));
 restoreRoute();
 const mainLink=btn('Look Up Service Requests',()=>toLookup('lookup-number'));mainLink.dataset.page='Lookup';
 const currentLink=btn('Case',()=>navTo('Case'));currentLink.dataset.page='Case';
 const updates=btn('Watches and activity',()=>navTo('Watches and activity'));updates.dataset.page='Watches and activity';
 nav.replaceChildren(btn('Browse Topics',()=>toLookup('service-map')),mainLink,currentLink,updates,btn('Help',()=>toLookup('number-help')),btn('Refresh',()=>show()));
 addEventListener('popstate',()=>{restoreRoute();void show()});
 await show();
}
init().catch(e=>say(e.message));

import {el,tag,textBlock,metadata,human} from '/shared/client.js';
// HarborHome GUI: resident and manager hash routes over the same Host run
// state as the harborhome.* tools. Resident list follows the FolioSpace
// maintenance picture: Request Maintenance button, open request cards with
// status/description/date/number, View details / Add Update / Request
// Cancellation, closed requests below.
const CATS=['plumbing','electrical','hvac','appliance','general','locksmith','pest','painting','flooring'];
const OPEN=['submitted','triaged','scheduled','in_progress','reopened'];
const money=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2});
const day=v=>v?String(v).slice(0,10):'—';
const when=v=>v?String(v).slice(0,16).replace('T',' '):'—';
document.body.dataset.app='harborhome';document.title='HarborHome · PALE';
let csrf='',version=null;
let data={requests:[],properties:[],vendors:[],visits:[],credits:[]};
let query='',tab='open',sortBy='newest',shown=10,managerTab='open';
const status=el('p',{role:'status','aria-live':'polite',id:'status'},'Connecting…');
const main=el('main',{class:'hh-shell'});
const dialog=el('dialog',{'aria-label':'HarborHome operation'});
async function request(url,method='GET',value){
  const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(value)}:{})});
  const out=await r.json();if(!r.ok)throw Error(out.error||'Request failed');return out;
}
async function call(name,args={}){
  const r=await request('/api/call','POST',{name,arguments:args});
  if(!['ok','committed','ready'].includes(r.status))throw Error(r.message||r.status);
  if(r.version)version=r.version;return r;
}
async function write(name,args){
  const r=await call(name,{...args,expected_version:version,request_id:'web-'+crypto.randomUUID()});
  await refresh();return r;
}
async function refresh(){
  const [requests,properties,vendors,visits,credits]=await Promise.all([
    call('harborhome.requests.list',{limit:100}),call('harborhome.properties.list',{limit:100}),
    call('harborhome.vendors.list',{limit:100}),call('harborhome.visits.list',{limit:100}),
    call('harborhome.credits.list',{limit:100})]);
  data={requests:requests.items,properties:properties.items,vendors:vendors.items,
    visits:visits.items,credits:credits.items};
  render();
}
const property=()=>data.properties[0]||{name:'HarborHome',city:'',state:'',amenities:[]};
const unitLabel=id=>{const m=String(id).match(/unit-(\d+)/);return m?'Unit '+m[1]:id;};
const tenantUnit=()=>{
  const counts={};for(const r of data.requests)counts[r.unit_id]=(counts[r.unit_id]||0)+1;
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0];
};
const vendorName=id=>data.vendors.find(v=>v.id===id)?.name||'—';
const visitsFor=id=>data.visits.filter(v=>v.request_id===id);
function route(){
  const hash=location.hash.replace(/^#/,'')||'/requests';
  const parts=hash.split('/').filter(Boolean);
  if(parts[0]==='requests'&&parts[1])return {name:parts[2]==='access'?'access':'detail',id:parts[1]};
  if(parts[0]==='new')return {name:'new'};
  if(parts[0]==='manager')return {name:'manager'};
  if(parts[0]==='property')return {name:'property'};
  if(parts[0]==='vendors')return {name:'vendors'};
  if(parts[0]==='credits')return {name:'credits'};
  return {name:'list'};
}
function nav(current){
  const items=[['list','Maintenance','#/requests'],['new','Request Maintenance','#/new'],
    ['manager','Manager queue','#/manager'],['property','Property','#/property'],
    ['vendors','Vendors','#/vendors'],['credits','Rent credits','#/credits']];
  return el('header',{class:'hh-top'},
    el('div',{},el('h1',{},'HarborHome'),
      el('div',{class:'hh-home'},property().name+' · '+unitLabel(tenantUnit()||''))),
    el('nav',{'aria-label':'HarborHome navigation'},
      ...items.map(([id,label,href])=>el('button',{type:'button','data-nav':id,
        'aria-current':current===id?'page':false,onclick:()=>{location.hash=href;}},label))));
}
function pill(text,cls){return el('span',{class:'hh-pill '+(cls||text)},human(text));}
function field(label,input){return el('label',{class:'field'},el('span',{},label),input);}
function openForm(title,fields,submitLabel,onSubmit){
  const error=el('p',{role:'alert',class:'form-error'});
  const form=el('form',{},el('h2',{},title),...fields,error,
    el('div',{class:'form-actions'},
      el('button',{type:'button',onclick:()=>dialog.close()},'Cancel'),
      el('button',{type:'submit',class:'primary'},submitLabel)));
  form.onsubmit=async e=>{e.preventDefault();
    try{await onSubmit();dialog.close();status.textContent='All changes saved';}
    catch(err){error.textContent=err.message;}};
  dialog.replaceChildren(form);dialog.showModal();
}
function selectOf(values,value){
  const s=el('select',{},...values.map(v=>el('option',{value:v},human(v))));
  if(value)s.value=value;return s;
}
function photoPicker(selected=[]){
  const wrap=el('div',{class:'hh-photo-picker','aria-label':'Choose photos'});
  for(let i=1;i<=48;i++){
    const id='photo-'+String(i).padStart(3,'0');
    const box=el('input',{type:'checkbox',value:id,'data-photo':id});
    if(selected.includes(id))box.checked=true;
    wrap.append(el('label',{},el('img',{src:'/photos/'+id+'.png',alt:id}),box,' '+id));
  }
  return wrap;
}
const pickedPhotos=wrap=>[...wrap.querySelectorAll('input[data-photo]:checked')].map(x=>x.value);
function editForm(r){
  const title=el('input',{type:'text',value:r.title,required:true,'data-field':'title'});
  const desc=el('textarea',{required:true,'data-field':'description'},r.description);
  const cat=selectOf(CATS,r.category);cat.dataset.field='category';
  const urg=selectOf(['emergency','urgent','routine'],r.urgency);urg.dataset.field='urgency';
  const entry=selectOf(['granted','denied','pending'],r.entry_permission);entry.dataset.field='entry_permission';
  const photos=photoPicker(r.photo_ids);
  openForm('Add update',[field('Title',title),field('Description',desc),field('Category',cat),
    field('Urgency',urg),field('Entry permission',entry),field('Photos',photos)],'Save update',
    ()=>write('harborhome.requests.edit',{id:r.id,title:title.value,description:desc.value,
      category:cat.value,urgency:urg.value,entry_permission:entry.value,photo_ids:pickedPhotos(photos)}));
}
function withdrawForm(r){
  const reason=el('input',{type:'text','data-field':'reason',placeholder:'Reason (optional)'});
  openForm('Request cancellation',[el('p',{},'Withdraw request '+r.number+'? Any scheduled visit is cancelled and the vendor released.'),
    field('Reason',reason)],'Withdraw request',
    ()=>write('harborhome.requests.withdraw',{id:r.id,...(reason.value?{reason:reason.value}:{})}));
}
function requestCard(r,{manager=false}={}){
  const visits=visitsFor(r.id).filter(v=>['proposed','confirmed'].includes(v.status));
  const actions=el('div',{class:'hh-actions'},
    el('a',{href:'#/requests/'+r.id,'data-action':'View details'},'View details'));
  if(!manager&&['submitted','triaged'].includes(r.status)&&!r.dispatched_at)
    actions.append(el('button',{type:'button','data-action':'Add Update',onclick:()=>editForm(r)},'Add Update'));
  if(!manager&&OPEN.includes(r.status))
    actions.append(el('button',{type:'button',class:'danger','data-action':'Request Cancellation',onclick:()=>withdrawForm(r)},'Request Cancellation'));
  if(manager)actions.append(...managerActions(r));
  return el('article',{class:'hh-card','data-record-id':r.id},
    el('div',{class:'hh-meta'},pill(r.status),pill(r.urgency),el('span',{},r.number),
      el('span',{},unitLabel(r.unit_id)),el('span',{},human(r.category))),
    el('h3',{},r.title),el('p',{class:'hh-desc'},r.description),
    el('div',{class:'hh-meta'},el('span',{},'Submitted '+day(r.submitted_at)),
      el('span',{},'SLA due '+when(r.sla_due_at)),
      r.vendor_id?el('span',{},vendorName(r.vendor_id)):null,
      visits.length?el('span',{},'Visit '+when(visits[0].window_start)+' ('+visits[0].status+')'):null,
      r.escalated_at?el('span',{},'Escalated'):null,
      r.sla_breached_at?el('span',{},'SLA breached'):null),
    actions);
}
function managerActions(r){
  const out=[];
  const add=(label,fn,primary)=>out.push(el('button',{type:'button',class:primary?'primary':'',
    'data-action':label,onclick:fn},label));
  if(['submitted','reopened'].includes(r.status))
    add('Triage',()=>write('harborhome.requests.triage',{id:r.id}).catch(e=>{status.textContent=e.message;}),true);
  if(['triaged','reopened'].includes(r.status))add('Assign vendor',()=>{
    const sel=el('select',{'data-field':'vendor_id'},
      ...data.vendors.filter(v=>v.active).map(v=>el('option',{value:v.id},v.name+' ('+human(v.trade)+')')));
    openForm('Assign vendor',[field('Vendor',sel)],'Assign vendor',
      ()=>write('harborhome.requests.assign_vendor',{id:r.id,vendor_id:sel.value}));},true);
  if(r.vendor_id&&OPEN.includes(r.status))add('Propose visit',()=>{
    const start=el('input',{type:'datetime-local',required:true,'data-field':'window_start'});
    const end=el('input',{type:'datetime-local',required:true,'data-field':'window_end'});
    openForm('Propose visit window',[field('Window start',start),field('Window end',end)],'Propose visit',
      ()=>write('harborhome.visits.propose',{id:r.id,
        window_start:new Date(start.value).toISOString(),window_end:new Date(end.value).toISOString()}));});
  const confirmed=visitsFor(r.id).find(v=>v.status==='confirmed');
  if(confirmed)add('Complete visit',()=>{
    const note=el('textarea',{'data-field':'completion_note',placeholder:'Completion note'});
    openForm('Complete visit',[field('Completion note',note)],'Complete visit',
      ()=>write('harborhome.visits.complete',{id:r.id,visit_id:confirmed.id,completion_note:note.value}));},true);
  if(OPEN.includes(r.status))add('Escalate',()=>{
    const reason=el('input',{type:'text',required:true,'data-field':'reason',value:'sla_breach'});
    openForm('Escalate request',[field('Reason',reason)],'Escalate',
      ()=>write('harborhome.requests.escalate',{id:r.id,reason:reason.value}));});
  if(r.sla_breached_at)add('Decide credit',()=>{
    const decision=selectOf(['issued','denied'],'issued');decision.dataset.field='decision';
    const amount=el('input',{type:'number',min:'0',value:'7500','data-field':'amount_cents'});
    const reason=el('input',{type:'text','data-field':'reason',value:'Response SLA breached'});
    openForm('Decide rent credit',[field('Decision',decision),field('Amount (cents)',amount),field('Reason',reason)],
      'Decide credit',()=>write('harborhome.credit.decide',{id:r.id,decision:decision.value,
        amount_cents:Number(amount.value||0),reason:reason.value}));});
  if(r.status==='completed')add('Reopen',()=>write('harborhome.requests.reopen',{id:r.id}).catch(e=>{status.textContent=e.message;}));
  return out;
}
function toolsBar(tabs,current,setTab){
  const search=el('input',{type:'search',placeholder:'Search requests','aria-label':'Search requests',value:query});
  search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();shown=10;render(true);});
  const sort=el('select',{'aria-label':'Sort requests'},
    el('option',{value:'newest'},'Newest first'),el('option',{value:'oldest'},'Oldest first'),
    el('option',{value:'urgency'},'Urgency'));
  sort.value=sortBy;sort.addEventListener('change',()=>{sortBy=sort.value;render(true);});
  return el('div',{class:'hh-tools'},search,
    el('div',{class:'hh-tabs'},...tabs.map(([id,label])=>el('button',{type:'button','data-tab':id,
      'aria-pressed':String(current===id),onclick:()=>{setTab(id);shown=10;render();}},label))),
    sort,
    el('button',{type:'button',onclick:()=>refresh().catch(e=>{status.textContent=e.message;})},'Refresh'));
}
function filtered(list){
  let items=list.filter(r=>!query||JSON.stringify(r).toLowerCase().includes(query));
  const rank={emergency:0,urgent:1,routine:2};
  items=[...items].sort((a,b)=>sortBy==='oldest'?a.submitted_at.localeCompare(b.submitted_at)
    :sortBy==='urgency'?rank[a.urgency]-rank[b.urgency]||b.submitted_at.localeCompare(a.submitted_at)
    :b.submitted_at.localeCompare(a.submitted_at));
  return items;
}
function listView(){
  const mine=data.requests.filter(r=>r.unit_id===tenantUnit());
  const open=filtered(mine.filter(r=>OPEN.includes(r.status)));
  const closed=filtered(mine.filter(r=>!OPEN.includes(r.status)));
  const showOpen=tab!=='closed',showClosed=tab!=='open';
  const page=(items)=>items.slice(0,shown);
  return el('div',{},
    el('section',{class:'hh-hero'},el('h2',{},'Maintenance'),
      el('p',{},'Submit and monitor the status of maintenance requests for '+unitLabel(tenantUnit()||'')+' at '+property().name+'.'),
      el('button',{type:'button',class:'hh-request-btn','data-action':'Request Maintenance',
        onclick:()=>{location.hash='#/new';}},'Request Maintenance')),
    toolsBar([['open','Open'],['closed','Closed'],['all','All']],tab,v=>{tab=v;}),
    showOpen?el('div',{},el('h2',{class:'hh-section'},'Open requests ('+open.length+')'),
      ...(page(open).length?page(open).map(r=>requestCard(r)):[el('p',{},'No open requests.')])):null,
    showClosed?el('div',{},el('h2',{class:'hh-section'},'Closed requests ('+closed.length+')'),
      ...(page(closed).length?page(closed).map(r=>requestCard(r)):[el('p',{},'No closed requests.')])):null,
    (open.length>shown||closed.length>shown)
      ?el('button',{type:'button','data-action':'Show more',onclick:()=>{shown+=10;render(true);}},'Show more'):null);
}
function detailView(r,accessTab=false){
  if(!r)return el('div',{class:'hh-card'},el('h2',{},'Request not found'),
    el('a',{href:'#/requests'},'Back to maintenance'));
  const visits=visitsFor(r.id);
  const credits=data.credits.filter(c=>c.request_id===r.id);
  const accessPanel=el('section',{class:'hh-card','aria-label':'Schedule access'},
    el('h3',{},'Schedule access'),
    el('p',{},'Entry permission: '+human(r.entry_permission)+'. Confirm or decline a proposed visit window.'),
    ...(visits.length?visits.map(v=>el('div',{class:'hh-card','data-visit-id':v.id},
      el('div',{class:'hh-meta'},pill(v.status),el('span',{},when(v.window_start)+' – '+when(v.window_end)),
        el('span',{},vendorName(v.vendor_id)),
        v.reminder_sent_at?el('span',{},'Reminder sent '+day(v.reminder_sent_at)):null),
      v.outcome_note?el('p',{class:'hh-desc'},v.outcome_note):null,
      el('div',{class:'hh-actions'},
        v.status==='proposed'?el('button',{type:'button',class:'primary','data-action':'Confirm access',
          onclick:()=>write('harborhome.visits.confirm_access',{id:r.id,visit_id:v.id}).catch(e=>{status.textContent=e.message;})},'Confirm access'):null,
        ['proposed','confirmed'].includes(v.status)?el('button',{type:'button',class:'danger','data-action':'Decline access',
          onclick:()=>write('harborhome.visits.decline_access',{id:r.id,visit_id:v.id,reason:'Tenant unavailable'}).catch(e=>{status.textContent=e.message;})},'Decline access'):null)))
      :[el('p',{},'No visit windows yet. The manager proposes windows after assigning a vendor.')]));
  return el('div',{},
    el('p',{},el('a',{href:'#/requests'},'← Maintenance')),
    el('article',{class:'hh-card','data-record-id':r.id},
      el('div',{class:'hh-meta'},pill(r.status),pill(r.urgency),el('span',{},r.number),
        el('span',{},unitLabel(r.unit_id)),el('span',{},human(r.category)),el('span',{},'Version '+r.version)),
      el('h2',{},r.title),el('p',{class:'hh-desc'},r.description),
      metadata('Submitted',when(r.submitted_at)),metadata('SLA due',when(r.sla_due_at)),
      r.sla_breached_at?metadata('SLA breached',when(r.sla_breached_at)):null,
      metadata('Vendor',vendorName(r.vendor_id)),metadata('Entry permission',human(r.entry_permission)),
      r.completed_at?metadata('Completed',when(r.completed_at)):null,
      r.completion_note?textBlock(r.completion_note):null,
      el('div',{class:'hh-photos'},...r.photo_ids.map(id=>el('figure',{},
        el('img',{class:'hh-thumb',src:'/photos/'+id+'.png',alt:id}),el('figcaption',{},id)))),
      el('p',{class:'hh-note'},'Photo metadata: '+r.photo_ids.join(', ')
        +'. Tool-readable catalog bytes: unavailable (not_available) until the platform registration lands; the static picture above is the page copy.'),
      el('div',{class:'hh-actions'},
        ['submitted','triaged'].includes(r.status)&&!r.dispatched_at
          ?el('button',{type:'button','data-action':'Add Update',onclick:()=>editForm(r)},'Add Update'):null,
        OPEN.includes(r.status)
          ?el('button',{type:'button',class:'danger','data-action':'Request Cancellation',onclick:()=>withdrawForm(r)},'Request Cancellation'):null,
        el('a',{href:'#/requests/'+r.id+'/access','data-action':'Schedule access'},'Schedule access')),
      el('h3',{},'Status timeline'),
      el('ul',{class:'hh-timeline'},...r.history.map(h=>el('li',{},when(h.at)+' — '+human(h.action))))),
    accessPanel,
    credits.length?el('section',{class:'hh-card'},el('h3',{},'Rent credits'),
      ...credits.map(c=>el('p',{},human(c.status)+' · '+money(c.amount_cents)+' · '+day(c.decided_at)
        +(c.reason?' · '+c.reason:'')))):null,
    accessTab?el('p',{class:'hh-note'},'Access tab: confirm or decline the visit window above.'):null);
}
function newView(){
  const unitIds=[...new Set(data.requests.map(r=>r.unit_id))].sort();
  const unit=el('select',{'data-field':'unit_id'},...unitIds.map(id=>el('option',{value:id},unitLabel(id))));
  if(tenantUnit())unit.value=tenantUnit();
  const cat=selectOf(CATS,'plumbing');cat.dataset.field='category';
  const urg=selectOf(['emergency','urgent','routine'],'routine');urg.dataset.field='urgency';
  const title=el('input',{type:'text',required:true,'data-field':'title',placeholder:'Leaking faucet'});
  const desc=el('textarea',{required:true,'data-field':'description',placeholder:'Describe the issue in detail'});
  const entry=selectOf(['granted','denied','pending'],'pending');entry.dataset.field='entry_permission';
  const photos=photoPicker(['photo-001']);
  const error=el('p',{role:'alert',class:'form-error'});
  const form=el('form',{class:'hh-card'},el('h2',{},'Request Maintenance'),
    field('Unit',unit),field('Category',cat),field('Urgency',urg),field('Title',title),
    field('Description',desc),field('May the manager enter with a key?',entry),
    field('Photos',photos),error,
    el('div',{class:'form-actions'},
      el('button',{type:'button',onclick:()=>{location.hash='#/requests';}},'Cancel'),
      el('button',{type:'submit',class:'primary'},'Submit Request')));
  form.onsubmit=async e=>{e.preventDefault();
    try{
      const r=await write('harborhome.requests.create',{unit_id:unit.value,category:cat.value,
        urgency:urg.value,title:title.value,description:desc.value,entry_permission:entry.value,
        photo_ids:pickedPhotos(photos)});
      status.textContent='Request submitted.';location.hash='#/requests/'+r.id;
    }catch(err){error.textContent=err.message;}};
  return form;
}
function managerView(){
  const open=filtered(data.requests.filter(r=>OPEN.includes(r.status)));
  const closed=filtered(data.requests.filter(r=>!OPEN.includes(r.status)));
  const items=managerTab==='closed'?closed:managerTab==='all'?filtered(data.requests):open;
  return el('div',{},
    el('section',{class:'hh-hero'},el('h2',{},'Manager queue'),
      el('p',{},'Triage, assign vendors, propose visit windows, complete work, escalate and decide rent credits for '+property().name+'.')),
    toolsBar([['open','Open'],['closed','Closed'],['all','All']],managerTab,v=>{managerTab=v;}),
    el('h2',{class:'hh-section'},human(managerTab)+' requests ('+items.length+')'),
    ...(items.slice(0,shown).length?items.slice(0,shown).map(r=>requestCard(r,{manager:true}))
      :[el('p',{},'No requests in this view.')]),
    items.length>shown?el('button',{type:'button','data-action':'Show more',
      onclick:()=>{shown+=10;render(true);}},'Show more'):null);
}
function propertyView(){
  const p=property();
  return el('div',{},el('section',{class:'hh-card'},
    el('img',{class:'hh-photo',src:'/photos/'+(p.photo_id||'photo-046')+'.png',alt:p.name}),
    el('h2',{},p.name),el('p',{class:'hh-desc'},p.description||''),
    metadata('Location',(p.neighborhood?p.neighborhood+', ':'')+p.city+', '+p.state),
    metadata('Homes in this bundle',String(p.unit_count||'')),
    el('h3',{},'Amenities'),
    el('div',{class:'hh-amenities'},...(p.amenities||[]).map(a=>tag(a))),
    el('p',{class:'hh-note'},'Property, unit, amenity and rent facts are anonymised from public listing pages; see the evidence index for provenance.')));
}
function vendorsView(){
  return el('div',{},el('h2',{class:'hh-section'},'Vendors'),
    el('div',{class:'hh-grid'},...data.vendors.map(v=>el('article',{class:'hh-card','data-record-id':v.id},
      el('div',{class:'hh-meta'},pill(v.trade),el('span',{},v.active?'Active':'Inactive')),
      el('h3',{},v.name),metadata('Service area',v.service_area),metadata('Phone',v.phone),
      metadata('Rating',String(v.rating)),metadata('Joined',day(v.joined_at))))));
}
function creditsView(){
  return el('div',{},el('h2',{class:'hh-section'},'Rent credits'),
    ...(data.credits.length?data.credits.map(c=>{
      const r=data.requests.find(x=>x.id===c.request_id);
      return el('article',{class:'hh-card','data-record-id':c.id},
        el('div',{class:'hh-meta'},pill(c.status),el('span',{},r?r.number:c.request_id)),
        el('h3',{},money(c.amount_cents)),
        el('p',{class:'hh-desc'},(c.reason||'')+' · decided '+day(c.decided_at)));
    }):[el('p',{},'No rent credits yet.')]));
}
function render(keepFocus=false){
  const r=route();
  const view=r.name==='detail'||r.name==='access'
    ?detailView(data.requests.find(x=>x.id===r.id),r.name==='access')
    :r.name==='new'?newView():r.name==='manager'?managerView()
    :r.name==='property'?propertyView():r.name==='vendors'?vendorsView()
    :r.name==='credits'?creditsView():listView();
  const active=document.activeElement;
  const searchValue=active?.type==='search'?active.value:null;
  main.replaceChildren(nav(r.name==='detail'||r.name==='access'?'list':r.name),status,view);
  if(keepFocus&&searchValue!==null){
    const s=main.querySelector('input[type=search]');
    if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length);}
  }
}
window.addEventListener('hashchange',()=>render());
document.querySelector('#app').replaceChildren(main,dialog);
try{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}
  else ({csrf}=await request('/session'));
  if(!location.hash)location.hash='#/requests';
  await refresh();status.textContent='All changes saved';
}catch(e){status.textContent=e.message;status.dataset.error='true';}

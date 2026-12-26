import {el} from '/shared/client.js';
const app='community-lending-library.', root=document.querySelector('#app');
const nav=el('nav',{'aria-label':'Lending views'}),status=el('p',{id:'status',role:'status','aria-live':'polite'},'Connecting…'),stage=el('article',{'aria-label':'Lending workspace'});
const signedIn=el('p',{},'Account');
const brand=el('div',{class:'masthead'},el('h1',{},'Community Lending Library'),signedIn);
root.replaceChildren(el('header',{class:'lending-header'},brand,el('div',{class:'nav-strip'},nav)),el('main',{class:'app-main'},status,el('div',{class:'detail'},stage)));
const pages=['Catalog','Holds and queue','Current loans','Activity and receipts'];
let csrf, tools=new Set(), page='Catalog', selection=null, serial=0;
const say=text=>{status.textContent=text;};
const supported=n=>tools.has(app+n);
const p=text=>el('p',{},text);
const button=(label,fn,t)=>el('button',{type:'button',onclick:()=>Promise.resolve().then(fn).catch(e=>{if(t==null||t===serial)say(e.message);})},label);
const panel=(heading,...children)=>el('section',{},el('h3',{},heading),...children);
const rows=(items,empty)=>items.length?el('div',{class:'fields'},...items):el('p',{class:'empty'},empty);
const badge=text=>el('strong',{},text);
const card=(...nodes)=>el('div',{class:'record fields'},...nodes);
const desc=text=>el('small',{'data-supporting-text':''},text);
const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'});
const when=t=>dateFmt.format(new Date(t))+' (Shanghai time)';
const dayFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',day:'numeric',month:'short',year:'numeric'});
const localDay=d=>dayFmt.format(new Date(d+'T00:00:00+08:00'));
const dayOf=t=>dayFmt.format(new Date(t));
const trainingLabel=x=>{
 if(!x?.required)return null;
 const category=x.tool_category_name||'this tool category';
 if(x.eligible)return 'Training required for '+category+' · verified through '+localDay(x.valid_until);
 if(x.status==='revoked')return 'Training required for '+category+' · verification revoked'+(x.status_at?' on '+dayOf(x.status_at):'');
 const expiry=x.valid_until?' (through '+localDay(x.valid_until)+')':'';
 return 'Training required for '+category+' · '+({missing:'no verification on file',verified:'outside validity dates'+expiry,expired:'verification expired'+expiry})[x.status];
};
const trainingNote=x=>x?.required?p(trainingLabel(x)):null;
const conditionSummary=(availability,condition)=>{
 const label=availability==='maintenance'?'Maintenance':'Serviceable';
 return condition?.toLowerCase()===label.toLowerCase()?label:label+' · '+condition;
};
const conditionNote=x=>x?p(conditionSummary(x.report.availability,x.report.condition)+' · '+when(x.at)+' — '+x.report.finding):null;
function catalogConditionNotes(copies){
 if(!copies?.length)return null;
 const ordered=[...copies].sort((a,b)=>Number(b.availability==='maintenance')-Number(a.availability==='maintenance')||Date.parse(b.at)-Date.parse(a.at));
 const note=x=>desc('Copy '+(x.copy||'?')+' · '+conditionSummary(x.availability,x.condition)+' · '+when(x.at));
 return el('div',{},note(ordered[0]),ordered.length>1?el('details',{},el('summary',{},'Other copy reports'),...ordered.slice(1).map(note)):null);
}
const newest=key=>(a,b)=>Date.parse(b[key])-Date.parse(a[key])||b.id.localeCompare(a.id,undefined,{numeric:true});
const nice=s=>({on_loan:'On loan',available:'Available',held:'Held',maintenance:'Maintenance',checked_out:'Checked out',cancelled:'Cancelled',expired:'Expired',open:'Open',pending:'Pending',accepted:'Accepted',rejected:'Desk rejected',member_waiting:'another member is waiting',overdue:'a loan is overdue',return_pending:'a return is pending',already_renewed:'already renewed',loan_closed:'this loan is closed',copy_unavailable:'the copy is in maintenance',training_required:'training is required',verified:'Verified',revoked:'Revoked'})[s]||s;
const titleRow=(name,label)=>el('div',{class:'row-top'},el('h3',{},name),badge(label));
let labelCache=null;
async function catalog(epoch){
 if(labelCache?.epoch===epoch)return labelCache.value;
 const {items}=await call('search_items');
 const details=await Promise.all(items.map(x=>call('get_item',{item_id:x.id})));
 const value={byItem:new Map(items.map(i=>[i.id,i.name])),byCopy:new Map(details.flatMap(d=>d.copies.map((c,i)=>[c.id,{name:d.item.name,label:'Copy '+(i+1)}])))};
 labelCache={epoch,value};return value;
}
const identity=(catalog,id)=>catalog.byCopy.get(id)||{name:'Catalog copy',label:'Copy'};
async function request(path,body){
 const post=body!==undefined;
 const response=await fetch(path,{method:post?'POST':'GET',headers:post?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(post?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(data.error||'Request failed'),{code:'http_error'});
 return data;
}
async function call(name,args={}){
 if(!supported(name))throw Object.assign(Error('Not permitted by this profile.'),{code:'unavailable'});
 const r=await request('/api/call',{name:app+name,arguments:args});
 if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.message||r.status),{code:r.status});
 return r;
}
function action(target,label,name,args,version,t,message){
 if(!supported(name))return;
 let sending=false,done=false,attempt;
 const error=el('p',{class:'form-error',role:'alert'});
 const go=button(label,async()=>{
  if(t!==serial||!target.isConnected||sending||done)return;
  attempt??={...args,expected_version:version,request_id:crypto.randomUUID()};
  sending=true;
  const locks=[...stage.querySelectorAll('button')].filter(b=>!b.disabled||b.dataset.locked==='yes');
  for(const b of locks){b.disabled=true;b.dataset.locked='yes';}
  let uncertain=false;
  try{
   await call(name,attempt);done=true;
   if(t===serial&&target.isConnected)await show(page,message);
  }catch(e){
   if(e.code){done=true;if(t===serial){error.textContent=e.code==='stale_version'?'State changed since this preview. Refresh and make a new selection.':e.message;say('Action not completed.');}}
   else if(t===serial){uncertain=true;go.textContent='Retry '+label;say('No receipt received. Retry the same request or refresh and verify before sending a new one.');}
  }finally{
   sending=false;
   if(uncertain)go.disabled=false;
   else for(const b of locks){b.disabled=false;delete b.dataset.locked;}
   if(done)go.disabled=true;
  }
 },t);target.append(go,error);
}
function planned(target,start,label,explain,name,args,version,t,message){
 if(!supported(name))return;
 target.append(button(start,()=>{
  const review=el('div',{class:'actions'},p(explain));
  action(review,label,name,args,version,t,message);
  review.append(button('Discard preview',()=>{review.remove();say('Preview discarded; nothing was submitted.');},t));
  target.querySelector('[data-preview]')?.remove();review.dataset.preview='';target.append(review);
 },t));
}
function itemLine(i){return i.name+' · '+i.available+' available · '+i.queue_length+' waiting'+(i.your_position==null?'':' · your position '+i.your_position);}
const pick=id=>{selection=id;monthOffset=0;return navigate('Item');};
const category=i=>i.category||'General';
const field=(name,value)=>el('tr',{},el('th',{scope:'row'},name),el('td',{},Array.isArray(value)?value.join(', '):value||'Not listed'));
const table=(headers,lines,empty)=>lines.length?el('div',{class:'scroll-table'},el('table',{},el('thead',{},el('tr',{},...headers.map(h=>el('th',{scope:'col'},h)))),el('tbody',{},...lines))):p(empty);
const cell=(...x)=>el('td',{},...x);
const short=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',day:'numeric',month:'short',year:'numeric'}).format(new Date(t));
const trainingHistoryRow=x=>el('tr',{},cell(nice(x.status)),cell(localDay(x.valid_from)+' → '+localDay(x.valid_until)),cell(when(x.at)));
const trainingHistoryTable=history=>history?.length?panel('Your training history',table(['Status','Validity','Recorded at'],[...history].reverse().map(trainingHistoryRow),'No training history is recorded.')):null;
// Exactly one local, source-attributed photograph per known catalog record.
const photoNames = ["Measuring tape", "Magnifying glass", "Jigsaw puzzle", "Board game", "Reading stand", "Knit guide", "Plant pot", "Craft ruler", "Socket set", "Stud finder", "Hex key roll", "Soft-jaw clamp pair", "Furniture dolly", "Picture level", "Bike pump", "Birding binoculars", "Balcony watering can", "Soil sieve", "Tent mallet", "Mummy sleeping bag", "Sewing scissors", "Embroidery hoop set", "Rotary mat", "Bone folder", "Bead sorting tray", "Hand loom", "Cuisenaire rods", "Pocket microscope", "Tactile globe", "Counting frame", "Weather station console", "Tangram kit", "Travel chess", "Domino set", "Story dice", "Watercolor field kit", "Serving turntable", "Citrus press", "Pasta roller", "Rolling pin", "Fruit corer", "Muffin tray", "Seedling propagation tray", "Bean-bag toss kit"];
function cover(item){
 const n=/^I([1-9][0-9]?)$/.exec(item.id);
 if(!n||photoNames[Number(n[1])-1]!==item.name)return el('div',{class:'no-photo'},'No photo available');
 return el('img',{src:'/photos/'+item.id.toLowerCase()+'.jpg',alt:item.name,class:'cover',decoding:'async'});
}
function calendar(item,copies,clock){
 const base=new Date(clock), cal=el('section',{class:'availability-calendar'},el('h3',{},'Availability'),p('Due dates are expected, not guaranteed. Reservable copies are verified on confirmation.'));
 const yyyy=Number(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',year:'numeric'}).format(base)), mm=Number(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',month:'numeric'}).format(base))-1;
 let offset=monthOffset;const today=button('Current month',()=>setMonth(0)),prev=button('Previous month',()=>setMonth(offset-1)),next=button('Next month',()=>setMonth(offset+1));const title=el('strong',{}), grid=el('table',{class:'calendar-grid','aria-label':'Monthly availability'});
 const render=()=>{
  const first=new Date(Date.UTC(yyyy,mm+offset,1)), year=first.getUTCFullYear(), month=first.getUTCMonth(), end=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  today.disabled=offset===0;prev.disabled=offset<=-120;next.disabled=offset>=120;
  title.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',month:'long',year:'numeric'}).format(first);
  const due=copies.filter(c=>c.due_at||c.your_due_at).map(c=>short(c.due_at||c.your_due_at));
  const week=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], start=(first.getUTCDay()+6)%7;
  const weeks=Array.from({length:Math.ceil((start+end)/7)},(_,w)=>el('tr',{},...week.map((_,i)=>{
    const day=w*7+i-start+1;
    if(day<1||day>end)return el('td',{class:'outside-month'});
    const k=short(Date.UTC(year,month,day)),n=due.filter(x=>x===k).length;
    return el('td',{class:n?'due-day':''},String(day),n?el('small',{},n+' due'):null);
   })));
  grid.replaceChildren(el('thead',{},el('tr',{},...week.map(name=>el('th',{scope:'col'},name)))),el('tbody',{},...weeks));
 };
 const setMonth=value=>{if(Math.abs(value)>120)return;offset=monthOffset=value;saveRoute('Item');render();};
 cal.append(el('div',{class:'catalog-toolbar'},title,today,prev,next),grid,p(item.available+' copies currently available.'));render();return cal;
}
let query='',facet='all',sort='name',mode='grid',per=12,part=0,group='all',monthOffset=0;
const routes={Catalog:'catalog',Item:'item','Holds and queue':'holds','Current loans':'loans','Activity and receipts':'activity'};
const byRoute=new Map(Object.entries(routes).map(([label,path])=>[path,label]));
const choice=(v,valid,fallback)=>valid.includes(v)?v:fallback;
function readRoute(){
 const q=new URLSearchParams(location.hash.slice(1));
 const rawItem=q.get('item')||'';
 selection=rawItem.length<=80&&/^[-_a-z0-9]+$/i.test(rawItem)?rawItem:null;
 query=(q.get('q')||'').slice(0,160);group=(q.get('category')||'all').slice(0,240);
 facet=choice(q.get('availability'),['all','available','unavailable'],'all');
 sort=choice(q.get('sort'),['name','reverse','availability'],'name');
 mode=choice(q.get('mode'),['grid','list'],'grid');
 per=Number(choice(q.get('per'),['12','24','48'],'12'));
 const n=Number(q.get('page'));part=Number.isInteger(n)&&n>=0&&n<=999?n:0;
 const m=Number(q.get('month'));monthOffset=Number.isInteger(m)&&Math.abs(m)<=120?m:0;
 const dest=byRoute.get(q.get('view'))||'Catalog';
 return dest==='Item'&&!selection?'Catalog':dest;
}
function saveRoute(dest,replace=false){
 const q=new URLSearchParams({view:routes[dest]});
 if(dest==='Item'&&selection){q.set('item',selection);if(monthOffset)q.set('month',monthOffset);}
 // Keep catalog context across detail links, but never store credentials or transaction drafts.
 for(const [k,v,base] of [['q',query,''],['availability',facet,'all'],['sort',sort,'name'],['mode',mode,'grid'],['per',per,12],['page',part,0],['category',group,'all']])if(v!==base)q.set(k,v);
 const hash='#'+q.toString();
 if(hash!==location.hash)history[replace?'replaceState':'pushState'](null,'',location.pathname+hash);
}
const navigate=dest=>{saveRoute(dest);return show(dest);};

async function show(next=page,message){
 page=next;const t=++serial;
 for(const b of nav.querySelectorAll('[data-page]')){
  if(b.dataset.page===(next==='Item'?'Catalog':next))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 const title=el('h2',{},page);stage.replaceChildren(title);window.scrollTo(0,0);say('Reading current lending state…');
 const mount=(...nodes)=>{if(t===serial){stage.replaceChildren(el('div',{class:'fields'},title,...nodes));say(message||'Lending state loaded.');}};
 try{
  if(page==='Catalog'){
   const data=await call('search_items',query.trim()?{query:query.trim()}:{});if(t!==serial)return;
   const search=el('input',{type:'search','aria-label':'Search catalog',placeholder:'Search by item name',maxlength:160,value:query});
   const filter=el('select',{'aria-label':'Availability'},...['all','available','unavailable'].map((v,i)=>el('option',{value:v},['All statuses','Available now','Not available now'][i])));filter.value=facet;
   const check=el('input',{type:'checkbox',id:'available-only'});check.checked=facet==='available';check.addEventListener('change',()=>{facet=check.checked?'available':'all';part=0;navigate('Catalog');});
   const groups=new Map();for(const i of data.items){const k=category(i),subs=groups.get(k)||new Map();const sub=i.subcategory||'Other';subs.set(sub,(subs.get(sub)||0)+1);groups.set(k,subs);}
   const groupButton=(key,label)=>el('button',{type:'button','aria-pressed':String(group===key),onclick:()=>{group=key;part=0;navigate('Catalog');}},label);
   const groupNodes=[groupButton('all','All categories · '+data.items.length)];
   for(const [k,subs] of [...groups.entries()].sort())groupNodes.push(el('div',{},groupButton(k,k+' · '+[...subs.values()].reduce((x,y)=>x+y,0)),el('div',{class:'subcategory'},...[...subs.entries()].sort().map(([sub,n])=>groupButton(k+'/'+sub,sub+' · '+n)))));
   const form=el('form',{class:'catalog-search'},search,el('button',{type:'submit',class:'primary'},'Search'));
   form.addEventListener('submit',e=>{e.preventDefault();query=search.value;group='all';part=0;navigate('Catalog');});
   filter.addEventListener('change',()=>{facet=filter.value;part=0;navigate('Catalog');});
   const items=data.items.filter(i=>(group==='all'||group===category(i)||group===category(i)+'/'+(i.subcategory||'Other'))&&(facet==='all'||(facet==='available'?i.available>0:i.available===0)));
   if(sort==='reverse')items.sort((a,b)=>b.name.localeCompare(a.name));else if(sort==='availability')items.sort((a,b)=>b.available-a.available||a.name.localeCompare(b.name));else items.sort((a,b)=>a.name.localeCompare(b.name));
   const select=(label,v,options,change)=>{const n=el('select',{'aria-label':label},...options.map(([id,text])=>el('option',{value:id},text)));n.value=v;n.addEventListener('change',()=>{change(n.value);part=0;navigate('Catalog');});return n;};
   const pages=Math.max(1,Math.ceil(items.length/per));if(part>=pages){part=pages-1;saveRoute('Catalog',true);}
   const active=items.slice(part*per,(part+1)*per);
   const grid=el('div',{class:'attachment-grid item-grid '+(mode==='list'?'is-list':'')},...active.map(i=>card(cover(i),titleRow(i.name,i.next_due_at&&!i.available?'Due '+short(i.next_due_at):'Check availability'),desc(category(i)+(i.subcategory?' / '+i.subcategory:'')+' · '+i.available+' available'),trainingNote(data.training?.[i.id]),catalogConditionNotes(data.copy_conditions?.[i.id]),button('Open '+i.name,()=>pick(i.id),t))));
   const sidebar=el('aside',{class:'filter-panel','aria-label':'Catalog filters'},form,el('h3',{},'Availability'),el('label',{for:'available-only',class:'checkbox'},check,'Available now only'),el('h4',{},'Category'),...groupNodes,el('h4',{},'Status'),filter);
   const label=items.length?String(part*per+1)+'–'+String(part*per+active.length)+' of '+items.length+' results':'0 results';
   const board=el('div',{},el('div',{class:'catalog-toolbar result-bar'},el('strong',{},label),select('Results per page',per,[[12,'12 per page'],[24,'24 per page'],[48,'48 per page']],value=>{per=Number(value);}),select('Sort results',sort,[['name','Name A–Z'],['reverse','Name Z–A'],['availability','Available first']],value=>{sort=value;}),button(mode==='list'?'Grid view':'List view',()=>{mode=mode==='list'?'grid':'list';navigate('Catalog');},t)),active.length?grid:p('No matching items.'));
   if(pages>1)board.append(el('div',{class:'catalog-toolbar'},part>0?button('Previous page',()=>{part--;navigate('Catalog');}):null,p('Page '+(part+1)+' of '+pages),part<pages-1?button('Next page',()=>{part++;navigate('Catalog');}):null));
   mount(p('Search the cooperative catalog. No fees, delivery or real handovers.'),el('div',{class:'catalog-layout'},sidebar,board));
  } else if(page==='Item'){
   if(!selection){mount(p('Open an item from Catalog.'));return;}
   const [d,member]=await Promise.all([call('get_item',{item_id:selection}),call('list_holds')]);if(t!==serial)return;
   const i=d.item;title.textContent=i.name;const operations=el('div',{class:'actions'});
   const hasHold=member.holds.some(h=>h.status==='open'&&d.copies.some(c=>c.id===h.copy_id));
   if(!i.available&&i.your_position==null&&!hasHold&&!i.your_active_loan&&i.has_circulating_copy)action(operations,'Join waitlist','join_queue',{item_id:i.id},d.version,t,'Your queue entry was recorded.');
   if(i.your_position!==null)action(operations,'Leave waitlist','leave_queue',{item_id:i.id},d.version,t,'You left this item’s waitlist.');
   const copies=d.copies.map((c,idx)=>{
    const view=card(titleRow('Copy '+(idx+1),nice(c.status)),desc(c.accession||''));
    if(c.your_due_at)view.append(p('You borrowed this copy · due '+when(c.your_due_at)));
    const history=c.condition_history||[];
    if(history.length)view.append(conditionNote(history.at(-1)));
    if(history.length>1)view.append(el('details',{},el('summary',{},'Earlier condition reports'),...history.slice(0,-1).reverse().map(conditionNote)));
    if(c.status==='available'&&d.training?.eligible!==false)planned(view,'Preview hold for Copy '+(idx+1),'Confirm hold','Hold only '+i.name+' · Copy '+(idx+1)+' for one day.','confirm_hold',{item_id:i.id,copy_id:c.id},d.version,t,'Hold confirmed. Show your reservation at the lending desk to check out.');
    return view;
   });
   const locationCard=el('aside',{class:'pickup-panel'},el('h3',{},'Pickup location'),p(i.storage_location||'Not listed'),p('Check out and return items at the lending desk.'));
   const details=el('div',{class:'item-intro'},el('div',{class:'item-media'},cover(i),el('a',{class:'photo-credit',href:'/photos/credits.html#'+encodeURIComponent(i.id)},'Catalog photo source'),el('table',{class:'attribute-table'},el('tbody',{},field('Brand',i.brand),field('Specification',i.specification),field('Accessories',i.accessories)))),
    el('div',{class:'item-information'},p(itemLine(i)),p(i.description),el('div',{class:'catalog-tags'},...(i.tags||[]).map(tag=>el('span',{},tag))),calendar(i,d.copies,d.now||member.now||'2026-01-01T00:00:00+08:00')));
   const trainingHistory=trainingHistoryTable(d.training_history);
   mount(el('div',{class:'breadcrumbs'},button('Back to catalog',()=>navigate('Catalog'),t),el('span',{},category(i)+(i.subcategory?' / '+i.subcategory:''))),
    el('div',{class:'item-layout'},el('section',{class:'item-body'},details,el('h3',{},'Copies and reservations'),trainingNote(d.training),trainingHistory,p('At most two copies; one-day holds; seven-day loans; one three-day renewal if eligible and nobody else is waiting.'),rows(copies,'There are no copies of this item.'),operations),locationCard));

  } else if(page==='Holds and queue'){
   const d=await call('list_holds');const names=await catalog(d.version.epoch);if(t!==serial)return;
   const showHold=h=>{
    const {name,label}=identity(names,h.copy_id);
    const view=card(titleRow(name,nice(h.status)),p(label+' · Created '+when(h.created_at)),trainingNote(h.training),conditionNote(h.copy_condition));
    if(h.status==='open'){
      view.append(p('Expires '+when(h.expires_at)));
      if(h.needs_reconciliation)view.append(p('This copy is currently under maintenance. You can cancel this hold and choose another copy.'));
      if(h.checkout_pending)view.append(p('Checkout request pending.'));
      else if(!h.needs_reconciliation&&h.training?.eligible!==false)action(view,'Request checkout for '+name+' · '+label,'request_checkout',{hold_id:h.id},d.version,t,'Checkout requested. Custody is unchanged until an accepted desk receipt.');
      planned(view,'Cancel hold for '+name+' · '+label,'Confirm cancellation','Cancel this hold and its pending checkout.','cancel_hold',{hold_id:h.id},d.version,t,'Hold cancelled; pending checkout cannot be accepted.');
    }
    return view;
   };
   const holds=(open)=>d.holds.filter(h=>(h.status==='open')===open).sort(newest('created_at')).map(showHold);
   const queues=d.queue.map(q=>{const name=names.byItem.get(q.item_id)||'Catalog item';const view=card(titleRow(name,'Waiting'),p('Position '+q.position+' of '+q.length));action(view,'Leave waitlist for '+name,'leave_queue',{item_id:q.item_id},d.version,t,'You left this item’s waitlist.');return view;});
   mount(panel('Open holds',rows(holds(true),'No open holds.')),panel('Your queue positions',rows(queues,'You are not waiting for any item.')),panel('Past holds',rows(holds(false),'No past holds.')));
  } else if(page==='Current loans'){
   const d=await call('list_loans');const names=await catalog(d.version.epoch);if(t!==serial)return;
   const showLoan=l=>{
    const {name,label}=identity(names,l.copy_id);
    const ops=el('div',{class:'loan-actions'}),view=el('tr',{},cell(el('strong',{},name),desc(label),trainingNote(l.training),conditionNote(l.copy_condition)),cell(when(l.checked_out_at)),cell(when(l.due_at)),cell(l.returned_at?'Returned '+when(l.returned_at):l.overdue?'Overdue':'On loan'),cell(ops));
    if(!l.returned_at){
     const rev=el('div',{});ops.append(rev);
     rev.append(button('Preview renewal for '+name+' · '+label,async()=>{
      const r=await call('preview_renewal',{loan_id:l.id});if(t!==serial||!rev.isConnected)return;
      const review=el('div',{class:'actions'},p(r.eligible?'Proposed due: '+when(r.proposed_due_at):'Renewal unavailable: '+nice(r.reason)+'. Due date remains '+when(r.due_at)));
      if(r.eligible)action(review,'Confirm renewal','confirm_renewal',{loan_id:l.id},r.version,t,'Renewal confirmed; current due date refreshed.');
      review.append(button('Discard preview',()=>{review.remove();say('Preview discarded; the due date was not changed.');},t));
      rev.querySelector('[data-preview]')?.remove();review.dataset.preview='';rev.append(review);
     },t));
     action(ops,'Request return for '+name+' · '+label,'request_return',{loan_id:l.id},d.version,t,'Return requested. Loan remains open until the desk accepts.');
    }
    return view;
   };
   const newest=(a,b)=>Date.parse(b.checked_out_at)-Date.parse(a.checked_out_at);
   const cols=['Item','Loan date','Due date','Status','Actions'];
   mount(panel('On loan now',table(cols,d.loans.filter(l=>!l.returned_at).sort(newest).map(showLoan),'No current loans.')),panel('Returned loans',table(cols,d.loans.filter(l=>l.returned_at).sort(newest).map(showLoan),'No returned loans.')));
  } else {
   const d=await call('list_activity');const names=await catalog(d.version.epoch);if(t!==serial)return;
   const showAttempt=r=>{
    const {name,label}=identity(names,r.copy_id);
    const actions=el('div',{});const view=el('tr',{},cell(el('strong',{},name),desc(label)),cell(r.operation==='checkout'?'Checkout':'Return'),cell(when(r.requested_at)),cell(nice(r.status)),cell(actions));
    if(r.status==='pending')planned(actions,'Cancel '+(r.operation==='checkout'?'checkout':'return')+' request for '+name+' · '+label,'Confirm cancellation','Invalidate this request before desk acceptance.','cancel_request',{attempt_id:r.id},d.version,t,'Request cancelled; no custody change.');
    return view;
   };
   const attempts=(pending)=>d.attempts.filter(r=>(r.status==='pending')===pending).sort(newest('requested_at')).map(showAttempt);
   const cols=['Item','Request','Requested','Status','Actions'];
   mount(panel('Pending requests',table(cols,attempts(true),'No pending requests.')),panel('Past requests and receipts',table(cols,attempts(false),'No past requests or receipts.')));
  }
 }catch(e){if(t===serial)say(e.message);}
}
async function init(){
 // Web Host serves a fixed asset allowlist. Keep application styling scoped
 // without relaxing its CSP or modifying the shared style sheet on disk.
 const sheet=[...document.styleSheets].find(s=>s.href?.endsWith('/shared/style.css'));
 if(sheet)for(const custom of [
  '#app #status {font-size: 12px; color: #445268; height: auto; min-height: 30px;}',
   '#app.app-shell {display:block;background:#f5f6f8;min-height:100vh;}',
   '#app .masthead,#app .nav-strip nav,#app .app-main {max-width:1140px;margin:auto;}',
   '#app .masthead {display:flex;align-items:center;justify-content:space-between;min-height:70px;padding:0 3px;gap:12px;}',
   '#app .masthead h1 {font-size:21px;letter-spacing:0;font-weight:500;margin:0;}',
   '#app .nav-strip {background:#eeeff3;}',
   '#app .nav-strip nav {display:flex;gap:14px;flex-wrap:wrap;min-height:48px;align-items:center;}',
   '#app .nav-strip button {border:1px solid transparent;box-shadow:none;background:transparent;color:#32445d;padding:7px 12px;}',
   '#app .nav-strip button[aria-current=page] {background:white;border-color:#d8dee6;border-radius:4px;font-weight:700;}',
   '#app .app-main {width:calc(100% - 2rem);padding:0 0 1rem;}',
   '#app .app-main .detail {padding:0;background:transparent;}',
   '#app .app-main article {padding:0;max-width:none;}',
   '#app .app-main article>div.fields {gap:.65rem;}',
   '#app .app-main h2 {margin:0;font-size:23px;font-weight:550;}',
   '#app .result-bar {padding:.5rem .7rem;background:white;border:1px solid #dce1e8;border-radius:4px;margin-bottom:18px;min-height:44px;}',
   '#app .result-bar strong {margin-right:auto;font-weight:500;}',
   '#app .item-grid .record {background:white;border:1px solid #dce1e8;border-radius:4px;padding:.85rem;text-align:left;}',
   '#app .item-grid .row-top h3 {font-size:16px;line-height:1.25;margin:.3rem 0;}',
   '#app .item-grid .row-top strong {display:inline-block;background:#f9e09b;border-radius:1rem;padding:.2rem .5rem;color:#513a04;}',
   '#app .item-layout {display:grid;grid-template-columns:minmax(0,1fr) 23%;gap:1.7rem;align-items:start;}',
   '#app .item-body,#app .pickup-panel {border:1px solid #dce1e8;border-radius:4px;background:white;padding:1rem;}',
   '#app .item-information p {margin:.25rem 0 .65rem;}',
   '#app .item-body .fields {margin-bottom:.8rem;}',
   '#app .catalog-tags {display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.9rem;}',
   '#app .catalog-tags span {background:#e7eff9;color:#254a76;border-radius:4px;padding:.2rem .45rem;}',
   '#app .availability-calendar .catalog-toolbar strong {margin-right:auto;font-size:19px;font-weight:500;}',
   '#app .availability-calendar .calendar-grid {gap:0;border-top:1px solid #dce1e8;border-left:1px solid #dce1e8;}',
   '#app .availability-calendar .calendar-grid th,#app .availability-calendar .calendar-grid td {border:1px solid #dce1e8;background:#fff;padding:.25rem .4rem;}',
   '#app .availability-calendar .calendar-grid td {height:56px;text-align:right;}',
  '#app .availability-calendar .calendar-grid th {text-align:center;}',
   '#app .availability-calendar .calendar-grid td.due-day {background:#d6e8f6;}',
   '#app .lending-header .masthead p {font-size:12px;}',
  '#app [data-supporting-text], #app .empty {font-size: 12px; color: #445268;}',
  '#app .row-top strong {font-size: 12px; font-weight: 600; color: #33445c;}',
  '#app .catalog-layout {display:grid; grid-template-columns: minmax(180px, 23%) minmax(0,1fr); gap:1.15rem;}',
  '#app .filter-panel {display:flex;flex-direction:column;gap:.4rem;align-items:stretch;padding:1rem;border:1px solid #dce1e8;border-radius:4px;background:white;}',
  '#app .filter-panel button {font-size:.81rem;width:100%;text-align:left;}',
  '#app .filter-panel button[aria-pressed="true"] {border-color:#195080;background:#e3f0fb;}',
  '#app .filter-panel h3, #app .filter-panel h4 {margin:.25rem 0;}',
  '#app .filter-panel .subcategory {margin:.25rem 0 .25rem .55rem;}',
  '#app .checkbox {display:flex;align-items:center;gap:.45rem;}',
  '#app .checkbox input {width:auto;margin:0;flex:none;}',
  '#app .catalog-toolbar select {width:auto;min-width:8rem;}',
  '#app .catalog-search, #app .catalog-toolbar, #app .breadcrumbs {display:flex;gap:.55rem;align-items:center; flex-wrap:wrap;margin-bottom:.55rem;}',
  '#app .catalog-search input {flex:1;min-width:80px;}',
  '#app .item-grid.attachment-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.4rem;}',
  '#app .item-grid.is-list {grid-template-columns:1fr;}',
  '#app .item-grid .row-top {display:block;}',
  '#app .cover {width:100%;aspect-ratio:258/156;object-fit:contain;background:#f6f7f8;max-width:320px;border-radius:.36rem;display:block;}',
  '#app .photo-credit {display:block;font-size:.78rem;margin:.35rem 0;color:#526373;}',
  '#app .no-photo {min-height:3rem;font-size:.85rem;background:#f6f7f8;padding:.6rem;}',
  '#app .item-intro {display:grid;grid-template-columns:minmax(160px,1fr) minmax(230px,2fr);gap:1.1rem;align-items:start;}',
  '#app .scroll-table {overflow-x:auto;}',
  '#app table {border-collapse:collapse;width:100%;} ',
  '#app table th, #app table td {padding:.55rem;text-align:left;border-bottom:1px solid #d3dae1;vertical-align:top;}',
  '#app table th {background:#f0f4f8;}',
  '#app table td small {display:block;}',
  '#app .loan-actions {display:grid;gap:.3rem;}',
  '#app .calendar-grid {width:100%;table-layout:fixed;max-width:none;}',
  '#app .calendar-grid .due-day {background:#d6e8f6;font-weight:700;}',
  '#app .calendar-grid small {display:block;}',
  '@media(max-width:740px) {#app .catalog-layout,#app .item-layout,#app .item-intro {grid-template-columns:1fr;}#app .item-grid.attachment-grid:not(.is-list){grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;}#app .masthead,#app .nav-strip nav{padding:0 .85rem;}#app .nav-strip nav{gap:.2rem;}}',

 ])sheet.insertRule(custom,sheet.cssRules.length);

 const token=new URLSearchParams(location.hash.slice(1)).get('access');
 if(token){const route=new URLSearchParams(location.hash.slice(1));route.delete('access');history.replaceState(null,'',location.pathname+(route.size?'#'+route.toString():''));({csrf}=await request('/session',{token}));}
 else ({csrf}=await request('/session'));
 tools=new Set((await request('/api/tools')).tools.map(t=>t.name));
 nav.replaceChildren(...pages.map(label=>{const b=button(label,()=>navigate(label));b.dataset.page=label;return b;}),button('Refresh',()=>show()));
 if(supported('list_holds')){const {member_name}=await call('list_holds');signedIn.textContent='Signed in as '+member_name;}
 window.addEventListener('popstate',()=>show(readRoute()));
 const first=readRoute();saveRoute(first,true);await show(first);
}
init().catch(e=>{
 say(e.message);
 if(!csrf)window.addEventListener('hashchange',()=>{
  if(new URLSearchParams(location.hash.slice(1)).has('access'))location.reload();
 });
});

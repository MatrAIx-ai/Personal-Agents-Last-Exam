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
const messages=new Map(Object.entries({
 stale_version:'State changed since this preview. Refresh and make a new selection.',
 limit_reached:'At most two copies may be held or borrowed.',
 copy_unavailable:'The selected copy is no longer available.',
 hold_not_open:'This hold is no longer open.',
 copy_available:'An eligible copy is already available.',
 not_queued:'You are not on that waitlist.',
 already_queued:'You are already on that waitlist.',
 already_held:'You already hold a copy of this item.',
 already_borrowed:'You already have a copy of this item on loan.',
 not_circulating:'This item has no lending copies.',
 request_pending:'A desk request is already pending.',
 request_not_pending:'This desk request is no longer pending.',
 loan_closed:'This loan is already closed.',
 returned:'This loan has already been returned.',
 member_waiting:'Another member is waiting for this item.',
 already_renewed:'This loan has already been renewed.',
 return_pending:'A return request is already pending.',
 overdue:'Return overdue copies first.',
 not_found:'This record is not available to the current member.',
 permission_denied:'You do not have permission for this action.',
 unavailable:'This action is not available for your account.',
 sign_in:'Open the access link printed by the Host'
}));
const displayError=e=>messages.get(e?.code)||'We could not complete your request. Refresh and try again.';
const button=(label,fn,t)=>el('button',{type:'button',onclick:()=>Promise.resolve().then(fn).catch(e=>{if(t==null||t===serial)say(displayError(e));})},label);
const panel=(heading,...children)=>el('section',{},el('h3',{},heading),...children);
const rows=(items,empty)=>items.length?el('div',{class:'fields'},...items):el('p',{class:'empty'},empty);
const badge=text=>el('strong',{},text);
const card=(...nodes)=>el('div',{class:'record fields'},...nodes);
const desc=text=>el('small',{'data-supporting-text':''},text);
const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'});
const when=t=>dateFmt.format(new Date(t))+' (Shanghai time)';
const newest=key=>(a,b)=>Date.parse(b[key])-Date.parse(a[key])||b.id.localeCompare(a.id,undefined,{numeric:true});
const nice=s=>({on_loan:'On loan',available:'Available',held:'Held',maintenance:'Maintenance',checked_out:'Checked out',cancelled:'Cancelled',expired:'Expired',open:'Open',pending:'Pending',accepted:'Accepted',rejected:'Desk rejected',member_waiting:'another member is waiting',overdue:'a loan is overdue',return_pending:'a return is pending',already_renewed:'already renewed',loan_closed:'this loan is closed'})[s]||s;
const titleRow=(name,label)=>el('div',{class:'row-top'},el('h3',{},name),badge(label));
async function request(path,body){
 const post=body!==undefined;
 const response=await fetch(path,{method:post?'POST':'GET',headers:post?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(post?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error('Request failed'),{code:path==='/session'&&[401,403].includes(response.status)?'sign_in':'http_error'});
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
   if(e.code){done=true;if(t===serial){error.textContent=displayError(e);say('Action not completed.');}}
   else if(t===serial){uncertain=true;go.textContent='Retry '+label;say('No receipt received. Retry the same request or refresh and verify before sending a new one.');}
  }finally{
   sending=false;
   if(uncertain)go.disabled=false;
   else for(const b of locks){b.disabled=false;delete b.dataset.locked;}
   if(done)go.disabled=true;
  }
 },t);target.append(go,error);
}
function planned(target,start,label,explain,name,args,version,t,message,dismiss='Discard preview'){
 if(!supported(name))return;
 target.append(button(start,()=>{
  const review=el('div',{class:'actions'},p(explain));
  action(review,label,name,args,version,t,message);
  review.append(button(dismiss,()=>{review.remove();say(dismiss==='Discard preview'?'Preview discarded; nothing was submitted.':'');},t));
  target.querySelector('[data-preview]')?.remove();review.dataset.preview='';target.append(review);
 },t));
}
function itemLine(i){return i.name+' · '+i.available+' available · '+i.queue_length+' waiting'+(i.your_position==null?'':' · your position '+i.your_position);}
const pick=id=>{selection=id;monthOffset=0;return navigate('Item');};
const category=i=>i.category||'General';
const field=(name,value)=>el('tr',{},el('th',{scope:'row'},name),el('td',{},Array.isArray(value)?value.join(', '):value||'Not listed'));
const table=(headers,lines,empty)=>lines.length?el('div',{class:'scroll-table',tabindex:'0','aria-label':headers[0]+' table, scroll for more columns'},el('table',{},el('thead',{},el('tr',{},...headers.map(h=>el('th',{scope:'col'},h)))),el('tbody',{},...lines))):p(empty);
const cell=(...x)=>el('td',{},...x);
const overdueAt=(due,now)=>Date.parse(due)<=Date.parse(now);
const short=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',day:'numeric',month:'short',year:'numeric'}).format(new Date(t));
function catalogBadge(i,now){
 if(i.your_due_at&&overdueAt(i.your_due_at,now))return 'Overdue since '+short(i.your_due_at);
 if(i.next_due_at&&!i.available)return (overdueAt(i.next_due_at,now)?'Overdue since ':'Due ')+short(i.next_due_at);
 return 'Check availability';
}
// Representative images are local assets; names, descriptions and availability stay in Core.
function itemSummary(i){
 const media=el('div',{class:'item-summary'});
 if(/^I(?:[1-9]|[123][0-9]|4[0-4])$/.test(i.id)){
  media.append(el('img',{src:'/photos/'+i.id.toLowerCase()+'.jpg',alt:i.name}),
    el('a',{class:'photo-credit',href:'/credits.html#'+i.id,'aria-label':'Photo credit for '+i.name},'Photo credit'));
 }
 media.append(p(i.description));return media;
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
 cal.append(el('div',{class:'catalog-toolbar'},title,today,prev,next),grid,p(item.available+(item.available===1?' copy':' copies')+' currently available.'));render();return cal;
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
 const title=el('h2',{},page);stage.replaceChildren(title);window.scrollTo(0,0);say('Loading…');
 const mount=(...nodes)=>{if(t===serial){stage.replaceChildren(el('div',{class:'fields'},title,...nodes));say(message||'');}};
 try{
  if(page==='Catalog'){
   const data=await call('search_items',query.trim()?{query:query.trim()}:{});if(t!==serial)return;
   const search=el('input',{type:'search','aria-label':'Search catalog',placeholder:'Search by item name',maxlength:160,value:query});
   // A filter/sort redraw also submits any currently typed catalog search.
   const applySearchDraft=()=>{if(search.value!==query){query=search.value;group='all';part=0;}};
   const filter=el('select',{'aria-label':'Availability'},...['all','available','unavailable'].map((v,i)=>el('option',{value:v},['All statuses','Available now','Not available now'][i])));filter.value=facet;
   const check=el('input',{type:'checkbox',id:'available-only'});check.checked=facet==='available';check.addEventListener('change',()=>{applySearchDraft();facet=check.checked?'available':'all';part=0;navigate('Catalog');});
   const groups=new Map();for(const i of data.items){const k=category(i);groups.set(k,(groups.get(k)||0)+1);}
   const groupButton=(key,label)=>el('button',{type:'button','aria-pressed':String(group===key),onclick:()=>{applySearchDraft();group=key;part=0;navigate('Catalog');}},label);
   const groupNodes=[groupButton('all','All categories · '+data.items.length)];
   for(const [k,n] of [...groups.entries()].sort())groupNodes.push(el('div',{},groupButton(k,k+' · '+n)));
   const form=el('form',{class:'catalog-search'},search,el('button',{type:'submit',class:'primary'},'Search'));
   form.addEventListener('submit',e=>{e.preventDefault();query=search.value;group='all';part=0;navigate('Catalog');});
   filter.addEventListener('change',()=>{applySearchDraft();facet=filter.value;part=0;navigate('Catalog');});
   const items=data.items.filter(i=>(group==='all'||group===category(i)||group.split('/')[0]===category(i))&&(facet==='all'||(facet==='available'?i.available>0:i.available===0)));
   if(sort==='reverse')items.sort((a,b)=>b.name.localeCompare(a.name));else if(sort==='availability')items.sort((a,b)=>b.available-a.available||a.name.localeCompare(b.name));else items.sort((a,b)=>a.name.localeCompare(b.name));
   const select=(label,v,options,change)=>{const n=el('select',{'aria-label':label},...options.map(([id,text])=>el('option',{value:id},text)));n.value=v;n.addEventListener('change',()=>{applySearchDraft();change(n.value);part=0;navigate('Catalog');});return n;};
   const pages=Math.max(1,Math.ceil(items.length/per));if(part>=pages){part=pages-1;saveRoute('Catalog',true);}
   const active=items.slice(part*per,(part+1)*per);
   const grid=el('div',{class:'attachment-grid item-grid '+(mode==='list'?'is-list':'')},...active.map(i=>card(titleRow(i.name,catalogBadge(i,data.now)),itemSummary(i),desc(category(i)+(i.subcategory?' / '+i.subcategory:'')+' · '+i.available+' available'),button('Open '+i.name,()=>pick(i.id),t))));
   const sidebar=el('aside',{class:'filter-panel','aria-label':'Catalog filters'},form,el('h3',{},'Availability'),el('label',{for:'available-only',class:'checkbox'},check,'Available now only'),el('h4',{},'Category'),...groupNodes,el('h4',{},'Status'),filter);
   const label=items.length?String(part*per+1)+'–'+String(part*per+active.length)+' of '+items.length+' results':'0 results';
   const board=el('div',{},el('div',{class:'catalog-toolbar result-bar'},el('strong',{},label),select('Results per page',per,[[12,'12 per page'],[24,'24 per page'],[48,'48 per page']],value=>{per=Number(value);}),select('Sort results',sort,[['name','Name A–Z'],['reverse','Name Z–A'],['availability','Available first']],value=>{sort=value;}),button(mode==='list'?'Grid view':'List view',()=>{mode=mode==='list'?'grid':'list';navigate('Catalog');},t)),active.length?grid:p('No matching items.'));
   if(pages>1)board.append(el('div',{class:'catalog-toolbar'},part>0?button('Previous page',()=>{part--;navigate('Catalog');}):null,p('Page '+(part+1)+' of '+pages),part<pages-1?button('Next page',()=>{part++;navigate('Catalog');}):null));
   mount(p('Search the cooperative catalog.'),el('div',{class:'catalog-layout'},sidebar,board));
  } else if(page==='Item'){
   if(!selection){mount(p('Open an item from Catalog.'));return;}
   const [d,member]=await Promise.all([call('get_item',{item_id:selection}),call('list_holds')]);if(t!==serial)return;
   const i=d.item;title.textContent=i.name;const operations=el('div',{class:'actions'});
   const holdsByCopy=new Map(member.holds.filter(h=>h.status==='open').map(h=>[h.copy_id,h]));
   const hasHold=d.copies.some(c=>holdsByCopy.has(c.id));
   if(!i.available&&i.your_position==null&&!hasHold&&!i.your_active_loan&&i.has_circulating_copy)action(operations,'Join waitlist','join_queue',{item_id:i.id},d.version,t,'Your queue entry was recorded.');
   if(i.your_position!==null)action(operations,'Leave waitlist','leave_queue',{item_id:i.id},d.version,t,'You left this item’s waitlist.');
   const copies=d.copies.map((c,idx)=>{
    const view=card(titleRow('Copy '+(idx+1),nice(c.status)),desc(c.accession||''));
    const yourHold=holdsByCopy.get(c.id);
    if(c.status==='held'&&yourHold)view.append(p('Your hold · expires '+when(yourHold.expires_at)));
    if(c.your_due_at)view.append(p(overdueAt(c.your_due_at,d.now)?'You borrowed this copy · Overdue since '+when(c.your_due_at):'You borrowed this copy · due '+when(c.your_due_at)));
    if(c.status==='available')planned(view,'Preview hold for Copy '+(idx+1),'Confirm hold','Hold only '+i.name+' · Copy '+(idx+1)+' for one day.','confirm_hold',{item_id:i.id,copy_id:c.id},d.version,t,'Hold confirmed. Show your reservation at the lending desk to check out.');
    return view;
   });
   const locationCard=el('aside',{class:'pickup-panel'},el('h3',{},'Pickup location'),p(i.storage_location||'Not listed'),p('Check out and return items at the lending desk.'));
   const details=el('div',{class:'item-intro'},el('div',{class:'item-media'},el('h3',{},'Item details'),itemSummary(i),
    el('div',{class:'catalog-tags'},...(i.tags||[]).map(tag=>el('span',{},tag))),
    el('table',{class:'attribute-table'},el('tbody',{},...[['Brand',i.brand],['Specification',i.specification],['Accessories',i.accessories]].filter(([,v])=>Array.isArray(v)?v.length>0:Boolean(v?.trim())).map(([label,v])=>field(label,v)))),
    el('div',{class:'loan-terms'},el('h3',{},'Borrowing terms'),el('ul',{},el('li',{},'Up to two copies at a time'),el('li',{},'One-day holds and seven-day loans'),el('li',{},'One three-day renewal if eligible and nobody else is waiting')))),
    el('div',{class:'item-information'},p(itemLine(i)),calendar(i,d.copies,d.now||member.now||'2026-01-01T00:00:00+08:00')));
   mount(el('div',{class:'breadcrumbs'},button('Back to catalog',()=>navigate('Catalog'),t),el('span',{},category(i)+(i.subcategory?' / '+i.subcategory:''))),
    el('div',{class:'item-layout'},el('section',{class:'item-body'},details,el('h3',{},'Copies and reservations'),rows(copies,'There are no copies of this item.'),operations),locationCard));

  } else if(page==='Holds and queue'){
   const d=await call('list_holds');if(t!==serial)return;
   const showHold=h=>{
    const {name,label}={name:h.item_name,label:h.copy_label};
    const view=card(titleRow(name,nice(h.status)),p(label+' · Created '+when(h.created_at)));
    if(h.status==='open'){
      view.append(p('Expires '+when(h.expires_at)));
      if(h.checkout_pending)view.append(p('Checkout request pending.'));
      else action(view,'Request checkout for '+name+' · '+label,'request_checkout',{hold_id:h.id},d.version,t,'Checkout requested.');
      planned(view,'Cancel hold for '+name+' · '+label,'Confirm cancellation',h.checkout_pending?'Cancel this hold and its pending checkout.':'Cancel this hold.','cancel_hold',{hold_id:h.id},d.version,t,'Hold cancelled.');
    }
    return view;
   };
   const holds=(open)=>d.holds.filter(h=>(h.status==='open')===open).sort(newest('created_at')).map(showHold);
   const queues=d.queue.map(q=>{const name=q.item_name;const view=card(titleRow(name,'Waiting'),p('Position '+q.position+' of '+q.length));action(view,'Leave waitlist for '+name,'leave_queue',{item_id:q.item_id},d.version,t,'You left this item’s waitlist.');return view;});
   mount(panel('Open holds',rows(holds(true),'No open holds.')),panel('Your queue positions',rows(queues,'You are not waiting for any item.')),panel('Past holds',rows(holds(false),'No past holds.')));
  } else if(page==='Current loans'){
   const d=await call('list_loans');if(t!==serial)return;
   const showLoan=l=>{
    const {name,label}={name:l.item_name,label:l.copy_label};
    const state=l.returned_at?'Returned '+when(l.returned_at):l.return_pending?'Return request pending':l.overdue?'Overdue':'On loan';
    const ops=el('div',{class:'loan-actions'}),view=el('tr',{},cell(el('strong',{},name),desc(label)),cell(when(l.checked_out_at)),cell(when(l.due_at)),cell(state),cell(ops));
    if(!l.returned_at&&!l.return_pending){
     if(!l.renewed&&supported('preview_renewal')){
      const rev=el('div',{});ops.append(rev);
      rev.append(button('Preview renewal for '+name+' · '+label,async()=>{
       const r=await call('preview_renewal',{loan_id:l.id});if(t!==serial||!rev.isConnected)return;
       const review=el('div',{class:'actions'},p(r.eligible?'Proposed due: '+when(r.proposed_due_at):'Renewal unavailable: '+nice(r.reason)+'. Due date remains '+when(r.due_at)));
       if(r.eligible)action(review,'Confirm renewal','confirm_renewal',{loan_id:l.id},r.version,t,'Renewal confirmed.');
       review.append(button('Discard preview',()=>{review.remove();say('Preview discarded; the due date was not changed.');},t));
       rev.querySelector('[data-preview]')?.remove();review.dataset.preview='';rev.append(review);
      },t));
     }
     action(ops,'Request return for '+name+' · '+label,'request_return',{loan_id:l.id},d.version,t,'Return requested.');
    }
    return view;
   };
   const newest=(a,b)=>Date.parse(b.checked_out_at)-Date.parse(a.checked_out_at);
   const cols=['Item','Loan date','Due date','Status','Actions'];
   mount(panel('On loan now',table(cols,d.loans.filter(l=>!l.returned_at).sort(newest).map(showLoan),'No current loans.')),panel('Returned loans',table(cols,d.loans.filter(l=>l.returned_at).sort(newest).map(showLoan),'No returned loans.')));
  } else {
   const d=await call('list_activity');if(t!==serial)return;
   const showAttempt=r=>{
    const {name,label}={name:r.item_name,label:r.copy_label};
    const actions=el('div',{});const view=el('tr',{},cell(el('strong',{},name),desc(label)),cell(r.operation==='checkout'?'Checkout':'Return'),cell(when(r.requested_at)),cell(nice(r.status)),cell(actions));
    if(r.status==='pending')planned(actions,'Cancel '+(r.operation==='checkout'?'checkout':'return')+' request for '+name+' · '+label,'Confirm cancellation','Do you want to cancel this request?','cancel_request',{attempt_id:r.id},d.version,t,'Request cancelled.','Keep request');
    return view;
   };
   const attempts=(pending)=>d.attempts.filter(r=>(r.status==='pending')===pending).sort(newest('requested_at')).map(showAttempt);
   const cols=['Item','Request','Requested','Status','Actions'];
   mount(panel('Pending requests',table(cols,attempts(true),'No pending requests.')),panel('Past requests and receipts',table(cols,attempts(false),'No past requests or receipts.')));
  }
 }catch(e){
  if(t!==serial)return;
  if(page==='Item'&&e.code==='not_found'){
   title.textContent='Item not found';
   mount(p('This item is not in the catalog.'),button('Back to catalog',()=>navigate('Catalog'),t));
  }else say(displayError(e));
 }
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
   '#app .app-main article>div.fields {gap:.65rem;grid-template-columns:minmax(0,1fr);}',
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
   '#app .availability-calendar .calendar-grid td {height:62px;text-align:right;}',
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
  '#app .item-summary {display:flex;flex-direction:column;justify-content:flex-start;gap:.4rem;min-width:0;padding:.9rem 1rem;background:#f4f7fa;border-left:3px solid #c8d7e4;border-radius:3px;color:#33445c;}',
  '#app .item-summary p {margin:0;font-size:14px;line-height:1.5;}',
  '#app .item-summary img {width:100%;height:154px;object-fit:contain;display:block;background:white;border-radius:3px;}',
  '#app .item-media img {height:210px;}',
  '#app .photo-credit {font-size:12px;align-self:flex-end;color:#195080;}',
  '#app .item-grid .record {display:grid;grid-template-rows:auto 1fr auto auto;align-items:stretch;}',
  '#app .item-grid .record > button {align-self:end;}',
  '#app .item-media {display:flex;flex-direction:column;gap:1rem;}',
  '#app .loan-terms ul {margin:.5rem 0 0;padding-left:1.2rem;line-height:1.55;color:#33445c;}',
  '#app .item-media h3,#app .item-media .catalog-tags {margin:0;}',
  '#app .item-intro {display:grid;grid-template-columns:minmax(160px,1fr) minmax(230px,2fr);gap:1.1rem;align-items:start;}',
  '#app .scroll-table {width:100%;min-width:0;max-width:100%;overflow-x:auto;}',
  '#app .scroll-table table {min-width:620px;}',
  '#app .scroll-table :is(th,td), #app .scroll-table :is(th,td) * {overflow-wrap:normal;word-break:normal;}',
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
 say(displayError(e));
 if(!csrf)window.addEventListener('hashchange',()=>{
  if(new URLSearchParams(location.hash.slice(1)).has('access'))location.reload();
 });
});

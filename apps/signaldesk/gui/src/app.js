import {el} from '/shared/client.js';
const pages={account:'Account & usage',catalog:'Compare plans',plan:'Manage plan',passes:'Roaming passes',statement:'Statements & notices'};
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const content=document.querySelector('#content'),status=document.querySelector('#status');
const pathFor=id=>id==='account'?'/':'/'+id;
function currentPage(){
  const path=location.pathname.replace(/\/$/,'')||'/';
  return Object.keys(pages).find(id=>pathFor(id)===path)||'account';
}
let page=currentPage(),csrf,version,allowed,locked=false,retry=null,navigationPending=false;
function navigate(url){
  if(locked){navigationPending=true;return;}
  run(async()=>{
    if(url)history.pushState(null,'',url);
    page=currentPage();
    await show();
    if(url)window.scrollTo(0,0);
  });
}
function routeLink(id,label,query=''){
  const href=pathFor(id)+query;
  return el('a',{href,onclick:event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(href!==location.pathname+location.search)navigate(href);
  }},label);
}
function remember(key,value){
  history.replaceState({...history.state,[key]:value},'');
}
function restoreChoice(select,key){
  const value=history.state?.[key];
  if([...select.options].some(option=>option.value===value))select.value=value;
  select.addEventListener('change',()=>remember(key,select.value));
}
function banner(...children){
  return el('section',{class:'hero'},el('div',{class:'intro'},el('h1',{},pages[page]),...children),
    el('img',{src:'/art/'+page+'.svg',alt:'',class:'illustration'}));
}
async function request(url,body){
  const response=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)}:{});
  const result=await response.json();
  if(!response.ok) throw Error(result.error||'Request failed.');
  return result;
}
async function call(name,args={}){
  const result=await request('/api/call',{name:'signaldesk.'+name,arguments:args});
  if(!['ok','committed'].includes(result.status))throw Error(result.message||result.status);
  version=result.version;
  return result.details;
}
async function write(name,args){
  const key=JSON.stringify([name,args,version]);
  if(retry?.key!==key)retry={key,id:crypto.randomUUID()};
  const result=await call(name,{...args,request_id:retry.id,expected_version:version});retry=null;return result;
}
async function run(fn){
  if(locked)return;
  locked=true;
  const shell=document.querySelector('.app-shell');
  shell.inert=true;
  shell.setAttribute('aria-busy','true');
  status.textContent='';
  try{await fn();}catch(e){status.textContent=e.message;status.scrollIntoView({block:'nearest'});}
  finally{
    shell.inert=false;shell.setAttribute('aria-busy','false');locked=false;
    if(navigationPending){navigationPending=false;navigate();}
  }
}
const button=(label,fn)=>el('button',{type:'button',onclick:()=>run(fn)},label);
const title=s=>String(s).replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const places=new Intl.DisplayNames('en',{type:'region'});
const coverage=codes=>codes.map(c=>places.of(c)).join(', ')||'No included destinations';
const volume=mb=>mb<1000?mb.toLocaleString('en-US')+' MB':new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(mb/1000)+' GB';
const stamp=t=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(t))+' UTC';
const monthName=m=>new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));
const names={change_plan:'Plan change scheduled',cancel_plan:'Plan change cancelled',buy_pass:'Pass scheduled',cancel_pass:'Pass cancelled',reschedule_pass:'Pass rescheduled'};
const kinds={domestic_data:'Mobile data',hotspot:'Mobile hotspot',roaming:'International roaming'};
const lineName=id=>lineNames.get(id)||'Mobile line';
let lineNames=new Map();
const panel=(name,...children)=>el('section',{class:'panel'},el('h2',{},name),...children);
function fold(name,child){
  const key=name.split(' (')[0];
  const details=el('details',{open:history.state?.[key]||false},el('summary',{},name));
  function expand(){
    if(details.open&&details.children.length===1)details.append(typeof child==='function'?child():child);
  }
  expand();
  details.ontoggle=()=>{
    expand();
    if(details.isConnected&&currentPage()===page)remember(key,details.open);
  };
  return details;
}
const note=text=>el('p',{},text);
function table(headers,rows,empty){
  if(!rows.length)return note(empty);
  return el('div',{class:'scroll'},el('table',{},el('thead',{},el('tr',{},...headers.map(h=>el('th',{scope:'col'},h)))),
    el('tbody',{},...rows.map(r=>el('tr',{},...r.map(v=>el('td',{},v??'—')))))));
}
function pick(parent,label,values,format=title){
  const input=el('select',{'aria-label':label},...values.map(v=>el('option',{value:v},format(v))));
  parent.append(el('label',{},label,input));return input;
}
function accountView(d){
  const used=d.shared_allowance_mb-d.lines[0].domestic_remaining_mb;
  content.append(banner(el('h2',{},monthName(d.cycle)+' · '+title(d.plan_id)+' plan'),
    el('strong',{class:'metric'},volume(used)+' used'),note('of '+volume(d.shared_allowance_mb)+' shared mobile data'),
    el('progress',{value:used,max:d.shared_allowance_mb,'aria-label':'Shared data used'}),note(volume(d.shared_allowance_mb-used)+' left this cycle')));
  const chart=el('div',{class:'chart'}),months=[];
  for(let i=-5;i<=0;i++){
    const t=new Date(d.cycle+'-01T00:00:00Z');t.setUTCMonth(t.getUTCMonth()+i);
    const m=t.toISOString().slice(0,7);
    months.push([m,d.usage.filter(u=>u.occurred_at.startsWith(m)).reduce((n,u)=>n+u.amount_mb,0)]);
  }
  const max=Math.max(1,...months.map(([,mb])=>mb));
  for(const [m,mb] of months)chart.append(el('div',{},el('small',{},monthName(m)),el('meter',{min:0,max,value:mb,'aria-label':monthName(m)+' traffic'}),el('b',{},volume(mb))));
  content.append(panel(d.role==='owner'?'Household traffic · last six months':'Your traffic · last six months',chart));
  content.append(panel('Mobile lines',el('div',{class:'grid'},...d.lines.map(l=>el('article',{class:'card'},el('h3',{},lineName(l.id)),note(volume(l.hotspot_remaining_mb)+' hotspot left'),note(volume(l.roaming_remaining_mb)+' included roaming left'))))));
  const history=el('div',{}),cycles=[...new Set([d.cycle,...d.usage.map(u=>u.occurred_at.slice(0,7))])].sort().reverse();
  const select=pick(history,'Usage month',cycles,monthName),list=el('div',{});
  function render(){list.replaceChildren(table(['When (UTC)','Line','Activity','Traffic','Outside allowance'],d.usage.filter(u=>u.occurred_at.startsWith(select.value)).slice().reverse().map(u=>
    [stamp(u.occurred_at),lineName(u.line_id),kinds[u.kind]+(u.destination?' · '+places.of(u.destination):''),volume(u.amount_mb),volume(u.uncovered_mb||0)]),'No usage posted in this cycle.'));}
  restoreChoice(select,"usageMonth");select.onchange=render;render();history.append(list);content.append(fold('Itemized usage',history));
}
function catalogView(d,active,canEdit){
  const cards=d.plans.map(p=>{
    const selected=p.id===active;
    const card=el('article',{class:'card tier'},el('h3',{},title(p.id)),
      el('strong',{},money(p.price)),el('small',{},'per month for three lines'),
      el('ul',{},el('li',{},volume(p.domestic_mb)+' of shared mobile data'),
        el('li',{},volume(p.hotspot_mb)+' of hotspot data per line'),
        el('li',{},p.roaming_mb?volume(p.roaming_mb)+' of roaming per line':'Domestic service only'),
        el('li',{},coverage(p.coverage))));
    if(selected)card.append(el('b',{class:'active-plan'},'Your current plan'));
    else if(canEdit)card.append(routeLink('plan','Choose '+title(p.id),'?choice='+p.id));
    return card;
  });
  content.append(banner(el('h2',{},'One plan for all three lines'),
    el('ul',{},el('li',{},'Share mobile data across the household.'),
      el('li',{},'Each line has its own hotspot allowance.'),
      el('li',{},'Choose international coverage or add a travel pass.'),
      el('li',{},'Your next cycle starts '+stamp(d.effective)+'.'))),
    el('h2',{class:'section-title'},'Plans for three lines'),
    el('div',{class:'plan-context'},el('strong',{},title(active)+' is your current plan'),
      note('A confirmed change starts on '+stamp(d.effective)+'. Your household keeps its current allowances until then.')),
    el('div',{class:'grid tiers'},...cards),
    panel('Compare allowances',el('div',{class:'comparison'},...[
      ['Plan',p=>title(p.id)],['Shared mobile data',p=>volume(p.domestic_mb)],
      ['Hotspot per line',p=>volume(p.hotspot_mb)],['Roaming per line',p=>volume(p.roaming_mb)],
      ['Included destinations',p=>coverage(p.coverage)]
    ].map(([label,value])=>el('div',{class:'comparison-row'},el('b',{},label),...d.plans.map(p=>el('span',{},value(p))))))),
    panel('Travel passes',table(['Pass','Price','Duration','Data','Where it works'],d.products.map(p=>[title(p.id),money(p.price),p.days+' days',volume(p.data_mb),coverage(p.coverage)]))),
    routeLink('passes','Explore roaming passes'));
}
function review(p){
  const t=p.terms,items=[['Service',names[t.action]]];
  if(t.plan_id)items.push(['New plan',title(t.plan_id)]);
  if(t.product_id)items.push(['Pass',title(t.product_id)]);
  if(t.line_id)items.push(['Line',lineName(t.line_id)]);
  if(t.destination)items.push(['Destination',places.of(t.destination)]);
  if(t.coverage)items.push(['Coverage',coverage(t.coverage)]);
  for(const [key,label] of [['effective','Takes effect'],['start','Starts'],['end','Ends']])if(t[key])items.push([label,stamp(t[key])]);
  if(t.replaces)items.push(['Pending change','Replaces your scheduled plan change']);
  if(t.monthly_cents!=null)items.push(['Monthly price',money(t.monthly_cents)]);
  if(t.charge_cents!=null)items.push(['Charge at activation',money(t.charge_cents)]);
  content.append(panel('Review change',table(['Term','Details'],items),button('Confirm change',async()=>{
    const r=await write('confirm',{preview_id:p.id});history.replaceState(null,'',pathFor(page));await show();status.textContent='Confirmed · '+names[r.terms.action]+'. See your service receipt in Statements & notices.';
  }),button('Discard preview',async()=>{await write('abandon',{preview_id:p.id});await show();status.textContent='Preview discarded.';})));
}
async function propose(args){await write('preview',args);await show();}
async function show(){
  const account=await call('account');
  const d=page==='account'?account:await call(page);
  const canEdit=account.role==='owner'&&allowed.includes('signaldesk.preview');
  lineNames=new Map(account.lines.map(l=>[l.id,l.person_id==='person-owner'?'Account owner':title(l.person_id.replace(/^person-/,''))]));
  document.title=pages[page]+' · SignalDesk';
  document.body.dataset.page=page;
  for(const link of document.querySelectorAll('nav a')){
    link.setAttribute('aria-current',link.pathname===pathFor(page)?'page':'false');
    if(link.getAttribute('aria-current')==='page')link.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  content.replaceChildren();
  if(page==='account'){
    accountView(d);
  }else if(page==='catalog')catalogView(d,account.plan_id,canEdit);
  else if(page==='plan'){
    content.append(banner(el('h2',{},title(d.active.id)+' plan'),el('strong',{class:'metric'},money(d.active.price)+' per month'),note('Next billing cycle begins '+stamp(d.effective)),note(d.pending?'Pending change to '+title(d.pending.plan_id):'No plan change scheduled.')));
    if(canEdit&&!d.preview){const catalog=await call('catalog'),form=panel('Change your plan');
      const choice=pick(form,'New plan',catalog.plans.filter(p=>p.id!==d.active.id).map(p=>p.id));
      const requested=new URLSearchParams(location.search).get('choice');
      if([...choice.options].some(o=>o.value===requested))choice.value=requested;
      restoreChoice(choice,'planChoice');
      form.append(button('Preview plan change',()=>propose({action:'change_plan',plan_id:choice.value})));
      if(d.pending)form.append(button('Preview plan cancellation',()=>propose({action:'cancel_plan',target_id:d.pending.id})));
      content.append(form);
    }else if(!canEdit)content.append(note('Only the account owner can change the plan.'));
  }else if(page==='passes'){
    const rows=xs=>table(['Pass','Line','Destination','Starts','Ends','Data left','Status'],xs.map(p=>[title(p.product_id),lineName(p.line_id),places.of(p.destination),stamp(p.start),stamp(p.end),volume(p.remaining_mb),title(p.status)]),'No active or upcoming passes.');
    const catalog=await call('catalog');
    const destinations=[...new Set(catalog.products.flatMap(p=>p.coverage))];
    const lookup=panel('Where are you traveling?');
    lookup.classList.add('lookup');
    const country=pick(lookup,'Check coverage',destinations,v=>places.of(v));
    restoreChoice(country,'coverage');
    const result=el('p',{'aria-live':'polite'});
    lookup.append(result);
    const benefits=el('section',{class:'benefits'},el('div',{},el('h2',{},'Use your included data first'),
      note('Your monthly roaming allowance applies before a travel pass. Each pass covers one mobile line.'),
      routeLink('catalog','Compare plan allowances')),el('img',{src:'/art/coast.svg',alt:''}));
    const offers=el('div',{class:'grid offers'});
    const editor=el('div',{class:'pass-editor'});
    const scheduled=d.passes.filter(p=>p.status==='scheduled');
    function openEditor(selected){
      if(!editor.childElementCount)buildOrderForm();
      remember('editingPass',true);
      const choice=editor.querySelector('[aria-label="Pass product"]');
      if(selected){
        choice.value=selected;
        remember('Pass product',selected);
        const dest=editor.querySelector('[aria-label="Destination"]');
        dest.value=country.value;
        remember('Destination',country.value);
      }
      editor.scrollIntoView({block:'center'});
      requestAnimationFrame(()=>choice.focus({preventScroll:true}));
    }
    function coverageResult(){
      const eligible=catalog.products.filter(p=>p.coverage.includes(country.value));
      result.textContent=places.of(country.value)+' is covered by '+eligible.map(p=>title(p.id)).join(' and ')+'.';
      offers.replaceChildren(...catalog.products.map(p=>el('article',{class:'card'},
        el('h3',{},title(p.id)+' pass'),el('strong',{},money(p.price)),
        note(volume(p.data_mb)+' for '+p.days+' days'),note(coverage(p.coverage)),
        el('b',{},places.of(country.value)+(eligible.includes(p)?' included':' outside coverage')),
        canEdit&&!d.preview&&eligible.includes(p)
          ?button('Choose '+title(p.id),()=>openEditor(p.id)):null)));
    }
    country.onchange=coverageResult;
    coverageResult();
    content.append(banner(el('h2',{},'Stay connected abroad'),
      note('Schedule a pass before you travel. You pay once, when the pass activates.')),
      lookup,benefits,el('section',{class:'travel-offers'},
        el('h2',{class:'section-title'},'International data passes'),offers));
    const past=d.passes.filter(p=>['expired','cancelled'].includes(p.status));
    content.append(panel('Active and upcoming',rows(d.passes.filter(p=>!past.includes(p)))));
    function buildOrderForm(){
      const form=panel('Schedule a travel pass');
      const l=pick(form,'Mobile line',[...lineNames.keys()],lineName),product=pick(form,'Pass product',catalog.products.map(x=>x.id)),dest=pick(form,'Destination',destinations,v=>places.of(v));
      const fields=el('div',{class:'schedule-fields'});
      for(const control of [l,product,dest])fields.append(control.parentElement);
      form.append(fields);
      const start=el('input',{'aria-label':'Start (UTC)',type:'datetime-local'});fields.append(el('label',{},'Start (UTC)',start));
      for(const input of [l,product,dest])restoreChoice(input,input.getAttribute('aria-label'));
      if(!history.state?.Destination)dest.value=country.value;
      country.addEventListener('change',()=>{
        dest.value=country.value;
        remember('Destination',dest.value);
      });
      start.value=history.state?.start||'';
      start.oninput=()=>remember('start',start.value);
      const when=()=>{if(!start.value)throw Error('Choose a UTC start time.');return new Date(start.value+'Z').toISOString();};
      form.append(button('Preview new pass',()=>propose({action:'buy_pass',line_id:l.value,product_id:product.value,destination:dest.value,start:when()})));

      if(scheduled.length){const target=pick(form,'Scheduled pass',scheduled.map(p=>p.id),id=>{const p=scheduled.find(x=>x.id===id);return lineName(p.line_id)+' · '+title(p.product_id)+' · '+stamp(p.start);});
        form.append(button('Preview reschedule',()=>propose({action:'reschedule_pass',target_id:target.value,start:when()})),button('Preview pass cancellation',()=>propose({action:'cancel_pass',target_id:target.value})));}
      editor.replaceChildren(form);
    }
    if(canEdit&&!d.preview){
      content.append(editor);
      if(scheduled.length||history.state?.editingPass)buildOrderForm();
    }else if(!canEdit)content.append(note('Only the account owner can schedule a pass.'));
    if(past.length)content.append(fold('Past passes ('+past.length+')',()=>rows(past.slice().reverse())));
  }else{
    const cycles=Object.keys(d.monthly_totals_cents).sort().reverse();
    content.append(banner(el('h2',{},'Billing activity'),note('Review monthly charges, travel pass activations and service changes for your account.')));
    const ledger=panel('Monthly statement');
    if(cycles.length){const select=pick(ledger,'Statement month',cycles,monthName),body=el('div',{});
      function render(){const rows=d.charges.filter(c=>c.at.startsWith(select.value));
        body.replaceChildren(el('strong',{class:'metric'},money(d.monthly_totals_cents[select.value])),table(['Date','Service','Amount'],rows.map(c=>[stamp(c.at),c.line_id?'Travel pass · '+lineName(c.line_id):title(c.source)+' monthly plan',money(c.cents)])));}
      restoreChoice(select,"statementMonth");select.onchange=render;render();ledger.append(body);
    }else ledger.append(note('No charges on this account view.'));
    const recent=(list,headers,map,empty)=>table(headers,list.slice().reverse().slice(0,8).map(map),empty);
    const notices=['When','Notice'],receiptHeaders=['When','Service','Receipt'];
    const noticeRow=n=>[stamp(n.at),names[n.text]||n.text],receiptRow=r=>[stamp(r.at),names[r.terms.action],r.id];
    content.append(ledger,panel('Recent notices',recent(d.notices,notices,noticeRow,'No service notices yet.')),
      panel('Service receipts',recent(d.receipts,receiptHeaders,receiptRow,'No changes to show.')));
    if(d.notices.length>8)content.append(fold('Earlier notices',table(notices,d.notices.slice(0,-8).reverse().map(noticeRow))));
    if(d.receipts.length>8)content.append(fold('Earlier receipts',table(receiptHeaders,d.receipts.slice(0,-8).reverse().map(receiptRow))));
  }
  if(d.preview&&canEdit){
    review(d.preview);
    content.lastElementChild.scrollIntoView({block:'center'});
  }
}
document.querySelector('#refresh').onclick=()=>run(show);
run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token)history.replaceState(null,'',location.pathname+location.search);
  csrf=(await request('/session',token?{token}:undefined)).csrf;
  allowed=(await request('/api/tools')).tools.map(t=>t.name);
  for(const [id,label] of Object.entries(pages))document.querySelector('nav').append(routeLink(id,label));
  window.addEventListener('popstate',()=>navigate());
  await show();
});

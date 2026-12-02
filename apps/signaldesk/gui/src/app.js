import {el} from '/shared/client.js';
const pages={account:'Account & usage',catalog:'Compare plans',plan:'Manage plan',passes:'Roaming passes',statement:'Statements & notices'};
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const content=document.querySelector('#content'),status=document.querySelector('#status');
let page='account',csrf,version,allowed,locked=false,retry=null;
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
  try{await fn();}catch(e){status.textContent=e.message;}
  finally{shell.inert=false;shell.setAttribute('aria-busy','false');locked=false;}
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
const fold=(name,child)=>el('details',{},el('summary',{},name),child);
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
  content.append(el('section',{class:'hero'},el('h2',{},monthName(d.cycle)+' · '+title(d.plan_id)+' plan'),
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
  select.onchange=render;render();history.append(list);content.append(fold('Itemized usage',history));
}
function catalogView(d){
  content.append(el('section',{class:'catalog-hero'},el('div',{},el('small',{},'Household mobile service'),el('h2',{},'Compare mobile plans'),note('One monthly price covers all three lines.'),note('Share mobile data across the household. Each line has its own hotspot and roaming allowance.')),el('div',{class:'plan-window'},el('small',{},'Next billing cycle'),el('strong',{},monthName(d.effective.slice(0,7))),note('Your current plan stays active until then.'))),el('h2',{},'Plans for three lines'));
  content.append(el('div',{class:'grid'},...d.plans.map(p=>el('article',{class:'card'},el('h2',{},title(p.id)),el('strong',{},money(p.price)),el('small',{},'per household / month'),note(volume(p.domestic_mb)+' shared data'),note(p.roaming_mb?'Includes international data':'Domestic service')))),
    panel('Compare allowances',el('div',{class:'comparison'},...[
      ['Plan',p=>title(p.id)],['Shared mobile data',p=>volume(p.domestic_mb)],
      ['Hotspot per line',p=>volume(p.hotspot_mb)],['Roaming per line',p=>volume(p.roaming_mb)],
      ['Included destinations',p=>coverage(p.coverage)]
    ].map(([label,value])=>el('div',{class:'comparison-row'},el('b',{},label),...d.plans.map(p=>el('span',{},value(p))))))),
    panel('Travel passes',table(['Pass','Price','Duration','Data','Where it works'],d.products.map(p=>[title(p.id),money(p.price),p.days+' days',volume(p.data_mb),coverage(p.coverage)]))),
    note('Plan changes take effect '+stamp(d.effective)+'.'));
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
    const r=await write('confirm',{preview_id:p.id});await show();status.textContent='Confirmed · '+names[r.terms.action]+'. See your service receipt in Statements & notices.';
  }),button('Discard preview',async()=>{await write('abandon',{preview_id:p.id});await show();status.textContent='Preview discarded.';})));
}
async function propose(args){await write('preview',args);await show();}
async function show(){
  const d=await call(page),canEdit=allowed.includes('signaldesk.preview');
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-current',b.textContent===pages[page]?'page':'false');
  document.querySelector('#heading').textContent=pages[page];content.replaceChildren();
  if(page==='account'){
    lineNames=new Map(d.lines.map(l=>[l.id,l.person_id=== 'person-owner'?'Account owner':title(l.person_id.replace(/^person-/,''))]));
    accountView(d);
  }else if(page==='catalog')catalogView(d);
  else if(page==='plan'){
    content.append(panel(title(d.active.id)+' plan',note(money(d.active.price)+' per month'),note('Next billing cycle begins '+stamp(d.effective)),note(d.pending?'Pending change to '+title(d.pending.plan_id):'No plan change scheduled.')));
    if(canEdit&&!d.preview){const catalog=await call('catalog'),form=panel('Change your plan');
      const choice=pick(form,'New plan',catalog.plans.filter(p=>p.id!==d.active.id).map(p=>p.id));
      form.append(button('Preview plan change',()=>propose({action:'change_plan',plan_id:choice.value})));
      if(d.pending)form.append(button('Preview plan cancellation',()=>propose({action:'cancel_plan',target_id:d.pending.id})));
      content.append(form);
    }else if(!canEdit)content.append(note('Only the account owner can change the plan.'));
  }else if(page==='passes'){
    const rows=xs=>table(['Pass','Line','Destination','Starts','Ends','Data left','Status'],xs.map(p=>[title(p.product_id),lineName(p.line_id),places.of(p.destination),stamp(p.start),stamp(p.end),volume(p.remaining_mb),title(p.status)]),'No active or upcoming passes.');
    const past=d.passes.filter(p=>['expired','cancelled'].includes(p.status));
    content.append(panel('Active and upcoming',rows(d.passes.filter(p=>!past.includes(p)))));
    if(canEdit&&!d.preview){const catalog=await call('catalog'),form=panel('Schedule a travel pass');
      const l=pick(form,'Mobile line',[...lineNames.keys()],lineName),product=pick(form,'Pass product',catalog.products.map(x=>x.id)),dest=pick(form,'Destination',[...new Set(catalog.products.flatMap(p=>p.coverage))],v=>places.of(v));
      const start=el('input',{'aria-label':'Start (UTC)',type:'datetime-local'});form.append(el('label',{},'Start (UTC)',start));
      const when=()=>{if(!start.value)throw Error('Choose a UTC start time.');return new Date(start.value+'Z').toISOString();};
      form.append(button('Preview new pass',()=>propose({action:'buy_pass',line_id:l.value,product_id:product.value,destination:dest.value,start:when()})));
      const scheduled=d.passes.filter(p=>p.status==='scheduled');
      if(scheduled.length){const target=pick(form,'Scheduled pass',scheduled.map(p=>p.id),id=>{const p=scheduled.find(x=>x.id===id);return lineName(p.line_id)+' · '+title(p.product_id)+' · '+stamp(p.start);});
        form.append(button('Preview reschedule',()=>propose({action:'reschedule_pass',target_id:target.value,start:when()})),button('Preview pass cancellation',()=>propose({action:'cancel_pass',target_id:target.value})));}
      content.append(form);
    }else if(!canEdit)content.append(note('Only the account owner can schedule a pass.'));
    if(past.length)content.append(fold('Past passes ('+past.length+')',rows(past.slice().reverse())));
  }else{
    const cycles=Object.keys(d.monthly_totals_cents).sort().reverse();
    const ledger=panel('Monthly statement');
    if(cycles.length){const select=pick(ledger,'Statement month',cycles,monthName),body=el('div',{});
      function render(){const rows=d.charges.filter(c=>c.at.startsWith(select.value));
        body.replaceChildren(el('strong',{class:'metric'},money(d.monthly_totals_cents[select.value])),table(['Date','Service','Amount'],rows.map(c=>[stamp(c.at),c.line_id?'Travel pass · '+lineName(c.line_id):title(c.source)+' monthly plan',money(c.cents)])));}
      select.onchange=render;render();ledger.append(body);
    }else ledger.append(note('No charges on this account view.'));
    const recent=(list,headers,map,empty)=>table(headers,list.slice().reverse().slice(0,8).map(map),empty);
    const notices=['When','Notice'],receiptHeaders=['When','Service','Receipt'];
    const noticeRow=n=>[stamp(n.at),names[n.text]||n.text],receiptRow=r=>[stamp(r.at),names[r.terms.action],r.id];
    content.append(ledger,panel('Recent notices',recent(d.notices,notices,noticeRow,'No service notices yet.')),
      panel('Service receipts',recent(d.receipts,receiptHeaders,receiptRow,'No changes to show.')));
    if(d.notices.length>8)content.append(fold('Earlier notices',table(notices,d.notices.slice(0,-8).reverse().map(noticeRow))));
    if(d.receipts.length>8)content.append(fold('Earlier receipts',table(receiptHeaders,d.receipts.slice(0,-8).reverse().map(receiptRow))));
  }
  if(d.preview&&canEdit)review(d.preview);
}
document.querySelector('#refresh').onclick=()=>run(show);
run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token)history.replaceState(null,'',location.pathname);
  csrf=(await request('/session',token?{token}:undefined)).csrf;
  allowed=(await request('/api/tools')).tools.map(t=>t.name);
  for(const [id,label] of Object.entries(pages))document.querySelector('nav').append(button(label,async()=>{page=id;await show();}));
  await show();
});

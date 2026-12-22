import {el,download} from '/shared/client.js';
const pages={account:'Account & usage',catalog:'Compare plans',plan:'Manage plan',passes:'Roaming passes',statement:'Statements & notices'};
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const wholeDollars=c=>'$'+Math.round(c/100);
const content=document.querySelector('#content'),status=document.querySelector('#status');
const pathFor=id=>id==='account'?'/':'/'+id;
function currentPage(){
  const path=location.pathname.replace(/\/$/,'')||'/';
  return Object.keys(pages).find(id=>pathFor(id)===path)||'account';
}
let page=currentPage(),csrf,version,allowed,locked=false,retry=null,navigationPending=false;
const menu=document.querySelector('#menu');
menu.onclick=()=>menu.setAttribute('aria-expanded',menu.getAttribute('aria-expanded')!=='true');
function navigate(url){
  menu.setAttribute('aria-expanded','false');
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
    el('img',{src:'/art/'+page+'.jpg',alt:'',class:'illustration'}));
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
const currentNames={global:'Unlimited Premium',family:'Unlimited Standard',basic:'Unlimited Essentials',metered:'Flexible'};
const title=s=>currentNames[s]||String(s).replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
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
    el('tbody',{},...rows.map(r=>el('tr',{},...r.map((v,i)=>el('td',{'data-label':headers[i]},v??'—')))))));
}
function pick(parent,label,values,format=title){
  const input=el('select',{'aria-label':label},...values.map(v=>el('option',{value:v},format(v))));
  parent.append(el('label',{},label,input));return input;
}
function accountView(d){
  const used=d.shared_allowance_mb-d.lines[0].domestic_remaining_mb;
  content.append(banner(el('h2',{},monthName(d.cycle)+' · '+d.plan_name+' plan'),
    el('strong',{class:'metric'},volume(used)+' used'),note('of '+volume(d.shared_allowance_mb)+' shared mobile data'),
    note('Cycle ends '+stamp(new Date(Date.parse(d.next_cycle)-1000))),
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
  const members=panel('Mobile lines');
  for(const l of d.lines){
    const line=el('article',{class:'member'},
      el('span',{class:'avatar','aria-hidden':'true'},lineName(l.id)[0]),
      el('div',{},el('h3',{},lineName(l.id)),note(l.device+' · '+l.label)),
      el('div',{},note(volume(l.hotspot_remaining_mb)+' hotspot left'),note(volume(l.roaming_remaining_mb)+' included roaming left')));
    const activity=fold('See activity for '+lineName(l.id),()=>{
      const days=new Map();
      for(const row of d.usage){
        if(row.line_id!==l.id||!row.occurred_at.startsWith(d.cycle))continue;
        const day=row.occurred_at.slice(0,10);
        days.set(day,(days.get(day)||0)+row.amount_mb);
      }
      const rows=Array.from(days,([day,mb])=>[day,volume(mb)]).sort().reverse();
      return table(['Day (UTC)','Traffic'],rows,'No activity this cycle.');
    });
    line.children[1].append(activity);
    members.append(line);
  }
  members.append(el('div',{class:'actions'},routeLink('plan','View plan'),routeLink('passes','View travel passes')));
  content.insertBefore(members,content.children[1]);
  const history=el('div',{}),cycles=[...new Set([d.cycle,...d.usage.map(u=>u.occurred_at.slice(0,7))])].sort().reverse();
  const select=pick(history,'Usage month',cycles,monthName),list=el('div',{});
  function render(){list.replaceChildren(table(['When (UTC)','Line','Activity','Traffic','Outside allowance'],d.usage.filter(u=>u.occurred_at.startsWith(select.value)).slice().reverse().map(u=>
    [stamp(u.occurred_at),lineName(u.line_id),kinds[u.kind]+(u.destination?' · '+places.of(u.destination):''),volume(u.amount_mb),volume(u.uncovered_mb||0)]),'No usage posted in this cycle.'));}
  restoreChoice(select,"usageMonth");select.onchange=render;render();history.append(list);content.append(fold('Itemized usage',history));
}
function observationsView(d){
  const box=panel('Monthly price archive');
  const choice=pick(box,'Observation month',d.months.slice().reverse(),monthName);
  const rows=el('div',{class:'archive'});
  function render(data){
    const {phones,plans,rates}=data.observations;
    const date=x=>stamp(x.observed_at).split(', ').slice(0,2).join(', ');
    rows.replaceChildren();
    if(plans){
      rows.append(el('h3',{},'Monthly service · '+date(plans)),
        table(['Plan','Three lines','High-speed data per person'],Object.entries(plans.records).map(([id,p])=>
          [p.name,money(p.cents[2])+(p.per_gb_cents?' + '+money(p.per_gb_cents)+'/GB':''),p.data_gb+' GB'])));
    }
    if(rates){
      const r=rates.records;
      const field=el('div',{}),answer=el('p',{'aria-live':'polite'});
      const place=pick(field,'International destination',r.destinations,v=>v);
      place.value='Japan';
      function showRate(){
        const cents=r.included_calls.includes(place.value)?0:r.abroad_call_cents_per_minute;
        answer.textContent=place.value+' · '+(cents?money(cents)+'/min':'Calls included')+' · Texts included';
      }
      place.onchange=showRate;showRate();
      rows.append(el('h3',{},'Roaming rates · '+date(rates)),field,answer,
        el('small',{},r.destinations.length+' published destinations. Cellular calls abroad on '+(plans?.records.global.name||'the premium plan')+' and Flexible.'));
    }
    if(phones){
      const devices=Object.entries(phones.records);
      rows.append(el('h3',{},'Phones · '+date(phones)),
        el('details',{},el('summary',{},'View '+devices.length+' phones'),
          table(['Model','List price'],devices.map(([model,cents])=>[model,cents==null?'Price unavailable':money(cents)]))));
    }
  }
  choice.value=d.selected;
  choice.onchange=()=>run(async()=>{const data=await call('catalog',{month:choice.value});render(data);remember('observedMonth',choice.value);});
  render(d);
  box.append(note('Published Google Fi facts. Historical phone listings with an unavailable price retain the published model name.'),rows);
  return box;
}
function catalogView(d,active,canEdit){
  const people=el('div',{class:'people',role:'group','aria-label':'Number of people'});
  const tiers=el('div',{class:'grid tiers'});
  const comparison=panel('Which plan is right for you?');
  const compare=el('div',{class:'comparison'});
  const choices=['first','second','third'].slice(0,d.plans.length).map((key,i)=>{
    const col=el('div',{class:'compare-plan'});
    const input=pick(col,'Compare plan '+(i+1),d.plans.map(p=>p.id));
    input.value=d.plans[i].id;restoreChoice(input,'compare-'+key);
    const values=el('div',{});
    input.onchange=()=>redraw();
    col.append(values);compare.append(col);return {input,values};
  });
  comparison.append(compare);
  let count=history.state?.people||3;
  function redraw(){
    for(const b of people.children)b.setAttribute('aria-pressed',Number(b.textContent)===count);
    const unit=count===1?'line':'lines';
    tiers.replaceChildren(...d.plans.map(p=>{
      const selected=p.id===active;
      const action=count!==3?el('small',{class:'active-plan'},'Estimate only'):
        selected?el('b',{class:'active-plan'},'Your current plan'):
        canEdit?routeLink('plan','Select this plan','?choice='+p.id):el('small',{},'Owner access required');
      if(action.tagName==='A')action.setAttribute('aria-label','Choose '+title(p.id));
      const summaries={global:'Our largest shared data pool',family:'Hotspot access for each line',basic:'Our lowest monthly price'};
      return el('article',{class:'card tier'},el('h3',{},p.name),el('small',{},summaries[p.id]),
        el('strong',{},wholeDollars(p.prices[count-1])),el('small',{},'per month for '+count+' '+unit+' · '+wholeDollars(p.prices[count-1]/count)+' per line (rounded)'),action,el('small',{},'Simulated household allowances'),
        el('ul',{},el('li',{},volume(p.domestic_mb)+' of shared mobile data'),
          el('li',{},p.hotspot_mb?volume(p.hotspot_mb)+' of hotspot data per line':'No hotspot data'),
          el('li',{},p.roaming_mb?volume(p.roaming_mb)+' of roaming per line':'Domestic service only')),
        el('details',{},el('summary',{},'See full plan details'),note('Published high-speed data: '+p.source.data_gb+' GB per person.'),note(p.id==='family'?'Google Fi includes Canada and Mexico without a separate allowance. SignalDesk allocates 500 MB per line.':p.id==='global'?'See the dated international list in Monthly price archive. SignalDesk offers roaming in six destinations.':'This household plan has domestic service only.'),note('Simulated coverage: '+coverage(p.coverage)),
          note('Your three-line monthly price is '+money(p.price)+'. Changes start next billing cycle.')));
    }));
    for(const {input,values} of choices){
      const p=d.plans.find(p=>p.id===input.value);
      values.replaceChildren(...[['Published monthly price',wholeDollars(p.prices[count-1])],['Published data per person',volume(p.source.data_gb*1000)],['Simulated shared data',volume(p.domestic_mb)],
        ['Simulated hotspot per line',volume(p.hotspot_mb)],['Simulated roaming per line',volume(p.roaming_mb)],['Simulated destinations',coverage(p.coverage)]]
        .map(([key,value])=>el('div',{},el('small',{},key),note(value))));
    }
  }
  for(let i=1;i<=6;i++)people.append(button(String(i),()=>{count=i;remember('people',i);redraw();}));
  redraw();
  content.append(el('p',{class:'cycle-info'},title(active)+' · 3 lines · Next cycle begins '+stamp(d.effective)),banner(el('h2',{},'One plan for your household'),
    el('ul',{},el('li',{},'Share high-speed data across your lines.'),
      el('li',{},'Check the published rates for your destination.'),
      el('li',{},'Use your phone as a hotspot on eligible plans.'),
      el('li',{},'Check historical device prices.'),
      el('li',{},'Switch plans at your next billing cycle.'))),
    el('h2',{class:'section-title'},'How many people are on your plan?'),people,
    el('h2',{class:'section-title'},'Select a plan'),
    el('p',{class:'plan-context'},'Compare monthly rates for any group size. Select 3 people to change your household plan.'),
    tiers,button('Compare all features',()=>{comparison.scrollIntoView({block:'start'});choices[0].input.focus({preventScroll:true});}),comparison,
    observationsView(d),
    panel('SignalDesk simulation',note('Travel passes are fictional add-ons with a separate ledger. Google Fi does not sell them.'),
      routeLink('passes','Explore roaming passes')));
}
function review(p){
  const t=p.terms,items=[];
  if(t.action.endsWith('_pass'))items.push(['Simulation','Separate from your plan statement']);
  if(!t.plan_id)items.push(['Service',({cancel_plan:'Keep current plan',buy_pass:'Schedule pass',cancel_pass:'Cancel pass',reschedule_pass:'Reschedule pass'})[t.action]]);
  if(t.plan_id)items.push(['New plan',title(t.plan_id)+' · 3 lines']);
  if(t.product_id)items.push(['Pass',title(t.product_id)]);
  if(t.line_id)items.push(['Line',lineName(t.line_id)]);
  if(t.destination)items.push(['Destination',places.of(t.destination)]);
  if(t.coverage)items.push(['Coverage',coverage(t.coverage)]);
  for(const [key,label] of [['effective','Takes effect'],['start','Starts'],['end','Ends']])if(t[key])items.push([label,stamp(t[key])]);
  if(t.replaces)items.push(['Pending change','Replaces your scheduled plan change']);
  if(t.monthly_cents!=null)items.push(['Monthly price',money(t.monthly_cents)]);
  if(t.charge_cents!=null)items.push(['Simulated charge at activation',money(t.charge_cents)]);
  content.append(panel('Review change',el('div',{class:'review'},...items.map(([key,value])=>el('div',{},el('small',{},key),el('p',{},value)))),button('Confirm change',async()=>{
    const r=await write('confirm',{preview_id:p.id});history.replaceState(null,'',pathFor(page));await show();status.textContent='Confirmed · '+names[r.terms.action]+'. See your service receipt in Statements & notices.';
  }),button('Discard preview',async()=>{await write('abandon',{preview_id:p.id});await show();status.textContent='Preview discarded.';})));
}
async function propose(args){await write('preview',args);await show();}
async function show(){
  const account=await call('account');
  const d=page==='account'?account:await call(page,page==='catalog'&&history.state?.observedMonth?{month:history.state.observedMonth}:{});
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
    if(d.scheduled_plan){
      const next=d.scheduled_plan;
      content.prepend(panel('Scheduled switch',note(title(next.plan_id)+' starts '+stamp(next.effective)),
        routeLink('plan','Review or cancel switch')));
    }
  }else if(page==='catalog')catalogView(d,account.plan_id,canEdit);
  else if(page==='plan'){
    content.append(banner(el('h2',{},d.active.name+' plan'),el('strong',{class:'metric'},money(d.active.price)+' per month'),note('SignalDesk schedules all switches at the next cycle, '+stamp(d.effective)+'. Google Fi upgrades from Standard or Essentials to Premium immediately.'),note(d.pending?'Pending change to '+title(d.pending.plan_id):'No plan change scheduled.')));
    if(canEdit&&!d.preview){const catalog=await call('catalog'),form=panel('Actions',el('h3',{},'Switch plan'));
      const choice=pick(form,'New plan',catalog.plans.filter(p=>p.id!==d.active.id).map(p=>p.id));
      const requested=new URLSearchParams(location.search).get('choice');
      if([...choice.options].some(o=>o.value===requested))choice.value=requested;
      restoreChoice(choice,'planChoice');
      form.append(button('Preview plan change',()=>propose({action:'change_plan',plan_id:choice.value})));
      if(d.pending)content.prepend(panel('Scheduled switch',
        note(title(d.pending.plan_id)+' starts '+stamp(d.pending.effective)),
        button('Preview plan cancellation',()=>propose({action:'cancel_plan',target_id:d.pending.id}))));
      content.append(form);
    }else if(!canEdit)content.append(note('Only the account owner can change the plan.'));
  }else if(page==='passes'){
    const rows=xs=>table(['Pass','Line','Destination','Starts','Ends','Data left','Status'],xs.map(p=>[title(p.product_id),lineName(p.line_id),places.of(p.destination),stamp(p.start),stamp(p.end),volume(p.remaining_mb),title(p.status)]),'No active or upcoming passes.');
    const destinations=[...new Set(d.products.flatMap(p=>p.coverage))];
    const lookup=panel('Where are you traveling?');
    lookup.classList.add('lookup');
    const country=pick(lookup,'Check coverage',destinations,v=>places.of(v));
    restoreChoice(country,'coverage');
    const result=el('p',{'aria-live':'polite'});
    lookup.append(result);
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
      const eligible=d.products.filter(p=>p.coverage.includes(country.value));
      result.textContent=places.of(country.value)+' is covered by '+eligible.map(p=>title(p.id)).join(' and ')+'.';
      offers.replaceChildren(...d.products.map(p=>el('article',{class:'card tier'},
        el('h3',{},title(p.id)+' pass'),el('strong',{},money(p.price)),
        el('small',{},'simulated charge at activation'),
        canEdit&&!d.preview&&eligible.includes(p)
          ?button('Choose '+title(p.id),()=>openEditor(p.id)):el('b',{class:'active-plan'},eligible.includes(p)?'Covered':'Outside coverage'),
        el('ul',{},el('li',{},volume(p.data_mb)+' for '+p.days+' days'),el('li',{},coverage(p.coverage)),
          el('li',{},places.of(country.value)+(eligible.includes(p)?' included':' outside coverage'))))));
    }
    country.onchange=coverageResult;
    coverageResult();
    content.append(banner(el('h2',{},'SignalDesk travel simulation'),
      el('ul',{},el('li',{},'These fictional passes are separate from Google Fi service.'),
        el('li',{},'Use your monthly roaming allowance first.'),
        el('li',{},'Activation posts to the simulation ledger only.')),routeLink('catalog','Compare plan allowances')),
      el('h2',{class:'section-title'},'International data passes'),lookup,offers);
    const past=d.passes.filter(p=>['expired','cancelled'].includes(p.status));
    content.append(panel('Active and upcoming',rows(d.passes.filter(p=>!past.includes(p)))));
    function buildOrderForm(){
      const form=panel('Schedule a travel pass');
      const l=pick(form,'Mobile line',[...lineNames.keys()],lineName),product=pick(form,'Pass product',d.products.map(x=>x.id)),dest=pick(form,'Destination',destinations,v=>places.of(v));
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
    content.append(banner(el('h2',{},'Billing activity'),note('Download a sample household plan statement by month. Simulated pass activity has a separate ledger.')));
    const ledger=panel('Monthly statement');
    if(cycles.length){
      const selected=history.state?.statementMonth??cycles[0];
      for(const m of cycles){
        const rows=d.charges.filter(c=>c.kind==='plan'&&c.at.startsWith(m)).map(c=>{
          const legacy={family:'Simply Unlimited',global:'Unlimited Plus'};
          const name=c.at<'2025-05'&&legacy[c.source]||title(c.source);
          return [stamp(c.at),name+' monthly plan',money(c.cents)];
        });
        const total=money(d.monthly_totals_cents[m]);
        const save=()=>download('signaldesk-'+m+'.txt','text/plain;charset=utf-8',[
          'SignalDesk sample household statement',monthName(m),'Date (UTC) | Service | Amount',
          ...rows.map(row=>row.join(' | ')),'Plan total '+total
        ].join('\n'));
        const month=el('details',{class:'bill','data-month':m,open:m===selected},
          el('summary',{},monthName(m),el('strong',{},total)),
          button('Download statement',save),table(['Date','Service','Amount'],rows));
        month.querySelector('summary').onclick=event=>{
          // Persist before an immediate reload. Native toggle events are queued.
          event.preventDefault();
          const opening=!month.open;
          for(const other of ledger.querySelectorAll('details[open]'))if(other!==month)other.open=false;
          month.open=opening;
          remember('statementMonth',opening?m:'');
        };
        ledger.append(month);
      }
    }else ledger.append(note('No charges on this account view.'));
    const recent=(list,headers,map,empty)=>table(headers,list.slice().reverse().slice(0,8).map(map),empty);
    const notices=['When','Notice'],receiptHeaders=['When','Service','Receipt'];
    const activityLabel=label=>/pass/i.test(label)?'Simulation · '+label:label;
    const noticeRow=n=>[stamp(n.at),activityLabel(names[n.text]||n.text)];
    const receiptRow=r=>[stamp(r.at),activityLabel(names[r.terms.action]),'SD '+r.at.slice(2,10).replaceAll('-','')+' '+r.id.split('-').at(-1).padStart(5,'0')];
    content.append(ledger);
    const simulated=d.charges.filter(c=>c.kind==='simulated_pass').reverse();
    if(simulated.length)content.append(panel('SignalDesk pass simulation',
      note('These fictional charges are excluded from plan totals and downloads.'),
      table(['Activation','Service','Simulated charge'],simulated.map(c=>
        [stamp(c.at),'Travel pass · '+lineName(c.line_id),money(c.cents)]))));
    content.append(panel('Recent notices',recent(d.notices,notices,noticeRow,'No service notices yet.')),
      panel('Service receipts',recent(d.receipts,receiptHeaders,receiptRow,'No changes to show.')));
    if(d.notices.length>8)content.append(fold('Earlier notices',table(notices,d.notices.slice(0,-8).reverse().map(noticeRow))));
    if(d.receipts.length>8)content.append(fold('Earlier receipts',table(receiptHeaders,d.receipts.slice(0,-8).reverse().map(receiptRow))));
  }
  if(d.preview&&canEdit){
    review(d.preview);
    content.lastElementChild.scrollIntoView({block:'center'});
  }
}
run(async()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token)history.replaceState(null,'',location.pathname+location.search);
  csrf=(await request('/session',token?{token}:undefined)).csrf;
  allowed=(await request('/api/tools')).tools.map(t=>t.name);
  for(const [id,label] of Object.entries(pages))document.querySelector('nav').append(routeLink(id,label));
  window.addEventListener('popstate',()=>navigate());
  await show();
});

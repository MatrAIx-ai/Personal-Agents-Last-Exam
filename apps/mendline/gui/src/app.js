import {el} from '/shared/client.js';
const root=document.querySelector('#app');
let csrf='',version,clock,items=[],jobs=[],selected=sessionStorage.getItem('mendline-job'),busy=false;
const pending=new Map();
let diagramUrls=[];
const status=el('p',{id:'status',role:'status','aria-live':'polite'},'Connecting…');
const navigation=el('div',{class:'records'}),content=el('section',{class:'detail'});
const money=costs=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(costs.reduce((sum,c)=>sum+c.amount_cents,0)/100);
const human=s=>String(s||'').replaceAll('_',' ').replaceAll('-',' ');
async function request(url,body){const r=await fetch(url,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','x-pale-csrf':csrf}:{},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw Error(data.error||'Connection failed');return data;}
async function call(name,args={}){const r=await request('/api/call',{name:'mendline.'+name,arguments:args});if(!['ok','committed'].includes(r.status)){const e=Error(r.message||human(r.status));e.business=true;throw e;}return r;}
async function action(fn){if(busy)return;busy=true;root.setAttribute('aria-busy','true');try{await fn();status.textContent='Saved. Records refreshed.';status.setAttribute('role','status');status.removeAttribute('data-error');}catch(e){status.textContent=e.message;status.setAttribute('role','alert');status.setAttribute('data-error','true');}finally{busy=false;root.setAttribute('aria-busy','false');}}
async function write(name,args){
  const key=JSON.stringify({name,args,version});
  if(!pending.has(key))pending.set(key,crypto.randomUUID());
  try{await call(name,{...args,expected_version:version,request_id:pending.get(key)});pending.delete(key);await refresh();}
  catch(e){if(e.business)pending.delete(key);throw e;}
}
function button(label,fn){return el('button',{type:'button',onclick:()=>action(fn)},label);}
function input(label,name,value='',type='text'){const node=el('input',{name,value,type,required:true,'aria-label':label});return el('label',{},label,node);}
function options(label,name,choices,value){const select=el('select',{name,'aria-label':label});for(const [v,text]of choices)select.append(el('option',{value:v,selected:v===value},text));return el('label',{},label,select);}
function form(title,fields,label,submit){const f=el('form',{},el('h3',{},title),el('div',{class:'fields'},fields),el('button',{type:'submit',class:'primary'},label));f.addEventListener('submit',e=>{e.preventDefault();action(()=>submit(Object.fromEntries(new FormData(f))));});return f;}
function section(title,...children){return el('section',{class:'people'},el('h2',{},title),...children);}
const text=s=>el('p',{},s);
function diagrams(item){
  const area=el('div',{});
  for(const a of item.attachments||[])area.append(button(a.asset_id.endsWith('-locator')?'View original-part map':'View part descriptions',async()=>{
    const r=await call('attachment.describe',{item_id:item.id,asset_id:a.asset_id});
    const bytes=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));diagramUrls.push(url);
    const picture=el('img',{src:url,alt:r.description,width:'720',height:'440'});
    picture.style.maxWidth='100%';picture.style.height='auto';
    const figure=el('figure',{},picture,el('figcaption',{},r.description));
    figure.style.margin='16px 0';area.append(figure);
  }));
  return area;
}
function render(){
  for(const url of diagramUrls)URL.revokeObjectURL(url);diagramUrls=[];
  navigation.replaceChildren(el('h2',{},'Your repairs'),...jobs.map(j=>button(`${items.find(i=>i.id===j.item_id)?.name||j.item_id} · ${human(j.status)}`,async()=>{selected=j.id;sessionStorage.setItem('mendline-job',selected);render();})));
  const intake=form('Start a repair',[options('Textile','item_id',items.map(i=>[i.id,i.name])),input('What would you like repaired?','brief')],'Create repair',async a=>{const r=await write('intake.create',a);selected=jobs.at(-1)?.id;sessionStorage.setItem('mendline-job',selected);render();});
  const j=jobs.find(j=>j.id===selected);const i=items.find(i=>i.id===j?.item_id);
  if(!j){content.replaceChildren(el('article',{class:'people'},section('Textiles',...items.map(item=>el('div',{},el('h3',{},item.name),text(`Owner: ${item.owner_ref} · Location: ${human(item.custody)}`),...item.parts.map(p=>text(`${p.description} · ${p.origin} · ${human(p.state)}`))))),intake));return;}
  const active=!['cancelled','closed','complete','in_production','production_held'].includes(j.status);
  const inventory=section('1. Item and original parts',text(i.name),text(`Owner: ${i.owner_ref} · Location: ${human(i.custody)}`),...i.parts.map(p=>text(`${p.description} · ${p.origin} · ${human(p.state)}`)));
  inventory.append(diagrams(i));
  const inbound=(i.inbound_receipts||[]).find(r=>r.service_episode===j.service_episode);
  if(inbound)inventory.append(text(`Inbound handover: ${human(inbound.mode)} · Collected: ${inbound.collected_at||'Not applicable'} · Workshop received: ${inbound.received_at||'Awaiting receipt'}`));
  const brief=section('2. Repair request',text(j.brief));
  if(active)brief.append(form('Update your request',[input('Repair request','brief',j.brief)],'Update request',a=>write('intake.update',{job_id:j.id,...a})));
  const quotes=section('3. Quotes',text('Accepting a quote creates a draft work ticket. Production requires a separate approval.'));
  for(const q of j.quotes){
    const valid=q.generation===j.quote_generation&&!q.declined&&Date.parse(q.expires_at)>Date.parse(clock);
    const card=el('section',{},el('h3',{},human(q.method)+' · '+money(q.costs)),text(`Parts: ${q.part_ids.join(', ')} · Material action: ${human(q.part_action)}`),text(`Cancellation after work starts: ${money([{amount_cents:q.cancellation_fee_cents||0}])}`),text(`Completion: ${q.completion_window.start}–${q.completion_window.end}`),text(`Expires ${q.expires_at}${valid?'':' · Unavailable'}`));
    if(active&&valid)card.append(form('Original-material instructions',[options('Removed originals','disposition',q.dispositions.map(d=>[d,human(d)]),'return')],'Accept '+human(q.method),a=>write('quote.accept',{job_id:j.id,quote_id:q.id,...a})),button('Decline '+human(q.method),()=>write('quote.decline',{job_id:j.id,quote_id:q.id})));
    card.append(text(`Measurement and pattern preparation: ${money([{amount_cents:q.preparation_fee_cents||0}])}, included in the repair total. If completed before cancellation, this amount is due in addition to the cancellation fee.`));
    if(q.remaining_work)card.append(text('This quote prices remaining work only. Previously earned work is retained separately in invoices below.'));
    for(const c of q.part_costs||[])card.append(text(`Treatment of ${c.part_id}: ${money([c])}, included in the quoted total and earned only when performed.`));
    quotes.append(card);
  }
  if(active&&j.assessment_spec_id)quotes.append(button('Request available alternatives',()=>write('quote.request',{job_id:j.id,criteria:{}})));
  const ticket=section('4. Work authorization');
  if(j.ticket){const t=j.ticket;ticket.append(text(`${human(t.method)} · ${money(t.costs)} · ${human(t.status)}`),text(`Parts: ${t.part_ids.join(', ')} · Removed originals: ${human(t.disposition)}`),text(`Ticket revision ${t.revision}. Approval applies only to this exact scope.`));
    if(active){
      if(['draft','held'].includes(t.status)){
        const quoted=j.quotes.find(q=>q.id===t.quote_id);
        if(quoted&&Date.parse(quoted.expires_at)<=Date.parse(clock))ticket.append(text('This quote has expired. Ask the workshop for a new quote before approving work.'));
        else ticket.append(button('Approve this work ticket',()=>write('ticket.approve',{job_id:j.id,ticket_revision:t.revision})));
      }
      if(['draft','held','approved'].includes(t.status)){const q=j.quotes.find(q=>q.id===t.quote_id);ticket.append(form('Change original-material instructions',[options('Disposition','disposition',q.dispositions.map(d=>[d,human(d)]),t.disposition)],'Amend ticket',a=>write('ticket.amend',{job_id:j.id,ticket_revision:t.revision,patch:a})),button('Hold work',()=>write('ticket.hold',{job_id:j.id,ticket_revision:t.revision})));}
    }
  }else ticket.append(text('No accepted quote yet.'));
  if(active)ticket.append(button(j.production_history?.length?'Cancel remaining work':'Cancel before work starts',()=>write('ticket.cancel',{job_id:j.id,...(j.ticket?{ticket_revision:j.ticket.revision}:{})})));
  for(const p of j.production_history||[])ticket.append(text(`Earlier work stopped for reassessment: ${p.stopped_at}. Original scope: ${human(p.scope.method)}. Preparation: ${p.prepared_at?'completed':'not performed'}. Its approval does not authorize the new scope.`));
  if(j.status==='in_production')ticket.append(button('Pause work in progress',()=>write('ticket.hold',{job_id:j.id,ticket_revision:j.ticket.revision})));
  if(j.status==='production_held')ticket.append(text('Work is paused. Resuming keeps the original scope and materials unchanged.'),button('Resume approved work',()=>write('ticket.approve',{job_id:j.id,ticket_revision:j.ticket.revision})));
  if(j.production?.prepared_at)ticket.append(text(`Measurement and pattern preparation completed: ${j.production.prepared_at}. Earned preparation amount: ${money([{amount_cents:j.production.scope.preparation_fee_cents||0}])}. Preparation alone does not remove or replace original material.`));
  for(const p of [...(j.production_history||[]),...(j.production?[j.production]:[])])for(const r of p.treated_parts||[])ticket.append(text(`Completed material treatment: ${r.part_id} · ${human(p.scope.method)} · ${r.at}`));
  if(['in_production','production_held'].includes(j.status))ticket.append(text(`Cancelling now retains the disclosed ${money([{amount_cents:j.production.scope.cancellation_fee_cents||0}])} fee.`),button('Cancel started work',()=>write('ticket.cancel',{job_id:j.id,ticket_revision:j.ticket.revision})));
  const returns=section('5. Custody and return',text('A booking is a plan. Collection and household receipt are separate service events.'));
  const booking=(j.returns||[])[0];
  const returnForm=(existing)=>form(existing?'Change return booking':'Arrange return',[
    input('Return address','address',existing?.address||''),input('Window start (ISO time with offset)','start',existing?.window.start||''),input('Window end (ISO time with offset)','end',existing?.window.end||'')],existing?'Update return':'Book return',a=>write(existing?'return.update':'return.book',{job_id:j.id,address:a.address,window:{start:a.start,end:a.end},...(existing?{return_id:existing.id,return_revision:existing.revision}:{})}));
  if(booking){returns.append(text(`${human(booking.status)} · ${booking.address}`),text(`${booking.window.start}–${booking.window.end}`),text(`Separate originals: ${booking.part_ids.join(', ')||'None'}`));if(booking.status==='ready')returns.append(returnForm(booking));}
  else if(['complete','cancelled'].includes(j.status))returns.append(returnForm());
  const closeout=section('6. Invoices and material claims');
  for(const o of j.obligations||[])closeout.append(text(`${human(o.kind)} · ${money(o.lines)} · ${o.kind==='repair_refund'?(o.status==='settled'?'Refund settled':'Refund authorized — awaiting settlement'):human(o.status)}`));
  const treated=i.parts.filter(p=>p.treatments?.some(t=>t.job_id===j.id));
  if(treated.length&&!(j.cases||[]).some(c=>c.status==='open'))closeout.append(form('Report missing material',[options('Original part','part_id',treated.map(p=>[p.id,p.description])),input('What is missing?','description')],'Open material claim',a=>write('case.open',{job_id:j.id,part_ids:[a.part_id],description:a.description})));
  for(const c of j.cases||[]){closeout.append(text(`Claim ${c.id} · ${c.status} · ${c.resolution?.status||'Awaiting investigation'}`),text(c.description));if(c.status==='open'&&c.resolution?.status==='confirmed')closeout.append(button('Close resolved claim',()=>write('case.close',{job_id:j.id,case_id:c.id,case_revision:c.revision})));if(c.status==='closed')closeout.append(form('Reopen this claim',[input('What is still missing?','description')],'Reopen claim',a=>write('case.open',{job_id:j.id,case_id:c.id,case_revision:c.revision,part_ids:c.part_ids,...a})));}
  for(const c of j.cases||[]){
    for(const r of c.recoveries||[])closeout.append(text(`Original-material return: ${human(r.status)} · ${r.address}`));
    if(c.status==='open'&&c.part_ids.every(id=>i.parts.some(p=>p.id===id&&p.state==='held'))&&!(c.recoveries||[]).some(r=>r.cycle===c.cycle))closeout.append(form('Return located originals',[input('Originals return address','address'),input('Originals window start','start'),input('Originals window end','end')],'Book originals return',a=>write('case.return.book',{job_id:j.id,case_id:c.id,case_revision:c.revision,address:a.address,window:{start:a.start,end:a.end}})));
  }
  if(['complete','cancelled'].includes(j.status))closeout.append(text('Close this repair after delivery, settlement and any material claims are complete.'),button('Close repair',()=>write('job.close',{job_id:j.id})));
  content.replaceChildren(el('article',{class:'people'},inventory,brief,quotes,ticket,returns,closeout,el('details',{},el('summary',{},'Service history'),...j.history.map(h=>text(`${h.at}: ${human(h.action)}`))),intake));
}
async function refresh(){items=(await call('item.list')).items;const list=await call('jobs.list');jobs=list.jobs;version=list.version;clock=list.virtual_now;render();}
root.replaceChildren(el('div',{class:'app-shell'},el('aside',{class:'sidebar'},el('h1',{},'Mendline'),text('Care for what makes it yours.'),navigation),el('main',{class:'app-main'},el('header',{class:'toolbar'},button('Refresh',refresh),button('New repair',async()=>{selected=null;render();})),status,content)));
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');const session=await request('/session',token?{token}:undefined);csrf=session.csrf;history.replaceState(null,'',location.pathname);await refresh();root.setAttribute('aria-busy','false');status.textContent='Ready. Service events are supplied separately.';}catch(e){status.textContent=e.message;status.setAttribute('role','alert');}

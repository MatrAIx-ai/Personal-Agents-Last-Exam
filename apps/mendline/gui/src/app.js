import {el} from '/shared/client.js';
const root=document.querySelector('#app');
let csrf='',version,clock,items=[],jobs=[],selected=sessionStorage.getItem('mendline-job'),busy=false;
const pending=new Map();
let route=new URL(location.href).searchParams.get('view')||'overview';
selected=new URL(location.href).searchParams.get('job')||selected;
const routeNames={repairs:'Your repairs',items:'Your textiles',intake:'Start a repair',item:'Item details',quotes:'Quotes',ticket:'Work authorization',returns:'Custody and return',invoices:'Invoices and claims',overview:'Repair overview'};
function navigate(view,job=selected){route=view;selected=job;const url=new URL(location.href);url.search='';url.searchParams.set('view',view);if(job)url.searchParams.set('job',job);history.pushState(null,'',url);clearNotice();render();window.scrollTo(0,0);}
addEventListener('popstate',()=>{const q=new URL(location.href).searchParams;route=q.get('view')||'overview';selected=q.get('job');clearNotice();render();});
const when=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value)):value?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'}).format(new Date(value))+' ET':'Not recorded';
const eastern=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function localTime(value){
  if(!value)return '';
  const t=Object.fromEntries(eastern.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
  return t.year+'-'+t.month+'-'+t.day+'T'+t.hour+':'+t.minute;
}
function wireTime(value){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'Z')))throw Error('Enter a valid date with a four-digit year.');
  const candidates=[4,5].map(hours=>new Date(Date.parse(value+'Z')+hours*3600000).toISOString()).filter(iso=>localTime(iso)===value);
  if(candidates.length!==1)throw Error('This Eastern time occurs twice or is skipped during a clock change. Choose a different time.');
  return candidates[0];
}
const unmatched=j=>j.status==='quoted'&&!j.quotes.some(q=>q.generation===j.quote_generation);
const repairStatus=j=>unmatched(j)?'No matching offers':human(j.status);

const laterJobs=j=>jobs.slice(jobs.indexOf(j)+1).filter(other=>other.item_id===j.item_id&&other.service_episode===j.service_episode);
const returnedLater=j=>['cancelled','closed'].includes(j.status)&&!j.returns?.length&&laterJobs(j).some(other=>other.returns?.some(r=>r.status==='delivered'));
function neverHandedOver(j,i){return j.status==='cancelled'&&i.custody==='household'&&!j.production&&!j.production_history?.length&&!j.returns?.length&&!i.inbound_receipts?.some(r=>r.service_episode===j.service_episode);}

let diagramUrls=[];
const status=el('p',{id:'status',role:'status','aria-live':'polite'},'Connecting…');
const navigation=el('div',{class:'records'}),content=el('section',{class:'detail'});
const money=costs=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(costs.reduce((sum,c)=>sum+c.amount_cents,0)/100);
const human=s=>String(s||'').replaceAll('_',' ').replaceAll('-',' ');
const repairReference=j=>{const m=/^(?:(.+)-)?job-(\d+)$/.exec(j.id);return 'Repair #'+(m?((m[1]?m[1].toUpperCase()+'-':'')+m[2].padStart(3,'0')):j.id);};
let sidebarQuery='',sidebarStatus='all';
const newestFirst=(a,b)=>(Date.parse(b.history[0]?.at)||0)-(Date.parse(a.history[0]?.at)||0)||b.id.localeCompare(a.id,'en',{numeric:true});
function renderRepairNavigation(){
  const search=el('input',{type:'search',value:sidebarQuery,'aria-label':'Find a repair in the sidebar',placeholder:'Find a repair'});
  const filter=options('Repair status','sidebar-status',[['all','All statuses'],['active','In progress'],['closed','Closed'],['cancelled','Cancelled']],sidebarStatus);
  const rows=el('div',{class:'record-results'}),count=el('p',{class:'record-count',role:'status','aria-live':'polite'});
  const update=()=>{
    sidebarQuery=search.value;sidebarStatus=filter.querySelector('select').value;
    const found=jobs.filter(j=>{
      const name=items.find(i=>i.id===j.item_id)?.name||j.item_id;
      return (name+' '+repairReference(j)+' '+j.id+' '+j.brief).toLowerCase().includes(sidebarQuery.trim().toLowerCase())&&
        (sidebarStatus==='all'||(sidebarStatus==='active'?!['closed','cancelled'].includes(j.status):j.status===sidebarStatus));
    }).sort(newestFirst);
    count.textContent=`${found.length} of ${jobs.length} repairs · newest first`;
    rows.replaceChildren(...found.map(j=>{
      const node=button('',async()=>{sessionStorage.setItem('mendline-job',j.id);navigate('overview',j.id);});
      node.className='record-link';node.dataset.jobId=j.id;
      if(j.id===selected)node.setAttribute('aria-current','page');
      node.append(el('strong',{},items.find(i=>i.id===j.item_id)?.name||'Textile'),el('span',{},repairReference(j)+' · '+repairStatus(j)),el('span',{},'Requested '+when(j.history[0]?.at)));
      return node;
    }));
    if(!found.length)rows.append(text('No repairs match. Clear the search or change the status.'));
  };
  search.addEventListener('input',update);filter.addEventListener('change',update);update();
  navigation.replaceChildren(el('h2',{},'Your repairs'),search,filter,count,rows);
}
function partLabel(item,id,seen=new Set()){
  const part=item.parts.find(p=>p.id===id);
  if(!part)return 'Unlisted material';
  if(seen.has(id))return 'Earlier material';
  seen.add(id);
  if(part.replaces_part_id)return 'Replacement for '+partLabel(item,part.replaces_part_id,seen).replace(/^Original /i,'');
  return part.description||'Unlabelled material';
}
function partIdentities(item,ids=item.parts.map(p=>p.id)){
  return el('details',{class:'part-identities'},el('summary',{},'Part identity references'),...ids.map(id=>{
    const p=item.parts.find(p=>p.id===id);
    return text(`${partLabel(item,id)} — reference ${id}${p?.replaces_part_id?' · replaces '+p.replaces_part_id:''}`);
  }));
}

async function request(url,body){const r=await fetch(url,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','x-pale-csrf':csrf}:{},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw Error(data.error||'Connection failed');return data;}
async function call(name,args={}){const r=await request('/api/call',{name:'mendline.'+name,arguments:args});if(!['ok','committed'].includes(r.status)){const e=Error(r.status==='invalid_bundle'&&r.message?.includes('bundle_size')?'There is no space for this photo. Remove it to send the request without a photo.':r.message||human(r.status));e.business=true;e.stale=r.status==='stale_version';throw e;}return r;}
let writes=0,submitting=null,saved=null;
function clearNotice(){status.textContent='';status.removeAttribute('data-error');status.classList.remove('feedback');}
let lastWrite=0,lastTool='',lastJob,lastPatch;
async function action(fn,form=null){
  if(busy)return;
  const before=writes;submitting=form;busy=true;root.setAttribute('aria-busy','true');
  try{
    await fn();clearNotice();
    if(writes>before)status.textContent='Saved. Records refreshed.';
    status.setAttribute('role','status');
  }catch(e){
    status.textContent=e instanceof TypeError?'Unable to reach the workshop. Check your connection and try again.':e.message;
    status.setAttribute('role','alert');status.setAttribute('data-error','true');
  }finally{
    status.classList.toggle('feedback',!!status.textContent);
    submitting=null;busy=false;root.setAttribute('aria-busy','false');
  }
}
async function write(name,args,afterRefresh){
  const key=JSON.stringify({name,args,version});
  // Once the service confirms a change, retries only need to reload the records.
  if(saved){
    if(saved.key!==key)throw Error('Your previous change was saved. Select Refresh before making another change.');
    return refresh();
  }
  const resuming=name==='ticket.approve'&&jobs.find(j=>j.id===args.job_id)?.status==='production_held';
  if(lastJob===args.job_id&&performance.now()-lastWrite<1300&&((name==='ticket.amend'&&lastTool===name&&lastPatch===JSON.stringify(args.patch))||(name==='ticket.hold'&&lastTool==='resume')))throw Error('The previous change was just saved. Check the ticket before changing it again.');
  if(!pending.has(key))pending.set(key,crypto.randomUUID());
  let result;
  try{result=await call(name,{...args,expected_version:version,request_id:pending.get(key)});}
  catch(e){
    if(e.business)pending.delete(key);
    if(e.stale){
      submitting=null;await refresh();
      throw Error('The workshop updated these records. Your change was not saved. Review the refreshed details and try again.');
    }
    throw e;
  }
  lastWrite=performance.now();lastTool=resuming?'resume':name;lastJob=args.job_id;lastPatch=JSON.stringify(args.patch);
  saved={key,form:submitting,finish:()=>afterRefresh?.(result)};
  await refresh();
}
function button(label,fn){return el('button',{type:'button',onclick:()=>action(fn)},label);}
function input(label,name,value='',type='text'){const node=el('input',{name,value,type,required:true,'aria-label':label});return el('label',{},label,node);}
function options(label,name,choices,value){const select=el('select',{name,'aria-label':label});for(const [v,text]of choices)select.append(el('option',{value:v,selected:v===value},text));return el('label',{},label,select);}
function form(title,fields,label,submit){const f=el('form',{},el('h3',{},title),el('div',{class:'fields'},fields),el('button',{type:'submit',class:'primary'},label));f.addEventListener('submit',e=>{e.preventDefault();action(()=>submit(Object.fromEntries(new FormData(f))),f);});return f;}
function section(title,...children){return el('section',{class:'people'},el('h2',{},title),...children);}
const text=s=>el('p',{},s);
function facts(entries){return el('dl',{class:'scope-facts'},...entries.map(([label,value])=>el('div',{},el('dt',{},label),el('dd',{},value))));}
function priceTable(costs,caption='Quoted price breakdown',totalLabel='Quoted total'){return el('table',{class:'price-breakdown'},el('caption',{},caption),el('thead',{},el('tr',{},el('th',{scope:'col'},'Included charge'),el('th',{scope:'col'},'Amount'))),el('tbody',{},...costs.map(c=>el('tr',{},el('td',{},c.label),el('td',{},money([c]))))),el('tfoot',{},el('tr',{},el('th',{scope:'row'},totalLabel),el('td',{},money(costs)))));}
function receiptCard(receipt,title,partNames){
 const card=el('section',{class:'receipt-card','data-receipt-id':receipt.id},el('header',{class:'quote-heading'},el('span',{class:'badge'},human(receipt.status)),el('h3',{},title)),facts([
  ['Destination',receipt.address],['Booked window',when(receipt.window.start)+' – '+when(receipt.window.end)],
  ['Booking recorded',when(receipt.created_at)],['Actual collection',receipt.collected_at?when(receipt.collected_at):'Not recorded'],
  ['Actual household delivery',receipt.delivered_at?when(receipt.delivered_at):'Not recorded'],
  ['Separate original materials',receipt.status==='scheduled'?'Inventory will be confirmed at collection':partNames(receipt.part_ids||[])||'None recorded']
 ]));
 if(receipt.missing_part_ids?.length)card.append(el('p',{class:'receipt-exception'},'Missing at this delivery: '+partNames(receipt.missing_part_ids)+'. Later recovery is recorded separately in material claims.'));
 card.append(el('details',{},el('summary',{},'Receipt reference'),text(receipt.id)));
 return card;
}
function quoteState(job,quote,available){
 if((job.production_history||[]).some(p=>p.quote_id===quote.id))return 'Earlier work — superseded';
 if(job.production?.quote_id===quote.id)return job.production.completed_at?'Used for completed work':'Work started';
 if(quote.declined)return 'Declined';
 if(job.ticket?.quote_id===quote.id)return job.ticket.status==='approved'?'Accepted · ticket approved':'Accepted · '+human(job.ticket.status)+' ticket';
 if(quote.generation!==job.quote_generation)return 'Superseded offer';
 if(available)return 'Available for acceptance';
 return Date.parse(quote.expires_at)<=Date.parse(clock)?'Expired offer':'Historical offer';
}

function itemPictures(item,job){
  const area=el('div',{class:'item-media'});
  const images=[...(item.attachments||[])];
  if(images.some(a=>a.description.startsWith('Textile reference · ')))area.append(text('Reference photos show comparable pieces. See the request for the condition of your own textile.'));
  if(job?.damage_asset_id)images.unshift({asset_id:job.damage_asset_id,submitted:true});
  for(const a of images){
    let figure;
    const show=async()=>{
      if(figure)return;
      const r=await call('attachment.describe',{item_id:item.id,asset_id:a.asset_id});
      if(!area.isConnected)return;
      const bytes=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:r.mime_type}));diagramUrls.push(url);
      const caption=a.submitted?'Damage photo · '+repairReference(job):r.description;
      const picture=el('img',{src:url,alt:caption,width:'720','data-view':a.submitted?'submitted':a.asset_id.endsWith('-photo')?'textile':'detail'});
      figure=el('figure',{},picture,el('figcaption',{},caption));area.append(figure);
    };
    if(a.submitted||a.asset_id.endsWith('-photo'))queueMicrotask(()=>show().catch(e=>{if(area.isConnected)area.append(text('Image unavailable. '+e.message));}));
    else {area.restoreDetail=()=>show().catch(()=>area.append(text('Detail photo unavailable.')));area.append(button('View detail photo',show));}
  }
  return area;
}
function requestEditForm(job,item){
  const saved=job.requirements||{};
  const change=el('input',{type:'checkbox','aria-label':'Change saved quote conditions'});
  const budget=el('input',{name:'edit_budget',type:'number',min:'0',max:'1000000',step:'0.01',value:saved.max_total_cents===undefined?'':(saved.max_total_cents/100).toFixed(2),'aria-label':'Revised maximum total (USD, optional)'});
  const disposition=options('Revised removed material condition','edit_disposition',[['','No quote filter'],['return','Return removed material'],['hold','Hold removed material'],['discard','Allow disposal of removed material']],saved.disposition||'');
  const parts=el('select',{multiple:true,size:4,'aria-label':'Revised exact repair parts (optional)'});
  for(const p of item.parts.filter(p=>p.state==='attached'||saved.part_ids?.includes(p.id)))parts.append(el('option',{value:p.id,selected:saved.part_ids?.includes(p.id)||false},partLabel(item,p.id)));
  const scope=el('fieldset',{disabled:true,hidden:true},el('legend',{},'Revised quote conditions'),el('label',{},'Revised maximum total (USD, optional)',budget),disposition,el('label',{},'Revised exact repair parts (optional)',parts),text('Blank price, no quote filter, or no selected parts removes that condition. These choices do not authorize work or disposal.'));
  if(saved.method)scope.append(text('The saved repair method remains '+human(saved.method)+'.'));
  change.addEventListener('change',()=>{scope.disabled=!change.checked;scope.hidden=!change.checked;});
  return form('Update your request',[el('label',{},'Repair request',el('textarea',{name:'brief',required:true,rows:5,'aria-label':'Repair request'},job.brief)),text('Saving a revised request supersedes earlier offers and clears any work approval. Request a new offer and review its ticket before work can start.'),el('label',{class:'quote-conditions-toggle'},change,'Change saved quote conditions'),scope],'Update request',async a=>{
    const requirements={...saved};
    if(change.checked){
      delete requirements.max_total_cents;delete requirements.disposition;delete requirements.part_ids;
      if(a.edit_budget){
        if(!/^\d+(\.\d{1,2})?$/.test(a.edit_budget))throw Error('Use a dollar amount with at most two decimal places.');
        const [whole,fraction='']=a.edit_budget.split('.');requirements.max_total_cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
      }
      if(a.edit_disposition)requirements.disposition=a.edit_disposition;
      const chosen=[...parts.selectedOptions].map(o=>o.value);if(chosen.length)requirements.part_ids=chosen;
    }
    await write('intake.update',{job_id:job.id,brief:a.brief,requirements});
  });
}
// Re-encode the selected frame before transfer. No source path, original
// filename, location metadata or full-size file leaves the browser.
async function prepareDamage(file){
  if(!['image/png','image/jpeg'].includes(file.type)||!file.size||file.size>12*1024*1024)
    throw Error('Choose a JPEG or PNG up to 12 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>null);
  if(!bitmap)throw Error('This image cannot be opened. Choose a different JPEG or PNG.');
  try{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
    for(const side of [960,720,540,400,300,220,160]){
      const scale=Math.min(1,side/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [0.84,0.66]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        if(!blob||blob.size>12288)continue;
        const bytes=await blob.arrayBuffer();
        const digest=await crypto.subtle.digest('SHA-256',bytes);
        const sha256=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
        return {blob,transfer:{sha256,base64:btoa(String.fromCharCode(...new Uint8Array(bytes)))}};
      }
    }
    throw Error('Try a closer view of the damage.');
  }finally{bitmap.close();}
}
function damagePicker(){
  const upload=el('input',{type:'file',accept:'image/jpeg,image/png','aria-label':'Damage photo (optional)'});
  const preview=el('div',{class:'damage-preview','aria-live':'polite'});
  const remove=el('button',{type:'button',hidden:true},'Remove photo');
  let photo=null,url,serial=0;
  function clear(){
    serial++;photo=null;
    if(url)URL.revokeObjectURL(url);
    url=null;preview.replaceChildren();remove.hidden=true;
    upload.setCustomValidity('');
  }
  remove.addEventListener('click',()=>{clear();upload.value='';upload.focus();});
  upload.addEventListener('change',async()=>{
    clear();
    const file=upload.files[0],current=serial;
    if(!file)return;
    remove.hidden=false;
    upload.setCustomValidity('Please wait for the preview.');
    preview.textContent='Preparing preview…';
    try{
      const result=await prepareDamage(file);
      if(current!==serial)return;
      photo=result.transfer;
      url=URL.createObjectURL(result.blob);
      preview.replaceChildren(el('img',{src:url,alt:'Damage photo preview'}),text('This compressed copy will be saved with this request.'));
      upload.setCustomValidity('');
    }catch(e){
      if(current!==serial)return;
      preview.textContent=e.message;
      upload.setCustomValidity(e.message);
    }
  });
  return {node:el('div',{class:'damage-picker'},el('label',{},'Damage photo (optional)',upload),
    text('Choose one JPEG or PNG up to 12 MB. Check that the damage is clear in the preview.'),preview,remove),
    value:()=>photo};
}
let intakeDraft=null;
function intakeForm(showEvidence=true){
  if(intakeDraft&&intakeDraft.elements.item_id?.options.length){intakeDraft.sync();return intakeDraft;}
  const damagePhoto=damagePicker();
  const textile=options('Textile','item_id',items.map(i=>[i.id,i.name]));
  const mode=options('Request type','request_type',[['assessment','Assessment only'],['scoped','Quote within my conditions']],'assessment');
  const damage=el('textarea',{name:'brief',required:true,rows:4,'aria-label':'What would you like repaired?',placeholder:'Describe the damage, where it is, and how you use this textile.'});
  const retention=el('textarea',{name:'material_notes',rows:3,'aria-label':'Material or fit requirements (optional)',placeholder:'For example, keep an original patch, preserve a fit measurement, or return removed fabric.'});
  const budget=el('input',{name:'budget',type:'number',min:'0',max:'1000000',step:'0.01','aria-label':'Maximum quoted total (USD, optional)'});
  const disposition=options('Removed material condition','disposition',[['','No quote filter'],['return','Return removed material'],['hold','Hold removed material'],['discard','Allow disposal of removed material']],'');
  const parts=el('select',{name:'part_ids',multiple:true,size:4,'aria-label':'Exact repair parts (optional)'});
  const preview=el('div',{class:'intake-preview'}),owner=el('div',{class:'intake-facts'},el('div',{class:'intake-row'},textile,mode)),scope=el('fieldset',{class:'intake-scope'},el('legend',{},'Quote conditions'),text('These conditions filter the workshop’s offers. They do not authorize work, disposal or payment.'),el('div',{class:'intake-row'},el('label',{},'Maximum quoted total (USD, optional)',budget),disposition),el('label',{},'Exact repair parts (optional)',parts),text('Leave parts unselected to request an assessment of the textile. Selecting parts requires an exact matching quote; it does not add other parts automatically.'));
  const f=el('form',{class:'intake-form'},el('fieldset',{},el('legend',{},'Textile and request'),owner),el('fieldset',{},el('legend',{},'Damage and material preferences'),el('label',{},'What would you like repaired?',damage),el('label',{},'Material or fit requirements (optional)',retention),damagePhoto.node),scope,el('section',{class:'intake-evidence'},el('h3',{},'Saved item pictures and identity'),text('Check the saved material notes and reference views for this textile.'),preview),text('Submitting creates a request for review. A quote and separate current work-ticket approval are still required before production.'),el('button',{type:'submit',class:'primary'},'Create repair'));
  if(!showEvidence)f.querySelector('.intake-evidence').remove();
  const updateItem=()=>{
    const item=items.find(i=>i.id===textile.querySelector('select').value);if(!item)return;
    parts.replaceChildren(...item.parts.filter(p=>p.state==='attached').map(p=>el('option',{value:p.id},partLabel(item,p.id))));
    const fact=(name,value)=>el('div',{class:'saved-field'},el('span',{},name),el('strong',{},value));
    const history=jobs.filter(j=>j.item_id===item.id);
    const open=history.filter(j=>!['closed','cancelled'].includes(j.status));
    while(owner.childElementCount>1)owner.lastElementChild.remove();
    owner.append(
      el('div',{class:'intake-row'},fact('Owner',item.owner_kind==='organization'?'Rental organization':'Your household'),fact('Current location',human(item.custody))),
      el('div',{class:'intake-row'},fact('Attached parts',String(item.parts.filter(p=>p.state==='attached').length)),fact('Open repair requests',open.length?open.map(repairReference).join(', '):'None'))
    );
    if(showEvidence)preview.replaceChildren(partIdentities(item),itemPictures(item));
  };
  const updateMode=()=>{scope.disabled=mode.querySelector('select').value!=='scoped';scope.hidden=scope.disabled;};
  textile.addEventListener('change',updateItem);mode.addEventListener('change',updateMode);updateItem();updateMode();
  f.addEventListener('submit',e=>{e.preventDefault();action(async()=>{
    const a=Object.fromEntries(new FormData(f)),requirements={};
    if(!a.brief.trim())throw Error('Describe the repair before sending your request.');
    if(a.request_type==='scoped'){
      if(a.budget){if(!/^\d+(\.\d{1,2})?$/.test(a.budget))throw Error('Use a dollar amount with at most two decimal places.');const [whole,fraction='']=a.budget.split('.');requirements.max_total_cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));}
      if(a.disposition)requirements.disposition=a.disposition;
      const chosen=[...parts.selectedOptions].map(o=>o.value);if(chosen.length)requirements.part_ids=chosen;
    }
    const brief=(a.request_type==='scoped'?'Scoped quote request':'Assessment only')+' — no work authorized.\n'+a.brief+(a.material_notes?.trim()?'\nMaterial or fit requirements: '+a.material_notes.trim():'');
    const photo=damagePhoto.value();
    await write('intake.create',{item_id:a.item_id,brief,requirements,...(photo?{damage_photo:photo}:{})},result=>{
      damagePhoto.node.querySelector('button').click();intakeDraft=null;selected=result.job.id;
      sessionStorage.setItem('mendline-job',selected);navigate('overview',selected);
    });
  });});
  f.sync=()=>{
    const chosen=new Set([...parts.selectedOptions].map(o=>o.value));
    updateItem();for(const option of parts.options)option.selected=chosen.has(option.value);
  };
  intakeDraft=f;
  return f;
}

// The same item may have many visits. Fetch its illustration once per list,
// and only when a row becomes visible.
let previews;
function repairList(){
  const cache=new Map();
  const observer=previews=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!target.isConnected||observer!==previews)continue;
      observer.unobserve(target);
      const id=target.dataset.item;
      if(!cache.has(id))cache.set(id,call('attachment.describe',{item_id:id,asset_id:target.dataset.asset}).then(r=>{
        const data=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0));
        return URL.createObjectURL(new Blob([data],{type:r.mime_type}));
      }));
      cache.get(id).then(url=>{
        if(observer!==previews){URL.revokeObjectURL(url);return;}
        if(!diagramUrls.includes(url))diagramUrls.push(url);
        if(target.isConnected)target.src=url;
      }).catch(()=>{target.alt='Image unavailable';});
    }
  });
  function row(j){
    const item=items.find(i=>i.id===j.item_id);
    const photo=item.attachments?.find(a=>a.asset_id.endsWith('-photo'));
    const preview=el('img',{alt:'',width:58,height:46,'data-item':item.id,'data-asset':photo?.asset_id});
    if(photo)previews.observe(preview);
    return el('tr',{class:'repair-card'},
      el('td',{},repairReference(j)),el('td',{},when(j.history[0].at)),
      el('td',{},el('div',{class:'repair-subject'},photo?preview:null,el('div',{},el('strong',{},item.name),el('p',{},j.brief)))),
      el('td',{},el('span',{class:'badge','data-state':j.status},repairStatus(j))),
      el('td',{},button('Open repair',async()=>navigate('overview',j.id))));
  }
    const search=el('input',{type:'search','aria-label':'Search repairs',placeholder:'Search textile or repair request'});
    const filter=options('Status','status',[['all','All repairs'],['active','In progress'],['closed','Closed'],['cancelled','Cancelled']],'all');
    const sort=options('Sort','sort',[['newest','Newest first'],['oldest','Oldest first'],['name','Textile name']],'newest');
    const rows=el('tbody',{});
    const saved=history.state?.repairs;
    if(saved){search.value=saved.query;filter.querySelector('select').value=saved.status;sort.querySelector('select').value=saved.sort;}
    const update=()=>{
      history.replaceState({repairs:{query:search.value,status:filter.querySelector('select').value,sort:sort.querySelector('select').value}},'');
      let found=jobs.filter(j=>{const name=items.find(i=>i.id===j.item_id)?.name||'';const value=filter.querySelector('select').value;return (name+' '+repairReference(j)+' '+j.id+' '+j.brief).toLowerCase().includes(search.value.trim().toLowerCase())&&(value==='all'||(value==='active'?!['closed','cancelled'].includes(j.status):j.status===value));});
      found.sort((a,b)=>sort.querySelector('select').value==='name'?(items.find(i=>i.id===a.item_id)?.name||'').localeCompare(items.find(i=>i.id===b.item_id)?.name||''):newestFirst(a,b)*(sort.querySelector('select').value==='oldest'?-1:1));
      previews.disconnect();
      rows.replaceChildren(...found.map(row));
      if(!found.length)rows.append(el('tr',{},el('td',{colspan:5},'No repairs match these filters.')));
      for(const tile of summary.children)tile.setAttribute('aria-pressed',String(tile.dataset.value===filter.querySelector('select').value));
    };
    const summary=el('div',{class:'repair-totals'});
    for(const [value,label] of [['closed','Closed'],['active','In progress'],['cancelled','Cancelled']]){
      const count=jobs.filter(j=>value==='active'?!['closed','cancelled'].includes(j.status):j.status===value).length;
      summary.append(el('button',{type:'button','data-value':value,onclick:()=>{
        const field=filter.querySelector('select');
        field.value=field.value===value?'all':value;
        update();
      }},label,el('strong',{},String(count))));
    }
    search.addEventListener('input',update);filter.addEventListener('change',update);sort.addEventListener('change',update);update();
    content.replaceChildren(el('h2',{},'Your repairs'),summary,
      el('div',{class:'list-controls'},search,filter,sort),
      el('table',{class:'repair-list','aria-label':'Repair requests'},
      el('thead',{},el('tr',{},...['Repair','Requested','Textile and issue','Status','Details'].map(name=>el('th',{scope:'col'},name)))),rows));
}
const hubPages={
  requests:['Requests','item','View request'],
  estimates:['Your quotes','quotes','Review quotes'],
  appointments:['Return appointments','returns','View return'],
  billing:['Your invoices','invoices','View invoice']
};
function accountPage(view){
  const [heading,destination,label]=hubPages[view];
  const groups=new Map();
  const add=(group,j,title,detail,total,time,target=destination)=>{
    if(!groups.has(group))groups.set(group,[]);
    const item=items.find(i=>i.id===j.item_id);
    const card=el('button',{type:'button',class:'account-card',onclick:()=>navigate(target,j.id)},
      el('strong',{},title),el('span',{},item.name+' · '+repairReference(j)),el('span',{},detail),
      el('span',{class:'account-action'},label,total?el('b',{},total):null));
    groups.get(group).push({card,time:Date.parse(time)});
  };
  for(const j of jobs.slice().sort(newestFirst)){
    if(view==='requests')add(['closed','cancelled'].includes(j.status)?'Past requests':'Open requests',j,repairStatus(j),j.brief,null,j.history[0].at);
    if(view==='estimates'){
      for(const q of j.quotes.filter(q=>q.generation===j.quote_generation)){
        const live=!['cancelled','closed','complete','in_production','production_held'].includes(j.status)&&j.ticket?.quote_id!==q.id&&!q.declined&&Date.parse(q.expires_at)>Date.parse(clock);
        const accepted=j.history.some(h=>h.action==='quote_accepted'&&h.quote_id===q.id);
        const state=live?'Awaiting response':accepted?'Accepted previously':'Other quotes';
        add(state,j,human(q.method),live?'Respond by '+when(q.expires_at):quoteState(j,q,false),money(q.costs),q.expires_at);
      }
      if(unmatched(j))add('No matching offers',j,'Review your conditions','No offer meets the current request.',null,j.updated_at);
    }
    if(view==='appointments')for(const r of [...(j.returns||[]),...(j.cases||[]).flatMap(c=>c.recoveries||[])]){
      const active=['scheduled','ready'].includes(r.status);
      const group=active?(Date.parse(r.window.end)<Date.parse(clock)?'Needs attention':'Upcoming'):r.status==='collected'?'On the way':'Past appointments';
      add(group,j,when(r.window.start)+' – '+when(r.window.end),human(r.status)+' · '+r.address,null,r.window.start,j.returns?.includes(r)?'returns':'invoices');
    }
    if(view==='billing')for(const o of j.obligations||[]){
      const refund=o.kind==='repair_refund';
      add(o.status==='settled'?'Settled':refund?'Pending refunds':'Outstanding',j,human(o.kind),when(o.created_at)+' · '+human(o.status),money(o.lines),o.created_at);
    }
  }
  const wrap=el('div',{class:'account-feed'},el('h2',{},heading));
  if(view==='requests')wrap.append(button('+ New request',async()=>navigate('intake',null)));
  if(!groups.size)wrap.append(text('There are no '+heading.toLowerCase().replace(/^your /,'')+' yet.'));
  const priority=['Needs attention','Awaiting response','Outstanding','Upcoming','Open requests','Pending refunds','On the way','No matching offers'];
  const rank=k=>priority.includes(k)?priority.indexOf(k):priority.length;
  for(const [group,entries] of [...groups].sort(([a],[b])=>rank(a)-rank(b))){
    entries.sort((a,b)=>(group==='Upcoming'||group==='Awaiting response'?1:-1)*(a.time-b.time));
    wrap.append(el('h3',{},group),...entries.map(e=>e.card));
  }
  content.replaceChildren(wrap);
}

function draw(){
  navigation.classList.remove('expanded');
  toggleRecords.setAttribute('aria-expanded','false');
  for(const url of diagramUrls)URL.revokeObjectURL(url);diagramUrls=[];
  root.classList.toggle('request-page',route==='intake');
  renderRepairNavigation();
  const intake=route==='intake'||!jobs.some(j=>j.id===selected)?intakeForm(true):null;
  root.classList.toggle('list-page',route==='repairs');
  root.classList.toggle('hub-page',!!hubPages[route]);
  for(const node of root.querySelectorAll('[data-hub]'))node.setAttribute('aria-current',node.dataset.hub===route?'page':'false');
  previews?.disconnect();previews=null;
  if(route==='repairs')return repairList();
  if(hubPages[route])return accountPage(route);
  if(route==='intake'){content.replaceChildren(el('h2',{},'Request a repair quote'),text('Choose one saved textile. Check its current location and any open requests before describing the damage.'),intake);return;}
  if(route==='items'){content.replaceChildren(el('h2',{},'Your textiles'),el('div',{class:'textile-grid'},...items.map(item=>section(item.name,text(human(item.custody)),...item.parts.map(p=>text(partLabel(item,p.id))),partIdentities(item),itemPictures(item)))));return;}
  const j=jobs.find(j=>j.id===selected);const i=items.find(i=>i.id===j?.item_id);

  if(!j&&selected&&new URL(location.href).searchParams.has("job")){content.replaceChildren(section('Repair not found',text('This repair does not exist in your account.'),button('View all repairs',async()=>navigate('repairs',null))));return;}
  if(!j){content.replaceChildren(el('article',{class:'people'},section('Textiles',...items.map(item=>el('div',{},el('h3',{},item.name),text(`Owner: ${item.owner_kind==='organization'?'Rental organization':'Your household'} · Location: ${human(item.custody)}`),...item.parts.map(p=>text(`${partLabel(item,p.id)} · ${human(p.origin)} · ${human(p.state)}`))))),intake));return;}
  const partNames=ids=>ids.map(id=>partLabel(i,id)).join(', ');
  const active=!['cancelled','closed','complete','in_production','production_held'].includes(j.status);
  const inventory=section('Item and original parts',text(i.name),text(`Owner: ${i.owner_kind==='organization'?'Rental organization':'Your household'} · Location: ${human(i.custody)}`),...i.parts.map(p=>text(`${partLabel(i,p.id)} · ${human(p.origin)} · ${human(p.state)}`)));
  inventory.append(partIdentities(i));if(['item','record'].includes(route))inventory.append(itemPictures(i,j));
  const inbound=(i.inbound_receipts||[]).find(r=>r.service_episode===j.service_episode);
  if(inbound)inventory.append(text(`Inbound handover: ${human(inbound.mode)} · Collected: ${inbound.collected_at?when(inbound.collected_at):'Not applicable'} · Workshop received: ${inbound.received_at?when(inbound.received_at):'Awaiting receipt'}`));
  const brief=section('Repair request',text(j.brief));
  if(Object.keys(j.requirements||{}).length)brief.append(section('Saved quote conditions',text(j.requirements.max_total_cents!==undefined?'Maximum quoted total: '+money([{amount_cents:j.requirements.max_total_cents}]):'No price filter'),text(j.requirements.part_ids?'Exact repair parts: '+partNames(j.requirements.part_ids):'No exact-part filter'),text(j.requirements.disposition?'Removed material: '+human(j.requirements.disposition):'No removed-material filter')));
  if(active)brief.append(requestEditForm(j,i));
  const quotes=section('Quotes',text('Accepting a quote creates a draft work ticket. Production requires a separate approval.'));
  if(unmatched(j))quotes.append(text('No offers meet your saved quote conditions. Review your maximum total, parts and material preferences.'),button('Change quote conditions',async()=>{
    navigate('item',j.id);
    const edit=content.querySelector('[aria-label="Change saved quote conditions"]');
    if(!edit.checked)edit.click();
    content.querySelector('[name="edit_budget"]').focus();
  }));
  const quoteGrid=el('div',{class:'quote-grid'});quotes.append(quoteGrid);
  for(const q of j.quotes){
    const valid=q.generation===j.quote_generation&&!q.declined&&Date.parse(q.expires_at)>Date.parse(clock);
    const card=el('section',{class:'quote-card','data-quote-id':q.id},el('header',{class:'quote-heading'},el('span',{class:'badge'},quoteState(j,q,active&&valid)),el('h3',{},human(q.method)),el('strong',{class:'quote-total'},money(q.costs)),text(`Offer ${j.quotes.indexOf(q)+1} · Assessment version ${q.generation}`)),facts([
      ['Repair parts',partNames(q.part_ids)],['Material treatment',human(q.part_action)],
      ['Estimated completion',`${when(q.completion_window.start)} – ${when(q.completion_window.end)}`],
      ['Acceptance deadline',when(q.expires_at)]
    ]),priceTable(q.costs),text(`Cancellation after work starts: ${money([{amount_cents:q.cancellation_fee_cents||0}])}`));
    const accepted=j.history.filter(h=>h.action==='quote_accepted'&&h.quote_id===q.id).at(-1);
    if(accepted)card.append(text('Last accepted '+when(accepted.at)+'. Quote acceptance alone does not authorize production.'));
    if(!valid)card.append(text('This offer is unavailable for new acceptance. Any earlier acceptance and work remain in the repair history.'));
    if(active&&valid)card.append(form('Original-material instructions',[options('Removed originals','disposition',q.dispositions.map(d=>[d,human(d)]),j.requirements?.disposition||'return')],'Accept '+human(q.method),a=>write('quote.accept',{job_id:j.id,quote_id:q.id,...a})),button('Decline '+human(q.method),()=>write('quote.decline',{job_id:j.id,quote_id:q.id})));
    card.append(text(`Measurement and pattern preparation: ${money([{amount_cents:q.preparation_fee_cents||0}])}, included in the repair total. If completed before cancellation, this amount is due in addition to the cancellation fee.`));
    if(q.remaining_work)card.append(text('This quote prices remaining work only. Previously earned work is retained separately in invoices below.'));
    card.append(partIdentities(i,q.part_ids));
    for(const c of q.part_costs||[])card.append(text(`Treatment of ${partNames([c.part_id])}: ${money([c])}, included in the quoted total and earned only when performed.`));
    quoteGrid.append(card);
  }
  if(active&&j.assessment_spec_id&&(!j.quotes.length||j.quotes.some(q=>q.assessment_spec_id===j.assessment_spec_id&&Date.parse(q.expires_at)>Date.parse(clock))))quotes.append(button('Request available alternatives',()=>write('quote.request',{job_id:j.id,criteria:{}})));
  const ticket=section('Work authorization');
  if(j.ticket){const t=j.ticket;ticket.append(el('div',{class:'ticket-summary'},el('header',{class:'quote-heading'},el('span',{class:'badge'},human(t.status)),el('h3',{},human(t.method)),el('strong',{class:'quote-total'},money(t.costs))),facts([['Repair parts',partNames(t.part_ids)],['Material treatment',human(t.part_action)],['Removed originals',human(t.disposition)],['Work-ticket version',String(t.revision)],['Approval',t.approval?'Approved '+when(t.approval.at):'No approval recorded for this version']])),partIdentities(i,t.part_ids),text(`Ticket revision ${t.revision}. Approval applies only to this exact scope.`));
    if(active){
      const liveTicket=j.quotes.some(q=>q.id===t.quote_id&&q.generation===j.quote_generation&&!q.declined&&Date.parse(q.expires_at)>Date.parse(clock));
      if(liveTicket&&t.provider_ticket_spec_id){const accepted=j.quotes.find(q=>q.id===t.quote_id);ticket.append(text('The workshop has issued a production draft. Review the listed parts before authorizing this version.'),text('Accepted quote parts: '+partNames(accepted.part_ids)),button('Use accepted quote parts',()=>write('ticket.amend',{job_id:j.id,ticket_revision:t.revision,patch:{part_ids:accepted.part_ids}})));}
      if(['draft','held'].includes(t.status)){
        const quoted=j.quotes.find(q=>q.id===t.quote_id);
        if(quoted&&Date.parse(quoted.expires_at)<=Date.parse(clock))ticket.append(text('This quote has expired. Ask the workshop for a new quote before approving work.'));
        else ticket.append(button('Approve this work ticket',()=>write('ticket.approve',{job_id:j.id,ticket_revision:t.revision})));
      }
      if(liveTicket&&['draft','held','approved'].includes(t.status)){const q=j.quotes.find(q=>q.id===t.quote_id);ticket.append(form('Change original-material instructions',[options('Disposition','disposition',q.dispositions.map(d=>[d,human(d)]),t.disposition)],'Amend ticket',a=>write('ticket.amend',{job_id:j.id,ticket_revision:t.revision,patch:a})),t.status==='held'?null:button('Hold work',()=>write('ticket.hold',{job_id:j.id,ticket_revision:t.revision})));}
    }
  }else ticket.append(text('No accepted quote yet.'));
  if(active)ticket.append(button(j.production_history?.length?'Cancel remaining work':'Cancel before work starts',()=>write('ticket.cancel',{job_id:j.id,...(j.ticket?{ticket_revision:j.ticket.revision}:{})})));
  for(const p of j.production_history||[])ticket.append(text(`Earlier work stopped for reassessment: ${when(p.stopped_at)}. Original scope: ${human(p.scope.method)}. Preparation: ${p.prepared_at?'completed':'not performed'}. Its approval does not authorize the new scope.`));
  if(j.status==='in_production')ticket.append(button('Pause work in progress',()=>write('ticket.hold',{job_id:j.id,ticket_revision:j.ticket.revision})));
  if(j.status==='production_held')ticket.append(text('Work is paused. Resuming keeps the original scope and materials unchanged.'),button('Resume approved work',()=>write('ticket.approve',{job_id:j.id,ticket_revision:j.ticket.revision})));
  if(j.production?.prepared_at)ticket.append(text(`Measurement and pattern preparation completed: ${when(j.production.prepared_at)}. Earned preparation amount: ${money([{amount_cents:j.production.scope.preparation_fee_cents||0}])}. Preparation alone does not remove or replace original material.`));
  for(const p of [...(j.production_history||[]),...(j.production?[j.production]:[])])for(const r of p.treated_parts||[])ticket.append(text(`Completed material treatment: ${partNames([r.part_id])} · ${human(p.scope.method)} · ${when(r.at)}`));
  if(['in_production','production_held'].includes(j.status))ticket.append(text(`Cancelling now retains the disclosed ${money([{amount_cents:j.production.scope.cancellation_fee_cents||0}])} fee.`),button('Cancel started work',()=>write('ticket.cancel',{job_id:j.id,ticket_revision:j.ticket.revision})));
  const returns=section('Custody and return',text('Track pickup, delivery and the return of your original materials.'));
  const booking=(j.returns||[])[0];
  const returnForm=(existing)=>form(existing?'Change return booking':'Arrange return',[
    input('Return address','address',existing?.address||''),input('Window start (ET)','start',localTime(existing?.window.start),'datetime-local'),input('Window end (ET)','end',localTime(existing?.window.end),'datetime-local')],existing?'Update return':'Book return',a=>write(existing?'return.update':'return.book',{job_id:j.id,address:a.address,window:{start:wireTime(a.start),end:wireTime(a.end)},...(existing?{return_id:existing.id,return_revision:existing.revision}:{})}));
  if(booking){for(const r of j.returns)returns.append(receiptCard(r,'Item return',partNames));if((j.cases||[]).length)returns.append(button('Review material claims',()=>navigate('invoices',j.id)));if(['scheduled','ready'].includes(booking.status))returns.append(returnForm(booking));}
  else if(laterJobs(j).length)returns.append(text(returnedLater(j)?'The textile was returned with the later repair.':'Follow the newest repair for this visit to arrange the return.'));
  else if(['approved','in_production','production_held','complete','cancelled'].includes(j.status)&&i.custody==='workshop')returns.append(returnForm());
  else if(neverHandedOver(j,i))returns.append(text('Your item is still at home. No return booking is needed. You can close this cancelled request.'));
  else if(j.status==='cancelled'&&i.custody==='inbound_carrier')returns.append(text('Your item is on its way to the workshop. Arrange its return after the workshop receives it.'));
  const closeout=section('Invoices and material claims');
  for(const o of j.obligations||[]){
    const refund=o.kind==='repair_refund',label=refund?(o.status==='settled'?'Refund settled':'Refund authorized — awaiting settlement'):human(o.status);
    closeout.append(el('section',{class:'invoice-card','data-obligation-id':o.id},el('header',{class:'quote-heading'},el('span',{class:'badge'},label),el('h3',{},human(o.kind)),el('strong',{class:'quote-total'},money(o.lines))),priceTable(o.lines.map(line=>({...line,label:line.label.replace(/^Completed treatment of (.+)$/,(_,id)=>'Completed treatment of '+partLabel(i,id))})),refund?'Refund breakdown':'Charge breakdown',refund?'Refund total':'Charge total'),facts([['Recorded',when(o.created_at)],['Settlement',o.settled_at?when(o.settled_at):'Not settled']]),text('Financial settlement does not confirm delivery of the item or its original materials.'),el('details',{},el('summary',{},'Financial record reference'),text(o.id))));
  }
  const treated=i.parts.filter(p=>p.treatments?.some(t=>t.job_id===j.id));
  if(treated.length&&!(j.cases||[]).some(c=>c.status==='open'))closeout.append(form('Report missing material',[options('Original part','part_id',treated.map(p=>[p.id,partLabel(i,p.id)])),input('What is missing?','description')],'Open material claim',a=>write('case.open',{job_id:j.id,part_ids:[a.part_id],description:a.description})));
  for(const c of j.cases||[]){
    const claim=el('section',{class:'claim-card','data-case-id':c.id},el('header',{class:'quote-heading'},el('span',{class:'badge'},human(c.status)),el('h3',{},'Original-material claim')),facts([['Claim cycle',String(c.cycle)],['Affected originals',partNames(c.part_ids)],['Resolution',c.resolution?human(c.resolution.status):'Awaiting investigation']]),text(c.description));
    if(c.resolution?.evidence?.length)claim.append(el('section',{class:'resolution-evidence'},el('h4',{},'Latest resolution evidence'),...c.resolution.evidence.map(e=>text(partNames([e.part_id])+': '+human(e.state)+(e.recovered_at?' · recovered '+when(e.recovered_at):'')))));
    claim.append(el('details',{},el('summary',{},'Claim history and reference'),text(c.id),el('ol',{class:'claim-history'},...(c.history||[]).map(h=>el('li',{},el('strong',{},human(h.action)),text('Cycle '+h.cycle+' · '+when(h.at)))))));
    if(c.status==='open'&&c.resolution?.status==='confirmed')claim.append(button('Close resolved claim',()=>write('case.close',{job_id:j.id,case_id:c.id,case_revision:c.revision})));
    if(c.status==='closed')claim.append(form('Reopen this claim',[input('What is still missing?','description')],'Reopen claim',a=>write('case.open',{job_id:j.id,case_id:c.id,case_revision:c.revision,part_ids:c.part_ids,...a})));
    for(const r of c.recoveries||[])claim.append(receiptCard(r,'Original-material return · claim cycle '+r.cycle,partNames));
    if(c.status==='open'&&c.part_ids.every(id=>i.parts.some(p=>p.id===id&&p.state==='held'))&&!(c.recoveries||[]).some(r=>r.cycle===c.cycle))claim.append(form('Return located originals',[input('Originals return address','address'),input('Originals window start (ET)','start','','datetime-local'),input('Originals window end (ET)','end','','datetime-local')],'Book originals return',a=>write('case.return.book',{job_id:j.id,case_id:c.id,case_revision:c.revision,address:a.address,window:{start:wireTime(a.start),end:wireTime(a.end)}})));
    closeout.append(claim);
  }
  if(['complete','cancelled'].includes(j.status)){
    const reasons=[];
    if(!returnedLater(j)&&!neverHandedOver(j,i)&&(!(j.returns||[]).length||j.returns.some(r=>r.status!=='delivered')))reasons.push('Wait for the item’s actual return delivery. A booking or collection is not delivery.');
    if((j.obligations||[]).some(o=>o.status!=='settled'))reasons.push('Wait for all recorded charges and refunds to settle.');
    if((j.cases||[]).some(c=>c.status!=='closed'))reasons.push('Resolve and close the open material claims.');
    if(i.parts.some(p=>p.removed_by_job===j.id&&(['missing','in_return'].includes(p.state)||(p.disposition==='return'&&p.state!=='delivered'))))reasons.push('Complete the required return of original materials.');
    const close=button('Close repair',()=>write('job.close',{job_id:j.id}));
    close.disabled=reasons.length>0;
    if(reasons.length){const why=el('div',{id:'close-repair-reasons',class:'receipt-exception'},el('h3',{},'Before this repair can close'),el('ul',{},...reasons.map(reason=>el('li',{},reason))));close.setAttribute('aria-describedby','close-repair-reasons');closeout.append(why);}
    else closeout.append(text('Delivery, settlement and material-claim requirements are complete. You can close this repair.'));
    closeout.append(close);
  }
  const tabs=el('nav',{class:'workflow-tabs','aria-label':'Repair pages'},...['overview','item','quotes','ticket','returns','invoices'].map(view=>el('button',{type:'button','aria-current':route===view?'page':null,onclick:()=>navigate(view,j.id)},routeNames[view])));
  const pages={item:[brief,inventory],quotes:[quotes],ticket:[ticket],returns:[returns],invoices:[closeout]};
  const historyList=el('details',{},el('summary',{},'Service history'),...j.history.slice().reverse().map(h=>text(when(h.at)+' · '+human(h.action))));
  pages.record=[inventory,brief,quotes,ticket,returns,closeout,historyList];
  let sections=pages[route];
  if(!sections){
    const next=({intake:'item',quoted:'quotes',complete:'invoices',cancelled:'invoices',closed:'invoices'})[j.status]||'ticket';
    const actionLabel={item:'Review request',quotes:unmatched(j)?'Review quote conditions':'Compare offers',invoices:'Review invoices and claims',ticket:'Review work authorization'};
    const action=button(actionLabel[next],async()=>navigate(next,j.id));
    action.className='primary';
    const current=el('div',{class:'visit-summary'},
      el('div',{},el('h3',{},'Your request'),text(j.brief),
        facts([['Last update',when(j.updated_at)],['Latest activity',human(j.history.at(-1)?.action)]]),
        action,button('Full service record',async()=>navigate('record',j.id))),
      itemPictures(i,j));
    sections=[current,historyList];
  }
  content.replaceChildren(el('header',{class:'repair-heading'},el('span',{class:'badge'},repairStatus(j)),el('h2',{},i.name),text(repairReference(j)+' · Requested '+when(j.history[0]?.at))),tabs,el('article',{class:'people'},...sections));
}
// Restore only user edits on the same page. Server defaults on untouched fields stay authoritative.
for(const type of ['input','change'])root.addEventListener(type,e=>{
  if(e.target.form)e.target.dataset.edited='true';
});
function draftFields(){
  const fields=new Map();
  for(const field of content.querySelectorAll('form input,form select,form textarea')){
    if(field.form===intakeDraft||['file','password','hidden'].includes(field.type))continue;
    const key=JSON.stringify([field.closest('[data-quote-id]')?.dataset.quoteId,field.form.querySelector('h3')?.textContent,field.name,field.getAttribute('aria-label')]);
    fields.set(key,fields.has(key)?null:field);
  }
  return fields;
}
const drafts=new Map();
let renderedJob;
function render(){
  if(renderedJob!==selected||!jobs.some(j=>j.id===selected))drafts.clear();
  else for(const [key,field] of draftFields()){
    if(!field)continue;
    if(field.form===submitting)drafts.delete(key);
    else if(field.dataset.edited)drafts.set(key,field.multiple?Array.from(field.selectedOptions,o=>o.value):field.type==='checkbox'?field.checked:field.value);
  }
  const same=renderedJob===selected&&render.lastRoute===route;
  const offset=navigation.querySelector('.record-results')?.scrollTop||0;
  const opened=same?[...content.querySelectorAll('details')].map(d=>d.open):[];
  const photo=same&&content.querySelector('img[data-view="detail"]');
  const focus=same&&document.activeElement?.closest('button');
  renderedJob=selected;render.lastRoute=route;
  draw();
  const list=navigation.querySelector('.record-results');if(list)list.scrollTop=offset;
  content.querySelectorAll('details').forEach((d,i)=>{if(opened[i])d.open=true;});
  if(photo)content.querySelector('.item-media')?.restoreDetail?.();
  if(focus&&!focus.isConnected){
    const next=[...content.querySelectorAll('button')].find(b=>b.textContent===focus.textContent)||content.querySelector('[aria-current=page]')||status;
    next.tabIndex=next===status?-1:0;next.focus({preventScroll:true});
  }
  for(const [key,field] of draftFields()){
    if(!field||!drafts.has(key))continue;
    const value=drafts.get(key);
    if(field.type==='checkbox')field.checked=value;
    else if(field.multiple){for(const option of field.options)option.selected=value.includes(option.value);}
    else if(field.tagName!=='SELECT'||Array.from(field.options).some(o=>o.value===value))field.value=value;
    else continue;
    field.dataset.edited='true';
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
}
async function refresh(){
  let inventory,list;
  try{inventory=await call('item.list');list=await call('jobs.list');}
  catch(e){
    if(saved)throw Error('Your change was saved, but the records could not be refreshed. Select Refresh to try again.');
    throw e;
  }
  items=inventory.items;jobs=list.jobs;version=list.version;clock=list.virtual_now;
  const completed=saved;
  if(completed){
    submitting=completed.form;pending.delete(completed.key);saved=null;writes++;
  }
  render();
  completed?.finish();
}
navigation.id='repair-finder';
const toggleRecords=el('button',{type:'button',class:'toggle-records','aria-controls':navigation.id,'aria-expanded':'false',onclick:()=>{
  const visible=navigation.classList.toggle('expanded');
  toggleRecords.setAttribute('aria-expanded',String(visible));
  if(visible)navigation.querySelector('input').focus();
}},'Find a repair');
root.replaceChildren(el('div',{class:'app-shell'},el('aside',{class:'sidebar'},el('h1',{},'Mendline'),text('Care for what makes it yours.'),el('nav',{class:'primary-nav','aria-label':'Mendline navigation'},button('All repairs',async()=>navigate('repairs')),...Object.entries({requests:'Requests',estimates:'My quotes',appointments:'Appointments',billing:'My invoices'}).map(([view,label])=>el('button',{type:'button','data-hub':view,onclick:()=>navigate(view,null)},label)),button('Your textiles',async()=>navigate('items')),button('Start a repair',async()=>navigate('intake'))),toggleRecords,navigation),el('main',{class:'app-main'},el('header',{class:'toolbar'},button('Refresh',refresh),button('New repair',async()=>{navigate('intake',null);})),status,content)));
root.inert=true;
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');const session=await request('/session',token?{token}:undefined);csrf=session.csrf;history.replaceState(null,'',location.pathname+location.search);await refresh();root.inert=false;root.setAttribute('aria-busy','false');status.textContent='Your repair records are up to date.';}catch(e){root.inert=false;status.textContent=e instanceof TypeError?'Unable to connect. Reload when the workshop is available.':e.message;status.setAttribute('role','alert');}

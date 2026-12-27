import {el,tag,textBlock,metadata,human} from '/shared/client.js';
// TaxFile GUI: Documents, Return draft, File/extension/amended and Notices are
// separate collections over the same Host MCP run state as the taxfile.* tools.
// Each section lists and searches its own records (documents/notices are not
// return rows) and shows a record detail; filing goes through a review step
// with year, included documents, key totals and explicit confirmation.
const money=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2});
const day=v=>v?String(v).slice(0,10):'—';
document.body.dataset.app='taxfile';document.title='TaxFile · PALE';
let csrf='',version=null,section=sessionStorage.getItem('taxfile-section')||'documents';
let data={documents:[],returns:[],notices:[]},selectedId=sessionStorage.getItem('taxfile-selected')||null,query='';
const status=el('p',{role:'status','aria-live':'polite',id:'status'},'Connecting…');
const search=el('input',{type:'search',placeholder:'Search this section','aria-label':'Search this section'});
const list=el('div',{class:'records',id:'records'}),detail=el('section',{class:'detail','aria-label':'Selected record'});
const nav=el('nav',{'aria-label':'TaxFile navigation'}),sectionTitle=el('h2',{class:'section-title'},'TaxFile');
const count=el('span',{class:'collection-count'});
const dialog=el('dialog',{'aria-label':'TaxFile operation'});
const sections=[
 {id:'documents',label:'Documents',symbol:'▤',items:()=>data.documents},
 {id:'draft',label:'Return draft',symbol:'✎',items:()=>data.returns.filter(r=>r.status==='draft')},
 {id:'file',label:'File / extension / amended',symbol:'➤',items:()=>data.returns.filter(r=>r.status!=='draft')},
 {id:'notices',label:'Notices',symbol:'✉',items:()=>data.notices}];
const current=()=>sections.find(s=>s.id===section)||sections[0];
const searchable=item=>JSON.stringify(item).toLowerCase();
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
 await refresh(r.id);return r;
}
function row(item){
 const title=section==='documents'?item.type+' · '+item.payer
  :section==='notices'?human(item.type)+' notice'
  :item.tax_year+' return'+(item.amended_of?' (amended)':'');
 const sub=section==='documents'?'Tax year '+item.tax_year+' · received '+day(item.received_at)+' · '+money(item.amount_cents)
  :section==='notices'?human(item.status)+' · received '+day(item.received_at)+' · respond by '+day(item.deadline)
  :human(item.status)+(item.stale?' · stale':'')+' · income '+money(item.income_cents)+' · refund '+money(item.refund_cents);
 return el('button',{type:'button',class:'record','data-record-id':item.id,'aria-pressed':String(item.id===selectedId),
  onclick:()=>{selectedId=item.id;sessionStorage.setItem('taxfile-selected',item.id);render();}},
  el('span',{class:'record-title'},title),el('span',{class:'record-subtitle'},sub));
}
function docDetail(d){
 return el('article',{},el('span',{class:'kicker'},'Income document'),el('h2',{},d.type+' · '+d.payer),
  el('div',{class:'tags'},tag(human(d.status)),tag('Tax year '+d.tax_year)),
  metadata('Payer',d.payer),metadata('Amount',money(d.amount_cents)),
  metadata('Withholding',money(d.withholding_cents)),metadata('Received',day(d.received_at)),
  metadata('Document ID',d.id),
  el('section',{},el('h3',{},'Included in returns'),
   ...(data.returns.filter(r=>r.document_ids.includes(d.id)).map(r=>el('p',{},r.tax_year+' return · '+human(r.status)))||[]),
   data.returns.some(r=>r.document_ids.includes(d.id))?null:el('p',{},'Not included in a return yet.')));
}
function noticeDetail(n){
 return el('article',{},el('span',{class:'kicker'},'Agency notice'),el('h2',{},human(n.type)+' notice'),
  el('div',{class:'tags'},tag(human(n.status))),
  metadata('Received',day(n.received_at)),metadata('Respond by',day(n.deadline)),metadata('Notice ID',n.id),
  textBlock(n.summary),n.response?textBlock('Response: '+n.response):null);
}
function returnDetail(r){
 const docs=r.document_ids.map(id=>data.documents.find(d=>d.id===id)).filter(Boolean);
 return el('article',{},el('span',{class:'kicker'},human(r.filing_status)),el('h2',{},r.tax_year+' return'),
  el('div',{class:'tags'},tag(human(r.status)),r.stale?tag('stale'):null),
  metadata('Income',money(r.income_cents)),metadata('Taxable income',money(r.taxable_cents)),
  metadata('Tax',money(r.tax_cents)),metadata('Withholding',money(r.withholding_cents)),
  metadata('Refund',money(r.refund_cents)),metadata('Amount owed',money(r.amount_owed_cents)),
  metadata('Deadline',day(r.deadline)),r.filed_at?metadata('Filed',day(r.filed_at)):null,
  r.confirmation_id?metadata('Confirmation',r.confirmation_id):null,
  r.rejection_reason?textBlock('Rejected: '+r.rejection_reason):null,
  el('section',{},el('h3',{},'Included documents'),
   ...(docs.length?docs.map(d=>el('p',{},d.type+' · '+d.payer+' · '+money(d.amount_cents))):[el('p',{},'No documents included yet.')])));
}
function field(label,input){return el('label',{class:'field'},el('span',{},label),input);}
function openForm(title,fields,submitLabel,onSubmit){
 const error=el('p',{role:'alert',class:'form-error'});
 const form=el('form',{},el('h2',{},title),el('div',{class:'fields'},...fields),error,
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>dialog.close()},'Cancel'),
   el('button',{type:'submit',class:'primary'},submitLabel)));
 form.onsubmit=async e=>{e.preventDefault();try{await onSubmit();dialog.close();status.textContent='All changes saved';}
  catch(err){error.textContent=err.message;}};
 dialog.replaceChildren(form);dialog.showModal();
}
function importForm(){
 const type=el('select',{'data-field':'type'},...['W-2','1099-NEC','1099-INT'].map(t=>el('option',{value:t},t)));
 const year=el('input',{type:'number','data-field':'tax_year',value:'2026',required:true});
 const payer=el('input',{type:'text','data-field':'payer',required:true,placeholder:'Synthetic Employer'});
 const amount=el('input',{type:'number','data-field':'amount_cents',required:true,min:'0',placeholder:'Amount in cents'});
 const withholding=el('input',{type:'number','data-field':'withholding_cents',value:'0',min:'0'});
 openForm('Import document',[field('Document type',type),field('Tax year',year),field('Payer',payer),
  field('Amount (cents)',amount),field('Withholding (cents)',withholding)],'Import document',async()=>{
   section='documents';sessionStorage.setItem('taxfile-section',section);
   await write('taxfile.documents.import',{type:type.value,tax_year:Number(year.value),payer:payer.value,
    amount_cents:Number(amount.value),withholding_cents:Number(withholding.value||0)});});
}
function prepareForm(){
 const year=el('input',{type:'number','data-field':'tax_year',value:'2026',required:true});
 openForm('Prepare draft',[field('Tax year',year)],'Prepare draft',async()=>{
  section='draft';sessionStorage.setItem('taxfile-section',section);
  await write('taxfile.returns.prepare_draft',{tax_year:Number(year.value)});});
}
function fileReview(r){
 const docs=r.document_ids.map(id=>data.documents.find(d=>d.id===id)).filter(Boolean);
 const confirm=el('input',{type:'checkbox','data-field':'confirm_filing'});
 const error=el('p',{role:'alert',class:'form-error'});
 const submit=el('button',{type:'submit',class:'primary',disabled:true},'File '+r.tax_year+' return');
 confirm.addEventListener('change',()=>{submit.disabled=!confirm.checked;});
 const form=el('form',{'data-review':'filing'},el('h2',{},'Review and file'),
  el('p',{},'Filing year: '+r.tax_year+' · '+human(r.filing_status)),
  el('section',{},el('h3',{},'Included documents'),
   ...(docs.length?docs.map(d=>el('p',{},d.type+' · '+d.payer+' · '+money(d.amount_cents))):[el('p',{},'No documents included.')])),
  metadata('Total income',money(r.income_cents)),metadata('Taxable income',money(r.taxable_cents)),
  metadata('Tax',money(r.tax_cents)),metadata('Withholding',money(r.withholding_cents)),
  metadata('Refund',money(r.refund_cents)),metadata('Amount owed',money(r.amount_owed_cents)),
  r.stale?el('p',{class:'form-error'},'This draft is stale: a newer document arrived. Update the draft before filing.'):null,
  el('label',{class:'task-row'},confirm,el('span',{},'I confirm this '+r.tax_year+' return is complete and ready to file.')),
  error,el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>dialog.close()},'Cancel'),submit));
 form.onsubmit=async e=>{e.preventDefault();if(!confirm.checked)return;
  try{section='file';sessionStorage.setItem('taxfile-section',section);
   await write('taxfile.returns.file',{id:r.id});dialog.close();status.textContent='Return filed.';}
  catch(err){error.textContent=err.message;}};
 dialog.replaceChildren(form);dialog.showModal();
}
function simpleForm(title,fields,submitLabel,onSubmit){openForm(title,fields,submitLabel,onSubmit);}
function actionsFor(item){
 const actions=el('div',{class:'actions'});
 const add=(label,fn,primary)=>actions.append(el('button',{type:'button',class:primary?'primary':'','data-action':label,onclick:()=>fn()},label));
 if(section==='documents')add('Prepare draft',prepareForm,true);
 if(section==='notices'&&item)add('Respond to notice',()=>{
  const response=el('textarea',{'data-field':'response',required:true});
  simpleForm('Respond to notice',[field('Response',response)],'Send response',
   ()=>write('taxfile.notices.respond',{id:item.id,response:response.value}));},true);
 if((section==='draft'||section==='file')&&item){
  if(item.status==='draft'){
   add('Update draft',()=>{
    const ded=el('input',{type:'number','data-field':'deductions_cents',value:String(item.deductions_cents)});
    const cred=el('input',{type:'number','data-field':'credits_cents',value:String(item.credits_cents)});
    simpleForm('Update draft',[field('Deductions (cents)',ded),field('Credits (cents)',cred)],'Update draft',
     ()=>write('taxfile.returns.update_draft',{id:item.id,deductions_cents:Number(ded.value||0),credits_cents:Number(cred.value||0)}));});
   add('Review and file',()=>fileReview(item),true);
  }
  add('Request extension',()=>write('taxfile.returns.request_extension',{return_id:item.id}).catch(e=>{status.textContent=e.message;}));
  if(item.status!=='draft')add('File amended',()=>{
   const cred=el('input',{type:'number','data-field':'credits_cents',value:'0'});
   simpleForm('File amended return',[field('Additional credits (cents)',cred)],'File amended',
    ()=>write('taxfile.returns.file_amended',{original_return_id:item.id,credits_cents:Number(cred.value||0)}));});
 }
 return actions;
}
function render(){
 if(!sections.some(s=>s.id===section))section='documents';
 nav.replaceChildren(...sections.map(s=>el('button',{type:'button','data-section':s.id,
  'aria-current':s.id===section?'page':false,
  onclick:()=>{section=s.id;sessionStorage.setItem('taxfile-section',section);selectedId=null;render();}},
  el('span',{class:'nav-symbol','aria-hidden':'true'},s.symbol),el('span',{},s.label),el('small',{},s.items().length))));
 const items=current().items().filter(item=>!query||searchable(item).includes(query));
 sectionTitle.textContent=current().label;count.textContent=items.length;
 search.placeholder='Search '+current().label.toLowerCase();
 if(!items.some(i=>i.id===selectedId))selectedId=items[0]?.id||null;
 list.replaceChildren(...(items.length?items.map(row):
  [el('div',{class:'empty'},el('h3',{},'Nothing here yet'),el('p',{},query?'Try a different search.':'No records in this section.'))]));
 const item=items.find(i=>i.id===selectedId);
 detail.replaceChildren(el('div',{class:'detail-actions'},actionsFor(item)),
  item?(section==='documents'?docDetail(item):section==='notices'?noticeDetail(item):returnDetail(item))
   :el('div',{class:'empty'},el('h3',{},'Select a record')));
}
async function refresh(preferredId){
 const [documents,returns,notices]=await Promise.all([
  call('taxfile.documents.list',{limit:100}),call('taxfile.returns.list',{limit:100}),call('taxfile.notices.list',{limit:100})]);
 data={documents:documents.items,returns:returns.items,notices:notices.items};
 if(preferredId)selectedId=preferredId;
 render();
}
search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();render();});
document.querySelector('#app').replaceChildren(el('div',{class:'app-shell'},
 el('aside',{class:'sidebar'},el('div',{class:'brand'},el('span',{class:'brand-mark','aria-hidden':'true'},'§'),el('h1',{},'TaxFile')),
  el('div',{class:'actions'},
   el('button',{type:'button',class:'primary','data-action':'Import document',onclick:importForm},'Import document'),
   el('button',{type:'button','data-action':'Prepare draft',onclick:prepareForm},'Prepare draft')),
  nav,el('div',{class:'sidebar-foot'},el('span',{class:'avatar small','aria-hidden':'true'},'P'),
   el('div',{},el('strong',{},'Personal workspace'),el('small',{},'Local preview')))),
 el('main',{class:'app-main'},el('header',{class:'toolbar'},search,
  el('button',{type:'button',onclick:()=>refresh().catch(e=>{status.textContent=e.message;})},'Refresh')),
  status,el('div',{class:'workspace'},
   el('section',{class:'collection','aria-label':'TaxFile list'},
    el('div',{class:'collection-head'},sectionTitle,count),list),detail))),dialog);
try{
 const token=new URLSearchParams(location.hash.slice(1)).get('access');
 if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}
 else ({csrf}=await request('/session'));
 await refresh(selectedId);status.textContent='All changes saved';
}catch(e){status.textContent=e.message;status.dataset.error='true';}

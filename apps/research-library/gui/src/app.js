import {el} from '/shared/client.js';
const node=document.querySelector('#app');
const status=el('p',{role:'status','aria-live':'polite'},'Connecting…');
const panel=el('article',{class:'detail','aria-label':'Library content'});
const lib=el('select',{id:'library-id',required:true,'aria-label':'Authorized library'});
const tagRail=el('section',{class:'tag-rail','aria-label':'Library tags'});
const nav=el('nav',{'aria-label':'Workspace sections'});
const collectionRail=el('nav',{class:'collection-nav','aria-label':'Library collections'});
const dialog=el('dialog',{'aria-label':'Library operation'});
const searchSlot=el('div',{class:'masthead-search'});
const masthead=el('header',{class:'library-masthead'},el('h1',{},'Research Library'),searchSlot);
const workspace=el('details',{class:'more-actions'},el('summary',{},'Switch library'),el('label',{for:'library-id'},'Authorized library'),lib);
const root=el('div',{class:'app-shell'},masthead,el('aside',{class:'sidebar'},workspace,collectionRail,tagRail),el('section',{class:'detail workspace-main'},nav,status,panel,dialog));
status.id='status';
node.replaceChildren(root);
let currentCollection=null, savedLibrary=null;
let csrf='', tools=new Set(), selected=null, section='library', serial=0;
const exportKey=library=>'research-library:last-export:'+library;
const selectedByCollection=new Map();
const filter={library:{query:'',tag:'',reading_status:''},catalog:{query:''}};
const filterLabels={query:'Search by title or author',tag:'Tag',reading_status:'Reading status'};
const readingLabels={unread:'Unread',reading:'Reading',read:'Read'};
const workspaceKey='research-library:workspace';
function rememberWorkspace(){
  try{sessionStorage.setItem(workspaceKey,JSON.stringify({library:lib.value,collection:currentCollection}));}catch{}
}
function restoreWorkspace(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(workspaceKey)||'null');
    if(saved&&/^[a-z][a-z0-9-]{0,79}$/.test(saved.library)){
      savedLibrary=saved.library;currentCollection=typeof saved.collection==='string'?saved.collection:null;
    }
  }catch{}
}
async function request(url,method='GET',data){
  const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const out=await r.json();if(!r.ok)throw Error(out.error||'Connection failed');return out;
}
async function call(action,args){
  const out=await request('/api/call','POST',{name:'library.'+action,arguments:args});
  if(!['ok','committed'].includes(out.status))throw Object.assign(Error(out.message||out.status),{code:out.status});return out;
}
function collectionsNavigation(collections){
  const links=[[null,'All records',null],...collections.map(c=>[c.id,c.name,c.member_ids.length])];
  collectionRail.replaceChildren(el('h2',{},'Library / Collections'),...links.map(([key,name,count])=>{
    const b=button(name,async()=>{currentCollection=key;section='library';selected=null;rememberWorkspace();await show();});
    b.replaceChildren(el('span',{class:key?'collection-folder':'collection-stack','aria-hidden':'true'}),
      el('span',{class:'collection-name'},name));
    if(count!==null)b.append(el('span',{class:'collection-count','aria-hidden':'true'},String(count)));
    b.setAttribute('aria-pressed',String(section==='library'&&currentCollection===key));return b;
  }));
}
function button(label,fn){return el('button',{type:'button',onclick:()=>Promise.resolve().then(fn).catch(e=>status.textContent=e.message)},label);}
function label(text,field){return el('label',{},text+' ',field);}
function facts(r){return el('p',{},r.authors.join(', ')+' · '+r.year+(r.reading_status?' · '+r.reading_status:''));}
function option(name){return el('option',{value:name},name||'All reading statuses');}
function can(action){return tools.has('library.'+action);}
function id(){if(!lib.value)throw Error('No authorized library is available.');return lib.value;}
function libraryName(x){return x.id.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());}
async function refreshLibraries(ticket){
  const old=lib.value||savedLibrary;
  const out=await call('list_libraries',{});
  if(ticket!==serial)return false;
  lib.replaceChildren(...out.libraries.map(x=>el('option',{value:x.id},libraryName(x)+' ('+x.role+')')));
  if(out.libraries.some(x=>x.id===old))lib.value=old;
  else {currentCollection=null;selected=null;}
  savedLibrary=lib.value;rememberWorkspace();
  lib.disabled=out.libraries.length<=1;
  return out.libraries.length>0;
}
function action(title,fields,values){
  const form=el('form',{});const confirm=el('button',{type:'submit',class:'primary'},'Confirm');
  const cancel=button('Cancel',async()=>dialog.close());
  const failure=el('p',{role:'alert'});let busy=false,last=null;
  form.append(el('h2',{},title),...fields,failure,el('div',{class:'actions'},cancel,confirm));
  dialog.replaceChildren(form);dialog.showModal();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;
    const payload=values.args();
    const key=JSON.stringify(payload);
    if(last?.key!==key)last={key,id:crypto.randomUUID()};
    busy=true;confirm.disabled=cancel.disabled=true;failure.textContent='';
    try {
      const written=await call(values.operation,{...payload,request_id:last.id});
      if(written.export)try{sessionStorage.setItem(exportKey(payload.library_id),written.export.id);}catch{}
      dialog.close();
      if(written.record){
        selected=written.record.id;section=values.after||'library';
        if(values.operation==='import'){
          currentCollection=null;
          Object.assign(filter.library,{query:'',tag:'',reading_status:''});
          rememberWorkspace();
        }
      }
      // A committed receipt already exists; a read-back outage must never reopen the write.
      try {await show();status.textContent='Committed: '+(written.record?.title||written.collection?.name||(written.export?'selected citations saved':'operation complete'));}
      catch(err){status.textContent='Committed, but read-back failed: '+err.message;}
    } catch(err){failure.textContent=err.message;}
    finally{busy=false;confirm.disabled=cancel.disabled=false;}
  });
}
async function detail(library,recordId,output,bound){
  const r=await call('get',{library_id:library,id:recordId});
  if(bound!==serial)return;
  const rec=r.record;
  const base={library_id:library,id:rec.id,expected_version:r.version,expected_record_revision:rec.revision};
  const controls=el('div',{class:'actions'});
  if(can('save_record'))controls.append(button('Edit record',async()=>{
    const title=el('input',{value:rec.title,maxlength:200,required:true});
    const year=el('input',{type:'number',value:rec.year,min:1000,max:9999,required:true});
    const reading=el('select',{},['unread','reading','read'].map(option));reading.value=rec.reading_status;
    const authors=el('textarea',{rows:3},rec.authors.join('\n'));
    const tags=el('textarea',{rows:2},rec.tags.join('\n'));
    const lines=field=>field.value.split('\n').map(x=>x.trim()).filter(Boolean);
    action('Edit record',[label('Title',title),label('Year',year),label('Reading status',reading),label('Authors (one per line)',authors),label('Tags (one per line)',tags)],
      {operation:'save_record',args:()=>({...base,patch:{title:title.value,year:year.valueAsNumber,reading_status:reading.value,authors:lines(authors),tags:lines(tags)}})});
  }));
  if(can('save_note'))controls.append(button('Edit your private note',async()=>{
    const note=el('textarea',{maxlength:4000,rows:6},r.notes[0]?.text??'');
    action('Edit your private note',[label('Only your account can read this note',note)],
      {operation:'save_note',args:()=>({...base,text:note.value})});
  }));
  if(can('trash_record'))controls.append(button('Move to trash',async()=>action('Move to trash',[el('p',{},rec.title)],{operation:'trash_record',after:'trash',args:()=>base})));
  const preview=r.text_preview?.status==='available'?el('pre',{class:'body-text'},r.text_preview.text):el('p',{},'No text preview is available.');
  output.replaceChildren(el('h3',{},rec.title),controls,
    el('section',{class:'inspector-section'},el('h4',{},'Metadata'),
      el('dl',{class:'metadata-grid'},el('dt',{},'Author'),el('dd',{},rec.authors.join(', ')||'None'),el('dt',{},'Year'),el('dd',{},String(rec.year)),el('dt',{},'Reading status'),el('dd',{},readingLabels[rec.reading_status]||rec.reading_status))),
    el('section',{class:'inspector-section'},el('h4',{},'Tags'),el('p',{},rec.tags.join(', ')||'None')),
    el('section',{class:'inspector-section'},el('h4',{},'Your private notes'),...(r.notes.length?r.notes.map(n=>el('p',{},n.text)):[el('p',{},'No private notes are visible to this account.')])),
    el('section',{class:'inspector-section'},el('h4',{},'Text preview'),preview));
}
async function show(){
  const ticket=++serial;const current=section;
  // Clear previous data before rechecking a changed account/permission.
  status.textContent='Reading…';searchSlot.replaceChildren();panel.replaceChildren();collectionRail.replaceChildren();tagRail.replaceChildren();
  if(!await refreshLibraries(ticket)){if(ticket===serial){searchSlot.replaceChildren();status.textContent='No authorized library is available.';}return;}
  if(ticket!==serial)return;
  const library=id();
  for(const b of nav.querySelectorAll('[data-section]'))b.dataset.section===current?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');const f=filter[current];
  if(!f){searchSlot.replaceChildren();const groups=await call('list_collections',{library_id:library});if(ticket!==serial)return;collectionsNavigation(groups.collections);return advanced(current,library,ticket);}
  panel.replaceChildren();status.textContent='Reading…';
  const form=el('form',{role:'search',class:'library-search'}), fields={};
  const row=el('div',{class:'actions'});
  const more=el('details',{class:'library-filter-menu'},el('summary',{},'Filters'));
  const filterFields=el('div',{class:'filter-fields'});
  more.append(filterFields);
  for(const key of Object.keys(f)){
    const v=fields[key]=key==='reading_status'?el('select',{'aria-label':'Reading status'},['','unread','reading','read'].map(option)):el('input',{value:f[key],maxlength:200});
    if(key==='reading_status')v.value=f[key];
    if(key==='query'){
      v.placeholder='Search by title or author';v.setAttribute('aria-label',filterLabels[key]);
      row.append(v);
    } else filterFields.append(label(filterLabels[key],v));
  }
  row.append(el('button',{type:'submit',class:'primary'},'Search'));form.append(row);
  if(current==='library'){
    const clear=button('Clear filters',async()=>{f.tag='';f.reading_status='';selected=null;await show();});
    row.append(more);
    if(f.tag||f.reading_status){
      const chips=el('div',{class:'active-filters','aria-label':'Active filters'},el('span',{class:'filter-label'},'Active filters'));
      if(f.tag)chips.append(el('span',{class:'filter-chip'},'Tag: '+f.tag));
      if(f.reading_status)chips.append(el('span',{class:'filter-chip'},'Reading status: '+readingLabels[f.reading_status]));
      chips.append(clear);
      form.append(chips);
    }
  }
  form.addEventListener('submit',e=>{e.preventDefault();for(const [key,value] of Object.entries(fields))f[key]=value.value.trim();selected=null;show().catch(err=>status.textContent=err.message);});
  panel.append(el('h2',{class:current==='library'?'workspace-title':''},current==='library'?'Library records':'Synthetic catalog'));
  searchSlot.replaceChildren();
  if(current==='library')searchSlot.append(form);else panel.append(form);
  const args={library_id:library,...Object.fromEntries(Object.entries(f).filter(([,v])=>v))};
  const [r,groups]=await Promise.all([call(current==='library'?'search':'catalog_search',args),
    can('list_collections')?call('list_collections',{library_id:library}):null]);
  if(ticket!==serial)return;
  const collections=groups?.collections||[];
  const picked=current==='library'?collections.find(c=>c.id===currentCollection):null;
  if(current!=='library')collectionsNavigation(collections);
  if(current==='library'){
    if(currentCollection&&!picked){currentCollection=null;rememberWorkspace();}
    collectionsNavigation(collections);
    const allRecords=Object.values(f).some(Boolean)?(await call('search',{library_id:library})).records:r.records;
    if(ticket!==serial)return;
    const tags=[...new Set(allRecords.flatMap(x=>x.tags))].sort();
    const t=el('select',{'aria-label':'Tag filter'},el('option',{value:''},'All tags'),...([...new Set([...tags,...(f.tag?[f.tag]:[])])].map(x=>el('option',{value:x},x))));
    t.value=f.tag;
    t.addEventListener('change',()=>{f.tag=t.value;selected=null;show().catch(e=>status.textContent=e.message);});
    tagRail.replaceChildren(el('h2',{},'Tags'),label('Tag filter',t));

  }
  const rows=picked?r.records.filter(rec=>picked.member_ids.includes(rec.id)):(r.records||r.items);
  const results=el('div',{role:'list','aria-label':'Search results',class:'result-rows'});
  const resultHeader=el('header',{class:'result-head'},
    el('div',{class:'result-context'},el('span',{class:'result-kicker'},picked?'Collection':current==='library'?'Library':'Catalog'),
      el('h3',{},picked?.name||'Search results')),
    el('span',{class:'result-count'},rows.length+(rows.length===1?' item':' items')));
  const output=el('section',{'aria-label':'Selected record'});
  for(const row of rows){
    const item=el('div',{role:'listitem',class:'result-row'});
    if(current==='library'){
      const title=button(row.title,async()=>{
        selected=row.id;
        for(const b of results.querySelectorAll('.record'))b.setAttribute('aria-pressed',String(b===title));
        await detail(library,row.id,output,++serial);
      });
      title.className='record';title.setAttribute('aria-pressed',String(row.id===selected));
      item.append(title,el('p',{class:'result-authors'},row.authors.join(', ')||'No author'),el('span',{class:'result-year'},String(row.year)));
    }else item.append(el('strong',{},row.title),facts(row));
    if(current==='catalog'&&can('import'))item.append(button('Import '+row.title,async()=>action('Import record',
      [el('p',{class:'import-title'},row.title),facts(row)],
      {operation:'import',args:()=>({library_id:library,catalog_id:row.id,expected_version:r.version})})));
    results.append(item);
  }
  const columns=current==='library'&&rows.length?[el('div',{class:'result-columns','aria-hidden':'true'},el('span',{},'Title'),el('span',{},'Author'),el('span',{},'Year'))]:[];
  if(current==='library')output.classList.add('library-inspector');
  panel.append(el('div',{class:'record-layout'},el('div',{class:'result-list'},resultHeader,...columns,rows.length?results:el('p',{class:'result-empty'},'No results. Try a broader search.')),output));
  status.textContent=rows.length+(rows.length===1?' result.':' results.');
  if(current==='library'&&selected)await detail(library,selected,output,ticket);
}
async function advanced(which,library,ticket){
  panel.replaceChildren();status.textContent='Reading…';
  const libArgs={library_id:library};
  if(which==='collections'){
    const r=await call('list_collections',libArgs);if(ticket!==serial)return;
    const {records}=await call('search',libArgs);if(ticket!==serial)return;
    const newCollection=button('New collection',async()=>{
      const name=el('input',{required:true,maxlength:200});
      action('New collection',[label('Name',name)],{operation:'create_collection',args:()=>({...libArgs,name:name.value,expected_version:r.version})});
    });
    panel.append(el('h2',{},'Collections'));
    if(can('create_collection'))panel.append(newCollection);
    for(const c of r.collections){
      const members=records.filter(x=>c.member_ids.includes(x.id));
      const block=el('section',{class:'query-result'},el('h3',{},c.name),el('p',{},members.length+' items'));
      if(members.length)block.append(el('ul',{},members.map(x=>el('li',{},x.title))));
      if(can('rename_collection'))block.append(button('Rename '+c.name,async()=>{
        const name=el('input',{value:c.name,required:true,maxlength:200});
        action('Rename collection',[label('Name',name)],{operation:'rename_collection',args:()=>({...libArgs,collection_id:c.id,name:name.value,expected_version:r.version})});
      }));
      if(can('set_membership')&&records.length){
        const picker=el('select',{},records.map(x=>el('option',{value:x.id},x.title)));
        const key=library+':'+c.id;if(records.some(x=>x.id===selectedByCollection.get(key)))picker.value=selectedByCollection.get(key);
        const membership=()=>!c.member_ids.includes(picker.value);
        const manage=button('',async()=>{const x=records.find(y=>y.id===picker.value);if(!x)return;
          const member=membership(), verb=member?'Add':'Remove';
          action(verb+' collection item',[el('p',{},x.title+' · '+c.name)],{operation:'set_membership',args:()=>({...libArgs,collection_id:c.id,record_id:x.id,member,expected_version:r.version})});
        });
        function update(){selectedByCollection.set(key,picker.value);manage.textContent=membership()?'Add to collection':'Remove from collection';}
        picker.addEventListener('change',update);update();block.append(el('div',{class:'actions'},label('Choose an item',picker),manage));
      }
      panel.append(block);
    }
  }else if(which==='citations'){
    const r=await call('search',libArgs);if(ticket!==serial)return;
    const form=el('form',{}),preview=el('section',{'aria-label':'Citation preview'});
    const inputs=r.records.map(rec=>el('input',{type:'checkbox',value:rec.id,width:'16'}));
    form.className='fields';
    form.append(...inputs.map((input,i)=>el('label',{class:'task-row'},input,' ',r.records[i].title)),el('button',{type:'submit',class:'primary'},'Preview selected'));
    form.addEventListener('change',()=>preview.replaceChildren());
    form.addEventListener('submit',async e=>{
      e.preventDefault();const ids=inputs.filter(x=>x.checked).map(x=>x.value);
      if(!ids.length){status.textContent='Select at least one record.';return;}
      preview.replaceChildren();
      try {
        const out=await call('preview_citations',{...libArgs,record_ids:ids});
        if(ticket!==serial||ids.join()!==inputs.filter(x=>x.checked).map(x=>x.value).join())return;
        preview.append(el('pre',{class:'body-text'},out.bibtex));
        if(can('export_citations'))preview.append(button('Save local BibTeX export',async()=>{
          action('Save local BibTeX export',[el('p',{},ids.length+' selected records')],{operation:'export_citations',args:()=>({...libArgs,record_ids:ids,expected_version:out.version})});
        }));
      }catch(err){status.textContent=err.message;}
    });
    panel.append(el('h2',{},'Citations'),form,preview);
    let exportId;try{exportId=sessionStorage.getItem(exportKey(library));}catch{}
    if(can('read_export')&&exportId)panel.append(button('Open last export',async()=>{
      const e=await call('read_export',{...libArgs,export_id:exportId});
      if(ticket===serial)preview.replaceChildren(el('h3',{},'Saved BibTeX'),el('pre',{class:'body-text'},e.export.bibtex));
    }));
  }else if(which==='trash'){
    const r=await call('list_trash',libArgs);if(ticket!==serial)return;
    panel.append(el('h2',{},'Trash'));
    if(!r.records.length)panel.append(el('p',{},'Trash is empty.'));
    for(const rec of r.records)panel.append(el('p',{},rec.title,' ',can('restore_record')?button('Restore '+rec.title,async()=>{
      action('Restore record',[el('p',{},rec.title)],{operation:'restore_record',args:()=>({...libArgs,id:rec.id,expected_record_revision:rec.revision,expected_version:r.version})});
    }):null));
  }
  status.textContent='Loaded.';
}
async function init(){
  const access=new URLSearchParams(location.hash.slice(1)).get('access');
  if(access){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token:access}));}
  else ({csrf}=await request('/session'));
  tools=new Set((await request('/api/tools')).tools.map(x=>x.name));
  const addNav=(key,title)=>{const tab=button(title,async()=>{section=key;await show();});tab.dataset.section=key;nav.append(tab);};
  addNav('library','Library');addNav('catalog','Catalog');
  for(const [key,name,tool] of [['collections','Collections','list_collections'],['citations','Citations','preview_citations'],['trash','Trash','list_trash']])if(can(tool))addNav(key,name);
  nav.append(button('Refresh',show));
  lib.addEventListener('change',()=>{savedLibrary=lib.value;selected=null;currentCollection=null;Object.assign(filter.library,{query:'',tag:'',reading_status:''});rememberWorkspace();show().catch(e=>status.textContent=e.message);});
  restoreWorkspace();
  await show();
}
init().catch(e=>status.textContent=e.message);

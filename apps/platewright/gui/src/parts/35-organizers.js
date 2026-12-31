// ---- Recipe Finder, cookbooks and organizers ----------------------------------------------------------
// Shared by the drawer, cookbook filters and the recipe pickers. Organizer IDs are case sensitive.
// "tags" on a recipe are keywords. The resolved Tag links on a recipe are called organizer_tags.
const ORG_TYPES=[
 {kind:'category',page:'categories',label:'Categories',icon:'shape-outline',ids:'category_ids',all:'require_all_categories'},
 {kind:'tag',page:'tags',label:'Tags',icon:'tag-multiple-outline',ids:'tag_ids',all:'require_all_tags'},
 {kind:'tool',page:'tools',label:'Tools',icon:'pot-steam-outline',ids:'tool_ids',all:'require_all_tools'}
];
const orgType=kind=>ORG_TYPES.find(t=>t.kind===kind||t.page===kind);
async function organizerOptions(kind){
 const type=orgType(kind);
 const lists=has(TOOLS.organizersList)?await UI.call(TOOLS.organizersList,type?{kind:type.kind}:{}):{categories:[],tags:[],tools:[]};
 return type?lists[type.page]:lists;
}
// Only the drawer caches books. A visit to the management page reads fresh counts and also supplies the drawer.
let drawerBooks=null,drawerRead=null;
const cookbookEntries=()=>drawerBooks||[];
const cookbookEntriesReady=()=>drawerBooks!==null;
function rememberCookbooks(rows){drawerRead=null;drawerBooks=rows;}
function loadCookbooks(){
 if(cookbookEntriesReady()||!has(TOOLS.cookbooksList))return Promise.resolve(cookbookEntries());
 if(!drawerRead){
  const pending=UI.call(TOOLS.cookbooksList,{}).then(r=>{
   if(drawerRead===pending)rememberCookbooks(r.cookbooks);
   return cookbookEntries();
  }).finally(()=>{if(drawerRead===pending)drawerRead=null;});
  drawerRead=pending;
 }
 return drawerRead;
}
async function refreshBooks(){
 if(UI.section!=='cookbooks'){
  drawerBooks=null;await loadCookbooks();navBooks();
 }
}

// The router dispatches the first path segment. These subpaths of /recipes and /cookbooks name sections,
// not recipe IDs. Leave the home, its filters and ordinary recipe addresses to the recipe parts.
let organizerType=null,organizerId=null,organizerFind='',cookbookId=null;
registerView('recipes',{parse(r){
 const [part,id]=r.parts,type=orgType(part);
 if(part!=='finder'&&!type)return;
 recipeOpen=routeEdit=false;wantRecipe=editFor=null;
 if(part==='finder'){r.section='finder';parseFinder(r.query);}
 else if(ID.test(id||'')){r.section='organizer';organizerType=type;organizerId=id;}
 else r.section=type.page;
}});
function visitCookbook(id){
 cookbookId=id;
 return UI.section==='cookbook'?UI.refresh():UI.navigate('cookbook');
}
function visitOrganizer(type,row,opener){
 keepCollectionPlace(opener);
 moves++;organizerType=type;organizerId=row.id;
 return UI.navigate('organizer');
}
const noOrgDetail=()=>el('div',{});
const orgProblem=message=>Object.assign(Error(message),{code:'form_check'});
function orgName(input,kind){
 const value=input.value.trim();
 if(!value)throw orgProblem('Enter a name for the '+kind+'.');
 if(value.length>80)throw orgProblem('The '+kind+' name can be at most 80 characters'+
  ([...value].length<value.length?' (an emoji or some other symbols count as two or more)':'')+'.');
 return value;
}
function orgSearch(label,placeholder,value,oninput){
 const find=el('input',{type:'search',value,placeholder,'aria-label':label,oninput:()=>oninput(find.value)});
 return el('label',{class:'pw-org-search'},icon('magnify',{size:21}),find);
}
function orgCreate(action){
 return button([icon('plus',{size:18}),'Create'],action,{class:'pw-btn ok','aria-haspopup':'dialog'});
}
function orgHeading(type,name,action){
 return el('header',{class:'pw-org-head'},el('h2',{},icon(type.icon,{size:28}),name),action);
}
// A saved address can outlive its cookbook, organizer or Finder choice. The Host reports failure of
// the primary list read through #status, before load/render (and even before UI exists on a cold visit).
let collectionNotice=null;
function recoveryNotice(){
 const message=collectionNotice;
 collectionNotice=null;
 if(!message||moved(message.since)||message.section!==UI.section)return null;
 return el('p',{role:'alert',class:'pw-org-notice'},icon('alert-circle-outline',{size:20}),message.notice);
}
function missingCollection(message){
 const view=currentView();
 const missing=/^There is no (cookbook|category|tag|tool) with ID (.+)\.$/.exec(message);
 const food=/^Ingredient (.+) is not in the ingredient table\.$/.exec(message);
 let heading,action,route,notice;
 if(view==='cookbook'&&missing?.[1]==='cookbook'&&missing[2]===cookbookId){
  heading='Cookbook unavailable';action='All cookbooks';route='#/cookbooks';
  const book=cookbookEntries().find(b=>b.id===cookbookId);
  notice=(book?'“'+book.name+'”':'This cookbook')+' is no longer available.';
 }else if(view==='organizer'&&missing&&missing[1]===organizerType?.kind&&missing[2]===organizerId){
  heading=cap(organizerType.kind)+' unavailable';action='All '+organizerType.label.toLowerCase();
  route='#/recipes/'+organizerType.page;notice='This '+organizerType.kind+' is no longer available.';
 }else if(view==='finder'&&(food||missing?.[1]==='tool')){
  const q=new URLSearchParams(),key=food?'ing':'tool';
  finderRoute(q);
  const ids=(q.get(key)||'').split(',').filter(id=>id!==(food?food[1]:missing[2]));
  if(ids.length)q.set(key,ids.join(','));else q.delete(key);
  heading='Recipe Finder';action='Find recipes without it';route='#/recipes/finder'+(q.size?'?'+q:'');
  notice=food?'A selected ingredient is no longer available.':'A selected kitchen tool is no longer available.';
 }else return null;
 if(UI){
  // Finish an in-progress section change on a readable list. Otherwise the Host keeps trying the
  // obsolete address. If the old list was still loaded, ask for its fresh rows as well.
  if(location.hash===routeOf())window.history.replaceState(null,'',route);
  const section=applyRoute(parseRoute(route)),since=moves;
  const navigation=UI.navigate(section);
  collectionNotice={since,section,notice};
  navigation.then(()=>{if(!moved(since)&&ready(UI))return UI.refresh();}).catch(UI.error);
  return notice;
 }
 document.body.dataset.pwView=view;
 document.getElementById('records').replaceChildren(el('div',{class:'pw-pane pw-org-missing'},
  orgHeading({icon:'alert-circle-outline'},heading),el('p',{},notice),
  button([icon('arrow-left-bold-outline',{size:18}),action],()=>{
   // On a cold visit there is no initialized client to handle a hash change.
   window.history.replaceState(null,'',route);location.reload();
  },{class:'pw-btn plain'})));
 return notice;
}
function orgBusy(control,read){
 control.setAttribute('aria-busy','true');
 return read().finally(()=>control.removeAttribute('aria-busy'));
}
// A menu at the end of a list should not make the page taller or require a scroll to choose an item.
function orgMenu(items,options){
 const wrap=kebab(items,options);
 wrap.firstChild.addEventListener('click',()=>{
  const menu=wrap.querySelector('[role=menu]');
  if(menu&&menu.getBoundingClientRect().bottom>innerHeight-8&&wrap.getBoundingClientRect().top>menu.offsetHeight+56)
   menu.classList.add('pw-org-above');
 });
 return wrap;
}

// A filter can lose an organizer between opening a cookbook and submitting it.
// Refer to the choice by its name, just as it appears in the form.
function orgDialog(options,image,lists){
 const d=formDialog(options);
 if(!d)return;
 d.classList.add('pw-org-dialog');
 d.querySelector('h2').prepend(icon(image));
 const error=d.querySelector('.form-error');
 if(lists)new MutationObserver(()=>{
  if(!d.open||error.dataset.code!=='not_found')return;
  const missing=/^There is no (category|tag|tool) with ID (.+)\.$/.exec(error.textContent);
  if(missing){
   const [,kind,id]=missing,choice=lists[orgType(kind).page].find(r=>r.id===id);
   error.textContent=(choice?'“'+choice.name+'”':'A '+kind)+' was removed elsewhere. Remove it from the filter before saving.';
  }
 }).observe(error,{childList:true});
 d.addEventListener('cancel',e=>{if(d.hasAttribute('aria-busy'))e.preventDefault();});
 d.addEventListener('click',e=>{
  if(d.hasAttribute('aria-busy')&&e.target.closest('.form-actions button')){e.preventDefault();e.stopPropagation();}
 },true);
 return d;
}

// ---- Version checks ----------------------------------------------------------------------------------
// Compare the actual record, including on-hand state or the saved filter. A recipe being added to a
// cookbook changes its live count, but does not change the saved search. Deletion of an organizer,
// on the other hand, unlinks the number of recipes in its confirmation.
function orgChange(a,old,now){
 if(!now)return old.name+' was removed elsewhere while this was open';
 const changes=[];
 if(old.name!==now.name)changes.push('renamed to “'+now.name+'”');
 if(old.on_hand!==now.on_hand)changes.push(now.on_hand?'marked on hand':'marked as not on hand');
 if(old.position!==now.position)changes.push('moved to position '+now.position);
 if(old.description!==now.description)changes.push(now.description?'given the description “'+now.description+'”':'left without a description');
 if(old.filter&&now.filter){
  const a=old.filter,b=now.filter;
  for(const type of ORG_TYPES){
   const label=type.label.toLowerCase();
   if(JSON.stringify(a[type.ids])!==JSON.stringify(b[type.ids]))changes.push('given a different selection of '+label);
   if(a[type.all]!==b[type.all])changes.push('set to match '+(b[type.all]?'all':'any')+' of its '+label);
  }
  if(a.query!==b.query)changes.push(b.query?'given the search text “'+b.query+'”':'saved without search text');
  if(a.favourites_of!==b.favourites_of)changes.push(b.favourites_of?'limited to '+memberName(b.favourites_of)+'’s favourites':'saved without the favourites filter');
 }
 if(!changes.length&&old.recipe_count!==now.recipe_count)return old.name+' is now linked to '+plural(now.recipe_count,'recipe');
 return old.name+' was '+(changes.join(' and ')||'replaced')+' elsewhere while this was open';
}
function orgTarget(book,unlink=false){
 const find=(a,rows)=>a.id?rows.find(r=>r.id===a.id)||null:undefined;
 return {
  record:a=>book?find(a,cookbookEntries()):UI.section===orgType(a.kind).page?find(a,UI.records):undefined,
  read:async a=>{
   const r=await UI.call(book?TOOLS.cookbooksList:TOOLS.organizersList,book?{}:{kind:a.kind});
   return {version:r.version,record:find(a,book?r.cookbooks:r[orgType(a.kind).page])};
  },
  fingerprint:r=>JSON.stringify([r.created_at,r.name,r.on_hand,r.description,r.filter,r.position,unlink?r.recipe_count:null]),
  changeText:orgChange
 };
}
registerWriteTarget(TOOLS.organizersSet,orgTarget(false));
registerWriteTarget(TOOLS.organizersRemove,orgTarget(false,true));
registerWriteTarget(TOOLS.cookbooksSet,orgTarget(true));
registerWriteTarget(TOOLS.cookbooksRemove,orgTarget(true));

// ---- Categories, Tags and Tools ----------------------------------------------------------------------
function orgForm(type,row,remove=false){
 const {kind}=type,name=textInput(row?.name,{'aria-label':'Name'});
 const title=remove?'Delete '+row.name+'?':(row?'Rename ':'Create ')+kind;
 const y=window.scrollY,since=moves;
 return orgDialog({title,tool:remove?TOOLS.organizersRemove:TOOLS.organizersSet,before:row,
  submitLabel:remove?'Delete':row?'Save':'Create',danger:remove,
  note:remove?'This will remove '+row.name+' from '+plural(row.recipe_count,'recipe')+'. The recipes will stay in the recipe box.':null,
  fields:remove?[]:[field('Name',name)],
  build:()=>remove?{kind,id:row.id}:{kind,...(row?{id:row.id}:{}),name:orgName(name,kind)},
  after:()=>{
   if(moved(since)||UI.section!==type.page)return;
   announce('Saved: '+(remove?'deleted '+row.name:row?row.name+' is now '+name.value.trim():'created '+name.value.trim())+'.');
   window.scrollTo(0,y);
   if(row&&!remove)document.querySelector('.pw-org-card[data-item-id="'+window.CSS.escape(row.id)+'"] .pw-kebab>button')?.focus({preventScroll:true});
  }},remove?'delete':type.icon);
}
// Keep a toggle's pending value across a redraw caused by a preceding write. All presses, including
// two on the same tool, go through optimistic() and the shared queue in order.
const orgToggles=new Map();
function orgOnHand(row){
 if(!has(TOOLS.organizersSet))return el('small',{class:'pw-org-stock'},row.on_hand?'On hand':'Not on hand');
 const box=el('input',{type:'checkbox','aria-label':'On hand: '+row.name});
 const paint=(value,busy)=>{box.checked=value;box.setAttribute('aria-busy',String(busy));};
 const id=row.id;
 const pending=orgToggles.get(id);
 if(pending){pending.paint=paint;paint(pending.value,true);}else paint(row.on_hand,false);
 box.addEventListener('change',()=>{
  let state=orgToggles.get(id);
  if(!state){
   state={paint,count:0};
   const show=value=>{state.value=value;state.paint(value,!!state.count);};
   state.press=optimistic(row.on_hand,show,async(next,before)=>{
    const memo=focusMemo(box);
    try{
     await write(TOOLS.organizersSet,{kind:'tool',id,name:row.name,on_hand:next},
      {before:{...row,on_hand:before},success:'Saved: '+row.name+(next?' is on hand.':' is not on hand.')});
    }finally{
     if(!--state.count){orgToggles.delete(id);state.paint(state.value,false);}
     if(UI.section==='tools')restoreFocus(memo);
    }
   });
   orgToggles.set(id,state);
  }
  state.count++;state.press(v=>!v);
 });
 return el('label',{class:'pw-org-stock'},box,'On hand');
}
function orgCard(type,row){
 const open=button([icon(type.icon),el('span',{},el('strong',{},row.name),el('small',{},plural(row.recipe_count,'recipe')))],
  ()=>visitOrganizer(type,row,open),{class:'pw-org-open','aria-label':row.name+', '+plural(row.recipe_count,'recipe')});
 const card=el('article',{class:'pw-org-card','data-item-id':row.id},open,type.kind==='tool'?orgOnHand(row):null);
 if(has(TOOLS.organizersSet)||has(TOOLS.organizersRemove)){
  const act=remove=>{menu.firstChild.focus({preventScroll:true});return orgForm(type,row,remove);};
  const menu=orgMenu([has(TOOLS.organizersSet)&&{label:'Rename',icon:'square-edit-outline',go:()=>act(false)},
   has(TOOLS.organizersRemove)&&{label:'Delete',icon:'delete',go:()=>act(true)}],{label:'Actions for '+row.name});
  card.append(menu);
 }
 return card;
}
function organizerList(type,ui){
 const pane=el('div',{class:'pw-pane pw-org-page'},recoveryNotice()),list=el('div',{class:'pw-org-groups'});
 const saved=collectionPlace();
 if(saved)organizerFind=saved.filter;
 function draw(query){
  organizerFind=query;list.replaceChildren();
  const groups=new Map(),q=query.toLowerCase().trim();
  for(const row of ui.records){
   if(!row.name.toLowerCase().includes(q))continue;
   const key=[...row.name][0].toUpperCase();
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  for(const [key,rows] of groups)list.append(el('section',{},el('h3',{},key),
   el('div',{class:'pw-org-cards'},rows.map(r=>orgCard(type,r)))));
  if(!groups.size)list.append(el('div',{class:'empty'},el('h3',{},'No '+type.label.toLowerCase()+(q?' found':' yet')),
   q?el('p',{},'Try a different search.'):null));
 }
 pane.append(orgSearch('Search '+type.label.toLowerCase(),'Search…',organizerFind,draw),
  orgHeading(type,type.label,has(TOOLS.organizersSet)?orgCreate(()=>orgForm(type)):null),list);
 draw(organizerFind);restoreCollectionPlace(pane,saved);
 return pane;
}
for(const [index,type] of ORG_TYPES.entries())registerView(type.page,{
 path:'recipes/'+type.page,drawer:{order:70+index,label:type.label,symbol:type.icon},
 list:TOOLS.organizersList,collection:type.page,args:()=>({kind:type.kind}),
 render:(_,ui)=>organizerList(type,ui),detail:noOrgDetail
});

// ---- Cookbooks ---------------------------------------------------------------------------------------
// A saved search allows any or all matches independently for each kind of organizer.
function cookbookPicker(type,rows,filter){
 const selected=[...(filter[type.ids]||[])],choices=new Map(rows.map(row=>[row.id,row.name]));
 const mode=select([['any','Any of'],['all','All of']],filter[type.all]?'all':'any',{'aria-label':'Match '+type.label.toLowerCase()});
 const add=select([['','Add '+type.kind+'…'],...choices],'',{'aria-label':type.label});
 const chips=el('div',{class:'pw-cb-picks'});
 function draw(){
  for(const option of add.options)option.disabled=selected.includes(option.value);
  chips.replaceChildren(...selected.map((id,i)=>{
   const name=choices.get(id)||'Unavailable '+type.kind;
   return el('span',{class:'pw-chip'},name,button(icon('close',{size:16}),()=>{
    selected.splice(i,1);draw();add.focus();
   },{'aria-label':'Remove '+name}));
  }));
 }
 add.addEventListener('change',()=>{if(add.value&&!selected.includes(add.value))selected.push(add.value);add.value='';draw();});
 draw();
 const node=el('div',{class:'pw-cb-picker'},el('span',{},icon(type.icon,{size:19}),type.label),mode,add,chips);
 node.read=()=>{
  if(selected.length>20)throw orgProblem('Choose at most 20 '+type.label.toLowerCase()+'.');
  if(selected.some(id=>!choices.has(id)))throw orgProblem('Remove the unavailable '+type.kind+' before saving.');
  return {[type.ids]:selected,[type.all]:mode.value==='all'};
 };
 return node;
}
async function cookbookDialog(book){
 if(document.querySelector('dialog[open]'))return;
 const since=moves;
 const lists=await organizerOptions();
 if(moved(since)||document.querySelector('dialog[open]'))return;
 const data=book||{},filter=data.filter||{};
 const name=textInput(data.name,{'aria-label':'Name'}),description=el('textarea',{rows:2,'aria-label':'Description'},data.description||'');
 const pickers=ORG_TYPES.map(t=>cookbookPicker(t,lists[t.page],filter));
 const query=textInput(filter.query,{'aria-label':'Search text'});
 const mine=el('input',{type:'checkbox',checked:!!holderId&&filter.favourites_of===holderId});
 const other=filter.favourites_of&&filter.favourites_of!==holderId?filter.favourites_of:null;
 const build=()=>({...(book?{id:book.id}:{}),name:orgName(name,'cookbook'),description:description.value.trim()||null,
  filter:Object.assign({query:query.value.trim()||null,favourites_of:mine.checked?holderId:other},...pickers.map(p=>p.read()))});
 const y=window.scrollY;
 const d=orgDialog({since,title:book?'Edit cookbook':'Create cookbook',tool:TOOLS.cookbooksSet,before:book,submitLabel:book?'Save':'Create',
  fields:[field('Name',name),field('Description',description),
   el('div',{class:'pw-cb-filters'},el('h3',{},icon('filter',{size:18}),'Filters'),pickers),
   field('Search text',query),holderId?el('label',{class:'pw-cb-only'},mine,'Only favourites of me'):null,
   other?el('small',{},'When unchecked, the cookbook keeps '+memberName(other)+'’s favourites.'):null],
  build,after:async()=>{
   if(!moved(since))announce('Saved: '+(book?'updated ':'created ')+name.value.trim()+'.');
   await refreshBooks();
   if(!moved(since)){
    window.scrollTo(0,y);
    if(book)document.querySelector('.pw-cb-row[data-item-id="'+window.CSS.escape(book.id)+'"] .pw-cb-edit')?.focus({preventScroll:true});
   }
  }},book?'square-edit-outline':'book-outline',lists);
 d.classList.add('pw-cb-dialog');
 if(book&&has(TOOLS.cookbooksRemove)){
  const remove=button([icon('delete',{size:18}),'Delete'],()=>{
   if(d.hasAttribute('aria-busy'))return;
   // A confirmation replaces the editor. Cancelling it restores even an incomplete draft.
   d.close();
   const confirm=orgDialog({title:'Delete '+book.name+'?',tool:TOOLS.cookbooksRemove,before:book,danger:true,submitLabel:'Delete',
    note:'The recipes will stay in your recipe box.',build:()=>({id:book.id}),
    after:async()=>{if(!moved(since))announce('Saved: deleted '+book.name+'.');await refreshBooks();},onCancel:()=>{
     if(!moved(since)&&!document.querySelector('dialog[open]')){document.body.append(d);d.showModal();remove.focus();}
    }},'delete');
   confirm.classList.add('pw-cb-confirm');
  },{class:'pw-cb-delete'});
  d.querySelector('.form-actions button[type=submit]').before(remove);
 }
}
registerCreate(50,'Cookbook','Save a collection of recipes',()=>cookbookDialog(),TOOLS.cookbooksSet);

// Positions are positive integers, with ties ordered by name then ID. Prefer a free integer, then a
// tie that gives the exact requested order. In an adjacent swap either book can be the one moved.
function cookbookMove(books,from,to){
 const order=[...books],moved=order.splice(from,1)[0];order.splice(to,0,moved);
 function positionFor(book){
  const i=order.indexOf(book),prev=order[i-1],next=order[i+1];
  const compare=(a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
  const low=prev?prev.position+(compare(prev,book)>0?1:0):1;
  const high=next?next.position-(compare(book,next)>0?1:0):Number.MAX_SAFE_INTEGER;
  if(low>high)return null;
  const position=!next?prev.position+100:Math.floor(((prev?.position||0)+next.position)/2);
  return {book,position:Math.max(low,Math.min(position,high))};
 }
 return positionFor(moved)||(Math.abs(from-to)===1?positionFor(books[to]):null);
}
let cookbookMoving=false;
async function reorderCookbook(books,from,to){
 if(cookbookMoving||from===to||to<0||to>=books.length)return;
 const target=cookbookMove(books,from,to),movedBook=books[from],since=moves;
 const handle=()=>document.querySelector('.pw-cb-row[data-item-id="'+window.CSS.escape(movedBook.id)+'"] .pw-cb-move>button');
 if(!target){
  handle()?.focus({preventScroll:true});
  UI.error(Error('There is no free position for '+movedBook.name+' here. Move a neighbouring cookbook first.'));
  return;
 }
 const {book,position}=target,wrap=handle()?.closest('.pw-cb-row'),list=wrap?.closest('.pw-cb-list'),y=window.scrollY;
 cookbookMoving=true;wrap?.setAttribute('aria-busy','true');
 if(list)list.inert=true;
 try{
  await write(TOOLS.cookbooksSet,{id:book.id,name:book.name,position},{before:book,success:'Saved: moved '+movedBook.name+'.'});
  await refreshBooks();
 }finally{
  cookbookMoving=false;wrap?.removeAttribute('aria-busy');
  if(list)list.inert=false;
  if(!moved(since)){
   window.scrollTo(0,y);handle()?.focus({preventScroll:true});
  }
 }
}
function cookbookHandle(books,from){
 const book=books[from],move=to=>reorderCookbook(books,from,to);
 const menu=orgMenu([{label:'Move up',icon:'arrow-up',disabled:!from,go:()=>move(from-1)},
  {label:'Move down',icon:'arrow-down',disabled:from===books.length-1,go:()=>move(from+1)}],
  {label:'Move '+book.name,iconName:'drag',cls:'pw-cb-move'});
 const handle=menu.firstChild;
 handle.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown');
 handle.title='Drag to reorder, or choose Move up or Move down';
 handle.addEventListener('keydown',e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault();if(!e.repeat)move(from+(e.key==='ArrowUp'?-1:1)).catch(UI.error);
  }
 });
 let drag=null,dropped=false;
 handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||cookbookMoving)return;
  dropped=false;
  const rows=[...handle.closest('.pw-cb-list').querySelectorAll('.pw-cb-row')];
  drag={rows,start:e.clientY,to:from,id:e.pointerId};
  handle.setPointerCapture(e.pointerId);
 });
 handle.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.id||(!dropped&&Math.abs(e.clientY-drag.start)<5))return;
  if(!dropped){closeKebab();dropped=true;drag.rows[from].classList.add('pw-cb-dragging');}
  const {rows}=drag;
  rows[drag.to].removeAttribute('data-drop');
  const to=rows.findIndex(r=>e.clientY<r.getBoundingClientRect().bottom);
  drag.to=to<0?rows.length-1:to;
  if(drag.to!==from)rows[drag.to].dataset.drop=drag.to<from?'before':'after';
  if(e.clientY<82||e.clientY>innerHeight-40)window.scrollBy(0,e.clientY<82?-24:24);
 });
 function finish(e){
  if(e.pointerId!==drag?.id)return;
  const {rows,to}=drag;drag=null;
  rows[from].classList.remove('pw-cb-dragging');rows[to].removeAttribute('data-drop');
  if(dropped&&e.type==='pointerup')move(to).catch(UI.error);
 }
 for(const event of ['pointercancel','lostpointercapture','pointerup'])handle.addEventListener(event,finish);
 handle.addEventListener('click',e=>{if(dropped&&e.detail){e.stopImmediatePropagation();dropped=false;}},true);
 return menu;
}
function cookbookList(_,ui){
 const books=ui.records;
 const pane=el('div',{class:'pw-pane pw-cb-page'},recoveryNotice(),
  orgTitle('Cookbooks','Save a search as a cookbook to keep matching recipes together. Each cookbook appears in the drawer and updates as recipes change.'),
  has(TOOLS.cookbooksSet)?orgCreate(e=>orgBusy(e.currentTarget,()=>cookbookDialog())):null);
 const list=el('div',{class:'pw-cb-list'});
 for(const [i,book] of books.entries()){
  const open=button([icon('book-outline',{size:36}),el('span',{},book.name,el('small',{},plural(book.recipe_count,'recipe')))],
   ()=>{keepCollectionPlace(open);moves++;return visitCookbook(book.id);},{class:'pw-cb-open'});
  list.append(el('article',{class:'pw-cb-row','data-item-id':book.id},open,
   has(TOOLS.cookbooksSet)?roundButton('square-edit-outline','Edit '+book.name,e=>orgBusy(e.currentTarget,()=>cookbookDialog(book)),{class:'pw-cb-edit'}):null,
   has(TOOLS.cookbooksSet)&&books.length>1?cookbookHandle(books,i):null));
 }
 if(!books.length)list.append(el('div',{class:'empty'},el('h3',{},'No cookbooks yet')));
 pane.append(list);restoreCollectionPlace(pane,collectionPlace());
 return pane;
}
registerView('cookbooks',{path:'cookbooks',drawer:{order:60,label:'Cookbooks',symbol:'book-open-page-variant'},
 list:TOOLS.cookbooksList,collection:'cookbooks',render:cookbookList,detail:noOrgDetail,
 parse:r=>{
  if(!ID.test(r.parts[0]||''))return;
  r.section='cookbook';cookbookId=r.parts[0];parseBookOrder(r.query);
 }});

// ---- A cookbook or an organizer's recipes -------------------------------------------------------------
// A history entry knows where its grid was. Keep no recipe data in history. On return, read as many
// pages as the person had reached, then focus the card and restore the exact scroll position.
let collectionReturn=null;
window.addEventListener('popstate',e=>{collectionReturn=e.state?.pwCollection||null;});
function keepCollectionPlace(opener,count=0){
 const id=opener?.closest('[data-record-id],[data-item-id]');
 const place={hash:location.hash,y:scrollY,id:id?.dataset.recordId||id?.dataset.itemId,count,
  random:opener?.matches('.pw-cb-random'),filter:organizerFind,query:searchBox()?.value||''};
 window.history.replaceState({...window.history.state,pwCollection:place},'');
}
function collectionPlace(){
 const saved=collectionReturn;collectionReturn=null;
 return saved?.hash===location.hash?saved:null;
}
function restoreCollectionPlace(pane,saved,more){
 if(!saved)return;
 requestAnimationFrame(async()=>{
  try{
   while(pane.isConnected&&more&&pane.querySelectorAll('[data-record-id]').length<saved.count&&await more()){}
   if(!pane.isConnected)return;
   window.scrollTo(0,saved.y);
   const id=window.CSS.escape(saved.id||'');
   const card=pane.querySelector(saved.random?'.pw-cb-random':'[data-record-id="'+id+'"],[data-item-id="'+id+'"]');
   const control=card?.matches('a,button,[tabindex]')?card:card?.querySelector('a,button,[tabindex]');
   if(control&&(!document.activeElement||document.activeElement===document.body))control.focus({preventScroll:true});
  }catch(err){UI.error(err);}
 });
}
function collectionRecipe(recipe,opener,count){
 keepCollectionPlace(opener,count);moves++;
 location.hash='#/'+(recipe.state==='archived'?'archived':'recipes')+'/'+encodeURIComponent(recipe.id);
}
function collectionGrid(pane,ui,page){
 const saved=collectionPlace(),grid=el('div',{class:'pw-rgrid'});
 const {items,tool,args}=page;
 let next=page.next_offset,running=null;
 function append(rows){
  learnTitles(rows);
  for(const r of rows){
   const card=recipeCard(r,ui);
   // The shared card normally selects a recipe inside the current view. Here primary activation goes
   // to the recipe address. Rating, favourite and menu presses still belong to the card.
   const visit=e=>{
    if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
    if(e.target.closest('.pw-kebab,.pw-stars,.pw-heart,[aria-haspopup],input,select,textarea'))return;
    e.preventDefault();e.stopImmediatePropagation();
    collectionRecipe(r,card,grid.children.length);
   };
   card.addEventListener('click',visit,true);card.addEventListener('keydown',visit,true);
   grid.append(card);
  }
 }
 append(items);pane.append(grid);
 if(!items.length)pane.append(el('div',{class:'empty'},el('h3',{},'No recipes here'),el('p',{},'No recipes match these filters.')));
 const load=button('Load more recipes',more,{class:'pw-btn plain'}),foot=el('div',{class:'pw-more-recipes'},load);
 let observer;
 function more(){
  if(running)return running;
  if(next==null||!pane.isConnected)return Promise.resolve(false);
  const since=moves;
  load.disabled=true;load.textContent='Loading…';grid.setAttribute('aria-busy','true');
  running=ui.call(tool,{...args,offset:next,limit:PAGE}).then(r=>{
   if(moved(since)||!pane.isConnected)return false;
   append(r.items);next=r.next_offset;
   if(next==null){observer?.disconnect();foot.remove();}else load.dataset.next=String(next);
   return r.items.length>0;
  }).finally(()=>{running=null;load.disabled=false;load.textContent='Load more recipes';grid.removeAttribute('aria-busy');});
  return running;
 }
 if(next!=null){
  pane.append(foot);load.dataset.next=String(next);
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{
    if(!pane.isConnected)observer.disconnect();
    else if(entries.some(e=>e.isIntersecting))more().catch(ui.error);
   },{rootMargin:'200px'});
   observer.observe(foot);
  }
 }
 restoreCollectionPlace(pane,saved,more);
 return pane;
}
// The shared client exposes only the rows of its first page. Read one extra row to distinguish a
// completely full last page. Every subsequent page uses the next_offset returned by the tool.
function firstCollectionPage(tool,args,rows){
 return {items:rows.slice(0,PAGE),next_offset:rows.length>PAGE?PAGE:null,tool,args};
}
const organizerArgs=()=>({[organizerType.ids]:[organizerId]});
registerView('organizer',{path:'recipes/organizer',drawer:{order:72,label:'Organizer recipes'},
 list:TOOLS.search,collection:'items',args:()=>({...organizerArgs(),offset:0,limit:PAGE+1}),
 route:()=> 'recipes/'+organizerType.kind+'/'+encodeURIComponent(organizerId),
 routeKey:()=> 'organizer/'+organizerType?.kind+'/'+organizerId,
 reset:()=>{organizerType=null;organizerId=null;organizerFind='';},
 load:async ui=>{
  const type=organizerType,id=organizerId;
  const linked=ui.records[0]?.[type.kind==='tag'?'organizer_tags':type.page];
  const rows=linked||await organizerOptions(type.kind);
  return {organizer:rows.find(r=>r.id===id)};
 },
 render:(_,ui)=>{
  const pane=el('div',{class:'pw-pane pw-org-grid'});
  pane.append(orgHeading(organizerType,ui.aux.organizer?.name||organizerType.label));
  return collectionGrid(pane,ui,firstCollectionPage(TOOLS.search,organizerArgs(),ui.records));
 },detail:noOrgDetail});

const BOOK_SORT=[
 ['name','Alphabetical','order-alphabetical-ascending'],['created','Created','new-box'],['last_made','Last Made','chef-hat'],
 ['rating','Rating','star'],['total_time','Total Time','clock-time-four-outline'],['updated','Updated','content-save-edit'],
 ['random','Random','dice-multiple']
];
const bookSeed=()=>crypto.randomUUID().replaceAll('-','').slice(0,16);
const bookDefault=()=>({order_by:'created',order_direction:'desc'});
let bookOrder=bookDefault();
function parseBookOrder(query){
 const order=query.get('order');
 if(BOOK_SORT.some(([key])=>key===order))bookOrder.order_by=order;
 if(query.get('dir')==='asc')bookOrder.order_direction='asc';
 if(bookOrder.order_by==='random')bookOrder.seed=query.get('seed')?.slice(0,100)||bookSeed();
 if(searchBox()&&collectionReturn?.hash===location.hash)searchBox().value=collectionReturn.query;
}
function cookbookRoute(q){
 if(bookOrder.order_by!=='created'||bookOrder.order_direction!=='desc'){
  q.set('order',bookOrder.order_by);q.set('dir',bookOrder.order_direction);
 }
 if(bookOrder.seed)q.set('seed',bookOrder.seed);
 return 'cookbooks/'+encodeURIComponent(cookbookId);
}
function bookFilters(book){
 const filter=Object.fromEntries(Object.entries(book.filter).filter(([,value])=>value!=null));
 const query=[filter.query,searchBox()?.value.trim()].filter(Boolean).join(' ');
 if(query.length>200)throw orgProblem('Use at most 200 characters for the saved search and the search box together.');
 if(query)filter.query=query;
 return filter;
}
function bookActions(book,ui){
 const asc=bookOrder.order_direction==='asc',direction=asc?'Sort Descending':'Sort Ascending';
 const name=BOOK_SORT.find(([key])=>key===bookOrder.order_by)[1];
 async function sort(key,dir){
  const old=bookOrder,since=moves;
  bookOrder={order_by:key,order_direction:dir,...(key==='random'?{seed:bookSeed()}:{})};
  // Closing the menu exposes the cards below it. The second tap of a double tap must not open one.
  const pane=order.closest('.pw-cb-grid'),grid=pane?.querySelector('.pw-rgrid');
  if(pane)pane.inert=true;
  grid?.setAttribute('aria-busy','true');
  try{await ui.refresh();}
  catch(err){if(!moved(since))bookOrder=old;throw err;}
  finally{
   grid?.removeAttribute('aria-busy');
   if(pane)pane.inert=false;
   if(!moved(since))document.querySelector('.pw-cb-sort>button')?.focus({preventScroll:true});
  }
 }
 const order=kebab([{label:direction,icon:asc?'sort-variant':'sort-reverse-variant',go:()=>sort(bookOrder.order_by,asc?'desc':'asc')},
  ...BOOK_SORT.map(([key,label,icon])=>({label,icon,go:()=>sort(key,key==='name'?'asc':'desc')}))],
  {label:'Sort by '+name,iconName:asc?'sort-reverse-variant':'sort-variant',cls:'pw-cb-sort'});
 order.firstChild.append(el('span',{},name));
 const random=button([icon('dice-multiple',{size:20}),'Random'],async()=>{
  const seed=bookSeed(),since=moves;
  document.body.dataset.pwSeed=seed;
  random.disabled=true;random.setAttribute('aria-busy','true');
  try{
   const r=await ui.call(TOOLS.random,{...bookFilters(book),seed});
   if(!moved(since)&&random.isConnected)collectionRecipe(r.recipe,random);
  }catch(e){
   if(!moved(since))ui.error(e.code==='no_match'?Error('No recipe matches the search and filters.'):e);
  }finally{random.disabled=false;random.removeAttribute('aria-busy');}
 },{class:'pw-cb-random','aria-label':'Random'});
 return el('div',{class:'pw-cb-actions'},has(TOOLS.random)?random:null,order);
}
registerView('cookbook',{path:'cookbooks/',drawer:{order:80,label:'Cookbook'},recipeSearch:true,
 list:TOOLS.cookbooksGet,collection:'items',args:()=>({id:cookbookId,...bookOrder,limit:PAGE+1,offset:0}),
 route:cookbookRoute,routeKey:()=> 'cookbook/'+cookbookId+'/'+JSON.stringify(bookOrder),
 reset:()=>{cookbookId=null;bookOrder=bookDefault();},
 load:async(ui,read)=>{
  const id=cookbookId,order=bookOrder,rows=ui.records;
  let book=(await loadCookbooks()).find(b=>b.id===id);
  if(!book)book=(await read(TOOLS.cookbooksGet,{id,limit:1})).cookbook;
  // cookbooks.get accepts ordering but no extra text. With an app-bar search, combine its words with
  // the saved search and send them to the same recipe matcher. Never filter just the visible page.
  if(searchBox()?.value&&has(TOOLS.search)){
   const args={...bookFilters(book),...order};
   return {book,page:{...await read(TOOLS.search,{...args,offset:0,limit:PAGE}),tool:TOOLS.search,args}};
  }
  return {book,page:firstCollectionPage(TOOLS.cookbooksGet,{id,...order},rows)};
 },
 render:(_,ui)=>{
  const {book,page}=ui.aux;
  const pane=el('div',{class:'pw-pane pw-cb-grid'},orgHeading({icon:'book-outline'},book.name),
   book.description?el('p',{class:'pw-cb-desc'},book.description):null,bookActions(book,ui));
  return collectionGrid(pane,ui,page);
 },detail:noOrgDetail});

// ---- Recipe Finder -----------------------------------------------------------------------------------
// The address holds only explicit choices. Pantry stock and available tools are evaluated by the App
// on every read, independently of the foods and tools someone picked here.
const finderDefaults=()=>({ingredient_ids:[],tool_ids:[],max_missing_ingredients:5,max_missing_tools:5,
 use_pantry:true,use_tools_on_hand:true,include_archived:false});
let finderState=finderDefaults();
function parseFinder(q){
 const ids=(key,limit)=>[...new Set((q.get(key)||'').split(',').filter(x=>ID.test(x)))].slice(0,limit);
 const max=k=>/^\d+$/.test(q.get(k))&&Number(q.get(k))<=50?Number(q.get(k)):5;
 finderState={ingredient_ids:ids('ing',100),tool_ids:ids('tool',50),max_missing_ingredients:max('max'),max_missing_tools:max('maxTools'),
  use_pantry:q.get('pantry')!=='0',use_tools_on_hand:q.get('onhand')!=='0',include_archived:q.get('archived')==='1'};
}
function finderRoute(q){
 const s=finderState;
 if(s.ingredient_ids.length)q.set('ing',s.ingredient_ids.join(','));
 if(s.tool_ids.length)q.set('tool',s.tool_ids.join(','));
 if(s.max_missing_ingredients!==5)q.set('max',s.max_missing_ingredients);
 if(s.max_missing_tools!==5)q.set('maxTools',s.max_missing_tools);
 if(!s.use_pantry)q.set('pantry','0');
 if(!s.use_tools_on_hand)q.set('onhand','0');
 if(s.include_archived)q.set('archived','1');
}
function finderError(e,tools){
 if(e.code==='unknown_ingredient')return 'An ingredient is no longer available. Choose the foods again.';
 if(e.code==='not_found'){
  const id=/^There is no tool with ID (.+)\.$/.exec(e.message)?.[1],tool=tools?.find(t=>t.id===id);
  return (tool?'“'+tool.name+'”':'A kitchen tool')+' was removed elsewhere. Remove it from the selected tools.';
 }
 return e.message;
}
async function finderApply(patch,tools=UI.aux.kitchenTools){
 const before=finderState,next={...before,...patch},since=moves;
 const problem=schemaProblem(schemas.get(TOOLS.finder),next);
 if(problem)throw orgProblem(problem);
 const results=document.querySelector('.pw-finder-results');
 results?.setAttribute('aria-busy','true');finderState=next;
 try{await UI.refresh();}
 catch(e){
  if(!moved(since)&&finderState===next)finderState=before;
  throw Object.assign(Error(finderError(e,tools)),{code:e.code});
 }finally{results?.removeAttribute('aria-busy');}
}
// These dialogs only perform reads. They share the form layout and the one-dialog guard with formDialog.
function finderDialog(since,title,image,fields,read,tools){
 if(moved(since)||document.querySelector('dialog[open]'))return;
 const memo=focusMemo(document.activeElement),error=el('p',{class:'form-error',role:'alert'});
 const submit=el('button',{type:'submit'},'Apply');
 const d=el('dialog',{class:'pw-filterdlg pw-finder-dialog','aria-label':title});
 const cancel=button('Cancel',()=>d.close());
 const form=el('form',{novalidate:true},el('h2',{},icon(image),title),el('div',{class:'fields'},fields),
  error,el('div',{class:'form-actions'},cancel,submit));
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(submit.disabled)return;
  error.textContent='';delete error.dataset.code;
  cancel.disabled=submit.disabled=true;d.setAttribute('aria-busy','true');submit.textContent='Finding recipes…';
  try{
   await finderApply(read(),tools);
   if(!moved(since)){d.close();restoreFocus(memo);}
  }catch(e){error.dataset.code=e.code||'request_failed';error.textContent=e.message;}
  finally{cancel.disabled=submit.disabled=false;d.removeAttribute('aria-busy');submit.textContent='Apply';}
 });
 d.addEventListener('cancel',e=>{if(submit.disabled)e.preventDefault();});
 d.addEventListener('close',()=>d.remove());
 d.append(form);document.body.append(d);d.showModal();
}
async function finderPicker(food){
 const since=moves,key=food?'ingredient_ids':'tool_ids',limit=food?100:50,label=food?'Foods':'Tools';
 const items=await (food?allIngredients():organizerOptions('tool'));
 if(moved(since))return;
 const selected=new Set(finderState[key].filter(id=>items.some(r=>r.id===id))),list=el('div',{class:'pw-finder-choices'});
 function draw(q){
  q=q.trim().toLowerCase();
  list.replaceChildren();
  for(const row of items){
   if(![row.name,...(row.aliases||[])].some(name=>name.toLowerCase().includes(q)))continue;
   const check=el('input',{type:'checkbox',value:row.id,checked:selected.has(row.id),'aria-label':row.name});
   check.addEventListener('change',()=>check.checked?selected.add(row.id):selected.delete(row.id));
   list.append(el('label',{},check,row.name,row.on_hand?el('small',{},'On hand'):null));
  }
  if(!list.childElementCount)list.append(el('p',{class:'muted'},'No matching '+label.toLowerCase()+'.'));
 }
 draw('');
 finderDialog(since,label,food?'food-apple':'pot-steam-outline',
  [orgSearch(food?'Search ingredients':'Search tools',food?'Search ingredients…':'Search tools…','',draw),list],()=>{
   if(selected.size>limit)throw orgProblem('Choose at most '+limit+' '+(food?'ingredients':'tools')+'.');
   return {[key]:[...selected]};
  },food?undefined:items);
}
function finderSettings(filtersOnly){
 const s=finderState,pantry=el('input',{type:'checkbox',checked:s.use_pantry}),stock=el('input',{type:'checkbox',checked:s.use_tools_on_hand});
 const archived=el('input',{type:'checkbox',checked:s.include_archived});
 const count=n=>numberInput(n,{min:0,max:50,step:1,inputmode:'numeric'});
 const foods=count(s.max_missing_ingredients),tools=count(s.max_missing_tools);
 const tick=(box,text)=>el('label',{class:'pw-finder-option'},box,text);
 function read(box,label){
  if(!Number.isInteger(box.valueAsNumber)||box.valueAsNumber<0||box.valueAsNumber>50)
   throw orgProblem('Enter a whole number from 0 to 50 for missing '+label+'.');
  return box.valueAsNumber;
 }
 finderDialog(moves,filtersOnly?'Add Filter':'Settings',filtersOnly?'filter':'cog',[
  filtersOnly?null:tick(pantry,'Use the pantry'),filtersOnly?null:tick(stock,'Use tools on hand'),
  el('div',{class:'pw-finder-limits'},field('Max missing ingredients',foods),field('Max missing tools',tools)),
  tick(archived,'Include archived')],()=>({use_pantry:pantry.checked,use_tools_on_hand:stock.checked,
   max_missing_ingredients:read(foods,'ingredients'),max_missing_tools:read(tools,'tools'),include_archived:archived.checked}));
}
function finderSelection(foods,tools){
 const s=finderState;
 const side=el('aside',{class:'pw-finder-side'});
 const action=(image,label,go)=>button([icon(image,{size:16}),label],go,{'aria-haspopup':'dialog',class:'pw-btn'});
 side.append(el('div',{class:'pw-finder-controls'},
  has(TOOLS.ingredients)?action('food-apple','Foods',e=>orgBusy(e.currentTarget,()=>finderPicker(true))):null,
  has(TOOLS.organizersList)?action('pot-steam-outline','Tools',e=>orgBusy(e.currentTarget,()=>finderPicker(false))):null,
  action('filter','Add Filter',()=>finderSettings(true)),action('cog','Settings',()=>finderSettings(false))));
 function remove(label,patch){
  return roundButton('close','Remove '+label,async e=>{
   const control=e.currentTarget,group=control.closest('section'),buttons=[...group.querySelectorAll('button')];
   const next=buttons[buttons.indexOf(control)+1]||buttons[buttons.indexOf(control)-1]||side.querySelector('button');
   const memo=focusMemo(next);
   await finderApply(patch);restoreFocus(memo);
  });
 }
 function selected(title,key,items){
  const section=el('section',{},el('h3',{},title));
  if(!s[key].length)section.append(el('p',{},'No ingredients selected'));
  const names=new Map(items.map(t=>[t.id,t.name]));
  for(const id of s[key]){
   const name=names.get(id)||'Unavailable';
   section.append(el('div',{},el('span',{},name),remove(name,{[key]:s[key].filter(x=>x!==id)})));
  }
  side.append(section);
 }
 selected('Selected Ingredients','ingredient_ids',foods);
 if(s.tool_ids.length)selected('Selected Tools','tool_ids',tools);
 const limits=el('section',{},el('h3',{},'Filters'));
 for(const [key,text] of [
  ['max_missing_ingredients','Max missing ingredients: '+s.max_missing_ingredients],
  ['max_missing_tools','Max missing tools: '+s.max_missing_tools],['use_pantry','Ignore pantry stock'],
  ['use_tools_on_hand','Ignore tools on hand'],['include_archived','Include archived']]){
  const value=finderDefaults()[key];
  if(value!==s[key])limits.append(el('div',{},el('span',{},text),remove(text,{[key]:value})));
 }
 if(limits.childElementCount>1)side.append(limits);
 return side;
}
function finderView(_,ui){
 const pane=el('div',{class:'pw-pane pw-finder-page'},recoveryNotice(),
  orgTitle('Recipe Finder','Choose the foods and tools you have. We’ll look for recipes that need the fewest extras. You can include pantry stock and set a limit on what’s missing.'));
 const results=el('section',{class:'pw-finder-results','aria-label':'Matching recipes','aria-live':'polite'});
 if(!ui.records.length)results.append(el('div',{class:'empty'},el('h3',{},'No recipes found'),
  el('p',{},'Try adding more ingredients or adjusting your filters.')));
 for(const {recipe:r,missing_ingredients:foods,missing_tools:tools} of ui.records){
  const missing=(text,rows)=>rows.length?el('span',{class:'pw-finder-chip'},text+rows.map(x=>x.name).join(', ')):null;
  const card=button([thumb(r.id,r.title,'m'),el('span',{class:'pw-finder-text'},el('strong',{},r.title),
   r.state==='archived'?el('span',{class:'pw-state'},'Archived'):null,
   missing('Missing: ',foods),missing('Tools missing: ',tools),!foods.length&&!tools.length?el('span',{class:'pw-finder-ready'},icon('check',{size:17}),'Everything on hand'):null)],
   ()=>collectionRecipe(r,card),{class:'pw-finder-card','data-record-id':r.id});
  results.append(card);
 }
 pane.append(el('div',{class:'pw-finder-columns'},finderSelection(ui.aux.foods,ui.aux.kitchenTools),results));
 restoreCollectionPlace(pane,collectionPlace());return pane;
}
registerView('finder',{path:'recipes/finder',drawer:{order:20,label:'Recipe Finder',symbol:'magnify'},
 list:TOOLS.finder,collection:'items',args:()=>finderState,route:finderRoute,routeKey:()=> 'finder/'+JSON.stringify(finderState),
 reset:()=>{finderState=finderDefaults();},
 load:async()=>{
  const [foods,kitchenTools]=await Promise.all([finderState.ingredient_ids.length&&has(TOOLS.ingredients)?allIngredients():[],
   finderState.tool_ids.length?organizerOptions('tool'):[]]);
  return {foods,kitchenTools};
 },render:finderView,detail:noOrgDetail});

// A small drawing in the same palette as the page illustrations. Both pages start with a recipe
// book, with a magnifier for Finder and a bookmark for Cookbooks. All shapes are fixed, local SVG.
function orgTitle(title,text){
 const svg=document.createElementNS(SVG_NS,'svg');
 svg.setAttribute('viewBox','0 0 140 110');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','pw-org-art');
 function shape(tag,attrs){
  const node=document.createElementNS(SVG_NS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  svg.append(node);
 }
 shape('circle',{cx:70,cy:53,r:50,fill:'#eff7f1'});
 shape('ellipse',{cx:69,cy:99,rx:54,ry:4,fill:'#d7eade'});
 shape('path',{d:'M17 37Q44 31 70 42Q96 31 123 37V91Q100 86 70 97Q40 86 17 91Z',fill:'#205f45'});
 shape('path',{d:'M22 30Q49 24 70 38Q91 24 118 30V84Q92 80 70 93Q48 80 22 84Z',fill:'#fffaf1',stroke:'#2e7d57','stroke-width':2.5,'stroke-linejoin':'round'});
 shape('path',{d:'M70 38V91M30 63L58 66M30 72L50 74M81 47L108 43M81 57L106 53M81 67L97 65',fill:'none',stroke:'#b4cbbf','stroke-width':3,'stroke-linecap':'round'});
 shape('path',{d:'M44 43C32 36 31 53 39 56Q44 54 48 56C56 53 56 36 44 43',fill:'#da7151'});
 shape('path',{d:'M44 43Q44 35 52 36Q50 42 44 43',fill:'#2e7d57'});
 if(title==='Recipe Finder'){
  shape('path',{d:'M101 53L123 78',stroke:'#9b613c','stroke-width':10,'stroke-linecap':'round'});
  shape('circle',{cx:87,cy:36,r:22,fill:'#cce7df','fill-opacity':.8,stroke:'#285e51','stroke-width':5});
  shape('path',{d:'M74 36Q74 25 86 23',fill:'none',stroke:'#fff','stroke-width':4,'stroke-linecap':'round'});
 }else shape('path',{d:'M87 30L87 64L95 56L103 61V28Q95 28 87 30',fill:'#e2a33b'});
 return el('header',{class:'pw-title pw-org-title'},svg,el('h2',{},title),el('p',{},text));
}

addCss(`
/* Full-width search and alphabetized organizer cards. */
.pw-org-notice{display:flex;align-items:center;gap:10px;padding:12px 16px;margin-bottom:16px;color:#b32423;background:#fff3f2;overflow-wrap:anywhere}
body[data-app=platewright] .pw-org-search{display:flex;align-items:center;gap:10px;height:56px;padding:0 12px;border:1px solid #999;border-radius:4px;color:#666;background:white}
body[data-app=platewright] .pw-org-search:focus-within{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);color:var(--accent)}
body[data-app=platewright] .pw-org-search input{flex:1;padding:0;border:0;outline:none;font-size:16px;height:42px;color:#212121;background:transparent}
.pw-org-head{display:flex;align-items:center;gap:16px;min-height:40px;margin:16px 0}
.pw-org-head h2{display:flex;align-items:center;gap:32px;font-size:20px;font-weight:400;letter-spacing:0;margin-right:auto;min-width:0}
body[data-app=platewright] .pw-org-head h2,body[data-app=platewright] .pw-cb-desc{overflow-wrap:anywhere}
body[data-app=platewright] .pw-org-dialog form>.muted{overflow-wrap:anywhere}
.pw-org-head button{flex:none}
.pw-org-groups h3{border-bottom:1px solid #e0e0e0;font-size:22px;font-weight:400;margin:16px 0 20px;padding-bottom:6px}
.pw-org-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 24px}
.pw-org-card,.pw-cb-row{display:flex;align-items:center;gap:4px;background:white;min-width:0;padding:0 8px 0 0;border:1px solid #eee;border-left:5px solid var(--accent);box-shadow:var(--el1);border-radius:4px}
.pw-org-card:has(.pw-kmenu),.pw-cb-row:has(.pw-kmenu){position:relative;z-index:3}
.pw-org-card:has(.pw-org-stock){display:grid;grid-template-columns:minmax(0,1fr) auto;row-gap:0}
.pw-org-card .pw-kebab{grid-column:2;grid-row:1}
.pw-org-card .pw-org-stock{grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:4px 12px 8px 12px;font-size:14px;color:#4b4b4b;min-height:36px}
.pw-org-stock:has(input){cursor:pointer}
.pw-org-stock input,.pw-cb-only input,.pw-finder-option input,.pw-finder-choices input{width:18px;height:18px;accent-color:var(--accent);margin:0;flex:none}
body[data-app=platewright] .pw-kmenu.pw-org-above{top:auto;bottom:100%}
body[data-app=platewright] .pw-org-card .pw-kmenu{min-width:152px}
.pw-org-card .pw-kmenu button:last-child,.pw-org-card .pw-kmenu button:last-child .pw-icon{color:#ab2924}
.pw-org-open,.pw-cb-open{display:flex;flex:1;min-width:0;align-items:center;gap:24px;align-self:stretch;min-height:56px;padding:6px 8px;background:none;border:0;border-radius:0;text-align:left;font-size:20px}
.pw-org-open:hover,.pw-cb-open:hover,.pw-finder-card:hover{background:#f5f9f6}
body[data-app=platewright] :is(.pw-org-open,.pw-cb-open,.pw-finder-text,.pw-cb-picks,.pw-finder-side,.pw-finder-choices) :is(span,strong,label){overflow-wrap:anywhere;min-width:0}
.pw-org-open strong,.pw-finder-card strong{font-weight:400}
.pw-org-open small,.pw-cb-open small{font-size:13px;color:#616161;margin-top:2px}
.pw-org-card .pw-round,.pw-cb-row .pw-round{color:#565656}
.pw-org-page .pw-round,.pw-cb-row .pw-round,.pw-nav-settings button{flex:none}
body[data-app=platewright] .pw-org-grid .pw-org-head,body[data-app=platewright] .pw-cb-grid .pw-org-head{margin:4px 0 12px}
body[data-app=platewright] .pw-cb-grid .pw-org-head h2{gap:22px}
.pw-cb-desc{color:#555;white-space:pre-wrap;line-height:1.5}
.pw-cb-actions{display:flex;gap:18px;align-items:center;justify-content:flex-end;margin:8px 0 16px}
body[data-app=platewright] .pw-cb-actions .pw-cb-sort>.pw-round,.pw-cb-random{display:inline-flex;align-items:center;gap:8px;background:transparent;height:40px;width:auto;border:0;border-radius:4px;padding:0 12px;font-size:14px}
body[data-app=platewright] .pw-cb-actions .pw-cb-sort>.pw-round:hover,.pw-cb-random:hover{background:var(--soft)}
.pw-cb-actions .pw-kmenu{min-width:214px;max-height:60vh;overflow:auto}
.pw-cb-grid .pw-rgrid[aria-busy],.pw-finder-results[aria-busy],.pw-cb-row[aria-busy]{opacity:.6}
body[data-app=platewright] :is(.pw-cb-edit,.pw-cb-random,.pw-finder-controls button,.pw-cb-page>button)[aria-busy=true] .pw-icon{animation:pw-org-working 1s linear infinite}
@keyframes pw-org-working{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){body[data-app=platewright] :is(.pw-cb-edit,.pw-cb-random,.pw-finder-controls button,.pw-cb-page>button)[aria-busy=true] .pw-icon{animation:none;opacity:.5}}

/* Centered page drawing, title and introductory paragraph. */
.pw-org-art{width:132px;height:104px}
.pw-org-title{gap:14px;padding:8px 0 28px;margin-bottom:32px}
.pw-org-title p{max-width:none;justify-self:stretch;margin-top:24px;text-align:left;line-height:1.5}
.pw-cb-page{padding-inline:16px}
.pw-cb-list{display:grid;gap:10px;margin-top:8px}
.pw-cb-open{min-height:64px;font-size:21px;gap:12px;padding-inline:16px;color:#444}
.pw-cb-row{padding-right:14px}
body[data-app=platewright] .pw-cb-move>button{touch-action:none;cursor:grab;user-select:none}
.pw-cb-move .pw-kmenu{min-width:164px}
.pw-cb-dragging{opacity:.55}
.pw-cb-row[data-drop=before]{box-shadow:0 -4px var(--accent)}
.pw-cb-row[data-drop=after]{box-shadow:0 4px var(--accent)}
.pw-cb-dialog .fields{gap:14px}
.pw-cb-dialog .field textarea{min-height:68px}
.pw-cb-filters{display:grid;gap:10px}
.pw-cb-filters h3,.pw-cb-picker>span,.pw-cb-only,.pw-cb-delete,.pw-finder-option{display:flex;align-items:center;gap:8px}
.pw-cb-filters h3{border-bottom:1px solid #ddd;padding-bottom:8px;font-size:16px;font-weight:500}
.pw-cb-picker{display:grid;grid-template-columns:124px 116px minmax(0,1fr);align-items:center;gap:6px;font-size:14px}
.pw-cb-picker select{padding:8px;border-radius:4px}
.pw-cb-picks{grid-column:2/-1;min-width:0;display:flex;flex-wrap:wrap}
.pw-cb-picks .pw-chip{max-width:100%;min-width:0;overflow-wrap:anywhere}
.pw-cb-picks:empty{display:none}
.pw-cb-picks button{height:26px}
.pw-cb-dialog .pw-cb-delete{margin-left:auto;background:#fff;border:0;color:#b32423}
.pw-cb-dialog .pw-cb-delete:hover{background:#fdecea}
/* Only the fields scroll. A refusal always has space above the buttons, even on a phone. */
.pw-cb-dialog>form,.pw-finder-dialog>form{display:flex;flex-direction:column;max-height:inherit}
.pw-cb-dialog>form>.fields,.pw-finder-dialog>form>.fields{overflow-y:auto;overscroll-behavior:contain}
body[data-app=platewright] .pw-org-dialog .form-error,body[data-app=platewright] .pw-finder-dialog .form-error{padding:12px 20px;font-size:14px;background:#fff3f2;color:#b32423}
body[data-app=platewright] .pw-org-dialog .fields:empty{padding:8px 0}
body[data-app=platewright] .pw-cb-dialog[aria-busy=true] .pw-cb-delete{pointer-events:none;opacity:.5}

/* Finder controls and selections are at the left of the results (Mealie's Recipe Finder), above them on a phone. */
.pw-finder-columns{display:grid;grid-template-columns:232px minmax(0,1fr);gap:32px;padding:0 16px}
.pw-finder-side{grid-column:1;grid-row:1}
.pw-finder-controls{display:flex;flex-wrap:wrap;gap:8px;padding-bottom:10px;border-bottom:1px solid #ddd}
.pw-finder-controls button{background:var(--chip);padding:0 12px;height:32px;font-size:13px;gap:5px}
.pw-finder-controls button:last-child{background:var(--accent)}
.pw-finder-side h3,.pw-finder-results .empty h3{font-weight:400;font-size:21px;margin:18px 0 6px}
.pw-finder-side p,.pw-finder-results .empty p{font-size:14px;color:#444}
.pw-finder-side section>div{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #eee;font-size:15px}
.pw-finder-side .pw-round{flex:none;color:#666}
.pw-finder-side .pw-round .pw-icon{width:18px;height:18px}
.pw-finder-results{grid-column:2;grid-row:1;display:grid;align-content:start;gap:14px}
body[data-app=platewright] .pw-finder-results .empty{padding:8px 12px}
.pw-finder-card{display:flex;align-items:flex-start;min-height:150px;border:0;border-radius:4px;padding:0;background:#fff;text-align:left;box-shadow:var(--el1)}
.pw-finder-text{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;font-size:20px;min-width:0}
.pw-finder-chip,.pw-finder-ready{display:inline-flex;align-items:center;gap:6px;background:#fff2df;color:#794111;padding:4px 8px;font-size:14px;border-radius:4px;line-height:1.4}
.pw-finder-ready{color:#1e5b31;background:var(--soft)}
.pw-finder-choices{max-height:min(380px,46vh);overflow:auto;overscroll-behavior:contain}
.pw-finder-choices label{display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer;border-bottom:1px solid #eee}
.pw-finder-choices label:hover{background:var(--soft)}
.pw-finder-choices small{margin-left:auto}
.pw-finder-limits{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.pw-finder-option{min-height:32px;cursor:pointer}
@media(max-width:1150px){
 .pw-org-cards{grid-template-columns:repeat(2,minmax(0,1fr))}
 .pw-org-open{gap:14px}
 .pw-finder-columns{grid-template-columns:204px minmax(0,1fr);gap:16px;padding:0}
}
@media(max-width:760px){
 .pw-org-cards,.pw-finder-columns{grid-template-columns:minmax(0,1fr)}
 .pw-org-open{gap:24px}
 .pw-org-title{padding-top:8px}
 .pw-finder-side,.pw-finder-results{grid-row:auto;grid-column:1}
 .pw-finder-side{margin:0 16px 8px}
 .pw-finder-controls{justify-content:flex-end}
 .pw-finder-controls button{height:36px}
 .pw-finder-text{padding:12px;font-size:17px}
 .pw-finder-chip,.pw-finder-ready{font-size:13px}
 .pw-cb-open{font-size:18px;padding-left:12px;gap:8px}
 .pw-cb-row{padding-right:6px;gap:0}
 .pw-cb-picker{grid-template-columns:1fr minmax(0,1.1fr)}
 .pw-cb-picker>span{grid-column:1/-1}
 .pw-cb-picks{grid-column:1/-1}
 .pw-cb-dialog select,.pw-cb-dialog input,.pw-cb-dialog textarea,.pw-finder-limits input{font-size:16px}
 body[data-app=platewright] .pw-cb-dialog .form-actions{gap:4px}
 .pw-cb-dialog .form-actions button{padding:8px 10px}
 .pw-org-card .pw-org-stock{min-height:44px}
}
`);

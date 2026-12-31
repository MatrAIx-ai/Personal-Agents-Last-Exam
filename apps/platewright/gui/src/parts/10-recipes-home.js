// ---- Recipe box ---------------------------------------------------------------------------------------
// The shared list read asks for the first 32 results. Use the order of ui.records, since the shared client's
// "shown" copy is sorted by title, and pass the same filters, direction and random seed on to each next page.
const searchBox=()=>document.querySelector('.toolbar input[type=search]');
const HOME_ORDERS=[
 ['name','Alphabetical','order-alphabetical-ascending'],['created','Created','new-box'],
 ['last_made','Last Made','chef-hat'],['rating','Rating','star'],['total_time','Total Time','clock-time-four-outline'],
 ['updated','Updated','content-save-edit'],['random','Random','dice-multiple']
];
const HOME_FILTERS=[
 {label:'Categories',icon:'shape-outline',key:'category_ids',kind:'category',list:'categories',all:'require_all_categories'},
 {label:'Tags',icon:'tag-multiple-outline',key:'tag_ids',kind:'tag',list:'tags',all:'require_all_tags'},
 {label:'Tools',icon:'pot-steam-outline',key:'tool_ids',kind:'tool',list:'tools',all:'require_all_tools'},
 {label:'Favorites',icon:'heart',key:'favourites_of'},
 {label:'Total Time',icon:'clock-time-four-outline',key:'max_total_minutes'},
 {label:'Free of allergens',icon:'food-apple',key:'allergen_free',all:'strict'},
 {label:'Diet',icon:'silverware-fork-knife',key:'diet'},
 {label:'Keywords',icon:'tag-multiple-outline',key:'tags'}
];
const homeSeed=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
const homeDefaults=()=>({order:'created',dir:'desc',seed:null,list:false,favourites:false,filters:{}});
const homeDirection=order=>order==='name'?'asc':'desc';
let home=homeDefaults(),homeBack=null,homeReading=null,homeRatingSaves=0;
const homeQuery=()=>searchBox()?.value||'';
const homeKey=()=>JSON.stringify([home,homeQuery()]);
const homeFilters=(holder=holderId)=>({...home.filters,...(home.favourites&&holder?{favourites_of:holder}:{})});
const homeOrderArgs=()=>({order_by:home.order,order_direction:home.dir,...(home.seed?{seed:home.seed}:{})});
const filterArgs=()=>({...homeFilters(),...homeOrderArgs()});
const homeSearch=()=>({...filterArgs(),...(homeQuery()?{query:homeQuery()}:{})});

// Sort, view and the favourites collection have shareable addresses. Back also restores the search, other
// chips and the seed that belonged to this history entry, without putting search terms into the address.
function rememberHome(){
 if(!recipeOpen&&UI&&['recipes','archived'].includes(UI.section)&&ready(UI)){
  window.history.replaceState({...window.history.state,pwHome:{filters:home.filters,query:homeQuery(),seed:home.seed}},'');
 }
}
function homeRoute(q){
 if(recipeOpen)return;
 if(home.favourites)q.set('favourites','1');
 if(home.order!=='created'||home.dir!=='desc'){q.set('order',home.order);q.set('dir',home.dir);}
 if(home.list)q.set('view','list');
}
function parseHome({query:q}){
 const order=q.get('order'),dir=q.get('dir'),saved=window.history.state?.pwHome;
 if(HOME_ORDERS.some(([key])=>key===order))home.order=order;
 home.dir=['asc','desc'].includes(dir)?dir:homeDirection(home.order);
 home.list=q.get('view')==='list';home.favourites=q.get('favourites')==='1';
 if(home.order==='random')home.seed=saved?.seed||homeSeed();
 if(saved&&UI){
  home.filters=saved.filters;
  const box=searchBox();if(box)box.value=saved.query;
 }
}
function resetHome(){
 closeKebab();home=homeDefaults();homeReading=null;
}
async function readHomePage(page,read,limit=PAGE){
 // The archive tool filter includes active recipes. Follow its offsets, selecting archived results only.
 do{
  const result=await read(TOOLS.search,{...page.args,limit,offset:page.next});
  page.next=result.next_offset;
  const rows=page.archived?result.items.filter(r=>r.state==='archived'):result.items;
  learnTitles(rows);page.rows.push(...rows);
 }while(page.archived&&page.next!=null&&page.rows.length<limit);
}
async function loadHome(ui,read,aux){
 const archived=ui.section==='archived',key=homeKey();
 const page={archived,key,args:homeSearch(),rows:[],next:0,loading:false};
 // On a direct visit to favourites the account holder is first known here, from the mount's household
 // read. The initial unfiltered client records never reach the grid. The archive's built-in read also has
 // fixed arguments, so its ordered page is read here without changing the shared list registration.
 if(home.favourites&&!holderId){
  const holder=aux.household?.members.find(m=>m.account_holder);
  if(!holder)throw Error('The account holder could not be found.');
  page.args.favourites_of=holder.person_id;
 }
 if(archived||(home.favourites&&!holderId)){
  if(archived)page.args.include_archived=true;
  await readHomePage(page,read);
 }else{page.rows=ui.records.slice();page.next=recipeMore.next;}
 // A save refreshes the first page. Finish re-reading as far as the old grid before replacing it, so
 // even a control on a later page keeps its place, and a write that changed the order leaves no duplicates.
 const previous=ui.aux.homePage;
 if(!homeReading&&previous?.key===key&&previous.archived===archived){
  while(page.next!=null&&page.rows.length<previous.rows.length)await readHomePage(page,read);
 }
 let organizers=null;
 if(HOME_FILTERS.some(f=>f.kind&&page.args[f.key]?.length))organizers=await read(TOOLS.organizersList,{});
 // The shared write refresh prefers the saved recipe. If a different card was opened meanwhile,
 // use the mount's direct-visit selection so the later navigation wins, even beyond the first page.
 if(homeRatingSaves&&!wantRecipe){
  const route=parseRoute(location.hash);
  const id=homeBack?.since===moves&&homeBack.section===ui.section?homeBack.id:
   recipeOpen&&route?.section===ui.section&&route.parts[0];
  if(id){recipeOpen=true;wantRecipe=id;}
 }
 const active=document.activeElement;
 if(active?.matches('.pw-rsearch-input'))page.range=[active.selectionStart,active.selectionEnd,active.selectionDirection];
 if(!recipeOpen&&!homeReading&&previous?.key===key&&previous.archived===archived&&document.querySelector('.pw-home-pane')){
  page.place={y:window.scrollY,memo:focusMemo(active)};
 }
 return {homePage:page,homeOrganizers:organizers};
}
registerView('recipes',{route:homeRoute,parse:parseHome,reset:resetHome,routeKey:homeKey,load:loadHome});
registerView('archived',{route:homeRoute,parse:parseHome,routeKey:homeKey,load:loadHome});

// Change the search as one read. Leave the old grid and address in place on a refusal. Typing in the
// search or going to a different address supersedes an outstanding action.
async function changeHome(patch,opener,clearQuery=false){
 if(homeReading)return;
 const box=searchBox(),old=home,query=box.value,since=moves;
 const grid=document.querySelector('.pw-home-grid'),proposed={...home,...patch};
 rememberHome();
 if(clearQuery)box.value='';
 home=homeReading=proposed;
 grid?.setAttribute('aria-busy','true');
 try{
  await UI.refresh();
  if(moved(since)||home!==proposed)return;
  syncRoute();rememberHome();
  const twin=document.querySelector(opener);
  if(twin)restoreFocus(focusMemo(twin));
 }catch(e){
  if(moved(since)||home!==proposed)return;
  home=old;box.value=query;
  const twin=document.querySelector(opener);
  if(twin)restoreFocus(focusMemo(twin));
  UI.error(e);throw e;
 }finally{
  if(homeReading===proposed)homeReading=null;
  grid?.removeAttribute('aria-busy');
 }
}

// Kebab supplies the one-open rule, outside click and Escape. The small filter chooser is a non-modal
// dialog anchored to Add Filter. Choosing a field closes it before opening the field's form.
function homeMenu(cls,label,items,{glyph='dots-vertical',text='',current,filter=false}={}){
 let pressed;
 const wrap=kebab(items.map(item=>({...item,go:async()=>{
  if(!opener.isConnected||opener.dataset.pwRunning)return;
  opener.focus({preventScroll:true});
  // Kebab closes before the action runs. A second tap where its item was must not activate the
  // recipe or Random button underneath. Keep the rest of the page available for navigation.
  const since=moves,area=pressed,root=opener.closest('#records')||wrap;
  const repeat=e=>{
   if(area&&!moved(since)&&e.clientX>=area.left&&e.clientX<=area.right&&e.clientY>=area.top&&e.clientY<=area.bottom){
    e.preventDefault();e.stopPropagation();
   }
  };
  for(const type of ['pointerdown','click'])root.addEventListener(type,repeat,true);
  opener.dataset.pwRunning='1';opener.setAttribute('aria-busy','true');
  try{await item.go();}
  catch(e){if(!moved(since))throw e;}
  finally{
   for(const type of ['pointerdown','click'])root.removeEventListener(type,repeat,true);
   delete opener.dataset.pwRunning;opener.removeAttribute('aria-busy');
  }
 }})),{label,iconName:glyph,cls});
 const opener=wrap.firstElementChild;
 if(text)opener.append(el('span',{},text));
 opener.addEventListener('click',e=>{
  if(opener.dataset.pwRunning||homeReading||filter&&opener.getAttribute('aria-expanded')==='true')e.stopImmediatePropagation();
 },true);
 opener.addEventListener('click',()=>{
  const menu=wrap.querySelector('.pw-kmenu');if(!menu)return;
  if(filter){
   const pop=el('dialog',{class:'pw-filterdlg pw-home-choices','aria-label':label});
   menu.before(pop);pop.append(menu);openKebab.menu=pop;pop.show();
  }
  menu.addEventListener('click',e=>{pressed=e.detail&&e.target.closest('button')?.getBoundingClientRect();},true);
  const buttons=[...menu.querySelectorAll('button')];
  for(const b of buttons)if(b.textContent===current)b.setAttribute('aria-current','true');
  const rect=opener.getBoundingClientRect();
  if(!filter&&rect.left+menu.offsetWidth<=innerWidth-12)menu.classList.add('pw-home-left');
  if(rect.bottom+menu.offsetHeight>innerHeight-8&&rect.top>menu.offsetHeight+56)
   (filter?menu.parentElement:menu).classList.add('pw-home-above');
  menu.addEventListener('keydown',e=>{
   const i=buttons.indexOf(e.target),n=buttons.length;
   const next={ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
   if(next!=null){e.preventDefault();buttons[next].focus();}
   if(e.key==='Tab')closeKebab(true);
  });
 });
 return wrap;
}
function homeSort(){
 const asc=home.dir==='asc',label=HOME_ORDERS.find(([key])=>key===home.order)[1],focus='.pw-home-sort>button';
 const direction={label:asc?'Sort Descending':'Sort Ascending',icon:asc?'sort-variant':'sort-reverse-variant',
  go:()=>changeHome({dir:asc?'desc':'asc'},focus)};
 return homeMenu('pw-home-sort',label,[direction,...HOME_ORDERS.map(([order,label,icon])=>({label,icon,
  go:()=>changeHome({order,dir:homeDirection(order),seed:order==='random'?homeSeed():null},focus)}))],
  {glyph:asc?'sort-reverse-variant':'sort-variant',text:label,current:label});
}

// A filter is a read, and Add to List is a batch of independent writes. These two forms share the normal
// dialog layout and progress/error handling, but neither can submit the single write formDialog expects.
function homeForm({title,glyph,fields,submitLabel,busyLabel,submit,since,tool}){
 if(moved(since)||document.querySelector('dialog[open]'))return;
 closeKebab();closeMenu();
 const memo=focusMemo(document.activeElement);
 const d=el('dialog',{'aria-label':title,class:'pw-filterdlg pw-home-form','data-operation':tool});
 const error=el('p',{role:'alert',class:'form-error'}),apply=el('button',{type:'submit',class:'primary'},submitLabel);
 const cancel=button('Cancel',()=>d.close());
 const body=el('div',{class:'fields'},fields);
 const form=el('form',{novalidate:true},el('h2',{},icon(glyph),title),body,error,
  el('div',{class:'form-actions'},cancel,apply));
 d.addEventListener('cancel',e=>{if(apply.disabled)e.preventDefault();});
 d.addEventListener('close',()=>{d.remove();if(!d.dataset.replaced)restoreFocus(memo);});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(apply.disabled||!d.open)return;
  const active=document.activeElement;
  apply.disabled=cancel.disabled=body.inert=true;apply.textContent=busyLabel;d.setAttribute('aria-busy','true');
  error.textContent='';delete error.dataset.code;
  try{await submit();d.close();}
  catch(err){error.textContent=err.message;error.dataset.code=err.code||'form_check';}
  finally{
   apply.disabled=cancel.disabled=body.inert=false;apply.textContent=submitLabel;d.removeAttribute('aria-busy');
   if(d.open&&body.contains(active))active.focus({preventScroll:true});
  }
 });
 d.append(form);document.body.append(d);d.showModal();
}
const homeFilterFocus='.pw-home-filter>button';
function homeChoose(f,values,all){
 const filters={...home.filters};
 if(values==null||Array.isArray(values)&&!values.length)delete filters[f.key];else filters[f.key]=values;
 if(f.all){
  if(filters[f.key]&&all)filters[f.all]=true;else delete filters[f.all];
 }
 const problem=schemaProblem(schemas.get(TOOLS.search),filters);
 if(problem)throw Error(problem);
 return changeHome({filters},homeFilterFocus);
}
async function homeOptions(f){
 if(f.kind){
  // P3 supplies organizerOptions after integration. The same list read also works with just this part.
  const result=typeof organizerOptions==='function'?await organizerOptions(f.kind):await UI.call(TOOLS.organizersList,{kind:f.kind});
  const rows=Array.isArray(result)?result:result[f.list];
  return rows.map(r=>Array.isArray(r)?r:[r.id,r.name]);
 }
 if(f.key==='tags'){
  // Keywords belong to this collection even when its current search has no matches. Leave selected
  // keywords available to uncheck if a recipe has since left the collection.
  const archived=UI.section==='archived',args=homeOrderArgs();
  if(archived)args.include_archived=true;
  if(home.favourites)args.favourites_of=holderId;
  const page={archived,args,next:0,rows:[]};
  while(page.next!=null)await readHomePage(page,UI.call,100);
  const tags=new Set([...(home.filters.tags||[]),...page.rows.flatMap(r=>r.tags)]);
  return [...tags].sort().map(t=>[t,words(t)]);
 }
 return (f.key==='diet'?DIETS:ALLERGENS).map(v=>[v,cap(v)]);
}
async function homeField(f){
 if(f.key==='favourites_of')return changeHome({favourites:!home.favourites},homeFilterFocus);
 const since=moves,section=el('section',{class:'pw-fsect','data-filter':f.key});
 let submit;
 if(f.key==='max_total_minutes'){
  const minutes=numberInput(home.filters[f.key]??'',{min:0,step:1,'aria-label':'At most minutes in all'});
  section.append(field('At most (minutes)',minutes));
  submit=()=>{
   if(minutes.validity.badInput||minutes.value!==''&&(!Number.isSafeInteger(minutes.valueAsNumber)||minutes.valueAsNumber<0))
    throw Error('Enter a whole number of minutes, at least 0.');
   return homeChoose(f,minutes.value===''?null:minutes.valueAsNumber);
  };
 }else{
  const options=await homeOptions(f);if(moved(since))return;
  const box=checks(options,home.filters[f.key]||[]);
  const all=el('input',{type:'checkbox',checked:!!home.filters[f.all]});
  if(f.kind){
   all.setAttribute('role','switch');all.setAttribute('aria-label','Match all '+f.label.toLowerCase());
   section.append(el('label',{class:'pw-home-match'},el('span',{},'Any of'),all,el('span',{},'All of')));
  }
  section.append(options.length?box:el('p',{class:'muted'},'No '+f.label.toLowerCase()+' yet.'));
  if(f.all==='strict')section.append(el('label',{class:'pw-home-strict'},all,'Strict: leave out “may contain” too'));
  submit=()=>{
   const values=box.values(),max=schemas.get(TOOLS.search)?.properties[f.key]?.maxItems;
   if(values.length>max)throw Error('Choose at most '+max+' '+f.label.toLowerCase()+'.');
   return homeChoose(f,values,all.checked);
  };
 }
 homeForm({since,title:f.label,glyph:f.icon,fields:[section],submitLabel:'Apply',busyLabel:'Applying…',submit});
}
function homeFilterMenu(){
 const items=HOME_FILTERS.filter(f=>(!f.kind||has(TOOLS.organizersList))&&(f.key!=='favourites_of'||holderId))
  .map(f=>({label:f.label,icon:f.icon,go:()=>homeField(f)}));
 return homeMenu('pw-home-filter','Add Filter',items,{glyph:'filter',text:'Add Filter',filter:true});
}
function homeChips(organizers){
 const chips=[];
 const chip=(label,go)=>chips.push(el('span',{class:'pw-chip'},el('span',{},label),
  button(icon('close',{size:14}),go,{'aria-label':'Remove filter '+label})));
 for(const f of HOME_FILTERS){
  if(f.key==='favourites_of'&&home.favourites){
   chip('Favorites is one of '+holderName,()=>changeHome({favourites:false},homeFilterFocus));continue;
  }
  const chosen=home.filters[f.key];if(chosen==null)continue;
  if(f.kind){
   const names=chosen.map(id=>organizers?.[f.list].find(o=>o.id===id)?.name||'Unavailable');
   chip(f.label+(home.filters[f.all]?' · all of ':' · any of ')+names.join(', '),()=>homeChoose(f,[]));
  }else if(f.key==='max_total_minutes'){
   chip('At most '+chosen+' min',()=>homeChoose(f,null));
  }else for(const v of chosen){
   const label=f.key==='diet'?cap(v):f.key==='tags'?'Keyword: '+words(v):'No '+words(v)+(home.filters.strict?' (strict)':'');
   chip(label,()=>homeChoose(f,chosen.filter(x=>x!==v),home.filters[f.all]));
  }
 }
 if(!chips.length)return null;
 if(chips.length>1)chips.push(button('Clear filters',()=>changeHome({filters:{},favourites:false},homeFilterFocus),{class:'pw-home-clear'}));
 return el('div',{class:'pw-fchips','aria-label':'Active filters'},chips);
}

// Compare only the field the press changed. Another person's work on the recipe, or changing the
// favourite while rating it, does not invalidate a star press.
const homeRateTarget={
 record:a=>recipeOpen&&UI.selected?.id===a.id?UI.selected:
  UI.aux.homePage?.rows.find(r=>r.id===a.id)||UI.records.find(r=>r.id===a.id),
 read:async a=>{const result=await UI.call(TOOLS.recipe,{id:a.id});return {record:result.recipe,version:result.version};},
 fingerprint:r=>JSON.stringify([r.favourite,r.my_rating]),
 changeText:(a,before,now)=>{
  if('favourite' in a&&before.favourite!==now.favourite)
   return now.title+(now.favourite?' was added to':' was removed from')+' your favourites elsewhere';
  if('rating' in a&&before.my_rating!==now.my_rating)
   return 'Your rating of '+now.title+(now.my_rating==null?' was cleared':' changed to '+plural(now.my_rating,'star'))+' elsewhere';
  return null;
 }
};
// Cards and the recipe page share this one target: it compares only the field pressed.
registerWriteTarget(TOOLS.rate,homeRateTarget);
const homeSaving=new Map();
function homeFooter(r,ui){
 // Keep the optimistic controls while a later press is still queued. Release them before the last
 // refresh so it also picks up changes to the other field, including after a refused press.
 if(homeSaving.has(r.id))return homeSaving.get(r.id);
 const footer=el('footer',{class:'pw-home-foot'});
 if(has(TOOLS.rate)){
  let waiting=0,average=r.rating;
  const send=key=>async(value,before)=>{
   const args={id:r.id,[key]:value},problem=schemaProblem(schemas.get(TOOLS.rate),args);
   if(problem){UI.error(Error(problem));throw Error(problem);}
   const memo=focusMemo(document.activeElement),since=moves;
   waiting++;homeRatingSaves++;homeSaving.set(r.id,footer);footer.setAttribute('aria-busy','true');
   const settle=()=>{
    if(!--waiting){homeSaving.delete(r.id);footer.removeAttribute('aria-busy');}
   };
   try{
    const prior={...r,[key==='rating'?'my_rating':key]:before};
    const result=await write(TOOLS.rate,args,{before:prior,settle,success:'All changes saved'});
    average=result.average;
   }finally{
    homeRatingSaves--;sync();
    if(!moved(since)&&!recipeOpen)restoreFocus(memo);
   }
  };
  const heart=heartButton(r.favourite,send('favourite'),{size:18});
  const rating=stars(r.my_rating,{onRate:send('rating'),size:15,label:'Rate '+r.title});
  const buttons=[...rating.children];
  buttons.forEach((b,i)=>b.setAttribute('aria-label','Rate '+(i+1)+' of 5 stars'));
  const sync=()=>{
   const label=heart.getAttribute('aria-pressed')==='true'?'Remove from favourites':'Add to favourites';
   heart.title=label;heart.setAttribute('aria-label',label);
   const mine=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')+1;
   rating.classList.toggle('pw-home-average',!mine&&average!=null);
   rating.title=mine?'Your rating: '+mine+' of 5':average!=null?'Household average: '+average+' of 5':'Not rated';
   rating.setAttribute('aria-label','Rate '+r.title+'. '+rating.title);
   if(!mine)buttons.forEach((b,i)=>b.replaceChildren(icon(starName(i,average==null?null:Math.round(average*2)/2),{size:15})));
  };
  footer.append(heart,rating);sync();
  // The widgets also redraw on a refusal. Reflect both optimistic and restored values in the labels.
  new MutationObserver(sync).observe(footer,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 }else{
  const average=r.my_rating==null;
  const rating=stars(r.my_rating??r.rating,{average,size:15,label:average?'Household rating':'Your rating'});
  if(average&&r.rating!=null)rating.classList.add('pw-home-average');
  footer.append(rating);
 }
 const actions=r.state==='archived'?
  [has(TOOLS.update)&&{label:'Restore',icon:'archive-arrow-up',go:()=>formDialog({
   title:'Restore '+r.title+'?',tool:TOOLS.update,submitLabel:'Restore recipe',note:'It goes back into the recipe box.',
   before:r,build:()=>({id:r.id,patch:{archived:false}})})}]:
  [has(TOOLS.slotSet)&&{label:'Plan this',icon:'calendar',go:()=>slotEditor({date:ui.aux.today||lastToday,recipe_id:r.id})},
   has(TOOLS.lineSet)&&has(TOOLS.listsGet)&&has(TOOLS.recipe)&&{label:'Add to List',icon:'cart-check',go:()=>homeAddToList(r.id)}];
 if(actions.some(Boolean))footer.append(homeMenu('pw-home-actions','More actions for '+r.title,actions.filter(Boolean)));
 return footer;
}

// Add to List, from a card's menu and from the recipe page's menu (one dialog for both): the shopping lists from
// shopping.lists.get (main list chosen), the recipe's lines all ticked, one queued shopping.item.set per ticked line in
// display order. A card adds the amounts as written; the recipe page adds the amounts it shows (its Serves choice).
// When the App refuses some lines the dialog stays open with only those ticked, so a second press sends them alone.
async function homeAddToList(id){
 const since=moves;
 const {recipe}=await UI.call(TOOLS.recipe,{id});
 if(moved(since))return;
 return addToListDialog(recipe,null,since);
}
const writtenLines=recipe=>recipe.lines.map(l=>({ingredient_id:l.ingredient_id,name:l.name,quantity:l.as_written.quantity,unit:l.as_written.unit}));
async function addToListDialog(recipe,shownLines,since=moves){
 const {lists}=await UI.call(TOOLS.listsGet,{});if(moved(since))return;
 const list=select(lists.map(l=>[l.id,l.name]),lists.find(l=>l.main)?.id,{'aria-label':'Shopping list'});
 const lines=(shownLines||writtenLines(recipe)).map(line=>{
  const input=el('input',{type:'checkbox',checked:true});
  return {input,line,label:el('label',{},input,el('span',{},(qty(line.quantity,line.unit)?qty(line.quantity,line.unit)+' ':'')+line.name))};
 });
 homeForm({title:'Add to List',glyph:'cart-check',tool:TOOLS.lineSet,since,
  fields:[field('Shopping list',list),el('div',{class:'pw-checks pw-home-lines'},lines.map(l=>l.label))],
  submitLabel:'Add to List',busyLabel:'Saving…',submit:async()=>{
   const selected=lines.filter(l=>l.input.checked);
   if(!selected.length)throw Error('Choose at least one ingredient.');
   const args=selected.map(({line})=>({...(lists.find(l=>l.id===list.value)?.main?{}:{list_id:list.value}),
    ingredient_id:line.ingredient_id,quantity:line.quantity,unit:line.unit}));
   for(const a of args){const problem=schemaProblem(schemas.get(TOOLS.lineSet),a);if(problem)throw Error(problem);}
   const results=await Promise.allSettled(args.map(a=>write(TOOLS.lineSet,a,{silent:true})));
   const failures=[];
   results.forEach((out,i)=>{
    if(out.status==='fulfilled')selected[i].input.checked=false;
    else failures.push({name:selected[i].line.name,error:out.reason});
   });
   if(failures.length){
    const message=(selected.length-failures.length)+' of '+selected.length+' added; '+failures.map(f=>f.name+': '+f.error.message).join('; ');
    const err=Object.assign(Error(message),{code:failures[0].error.code});UI.error(err);throw err;
   }
   announce('Added '+plural(selected.length,'ingredient')+' to '+list.selectedOptions[0].textContent+'.');
  }});
}

async function homeOpen(id,ui,opener){
 const section=ui.section,since=++moves;
 rememberHome();
 savedScroll=window.scrollY;
 homeBack={section,id,since,memo:focusMemo(opener),y:savedScroll};
 if(!['recipes','archived'].includes(section))return openRecipe(id);
 try{await ui.select(id);}
 catch(e){
  if(moved(since))return;
  homeBack=null;restoreFocus(focusMemo(opener));throw e;
 }
 if(moved(since)||ui.section!==section||ui.selected?.id!==id)return;
 recipeOpen=true;routeEdit=false;document.body.dataset.pwRecipe='open';
 window.scrollTo(0,0);scheduleSync();
}
function recipeCard(r,ui){
 const opener=button([thumb(r.id,r.title,'card'),el('strong',{},r.title),
  r.description?el('span',{class:'pw-home-description'},el('span',{},r.description)):null],
  ()=>homeOpen(r.id,ui,opener),{class:'pw-home-open','aria-label':r.title,title:r.title});
 const card=el('article',{class:'pw-rcard pw-home-card','data-record-id':r.id,'aria-label':r.title},opener,homeFooter(r,ui));
 if(homeBack?.section===ui.section&&homeBack.id===r.id&&!recipeOpen&&!['recipes','archived'].includes(ui.section)){
  const back=homeBack;homeBack=null;
  setTimeout(()=>{if(card.isConnected){window.scrollTo(0,back.y);restoreFocus(back.memo);}},0);
 }
 return card;
}
function homeRandom(ui){
 const pick=button([icon('dice-multiple',{size:18}),el('span',{},'Random')],async()=>{
  const since=moves,seed=homeSeed(),key=homeKey();let opening=false;
  document.body.dataset.pwSeed=seed;pick.disabled=true;pick.setAttribute('aria-busy','true');
  try{
   const args={...homeFilters(),...(homeQuery()?{query:homeQuery()}:{}),seed};
   const {recipe}=await ui.call(TOOLS.random,args);
   if(!moved(since)&&key===homeKey()&&pick.isConnected){opening=true;await homeOpen(recipe.id,ui,pick);}
  }catch(e){
   if(opening)throw e;
   if(!moved(since)&&key===homeKey()){
    if(e.code==='no_match')throw Error('No recipe matches the search and filters.');
    throw e;
   }
  }finally{
   pick.disabled=false;pick.removeAttribute('aria-busy');
   if(!recipeOpen&&!moved(since))restoreFocus(focusMemo(pick));
  }
 },{class:'pw-home-random','aria-label':'Random',title:'Random'});
 return pick;
}

// The input above the cards and the pill in the toolbar both drive the shared client's single search.
function homeSearchBox(){
 const box=searchBox(),limit=schemas.get(TOOLS.search)?.properties.query?.maxLength;
 const find=el('input',{type:'search',class:'pw-rsearch-input',placeholder:'Search recipes…',maxlength:limit,
  'aria-label':'Search the recipe box',value:box.value});
 if(!box.dataset.pwHome){
  box.dataset.pwHome='1';if(limit)box.maxLength=limit;
  box.addEventListener('input',()=>{
   if(!['recipes','archived'].includes(UI.section))return;
   moves++;homeReading=null;homeBack=null;
   const current=document.querySelector('.pw-rsearch-input');
   if(current&&current.value!==box.value)current.value=box.value;
  });
 }
 find.addEventListener('input',()=>{box.value=find.value;box.dispatchEvent(new Event('input'));});
 return el('div',{class:'pw-rsearch'},icon('magnify',{size:22}),find);
}
function homeHeader(ui,archived){
 const title=home.favourites?'Favorite Recipes':archived?'Archived recipes':'Recipes';
 const controls=el('div',{class:'pw-home-controls'},homeFilterMenu(),homeChips(ui.aux.homeOrganizers),
  homeSort(),button([icon('refresh',{size:16}),'Reset'],()=>changeHome({...homeDefaults(),list:home.list},'.pw-home-reset',true),{class:'pw-home-reset'}));
 const choices=homeMenu('pw-home-view','Recipe view',[{label:'Toggle View',icon:'eye',
  go:()=>changeHome({list:!home.list},'.pw-home-view>button')}]);
 return [el('div',{class:'pw-home-top'},homeSearchBox(),controls),
  el('header',{class:'pw-home-heading'},
   el('div',{class:'pw-rhead-bar'},el('h3',{},icon(archived?'archive-outline':'silverware-fork-knife',{size:28}),title)),
   !archived&&has(TOOLS.random)?homeRandom(ui):null,choices)];
}
function recipeList(shown,ui){
 const archived=ui.section==='archived',page=ui.aux.homePage;
 // A drawer choice can return to the same section with its filters reset. That path uses navigate()
 // (render only), so read the default page if the current rows belong to another search.
 if(!page||page.key!==homeKey()||page.archived!==archived){
  const loading=el('div',{class:'empty'},el('h3',{},'Loading…'));
  setTimeout(()=>{if(loading.isConnected)ui.refresh().catch(ui.error);},0);return loading;
 }
 const back=!recipeOpen&&homeBack?.section===ui.section&&document.body.dataset.pwRecipe==='open'?homeBack:null;
 document.body.dataset.pwRecipe=recipeOpen?'open':'closed';
 const pane=el('div',{class:'pw-pane pw-home-pane'},homeHeader(ui,archived));
 const grid=el('div',{class:'pw-rgrid pw-home-grid'+(home.list?' pw-home-list':'')});
 const add=rows=>grid.append(...rows.map(r=>recipeCard(r,ui)));
 add(page.rows);pane.append(grid);
 if(page.next!=null){
  const more=button('Load more recipes',()=>loadMore(ui,page,add,more),{class:'pw-btn plain','data-next':page.next});
  const foot=el('div',{class:'pw-more-recipes'},more);pane.append(foot);
  if('IntersectionObserver' in window){
   const io=new IntersectionObserver(entries=>{
    if(!foot.isConnected)io.disconnect();
    else if(entries.some(e=>e.isIntersecting)&&!recipeOpen)loadMore(ui,page,add,more).catch(ui.error);
   },{rootMargin:'200px'});io.observe(foot);
  }
 }
 if(!page.rows.length){
  const query=homeQuery(),filtered=Object.keys(home.filters).length>0;
  const message=home.favourites&&!query&&!filtered?'No favourites yet: press the heart on a recipe.':
   query?'Nothing matches “'+query+'”'+(filtered||home.favourites?' with these filters.':'.'):
   filtered?'No recipe matches these filters.':'Try a different search.';
  pane.append(el('div',{class:'empty'},el('h3',{},'No recipes here'),el('p',{class:'pw-free'},message),
   query?button('Clear search',()=>changeHome({},'.pw-rsearch-input',true)):null));
 }
 if(!recipeOpen){
  setTimeout(()=>{
   if(!pane.isConnected||recipeOpen)return;
   if(location.hash===routeOf())rememberHome();
   if(back&&homeBack===back){homeBack=null;savedScroll=0;window.scrollTo(0,back.y);restoreFocus(back.memo);}
   else if(page.place){
    window.scrollTo(0,page.place.y);
    if(page.place.memo)restoreFocus(page.place.memo);
    page.place=null;
   }
   const find=pane.querySelector('.pw-rsearch-input');
   if(page.range&&document.activeElement===document.body){
    find.focus({preventScroll:true});find.setSelectionRange(...page.range);
   }
   page.range=null;
  },0);
 }
 return pane;
}
async function loadMore(ui,page,add,more){
 if(page.loading||page.next==null||page.key!==homeKey())return;
 page.loading=true;more.disabled=true;more.textContent='Loading…';
 const grid=more.closest('.pw-home-pane').querySelector('.pw-home-grid');
 grid.setAttribute('aria-busy','true');
 try{
  const start=page.rows.length;
  await readHomePage(page,ui.call);
  if(!more.isConnected||page!==ui.aux.homePage||page.key!==homeKey())return;
  add(page.rows.slice(start));
  if(page.next==null)more.parentElement.remove();else more.dataset.next=String(page.next);
 }finally{
  page.loading=false;more.disabled=false;more.textContent='Load more recipes';grid.removeAttribute('aria-busy');
 }
}

// Phones start with the horizontal layout. Toggle View swaps the two layouts at either width.
const homeHorizontal=parent=>`
${parent}>.pw-home-card{height:150px;min-height:150px}
${parent}>.pw-home-card .pw-home-open{grid-template-columns:125px minmax(0,1fr);grid-template-rows:max-content minmax(0,1fr)}
${parent}>.pw-home-card .pw-thumb.card{width:125px;height:150px;grid-row:1/3;border-radius:4px 0 0 4px}
${parent}>.pw-home-card .pw-home-foot{left:129px;bottom:0}
${parent}>.pw-home-card .pw-home-description{display:block;position:static;visibility:visible;min-width:0;height:auto;
 padding:0 16px;background:none;color:#686868;line-height:17px}
body[data-app=platewright] ${parent}>.pw-home-card .pw-home-description span{-webkit-line-clamp:2}
`;
// Recipe home: the full-width search block, the heading and actions on one line, then the grid.
addCss(`
.pw-home-pane{padding:0 36px 40px;color:#212121}
.pw-home-top{margin:0 -36px;padding:24px 45px 40px;border-bottom:1px solid #e0e0e0}
.pw-home-top .pw-rsearch{position:relative;margin:0 0 16px;color:#616161}
.pw-home-top .pw-rsearch .pw-icon{position:absolute;left:12px;pointer-events:none}
.pw-home-top .pw-rsearch input{width:100%;max-width:none;height:56px;border:1px solid #aaa;border-radius:4px;padding:0 12px 0 41px;color:#212121}
.pw-home-top .pw-rsearch input::placeholder{color:#757575}
.pw-home-top .pw-rsearch input:focus{border-color:var(--accent);outline:1px solid var(--accent);outline-offset:-2px}
.pw-home-top .pw-rsearch:focus-within .pw-icon{color:var(--accent)}
.pw-home-controls{display:flex;align-items:flex-start;gap:10px}
.pw-home-sort{margin-left:auto}
body[data-app=platewright] .pw-home-controls :is(.pw-kebab>.pw-round,.pw-home-reset){
 display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;width:auto;height:28px;white-space:nowrap;
 background:var(--chip);border-radius:4px;color:white;font-size:12px;padding:0 12px 0 9px;border:0;box-shadow:var(--el1)}
.pw-home-controls .pw-round>.pw-icon{width:16px;height:16px}
.pw-home-controls :is(.pw-round,.pw-home-reset):hover{filter:brightness(.92)}
.pw-home-controls .pw-round[aria-expanded=true]{filter:brightness(1.16)}
.pw-home-heading{display:flex;align-items:center;gap:24px;margin:20px 0 16px;height:40px}
.pw-home-heading .pw-rhead-bar{margin:0 auto 0 0}
.pw-home-heading h3{gap:32px;font-size:24px;line-height:1.2}
.pw-home-random{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 16px;border:0;border-radius:4px;font-size:14px}
.pw-home-random:hover{background:#f5f5f5}
.pw-home-view>.pw-round>.pw-icon{height:18px;width:18px}
body[data-app=platewright] .pw-home-pane .pw-round[aria-expanded=true]{background-color:#0001}
body[data-app=platewright] .pw-home-controls .pw-round[aria-expanded=true]{background-color:var(--chip)}
body[data-app=platewright] :is(.pw-home-pane,.pw-home-card) .pw-kmenu{z-index:12;min-width:180px;width:max-content;max-height:calc(100dvh - 64px);overflow:auto}
body[data-app=platewright] :is(.pw-home-pane,.pw-home-card) .pw-kmenu>button{font-size:16px;gap:20px;padding:0 16px;min-height:40px}
body[data-app=platewright] .pw-home-sort .pw-kmenu>button{min-height:44px}
body[data-app=platewright] .pw-home-sort .pw-kmenu>button:first-child{border-bottom:1px solid #e0e0e0}
body[data-app=platewright] .pw-home-sort .pw-kmenu>button[aria-current=true]{background:#e5e5e5}
body[data-app=platewright] :is(.pw-home-pane,.pw-home-card) .pw-kmenu>button:focus-visible{outline-offset:-3px}
body[data-app=platewright] .pw-kmenu.pw-home-left{left:0;right:auto}
body[data-app=platewright] .pw-home-above{top:auto;bottom:100%}
body[data-app=platewright] dialog.pw-home-choices{position:absolute;inset:100% auto auto 0;z-index:12;width:max-content;margin:0;overflow:visible;box-shadow:none}
body[data-app=platewright] dialog.pw-home-choices.pw-home-above{top:auto;bottom:100%}
body[data-app=platewright] .pw-home-choices .pw-kmenu{position:static}
body[data-app=platewright] .pw-home-choices .pw-kmenu>button:nth-last-child(3){border-top:1px solid #e0e0e0}
.pw-home-top .pw-fchips{margin:0;min-width:0;gap:6px}
.pw-home-top .pw-chip{border-radius:18px;max-width:100%;margin:0;padding:0 2px 0 12px;min-height:28px;line-height:1.3;background:#e1f0f2;color:#203437;font-size:14px}
body[data-app=platewright] .pw-home-top .pw-chip>span{overflow-wrap:anywhere;padding:4px 0}
.pw-home-top .pw-chip button{display:grid;place-items:center;padding:0;width:28px;height:28px;flex:none;border-radius:50%}
.pw-home-top .pw-chip .pw-icon{background:var(--chip);border-radius:50%;padding:1px}
.pw-home-top .pw-chip button:hover{background:#0001}
.pw-home-clear{color:var(--chip);border:0;font-size:13px;padding:4px 8px}
body[data-app=platewright] .pw-home-form{max-width:500px}
body[data-app=platewright] .pw-home-form>form>h2::before{content:none}
body[data-app=platewright] .pw-home-form>form>.form-error{padding:0 20px 16px;font-size:14px}
.pw-home-form .pw-fsect{margin:0;min-width:0}
.pw-home-form .pw-checks{gap:0 12px;max-height:50vh;overflow:auto}
body[data-app=platewright] .pw-home-form .pw-checks label{min-height:40px;cursor:pointer;flex:1 0 44%;min-width:0;overflow-wrap:anywhere}
body[data-app=platewright] .pw-home-form .pw-checks.pw-home-lines label{flex-basis:100%}
.pw-home-form input[type=checkbox]{flex:none;width:18px;height:18px;accent-color:var(--accent);cursor:pointer}
.pw-home-form .pw-home-strict,.pw-home-form .pw-home-match{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #e0e0e0;margin-top:8px;cursor:pointer}
.pw-home-form .pw-home-match{justify-content:center;border-top:0;border-bottom:1px solid #e0e0e0;padding-top:0;margin:0 0 8px}
.pw-home-form .pw-home-match input{appearance:none;width:38px;height:22px;border-radius:12px;padding:2px;border:0;background:#757575}
.pw-home-match input::before{content:"";display:block;width:18px;height:18px;border-radius:50%;background:white}
.pw-home-form .pw-home-match input:checked{background:var(--accent)}
.pw-home-match input:checked::before{transform:translateX(16px)}
.pw-home-match:has(:checked) span:last-child,.pw-home-match:not(:has(:checked)) span:first-child{font-weight:600;color:var(--accent)}

/* The recipe target and the footer controls are siblings. The menu can extend past the picture without clipping. */
.pw-home-card{position:relative;overflow:visible;min-width:0;height:325px;min-height:0;color:#212121}
.pw-home-open{position:relative;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;width:100%;height:100%;
 text-align:left;white-space:normal;border-radius:4px;background:transparent;border:0;padding:0}
.pw-home-card:hover,.pw-home-open:hover{background:#f8f8f8}
.pw-home-open strong{display:block;-webkit-line-clamp:unset;min-width:0;white-space:nowrap;text-overflow:ellipsis;line-height:26px;padding:7px 16px 8px}
.pw-home-card .pw-thumb img{max-width:360px;margin:auto}
.pw-home-card .pw-thumb.none img{object-fit:contain}
.pw-home-description{display:flex;align-items:center;position:absolute;top:0;left:0;width:100%;height:200px;padding:16px;
 background:#672034dd;border-radius:4px 4px 0 0;color:white;line-height:20px;visibility:hidden}
body[data-app=platewright] .pw-home-description span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:8;overflow:hidden;overflow-wrap:anywhere}
.pw-home-card:hover .pw-home-description,.pw-home-open:focus-visible .pw-home-description{visibility:visible}
.pw-home-foot{display:flex;align-items:center;position:absolute;bottom:4px;left:4px;right:6px;height:44px;color:var(--serve);pointer-events:none}
.pw-home-foot>*{pointer-events:auto}
.pw-home-foot .pw-home-actions{margin-left:auto}
body[data-app=platewright] .pw-home-foot .pw-heart[aria-pressed=true]{color:var(--serve)}
body[data-app=platewright] .pw-home-foot .pw-stars{margin-left:4px;color:var(--serve)}
body[data-app=platewright] .pw-home-foot .pw-stars[role=img]{margin-left:12px;gap:2px}
body[data-app=platewright] .pw-home-foot .pw-star{width:24px;height:40px}
body[data-app=platewright] .pw-home-foot .pw-star:hover{background:#8b334315}
.pw-home-foot .pw-home-average .pw-icon{opacity:.65}
.pw-home-grid[aria-busy=true],.pw-home-foot[aria-busy=true]{cursor:progress}
.pw-home-open[data-pw-running]::after{content:'Loading…';position:absolute;top:10px;left:10px;background:white;color:#212121;padding:6px 10px;border-radius:4px}
.pw-home-pane :is(.pw-home-random,.pw-round)[aria-busy=true]>.pw-icon{display:none}
.pw-home-pane :is(.pw-home-random,.pw-round)[aria-busy=true]::before{
 content:'';width:15px;height:15px;border:2px solid currentColor;border-right-color:transparent;border-radius:100%;animation:pw-home-wait .8s linear infinite}
@keyframes pw-home-wait{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.pw-home-pane :is(.pw-home-random,.pw-round)[aria-busy=true]::before{animation:none}}
.pw-home-list{grid-template-columns:minmax(0,1fr);gap:16px}
@media(min-width:761px){
 ${homeHorizontal('.pw-home-list')}
}
@media(max-width:760px){
 .pw-home-pane{padding:0 16px 32px}
 .pw-home-top{margin:0 -16px;padding:24px 8px 40px}
 .pw-home-controls{flex-wrap:wrap}
 .pw-home-top .pw-fchips{order:4;flex-basis:100%}
 body[data-app=platewright] .pw-home-controls .pw-home-sort>.pw-round{width:50px;padding:0}
 .pw-home-sort>.pw-round>span,.pw-home-random>span{display:none}
 .pw-home-heading{height:48px;gap:4px}
 .pw-home-random{padding:0;width:44px}
 .pw-home-random .pw-icon{height:22px;width:22px}
 .pw-home-grid{gap:16px}
 .pw-home-card .pw-thumb.card{width:100%;height:200px;border-radius:4px 4px 0 0}
 .pw-home-card .pw-home-open strong{line-height:20px;padding:8px 12px 6px 16px;font-size:16px}
 body[data-app=platewright] .pw-home-foot .pw-star{width:clamp(20px,7vw,30px);height:44px}
 body[data-app=platewright] .pw-home-foot .pw-stars{margin-left:0}
 body[data-app=platewright] .pw-home-foot .pw-round{width:40px}
 ${homeHorizontal(':not(.pw-home-list)')}
}
@media(max-width:370px){
 .pw-home-heading h3{gap:8px;font-size:20px}
 .pw-home-card .pw-home-foot{right:2px}
 body[data-app=platewright] .pw-home-foot .pw-star{width:20px}
 body[data-app=platewright] .pw-home-foot .pw-round{width:32px}
 :not(.pw-home-list)>.pw-home-card .pw-home-open{grid-template-columns:30% minmax(0,1fr)}
 :not(.pw-home-list)>.pw-home-card .pw-thumb.card{width:100%}
 :not(.pw-home-list)>.pw-home-card .pw-home-foot{left:31%}
}
`);

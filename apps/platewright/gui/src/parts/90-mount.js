// ---- Mount ------------------------------------------------------------------------------------------
// Each view reads only what it shows: its main list is the shared client's list call and at most one
// more read follows it (reads the page needs together are sent together). Every call costs one Core
// transaction over the whole household history, so nothing that cannot change is read twice.
const RECIPE_VIEWS=['recipes','archived',...Object.keys(VIEW_SPECS).filter(s=>VIEW_SPECS[s].recipeSearch)];
const VIEWS_BUILT_IN=['recipes','archived','week','shopping','pantry','household','activity'];
const recipeLike=r=>r&&'revision' in r&&'servings' in r;
const VIEWS={
 week:{list:TOOLS.plan,collection:'slots',args:()=>weekStart?{start:weekStart,end:addDays(weekStart,6)}:{}},
 // The recipe box reads its first page; further pages follow as the reader reaches the end of the grid.
 recipes:{list:TOOLS.search,collection:'items',args:()=>({limit:PAGE,offset:0,...filterArgs()}),query:'query'},
 archived:{list:TOOLS.search,collection:'items',args:()=>({limit:100,include_archived:true}),query:'query'},
 shopping:{list:TOOLS.household,collection:'members',args:()=>({})},
 pantry:{list:TOOLS.pantry,collection:'items',args:()=>({include_out:true})},
 household:{list:TOOLS.household,collection:'members',args:()=>({})},
 activity:{list:TOOLS.notifications,collection:'notifications',args:()=>lastToday?{start:addDays(lastToday,-activityDays)}:{}}
};
// Views the other parts register (02-core.js registerView): a new view, or a new list read for one of the above.
for(const [s,v] of Object.entries(VIEW_SPECS))if(v.list)VIEWS[s]={list:v.list,collection:v.collection,args:v.args||(()=>({})),query:v.query};
let loadedFor=null,switching=false,lastToday=null;
const currentView=()=>{let s=UI?.section;if(!s)try{s=sessionStorage.getItem('platewright-section');}catch(e){s=null;}return VIEWS[s]?s:'recipes';};
const group=s=>s;
const ready=ui=>loadedFor===ui.section;
function weekOf(today,weekStartDay){const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];const d=new Date(today+'T12:00:00Z').getUTCDay();return addDays(today,-((d-names.indexOf(weekStartDay||'monday')+7)%7));}
const none=()=>false;

// ---- Addresses ----------------------------------------------------------------------------------------
// Every view has an address in the fragment, named after Mealie's paths where the view has a counterpart:
// #/recipes (the home), #/recipes/<id>, #/recipes/<id>?edit=true, #/archived, #/mealplan?week=…&meal=…,
// #/shopping-lists, #/shopping-lists/current[/<line>], #/pantry[/<ingredient>], #/household[/<member>],
// #/timeline?who=…&kind=…&days=…. Moving to another view or record pushes a history entry, so a direct visit,
// a reload, back and forward give the same view and state; the Host's access fragment is still removed first.
const SECTION_PATH={recipes:'recipes',archived:'archived',week:'mealplan',shopping:'shopping-lists',pantry:'pantry',household:'household',activity:'timeline'};
for(const [s,v] of Object.entries(VIEW_SPECS))if(v.path)SECTION_PATH[s]=v.path;
const PATH_SECTION=Object.fromEntries(Object.entries(SECTION_PATH).map(([k,v])=>[v,k]));
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
function parseRoute(hash){
 if(!/^#\//.test(hash||''))return null;
 const [path,q='']=hash.slice(2).split('?');let parts;
 try{parts=path.split('/').filter(Boolean).map(decodeURIComponent);}catch(e){return null;}
 const section=PATH_SECTION[parts[0]||'recipes'];if(!section)return null;
 return {section,parts:parts.slice(1),query:new URLSearchParams(q)};
}
let editFor=null,routeReady=false,popping=0;
function routeOf(){
 const s=UI?.section||'recipes',q=new URLSearchParams();let path=SECTION_PATH[s]||'recipes';
 if(s==='recipes'||s==='archived'){if(recipeOpen&&UI?.selected?.id){path+='/'+encodeURIComponent(UI.selected.id);if(routeEdit)q.set('edit','true');}}
 else if(s==='week'){if(weekStart)q.set('week',weekStart);if(focus.week)q.set('meal',focus.week);}
 else if(s==='shopping'){if(shopOpen){path+='/current';if(focus.shopping)path+='/'+encodeURIComponent(focus.shopping);}}
 else if(s==='pantry'){if(focus.pantry)path+='/'+encodeURIComponent(focus.pantry);}
 else if(s==='household'){if(focus.household)path+='/'+encodeURIComponent(focus.household);}
 else if(s==='activity'){if(activityWho)q.set('who',activityWho);if(activityKind)q.set('kind',activityKind);if(activityDays!==45)q.set('days',String(activityDays));}
 {const more=viewSpec(s)?.route?.(q,path);if(typeof more==='string')path=more;}
 const qs=q.toString();return '#/'+path+(qs?'?'+qs:'');
}
function syncRoute(){
 if(!UI||!ready(UI)||popping)return;
 const want=routeOf();if(location.hash===want){routeReady=true;return;}
 const url=location.pathname+location.search+want;
 if(!routeReady)window.history.replaceState(null,'',url);else window.history.pushState(null,'',url);
 routeReady=true;
}
function scheduleSync(){setTimeout(syncRoute,0);}
// Puts the page state an address names in place (on the first load and on back/forward).
function applyRoute(r){
 weekStart=null;focus.week=null;focus.shopping=null;focus.pantry=null;focus.household=null;shopOpen=false;recipeOpen=false;routeEdit=false;editFor=null;wantRecipe=null;pastOpen=false;
 activityWho='';activityKind='';activityDays=45;resetViews();
 const [a,b]=r.parts,ok=x=>ID.test(x||'');
 if(r.section==='recipes'||r.section==='archived'){if(ok(a)){wantRecipe=a;recipeOpen=true;if(r.query.get('edit')==='true'){routeEdit=true;editFor=a;}}}
 else if(r.section==='week'){const w=r.query.get('week');if(/^\d{4}-\d{2}-\d{2}$/.test(w||''))weekStart=w;const m=r.query.get('meal');if(ok(m))focus.week=m;}
 else if(r.section==='shopping'){if(a==='current'){shopOpen=true;if(ok(b))focus.shopping=b;}}
 else if(r.section==='pantry'){if(ok(a))focus.pantry=a;}
 else if(r.section==='household'){if(ok(a))focus.household=a;}
 else if(r.section==='activity'){activityWho=r.query.get('who')||'';activityKind=r.query.get('kind')||'';const d=Number(r.query.get('days'));if(Number.isInteger(d)&&d>=1&&d<=3650)activityDays=d;}
 viewSpec(r.section)?.parse?.(r);
 return r.section;
}
const HOME={section:'recipes',parts:[],query:new URLSearchParams()};
window.addEventListener('popstate',()=>{
 if(!UI)return;
 const r=parseRoute(location.hash)||HOME,before=UI.section,beforeWeek=weekStart,beforeDays=activityDays,beforeKey=viewSpec(r.section)?.routeKey?.();
 popping++;moves++;sheetDone();closeMenu();setDrawer(false);
 for(const f of document.querySelectorAll('.pw-formpage')){f.dataset.left='1';f.close();}
 for(const d of document.querySelectorAll('dialog[open]')){d.dataset.replaced='1';d.close();}
 const s=applyRoute(r);
 let work;
 if(s!==before||(s==='week'&&weekStart!==beforeWeek)||(s==='activity'&&activityDays!==beforeDays)||(viewSpec(s)?.routeKey&&viewSpec(s).routeKey()!==beforeKey)){
  if(s!==before)work=UI.navigate(s);else work=UI.refresh();
 }else if((s==='recipes'||s==='archived')&&wantRecipe){const id=wantRecipe;wantRecipe=null;work=UI.select(id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);});}
 else work=rerender();
 Promise.resolve(work).catch(e=>UI.error(e)).finally(()=>setTimeout(()=>{popping=Math.max(0,popping-1);},300));
});

const config={
 id:'platewright',title:'Platewright',symbol:'◒',description:'Recipes, the household\'s needs, the week\'s meals, the pantry and the shopping list.',
 get:TOOLS.recipe,item:'recipe',searchLabel:'Search recipes',initialSection:'recipes',actions:[],
 heading:r=>r.title,subtitle:r=>(r.tags||[]).join(', '),
 async load(ui){
  UI=ui;const view=ui.section;
  // Typing a search goes back from a recipe page to the matching cards.
  const box=document.querySelector('.toolbar input[type=search]');
  // The app bar's search is the recipe box's ("Search recipes"): typing it on another view goes to the recipes.
  if(box&&!box.dataset.pwWatch){box.dataset.pwWatch='1';box.addEventListener('input',()=>{recipeOpen=false;routeEdit=false;if(document.body.dataset.pwRecipe)document.body.dataset.pwRecipe='closed';
   if(!RECIPE_VIEWS.includes(UI.section)){const q=box.value;leaveForNav();box.value=q;UI.navigate('recipes').catch(UI.error);}});}
  // The tool schemas (for option lists) do not change while the page is open.
  if(!schemas.size){const listed=await fetch('/api/tools');if(listed.ok)schemas=new Map((await listed.json()).tools.map(t=>[t.name,t.inputSchema]));}
  const read=(name,args)=>ui.has(name)?ui.call(name,args):Promise.resolve(null);
  const aux={};
  if(view==='week'){
   const slots=ui.records;
   for(const s of slots)for(const d of s.dishes)recipeTitles.set(d.recipe_id,d.title);
   const unknown=slots.some(s=>s.history.some(h=>h.dishes.some(d=>!recipeTitles.has(d.recipe_id))));
   [aux.household]=await Promise.all([read(TOOLS.household,{}),ensureIngredientNames(slots.map(s=>[s.flags,s.guests])),
    unknown&&has(TOOLS.search)?allRecipes().catch(()=>null):null]);
   aux.today=aux.household?.today||lastToday;
   const start=weekStart||weekOf(aux.today,aux.household?.household.week_start);aux.plan={start,end:addDays(start,6),today:aux.today,slots};
  }else if(view==='recipes'||view==='archived'){
   learnTitles(ui.records);
   // The first page is the list read; it tells whether more follow (a full page), and the next page's read
   // returns next_offset from then on.
   if(view==='recipes')recipeMore={items:[],next:ui.records.length>=PAGE?PAGE:null,loading:false};
   aux.household=await read(TOOLS.household,{});aux.today=aux.household?.today||lastToday;
  }else{
   const needMembers=(!memberNames.size||!householdName)&&has(TOOLS.household);
   const [extra,household]=await Promise.all([view==='shopping'?read(TOOLS.shopping,{}):null,needMembers?read(TOOLS.household,{}):null,
    view==='household'?ensureIngredientNames(ui.records.map(m=>m.constraints)):null]);
   if(household)learnHousehold(household);
   aux.today=household?.today||lastToday;
   if(view==='shopping'){
    aux.household={members:ui.records};aux.shopping=extra;
    // The meals of the list's window name the dishes under each line; the ingredient table gives its aisle.
    const list=extra?.list;
    const [plan,table]=await Promise.all([list?read(TOOLS.plan,{start:list.start,end:list.end}).catch(()=>null):null,has(TOOLS.ingredients)?allIngredients().catch(()=>null):null]);
    aux.listMeals=new Map((plan?.slots||[]).map(s=>[s.id,s]));aux.ingredientsById=new Map((table||[]).map(i=>[i.id,i]));
   }
   else if(view==='pantry')aux.pantry={items:ui.records};
   else if(view==='household')aux.household={members:ui.records,household:null};
   else if(view==='activity'){
    // The list is read from the start of the window once today is known; a page that opens on the timeline
    // learns today from the same load, so the window is applied here as well.
    const since=aux.today?addDays(aux.today,-activityDays):null;aux.activitySince=since;
    aux.notifications={notifications:since?ui.records.filter(x=>x.at.slice(0,10)>=since):ui.records};
    aux.activityPictures=await activityPictures(aux.notifications.notifications,read).catch(()=>new Map());
   }
  }
  {const more=viewSpec(view)?.load;if(more)Object.assign(aux,await more(ui,read,aux)||{});}
  if(aux.household?.household)learnHousehold(aux.household);else if(aux.household?.members)learnMembers(aux.household.members);
  if(aux.today)lastToday=aux.today;
  loadedFor=view;
  return aux;
 },
 sections:ui=>{
  // The search applies to the recipes only: on any other view the field is emptied before that view is read, so the
  // shared client never narrows the plan, the pantry, the members or the timeline by what was typed for recipes.
  {const box=searchBox();if(box?.value&&!RECIPE_VIEWS.includes(ui.section))box.value='';}
  // Moving to another view reads that view's data; the page shows "Loading" until it arrives.
  if(loadedFor&&!ready(ui)&&!switching){switching=true;setTimeout(()=>ui.refresh().catch(ui.error).finally(()=>{switching=false;if(UI&&!ready(UI))rerender().catch(UI.error);}),0);}
  // Mealie's drawer order: Recipes, Meal Planner, Shopping Lists, Timeline; a divider and the archived
  // recipes as a collection; Pantry and Household at the foot.
  // Views the other parts register with a drawer item stand at their order among these (02-core.js registerView).
  return [
   {order:10,id:'recipes',label:'Recipes',symbol:'❦',filter:r=>recipeLike(r)&&r.state==='active',count:false},
   has(TOOLS.plan)&&{order:30,id:'week',label:'Meal Planner',symbol:'▦',filter:none,count:false},
   has(TOOLS.shopping)&&{order:40,id:'shopping',label:'Shopping Lists',symbol:'☑',filter:none,count:false},
   has(TOOLS.notifications)&&{order:50,id:'activity',label:'Timeline',symbol:'◷',filter:none,count:false},
   {order:85,id:'archived',label:'Archived recipes',symbol:'▣',filter:r=>recipeLike(r)&&r.state==='archived',count:false},
   has(TOOLS.pantry)&&{order:90,id:'pantry',label:'Pantry',symbol:'▥',filter:none,count:false},
   has(TOOLS.household)&&{order:95,id:'household',label:'Household',symbol:'☺',filter:none,count:false},
   ...Object.entries(VIEW_SPECS).filter(([s,v])=>v.drawer&&!VIEWS_BUILT_IN.includes(s)&&(!v.list||has(v.list)))
    .map(([s,v])=>({order:v.drawer.order,id:s,label:v.drawer.label,symbol:v.drawer.symbol||'',filter:none,count:false}))]
   .filter(Boolean).sort((a,b)=>a.order-b.order).map(({order,...item})=>item);
 },
 sort:(a,b)=>a.title.localeCompare(b.title),
 renderList:(shown,ui)=>{
  document.body.dataset.pwView=ui.section;
  if(!['recipes','archived'].includes(ui.section)){delete document.body.dataset.pwRecipe;markPage(ui);}else{delete document.body.dataset.pwDetail;pageSection=ui.section;}
  for(const f of document.querySelectorAll('.pw-formpage'))if(f.dataset.section!==ui.section){f.dataset.left='1';f.close();}
  frameTop();sheetDone();
  if(!ready(ui))return el('div',{class:'empty'},el('h3',{},'Loading…'));
  // The shared client's list read holds the first page of recipes only; when the recipe that is open (or being edited)
  // is not on it, the client would select the first recipe after any read (a write, a closed editor). The open recipe
  // is selected again instead (the client's own selection starts first, so this later one wins).
  const keep=keepRecipe!==undefined?keepRecipe:ui.selected?.id;
  if(!wantRecipe&&keep&&(recipeOpen||routeEdit)&&['recipes','archived'].includes(ui.section)&&!shown.some(r=>r.id===keep))
   reselecting=new Promise(done=>setTimeout(()=>ui.select(keep).then(()=>{if(recipeOpen)document.body.dataset.pwRecipe='open';scheduleSync();}).catch(()=>{}).finally(done),0));
  if(wantRecipe&&['recipes','archived'].includes(ui.section)){const id=wantRecipe;wantRecipe=null;setTimeout(()=>ui.select(id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();}).catch(ui.error),0);}
  else scheduleSync();
  return (viewSpec(ui.section)?.render||{week:weekView,shopping:shoppingView,pantry:pantryView,household:householdView,activity:activityView}[ui.section]||recipeList)(shown,ui);
 },
 // A recipe read that finishes after the person moved to another view does not replace that view.
 view:(r,ui)=>['recipes','archived'].includes(ui.section)?recipeView(r,ui):detailFor(ui),
 emptyView:ui=>detailFor(ui)
};
for(const [key,pick] of Object.entries({list:v=>v.list,listArgs:v=>v.args(),collection:v=>v.collection,queryField:v=>v.query}))
 Object.defineProperty(config,key,{get:()=>pick(VIEWS[currentView()]),enumerable:true});
function detailFor(ui){
 if(!ready(ui))return el('div',{class:'empty'},el('h3',{},'Loading…'));
 scheduleSync();
 {const own=viewSpec(ui.section)?.detail;if(own)return own(ui);}
 if(ui.section==='week'){const art=slotDetail(ui);if(art)openSheet(slotLabel(focus.week),art);return el('div',{});}
 if(ui.section==='activity')return el('div',{});
 if(ui.section==='shopping'&&!shopOpen)return el('div',{});
 return ({shopping:lineDetail,pantry:pantryDetail,household:memberDetail}[ui.section]||(()=>el('div',{class:'empty'},el('h3',{},'No recipe selected'),el('p',{},'Choose a recipe from the box.'))))(ui);
}
// The first view comes from the address: a direct visit opens the view it names; without one (or with the
// Host's access fragment) the page opens on the recipe box, Mealie's home, never on the last-used view.
{
 const first=parseRoute(location.hash);
 const section=first?applyRoute(first):'recipes';
 try{sessionStorage.setItem('platewright-section',section);sessionStorage.removeItem('platewright-selected');}catch(e){/* the page still opens on the recipe box */}
}
mount(config);
frameTop();

// ---- App bar and drawer ------------------------------------------------------------------------------
// The Host redraws the flat section list on each render. Decorate that list in place so its navigation,
// loading state and policy checks still belong to the shared client.
const phone=()=>matchMedia('(max-width:760px)').matches;
function setDrawer(open){
 document.body.classList.toggle('pw-drawer-open',open);
 const visible=phone()?open:!document.body.classList.contains('pw-rail-hidden');
 document.querySelector('.pw-burger')?.setAttribute('aria-expanded',String(visible));
 const side=document.querySelector('.sidebar');
 if(side)side.inert=!visible;
}
function toggleDrawer(){
 closeMenu();
 if(!phone())document.body.classList.toggle('pw-rail-hidden');
 setDrawer(phone()&&!document.body.classList.contains('pw-drawer-open'));
}
function closeMenu(){closeKebab();}
// Choosing a drawer item opens that view as it starts: its list, the current week, no record open.
function leaveForNav(){
 moves++;recipeOpen=false;routeEdit=false;wantRecipe=editFor=null;shopOpen=false;weekStart=null;pastOpen=false;
 for(const k of Object.keys(focus))focus[k]=null;
 resetViews();closeMenu();setDrawer(false);
}
function memberPage(mine){
 leaveForNav();focus.household=mine?holderId:null;
 return UI.navigate('household');
}
registerSetting(10,'User Settings','account-cog',()=>memberPage(true));
registerSetting(20,'Household','home-account',()=>memberPage(false));

function createItems(){
 return [has(TOOLS.create)&&['Recipe','Create a recipe by hand',()=>recipeEditor()],
  has(TOOLS.slotSet)&&['Meal','Plan a meal on a day',()=>slotEditor({date:UI.aux.today||lastToday})],
  has(TOOLS.lineSet)&&['Shopping list item','Add an item to the list',()=>lineDialog()],
  has(TOOLS.pantrySet)&&['Pantry item','Add stock to the pantry',()=>pantryDialog()],
  ...CREATES.filter(c=>!c.tool||has(c.tool)).map(c=>[c.label,c.hint,c.go])].filter(Boolean);
}
const navCreateIcons={'Recipe':'silverware-fork-knife','Meal':'calendar','Shopping list item':'cart-check',
 'Pantry item':'fridge-outline','Cookbook':'book-outline','Shopping list':'format-list-checks','Label':'tag-multiple-outline'};
function navSettings(){
 return SETTINGS.filter(x=>{
  if(x.order<=20)return has(TOOLS.household)&&(x.order!==10||holderId);
  const tool=viewSpec(x.order===30?'rules':'labels')?.list;
  return !tool||has(tool);
 });
}
// Both popups use the same menu as the card controls. The Create hints are part of each item's name.
function navMenu(create){
 const label=create?'Create':'Settings',iconName=create?'plus':'cog';
 const entries=()=>create?createItems().map(([label,hint,go])=>({label,hint,go,icon:navCreateIcons[label]})):navSettings();
 let items,press;
 // A menu disappears before a slow editor opens. Ignore a repeat at the original press point during
 // that read, so the second tap cannot activate the unrelated row or phone card now underneath.
 function run(item){
  const at=press,since=moves,job=item.go();
  if(!create||!job?.then)return job;
  const repeat=e=>{
   if(!at||moved(since)||e.type==='click'&&!e.detail)return;
   if(Math.hypot(e.clientX-at.x,e.clientY-at.y)<16){e.preventDefault();e.stopImmediatePropagation();}
  };
  opener.setAttribute('aria-busy','true');
  window.addEventListener('pointerdown',repeat,true);
  window.addEventListener('click',repeat,true);
  return job.finally(()=>{
   opener.removeAttribute('aria-busy');
   window.removeEventListener('pointerdown',repeat,true);
   window.removeEventListener('click',repeat,true);
  });
 }
 const wrap=kebab(()=>{
  items=entries();
  return items.map(item=>({...item,go:()=>{
   if(phone()){setDrawer(false);document.querySelector('.pw-burger').focus({preventScroll:true});}
   else opener.focus({preventScroll:true});
   if(!create&&item.order>20)leaveForNav();
   return run(item);
  }}));
 },{label,iconName,cls:'pw-nav-menu '+(create?'pw-create':'pw-nav-settings')});
 const opener=wrap.firstChild;
 opener.classList.remove('pw-round');
 if(!create)opener.replaceChildren(navIcon('cog'));
 opener.append(el('span',{},label));
 opener.addEventListener('click',e=>{if(opener.hasAttribute('aria-busy'))e.stopImmediatePropagation();},true);
 opener.addEventListener('click',()=>{
  const menu=wrap.querySelector('[role=menu]');if(!menu)return;
  menu.addEventListener('click',e=>{press=e.detail?{x:e.clientX,y:e.clientY}:null;},true);
  menu.classList.add('pw-menu');
  for(const [i,b] of [...menu.children].entries())if(items[i].hint)b.lastChild.append(el('small',{},items[i].hint));
 });
 return wrap;
}
function navAccount(side){
 if(!holderName||!has(TOOLS.household)||side.querySelector('.pw-account'))return;
 // The two lines under the avatar are also shortcuts: the existing household name opens Members.
 const account=el('nav',{class:'pw-account','aria-label':'Account'},
  button([avatar(holderName),el('strong',{},holderName)],()=>memberPage(true),
   {class:'pw-nav-person','aria-label':'Your needs: '+holderName}),
  button([icon('home-account',{size:14}),householdName||'Household'],()=>memberPage(false),
   {class:'pw-nav-house',title:'Household'}),
  has(TOOLS.search)?el('a',{class:'pw-nav-favorites',href:'#/recipes?favourites=1',
   onclick:e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    closeMenu();setDrawer(false);searchBox().value='';
   }},icon('heart',{size:14}),'Favorite Recipes'):null);
 side.prepend(account);
}
const navIcons={'Recipes':'silverware-fork-knife','Recipe Finder':'magnify','Meal Planner':'calendar-multiselect',
 'Shopping Lists':'format-list-checks','Timeline':'timeline-text','Cookbooks':'book-open-page-variant',
 'Categories':'shape-outline','Tags':'tag-multiple-outline','Tools':'pot-steam-outline',
 'Archived recipes':'archive-outline','Pantry':'fridge-outline'};
const navIcon=name=>el('span',{class:'nav-symbol','aria-hidden':'true'},icon(name));
let navFoldOpen=false,navScroll=0;
function navFold(rows){
 if(!rows.length)return;
 const current=rows.find(b=>b.hasAttribute('aria-current'));
 if(current)navFoldOpen=true;
 const group=el('div',{id:'pw-nav-organizers'});
 const fold=button([],()=>{navFoldOpen=!navFoldOpen;draw();},{class:'pw-nav-fold','aria-controls':group.id});
 function draw(){
  group.hidden=!navFoldOpen;
  fold.setAttribute('aria-expanded',String(navFoldOpen));
  fold.replaceChildren(navIcon('file-cabinet'),el('span',{},'Organizers'),icon(navFoldOpen?'chevron-up':'chevron-down'));
 }
 rows[0].before(fold,group);group.append(...rows);draw();
}
// Keep the account and footer in view even when the list of cookbooks is long. The Host replaces the
// navigation on redraw, so put its scroll back and reveal a selected book opened by a direct address.
function navPlace(pages){
 // renderList is called between clearing and refilling #records. Measuring the drawer while that list
 // is empty would force a layout of the shortened page, losing the person's place in the document.
 requestAnimationFrame(()=>{
  if(!pages.isConnected)return;
  pages.scrollTop=navScroll;
  const current=pages.querySelector('[aria-current=page]');
  if(!current)return;
  const row=current.getBoundingClientRect(),area=pages.getBoundingClientRect();
  if(row.top<area.top)pages.scrollTop+=row.top-area.top;
  else if(row.bottom>area.bottom)pages.scrollTop+=row.bottom-area.bottom;
 });
}
function navBooks(){
 const box=document.querySelector('.pw-nav-books');
 if(!box||!has(TOOLS.cookbooksGet))return;
 box.replaceChildren(...cookbookEntries().map(book=>button([navIcon('book-outline'),el('span',{},book.name)],
  ()=>{leaveForNav();return visitCookbook(book.id);},
  {title:book.name,'data-cookbook-id':book.id,'aria-current':UI.section==='cookbook'&&cookbookId===book.id?'page':null})));
 box.removeAttribute('aria-busy');
 navPlace(box.closest('.pw-nav-pages'));
}
function navMarks(nav){
 if(!UI||!nav.children.length)return;
 const organizers=[];
 for(const b of [...nav.children]){
  const label=b.children[1]?.textContent,name=navIcons[label];
  // The Host needs a section for every route. Settings and individual collections have their own controls.
  if(!name){b.remove();continue;}
  b.firstChild.replaceChildren(icon(name));
  b.classList.add('pw-nav-link');
  if(['Categories','Tags','Tools'].includes(label)){
   organizers.push(b);
   if(UI.section==='organizer'&&organizerType?.label===label)b.setAttribute('aria-current','page');
  }
  if(label==='Archived recipes')b.before(el('hr',{class:'pw-nav-divider'}),el('div',{class:'pw-nav-books'}));
  if(label==='Pantry')b.classList.add('pw-foot');
 }
 navFold(organizers);
 if(navSettings().length){
  const menu=navMenu(false);
  if(!has(TOOLS.pantry))menu.classList.add('pw-foot');
  if(['household','rules','labels'].includes(UI.section))menu.firstChild.setAttribute('aria-current','page');
  nav.append(menu);
 }
 const rows=[...nav.children],foot=rows.findIndex(b=>b.classList.contains('pw-foot'));
 const pages=el('div',{class:'pw-nav-pages',onscroll:e=>{if(e.target.isConnected)navScroll=e.target.scrollTop;}},
  foot<0?rows:rows.slice(0,foot));
 nav.prepend(pages);
 if(has(TOOLS.cookbooksList)&&has(TOOLS.cookbooksGet)){
  if(ready(UI)&&UI.section==='cookbooks')rememberCookbooks(UI.records);
  if(cookbookEntriesReady())navBooks();
  else{
   nav.querySelector('.pw-nav-books').setAttribute('aria-busy','true');
   loadCookbooks().then(navBooks).catch(UI.error);
  }
 }else navPlace(pages);
}

function frameTop(){
 const bar=document.querySelector('.toolbar'),shell=document.querySelector('.app-shell'),side=document.querySelector('.sidebar');
 if(!bar||!shell||!side)return;
 const nav=side.querySelector('nav:not(.pw-account)');
 if(!bar.dataset.pwFramed){
  bar.dataset.pwFramed='1';shell.prepend(bar);
  const brand=side.querySelector('.brand');brand.querySelector('.brand-mark').replaceChildren();bar.prepend(brand);
  bar.prepend(button(icon('menu'),toggleDrawer,{class:'pw-burger','aria-label':'Navigation menu'}));
  shell.append(el('div',{class:'pw-scrim','aria-hidden':'true',onclick:()=>setDrawer(false)}));
  setDrawer(false);
  matchMedia('(max-width:760px)').addEventListener('change',()=>{closeMenu();setDrawer(false);});
  nav.classList.add('pw-nav-rail');
  nav.addEventListener('click',e=>{
   const target=e.target.closest('button.pw-nav-link');if(!target)return;
   const reload=target.hasAttribute('aria-current')&&['finder','categories','tags','tools'].includes(UI.section);
   leaveForNav();
   if(reload){e.stopPropagation();UI.refresh().catch(UI.error);}
  },true);
  window.addEventListener('click',e=>{
   if(openKebab?.opener.closest('.pw-nav-menu')&&!openKebab.menu.contains(e.target)&&!openKebab.opener.contains(e.target))closeKebab(true);
  },true);
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!e.defaultPrevented&&document.body.classList.contains('pw-drawer-open')){
    setDrawer(false);bar.querySelector('.pw-burger').focus();
   }
  });
  const find=searchBox(),refresh=bar.querySelector('button:last-child');
  const open=button(icon('magnify'),()=>{
   const on=document.body.classList.toggle('pw-search-open');
   open.setAttribute('aria-expanded',String(on));if(on)find.focus();
  },{class:'pw-barbtn pw-searchbtn','aria-label':'Search',title:'Search','aria-expanded':'false'});
  const dismiss=()=>{document.body.classList.remove('pw-search-open');open.setAttribute('aria-expanded','false');};
  find.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('pw-search-open')){e.preventDefault();dismiss();open.focus();}});
  find.addEventListener('blur',()=>{if(!find.value)dismiss();});
  const pill=el('label',{class:'pw-nav-search'},icon('magnify',{size:20}));
  find.before(open,pill);pill.append(find);
  refresh.classList.add('pw-barbtn','pw-refresh');refresh.title='Refresh';refresh.setAttribute('aria-label','Refresh');
  refresh.replaceChildren(icon('refresh'),el('span',{class:'lbl'},'Refresh'));
  watchStatus();navWatchIcons();
 }
 // This also runs once before the first read, when the Host has created the shell but has no account yet.
 if(!UI)return;
 if(!searchBox().value&&document.activeElement!==searchBox()&&document.body.classList.contains('pw-search-open')){
  document.body.classList.remove('pw-search-open');bar.querySelector('.pw-searchbtn').setAttribute('aria-expanded','false');
 }
 if(openKebab&&!openKebab.opener.isConnected)closeKebab();
 navAccount(side);
 const create=side.querySelector('.pw-create'),allowed=createItems().length;
 if(allowed&&!create)nav.before(navMenu(true));
 else if(!allowed&&create)create.remove();
 navMarks(nav);
}

// Icon slots also occur in shared helpers (back buttons, chip removers and dialog headers). Convert only
// dedicated decoration slots or a button's entire, named glyph. Never scan or replace record text.
function navWatchIcons(){
 const glyphs={'⌕':'magnify','▣':'archive-outline','❦':'silverware-fork-knife','☑':'format-list-checks',
  '‹':'chevron-left','›':'chevron-right','⠿':'drag','⋮':'dots-vertical','↺':'archive-arrow-up','⇄':'swap-horizontal',
  '◔':'clock-time-four-outline','◷':'clock-time-four-outline','☺':'account','♨':'chef-hat','✎':'square-edit-outline',
  '▦':'calendar','✕':'close','✓':'check','★':'star','!':'alert-circle-outline','➜':'arrow-right','+':'plus','−':'minus'};
 const slots='.ic[aria-hidden],.pw-stat .disc[aria-hidden],.handle[aria-hidden],button.pw-ib,button.pw-add,button.pw-sstep,button.nav,.pw-stepper button,.pw-chip button,button.pw-back,dialog>form>h2,form.pw-quickadd';
 const decorate=node=>{
  if(node.matches('form.pw-quickadd')){
   if(!node.querySelector('svg'))node.prepend(icon('food-apple',{size:20}));
   return;
  }
  if(node.childElementCount)return;
  const text=node.textContent;
  if(node.matches('dialog>form>h2')){
   node.prepend(icon(node.closest('.pw-danger')?'alert-circle-outline':'square-edit-outline'));return;
  }
  if(node.matches('.pw-back')&&text.startsWith('‹ ')){
   node.replaceChildren(icon('arrow-left-bold-outline',{size:18}),text.slice(2));return;
  }
  if(!Object.hasOwn(glyphs,text))return;
  const name=node.closest('.pw-sect')?(text==='✓'?'account-check-outline':text==='◷'?'history':glyphs[text]):
   node.matches('button')&&text==='▣'?'archive-arrow-down':glyphs[text];
  node.replaceChildren(icon(name,{size:node.closest('.pw-chip')?16:20}));
 };
 const status=document.querySelector('#status');
 new MutationObserver(changes=>{
  for(const {target,addedNodes} of changes){
   if(target===status&&!status.childElementCount&&!QUIET.includes(status.textContent)){
    const issue=status.dataset.error&&missingCollection(status.textContent);
    if(issue)status.textContent=issue;
    status.prepend(icon(status.dataset.error?'alert-circle-outline':/^Saving/.test(status.textContent)?'content-save':'check-circle-outline',{size:18}));
   }
   for(const root of addedNodes)if(root.nodeType===1&&root.isConnected&&!root.matches('svg')){
    if(root.matches(slots))decorate(root);
    root.querySelectorAll(slots).forEach(decorate);
   }
  }
 }).observe(document.body,{childList:true,subtree:true});
}
addCss(`
body[data-app=platewright] .toolbar .brand-mark{width:36px;height:36px;background:transparent url(/favicon.svg) center/cover no-repeat}
body[data-app=platewright] .pw-burger,body[data-app=platewright] .toolbar .pw-refresh{display:inline-flex;align-items:center;justify-content:center;gap:6px}
body[data-app=platewright] .pw-nav-search{display:flex;align-items:center;position:relative;flex:none}
body[data-app=platewright] .pw-nav-search .pw-icon{position:absolute;left:12px;color:#fffd;pointer-events:none}
body[data-app=platewright] .pw-nav-search input{padding-left:40px}
body[data-app=platewright] .pw-nav-search:focus-within .pw-icon{color:var(--accent)}
body[data-app=platewright] .toolbar input::placeholder{color:#fffd}
body[data-app=platewright] .toolbar input:focus::placeholder{color:#666}
body[data-app=platewright] .sidebar{z-index:14;overscroll-behavior:contain}
body[data-app=platewright] .sidebar nav.pw-account{display:grid;grid-template-columns:40px minmax(0,1fr);grid-template-rows:auto auto auto;gap:0 12px;align-items:center;flex:none;padding:6px 12px 6px 16px;overflow:visible}
body[data-app=platewright] .pw-account:hover{background:transparent}
body[data-app=platewright] .sidebar nav.pw-account .pw-nav-person{grid-column:1/-1;grid-row:1;display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;padding:0;min-height:24px;text-align:left}
body[data-app=platewright] .pw-nav-person .pw-avatar{position:absolute;top:18px;width:40px;height:40px}
body[data-app=platewright] .pw-nav-person strong{grid-column:2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body[data-app=platewright] .pw-account{position:relative}
body[data-app=platewright] .sidebar nav .pw-nav-house,body[data-app=platewright] .pw-nav-favorites{grid-column:2;display:flex;gap:5px;align-items:center;min-height:21px;padding:0;white-space:normal;font-size:12px;line-height:1.25;color:#444;text-align:left;text-decoration:none}
body[data-app=platewright] .pw-nav-favorites:hover,body[data-app=platewright] .sidebar nav .pw-nav-house:hover{text-decoration:underline;background:transparent;color:var(--accent)}
body[data-app=platewright] .pw-nav-favorites .pw-icon,body[data-app=platewright] .pw-create>button .pw-icon{color:var(--accent)}
body[data-app=platewright] .sidebar nav.pw-nav-rail{flex:1;min-height:0;overflow:visible}
body[data-app=platewright] .pw-nav-pages{flex:1;min-height:0;margin:0 -8px;padding:0 8px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
body[data-app=platewright] .sidebar .pw-nav-rail button{width:100%;flex:none}
body[data-app=platewright] .sidebar .pw-nav-rail button .nav-symbol{flex:none;display:flex;margin-left:0}
body[data-app=platewright] .pw-nav-rail button .nav-symbol+span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body[data-app=platewright] .pw-nav-fold>.pw-icon{margin-left:auto;color:#666}
#pw-nav-organizers{padding-left:16px}
body[data-app=platewright] .pw-nav-divider{width:calc(100% + 16px);margin:16px -8px 6px;border:0;border-top:1px solid #e0e0e0}
body[data-app=platewright] .pw-nav-rail .pw-foot{margin-top:auto}
body[data-app=platewright] .sidebar .pw-nav-menu{display:block;flex:none}
body[data-app=platewright] .sidebar .pw-nav-menu>button[aria-expanded=true]{background:#e8e8e8}
body[data-app=platewright] .pw-nav-menu .pw-menu{left:0;right:auto;min-width:0;width:100%;max-height:calc(100dvh - 220px);overflow:auto}
body[data-app=platewright] .pw-nav-menu .pw-menu button{display:flex;flex-direction:row;align-items:center;gap:14px;width:100%;padding:8px 12px;font-size:15px;white-space:normal;text-align:left}
body[data-app=platewright] .pw-nav-menu .pw-menu button:hover,body[data-app=platewright] .pw-nav-menu .pw-menu button:focus-visible{background:var(--soft)}
body[data-app=platewright] .pw-nav-menu .pw-menu button small{margin:3px 0 0;font-size:12px;color:#616161;line-height:1.3}
body[data-app=platewright] .pw-nav-menu.pw-nav-settings .pw-menu{position:fixed;width:228px;left:262px;top:auto;bottom:12px;padding:8px 0}
body[data-app=platewright] .pw-nav-settings .pw-menu button{gap:24px;padding:0 16px;font-size:16px}
body[data-app=platewright] #status>.pw-icon{margin:-2px 8px 0 0}
body[data-app=platewright] dialog>form>h2::before,body[data-app=platewright] .pw-quickadd::before{content:none!important}
body[data-app=platewright] dialog>form>h2,body[data-app=platewright] .form-error,body[data-app=platewright] #status{overflow-wrap:anywhere}
@media(max-width:1150px){
 body[data-app=platewright] .pw-nav-menu.pw-nav-settings .pw-menu{left:226px}
 body[data-app=platewright] .sidebar .pw-nav-rail button .nav-symbol{margin-right:20px}
}
@media(max-width:760px){
 body[data-app=platewright] .sidebar{z-index:40}
 body[data-app=platewright]:not(.pw-drawer-open) .sidebar{box-shadow:none}
 body[data-app=platewright] .sidebar .pw-nav-rail button .nav-symbol{margin-right:32px}
 body[data-app=platewright] .pw-nav-menu.pw-nav-settings .pw-menu{position:absolute;bottom:100%;left:0;width:100%}
 body[data-app=platewright] .pw-nav-search{display:contents}
 body[data-app=platewright] .pw-nav-search .pw-icon{display:none}
 body.pw-search-open[data-app=platewright] .pw-nav-search input{padding-left:14px}
}
`);

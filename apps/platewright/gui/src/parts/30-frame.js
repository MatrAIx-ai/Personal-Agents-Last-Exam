// The frame: the shared toolbar becomes a top bar across the whole page, with the App's name first, the
// search, Refresh and, at the right, the account holder and the household; the side rail starts below it.
// Mealie's frame: an app bar with the drawer button, the name, the search pill and Refresh; the drawer below it
// with the account holder (her own member page), Create, the main items, a divider, the archived recipes as a
// collection, and Pantry and Household at its foot. On a phone the drawer is an overlay opened by the button.
const phone=()=>matchMedia('(max-width:760px)').matches;
function setDrawer(open){document.body.classList.toggle('pw-drawer-open',open);document.querySelector('.pw-burger')?.setAttribute('aria-expanded',String(open));}
function toggleDrawer(){
 if(phone())setDrawer(!document.body.classList.contains('pw-drawer-open'));
 else{const hidden=document.body.classList.toggle('pw-rail-hidden');document.querySelector('.pw-burger')?.setAttribute('aria-expanded',String(!hidden));}
}
// Choosing a drawer item opens that view as it starts: its list, the current week, no record open.
function leaveForNav(){moves++;recipeOpen=false;routeEdit=false;shopOpen=false;weekStart=null;pastOpen=false;for(const k of Object.keys(focus))focus[k]=null;resetViews();closeMenu();setDrawer(false);}
let menuOpen=false;
const closeMenu=()=>{menuOpen=false;document.querySelector('.pw-menu')?.remove();document.querySelector('.pw-create>button')?.setAttribute('aria-expanded','false');};
function createItems(){
 return [has(TOOLS.create)&&['Recipe','Create a recipe by hand',()=>recipeEditor()],
  has(TOOLS.slotSet)&&['Meal','Plan a meal on a day',()=>slotEditor({date:UI.aux.today||lastToday})],
  has(TOOLS.lineSet)&&['Shopping list item','Add an item to the list',()=>lineDialog()],
  has(TOOLS.pantrySet)&&['Pantry item','Add stock to the pantry',()=>pantryDialog()],
  // Items the other parts register (02-core.js registerCreate), after these four.
  ...CREATES.filter(c=>!c.tool||has(c.tool)).map(c=>[c.label,c.hint,c.go])].filter(Boolean);
}
function frameTop(){
 const bar=document.querySelector('.toolbar'),shell=document.querySelector('.app-shell'),side=document.querySelector('.sidebar');if(!bar||!shell||!side)return;
 if(!bar.dataset.pwFramed){bar.dataset.pwFramed='1';shell.prepend(bar);const brand=side.querySelector('.brand');if(brand)bar.prepend(brand);
  bar.prepend(el('button',{type:'button',class:'pw-burger','aria-label':'Navigation menu','aria-expanded':String(!phone())},'☰'));
  bar.querySelector('.pw-burger').addEventListener('click',toggleDrawer);
  shell.append(el('div',{class:'pw-scrim','aria-hidden':'true',onclick:()=>setDrawer(false)}));
  side.querySelector('nav')?.addEventListener('click',e=>{if(e.target.closest('nav button'))leaveForNav();},true);
  document.addEventListener('click',e=>{if(menuOpen&&!e.target.closest('.pw-create'))closeMenu();});
  // On a phone the app bar carries icon buttons, as Mealie's: search (it opens the field across the bar) and
  // Refresh; the names stay as their tooltips and accessible names.
  const find=bar.querySelector('input[type=search]'),refresh=[...bar.querySelectorAll('button')].find(b=>b.textContent.trim()==='Refresh');
  if(find){const open=el('button',{type:'button',class:'pw-barbtn pw-searchbtn','aria-label':'Search',title:'Search','aria-expanded':'false'},el('span',{class:'pw-lens','aria-hidden':'true'}));
   open.addEventListener('click',()=>{const on=document.body.classList.toggle('pw-search-open');open.setAttribute('aria-expanded',String(on));if(on)find.focus();});
   find.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('pw-search-open')){document.body.classList.remove('pw-search-open');open.setAttribute('aria-expanded','false');open.focus();}});
   find.addEventListener('blur',()=>{if(!find.value){document.body.classList.remove('pw-search-open');open.setAttribute('aria-expanded','false');}});
   find.before(open);}
  if(refresh){refresh.classList.add('pw-barbtn','pw-refresh');refresh.title='Refresh';refresh.setAttribute('aria-label','Refresh');refresh.replaceChildren(el('span',{class:'ic','aria-hidden':'true'},'↻'),el('span',{class:'lbl'},'Refresh'));}
 }
 // The account holder, then Create; Create is shown only when the run's policy lets the account write.
 if(holderName){
  let account=side.querySelector('.pw-account');
  if(!account){account=el('button',{type:'button',class:'pw-account'});account.addEventListener('click',()=>{if(!holderId)return;leaveForNav();focus.household=holderId;UI.navigate('household').catch(UI.error);});side.prepend(account);}
  if(account.dataset.name!==holderName+'|'+householdName){account.dataset.name=holderName+'|'+householdName;account.setAttribute('aria-label','Your needs: '+holderName);
   account.replaceChildren(avatar(holderName),el('span',{},el('strong',{},holderName),el('small',{},householdName||'Household')));}
 }
 const items=UI?createItems():[];
 let create=side.querySelector('.pw-create');
 if(items.length&&!create){
  create=el('div',{class:'pw-create'},el('button',{type:'button','aria-haspopup':'menu','aria-expanded':'false',onclick:e=>{e.stopPropagation();if(menuOpen)return closeMenu();menuOpen=true;e.currentTarget.setAttribute('aria-expanded','true');
   create.append(el('div',{class:'pw-menu',role:'menu'},createItems().map(([label,hint,go])=>el('button',{type:'button',role:'menuitem',onclick:()=>{closeMenu();setDrawer(false);Promise.resolve(go()).catch(err=>UI.error(err));}},el('span',{},label),el('small',{},hint)))));}},el('b',{'aria-hidden':'true'},'+'),'Create'));
  side.querySelector('nav').before(create);
 }else if(!items.length&&create)create.remove();
 navMarks();
 watchStatus();
}
// Drawer items after the main ones: the archived recipes stand below a divider as a collection (Mealie's
// cookbooks), Pantry and Household sit at the foot (Mealie's data management and household settings).
function navMarks(){
 for(const b of document.querySelectorAll('.sidebar nav button')){const t=b.textContent;
  b.classList.toggle('pw-collection',/Archived recipes/.test(t));b.classList.toggle('pw-foot',/^.(Pantry|Household)/.test(t));}
}


// ---- Shopping Lists --------------------------------------------------------------------------------
// Shared with Pantry, Household and Timeline.
const pageTitle=(picture,title,text)=>el('header',{class:'pw-title'},illustration(picture),el('h2',{},title),text?el('p',{},text):null);
const listWindow=list=>dayLabel(list.start,{day:'numeric',month:'short'})+' – '+dayLabel(list.end,{day:'numeric',month:'short'});
const PLAN_LIST='shopping-list';
let manualListId=null,shoppingReturn=null,lineReturn=null;
const foldedLabels=new Set(),pendingTicks=new Map();
const shoppingId=()=>manualListId||PLAN_LIST;

// The mount reads the plan list (including its date window, pantry and stale flag). Keep it for the
// overview. pageOpen and lineDetail both need the open list, including when it is a manual one.
registerView('shopping',{
 reset(){manualListId=null;},
 parse({parts:[id,line]}){
  if(id&&id!=='current'&&ID.test(id)){
   shopOpen=true;manualListId=id===PLAN_LIST?null:id;
   if(line&&ID.test(line))focus.shopping=line;
  }
 },
 route(q,path){if(shopOpen&&manualListId)return path.replace('/current','/'+encodeURIComponent(manualListId));},
 routeKey:()=>manualListId||'',
 async load(ui,read,aux){
  const id=manualListId,plan=aux.shopping;
  const lists=(await read(TOOLS.listsGet,{}))?.lists||[];
  const shopping=id?(lists.some(l=>l.id===id)?await read(TOOLS.listsGet,{id}):null):plan;
  return {shopping,planShopping:plan,shopLists:lists,shopManual:id};
 }
});
registerCreate(60,'Shopping list','Create a list by hand',()=>shoppingNameDialog(),TOOLS.listsSet);

function shoppingProblem(message){throw Object.assign(Error(message),{code:'form_check'});}
function shoppingName(input,tool,kind){
 const name=input.value.trim();
 if(!name)shoppingProblem('Give the '+kind+' a name.');
 const problem=schemaProblem(schemas.get(tool)?.properties.name,name,kind+' name');
 if(problem)shoppingProblem(problem);
 return name;
}
// Give slow openers feedback without flashing a banner for a cached read.
async function shoppingWait(message,promise){
 const status=document.getElementById('status'),since=moves;
 const timer=setTimeout(()=>{
  if(!moved(since)&&!writesWaiting&&!status?.dataset.error&&!document.querySelector('dialog[open]'))announce(message);
 },300);
 try{return await promise;}
 finally{
  clearTimeout(timer);
  if(status?.textContent===message&&!status.dataset.error)announce('');
 }
}
// Success banners clear after a few seconds so they do not permanently cover the last row.
// Leave progress, a new message or a queued error alone.
let shoppingTimer;
function shoppingNotice(text){
 clearTimeout(shoppingTimer);
 shoppingTimer=setTimeout(()=>{
  const status=document.getElementById('status');
  if(!writesWaiting&&!status?.dataset.error&&status?.textContent===text)announce('');
 },4000);
 return text;
}
// Keep the shared form's single-dialog, saving, retry, focus and refusal behaviour. Make edits
// inert during a save and retire a validation message when the person corrects the fields.
function shoppingDialog({since=moves,after,success,...options},glyph='square-edit-outline'){
 if(document.querySelector('dialog[open]'))return null;
 const d=formDialog({...options,since,after:r=>{
  if(moved(since))return;
  if(success)announce(shoppingNotice(success));
  return after?.(r);
 }});
 if(!d)return null;
 d.classList.add('pw-list-dialog');
 d.querySelector('h2').prepend(icon(options.danger?'delete':glyph));
 const error=d.querySelector('.form-error');
 function clear(){
  if(['conflict','form_check','invalid_arguments','invalid_window','invalid_quantity'].includes(error.dataset.code)){
   error.textContent='';delete error.dataset.code;
  }
 }
 d.addEventListener('input',clear);
 d.addEventListener('change',clear);
 d.addEventListener('cancel',e=>{if(d.hasAttribute('aria-busy'))e.preventDefault();});
 const busy=new MutationObserver(()=>{
  const saving=d.hasAttribute('aria-busy');
  d.querySelector('.fields').inert=saving;
  d.querySelector('.form-actions button[type=button]').disabled=saving;
 });
 busy.observe(d,{attributes:true,attributeFilter:['aria-busy']});
 d.addEventListener('close',()=>busy.disconnect(),{once:true});
 return d;
}
function shoppingCreate(go){return button([icon('plus',{size:20}),'Create'],go,{class:'pw-btn ok'});}
function shoppingBack(text,go){return button([icon('arrow-left-bold-outline',{size:18}),text],go,{class:'pw-back'});}
// Only the fill of a decorative SVG varies with a validated label colour. All layout rules are constant.
function shoppingPaint(color,cls){
 const svg=document.createElementNS(SVG_NS,'svg'),rect=document.createElementNS(SVG_NS,'rect');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('class',cls);
 rect.setAttribute('width','100%');rect.setAttribute('height','100%');
 rect.setAttribute('fill',/^#[0-9a-f]{6}$/.test(color)?color:'#959595');
 svg.append(rect);return svg;
}

function shoppingSync(){
 // The mount clears the recipe query after the phone drawer has already blurred its field.
 // Collapse the empty, unfocused field too so it cannot overlap the app name on this view.
 const search=searchBox();
 if(!search?.value&&document.activeElement!==search&&document.body.classList.contains('pw-search-open')){
  document.body.classList.remove('pw-search-open');
  document.querySelector('.pw-searchbtn')?.setAttribute('aria-expanded','false');
 }
 // A quick press after Back or Forward can land while the mount still suppresses history
 // updates. Finish that navigation once the popstate settles.
 if(!popping||location.hash===routeOf())return;
 const since=moves;
 function sync(){
  if(moved(since))return;
  if(popping)setTimeout(sync,50);else syncRoute();
 }
 setTimeout(sync,50);
}
async function openShoppingList(id,line=null){
 const here=UI.section==='shopping';
 if(!here)leaveForNav();else moves++;
 shopOpen=true;focus.shopping=line;manualListId=id===PLAN_LIST?null:id;
 basketOpen=false;foldedLabels.clear();lineReturn=null;
 const since=moves;
 if(!here)return UI.navigate('shopping');
 if(UI.aux.shopManual!==manualListId)await shoppingWait('Opening list…',UI.refresh());
 else await rerender();
 if(!moved(since)){window.scrollTo(0,0);restoreFocus(null);}
}
function allShoppingLists(){
 moves++;shopOpen=false;manualListId=null;focus.shopping=null;lineReturn=null;
 return rerender();
}
function shoppingNameDialog(list){
 const name=textInput(list?.name||'',{'aria-label':'Name',autocomplete:'off'});
 return shoppingDialog({title:list?'Rename shopping list':'Create shopping list',tool:TOOLS.listsSet,submitLabel:list?'Rename':'Create',
  fields:[field('Name',name)],build:()=>({...list?{id:list.id}:{},name:shoppingName(name,TOOLS.listsSet,'list')}),
  before:list,success:list?'Shopping list renamed.':'Shopping list created.',after:r=>{if(!list)return openShoppingList(r.id);}},list?'square-edit-outline':'plus');
}
function deleteShoppingList(list){
 return shoppingDialog({title:'Delete '+list.name+'?',tool:TOOLS.listsRemove,danger:true,submitLabel:'Delete list',
  note:'This removes the list and '+plural(list.lines.length,'item')+'.',before:list,build:()=>({id:list.id}),
  success:'Deleted '+list.name+'.',after:allShoppingLists});
}
function shoppingOverview(ui){
 const plan=ui.aux.planShopping?.list;
 const pane=el('div',{class:'pw-pane pw-lists pw-list-overview'},pageTitle('shopping','Shopping Lists'));
 const bar=el('div',{class:'pw-bar'});
 if(has(TOOLS.generate))bar.append(button('Make from the plan',()=>generateDialog(plan),{class:'pw-list-plan'}));
 if(has(TOOLS.listsSet))bar.append(shoppingCreate(()=>shoppingNameDialog()));
 if(bar.childElementCount)pane.append(bar);
 for(const l of ui.aux.shopLists){
  const card=button([icon('cart-check',{size:30}),
   el('span',{class:'pw-list-name'},l.name,l.main?el('small',{},plan?listWindow(plan)+(plan.stale?' · The plan, pantry, recipes or profiles changed since this list was made.':''):'Make from the plan to get started.'):null),
   el('span',{class:'pw-list-count'},l.needed_count+' to buy')],()=>{
    shoppingReturn={card:focusMemo(card),y:window.scrollY};
    return openShoppingList(l.id);
   },{class:'pw-listcard','data-list-id':l.id,'data-item-id':l.id,'aria-label':l.name+', '+l.needed_count+' to buy'});
  pane.append(card);
 }
 if(shoppingReturn){
  const {card,y}=shoppingReturn;shoppingReturn=null;
  requestAnimationFrame(()=>{if(pane.isConnected){window.scrollTo(0,y);restoreFocus(card);}});
 }
 return pane;
}

function shoppingHeader(summary,list,needed){
 const tools=el('div',{class:'pw-list-actions'});
 const copy=roundButton('content-copy','Copy',async()=>{
  if(!navigator.clipboard?.writeText)throw Error('Clipboard access is unavailable in this browser.');
  try{await navigator.clipboard.writeText(needed.map(l=>[qty(l.quantity,l.unit),l.name].filter(Boolean).join(' ')).join('\n'));}
  catch(e){throw Error('Could not copy the list. Allow clipboard access and try again.');}
  announce(shoppingNotice('Copied '+plural(needed.length,'item')+' to the clipboard.'));
 },{disabled:!needed.length});
 if(!needed.length)copy.title='There are no items to buy.';
 tools.append(copy);
 const items=[
  has(TOOLS.labelsList)&&{label:'Manage Labels',icon:'tag-multiple-outline',go:openShoppingLabels},
  has(TOOLS.listsSet)&&{label:'Rename',icon:'square-edit-outline',disabled:summary.main,reason:"The plan's list keeps its name",go:()=>fromMenu(()=>shoppingNameDialog(list))},
  !summary.main&&has(TOOLS.listsRemove)&&{label:'Delete list',icon:'delete',go:()=>fromMenu(()=>deleteShoppingList(list))}
 ];
 const menu=kebab(items,{label:'List actions'});
 // The menu item has gone by the time its action runs. The persistent button is the form's opener.
 function fromMenu(go){menu.querySelector('button').focus({preventScroll:true});return go();}
 if(items.some(Boolean))tools.append(menu);
 return el('div',{class:'pw-listhead'},shoppingBack('All Lists',allShoppingLists),el('h3',{},summary.name),tools);
}
function shoppingQuickAdd(){
 const what=textInput('',{'aria-label':'Add an item',placeholder:'Add item',autocomplete:'off'});
 const more=roundButton('chevron-down','Add item',()=>lineDialog(null,what.value.trim()));
 const quick=el('form',{class:'pw-quickadd'},icon('food-apple',{size:22}),what,more);
 quick.addEventListener('submit',e=>{e.preventDefault();more.click();});
 return el('div',{class:'pw-list-input'},quick);
}

// The optimistic value follows a line across redraws. Each press captures its own target and list
// while the queue uses the state saved by the previous job for stale-version comparison.
function shoppingTick(l,id){
 const key=id+'/'+l.id,box=el('input',{type:'checkbox',disabled:!has(TOOLS.lineSet)||l.state==='excluded'});
 const state=pendingTicks.get(key)||{waiting:0,checked:l.state==='ticked'};
 state.box=box;
 const draw=value=>{
  state.checked=value;
  state.box.checked=value;
  state.box.setAttribute('aria-label',(value?'Untick ':'Tick ')+l.name);
  state.box.setAttribute('aria-busy',String(state.waiting>0));
 };
 draw(state.checked);
 if(box.disabled)return box;
 if(!state.press)state.press=optimistic(state.checked,draw,async next=>{
  const memo=focusMemo(state.box);
  await write(TOOLS.lineSet,{id:l.id,list_id:id,ticked:next},{
   before:()=>shoppingLine(UI.aux.shopping?.list,id,l.id)||l,
   success:()=>shoppingNotice((next?'Ticked ':'Unticked ')+l.name+'.'),
   settle:()=>{if(!--state.waiting){pendingTicks.delete(key);state.box.removeAttribute('aria-busy');}}
  });
  if(!state.waiting&&UI.section==='shopping'&&shoppingId()===id){
   const current=document.querySelector('.pw-row[data-line-id="'+window.CSS.escape(l.id)+'"] input');
   const fold=current?.closest('.pw-basket:not([open])')?.querySelector('summary');
   restoreFocus(fold?focusMemo(fold):memo);
  }
 });
 box.addEventListener('click',e=>{
  e.stopPropagation();state.waiting++;pendingTicks.set(key,state);state.press(value=>!value);
 });
 return box;
}
function shoppingRow(l,id,meals){
 const source=l.kind==='manual'?(l.ingredient_id&&l.text?l.text:'Added by hand'):
  l.slots.map(key=>[shoppingDishes(meals.get(key)),slotLabel(key)].filter(Boolean).join(' · ')).join('; ');
 const edit=has(TOOLS.lineSet)||has(TOOLS.itemMove);
 const open=()=>{
  moves++;lineReturn=focusMemo(row);
  return show('shopping','shopping',l.id).then(()=>restoreFocus(null));
 };
 const row=el('div',{class:'pw-row '+l.state,role:'button',tabindex:'0','data-line-id':l.id,'aria-pressed':String(focus.shopping===l.id),
  onclick:()=>open().catch(UI.error),onkeydown:activate(()=>open().catch(UI.error))},
  shoppingTick(l,id),el('span',{class:'grow'},
   el('span',{},qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'',el('strong',{class:'pw-free'},l.name)),
   l.excluded_reason?el('small',{class:'pw-list-reason'},l.excluded_reason):null,
   source?el('small',{},source):null),
  l.surplus?tag('Surplus'):null,
  edit?roundButton('square-edit-outline','Edit '+l.name,()=>lineDialog(l),{class:'edit','data-item-id':'edit-'+l.id}):null);
 return row;
}
function shoppingDishes(slot){return slot?.dishes.filter(d=>d.kind==='recipe').map(d=>d.title).join(', ')||slot?.title||'';}
function shoppingGroup(group,lines,row){
 const key=shoppingId()+'/'+(group.label_id||''),name=group.label_id?group.name:'No Label';
 const body=el('div',{hidden:foldedLabels.has(key)},lines.map(row));
 const head=button(null,()=>{
  body.hidden=!body.hidden;
  if(body.hidden)foldedLabels.add(key);else foldedLabels.delete(key);
  draw();
 },{class:'pw-list-fold'});
 function draw(){
  head.setAttribute('aria-expanded',String(!body.hidden));
  head.replaceChildren(el('span',{},name),el('small',{},String(lines.length)),icon(body.hidden?'chevron-down':'chevron-up',{size:20}));
 }
 draw();
 return el('section',{class:'pw-list-group','aria-label':name,'data-label-id':group.label_id||''},
  shoppingPaint(group.color,'pw-list-stripe'),el('h4',{},head),body);
}
function shoppingView(shown,ui){
 shoppingSync();
 if(!shopOpen)return shoppingOverview(ui);
 const id=shoppingId(),list=ui.aux.shopping?.list,summary=ui.aux.shopLists.find(l=>l.id===id);
 const pane=el('div',{class:'pw-pane pw-list-page'});
 if(!summary){
  pane.append(shoppingBack('All Lists',allShoppingLists),el('p',{class:'muted'},'This shopping list is no longer available.'));
  return pane;
 }
 const byId=new Map((list?.lines||[]).map(l=>[l.id,l]));
 const groups=(list?.groups||[]).map(g=>[g,g.line_ids.map(k=>byId.get(k)).filter(l=>l.state==='needed')]).filter(([,ls])=>ls.length);
 const needed=groups.flatMap(([,ls])=>ls);
 pane.append(shoppingHeader(summary,list,needed));
 if(!list){
  pane.append(el('p',{class:'pw-list-empty'},'The shopping list hasn’t been made from the plan yet.'));
  if(has(TOOLS.generate))pane.append(button('Make from the plan',()=>generateDialog(),{class:'pw-btn ok'}));
  return pane;
 }
 if(list.stale)pane.append(el('div',{class:'pw-banner',role:'note'},'The plan, pantry, recipes or profiles changed since this list was made.',
  has(TOOLS.generate)?button('Update the list',()=>shoppingDialog({title:'Update the list for '+listWindow(list)+'?',tool:TOOLS.generate,
   build:()=>({start:list.start,end:list.end}),note:'Your own items, ticks and exclusions are kept.',submitLabel:'Update the list',success:'Shopping list updated.'},'refresh')):null));
 if(has(TOOLS.lineSet))pane.append(shoppingQuickAdd());
 const meals=ui.aux.listMeals,row=l=>shoppingRow(l,id,meals);
 for(const [group,lines] of groups)pane.append(shoppingGroup(group,lines,row));
 if(!needed.length)pane.append(el('p',{class:'pw-list-empty'},list.lines.length?'Nothing left to buy.':'No items yet.'));
 const ticked=list.lines.filter(l=>l.state==='ticked');
 if(ticked.length){
  const d=el('details',{class:'pw-basket',open:basketOpen},el('summary',{},'In the basket · '+ticked.length,icon('chevron-down',{size:20})),...ticked.map(row));
  d.addEventListener('toggle',()=>{if(d.isConnected)basketOpen=d.open;});pane.append(d);
 }
 if(summary.main)shoppingPlanDetails(pane,list,meals,row);
 if(!focus.shopping&&lineReturn){const memo=lineReturn;lineReturn=null;restoreFocus(memo);}
 return pane;
}
// Only the main list has exclusions, a pantry calculation and links back to planned meals.
function shoppingPlanDetails(pane,list,meals,row){
 const excluded=list.lines.filter(x=>x.state==='excluded');
 if(excluded.length)pane.append(el('h4',{class:'pw-group'},'Not buying · '+excluded.length),...excluded.map(row));
 if(list.optional_lines?.length)pane.append(el('h4',{class:'pw-group'},'Optional, not on the list'),el('p',{class:'muted'},[...new Set(list.optional_lines.map(o=>o.name))].join(', ')));
 if(list.expiring_before_use?.length)pane.append(el('h4',{class:'pw-group'},'In the pantry but expiring before use'),el('p',{class:'muted'},list.expiring_before_use.map(o=>o.name+' (use by '+fullDate(o.use_by)+', needed '+fullDate(o.first_needed)+')').join(', ')));
 const slotIds=[...new Set(list.lines.flatMap(l=>l.kind==='derived'?l.slots:[]))].sort();
 if(slotIds.length)pane.append(el('section',{class:'pw-linked','aria-label':'Made from'},el('h3',{class:'pw-sect'},icon('silverware-fork-knife'),'Made from '+plural(slotIds.length,'meal')),
  slotIds.map(id=>{
   const slot=meals.get(id),d=slot?.dishes.find(x=>x.kind==='recipe');
   return el('div',{class:'pw-prow-mini'},slot?.kind==='note'?icon('text-box-outline'):thumb(d?.recipe_id||'',d?.title||'','s'),
    el('span',{class:'grow'},shoppingDishes(slot)||'A meal',el('small',{},slotLabel(id))));
  })));
}

function lineDetail(ui){
 const list=ui.aux.shopping?.list,l=list?.lines.find(x=>x.id===focus.shopping);
 if(!l)return el('div',{});
 const back=()=>{moves++;focus.shopping=null;return rerender();};
 const actions=el('div',{class:'pw-actions'});
 if(has(TOOLS.lineSet)||has(TOOLS.itemMove))actions.append(button('Edit item',()=>lineDialog(l)));
 if(l.kind==='derived'&&has(TOOLS.lineSet)){
  if(l.state==='excluded')actions.append(button('Buy it after all',()=>shoppingDialog({title:'Put '+l.name+' back on the list?',tool:TOOLS.lineSet,
   build:()=>({id:l.id,list_id:list.id,excluded:false}),submitLabel:'Put back on the list',success:l.name+' is back on the list.'},'cart-check')));
  if(l.state==='needed')actions.append(button('Not buying',()=>excludeDialog(l)));
 }
 if(l.kind==='manual'&&has(TOOLS.lineRemove))actions.append(button('Remove',()=>shoppingDialog({title:'Remove '+l.name+' from the list?',
  tool:TOOLS.lineRemove,build:()=>({id:l.id,list_id:list.id}),after:back,submitLabel:'Remove item',success:'Removed '+l.name+'.',danger:true})));
 const label=list.groups.find(g=>g.label_id===l.label_id);
 return el('article',{class:'pw-page pw-list-detail'},shoppingBack('Back to the list',back),el('span',{class:'kicker'},l.kind==='manual'?'Added by hand':'From the plan'),
  el('h2',{},l.name),el('div',{class:'tags'},tag(cap(l.state)),l.surplus?tag('Surplus'):null),actions,
  metadata('To buy',qty(l.quantity,l.unit)),metadata('Label',label?.label_id?label.name:'No Label'),
  l.ingredient_id&&l.text?metadata('Note',l.text):null,
  l.kind==='derived'?[metadata('Needed in all',qty(l.needed_total,l.unit)),metadata('From the pantry',qty(l.from_pantry,l.unit)),
   metadata('For',l.slots.map(id=>{const t=shoppingDishes(ui.aux.listMeals?.get(id));return slotLabel(id)+(t?' ('+t+')':'');}).join(', ')),
   metadata('First needed',fullDate(l.first_needed))]:null,
  l.excluded_reason?metadata('Why not',l.excluded_reason):null,el('h3',{},'History'),history(l.history));
}

async function generateDialog(w){
 const since=moves;
 if(!w){
  const p=has(TOOLS.plan)?await shoppingWait('Loading the plan…',UI.call(TOOLS.plan,{})):null;
  if(moved(since))return;
  w={start:p?.start||UI.aux.today||'',end:p?.end||UI.aux.today||''};
 }
 const start=dateInput(w.start,{required:true}),end=dateInput(w.end,{required:true});
 shoppingDialog({since,title:'Make a shopping list',tool:TOOLS.generate,submitLabel:'Make list',
  note:'From every planned meal in the window (at most 28 days), less usable pantry stock. Your own items, ticks and exclusions are kept.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'From',start),el('label',{},'To',end))],build:()=>({start:start.value,end:end.value}),
  success:'Shopping list made from the plan.',after:()=>openShoppingList(PLAN_LIST)},'calendar');
}
function excludeDialog(l){
 const reason=textInput('',{placeholder:'e.g. Using parsley from the garden'});
 shoppingDialog({title:'Not buying '+l.name,tool:TOOLS.lineSet,submitLabel:'Leave it off',fields:[field('Reason',reason)],
  success:'Left '+l.name+' off the list.',build:()=>{
   if(!reason.value.trim())shoppingProblem('Give a reason for leaving this item off the list.');
   return {id:l.id,list_id:PLAN_LIST,excluded:true,reason:reason.value.trim()};
  }});
}

// A derived line's amount belongs to the plan. Never send it back as a hand edit. An item without
// a quantity stays that way if the only change is to its label.
function shoppingManualFields(l,typed,ingredients,fields){
 const byId=new Map(ingredients.map(i=>[i.id,i]));
 const ing=select([['','Something else (free text)'],...ingredients.map(i=>[i.id,i.name])],l?.ingredient_id||'',{'aria-label':'Ingredient'});
 const text=textInput(l?.text||'',{placeholder:'e.g. Birthday candles'});
 const ingredient=byId.get(l?.ingredient_id),q=numberInput(l?l.quantity:1,{'aria-label':'Quantity'});
 const unit=unitSelect(ingredient,TOOLS.lineSet,l?.unit||ingredient?.buy_unit||'each',{'aria-label':'Unit'});
 if(l&&l.quantity!==null&&!l.unit&&!l.ingredient_id){
  unit.prepend(el('option',{value:''},'No unit'));unit.value='';
 }
 function choose(){
  const i=byId.get(ing.value);
  refillUnits(unit,i,TOOLS.lineSet);unit.value=i?.buy_unit||'each';text.disabled=!!i;
 }
 ing.addEventListener('change',choose);
 if(!l&&typed){
  const t=typed.toLowerCase(),hit=ingredients.find(i=>i.name.toLowerCase()===t||(i.aliases||[]).some(a=>a.toLowerCase()===t));
  if(hit){ing.value=hit.id;choose();}else text.value=typed;
 }
 text.disabled=!!ing.value;ing.disabled=!!l;
 fields.append(field('Ingredient',ing),field(l?.ingredient_id?'Note':'Or type an item',text),el('div',{class:'pw-inline'},el('label',{},'Quantity',q),el('label',{},'Unit',unit)));
 return ()=>{
  const patch={};
  if(!ing.value&&!text.value.trim())shoppingProblem('Choose an ingredient or type an item.');
  if(!l&&ing.value)patch.ingredient_id=ing.value;
  if(!ing.value&&text.value.trim()!==l?.text)patch.text=text.value.trim();
  const quantity=q.value===''?null:Number(q.value);
  if(quantity!==null&&(!(quantity>0)||quantity>1000000))shoppingProblem('Enter a quantity greater than zero and at most 1,000,000.');
  const measure=quantity===null?null:unit.value||null;
  if(quantity!==l?.quantity||measure!==l?.unit){
   patch.quantity=quantity;patch.unit=measure;
  }
  return patch;
 };
}
async function lineDialog(l,typed){
 const since=moves,id=shoppingId(),derived=l?.kind==='derived',canEdit=has(TOOLS.lineSet);
 const [ingredients,labels]=await shoppingWait('Loading item options…',Promise.all([
  !derived&&canEdit&&has(TOOLS.ingredients)?allIngredients():[],
  canEdit&&has(TOOLS.labelsList)?UI.call(TOOLS.labelsList,{}).then(r=>r.labels):[]
 ]));
 if(moved(since)||document.querySelector('dialog[open]'))return;
 const fields=el('fieldset',{class:'pw-list-fields'});
 const manual=!derived&&canEdit?shoppingManualFields(l,typed,ingredients,fields):null;
 if(derived||!canEdit)fields.append(el('div',{class:'pw-list-food'},icon('food-apple'),el('span',{},qty(l.quantity,l.unit)+' ',el('strong',{},l.name)),
  derived?el('small',{},'The amount comes from the plan.'):null));
 const label=select([['','No Label'],...labels.map(x=>[x.id,x.name])],l?.label_id||'',{'aria-label':'Label',disabled:!labels.length});
 if(canEdit&&has(TOOLS.labelsList))fields.append(field('Label',label));
 function edits(){
  const patch=manual?manual():{};
  if(canEdit&&has(TOOLS.labelsList)&&(label.value||null)!==(l?.label_id||null))patch.label_id=label.value||null;
  return patch;
 }
 const targets=l&&has(TOOLS.itemMove)?UI.aux.shopLists.filter(x=>x.id!==id):[];
 const move=select([['',targets.length?'Keep on this list':'No other lists'],...targets.map(x=>[x.id,x.name])],'',{'aria-label':'Move to list',disabled:!targets.length});
 const moveField=field('Move to list',move),help=el('p',{class:'pw-list-hint','aria-live':'polite'});
 const canMove=l&&has(TOOLS.itemMove),onlyMove=derived&&!labels.length||!canEdit;
 // One form, one operation. Switching to Move reuses the very same fields, so switching back
 // (including after a refusal) retains every edit. Both paths go through formDialog and write.
 let d;
 function draw(){
  const to=targets.find(x=>x.id===move.value);
  const moving=!!to||!canEdit;
  fields.disabled=moving;
  help.textContent=to?(derived?'A copy goes to '+to.name+'. This line is left off the plan list.':'Move '+l.name+' to '+to.name+'?'):
   onlyMove&&!targets.length?'Create a label or another list to edit this item.':
   canMove&&!targets.length?'Create another shopping list to move this item.':'';
  d=shoppingDialog({since,title:l?'Edit item':'Add to the list',tool:moving?TOOLS.itemMove:TOOLS.lineSet,
   submitLabel:moving?'Move':l?'Save':'Add',fields:canMove?[fields,moveField,help]:[fields],
   build:()=>{
    const patch=edits();
    if(moving){
     if(!to)shoppingProblem('Choose another shopping list.');
     if(Object.keys(patch).length)shoppingProblem('Choose “Keep on this list” and save your edits before moving this item.');
     return {id:l.id,list_id:id,to_list_id:to.id};
    }
    if(l&&!Object.keys(patch).length)shoppingProblem('Change '+(derived?'the label':'the item')+' or choose another list.');
    return {...l?{id:l.id}:{},list_id:id,...patch};
   },
   before:moving?{line:l,source:UI.aux.shopping?.list?.name,destination:to?.name}:l||undefined,
   success:to?'Moved '+l.name+' to '+to.name+'.':l?'Item saved.':'Item added.',
   after:r=>{
    if(moving){
     if(focus.shopping===l.id&&!derived){focus.shopping=null;return rerender();}
    }else if(!l){
     if(UI.section!=='shopping'||!shopOpen)return openShoppingList(id,r.id);
     return show('shopping','shopping',r.id);
    }
   }
  },l?'square-edit-outline':'plus');
  if(d&&onlyMove&&!to)d.querySelector('button[type=submit]').disabled=true;
 }
 move.addEventListener('change',()=>{
  if(!d?.open)return;
  if(d.hasAttribute('aria-busy'))return;
  d.dataset.replaced='1';d.close();draw();move.focus({preventScroll:true});
 });
 draw();
}

// ---- Write targets ---------------------------------------------------------------------------------
// A manual list and its lines have a different read from the plan. A line's label is editable even
// when its amount comes from a recipe. Include it in the comparison for both kinds of line.
const shoppingLine=(list,id,line)=>list?.id===id?list.lines.find(l=>l.id===line)||null:undefined;
const shoppingLineKey=l=>l&&[l.id,l.kind,l.ingredient_id,l.text,l.quantity,l.unit,l.state,l.excluded_reason,l.label_id];
function shoppingLineChange(before,now){
 if(!before&&!now)return 'The order of the items changed elsewhere while this was open';
 if(!before)return now.name+' was added to the list elsewhere while this was open';
 if(!now)return before.name+' was removed from the list elsewhere while this was open';
 if(before.state!==now.state)return before.name+' was '+({ticked:'ticked',needed:'put back on the list',excluded:'left off the list'}[now.state])+' elsewhere while this was open';
 if(before.label_id!==now.label_id)return 'The label for '+before.name+' was '+(now.label_id?'changed'+(now.labelName?' to '+now.labelName:''):'removed')+' elsewhere while this was open';
 if(before.excluded_reason!==now.excluded_reason)return 'The reason for leaving off '+before.name+' changed elsewhere to “'+now.excluded_reason+'”';
 return before.name+' was changed elsewhere while this was open (now '+[qty(now.quantity,now.unit),now.name].filter(Boolean).join(' ')+')';
}
async function shoppingListRead(id){
 if(!id||id===PLAN_LIST)return UI.call(TOOLS.shopping,{});
 try{return await UI.call(TOOLS.listsGet,{id});}
 catch(e){
  if(e.code!=='not_found')throw e;
  return {version:(await UI.call(TOOLS.listsGet,{})).version,list:null};
 }
}
const lineWriteTarget={
 record:(a,x)=>a.id?shoppingLine(x.shopping?.list,a.list_id||PLAN_LIST,a.id):undefined,
 async read(a){
  const r=await shoppingListRead(a.list_id);
  const line=r.list?.lines.find(x=>x.id===a.id);
  const labelName=line?.label_id&&r.list.groups.find(g=>g.label_id===line.label_id)?.name;
  return {version:r.version,record:line?{...line,labelName}:null};
 },
 fingerprint:l=>JSON.stringify(shoppingLineKey(l)),
 changeText:(a,b,n)=>shoppingLineChange(b,n)
};
registerWriteTarget(TOOLS.lineSet,lineWriteTarget);
registerWriteTarget(TOOLS.lineRemove,lineWriteTarget);
registerWriteTarget(TOOLS.itemMove,{
 record:(a,x)=>({line:lineWriteTarget.record(a,x),source:x.shopping?.list?.name,destination:x.shopLists.find(l=>l.id===a.to_list_id)?.name}),
 async read(a){
  const r=await lineWriteTarget.read(a),all=await UI.call(TOOLS.listsGet,{});
  return {version:r.version,record:{line:r.record,source:all.lists.find(l=>l.id===a.list_id)?.name,destination:all.lists.find(l=>l.id===a.to_list_id)?.name}};
 },
 fingerprint:r=>JSON.stringify([shoppingLineKey(r.line),r.source,r.destination]),
 changeText:(a,b,n)=>{
  for(const k of ['source','destination'])if(b[k]!==n[k])return b[k]+(n[k]?' was renamed to '+n[k]:' was removed')+' elsewhere while this was open';
  return shoppingLineChange(b.line,n.line);
 }
});
const listWriteTarget={
 record:(a,x)=>a.id&&x.shopping?.list?.id===a.id?x.shopping.list:undefined,
 async read(a){
  const r=a.id?await shoppingListRead(a.id):await UI.call(TOOLS.listsGet,{});
  return {version:r.version,record:r.list};
 },
 fingerprint:l=>JSON.stringify([l.name,l.lines.map(shoppingLineKey)]),
 changeText:(a,b,n)=>{
  if(!n)return b.name+' was removed elsewhere while this was open';
  if(b.name!==n.name)return b.name+' was renamed to '+n.name+' elsewhere while this was open';
  const now=new Map(n.lines.map(l=>[l.id,l]));
  const old=b.lines.find(l=>lineWriteTarget.fingerprint(l)!==lineWriteTarget.fingerprint(now.get(l.id)));
  return old?shoppingLineChange(old,now.get(old.id)):shoppingLineChange(null,n.lines.find(l=>!b.lines.some(o=>o.id===l.id)));
 }
};
registerWriteTarget(TOOLS.listsSet,listWriteTarget);
registerWriteTarget(TOOLS.listsRemove,listWriteTarget);
registerWriteTarget(TOOLS.generate,{
 record:(a,x)=>x.planShopping?.list,
 async read(){const r=await UI.call(TOOLS.shopping,{});return {version:r.version,record:r.list};},
 fingerprint:l=>l.generation,
 changeText:(a,b,n)=>n?'The shopping list was made elsewhere for '+listWindow(n)+' while this was open':'The shopping list was removed elsewhere while this was open'
});

// The overview uses a narrower centred column than the open list. On a phone Add item stays
// within thumb reach and the last row can scroll clear of it.
addCss(`
.pw-list-overview{max-width:824px}
.pw-list-overview .pw-title{gap:18px;padding:16px 0 70px;margin-bottom:26px}
.pw-list-overview .pw-title .pw-illus{height:90px;width:144px}
.pw-list-overview .pw-bar{gap:16px;margin-bottom:32px}
.pw-list-overview .pw-list-plan{border:0;background:transparent;color:var(--accent);font-weight:500}
.pw-list-overview .pw-list-plan:hover{background:var(--soft)}
.pw-list-overview .pw-listcard{gap:12px;color:#212121;padding:9px 20px 9px 16px;font-size:21px}
.pw-list-overview .pw-listcard:hover{background:#f7faf8}
body[data-app=platewright] .pw-list-name{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.35}
.pw-list-name small{font-size:13px;color:#616161}
.pw-list-count{font-size:15px;color:#616161;white-space:nowrap}
.pw-list-page{padding:22px 53px 88px;color:#212121}
body[data-app=platewright]:is([data-pw-view=shopping],[data-pw-view=labels]) #status{overflow-wrap:anywhere}
body[data-app=platewright]:has(.pw-list-dialog[open]:not([aria-busy])) #status.pw-show{display:none}
.pw-list-page .pw-listhead{grid-template-columns:1fr minmax(0,2fr) 1fr;gap:8px;padding:0 4px 44px;margin-bottom:10px}
body[data-app=platewright] .pw-listhead h3{overflow-wrap:anywhere;text-align:center}
.pw-listhead .pw-back{justify-self:start;padding:0 14px 0 11px}
.pw-list-actions{display:flex;align-items:center;justify-self:end;gap:8px;color:#616161}
body[data-app=platewright] .pw-list-actions>.pw-round:disabled{opacity:.4;cursor:default}
body[data-app=platewright] .pw-list-actions .pw-kmenu{min-width:234px}
body[data-app=platewright] .pw-list-actions .pw-kmenu button{font-size:16px;gap:18px}
body[data-app=platewright] .pw-list-actions .pw-kmenu button:disabled{position:relative;opacity:1;color:#757575;padding-bottom:22px}
.pw-list-actions .pw-kmenu button:disabled::after{content:attr(title);position:absolute;left:58px;bottom:4px;font-size:12px}
.pw-list-actions .pw-kmenu button:disabled svg{opacity:.6}
.pw-list-input{color:#6b6b6b}
.pw-list-input .pw-quickadd::before{content:none}
.pw-list-input .pw-quickadd{padding:0 12px;gap:4px;margin-bottom:14px}
.pw-list-input input{color:#212121}
.pw-list-input .pw-quickadd:focus-within{outline:2px solid var(--accent)}
.pw-list-input .pw-quickadd input:focus{outline:0}
.pw-list-group{position:relative;margin-bottom:12px}
.pw-list-stripe{position:absolute;left:0;top:3px;width:4px;height:calc(100% - 6px);border-radius:2px}
.pw-list-group h4{margin:0}
.pw-list-fold{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;border-radius:0;padding:6px 12px;min-height:36px;color:#616161;text-align:left;font-size:14px;font-weight:700}
body[data-app=platewright] .pw-list-fold span{overflow-wrap:anywhere}
.pw-list-fold small{font-size:13px;color:#616161;font-weight:400}
.pw-list-fold svg{margin-left:auto}
.pw-list-page .pw-row{cursor:pointer;padding:2px 8px 2px 14px;gap:10px;min-height:44px}
.pw-list-page .pw-row:focus-visible{outline:2px solid var(--accent)}
.pw-list-page .pw-row input{cursor:pointer;accent-color:var(--accent)}
.pw-list-page .pw-row input:disabled{cursor:default}
.pw-list-page .pw-row .edit{flex:none;color:#616161}
.pw-list-page .pw-row .edit svg{width:20px;height:20px}
body[data-app=platewright] .pw-list-page .pw-row :is(small,strong),body[data-app=platewright] .pw-list-detail :is(strong,h2){overflow-wrap:anywhere}
.pw-list-page .pw-row small{color:#636363}
.pw-list-page .pw-row small.pw-list-reason{color:var(--accent);font-weight:500}
.pw-list-page .pw-row.ticked :is(strong,.grow>span){color:#666}
.pw-list-page .pw-basket>summary{display:flex;align-items:center;justify-content:space-between;padding:12px;list-style:none}
.pw-list-page .pw-basket[open]>summary svg{transform:rotate(180deg)}
.pw-list-empty{margin:22px 0;color:#616161}
.pw-list-detail .pw-back{display:flex;width:fit-content}
body[data-app=platewright] dialog.pw-list-dialog>form>h2::before{display:none}
body[data-app=platewright] dialog.pw-list-dialog[aria-busy=true] .form-actions>button[type=submit]{opacity:1;background:var(--accent);border-color:var(--accent);cursor:progress;box-shadow:none}
body[data-app=platewright] dialog.pw-list-dialog.pw-danger[aria-busy=true] .form-actions>button[type=submit]{background:#b1251a;border-color:#b1251a}
body[data-app=platewright] dialog.pw-list-dialog :is(h2,p,.field,small){min-width:0;overflow-wrap:anywhere}
body[data-app=platewright] dialog.pw-list-dialog .fields{grid-template-columns:minmax(0,1fr);gap:12px}
body[data-app=platewright] dialog.pw-list-dialog .form-error{font-size:14px;color:#b1251a;padding-top:0;padding-bottom:16px}
.pw-list-dialog .form-error:empty,.pw-list-hint:empty{display:none}
.pw-list-dialog .muted{color:#616161;font-size:14px}
.pw-list-fields{display:grid;gap:12px;min-width:0}
.pw-list-fields .pw-inline{margin:0}
.pw-list-fields :disabled{background:#f7f7f7;color:#616161}
.pw-list-food{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.pw-list-food small{font-size:14px;color:#616161}
.pw-list-hint{font-size:14px;color:var(--accent)}
@media(max-width:760px){
 .pw-list-overview .pw-bar{gap:4px}
 .pw-list-overview .pw-listcard{font-size:19px;padding-right:14px}
 .pw-list-page{padding:22px 16px 168px}
 .pw-list-page .pw-listhead{grid-template-columns:minmax(0,1fr) auto;gap:16px;padding:0 4px 20px}
 .pw-list-input{position:fixed;bottom:0;left:0;right:0;padding:8px 16px max(18px,env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:#fff;box-shadow:0 -1px 4px #0002;z-index:12}
 .pw-list-input .pw-quickadd{margin:0;background:#eee}
 .pw-list-page .pw-row{padding:2px 0 2px 12px;scroll-margin:56px 0 96px}
 .pw-list-page .pw-row input{width:20px;height:20px}
 .pw-list-fold{min-height:40px}
 body[data-app=platewright] .pw-list-page .pw-round{width:44px;height:44px}
 body[data-pw-view=shopping][data-pw-detail=closed]:has(.pw-list-input) #status:is(.pw-show,[data-error=true]){bottom:96px}
}
`);

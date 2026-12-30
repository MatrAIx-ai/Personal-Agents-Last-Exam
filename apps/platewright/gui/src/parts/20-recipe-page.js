function ingredientRows(recipe){
 const row=l=>{const box=el('input',{type:'checkbox','aria-label':'Have '+l.name}),tr=el('tr',{},el('td',{class:'c'},box),el('td',{},qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'',el('strong',{},l.name),l.optional?el('small',{},' optional'):null,l.note?el('small',{},' '+l.note):null));
  box.addEventListener('change',()=>tr.classList.toggle('done',box.checked));return tr;};
 return el('table',{class:'pw-table pw-ing'},el('tbody',{},recipe.lines.map(row)));
}
const lineNamer=recipe=>l=>recipe.lines.find(x=>x.line===l.line)?.name||ingredientName(l.ingredient_id);
function nutritionBlock(n,missing,recipe){
 if(!n)return el('p',{class:'muted'},'Nutrition cannot be computed: no weight for '+[...new Set((missing||[]).map(lineNamer(recipe)))].join(', ')+'.');
 return el('div',{},el('table',{class:'pw-nutrition'},el('tbody',{},Object.entries(NUTRIENTS).map(([k,l])=>el('tr',{},el('td',{},cap(l)),el('td',{},String(n[k])))))),
  el('p',{class:'pw-caption'},'Per serving, for '+plural(recipe.servings,'serving')+'.'));
}
// The recipe's header as Mealie draws it: on the left half the title, the tags and the facts stacked with their icons
// (times, servings, method, course, revision) and the Last Made pill; on the right half the picture with the round
// icon buttons under it, their names as tooltips. There is no back control: the drawer's Recipes is the way back.
// The editor keeps the same header, with its Close and Save in a row under it.
function recipeHead(r,actions,lastMade){
 const facts=[r.total_minutes!=null?['◷','Total time',r.total_minutes+' min']:null,r.active_minutes!=null?['◔','Active time',r.active_minutes+' min']:null,
  ['☺','Serves',String(r.servings)],['♨','Method',r.method_tags.map(words).join(', ')],['❦','Course',courseOf(r)],
  ['✎','Revision',String(r.revision)+(r.variant?' · a variant':'')+(r.state==='archived'?' · archived':'')]].filter(Boolean);
 return el('div',{class:'pw-rhead'},el('div',{class:'left'},el('h2',{},r.title),
   r.tags.length?el('div',{class:'tags'},r.tags.map(tag)):null,
   el('dl',{class:'pw-rfacts'},facts.map(([ic,k,v])=>el('div',{},el('dt',{},el('span',{class:'ic','aria-hidden':'true'},ic),k),el('dd',{},v)))),lastMade||null),
  el('div',{class:'right'},thumb(r.id,r.title,'hero'),actions||null));
}
// "Last Made" from the plan's history: the latest cooked meal with this recipe in the last 42 days, then the 84 before
// (read together only when needed). Its + opens the cook dialog for the meal on today's plan that has this recipe;
// with none it is disabled and says why. Read after the page is shown, never kept for another view.
function lastMadePill(r,ui){
 const today=ui.aux.today||lastToday,when=el('span',{class:'v'},'…'),plus=iconButton('+','Mark it cooked',()=>{},{class:'pw-lmplus',disabled:true});
 const pill=el('div',{class:'pw-lastmade','aria-live':'polite'},el('span',{class:'ic','aria-hidden':'true'},'▦'),el('span',{class:'t'},el('strong',{},'Last Made'),when),plus);
 if(!today||!has(TOOLS.plan)){when.textContent='Not known';plus.title='The plan cannot be read';return pill;}
 const cooked=slots=>slots.filter(s=>s.state==='cooked'&&s.date<=today&&s.dishes.some(d=>d.kind==='recipe'&&d.recipe_id===r.id)).map(s=>s.date).sort().at(-1);
 (async()=>{
  const recent=await ui.call(TOOLS.plan,{start:addDays(today,-41),end:today});
  let last=cooked(recent.slots);
  if(!last){const older=await Promise.all([[-125,-84],[-83,-42]].map(([a,b])=>ui.call(TOOLS.plan,{start:addDays(today,a),end:addDays(today,b)})));last=cooked(older.flatMap(p=>p.slots));}
  if(!pill.isConnected)return;
  when.textContent=last?(last===today?'Today':fullDate(last)):'Not in the last 18 weeks';
  const now=recent.slots.find(s=>s.date===today&&s.state==='planned'&&s.dishes.some(d=>d.kind==='recipe'&&d.recipe_id===r.id));
  const why=!has(TOOLS.slotMark)?'This account cannot mark meals cooked':!now?'Not on today’s plan: plan it for today to mark it cooked':null;
  plus.disabled=!!why;plus.title=why||'Mark '+now.meal+' cooked';plus.setAttribute('aria-label',why?'Mark it cooked (unavailable: '+why.split(':')[0].toLowerCase()+')':'Mark today’s '+now.meal+' cooked');
  if(now)plus.onclick=e=>{e.stopPropagation();try{markDialog(now,'cooked',ui,false);}catch(err){ui.error(err);}};
 })().catch(()=>{if(pill.isConnected){when.textContent='Not known';plus.title='The plan cannot be read';}});
 return pill;
}
function recipeView(r,ui){
 const art=el('article',{class:'pw-recipe'});
 const ingredients=el('div',{},ingredientRows(r)),nutrition=el('div',{},nutritionBlock(r.nutrition,r.missing_for,r));
 // Servings: − and + rescale at once; the unit system is a switch. Exact values stay with the App.
 const systems=enumOf(TOOLS.recipe,'unit_system').length?enumOf(TOOLS.recipe,'unit_system'):['recipe','metric','us'];
 let system=r.unit_system;
 const servings=numberInput(r.servings,{min:1,max:200,'aria-label':'Servings'});
 let scaleTicket=0;
 const scale=async()=>{const n=Number(servings.value);if(!Number.isFinite(n)||n<1||n>200)return;const t=++scaleTicket;const x=(await ui.call(TOOLS.recipe,{id:r.id,servings:n,unit_system:system})).recipe;if(t!==scaleTicket)return;ingredients.replaceChildren(ingredientRows(x));nutrition.replaceChildren(nutritionBlock(x.nutrition,x.missing_for,x));};
 const step=d=>{servings.value=String(Math.min(200,Math.max(1,(Number(servings.value)||r.servings)+d)));return scale();};
 servings.addEventListener('change',()=>scale().catch(ui.error));
 const SYSTEM_WORDS={recipe:'As written',metric:'Metric',us:'US'};
 const seg=el('div',{class:'pw-seg',role:'group','aria-label':'Units'},systems.map(u=>button(SYSTEM_WORDS[u]||cap(u),async()=>{system=u;for(const b of seg.children)b.setAttribute('aria-pressed',String(b.dataset.unit===u));await scale();},{'data-unit':u,'aria-pressed':String(u===system)})));
 const actions=el('div',{class:'pw-actions pw-iconbar'});
 if(r.state==='active'&&has(TOOLS.slotSet))actions.append(iconButton('▦','Plan this',()=>slotEditor({date:ui.aux.today,recipe_id:r.id}),{class:'ok'}));
 if(r.state==='active'&&!r.variant&&has(TOOLS.variant))actions.append(iconButton('⇄','Swap ingredients',()=>variantDialog(r)));
 if(r.state==='active'&&!r.variant&&has(TOOLS.update))actions.append(iconButton('✎','Edit recipe',()=>recipeEditor(r)));
 if(has(TOOLS.update))actions.append(r.state==='active'?iconButton('▣','Archive',()=>confirmDialog('Archive '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:true}},'It stays readable and stays in past plans.',()=>{recipeOpen=true;return UI.navigate('archived');},'Archive recipe'),{class:'bad'}):
  iconButton('↺','Restore',()=>confirmDialog('Restore '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:false}},'It goes back into the recipe box.',()=>{recipeOpen=true;return UI.navigate('recipes');},'Restore recipe',false)));
 // The suitability check for chosen people on a chosen day.
 const members=ui.aux.household?.members||[],who=checks(members.map(m=>[m.person_id,m.display_name]),members.map(m=>m.person_id)),on=dateInput(ui.aux.today),verdicts=el('div',{class:'pw-verdicts'});
 const runCheck=async()=>{if(on.value&&!DAY.test(on.value))throw Error('The date must be a full date with a four-digit year.');const c=await ui.call(TOOLS.check,{id:r.id,members:who.values(),...(on.value?{date:on.value}:{})});
  verdicts.replaceChildren(...c.verdicts.map(v=>el('div',{'data-verdict':v.verdict},el('strong',{},v.name),el('span',{class:'pw-warn '+v.verdict},VERDICT[v.verdict]),
   el('small',{},[...v.findings.map(f=>findingText(f,lineNamer(r))),...(v.unchecked.length?['limit cannot be checked: nutrition unknown']:[])].join('; ')))));};
 art.append(...[recipeHead(r,actions,lastMadePill(r,ui)),
  el('div',{class:'pw-chiprow'},seg,el('div',{class:'pw-stepper'},el('span',{class:'serve'},'Serves',servings),button('−',()=>step(-1),{'aria-label':'Fewer servings'}),button('+',()=>step(1),{'aria-label':'More servings'}))),
  el('div',{class:'pw-rcols'},
   el('section',{},el('h3',{},'Ingredients'),ingredients,
    el('h3',{},'Nutrition'),nutrition,
    metadata('Contains',r.contains.map(words).join(', ')||'None of the nine allergens'),r.may_contain.length?metadata('May contain',r.may_contain.map(words).join(', ')):null,
    metadata('Flags',r.flags.map(words).join(', ')||'None')),
   el('section',{},el('h3',{},'Instructions'),el('ol',{class:'pw-stepcards'},r.steps.map((s,i)=>el('li',{},el('b',{},'Step: '+(i+1)),s))))),
  r.variant?metadata('Variant of',r.variant.base_title+' (revision '+r.variant.base_revision+')'+(r.variant.stale_base?' · the base has changed since':'')+(r.variant.unverified?' · unverified swap':'')):null,
  el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'✓'),'Check for the table'),el('div',{class:'pw-subform'},who,el('div',{class:'pw-inline'},el('label',{},'On',on),button('Check',runCheck)),verdicts),
  el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'◷'),'Revisions'),history(r.history,x=>x.revision?'revision '+x.revision:'')].flat().filter(x=>x!=null));
 scheduleSync();
 // A direct visit to the editor's address opens the editor once that recipe is read.
 if(editFor===r.id){editFor=null;const since=moves;if(r.state==='active'&&!r.variant&&has(TOOLS.update)&&!document.querySelector('.pw-formpage'))setTimeout(()=>{if(UI.selected?.id===r.id&&!moved(since)&&recipeOpen&&RECIPE_VIEWS.includes(UI.section))recipeEditor(r).catch(ui.error);},0);else{routeEdit=false;scheduleSync();}}
 return art;
}
// The instructions as Mealie's step cards: each its own card with a handle, its number, a delete button and a
// menu (move up, move down, add a step below); the text in the card.
function stepCards(steps){
 const box=el('ol',{class:'pw-stepedit'});
 const renumber=()=>{[...box.children].forEach((li,i)=>{li.querySelector('b').textContent='Step: '+(i+1);li.querySelector('textarea').setAttribute('aria-label','Step '+(i+1));
  li.querySelector('.del').setAttribute('aria-label','Delete step '+(i+1));li.querySelector('.menu').setAttribute('aria-label','More for step '+(i+1));});};
 const card=text=>{
  const area=el('textarea',{rows:3},text||'');
  const menu=el('div',{class:'pw-menu pw-stepmenu',role:'menu',hidden:true});
  const li=el('li',{class:'pw-stepcard'},el('header',{},el('span',{class:'handle','aria-hidden':'true'},'⠿'),el('b',{},''),
    button('✕',()=>{li.remove();if(!box.children.length)box.append(card(''));renumber();},{class:'pw-ib flat del',title:'Delete'}),
    button('⋮',()=>{menu.hidden=!menu.hidden;},{class:'pw-ib flat menu',title:'More','aria-haspopup':'menu'}),menu),area);
  menu.append(...[['Move up',()=>{if(li.previousElementSibling)box.insertBefore(li,li.previousElementSibling);}],['Move down',()=>{if(li.nextElementSibling)box.insertBefore(li.nextElementSibling,li);}],
   ['Add a step below',()=>{li.after(card(''));}]].map(([t,f])=>button(t,()=>{f();menu.hidden=true;renumber();},{role:'menuitem'})));
  return li;};
 for(const t of steps.length?steps:[''])box.append(card(t));renumber();
 const node=el('div',{},box,el('div',{class:'pw-addrow'},button('+ Add a step',()=>{box.append(card(''));renumber();box.lastChild.querySelector('textarea').focus();},{class:'pw-btn ok'})));
 node.values=()=>[...box.querySelectorAll('textarea')].map(t=>t.value.trim()).filter(Boolean);
 return node;
}
async function recipeEditor(r){
 const since=moves;
 const [ingredients,known]=await Promise.all([allIngredients(),allRecipes().catch(()=>[])]),byId=new Map(ingredients.map(i=>[i.id,i]));
 const title=textInput(r?.title,{required:true}),servings=numberInput(r?.base_servings??r?.servings??4,{min:1,max:200,required:true});
 const methods=chipPicker({label:'Method',options:enumOf(TOOLS.create,'method_tags'),chosen:r?.method_tags||[]});
 const tags=chipPicker({label:'Tags',options:[...new Set(known.flatMap(x=>x.tags))].sort(),chosen:r?.tags||[],free:true});
 const active=numberInput(r?.active_minutes,{min:0}),total=numberInput(r?.total_minutes,{min:0});
 const steps=stepCards(r?.steps||[]);
 const lines=el('div',{class:'pw-subform'}),addLine=l=>{
  const ing=select([['','Ingredient']].concat(ingredients.map(i=>[i.id,i.name])),l?.ingredient_id||'',{'aria-label':'Ingredient'});
  const q=numberInput(l?.as_written?.quantity??l?.quantity??'',{min:0,'aria-label':'Quantity'}),unit=unitSelect(byId.get(l?.ingredient_id),TOOLS.pantrySet,l?.as_written?.unit??l?.unit,{'aria-label':'Unit'});
  ing.addEventListener('change',()=>{const keep=unit.value;refillUnits(unit,byId.get(ing.value),TOOLS.pantrySet);if([...unit.options].some(o=>o.value===keep))unit.value=keep;});
  const optional=el('input',{type:'checkbox',checked:!!l?.optional});
  const row=el('div',{class:'pw-inline','data-line':''},el('label',{},'Ingredient',ing),el('label',{},'Quantity',q),el('label',{},'Unit',unit),el('label',{class:'pw-checks'},optional,'optional'),button('Remove',()=>row.remove()));
  row.read=()=>{if(!ing.value&&q.value==='')return null;if(!ing.value)throw Error('Choose an ingredient on every line that has a quantity.');return {ingredient_id:ing.value,quantity:Number(q.value),unit:unit.value,optional:optional.checked,...(l?.note?{note:l.note}:{})};};
  lines.insertBefore(row,lines.lastChild);
 };
 lines.append(button('+ Add a line',()=>addLine()));
 for(const l of r?.lines||[{}])addLine(l.ingredient_id?l:null);
 const readLines=()=>{const out=[...lines.querySelectorAll('[data-line]')].map(x=>x.read()).filter(Boolean);if(!out.length)throw Error('Add at least one ingredient.');return out;};
 const read=()=>({title:title.value.trim(),servings:Number(servings.value),lines:readLines(),method_tags:methods.values(),
  steps:steps.values(),tags:tags.values(),
  active_minutes:active.value===''?null:Number(active.value),total_minutes:total.value===''?null:Number(total.value)});
 // Mealie edits a recipe in place: the header stays, Close and Save sit in a row under it, the fields follow; the
 // method and the tags are cards beside the step cards, as Mealie's categories and tags beside its instructions.
 if(moved(since))return;
 if(r){routeEdit=true;scheduleSync();}
 formDialog({since,title:r?'Edit recipe':'New recipe',tool:r?TOOLS.update:TOOLS.create,submitLabel:r?'Save changes':'Save recipe',note:r?'Saving adds a revision; earlier revisions stay readable.':null,
  page:true,head:r?recipeHead(r):null,onClose:()=>{if(r){routeEdit=false;scheduleSync();}},
  fields:[field('Title',title),el('div',{class:'pw-inline'},el('label',{},'Serves',servings),el('label',{},'Active minutes',active),el('label',{},'Total minutes',total)),
   field('Ingredients',lines),
   el('div',{class:'pw-ecols'},el('div',{class:'side'},el('section',{class:'pw-ecard','data-picker':'method'},el('h3',{},'Method'),methods),el('section',{class:'pw-ecard','data-picker':'tags'},el('h3',{},'Tags'),tags)),
    el('section',{class:'main','data-steps':''},el('h3',{},'Instructions'),steps))],
  build:()=>{const v=read();if(!r)return v;
   const before={title:r.title,servings:r.base_servings,lines:r.lines.map(l=>({ingredient_id:l.ingredient_id,quantity:l.as_written.quantity,unit:l.as_written.unit,optional:l.optional,...(l.note?{note:l.note}:{})})),
    method_tags:r.method_tags,steps:r.steps,tags:r.tags,active_minutes:r.active_minutes,total_minutes:r.total_minutes};
   const patch=Object.fromEntries(Object.entries(v).filter(([k,x])=>JSON.stringify(x)!==JSON.stringify(before[k])));
   if(!Object.keys(patch).length)throw Error('No changes to save.');
   return {id:r.id,patch};},
  after:x=>{recipeOpen=true;routeEdit=false;return UI.navigate('recipes').then(()=>UI.select(x.id)).then(()=>{document.body.dataset.pwRecipe='open';scheduleSync();});}});
}
async function variantDialog(r){
 const since=moves;
 const subs=await UI.call(TOOLS.substitutions,{id:r.id});
 // Every ingredient line that has an applicable rule, with "keep" and each substitute as a choice; the
 // rule's note says why it works. Rules that do not apply to this recipe's methods are not offered.
 const choices=subs.lines.filter(l=>l.rules.some(x=>x.applicable)).map(l=>{
  const name='swap-'+l.line,keep=el('input',{type:'radio',name,value:'',checked:true});
  const box=el('fieldset',{class:'pw-swap','data-line':String(l.line),'aria-label':'Swap for '+l.name},el('strong',{},l.name),el('label',{},keep,el('span',{},'Keep '+l.name)),
   l.rules.filter(x=>x.applicable).map(x=>el('label',{},el('input',{type:'radio',name,value:x.id}),el('span',{},x.to_name+(x.ratio!==1?' (×'+x.ratio+' the amount)':' (same amount)')),x.note?el('small',{},x.note):null)));
  return {l,value:()=>box.querySelector('input:checked')?.value||'',node:box};});
 const title=textInput('',{placeholder:'Default: names the swaps'}),out=el('div',{class:'pw-verdicts'});
 const swaps=()=>choices.filter(c=>c.value()).map(c=>({ingredient_id:c.l.ingredient_id,line:c.l.line,rule_id:c.value()}));
 const previewBtn=button('Preview',async()=>{
  if(!swaps().length)throw Error('Choose at least one swap.');
  const p=await UI.call(TOOLS.preview,{id:r.id,swaps:swaps(),...(title.value.trim()?{title:title.value.trim()}:{})});
  out.replaceChildren(el('strong',{},p.title),...p.check.map((v,i)=>el('div',{},el('span',{},v.name),el('span',{class:'pw-warn '+p.base_check[i].verdict},VERDICT[p.base_check[i].verdict]),'→',el('span',{class:'pw-warn '+v.verdict},VERDICT[v.verdict]))));
 });
 formDialog({since,title:'Swap ingredients in '+r.title,tool:TOOLS.variant,submitLabel:'Save as a variant',note:'A variant is a recipe of its own that records what was swapped. Preview shows exactly what will be saved and how it checks for the household today.',
  fields:[...(choices.length?choices.map(c=>c.node):[el('p',{class:'muted'},'No substitution rule applies to this recipe.')]),field('Variant title',title),previewBtn,out],
  build:()=>{if(!swaps().length)throw Error('Choose at least one swap.');return {id:r.id,swaps:swaps(),...(title.value.trim()?{title:title.value.trim()}:{})};},
  after:x=>{recipeOpen=true;return UI.navigate('recipes').then(()=>UI.select(x.id)).then(()=>{document.body.dataset.pwRecipe='open';});}});
}

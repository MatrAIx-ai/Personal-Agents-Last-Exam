
// ---- Pantry --------------------------------------------------------------------------------------------
// Mealie keeps no stock amounts or use-by dates; the pantry takes the layout of its Data Management Foods table:
// a page title, the data set's header, a toolbar (Create first), and one elevated table with an on-hand column.
// The table's own search and the sort on its headers (Mealie's Foods table): page state only, over the list read.
let pantryQuery='',pantrySort=null,pantryFocused=false;
const PANTRY_SORT={name:(a,b)=>a.name.localeCompare(b.name),quantity:(a,b)=>(a.state==='out'?-1:a.quantity)-(b.state==='out'?-1:b.quantity)||a.name.localeCompare(b.name),
 use_by:(a,b)=>(a.use_by||'9999').localeCompare(b.use_by||'9999')||a.name.localeCompare(b.name),
 status:(a,b)=>{const o=i=>i.state==='out'?4:{expired:0,use_soon:1,fresh:2,no_date:3}[i.freshness];return o(a)-o(b)||a.name.localeCompare(b.name);}};
function pantryView(shown,ui){
 const p=ui.aux.pantry,pane=el('div',{class:'pw-pane'});
 if(!p)return el('div',{class:'empty'},el('h3',{},'The pantry is not available'));
 pane.append(pageTitle('pantry','Pantry','What is in the kitchen, how much, and until when it keeps.'));
 const groups=[['Past use-by','expired'],['Use soon','use_soon'],['Fresh','fresh'],['No use-by date','no_date']];
 const sets=groups.map(([label,f])=>[label,f,p.items.filter(i=>i.state==='in_stock'&&i.freshness===f)]).concat([['Used up','out',p.items.filter(i=>i.state==='out')]]);
 pane.append(el('h3',{class:'pw-dtitle'},icon('fridge-outline'),'Pantry stock'));
 // Counts per freshness group; each scrolls to its group.
 pane.append(el('div',{class:'pw-dtools'},has(TOOLS.pantrySet)?button('Add item',()=>pantryDialog(),{class:'pw-btn ok'}):null,
  el('div',{class:'pw-summary','aria-label':'Pantry by freshness'},sets.filter(([,,items])=>items.length).map(([label,f,items])=>
   button(items.length+' '+label.toLowerCase(),()=>{pantrySort=null;pantryQuery='';return rerender().then(()=>document.getElementById('pw-g-'+f)?.scrollIntoView({block:'start'}));},{class:f})))));
 const find=el('input',{type:'search',placeholder:'Search','aria-label':'Search the pantry',value:pantryQuery,class:'pw-dsearch'});
 find.addEventListener('input',()=>{pantryQuery=find.value;pantryFocused=true;rerender().catch(ui.error);});
 find.addEventListener('blur',()=>setTimeout(()=>{if(!document.querySelector('.pw-dsearch:focus'))pantryFocused=false;},0));
 if(pantryFocused)setTimeout(()=>{if(find.isConnected){find.focus();find.setSelectionRange(find.value.length,find.value.length);}},0);
 pane.append(el('div',{class:'pw-dsearchrow'},find));
 // A header sorts the table by its column (again: the other way); with a sort or a search the rows are one list.
 const head=(key,label,cls='')=>{const on=pantrySort?.key===key,dir=on?pantrySort.dir:null;
  return el('span',{role:'columnheader',class:cls,'aria-sort':on?(dir>0?'ascending':'descending'):'none'},button([label,on?icon(dir>0?'arrow-up':'arrow-down',{size:16}):null],()=>{pantrySort={key,dir:on?-dir:1};return rerender();},{class:'pw-sort','aria-label':'Sort by '+label.toLowerCase()}));};
 const table=el('div',{class:'pw-dtable',role:'table','aria-label':'Pantry stock'},el('div',{class:'pw-prow head',role:'row'},head('name','Ingredient'),head('quantity','Quantity','q'),head('use_by','Use by'),head('status','Status'),el('span',{class:'on'},'On hand'),el('span',{class:'pw-sr'},'Actions')));
 const q=pantryQuery.trim().toLowerCase(),match=i=>!q||i.name.toLowerCase().includes(q);
 if(pantrySort||q){
  const rows=p.items.filter(match).sort((a,b)=>pantrySort?PANTRY_SORT[pantrySort.key](a,b)*pantrySort.dir:PANTRY_SORT.name(a,b));
  table.append(...rows.map(i=>pantryRow(i)));
  if(!rows.length)table.append(el('p',{class:'pw-none'},'Nothing in the pantry matches “'+pantryQuery.trim()+'”.'));
 }else for(const [label,f,items] of sets){if(!items.length)continue;
  table.append(el('div',{class:'pw-prow ghead',id:'pw-g-'+f,role:'row'},label+' · '+items.length),...items.map(i=>pantryRow(i)));}
 pane.append(table);
 return pane;
}
function pantryRow(i){
 const open=()=>show('pantry','pantry',i.ingredient_id).catch(UI.error);
 const status=i.state==='out'?el('span',{class:'pw-state st'},'Used up'):i.freshness==='expired'?el('span',{class:'pw-warn unsafe st'},'Expired'):i.freshness==='use_soon'?el('span',{class:'pw-warn st'},'Use soon'):el('span',{class:'st muted'},i.freshness==='fresh'?'Fresh':'No date');
 // "Used up" on the row asks first, naming the item, and sends the version of the list on screen.
 const used=i.state==='in_stock'&&has(TOOLS.pantrySet)?button('Used up',()=>confirmDialog('Mark '+i.name+' used up?',TOOLS.pantrySet,{id:i.ingredient_id,quantity:0,unit:i.unit},'It stays in the pantry list as used up, with its history.',null,'Mark used up'),{class:'act','aria-label':'Mark '+i.name+' used up'}):el('span',{class:'act'});
 const edit=has(TOOLS.pantrySet)?iconButton(icon('square-edit-outline',{size:20}),'Edit '+i.name,()=>pantryDialog(i,{stay:true}),{class:'flat'}):null;
 return el('div',{class:'pw-prow '+(i.state==='out'?'out':i.freshness),role:'button',tabindex:'0','data-item-id':i.ingredient_id,'aria-pressed':String(focus.pantry===i.ingredient_id),onclick:open,onkeydown:activate(open)},
  el('strong',{},i.name),el('span',{class:'q'},i.state==='out'?'none left':qty(i.quantity,i.unit)),
  el('span',{class:'u'},i.use_by?'Use by '+fullDate(i.use_by)+(i.state==='in_stock'&&i.days_left!=null&&i.days_left>=0?' · '+daysLeft(i.days_left):''):'No use-by date'),status,
  el('span',{class:'on','aria-label':i.state==='out'?'Not on hand':'On hand'},icon(i.state==='out'?'close':'check',{size:20})),el('span',{class:'act pw-racts'},used,edit));
}
function pantryDetail(ui){
 const i=ui.aux.pantry?.items.find(x=>x.ingredient_id===focus.pantry);
 if(!i)return el('div',{});
 const actions=el('div',{class:'pw-actions'});
 if(has(TOOLS.pantrySet)){actions.append(button('Update stock',()=>pantryDialog(i),{class:'primary'}));if(i.state==='in_stock')actions.append(button('Used up',()=>confirmDialog('Mark '+i.name+' used up?',TOOLS.pantrySet,{id:i.ingredient_id,quantity:0,unit:i.unit},'It stays in the pantry list as used up, with its history.',null,'Mark used up')));}
 return el('article',{class:'pw-page'},backTo('pantry','Pantry'),el('span',{class:'kicker'},'Pantry'),el('h2',{},i.name),el('div',{class:'tags'},tag(cap(i.freshness)),i.state==='out'?tag('Used up'):null),actions,
  metadata('In stock',qty(i.quantity,i.unit)),metadata('Use by',i.use_by?fullDate(i.use_by):'No date'),metadata('Last changed',time(i.updated_at)),
  el('h3',{},'History'),history(i.history,r=>qty(r.quantity,r.unit)+(r.use_by?' · use by '+fullDate(r.use_by):'')+(r.slot_id?' · cooking '+slotLabel(r.slot_id):'')));
}
async function pantryDialog(item,{stay}={}){
 const since=moves;
 const ingredients=await allIngredients(),byId=new Map(ingredients.map(i=>[i.id,i]));
 const ing=select([['','Choose an ingredient']].concat(ingredients.map(i=>[i.id,i.name])),item?.ingredient_id||'',{'aria-label':'Ingredient',required:true,disabled:!!item});
 const q=numberInput(item?.quantity??'',{min:0,required:true}),unit=unitSelect(byId.get(item?.ingredient_id),TOOLS.pantrySet,item?.unit||byId.get(item?.ingredient_id)?.buy_unit);
 ing.addEventListener('change',()=>{const i=byId.get(ing.value);refillUnits(unit,i,TOOLS.pantrySet);if(i)unit.value=i.buy_unit;});
 const useBy=dateInput(item?.use_by),none=el('input',{type:'checkbox',checked:!!item&&!item.use_by});
 formDialog({since,title:item?'Update '+item.name:'Add to the pantry',tool:TOOLS.pantrySet,submitLabel:'Save',
  fields:[field('Ingredient',ing),el('div',{class:'pw-inline'},el('label',{},'Quantity',q),el('label',{},'Unit',unit)),el('div',{class:'pw-inline'},el('label',{},'Use by',useBy),el('label',{class:'pw-checks'},none,'No use-by date'))],
  build:()=>{const id=item?.ingredient_id||ing.value;if(!id)throw Error('Choose an ingredient.');return {id,quantity:Number(q.value),unit:unit.value,...(none.checked?{use_by:null}:useBy.value?{use_by:useBy.value}:{})};},
  // Saved from a row's pencil, the table stays where it was; from Add item or the item's page, the item's page shows.
  after:r=>{if(stay)return;focus.pantry=r.id;return UI.navigate('pantry');}});
}

// ---- Household --------------------------------------------------------------------------------------
function constraintText(c){
 const what={allergy:()=>(c.strict?'Strict allergy to ':'Allergy to ')+words(c.allergen),medical:()=>'Medical: no '+(c.ingredient_id?ingredientName(c.ingredient_id).toLowerCase():words(c.flag)),diet:()=>cap(c.diet)+' diet',
  limit:()=>'At most '+c.max+' '+(AMOUNT[c.nutrient]||words(c.nutrient))+' per meal',dislike:()=>'Dislikes '+(c.ingredient_id?ingredientName(c.ingredient_id).toLowerCase():words(c.tag))}[c.kind];
 return what?what():cap(c.kind);
}
const dates=c=>[c.effective_from?'from '+fullDate(c.effective_from):'',c.expires_on?'until '+fullDate(c.expires_on):'',c.ended_at?'ended '+fullDate(c.ended_at):''].filter(Boolean).join(' · ').replace(/^./,x=>x.toUpperCase());
// Mealie's Members page: a page title, a paragraph, one table of the household's members.
function householdView(shown,ui){
 const h=ui.aux.household,pane=el('div',{class:'pw-pane'});
 if(!h)return el('div',{class:'empty'},el('h3',{},'The household is not available'));
 pane.append(pageTitle('members','Members','Who eats here: each member’s portion and the dietary needs the check applies on the date of each meal. Open a member to add, change or end a need.'));
 // One table of members: portion factor and current needs; a row opens the member's needs on their own page.
 const body=el('tbody',{});
 for(const m of h.members){
  const current=m.constraints.filter(c=>c.state==='active'),later=m.constraints.filter(c=>c.state==='scheduled');
  const open=()=>show('household','household',m.person_id).catch(ui.error);
  body.append(el('tr',{'data-member-id':m.person_id,onclick:open},
   el('td',{},el('div',{class:'who'},avatar(m.display_name),el('div',{},el('strong',{},m.display_name+(m.account_holder?' (you)':'')),el('small',{},[plural(current.length,'current need'),later.length?plural(later.length,'need')+' starting later':''].filter(Boolean).join(' · '))))),
   el('td',{class:'num'},String(m.portion_factor)),
   el('td',{},[...current,...later].map(c=>el('span',{class:'pw-warn '+(c.kind==='allergy'?'unsafe':'')},constraintText(c)+(c.state==='scheduled'?' (from '+fullDate(c.effective_from)+')':'')))),
   el('td',{class:'num'},button('Open',open,{'aria-label':'Open '+m.display_name+'’s needs'}))));
 }
 pane.append(el('table',{class:'pw-mtable'},el('thead',{},el('tr',{},el('th',{},'Member'),el('th',{},'Portion'),el('th',{},'Dietary needs'),el('th',{},el('span',{class:'pw-sr'},'Open')))),body));
 return pane;
}
// Mealie keeps no dated needs per member; a member's page takes the layout of its household settings: a page
// title, then an outlined card whose rows are the needs, each with its dates, note, history and actions.
function memberDetail(ui){
 const m=ui.aux.household?.members.find(x=>x.person_id===focus.household);
 if(!m)return el('div',{});
 const order={active:0,scheduled:1,expired:2,ended:3};
 const rows=[...m.constraints].sort((a,b)=>order[a.state]-order[b.state]).map(c=>el('section',{class:'pw-need','data-constraint-id':c.id},
  el('div',{class:'pw-bar'},el('h3',{},constraintText(c)),tag(cap(c.state)),
   ['active','scheduled'].includes(c.state)&&has(TOOLS.constraintSet)?button('Change',()=>constraintDialog(m,c)):null,
   ['active','scheduled'].includes(c.state)&&has(TOOLS.constraintRemove)?button('End',()=>endDialog(m,c)):null),
  el('small',{},dates(c)||'No start or end date'),c.note?el('p',{class:'pw-free'},c.note):null,history(c.history,r=>r.note||'',3)));
 return el('article',{class:'pw-page'},backTo('household','All members'),
  el('header',{class:'pw-title'},el('span',{class:'disc','aria-hidden':'true'},[...m.display_name][0]),el('span',{class:'kicker'},'Household member'),el('h2',{},m.display_name),el('p',{},'Portion factor '+m.portion_factor+(m.account_holder?' · the account holder':''))),
  el('section',{class:'pw-outlined'},el('h3',{},'Dietary needs'),el('p',{class:'muted'},'Each need applies from its start date to its end date, on the date of each meal.'),
   metadata('Portion factor',String(m.portion_factor)),rows.length?rows:el('p',{class:'muted'},'No needs recorded: everything checks as OK.')),
  el('div',{class:'pw-actions'},has(TOOLS.constraintSet)?button('Add a need',()=>constraintDialog(m),{class:'primary'}):null));
}
async function constraintDialog(m,c){
 const ingredients=await allIngredients();
 const kinds=enumOf(TOOLS.constraintSet,'constraint','kind');
 const kind=select(kinds.length?kinds:['allergy','medical','diet','limit','dislike'],c?.kind||'allergy',{'aria-label':'Kind'});
 const target=el('div',{class:'pw-inline'});let read=()=>({});
 const ingSel=v=>select([['','Choose an ingredient']].concat(ingredients.map(i=>[i.id,i.name])),v||'');
 const draw=()=>{
  const k=kind.value;
  if(k==='allergy'){const a=select(ALLERGENS,c?.allergen),s=el('input',{type:'checkbox',checked:!!c?.strict});target.replaceChildren(el('label',{},'Allergen',a),el('label',{class:'pw-checks'},s,'Strict (may-contain is unsafe too)'));read=()=>({allergen:a.value,strict:s.checked});}
  else if(k==='medical'){const i=ingSel(c?.ingredient_id);target.replaceChildren(el('label',{},'Must not have',i));read=()=>({ingredient_id:i.value});}
  else if(k==='diet'){const a=select(DIETS,c?.diet);target.replaceChildren(el('label',{},'Diet',a));read=()=>({diet:a.value});}
  else if(k==='limit'){const n=select(Object.entries(NUTRIENTS),c?.nutrient),x=numberInput(c?.max,{min:0});target.replaceChildren(el('label',{},'Nutrient',n),el('label',{},'At most per meal',x));read=()=>({nutrient:n.value,max:Number(x.value)});}
  else{const i=ingSel(c?.ingredient_id),t=textInput(c?.tag||'',{placeholder:'or a tag, e.g. spicy'});target.replaceChildren(el('label',{},'Ingredient',i),el('label',{},'Tag',t));read=()=>i.value?{ingredient_id:i.value}:{tag:t.value.trim()};}
 };
 kind.addEventListener('change',draw);draw();if(c)kind.disabled=true;
 const from=dateInput(c?.effective_from),to=dateInput(c?.expires_on),note=textInput(c?.note||'',{required:true,placeholder:'Where this came from'});
 formDialog({title:c?'Change '+m.display_name+'\u2019s need':'Add a need for '+m.display_name,tool:TOOLS.constraintSet,submitLabel:'Save',
  note:'The check applies a need from its start date to its end date, on the date of each meal.',
  fields:[field('Kind',kind),target,el('div',{class:'pw-inline'},el('label',{},'From',from),el('label',{},'Until',to)),field('Note',note)],
  build:()=>({id:m.person_id,constraint:{...(c?{id:c.id}:{}),kind:kind.value,...read(),...(from.value||c?{effective_from:from.value||null}:{}),expires_on:to.value||null,note:note.value.trim()}}),
  after:()=>{focus.household=m.person_id;}});
}
function endDialog(m,c){
 const note=textInput('',{placeholder:'Optional note'});
 formDialog({title:'End '+m.display_name+'\u2019s need: '+constraintText(c).replace(/^./,x=>x.toLowerCase())+'?',tool:TOOLS.constraintRemove,submitLabel:'End it now',note:'It stops applying from today; its history is kept.',
  fields:[field('Note',note)],build:()=>({id:m.person_id,constraint_id:c.id,...(note.value.trim()?{note:note.value.trim()}:{})})});
}

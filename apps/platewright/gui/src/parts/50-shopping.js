
const pageTitle=(picture,title,text)=>el('header',{class:'pw-title'},illustration(picture),el('h2',{},title),text?el('p',{},text):null);
const listWindow=list=>dayLabel(list.start,{day:'numeric',month:'short'})+' – '+dayLabel(list.end,{day:'numeric',month:'short'});
// Mealie's Shopping Lists: an overview of the lists with Create, then a list's own page.
const pendingTicks=new Map();
function shoppingView(shown,ui){
 const list=ui.aux.shopping?.list;
 if(!shopOpen){
  const pane=el('div',{class:'pw-pane pw-lists'},pageTitle('shopping','Shopping Lists','The household’s list, made from the planned meals less what the pantry holds.'));
  if(has(TOOLS.generate))pane.append(el('div',{class:'pw-bar'},button(list?'New list':'Make a list',()=>generateDialog(list),{class:'pw-btn ok'})));
  if(!list){pane.append(el('p',{class:'muted'},'Make a list from the planned meals of a window, less what the pantry already holds.'));return pane;}
  const needed=list.lines.filter(l=>l.state==='needed').length;
  pane.append(el('button',{type:'button',class:'pw-listcard','data-list-id':list.id,onclick:()=>{shopOpen=true;focus.shopping=null;rerender().catch(ui.error);}},
   el('span',{class:'ic','aria-hidden':'true'},'☑'),el('span',{class:'grow'},'For '+listWindow(list),el('small',{},plural(needed,'item')+' still to buy · '+plural(list.lines.length,'line')+(list.stale?' · the plan changed since it was made':'')))));
  return pane;
 }
 const pane=el('div',{class:'pw-pane'});
 const acts=el('div',{class:'acts'});
 if(has(TOOLS.generate))acts.append(button('New list',()=>generateDialog(list)));
 pane.append(el('div',{class:'pw-listhead'},button('‹ All Lists',()=>{shopOpen=false;focus.shopping=null;return rerender();},{class:'pw-back'}),
  el('h3',{},list?'For '+listWindow(list):'No list yet'),acts));
 if(!list){pane.append(el('p',{class:'muted'},'Make a list from the planned meals of a window, less what the pantry already holds.'));return pane;}
 if(list.stale)pane.append(el('div',{class:'pw-banner',role:'note'},'The plan, pantry, recipes or profiles changed since this list was made.',has(TOOLS.generate)?button('Update the list',()=>confirmDialog('Update the list for '+listWindow(list)+'?',TOOLS.generate,{start:list.start,end:list.end},'Your own items, ticks and exclusions are kept.',null,'Update the list',false)):null));
 // The add field at the top opens the add form with what was typed.
 if(has(TOOLS.lineSet)){
  const what=textInput('',{'aria-label':'Add an item',placeholder:'Add item, e.g. Birthday candles'});
  const quick=el('form',{class:'pw-quickadd'},what,el('button',{type:'submit'},'Add…'));
  quick.addEventListener('submit',e=>{e.preventDefault();lineDialog(null,what.value.trim()).catch(ui.error);});
  pane.append(quick);
 }
 const meals=ui.aux.listMeals||new Map();
 const dishesOf=id=>meals.get(id)?.dishes.filter(d=>d.kind==='recipe').map(d=>d.title).join(', ')||'';
 const forText=l=>l.kind==='manual'?'Added by hand':l.slots.map(id=>[dishesOf(id),slotLabel(id)].filter(Boolean).join(' · ')).join('; ');
 // A line as Mealie writes it: the checkbox, the amount, the food in bold; what it is for under it.
 const row=l=>{
  // A tick shows at once and is queued: ticking four rows in a row saves four ticks, and ticking a row twice
  // before its write runs saves nothing (each write sends what the row shows when its turn comes).
  const wanted=pendingTicks.has(l.id)?pendingTicks.get(l.id).want:l.state==='ticked';
  const box=el('input',{type:'checkbox',checked:wanted,'aria-label':(wanted?'Untick ':'Tick ')+(l.name||l.text),disabled:!has(TOOLS.lineSet)||l.state==='excluded'});
  box.addEventListener('click',e=>{e.stopPropagation();
   const p=pendingTicks.get(l.id)||{want:l.state==='ticked',n:0};p.want=!p.want;p.n++;pendingTicks.set(l.id,p);
   box.checked=p.want;box.setAttribute('aria-label',(p.want?'Untick ':'Tick ')+(l.name||l.text));setTimeout(()=>{if(box.isConnected)box.checked=p.want;},0);
   write(TOOLS.lineSet,()=>{const cur=UI.aux.shopping?.list?.lines.find(x=>x.id===l.id)||l;return (cur.state==='ticked')===p.want?null:{id:l.id,ticked:p.want};},
    {before:()=>{const cur=UI.aux.shopping?.list?.lines.find(x=>x.id===l.id);return cur===undefined?l:cur;},success:()=>(p.want?'Ticked ':'Unticked ')+(l.name||l.text)+'.',
     settle:()=>{if(--p.n<=0&&pendingTicks.get(l.id)===p)pendingTicks.delete(l.id);}}).catch(()=>{});});
  const open=()=>show('shopping','shopping',l.id).catch(ui.error);
  return el('div',{class:'pw-row '+l.state,role:'button',tabindex:'0','data-line-id':l.id,'aria-pressed':String(focus.shopping===l.id),onclick:open,onkeydown:activate(open)},
   box,el('span',{class:'grow'},el('span',{},qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'',el('strong',{class:'pw-free'},l.name||l.text)),el('small',{},forText(l))),
   l.surplus?tag('Surplus'):null,
   // The pencil at the row's end, as Mealie's: an item added by hand opens its edit dialog; a line from the plan
   // follows the plan (its amount cannot be typed), so its pencil opens the line's page with Not buying and its history.
   iconButton('✎',(l.kind==='manual'&&has(TOOLS.lineSet)?'Edit ':'Open ')+(l.name||l.text),()=>l.kind==='manual'&&has(TOOLS.lineSet)?lineDialog(l):open(),{class:'flat edit'}));
 };
 // Still to buy, by aisle in shop order (the labels of Mealie's list), each with its count.
 const byId=ui.aux.ingredientsById||new Map(),aisleOf=l=>l.kind==='manual'||!l.ingredient_id?'Added by hand':(byId.get(l.ingredient_id)?.category||'other');
 const needed=list.lines.filter(x=>x.state==='needed');
 pane.append(el('h4',{class:'pw-group'},'Still to buy · '+needed.length));
 const order=[...AISLES,'other','Added by hand'];
 for(const aisle of order){const ls=needed.filter(l=>aisleOf(l)===aisle);if(!ls.length)continue;
  pane.append(el('div',{class:'pw-aisle','data-aisle':aisle},el('h4',{class:'pw-group'},cap(aisle)+' · '+ls.length)),...ls.map(row));}
 // Checked items fold into one section, as Mealie's "items checked".
 const ticked=list.lines.filter(x=>x.state==='ticked');
 if(ticked.length){const d=el('details',{class:'pw-basket',open:basketOpen},el('summary',{},'In the basket · '+ticked.length),...ticked.map(row));d.addEventListener('toggle',()=>{basketOpen=d.open;});pane.append(d);}
 const excluded=list.lines.filter(x=>x.state==='excluded');
 if(excluded.length)pane.append(el('h4',{class:'pw-group'},'Not buying · '+excluded.length),...excluded.map(row));
 if(list.optional_lines?.length)pane.append(el('h4',{class:'pw-group'},'Optional, not on the list'),el('p',{class:'muted'},[...new Set(list.optional_lines.map(o=>o.name))].join(', ')));
 if(list.expiring_before_use?.length)pane.append(el('h4',{class:'pw-group'},'In the pantry but expiring before use'),el('p',{class:'muted'},list.expiring_before_use.map(o=>o.name+' (use by '+fullDate(o.use_by)+', needed '+fullDate(o.first_needed)+')').join(', ')));
 // The meals the list was made from, as Mealie's linked recipes: each with its dish's picture.
 const slotIds=[...new Set(list.lines.flatMap(l=>l.kind==='derived'?l.slots:[]))].sort();
 if(slotIds.length)pane.append(el('section',{class:'pw-linked','aria-label':'Made from'},el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'❦'),'Made from '+plural(slotIds.length,'meal')),
  slotIds.map(id=>{const d=meals.get(id)?.dishes.find(x=>x.kind==='recipe');return el('div',{class:'pw-prow-mini'},d?thumb(d.recipe_id,d.title,'s'):thumb('','','s'),el('span',{class:'grow'},dishesOf(id)||'A meal',el('small',{},slotLabel(id))));})));
 return pane;
}
function lineDetail(ui){
 const l=ui.aux.shopping?.list?.lines.find(x=>x.id===focus.shopping);
 if(!l)return el('div',{});
 const actions=el('div',{class:'pw-actions'});
 if(has(TOOLS.lineSet)){
  if(l.kind==='derived')actions.append(...[l.state==='excluded'?button('Buy it after all',()=>confirmDialog('Put '+(l.name||l.text)+' back on the list?',TOOLS.lineSet,{id:l.id,excluded:false},null,null,'Put back on the list',false)):l.state==='needed'?button('Not buying',()=>excludeDialog(l)):null].filter(Boolean));
  else actions.append(button('Edit item',()=>lineDialog(l)));
 }
 if(l.kind==='manual'&&has(TOOLS.lineRemove))actions.append(button('Remove',()=>confirmDialog('Remove '+(l.name||l.text)+' from the list?',TOOLS.lineRemove,{id:l.id},null,()=>{focus.shopping=null;},'Remove item')));
 return el('article',{class:'pw-page'},backTo('shopping','Back to the list'),el('span',{class:'kicker'},l.kind==='manual'?'Added by hand':'From the plan'),el('h2',{},l.name||l.text),el('div',{class:'tags'},tag(cap(l.state)),l.surplus?tag('Surplus'):null),actions,
  metadata('To buy',qty(l.quantity,l.unit)),l.kind==='derived'?[metadata('Needed in all',qty(l.needed_total,l.unit)),metadata('From the pantry',qty(l.from_pantry,l.unit)),metadata('For',l.slots.map(id=>{const t=ui.aux.listMeals?.get(id)?.dishes.filter(d=>d.kind==='recipe').map(d=>d.title).join(', ');return slotLabel(id)+(t?' ('+t+')':'');}).join(', ')),metadata('First needed',fullDate(l.first_needed))]:null,
  l.excluded_reason?metadata('Why not',l.excluded_reason):null,el('h3',{},'History'),history(l.history));
}
async function generateDialog(w){
 const since=moves;
 // Without a list, the form starts on the current week of the plan.
 if(!w){const p=has(TOOLS.plan)?await UI.call(TOOLS.plan,{}):null;w={start:p?.start||UI.aux.today||'',end:p?.end||UI.aux.today||''};}
 const start=dateInput(w.start,{required:true}),end=dateInput(w.end,{required:true});
 formDialog({since,title:'Make a shopping list',tool:TOOLS.generate,submitLabel:'Make list',note:'From every planned meal in the window (at most 28 days), less usable pantry stock. Your own items, ticks and exclusions are kept.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'From',start),el('label',{},'To',end))],build:()=>({start:start.value,end:end.value}),
  after:()=>{shopOpen=true;focus.shopping=null;return rerender();}});
}
async function lineDialog(l,typed){
 const since=moves;
 const ingredients=await allIngredients(),byId=new Map(ingredients.map(i=>[i.id,i]));
 const ing=select([['','Something else (free text)']].concat(ingredients.map(i=>[i.id,i.name])),l?.ingredient_id||'',{'aria-label':'Ingredient'});
 const text=textInput(l?.text||'',{placeholder:'e.g. Birthday candles'}),q=numberInput(l?.quantity??1,{min:0}),unit=unitSelect(byId.get(l?.ingredient_id),TOOLS.lineSet,l?.unit||'each');
 ing.addEventListener('change',()=>{const i=byId.get(ing.value);refillUnits(unit,i,TOOLS.lineSet);if(i)unit.value=i.buy_unit;text.disabled=!!ing.value;});
 // Text typed in the field at the top of the list: an ingredient when it names one, otherwise free text.
 if(!l&&typed){const t=typed.toLowerCase(),hit=ingredients.find(i=>i.name.toLowerCase()===t||(i.aliases||[]).some(a=>a.toLowerCase()===t));
  if(hit){ing.value=hit.id;refillUnits(unit,hit,TOOLS.lineSet);unit.value=hit.buy_unit;}else text.value=typed;}
 text.disabled=!!ing.value;
 if(l)ing.disabled=true;
 formDialog({since,title:l?'Edit item':'Add to the list',tool:TOOLS.lineSet,submitLabel:l?'Save':'Add',
  fields:[field('Ingredient',ing),field('Or',text),el('div',{class:'pw-inline'},el('label',{},'Quantity',q),el('label',{},'Unit',unit))],
  build:()=>{const base={quantity:Number(q.value),unit:unit.value};
   if(l)return {id:l.id,...base,...(l.ingredient_id?{}:{text:text.value.trim()})};
   return ing.value?{ingredient_id:ing.value,...base}:{text:text.value.trim(),...base};},
  // The write already re-read the list; showing the line just saved only redraws the view.
  after:r=>{focus.shopping=r.id;shopOpen=true;return UI.navigate('shopping');}});
}
function excludeDialog(l){
 const reason=textInput('',{required:true,placeholder:'e.g. Using parsley from the garden'});
 formDialog({title:'Not buying '+(l.name||l.text),tool:TOOLS.lineSet,submitLabel:'Leave it off',fields:[field('Reason',reason)],build:()=>({id:l.id,excluded:true,reason:reason.value.trim()})});
}

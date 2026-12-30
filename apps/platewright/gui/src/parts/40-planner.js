
// ---- Meal plan --------------------------------------------------------------------------------------
// A slot's history row in words: what was planned at that point and who the guests were, so a
// cleared, changed or guest row can be read against the rows before it.
const SLOT_ACTIONS={set:'Planned',replaced:'Changed',cleared:'Cleared',cooked:'Cooked',skipped:'Skipped',guest_added:'Guest added',guest_changed:'Guest changed',guest_removed:'Guest removed'};
function slotRowText(s,r){
 const dishes=r.dishes?.length?r.dishes.map(d=>d.leftovers_of?'leftovers of '+recipeTitle(d.recipe_id):recipeTitle(d.recipe_id)).join(', '):'Nothing planned';
 // A guest no longer on the meal is named from the ID; a numbered ID made by this page carries no name.
 const guest=id=>s.guests.find(g=>g.guest_id===id)?.name||(/^guest-\d+$/.test(id)?'a guest no longer at this meal':cap(String(id).replace(/^guest-/,'').replace(/-/g,' ')));
 return dishes+(r.guest_ids?.length?' · guests: '+r.guest_ids.map(guest).join(', '):'');
}
function slotSummary(s){
 if(!s.dishes.length)return 'Cleared';
 return s.dishes.map(d=>d.kind==='leftovers'?'Leftovers: '+d.title:d.title).join(' + ');
}
const people=s=>s.attendees.map(memberName).concat(s.guests.map(g=>g.name+' (guest)'));
function flagText(f){
 if(f.type==='person')return f.name+': '+VERDICT[f.verdict];
 return {archived_recipe:'Archived recipe',stale_base:'Base recipe changed since this variant',leftover_short:'Not enough leftovers ('+f.available+' left)',leftover_expired:'Leftovers older than '+plural(f.leftover_max_days,'day'),limit_unchecked:f.name+': limit cannot be checked'}[f.type]||cap(f.type);
}
const flagChip=f=>el('span',{class:'pw-warn '+(f.verdict||'')},flagText(f));
// Mealie's planner: ‹ the week's range › with This week and a date to go to, the week as a banner, then the days
// as cards two across: a header card with a left border (today in the primary colour, with + to plan a meal),
// under it each meal's type and a horizontal card with the dish's picture (125 × 150), and its servings.
function weekView(shown,ui){
 const plan=ui.aux.plan,today=ui.aux.today;
 if(!plan)return el('div',{class:'empty'},el('h3',{},'The plan is not available'),el('p',{},'This account cannot read the meal plan.'));
 const move=n=>{weekStart=addDays(plan.start,n);focus.week=null;return ui.refresh();};
 const jump=dateInput('',{'aria-label':'Go to a date'});
 jump.addEventListener('change',()=>{if(!DAY.test(jump.value))return;weekStart=weekOf(jump.value,ui.aux.household?.household?.week_start);focus.week=null;ui.refresh().catch(ui.error);});
 const range=dayLabel(plan.start,{day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{day:'numeric',month:'short',year:'numeric'});
 const pane=el('div',{class:'pw-pane pw-week'},el('div',{class:'pw-bar pw-plantop'},
  button('‹',()=>move(-7),{'aria-label':'Previous week',class:'nav'}),el('h3',{},range),button('›',()=>move(7),{'aria-label':'Next week',class:'nav'}),
  button('This week',()=>{weekStart=null;focus.week=null;return ui.refresh();},{class:'pw-btn plain'}),el('span',{class:'grow'}),
  el('label',{class:'pw-jump'},'Go to',jump)));
 pane.append(el('div',{class:'pw-weekbar'},dayLabel(plan.start,{weekday:'long',day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{weekday:'long',day:'numeric',month:'short'})));
 const days=[...Array(7)].map((_,i)=>addDays(plan.start,i));
 const grid=el('div',{class:'pw-days'});
 // In the current week the page opens on today: the days before it fold into one banner that opens them.
 const selectedDay=plan.slots.find(s=>s.id===focus.week)?.date;
 const earlier=today>plan.start&&today<=plan.end?days.filter(d=>d<today):[];
 const folded=earlier.length&&!pastOpen&&!(selectedDay&&selectedDay<today);
 if(earlier.length){
  const ss=plan.slots.filter(s=>s.date<today),by=st=>ss.filter(s=>s.state===st).length;
  const parts=[by('cooked')&&by('cooked')+' cooked',by('skipped')&&by('skipped')+' skipped',by('cleared')&&by('cleared')+' cleared',by('planned')&&by('planned')+' still planned'].filter(Boolean);
  pane.append(el('button',{type:'button',class:'pw-past','aria-expanded':String(!folded),onclick:()=>{pastOpen=folded;rerender();}},
   el('span',{class:'grow'},el('strong',{},dayLabel(earlier[0],{weekday:'short',day:'numeric'})+' – '+dayLabel(earlier.at(-1),{weekday:'short',day:'numeric',month:'short'})),
    ' · '+plural(ss.length,'meal')+(parts.length?': '+parts.join(', '):'')),el('span',{},folded?'Show earlier days':'Hide earlier days')));
 }
 for(const day of days){
  if(folded&&day<today)continue;
  const slots=plan.slots.filter(s=>s.date===day).sort((a,b)=>MEALS.indexOf(a.meal)-MEALS.indexOf(b.meal));
  const box=el('section',{class:'pw-day'+(day===today?' today':day<today?' past':''),'data-date':day},
   el('header',{},el('h4',{},dayLabel(day,{weekday:'long',day:'numeric',month:'short'})),day===today?tag('Today'):null,
    has(TOOLS.slotSet)&&day>=today?button('+',()=>slotEditor({date:day}),{class:'pw-add','aria-label':'Plan a meal on '+dayLabel(day,{weekday:'long',day:'numeric',month:'long'})}):null));
  for(const s of slots){
   const warn=s.flags.filter(f=>f.type!=='person'||f.verdict!=='ok'),first=s.dishes[0];
   box.append(el('div',{class:'pw-slotwrap','data-slot-wrap':s.id},el('span',{class:'pw-meal '+s.meal},cap(s.meal)),
    el('button',{type:'button',class:'pw-slot '+s.state,'data-slot-id':s.id,'aria-pressed':String(focus.week===s.id),onclick:()=>show('week','week',s.id).catch(ui.error)},
     first?thumb(first.recipe_id,first.title,'m'):thumb('','','m'),
     el('span',{class:'txt'},el('strong',{},slotSummary(s)),el('small',{},people(s).join(', ')),el('span',{},warn.map(flagChip),el('span',{class:'pw-state '+s.state},cap(s.state))))),
    s.dishes.length?el('div',{class:'pw-servrow'},s.dishes.map((d,i)=>servingsChip(s,i,d,today))):null));
  }
  if(!slots.length)box.append(el('p',{class:'pw-none'},'Nothing planned'));
  grid.append(box);
 }
 pane.append(grid);
 // In the current week This week follows the days, as on the phone: today's meals, what comes next, the list,
 // what expires and what was cooked most. The page opens on the day cards straight under the week banner.
 if(today>=plan.start&&today<=plan.end)pane.append(thisWeekPanel(ui));
 return pane;
}
// Mealie's − Serves + beside each planned dish: the steppers set the dish's servings with the same write the meal
// dialog's Servings field sends (the whole meal as the week's read shows it, with this dish's servings changed), so
// the write carries the version of the read the person is looking at. A meal that cannot change says why.
function slotArgs(s,index,servings){
 return {id:s.id,dishes:s.dishes.map((d,j)=>d.kind==='leftovers'?{leftovers_of:d.leftovers_of,...(d.recipe_id?{recipe_id:d.recipe_id}:{}),portions:d.portions}:
   {recipe_id:d.recipe_id,...(j===index?{servings}:d.servings_source==='explicit'?{servings:d.servings}:{})}),
  attendees:s.attendees,guests:s.guests.map(g=>({guest_id:g.guest_id,name:g.name,constraints:g.constraints})),...(s.note?{note:s.note}:{})};
}
function servingsChip(s,i,d,today){
 if(d.kind==='leftovers')return el('span',{class:'serv'},'Leftovers '+plural(d.portions,'portion'));
 const why=!has(TOOLS.slotSet)?'This account cannot change the plan':s.state!=='planned'?'This meal is '+s.state+'; it can no longer change':s.date<today?'This meal is in the past':null;
 // Every press counts: the number shown is the saved servings plus the presses still waiting, and each queued
 // write sends the servings of the latest read plus its own step, so two presses of + make two more servings.
 const key=s.id+'#'+i,shown=()=>d.servings+(pendingServings.get(key)||0);
 const serv=el('span',{class:'serv'},'Serves '+shown());
 const sync=()=>{serv.textContent='Serves '+shown();less.disabled=!!why||shown()<=1;more.disabled=!!why||shown()>=200;};
 const step=delta=>()=>{const want=shown()+delta;if(want<1||want>200)return;
  pendingServings.set(key,(pendingServings.get(key)||0)+delta);sync();
  write(TOOLS.slotSet,()=>{const cur=UI.aux.plan?.slots.find(x=>x.id===s.id)||s,n=(cur.dishes[i]?.servings??d.servings)+delta;return n<1||n>200?null:slotArgs(cur,i,n);},
   {before:()=>UI.aux.plan?.slots.find(x=>x.id===s.id)||s,success:()=>'Saved: '+d.title+' for '+plural(UI.aux.plan?.slots.find(x=>x.id===s.id)?.dishes[i]?.servings??want,'serving')+'.',
    settle:()=>{const left=(pendingServings.get(key)||0)-delta;if(left)pendingServings.set(key,left);else pendingServings.delete(key);if(serv.isConnected)sync();}}).catch(()=>{});};
 const b=(glyph,label,delta)=>button(glyph,step(delta),{class:'pw-sstep','aria-label':label+' of '+d.title,title:why||label,disabled:!!why||shown()+delta<1||shown()+delta>200});
 const less=b('−','Fewer servings',-1),more=b('+','More servings',1);
 return el('span',{class:'pw-servstep','data-dish':String(i)},less,serv,more);
}
const pendingServings=new Map();
const servingsText=s=>s.dishes.map(d=>d.kind==='leftovers'?'leftovers, '+plural(d.portions,'portion'):plural(d.servings,'serving')).join(' + ');
// "This week": the first block of the current week. Its reads (the plan of the last four
// weeks and the next one, and the shopping list unless the view has just read it) are sent together
// after the view is shown, every time the panel is drawn; nothing is kept for the next view.
let panelTicket=0;
// Mealie has no week dashboard; This week is drawn as its profile page's statistics card (a tile per figure with
// a round icon), followed by outlined cards for today's meals, what comes next, the list, what expires and what
// was cooked most.
function thisWeekPanel(ui){
 const today=ui.aux.today||lastToday,ticket=++panelTicket;
 const stats=el('div',{class:'pw-stats'}),body=el('div',{class:'pw-glance'});
 const box=el('article',{class:'pw-panel pw-outlined','aria-label':'This week','aria-busy':'true'},el('span',{class:'kicker'},'This week'),
  el('h2',{},'This week · '+(today?dayLabel(today,{weekday:'long',day:'numeric',month:'long'}):'')),el('p',{class:'muted'},'What the household eats, buys and uses up this week.'),stats,body);
 const done=()=>box.setAttribute('aria-busy','false');
 if(!today){body.append(el('p',{class:'muted'},'Select an item to see its details.'));done();return box;}
 body.append(el('p',{class:'muted'},'Loading…'));
 const read=(name,args)=>has(name)?ui.call(name,args).catch(()=>null):Promise.resolve(null);
 Promise.all([read(TOOLS.plan,{start:addDays(today,-27),end:addDays(today,6)}),ui.aux.shopping?Promise.resolve(ui.aux.shopping):read(TOOLS.shopping,{})]).then(([plan,shop])=>{
  if(ticket!==panelTicket||!box.isConnected)return;
  const parts=[],tiles=[],slots=plan?.slots||[];
  const tile=(glyph,label,value)=>tiles.push(el('div',{class:'pw-stat'},el('span',{class:'disc','aria-hidden':'true'},glyph),el('span',{},el('strong',{},label),el('small',{},value))));
  // Opens a meal in the plan, on its own week.
  const go=id=>{const s=slots.find(x=>x.id===id),start=weekOf(s.date,ui.aux.household?.household?.week_start),own=weekOf(today,ui.aux.household?.household?.week_start);
   const next=start===own?null:start,reload=next!==weekStart;weekStart=next;focus.week=id;
   if(group(UI.section)!=='week')return UI.navigate('week');return reload?UI.refresh():rerender();};
  if(plan){
   const todays=slots.filter(s=>s.date===today).sort((a,b)=>MEALS.indexOf(a.meal)-MEALS.indexOf(b.meal));
   tile('◔','Today',plural(todays.filter(s=>s.dishes.length).length,'meal'));
   parts.push(el('section',{'data-panel':'today'},el('h3',{},'Today',el('small',{},plural(todays.filter(s=>s.dishes.length).length,'meal'))),
    todays.length?todays.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},s.dishes[0]?thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'):null,
     el('span',{class:'grow'},cap(s.meal)+' · '+slotSummary(s),el('small',{},people(s).join(', '))),el('span',{class:'pw-state '+s.state},cap(s.state)))):el('p',{class:'muted'},'Nothing planned today.')));
   const next=slots.filter(s=>s.date>today&&s.state==='planned').sort((a,b)=>a.id<b.id?-1:1).slice(0,3);
   tile('➜','Coming up',next.length?dayLabel(next[0].date)+' '+next[0].meal:'Nothing planned');
   if(next.length)parts.push(el('section',{'data-panel':'next'},el('h3',{},'Coming up'),next.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'),
    el('span',{class:'grow'},slotSummary(s),el('small',{},dayLabel(s.date,{weekday:'long',day:'numeric',month:'short'})+' · '+s.meal)),s.flags.some(f=>f.type==='person'&&f.verdict!=='ok')?el('span',{class:'pw-warn unsafe'},'Flagged'):null))));
  }
  const list=shop?.list;
  if(shop!==null){
   const needed=list?list.lines.filter(l=>l.state==='needed').length:0,ticked=list?list.lines.filter(l=>l.state==='ticked').length:0;
   tile('☑','To buy',list?plural(needed,'item'):'No list');
   parts.push(el('section',{'data-panel':'shopping'},el('h3',{},'Shopping list',el('small',{},list?'for '+dayLabel(list.start,{day:'numeric',month:'short'})+' – '+dayLabel(list.end,{day:'numeric',month:'short'}):'')),
    list?el('div',{class:'pw-bar'},el('span',{},el('span',{class:'pw-big'},String(needed)),' still to buy'+(ticked?' · '+ticked+' in the basket':'')),button('Open the list',()=>{shopOpen=true;focus.shopping=null;return UI.navigate('shopping');})):el('p',{class:'muted'},'No list yet.'),
    list?.stale?el('div',{class:'pw-banner',role:'note'},'The plan, pantry, recipes or profiles changed since this list was made.'):null));
   const exp=list?.expiring_before_use||[];
   tile('!','Expiring',exp.length?plural(exp.length,'item'):'Nothing');
   parts.push(el('section',{'data-panel':'expiring'},el('h3',{},'Use before it expires',el('small',{},exp.length?plural(exp.length,'item'):'')),
    exp.length?exp.map(o=>el('div',{class:'pw-prow-mini'},el('span',{class:'grow'},o.name,el('small',{},'Use by '+fullDate(o.use_by)+' · needed '+fullDate(o.first_needed))),el('span',{class:'pw-warn'},'Expires first'))):
     el('p',{class:'muted'},'Nothing in the pantry runs out of date before the meals that need it.')));
  }
  if(plan){
   const count=new Map();
   for(const s of slots)if(s.state==='cooked'&&s.date<=today)for(const d of s.dishes)if(d.kind==='recipe'){const c=count.get(d.recipe_id)||{title:d.title,n:0};c.n++;count.set(d.recipe_id,c);}
   const top=[...count].sort((a,b)=>b[1].n-a[1].n||a[1].title.localeCompare(b[1].title)).slice(0,4);
   tile('★','Cooked most',top.length?(top[0][1].n===1?'once':top[0][1].n+' times')+': '+top[0][1].title:'Nothing yet');
   parts.push(el('section',{'data-panel':'cooked'},el('h3',{},'Cooked most',el('small',{},'last four weeks')),
    top.length?top.map(([id,c])=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>openRecipe(id).catch(ui.error)},thumb(id,c.title,'s'),el('span',{class:'grow'},c.title),el('small',{},c.n===1?'once':c.n+' times'))):el('p',{class:'muted'},'Nothing cooked in the last four weeks.')));
  }
  stats.replaceChildren(...tiles);
  body.replaceChildren(...(parts.length?parts:[el('p',{class:'muted'},'Select an item to see its details.')]));
  done();
 }).catch(e=>{if(box.isConnected){body.replaceChildren(el('p',{class:'muted'},'This week is not available.'));done();}});
 return box;
}
// Opens a recipe on its own page in the recipe box.
let wantRecipe=null;
async function openRecipe(id){
 recipeOpen=true;savedScroll=0;routeEdit=false;
 if(UI.section==='recipes'&&ready(UI)){await UI.select(id);document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();return;}
 wantRecipe=id;await UI.navigate('recipes');
}
function slotDetail(ui){
 const s=ui.aux.plan?.slots.find(x=>x.id===focus.week);
 if(!s)return null;
 const today=ui.aux.today,future=s.date>=today;
 const actions=el('div',{class:'pw-actions'});
 if(s.state!=='cooked'&&future&&has(TOOLS.slotSet))actions.append(button(s.state==='planned'?'Change meal':'Plan again',()=>slotEditor(s),{class:'primary'}));
 if(s.state==='planned'&&s.date<=today&&has(TOOLS.slotMark))actions.append(button('Mark cooked',()=>markDialog(s,'cooked',ui,true)));
 if(s.state==='planned'&&has(TOOLS.slotMark))actions.append(button('Mark skipped',()=>markDialog(s,'skipped',ui,true)));
 if(s.state==='planned'&&future&&has(TOOLS.slotSet))actions.append(button('Clear',()=>confirmDialog('Clear '+slotLabel(s.id)+' ('+slotSummary(s)+')?',TOOLS.slotSet,{id:s.id,dishes:[]},'The meal stays in the plan\'s history as cleared.',null,'Clear this meal')));
 const first=s.dishes[0];
 return el('article',{class:'pw-slot-detail'},el('div',{class:'pw-shead'},first?thumb(first.recipe_id,first.title,'m'):null,el('div',{class:'grow'},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})),mealChip(s.meal),
  el('h2',{},slotSummary(s)),el('div',{class:'tags'},tag(cap(s.state)),tag(cap(s.phase))),s.dishes.length?el('div',{class:'pw-facts'},el('span',{},el('strong',{},servingsText(s)),'for '+plural(s.attendees.length+s.guests.length,'person','people'))):null)),actions,
  s.flags.length?el('section',{},el('h3',{},'What the check found'),s.flags.map(f=>el('div',{class:'metadata-line'},el('span',{},flagText(f)),el('strong',{},f.type==='person'?f.dishes.flatMap(d=>d.findings.map(x=>findingText(x,l=>ingredientName(l.ingredient_id)+(l.optional?' (optional)':'')))).join('; '):'')))):s.dishes.length?el('p',{class:'muted'},'Right for everyone at the table on this day.'):null,
  s.dishes.length?el('h3',{},'Dishes'):null,s.dishes.map(d=>metadata(d.kind==='leftovers'?'Leftovers':'Recipe',d.title+(d.kind==='leftovers'?' · '+plural(d.portions,'portion')+' from '+slotLabel(d.leftovers_of):' · '+plural(d.servings,'serving')+(d.servings_source==='explicit'?' (set for this meal)':' (for who is eating)')))),
  metadata('At the table',people(s).join(', ')),s.guests.map(g=>metadata(g.name,g.constraints.length?g.constraints.map(constraintText).join('; '):'No needs given')),
  s.note?metadata('Note',s.note):null,
  s.cooked?metadata('Cooked',time(s.cooked.at)+' · '+s.cooked.portions.map(p=>p.made+' made, '+p.eaten+' eaten').join('; ')+(s.cooked.deducted?' · taken from the pantry':'')):null,
  s.leftovers?.length?metadata('Leftovers',s.leftovers.map(l=>l.portions_left?plural(l.portions_left,'portion')+' left, good until '+fullDate(l.usable_until):'None left').join('; ')):null,
  el('h3',{},'History'),history(s.history,r=>slotRowText(s,r),12,SLOT_ACTIONS));
}
// The plan form's recipe picker: type to filter the recipe box (each option with its tile, time and
// tags); the chosen recipe is shown as a card with its allergens and how it checks for the table.
function recipePicker(recipes,initial,context){
 let chosen=initial||'',ticket=0;
 const byId=new Map(recipes.map(r=>[r.id,r]));
 const input=el('input',{type:'search',placeholder:'Type to find a recipe','aria-label':'Find a recipe',autocomplete:'off'});
 const options=el('div',{class:'pw-options',role:'listbox','aria-label':'Recipes'}),card=el('div',{class:'pw-chosen'}),flags=el('div',{});
 const meta=r=>[r.total_minutes?r.total_minutes+' min':null,'serves '+r.servings,...r.tags.slice(0,2)].filter(Boolean).join(' · ');
 const hits=()=>{const q=input.value.trim().toLowerCase();return recipes.filter(r=>!q||r.title.toLowerCase().includes(q)||r.tags.some(t=>t.toLowerCase().includes(q)));};
 const drawOptions=()=>{const h=hits();options.replaceChildren(...h.slice(0,40).map(r=>el('button',{type:'button',role:'option','data-recipe-id':r.id,'aria-selected':String(r.id===chosen),onclick:()=>choose(r.id)},
  thumb(r.id,r.title,'s'),el('span',{},r.title,el('small',{},meta(r))))),...(h.length?[]:[el('p',{class:'muted'},'No recipe matches.')]));};
 const drawCard=()=>{const r=byId.get(chosen);card.hidden=!r;if(!r){card.replaceChildren();return;}
  card.replaceChildren(thumb(r.id,r.title,''),el('div',{class:'grow'},el('strong',{},r.title),el('small',{},meta(r)),el('small',{},r.contains.length?'Contains '+r.contains.map(words).join(', '):'None of the nine allergens'),flags),
   button('Change',()=>{options.hidden=false;drawOptions();input.focus();}));};
 async function check(){
  if(!chosen||!has(TOOLS.check)){flags.replaceChildren();return;}
  const t=++ticket,c=context();flags.replaceChildren(el('small',{},'Checking for the table…'));
  try{
   const out=await UI.call(TOOLS.check,{id:chosen,members:c.members,...(/^\d{4}-\d{2}-\d{2}$/.test(c.date||'')?{date:c.date}:{}),...(c.guests.length?{guests:c.guests}:{})});if(t!==ticket)return;
   const bad=out.verdicts.filter(v=>v.verdict!=='ok');
   flags.replaceChildren(...(bad.length?bad.map(v=>el('span',{class:'pw-warn '+v.verdict},v.name+': '+VERDICT[v.verdict])):[el('span',{class:'pw-warn ok'},out.verdicts.length?'Right for everyone at the table':'No one ticked')]));
  }catch(e){if(t===ticket)flags.replaceChildren();}
 }
 const choose=rid=>{chosen=rid;input.value='';options.hidden=true;drawCard();check();};
 input.addEventListener('input',()=>{options.hidden=false;drawOptions();});
 input.addEventListener('focus',()=>{options.hidden=false;drawOptions();});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const first=hits()[0];if(first)choose(first.id);}});
 drawOptions();options.hidden=!!chosen;drawCard();
 return {node:el('div',{class:'pw-pickbox'},input,options,card),value:()=>chosen,check};
}
async function slotEditor(slot){
 const since=moves;
 const today=UI.aux.today,recipes=(await allRecipes()).filter(r=>r.state==='active').sort((a,b)=>a.title.localeCompare(b.title));
 const members=(UI.aux.household?.members)||(await UI.call(TOOLS.household,{})).members;
 const id=slot.id||null,dateBox=dateInput(slot.date,{min:today,required:true}),mealBox=select(MEALS,slot.meal||'dinner');
 if(id){dateBox.disabled=true;mealBox.disabled=true;}
 const attendees=checks(members.map(m=>[m.person_id,m.display_name]),slot.attendees||members.map(m=>m.person_id));
 // Each chosen recipe's card shows how it checks for the people ticked, the guests and the date.
 const recheck=new Set(),checkAll=()=>{for(const f of recheck)f();};
 attendees.addEventListener('change',checkAll);dateBox.addEventListener('change',checkAll);
 let readGuests=()=>[];
 const dishes=el('div',{class:'pw-subform'}),addDish=d=>{
  const kind=select([['recipe','Recipe'],['leftovers','Leftovers']],d?.kind||'recipe',{'aria-label':'Dish kind'});
  const recipe=recipePicker(recipes,d?.recipe_id||'',()=>({members:attendees.values(),date:dateBox.value||today,guests:readGuests()}));
  recheck.add(recipe.check);
  const servings=numberInput(d?.servings_source==='explicit'?d.servings:'',{min:1,max:200,placeholder:'auto','aria-label':'Servings'});
  const sources=(UI.aux.plan?.slots||[]).filter(s=>['planned','cooked'].includes(s.state)&&s.id!==id&&s.dishes.some(x=>x.kind==='recipe'));
  const from=select([['','From which meal?']].concat(sources.map(s=>[s.id,dayLabel(s.date)+' '+s.meal+' · '+slotSummary(s)])),d?.leftovers_of||'',{'aria-label':'Leftovers from'});
  const portions=numberInput(d?.portions||2,{min:0.5,'aria-label':'Portions'});
  const row=el('div',{class:'pw-inline','data-dish':''},el('label',{},'Dish',kind),el('div',{class:'r pw-picker'},el('span',{},'Recipe'),recipe.node),el('label',{class:'r'},'Servings',servings),
   el('label',{class:'l'},'From',from),el('label',{class:'l'},'Portions',portions),button('Remove',()=>{recheck.delete(recipe.check);row.remove();}));
  const sync=()=>{for(const x of row.querySelectorAll('.r'))x.hidden=kind.value!=='recipe';for(const x of row.querySelectorAll('.l'))x.hidden=kind.value!=='leftovers';};
  kind.addEventListener('change',sync);sync();
  row.read=()=>{
   if(kind.value==='recipe'){if(!recipe.value())throw Error('Choose a recipe for each dish.');return {recipe_id:recipe.value(),...(servings.value?{servings:Number(servings.value)}:{})};}
   if(!from.value)throw Error('Choose the meal the leftovers come from.');
   const src=sources.find(s=>s.id===from.value),cooked=src.dishes.filter(x=>x.kind==='recipe');
   return {leftovers_of:from.value,...(cooked.length>1?{recipe_id:cooked[0].recipe_id}:{}),portions:Number(portions.value)};
  };
  dishes.insertBefore(row,dishes.lastChild);
 };
 dishes.append(button('+ Add a dish',()=>addDish()));
 for(const d of slot.dishes?.length?slot.dishes:[{}])addDish(d.recipe_id||d.leftovers_of?d:(slot.recipe_id?{recipe_id:slot.recipe_id}:null));
 // A guest keeps the ID the App returned; a new guest gets the next free guest-<n> of this meal, so two
 // guests never share an ID whatever their names are.
 const guestIds=new Set((slot.guests||[]).map(g=>g.guest_id)),freshGuestId=()=>{let n=1;while(guestIds.has('guest-'+n))n++;guestIds.add('guest-'+n);return 'guest-'+n;};
 const guests=el('div',{class:'pw-subform'}),addGuest=g=>{
  const guestId=g?.guest_id||freshGuestId();
  const name=textInput(g?.name||'',{'aria-label':'Guest name',placeholder:'Name'}),needs=[...(g?.constraints||[])];
  const chips=el('div',{}),draw=()=>chips.replaceChildren(...needs.map((c,i)=>el('span',{class:'pw-chip'},constraintText(c),button('✕',()=>{needs.splice(i,1);draw();},{'aria-label':'Remove need'}))));
  const kind=select([['','Add a need…'],['allergy','Allergy'],['diet','Diet'],['dislike','Dislike'],['limit','Limit per meal']],'',{'aria-label':'Guest need'});
  const value=el('span',{});let read=null;
  kind.addEventListener('change',()=>{
   if(kind.value==='allergy'){const a=select(ALLERGENS),strict=el('input',{type:'checkbox'});value.replaceChildren(a,el('label',{},strict,' strict'));read=()=>({kind:'allergy',allergen:a.value,strict:strict.checked});}
   else if(kind.value==='diet'){const a=select(DIETS);value.replaceChildren(a);read=()=>({kind:'diet',diet:a.value});}
   else if(kind.value==='dislike'){const a=textInput('',{placeholder:'tag, e.g. spicy'});value.replaceChildren(a);read=()=>({kind:'dislike',tag:a.value.trim()});}
   else if(kind.value==='limit'){const n=select(Object.entries(NUTRIENTS)),m=numberInput('',{min:0,placeholder:'max'});value.replaceChildren(n,m);read=()=>({kind:'limit',nutrient:n.value,max:Number(m.value)});}
   else{value.replaceChildren();read=null;}
  });
  const row=el('div',{class:'pw-subform','data-guest':''},el('div',{class:'pw-inline'},el('label',{},'Guest',name),button('Remove guest',()=>{row.remove();checkAll();})),chips,
   el('div',{class:'pw-inline'},kind,value,button('Add need',()=>{if(read){needs.push(read());kind.value='';kind.dispatchEvent(new Event('change'));draw();checkAll();}})));
  draw();
  row.read=()=>{const n=name.value.trim();if(!n)throw Error('Give each guest a name.');return {guest_id:guestId,name:n,constraints:needs};};
  guests.insertBefore(row,guests.lastChild);
 };
 guests.append(button('+ Add a guest',()=>addGuest()));
 for(const g of slot.guests||[])addGuest(g);
 readGuests=()=>{try{return [...guests.querySelectorAll('[data-guest]')].map(r=>r.read());}catch(e){return [];}};
 checkAll();
 const note=el('textarea',{rows:2},slot.note||'');
 formDialog({since,title:id?'Change '+slot.meal+' on '+dayLabel(slot.date):'Plan a meal',tool:TOOLS.slotSet,submitLabel:'Save meal',
  note:'A dish that is wrong for someone is still planned; the plan then shows why.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'Date',dateBox),el('label',{},'Meal',mealBox)),field('Dishes',dishes),field('Who is eating',attendees),field('Guests',guests),field('Note',note)],
  build:()=>{
   if(!dateBox.value)throw Error('Choose a date.');
   if(!DAY.test(dateBox.value))throw Error('The date must be a full date with a four-digit year.');
   return {id:id||dateBox.value+':'+mealBox.value,dishes:[...dishes.querySelectorAll('[data-dish]')].map(r=>r.read()),attendees:attendees.values(),
    guests:[...guests.querySelectorAll('[data-guest]')].map(r=>r.read()),...(note.value.trim()?{note:note.value.trim()}:{})};
  },
  after:r=>{focus.week=r.id;const shown=UI.aux.plan;if(!shown||r.id.slice(0,10)<shown.start||r.id.slice(0,10)>shown.end){const d=new Date(r.id.slice(0,10)+'T12:00:00Z');weekStart=addDays(r.id.slice(0,10),-((d.getUTCDay()+6)%7));}return UI.navigate('week');}});
}
// The cook dialog stands on its own, one dialog with one title bar as Mealie's "I Made This": opened from a meal,
// the meal's sheet closes first, and Cancel brings the meal back.
function markDialog(s,status,ui,fromSheet){
 if(fromSheet&&sheet)sheet.close();
 const recipesCooked=s.dishes.filter(d=>d.kind==='recipe');
 const rows=recipesCooked.map(d=>{const made=numberInput(d.servings,{min:0,'aria-label':'Portions made'}),eaten=numberInput('',{min:0,placeholder:'everyone at the table','aria-label':'Portions eaten'});
  return {d,made,eaten,node:el('div',{class:'pw-inline'},el('strong',{},d.title),el('label',{},'Made',made),el('label',{},'Eaten',eaten))};});
 const deduct=el('input',{type:'checkbox'});
 // The cook form shows the meal it records beside the form: its picture, dishes, the servings planned, who
 // is at the table, the guests and what the check found.
 const first=s.dishes[0],flagged=s.flags.filter(f=>f.type!=='person'||f.verdict!=='ok');
 const overview=el('aside',{class:'pw-overview','aria-label':'The meal'},first?thumb(first.recipe_id,first.title,'m'):thumb('','','m'),el('div',{},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long'})),mealChip(s.meal),el('h3',{},slotSummary(s)),
  metadata('Planned',servingsText(s)),metadata('At the table',people(s).join(', ')),
  s.guests.length?metadata('Guests',s.guests.map(g=>g.name+(g.constraints.length?' ('+g.constraints.map(constraintText).join('; ')+')':'')).join(', ')):null,
  metadata('The check',flagged.length?flagged.map(flagText).join('; '):'Right for everyone at the table'),
  s.note?metadata('Note',s.note):null));
 formDialog({before:s,title:status==='cooked'?'Mark as cooked':'Mark as skipped',tool:TOOLS.slotMark,submitLabel:status==='cooked'?'Mark cooked':'Mark skipped',
  note:status==='cooked'?'What is left over becomes available to later meals for a few days.':'The meal stays in the history as skipped.',
  aside:status==='cooked'?overview:null,onCancel:fromSheet?()=>show('week','week',s.id).catch(UI.error):null,
  fields:status==='cooked'?[...rows.map(r=>r.node),el('label',{class:'pw-checks'},deduct,'Take the ingredients from the pantry')]:[],
  build:()=>status==='skipped'?{id:s.id,status}:{id:s.id,status,deduct_pantry:deduct.checked,
   ...(rows.length?{portions:rows.map(r=>({recipe_id:r.d.recipe_id,...(r.made.value!==''?{made:Number(r.made.value)}:{}),...(r.eaten.value!==''?{eaten:Number(r.eaten.value)}:{})}))}:{})},
  after:async r=>{if(!r.short?.length)return;await ensureIngredientNames(r.short);
   const why={not_in_pantry:'not in the pantry',no_conversion:'stored in a unit that cannot be converted',not_enough:'not enough',expired:'past its use-by date'};
   // A success with a note, so it goes in the status line without the error styling.
   const status=document.getElementById('status');if(!status)return;delete status.dataset.error;
   status.textContent='Cooked. Short in the pantry: '+r.short.map(x=>ingredientName(x.ingredient_id)+' '+qty(x.quantity,x.unit)+' ('+(why[x.reason]||words(x.reason))+')').join(', ');}});
}

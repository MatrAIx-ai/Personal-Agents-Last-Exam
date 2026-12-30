
// ---- Meal plan --------------------------------------------------------------------------------------
// A slot's history row in words: what was planned at that point and who the guests were, so a
// cleared, changed or guest row can be read against the rows before it.
const SLOT_ACTIONS={set:'Planned',replaced:'Changed',cleared:'Cleared',cooked:'Cooked',skipped:'Skipped',guest_added:'Guest added',guest_changed:'Guest changed',guest_removed:'Guest removed',moved_in:'Moved here',moved_out:'Moved away'};
function slotRowText(s,r){
 const dishes=r.dishes?.length?r.dishes.map(d=>d.leftovers_of?'leftovers of '+recipeTitle(d.recipe_id):recipeTitle(d.recipe_id)).join(', '):r.title?'Note: '+r.title:'Nothing planned';
 // A guest no longer on the meal is named from the ID; a numbered ID made by this page carries no name.
 const guest=id=>s.guests.find(g=>g.guest_id===id)?.name||(/^guest-\d+$/.test(id)?'a guest no longer at this meal':cap(String(id).replace(/^guest-/,'').replace(/-/g,' ')));
 // A move names the other meal: where it came from (moved here) or where it went (moved away).
 return dishes+(r.guest_ids?.length?' · guests: '+r.guest_ids.map(guest).join(', '):'')+(r.moved?(r.action==='moved_in'?' · from ':' · to ')+slotLabel(r.moved):'');
}
function slotSummary(s){
 // A note-only meal (Mealie's note entry: an outing, a takeaway) is named by its title.
 if(!s.dishes.length)return s.title&&s.state!=='cleared'?s.title:'Cleared';
 return s.dishes.map(d=>d.kind==='leftovers'?'Leftovers: '+d.title:d.title).join(' + ');
}
const people=s=>s.attendees.map(memberName).concat(s.guests.map(g=>g.name+' (guest)'));
// The same names as nodes: each name its own inline block, so a name is never split across two lines (a run of
// emoji or ideographs may otherwise break anywhere); the line breaks between names.
const peopleNodes=s=>people(s).flatMap((n,i)=>[...(i?[', ']:[]),el('span',{class:'pw-name'},n)]);
function flagText(f){
 if(f.type==='person')return f.name+': '+VERDICT[f.verdict];
 return {archived_recipe:'Archived recipe',stale_base:'Base recipe changed since this variant',leftover_short:'Not enough leftovers ('+f.available+' left)',leftover_expired:'Leftovers older than '+plural(f.leftover_max_days,'day'),limit_unchecked:f.name+': limit cannot be checked'}[f.type]||cap(f.type);
}
const flagChip=f=>el('span',{class:'pw-warn '+(f.verdict||'')},flagText(f));
// Mealie's planner: ‹ the range › and a Weeks | Days switch (Weeks: the household's week; Days: seven days from today or
// the chosen date), This week / Today, a date to go to and a menu (Meal Plan Rules); the range as a banner, then the
// days as cards two across: a header card with a left border (today in the primary colour), under it each meal's
// type, a drag handle and a horizontal card with the dish's picture (125 × 150), its servings, and under the day a row
// of icon buttons: plan a meal, add a note, a random meal.
function weekView(shown,ui){
 if(planRulesOpen)return rulesView(ui);
 const plan=ui.aux.plan,today=ui.aux.today,days7=planView==='days';
 if(!plan)return el('div',{class:'empty'},el('h3',{},'The plan is not available'),el('p',{},'This account cannot read the meal plan.'));
 const move=n=>{weekStart=addDays(plan.start,n);focus.week=null;return ui.refresh();};
 const jump=dateInput('',{'aria-label':'Go to a date'});
 jump.addEventListener('change',()=>{if(!DAY.test(jump.value))return;weekStart=days7?jump.value:weekOf(jump.value,ui.aux.household?.household?.week_start);focus.week=null;ui.refresh().catch(ui.error);});
 const range=dayLabel(plan.start,{day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{day:'numeric',month:'short',year:'numeric'});
 const seg=(label,view)=>el('button',{type:'button',class:'pw-plan-segbtn','aria-pressed':String(planView===view),onclick:()=>{if(planView===view)return;
  planView=view;focus.week=null;pastOpen=false;
  // Days starts on today (Mealie's); Weeks goes back to the household's week of the first day shown.
  if(view==='days')weekStart=today;else{const w=weekOf(plan.start,ui.aux.household?.household?.week_start);weekStart=w===weekOf(today,ui.aux.household?.household?.week_start)?null:w;}
  ui.refresh().catch(ui.error);}},label);
 const menu=has(TOOLS.rulesList)?kebab([{label:'Meal Plan Rules',icon:'calendar-edit',go:openRules}],{label:'Meal planner menu',cls:'pw-plan-menu'}):null;
 const pane=el('div',{class:'pw-pane pw-week'+(days7?' pw-plan-days7':'')},el('div',{class:'pw-bar pw-plantop'},
  button(icon('chevron-left'),()=>move(-7),{'aria-label':'Previous week',title:days7?'Seven days earlier':'Previous week',class:'nav'}),
  el('h3',{class:'pw-plan-range'},icon('calendar',{size:18}),el('span',{},range)),
  button(icon('chevron-right'),()=>move(7),{'aria-label':'Next week',title:days7?'Seven days later':'Next week',class:'nav'}),
  el('div',{class:'pw-plan-seg',role:'group','aria-label':'Weeks or days'},seg('Weeks','weeks'),seg('Days','days')),
  button(days7?'Today':'This week',()=>{weekStart=days7?today:null;focus.week=null;return ui.refresh();},{class:'pw-btn plain'}),el('span',{class:'grow'}),
  el('label',{class:'pw-jump'},icon('calendar',{size:20}),el('span',{class:'pw-plan-golabel'},'Go to'),jump),menu));
 pane.append(el('div',{class:'pw-weekbar'},dayLabel(plan.start,{weekday:'long',day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{weekday:'long',day:'numeric',month:'short'})));
 const days=[...Array(7)].map((_,i)=>addDays(plan.start,i));
 const grid=el('div',{class:'pw-days'});
 // In the current week the page opens on today: the days before it fold into one banner that opens them. Days shows
 // the seven days it was asked for, none folded.
 const selectedDay=plan.slots.find(s=>s.id===focus.week)?.date;
 const earlier=!days7&&today>plan.start&&today<=plan.end?days.filter(d=>d<today):[];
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
  const long=dayLabel(day,{weekday:'long',day:'numeric',month:'long'});
  const box=el('section',{class:'pw-day'+(day===today?' today':day<today?' past':''),'data-date':day},
   el('header',{},el('h4',{},dayLabel(day,{weekday:'long',day:'numeric',month:'short'})),day===today?tag('Today'):null));
  for(const s of slots){
   const warn=s.flags.filter(f=>f.type!=='person'||f.verdict!=='ok'),first=s.dishes[0],isNote=noteOnly(s);
   box.append(el('div',{class:'pw-slotwrap','data-slot-wrap':s.id},el('span',{class:'pw-meal '+s.meal},cap(s.meal)),
    el('div',{class:'pw-plan-cardrow'},dragHandle(s,today),
     el('button',{type:'button',class:'pw-slot '+s.state+(isNote?' pw-plan-note':''),'data-slot-id':s.id,'aria-pressed':String(focus.week===s.id),onclick:()=>show('week','week',s.id).catch(ui.error)},
      isNote?noteTile('m'):first?thumb(first.recipe_id,first.title,'m'):thumb('','','m'),
      el('span',{class:'txt'},el('strong',{},slotSummary(s)),isNote?(s.note?el('small',{class:'pw-plan-notetext'},s.note):null):el('small',{},...peopleNodes(s)),
       el('span',{},isNote?null:warn.map(flagChip),el('span',{class:'pw-state '+s.state},cap(s.state)))))),
    s.dishes.length?el('div',{class:'pw-servrow'},s.dishes.map((d,i)=>servingsChip(s,i,d,today))):null));
  }
  if(!slots.length)box.append(el('p',{class:'pw-none'},'Nothing planned'));
  // Mealie's icon row under a day: plan a meal, add a note, a random meal (the planner's dice).
  const acts=[has(TOOLS.slotSet)&&day>=today?button(icon('plus'),()=>slotEditor({date:day}),{class:'pw-add pw-round','aria-label':'Plan a meal on '+long,title:'Plan a meal'}):null,
   has(TOOLS.slotSet)&&day>=today?button(icon('text-box-outline'),()=>slotEditor({date:day,mode:'note'}),{class:'pw-round pw-plan-addnote','aria-label':'Add a note on '+long,title:'Add a note'}):null,
   has(TOOLS.slotRandom)?randomMenu(day,slots,today,long):null].filter(Boolean);
  if(acts.length)box.append(el('div',{class:'pw-plan-dayacts'},acts));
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
  attendees:s.attendees,guests:s.guests.map(g=>({guest_id:g.guest_id,name:g.name,constraints:g.constraints})),...(s.note?{note:s.note}:{}),...(s.title?{title:s.title}:{})};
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
   tile('◔','Today',plural(todays.filter(hasMeal).length,'meal'));
   parts.push(el('section',{'data-panel':'today'},el('h3',{},'Today',el('small',{},plural(todays.filter(hasMeal).length,'meal'))),
    todays.length?todays.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},s.dishes[0]?thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'):noteOnly(s)?noteTile('s'):null,
     el('span',{class:'grow'},cap(s.meal)+' · '+slotSummary(s),el('small',{},...peopleNodes(s))),el('span',{class:'pw-state '+s.state},cap(s.state)))):el('p',{class:'muted'},'Nothing planned today.')));
   const next=slots.filter(s=>s.date>today&&s.state==='planned').sort((a,b)=>a.id<b.id?-1:1).slice(0,3);
   tile('➜','Coming up',next.length?dayLabel(next[0].date)+' '+next[0].meal:'Nothing planned');
   if(next.length)parts.push(el('section',{'data-panel':'next'},el('h3',{},'Coming up'),next.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},s.dishes[0]?thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'):noteTile('s'),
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
 if(s.state==='planned'&&s.date<=today&&has(TOOLS.slotMark))actions.append(button(noteOnly(s)?'Mark eaten':'Mark cooked',()=>markDialog(s,'cooked',ui,true)));
 if(s.state==='planned'&&has(TOOLS.slotMark))actions.append(button('Mark skipped',()=>markDialog(s,'skipped',ui,true)));
 if(has(TOOLS.slotMove)&&(s.state==='planned'||s.state==='cooked'||s.state==='skipped')){const why=moveBlocked(s,today);
  actions.append(button('Move…',()=>moveDialog(s),{disabled:!!why,title:why||'Move this meal to another day or meal','aria-describedby':why?'pw-plan-why':null}));}
 if(s.state==='planned'&&future&&has(TOOLS.slotSet))actions.append(button('Clear',()=>confirmDialog('Clear '+slotLabel(s.id)+' ('+slotSummary(s)+')?',TOOLS.slotSet,{id:s.id,dishes:[]},'The meal stays in the plan\'s history as cleared.',null,'Clear this meal')));
 const first=s.dishes[0],why=has(TOOLS.slotMove)&&s.state!=='cleared'?moveBlocked(s,today):null;
 return el('article',{class:'pw-slot-detail'},el('div',{class:'pw-shead'},first?thumb(first.recipe_id,first.title,'m'):noteOnly(s)?noteTile('m'):null,el('div',{class:'grow'},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})),mealChip(s.meal),
  el('h2',{},slotSummary(s)),el('div',{class:'tags'},tag(cap(s.state)),tag(cap(s.phase)),noteOnly(s)?tag('Note'):null),s.dishes.length?el('div',{class:'pw-facts'},el('span',{},el('strong',{},servingsText(s)),'for '+plural(s.attendees.length+s.guests.length,'person','people'))):null)),actions,
  why?el('p',{class:'muted pw-plan-why',id:'pw-plan-why'},why):null,
  s.flags.length?el('section',{},el('h3',{},'What the check found'),s.flags.map(f=>el('div',{class:'metadata-line'},el('span',{},flagText(f)),el('strong',{},f.type==='person'?f.dishes.flatMap(d=>d.findings.map(x=>findingText(x,l=>ingredientName(l.ingredient_id)+(l.optional?' (optional)':'')))).join('; '):'')))):s.dishes.length?el('p',{class:'muted'},'Right for everyone at the table on this day.'):null,
  s.dishes.length?el('h3',{},'Dishes'):null,s.dishes.map(d=>metadata(d.kind==='leftovers'?'Leftovers':'Recipe',d.title+(d.kind==='leftovers'?' · '+plural(d.portions,'portion')+' from '+slotLabel(d.leftovers_of):' · '+plural(d.servings,'serving')+(d.servings_source==='explicit'?' (set for this meal)':' (for who is eating)')))),
  noteOnly(s)?null:metadata('At the table',el('span',{},...peopleNodes(s))),s.guests.map(g=>metadata(el('span',{class:'pw-name'},g.name),g.constraints.length?g.constraints.map(constraintText).join('; '):'No needs given')),
  s.note?metadata('Note',s.note):null,
  s.cooked?metadata(noteOnly(s)?'Eaten':'Cooked',time(s.cooked.at)+(s.cooked.portions.length?' · '+s.cooked.portions.map(p=>p.made+' made, '+p.eaten+' eaten').join('; '):'')+(s.cooked.deducted?' · taken from the pantry':'')):null,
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
 const note=el('textarea',{rows:2,'aria-label':'Note'},slot.note||'');
 // Mealie's create dialog has two tabs: Recipe (dishes, who is eating, guests) and Note (a title and a text, no dish:
 // eating out, a takeaway). A note-only meal is plan.slot.set with no dishes and a title.
 let mode=slot.mode==='note'||noteOnly(slot)?'note':'recipe';
 const titleBox=textInput(noteOnly(slot)?slot.title:'',{'aria-label':'Title',placeholder:'Eating out, takeaway, at Grandma\u2019s…'});
 const titleField=field('Title',titleBox),dishField=field('Dishes',dishes),whoField=field('Who is eating',attendees),guestField=field('Guests',guests);
 const tab=(value,label,name)=>el('button',{type:'button',role:'tab',class:'pw-plan-tab','data-tab':value,onclick:()=>{mode=value;syncTabs();(value==='note'?titleBox:dishes.querySelector('input'))?.focus();}},icon(name,{size:20}),el('span',{},label));
 const tabs=el('div',{class:'pw-plan-tabs',role:'tablist','aria-label':'Kind of entry'},tab('recipe','Recipe','silverware-fork-knife'),tab('note','Note','text-box-outline'));
 const syncTabs=()=>{for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.tab===mode));
  titleField.hidden=mode!=='note';dishField.hidden=whoField.hidden=guestField.hidden=mode==='note';};
 syncTabs();
 const fieldsShown=[el('div',{class:'pw-inline'},el('label',{},'Date',dateBox),el('label',{},'Meal',mealBox)),dishField,whoField,guestField,titleField,field('Note',note)];
 const d=formDialog({since,title:id?'Change '+slot.meal+' on '+dayLabel(slot.date):mode==='note'?'Add a note':'Plan a meal',tool:TOOLS.slotSet,submitLabel:'Save meal',
  note:'A dish that is wrong for someone is still planned; the plan then shows why.',
  fields:fieldsShown,
  build:()=>{
   if(!dateBox.value)throw Error('Choose a date.');
   if(!DAY.test(dateBox.value))throw Error('The date must be a full date with a four-digit year.');
   const sid=id||dateBox.value+':'+mealBox.value,text=note.value.trim();
   // A changed meal keeps who was at the table and its guests whichever tab sends it.
   const kept=id?{attendees:slot.attendees,guests:slot.guests.map(g=>({guest_id:g.guest_id,name:g.name,constraints:g.constraints}))}:{};
   if(mode==='note'){const t=titleBox.value.trim();if(!t)throw Object.assign(Error('Give the note a title (for example Eating out).'),{code:'form_check'});
    return {id:sid,dishes:[],title:t,...kept,...(text?{note:text}:{})};}
   return {id:sid,dishes:[...dishes.querySelectorAll('[data-dish]')].map(r=>r.read()),attendees:attendees.values(),
    guests:[...guests.querySelectorAll('[data-guest]')].map(r=>r.read()),...(text?{note:text}:{}),...(!noteOnly(slot)&&slot.title?{title:slot.title}:{})};
  },
  after:r=>{focus.week=r.id;const shown=UI.aux.plan;if(!shown||r.id.slice(0,10)<shown.start||r.id.slice(0,10)>shown.end){const d=new Date(r.id.slice(0,10)+'T12:00:00Z');weekStart=addDays(r.id.slice(0,10),-((d.getUTCDay()+6)%7));}return UI.navigate('week');}});
 // The tabs stand above the fields (only in the dialog this call opened, not in one already open).
 if(d&&d.contains(dishField))d.querySelector('form>.fields')?.before(tabs);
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
 // A note-only meal (eating out) has no dishes: it is marked eaten with no portions and nothing from the pantry.
 const isNote=noteOnly(s);
 const overview=el('aside',{class:'pw-overview','aria-label':'The meal'},first?thumb(first.recipe_id,first.title,'m'):isNote?noteTile('m'):thumb('','','m'),el('div',{},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long'})),mealChip(s.meal),el('h3',{},slotSummary(s)),
  isNote?null:metadata('Planned',servingsText(s)),isNote?null:metadata('At the table',el('span',{},...peopleNodes(s))),
  s.guests.length?metadata('Guests',s.guests.map(g=>g.name+(g.constraints.length?' ('+g.constraints.map(constraintText).join('; ')+')':'')).join(', ')):null,
  isNote?null:metadata('The check',flagged.length?flagged.map(flagText).join('; '):'Right for everyone at the table'),
  s.note?metadata('Note',s.note):null));
 formDialog({before:s,title:status==='cooked'?(isNote?'Mark as eaten':'Mark as cooked'):'Mark as skipped',tool:TOOLS.slotMark,submitLabel:status==='cooked'?(isNote?'Mark eaten':'Mark cooked'):'Mark skipped',
  note:status==='cooked'?(isNote?'A note has no dishes: nothing is taken from the pantry and nothing is left over.':'What is left over becomes available to later meals for a few days.'):'The meal stays in the history as skipped.',
  aside:status==='cooked'?overview:null,onCancel:fromSheet?()=>show('week','week',s.id).catch(UI.error):null,
  fields:status==='cooked'&&!isNote?[...rows.map(r=>r.node),el('label',{class:'pw-checks'},deduct,'Take the ingredients from the pantry')]:[],
  build:()=>status==='skipped'?{id:s.id,status}:isNote?{id:s.id,status,portions:[]}:{id:s.id,status,deduct_pantry:deduct.checked,
   ...(rows.length?{portions:rows.map(r=>({recipe_id:r.d.recipe_id,...(r.made.value!==''?{made:Number(r.made.value)}:{}),...(r.eaten.value!==''?{eaten:Number(r.eaten.value)}:{})}))}:{})},
  after:async r=>{if(!r.short?.length)return;await ensureIngredientNames(r.short);
   const why={not_in_pantry:'not in the pantry',no_conversion:'stored in a unit that cannot be converted',not_enough:'not enough',expired:'past its use-by date'};
   // A success with a note, so it goes in the status line without the error styling.
   const status=document.getElementById('status');if(!status)return;delete status.dataset.error;
   status.textContent='Cooked. Short in the pantry: '+r.short.map(x=>ingredientName(x.ingredient_id)+' '+qty(x.quantity,x.unit)+' ('+(why[x.reason]||words(x.reason))+')').join(', ');}});
}

// ---- Weeks / Days, moving meals, Random, note-only meals, meal-plan rules -------------------------------------
// The planner's own state (page state only): Weeks or Days, and whether the rules page is open. Days reads the seven
// days from weekStart (today when the switch is pressed); the address carries it: #/mealplan?view=days&start=<date>.
// The rules page is #/mealplan/rules, a page of the planner (the drawer keeps Meal Planner as the current view).
let planView='weeks',planRulesOpen=false;
registerView('week',{
 parse(r){planView=r.query.get('view')==='days'?'days':'weeks';planRulesOpen=r.parts[0]==='rules';
  if(planView==='days'){const s=r.query.get('start');weekStart=DAY.test(s||'')?s:null;}
  if(planRulesOpen)focus.week=null;},
 reset(){if(planView==='days')weekStart=null;planView='weeks';planRulesOpen=false;},
 route(q,path){
  if(planRulesOpen){q.delete('week');q.delete('meal');return path+'/rules';}
  if(planView==='days'){q.delete('week');q.set('view','days');if(weekStart)q.set('start',weekStart);}
 },
 routeKey:()=>planView+(planRulesOpen?':rules':''),
 // Days opened from an address without a start begins today; the rules page reads the rules and the organizers
 // their filters name.
 async load(ui,read,aux){
  const got={};
  if(planRulesOpen){
   const [rules,orgs]=await Promise.all([read(TOOLS.rulesList,{}),has(TOOLS.organizersList)?read(TOOLS.organizersList,{}).catch(()=>null):null]);
   got.rules=rules;got.organizers=orgs;
  }else if(planView==='days'&&!weekStart&&aux.today){
   weekStart=aux.today;
   const p=await read(TOOLS.plan,{start:aux.today,end:addDays(aux.today,6)});
   if(p){for(const s of p.slots)for(const d of s.dishes)recipeTitles.set(d.recipe_id,d.title);got.plan={start:aux.today,end:addDays(aux.today,6),today:aux.today,slots:p.slots};}
  }
  return got;
 }
});
registerSetting(30,'Meal Plan Rules','calendar-edit',()=>openRules());
function openRules(){planRulesOpen=true;focus.week=null;sheetDone();if(UI.section==='week')return UI.refresh();return UI.navigate('week');}
function closeRules(){planRulesOpen=false;return UI.refresh();}

// A meal with no dish and a title: Mealie's note entry.
const noteOnly=s=>!!s&&!s.dishes?.length&&!!s.title&&s.state!=='cleared';
const hasMeal=s=>s.dishes.length>0||noteOnly(s);
// In place of a picture a note shows Mealie's note icon, in a tile the size of the picture it replaces.
const noteTile=size=>el('span',{class:'pw-thumb pw-plan-noteic'+(size?' '+size:''),'aria-hidden':'true'},icon('text-box-outline',{size:size==='s'?24:48}));

// Why a meal cannot move, or null: only a planned meal of today or later moves (the App's rules, said before trying).
function moveBlocked(s,today){
 if(s.state==='cooked')return 'This meal was '+(noteOnly(s)?'eaten':'cooked')+'; it stays where it is.';
 if(s.state==='skipped')return 'This meal was skipped; it stays where it is.';
 if(s.state!=='planned')return 'Nothing is planned here to move.';
 if(s.date<today)return 'This meal is in the past; it can no longer move.';
 return null;
}

// The drag handle at the left of a meal (Mealie's drag icon). A mouse drags it onto another day or meal; a finger holds
// it for a moment, then drags; a press without dragging (a click, a tap, Enter or Space) opens Move…, which does the
// same with a date and a meal. A meal that cannot move keeps the handle, greyed, and a press says why.
let dragNow=null;
function dragHandle(s,today){
 if(!has(TOOLS.slotMove)||s.state==='cleared')return null;
 const why=moveBlocked(s,today),label='Move '+s.meal+' on '+dayLabel(s.date,{weekday:'long',day:'numeric',month:'long'});
 const h=el('button',{type:'button',class:'pw-plan-drag','aria-label':label,title:why||'Drag to another day, or press to choose where','aria-disabled':why?'true':null},icon('drag',{size:20}));
 let dragged=false;
 h.addEventListener('click',e=>{e.stopPropagation();if(dragged){dragged=false;return;}
  if(why){UI.error(Object.assign(Error(why),{code:'invalid_state'}));return;}
  if(h.dataset.pwRunning)return;h.dataset.pwRunning='1';Promise.resolve(moveDialog(s)).catch(err=>UI.error(err)).finally(()=>{delete h.dataset.pwRunning;});});
 if(why)return h;
 h.addEventListener('pointerdown',e=>{
  if(e.button>0||dragNow||document.querySelector('dialog[open]'))return;
  const touch=e.pointerType==='touch',x0=e.clientX,y0=e.clientY,wrap=h.closest('[data-slot-wrap]');
  let started=false,timer=null,ghost=null,over=null;
  const mark=t=>{if(over===t)return;over?.classList.remove('pw-plan-over');over=t;over?.classList.add('pw-plan-over');};
  const begin=()=>{started=true;dragged=true;dragNow=s.id;
   const r=wrap.getBoundingClientRect();ghost=wrap.cloneNode(true);ghost.classList.add('pw-plan-ghost');ghost.removeAttribute('data-slot-wrap');
   for(const x of ghost.querySelectorAll('[data-slot-id]'))x.removeAttribute('data-slot-id');
   ghost.style.width=r.width+'px';ghost.style.left=r.left+'px';ghost.style.top=r.top+'px';ghost.dataset.dx=String(x0-r.left);ghost.dataset.dy=String(y0-r.top);
   document.body.append(ghost);wrap.classList.add('pw-plan-dragging');document.body.classList.add('pw-plan-dragmode');};
  const end=()=>{clearTimeout(timer);h.removeEventListener('pointermove',onMove);h.removeEventListener('pointerup',onUp);h.removeEventListener('pointercancel',onCancel);
   ghost?.remove();mark(null);wrap.classList.remove('pw-plan-dragging');document.body.classList.remove('pw-plan-dragmode');dragNow=null;};
  const onMove=ev=>{
   if(!started){const far=Math.hypot(ev.clientX-x0,ev.clientY-y0);if(touch){if(far>10){end();}return;}if(far<6)return;begin();}
   ev.preventDefault();ghost.style.left=(ev.clientX-Number(ghost.dataset.dx))+'px';ghost.style.top=(ev.clientY-Number(ghost.dataset.dy))+'px';
   const t=dropTarget(ev.clientX,ev.clientY,s);mark(t?.node||null);
   // Near the top or bottom edge the page scrolls, so a meal can go to a day further down.
   if(ev.clientY<24)window.scrollBy(0,-16);else if(ev.clientY>window.innerHeight-24)window.scrollBy(0,16);};
  const onUp=ev=>{const was=started,t=was?dropTarget(ev.clientX,ev.clientY,s):null;end();if(was&&t&&t.id!==s.id)dropMeal(s,t.id,wrap).catch(err=>UI.error(err));};
  const onCancel=()=>{if(started)dragged=false;end();};
  try{h.setPointerCapture(e.pointerId);}catch(err){/* the drag still follows the pointer over the handle */}
  h.addEventListener('pointermove',onMove);h.addEventListener('pointerup',onUp);h.addEventListener('pointercancel',onCancel);
  if(touch)timer=setTimeout(()=>{begin();navigator.vibrate?.(20);},400);
 });
 return h;
}
// Where a meal dropped at (x, y) goes: onto a meal, that meal; onto a day elsewhere, the same meal of that day.
function dropTarget(x,y,s){
 const at=document.elementFromPoint(x,y);if(!at)return null;
 const meal=at.closest('[data-slot-wrap]');if(meal&&meal.closest('.pw-day'))return {id:meal.dataset.slotWrap,node:meal};
 const day=at.closest('.pw-day[data-date]');if(day)return {id:day.dataset.date+':'+s.meal,node:day};
 return null;
}
// A drop onto a planned meal asks first (Mealie swaps without asking; here two meals change, so it is said); onto an
// empty or cleared meal the card stands at its new place at once, marked busy, until the App answers. A refusal puts it
// back and shows the App's words.
async function dropMeal(s,to,wrap){
 const target=UI.aux.plan?.slots.find(x=>x.id===to);
 if(target&&target.state==='planned')return swapDialog(s,target);
 const day=document.querySelector('.pw-day[data-date="'+to.slice(0,10)+'"]');
 if(day&&wrap?.isConnected){day.querySelector('.pw-none')?.remove();const acts=day.querySelector('.pw-plan-dayacts');day.insertBefore(wrap,acts);wrap.setAttribute('aria-busy','true');}
 return sendMove(s,to,false);
}
function sendMove(s,to,swap){
 return write(TOOLS.slotMove,{id:s.id,to,...(swap?{swap:true}:{})},{success:r=>movedText(s,to,r.swapped)})
  .then(r=>{focusMeal(to);return r;},()=>rerender().catch(()=>{}));
}
const movedText=(s,to,swapped)=>'Moved '+slotSummary(s)+' to '+slotLabel(to)+(swapped?'; the meal that was there moved to '+slotLabel(s.id):'')+'.';
// After a move the focus is on the moved meal at its new place (its card, drawn again by the read after the write).
function focusMeal(id){restoreFocus({node:null,tag:'BUTTON',name:'',holder:'[data-slot-id="'+window.CSS.escape(id)+'"]'});}
// "Dinner on Fri 13 Nov already has Dal. Swap the two meals?"
function swapDialog(s,target){
 return formDialog({title:'Swap the two meals?',tool:TOOLS.slotMove,submitLabel:'Swap',
  note:cap(target.meal)+' on '+dayLabel(target.date,{weekday:'short',day:'numeric',month:'short'})+' already has '+slotSummary(target)+'. Swap the two meals? '+slotSummary(s)+' goes there and '+slotSummary(target)+' comes to '+slotLabel(s.id)+'.',
  before:{from:s,to:target},build:()=>({id:s.id,to:target.id,swap:true}),after:()=>{announce(movedText(s,target.id,true));focusMeal(target.id);}});
}
// Move…: the same move without dragging (keyboard, touch, the meal's sheet): a date and a meal. A planned meal there is
// said in the form, with Swap the two meals to tick; a past date is stopped before sending.
function moveDialog(s){
 const since=moves,today=UI.aux.today;
 if(sheet)sheet.close();
 const dateBox=dateInput(s.date,{required:true,'aria-label':'Date'}),mealBox=select(MEALS,s.meal,{'aria-label':'Meal'});
 const swapBox=el('input',{type:'checkbox','aria-label':'Swap the two meals'}),swapRow=el('label',{class:'pw-checks',hidden:true},swapBox,'Swap the two meals');
 let swapFor=null;
 const unseen=()=>{swapRow.hidden=true;swapBox.checked=false;swapFor=null;};
 dateBox.addEventListener('change',unseen);mealBox.addEventListener('change',unseen);
 return formDialog({since,title:'Move '+slotSummary(s),tool:TOOLS.slotMove,submitLabel:'Move',
  note:'Now '+dayLabel(s.date,{weekday:'long',day:'numeric',month:'long'})+', '+s.meal+'. Choose the day and the meal it moves to.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'Date',dateBox),el('label',{},'Meal',mealBox)),swapRow],
  build:async()=>{
   const date=dateBox.value;
   if(!date)throw Object.assign(Error('Choose a date.'),{code:'form_check'});
   if(!DAY.test(date))throw Object.assign(Error('The date must be a full date with a four-digit year.'),{code:'form_check'});
   if(today&&date<today)throw Object.assign(Error(dayLabel(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' has passed; a meal can move to today or a later day.'),{code:'past_slot'});
   const to=date+':'+mealBox.value;
   if(to===s.id)throw Object.assign(Error('That is where the meal is now. Choose another day or meal.'),{code:'form_check'});
   const there=(await UI.call(TOOLS.plan,{start:date,end:date})).slots.find(x=>x.id===to);
   if(there?.state==='cooked')throw Object.assign(Error(cap(mealBox.value)+' on '+dayLabel(date)+' was '+(noteOnly(there)?'eaten':'cooked')+'; choose another meal.'),{code:'invalid_state'});
   if(there?.state==='planned'){
    if(swapFor!==to||!swapBox.checked){swapFor=to;swapRow.hidden=false;
     throw Object.assign(Error(cap(mealBox.value)+' on '+dayLabel(date)+' already has '+slotSummary(there)+'. Tick Swap the two meals to exchange them, or choose another meal.'),{code:'conflict'});}
    return {id:s.id,to,swap:true};
   }
   return {id:s.id,to};
  },
  before:{from:s,to:undefined},
  after:r=>{announce(movedText(s,r.id,r.swapped));const d=r.id.slice(0,10),shown=UI.aux.plan;
   if(shown&&(d<shown.start||d>shown.end)){weekStart=planView==='days'?d:weekOf(d,UI.aux.household?.household?.week_start);return UI.refresh().then(()=>focusMeal(r.id));}
   focusMeal(r.id);}});
}

// Random (Mealie's dice under a day): a menu of the four meals. An empty meal gets a recipe the meal-plan rules allow;
// a planned one gets one more dish; a past day, a cooked or skipped meal or one with ten dishes is greyed with the
// reason. The seed is the meal and the number of rows in its history, so a press picks what the App's own random order
// gives for it, and the next press (one more history row) picks again. Every press is a write of its own, in order.
function randomMenu(day,slots,today,long){
 if(day<today)return button(icon('dice-multiple'),()=>{UI.error(Object.assign(Error(dayLabel(day,{weekday:'long',day:'numeric',month:'long'})+' has passed; Random plans today or a later day.'),{code:'past_slot'}));},
  {class:'pw-round pw-plan-random','aria-label':'Random meal on '+long,title:'This day has passed','aria-disabled':'true'});
 const items=()=>MEALS.map(m=>{const s=(UI.aux.plan?.slots||slots).find(x=>x.id===day+':'+m);
  const why=s?.state==='cooked'||s?.state==='skipped'?'This meal was '+s.state:s&&s.dishes.length>=10?'This meal already has ten dishes':null;
  return {label:s?.state==='planned'?(noteOnly(s)?'Add a random dish to '+m+' ('+s.title+')':'Add a random dish to '+m):cap(m),icon:'dice-multiple',disabled:!!why,reason:why,go:()=>{randomMeal(day+':'+m);}};});
 return kebab(items,{label:'Random meal on '+long,iconName:'dice-multiple',cls:'pw-plan-random'});
}
const randomSeed=(id,slot)=>id+'#'+(slot?slot.history.length:0);
function randomMeal(id){
 return write(TOOLS.slotRandom,()=>({id,seed:randomSeed(id,UI.aux.plan?.slots.find(x=>x.id===id))}),
  {success:r=>'Added '+recipeTitle(r.recipe_id)+' to '+slotLabel(id)+(r.rules_applied.length?', as the meal-plan '+(r.rules_applied.length===1?'rule allows':'rules allow'):'')+'.'})
  .then(()=>focusMeal(id),()=>{});
}

// Write targets of the planner: what each write changes, read again and compared when the App answers that the
// household changed since the page read it. A meal's title (a note) counts as part of the meal.
const slotFingerprint=r=>r==null?null:JSON.stringify([r.state,r.dishes.map(d=>[d.kind,d.recipe_id,d.servings_source==='explicit'?d.servings:null,d.leftovers_of,d.portions]),
 r.attendees,r.guests.map(g=>[g.guest_id,g.name,g.constraints]),r.note||null,r.title||null]);
const shownSlot=(id,x)=>{const p=(x||UI.aux||{}).plan;if(!p||slotDate(id)<p.start||slotDate(id)>p.end)return undefined;return p.slots.find(s=>s.id===id)||null;};
async function readSlots(ids){
 const dates=ids.map(slotDate).sort(),first=dates[0],last=dates.at(-1);
 const reads=last<=addDays(first,41)?[await UI.call(TOOLS.plan,{start:first,end:last})]:await Promise.all(dates.map(d=>UI.call(TOOLS.plan,{start:d,end:d})));
 const slots=reads.flatMap(r=>r.slots);
 return {version:reads.at(-1).version,records:ids.map(id=>slots.find(s=>s.id===id)||null)};
}
function slotChangeText(a,before,now,id=a.id){
 const at=slotLabel(id);
 if(!before)return at+' was planned elsewhere while this was open ('+slotSummary(now)+')';
 if(!now)return at+' was removed from the plan elsewhere while this was open';
 if(before.state!==now.state)return at+' was '+(now.state==='cleared'||!hasMeal(now)?'cleared':'marked '+now.state)+' elsewhere while this was open';
 const what=[],dish=x=>JSON.stringify(x.dishes.map(d=>[d.kind,d.recipe_id,d.leftovers_of]));
 if(dish(before)!==dish(now))what.push((now.dishes.length?'the dishes are now '+slotSummary(now):'the dishes were removed'));
 else if(JSON.stringify(before.dishes.map(d=>[d.servings_source==='explicit'?d.servings:null,d.portions]))!==JSON.stringify(now.dishes.map(d=>[d.servings_source==='explicit'?d.servings:null,d.portions])))what.push('the servings are now '+servingsText(now));
 if(JSON.stringify(before.attendees)!==JSON.stringify(now.attendees))what.push('who eats is now '+(now.attendees.map(memberName).join(', ')||'nobody from the household'));
 if(JSON.stringify(before.guests.map(g=>[g.guest_id,g.name,g.constraints]))!==JSON.stringify(now.guests.map(g=>[g.guest_id,g.name,g.constraints])))what.push(now.guests.length?'the guests are now '+now.guests.map(g=>g.name).join(', '):'the guests were removed');
 if((before.note||null)!==(now.note||null))what.push(now.note?'the note now reads \u201c'+now.note+'\u201d':'the note was removed');
 if((before.title||null)!==(now.title||null))what.push(now.title?'its title is now \u201c'+now.title+'\u201d':'its title was removed');
 return at+' was changed elsewhere while this was open ('+(what.join('; ')||'now '+slotSummary(now))+')';
}
for(const tool of [TOOLS.slotSet,TOOLS.slotMark,TOOLS.slotRandom])registerWriteTarget(tool,{
 record:(a,x)=>shownSlot(a.id,x),
 read:async a=>{const r=await readSlots([a.id]);return {version:r.version,record:r.records[0]};},
 fingerprint:slotFingerprint,changeText:(a,b,n)=>slotChangeText(a,b,n)});
// A move changes two meals: the one that moves and the one it goes to.
registerWriteTarget(TOOLS.slotMove,{
 record:(a,x)=>{const from=shownSlot(a.id,x),to=shownSlot(a.to,x);return from===undefined||to===undefined?undefined:{from,to};},
 read:async a=>{const r=await readSlots([a.id,a.to]);return {version:r.version,record:{from:r.records[0],to:r.records[1]}};},
 fingerprint:r=>JSON.stringify([slotFingerprint(r.from),r.to===undefined?'?':slotFingerprint(r.to)]),
 changeText:(a,b,n)=>slotFingerprint(b.from)!==slotFingerprint(n.from)?slotChangeText(a,b.from,n.from,a.id):b.to===undefined?null:slotChangeText(a,b.to,n.to,a.to)});
for(const tool of [TOOLS.rulesSet,TOOLS.rulesRemove])registerWriteTarget(tool,{
 record:(a,x)=>!a.id?undefined:x.rules?(x.rules.rules.find(r=>r.id===a.id)||null):undefined,
 read:async a=>{const r=await UI.call(TOOLS.rulesList,{});return {version:r.version,record:a.id?r.rules.find(x=>x.id===a.id)||null:null};},
 fingerprint:r=>JSON.stringify([r.day,r.meal,r.filter]),
 changeText:(a,b,n)=>'The rule '+ruleTitle(b)+(!n?' was removed elsewhere while this was open':ruleTitle(b)!==ruleTitle(n)?' was changed elsewhere while this was open (now '+ruleTitle(n)+')':' was given a different filter elsewhere while this was open (now '+ruleFilterText(n.filter)+')')});

// ---- Meal Plan Rules (#/mealplan/rules) ----
// Mealie's page: a drawing (here the rule icon), the title and what rules do; a New Rule card (Day, Meal, filter rows
// "Categories / Tags / Tools — is one of / is all of — values", Add Field, Create); then the household's rules as
// outlined cards with Edit and Delete. A rule's filter is the cookbook filter of the App (categories, tags, tools).
const RULE_KINDS=[['categories','Categories','category_ids','require_all_categories','category'],['tags','Tags','tag_ids','require_all_tags','tag'],['tools','Tools','tool_ids','require_all_tools','tool']];
const WEEKDAY_NAMES=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const planOrgName=(kind,id)=>{const list=UI.aux.organizers?.[kind]||[];return list.find(o=>o.id===id)?.name||'an organizer no longer in the household';};
function ruleTitle(r){
 if(!r)return '';
 return (r.day==='any'?'every day':'on '+cap(r.day)+'s')+', '+(r.meal==='any'?'every meal':r.meal);
}
function ruleFilterText(f){
 const parts=RULE_KINDS.filter(([k,,ids])=>f[ids]?.length).map(([k,label,ids,all])=>label+' '+(f[all]?'is all of':'is one of')+' '+f[ids].map(id=>planOrgName(k,id)).join(', '));
 if(f.query)parts.push('Title or text contains “'+f.query+'”');
 if(f.favourites_of)parts.push('Favourites of '+memberName(f.favourites_of));
 return parts.length?parts.join(' · '):'Any recipe';
}
// The rule form, used by New Rule (on the page) and Edit (a dialog): fields() and read() (the tool's arguments).
function ruleForm(rule){
 const day=select([['any','Any'],...WEEKDAY_NAMES.map(d=>[d,cap(d)])],rule?.day||'any',{'aria-label':'Rule day'});
 const meal=select([['any','Any'],...MEALS.map(m=>[m,cap(m)])],rule?.meal||'any',{'aria-label':'Meal type'});
 const rows=el('div',{class:'pw-plan-frows'});
 const summary=el('p',{class:'pw-plan-rsum'});
 const sync=()=>{summary.textContent='This rule will apply to '+(day.value==='any'?'all days':cap(day.value)+'s')+' for '+(meal.value==='any'?'all meal types':meal.value)+'.';};
 day.addEventListener('change',sync);meal.addEventListener('change',sync);sync();
 const addRow=(kind='categories',ids=[],all=false)=>{
  const k=select(RULE_KINDS.map(([v,l])=>[v,l]),kind,{'aria-label':'Field'}),op=select([['any','is one of'],['all','is all of']],all?'all':'any',{'aria-label':'Operator'});
  const chosen=[...ids],chips=el('div',{class:'pw-pchips'}),pick=el('select',{'aria-label':'Value'});
  const fill=()=>{const list=UI.aux.organizers?.[k.value]||[];pick.replaceChildren(el('option',{value:''},list.length?'Add…':'None in the household'),...list.filter(o=>!chosen.includes(o.id)).map(o=>el('option',{value:o.id},o.name)));};
  const draw=()=>{chips.replaceChildren(...chosen.map((id,i)=>el('span',{class:'pw-chip'},planOrgName(k.value,id),button(icon('close',{size:16}),()=>{chosen.splice(i,1);draw();},{'aria-label':'Remove '+planOrgName(k.value,id)}))));fill();};
  k.addEventListener('change',()=>{chosen.length=0;draw();});
  pick.addEventListener('change',()=>{if(pick.value&&!chosen.includes(pick.value))chosen.push(pick.value);draw();});
  const row=el('div',{class:'pw-plan-frow','data-filter-row':''},el('span',{class:'pw-plan-fdrag','aria-hidden':'true'},icon('drag',{size:20})),k,op,el('div',{class:'pw-plan-fvals'},chips,pick),
   button(icon('delete'),()=>row.remove(),{class:'pw-round','aria-label':'Remove this field',title:'Remove this field'}));
  row.read=()=>({kind:k.value,ids:[...chosen],all:op.value==='all'});
  draw();rows.append(row);
 };
 const f=rule?.filter||{};
 for(const [k,,ids,all] of RULE_KINDS)if(f[ids]?.length)addRow(k,f[ids],!!f[all]);
 if(!rows.children.length&&!rule)addRow();
 const addField=button(el('span',{class:'pw-plan-addf'},icon('plus',{size:20}),'Add Field'),()=>addRow(),{class:'pw-btn pw-plan-addfield'});
 const read=()=>{
  const filter={};
  // Fields the page does not edit (a title query, someone's favourites) stay as they were.
  if(f.query)filter.query=f.query;if(f.favourites_of)filter.favourites_of=f.favourites_of;
  const seen=new Set();
  for(const r of [...rows.querySelectorAll('[data-filter-row]')].map(x=>x.read())){
   const [,label,ids,all]=RULE_KINDS.find(x=>x[0]===r.kind);
   if(!r.ids.length)throw Object.assign(Error('Choose at least one value for '+label+', or remove that field.'),{code:'form_check'});
   if(seen.has(r.kind))throw Object.assign(Error(label+' is given twice; use one field per kind.'),{code:'form_check'});
   seen.add(r.kind);filter[ids]=r.ids;filter[all]=r.all;
  }
  return {...(rule?{id:rule.id}:{}),day:day.value,meal:meal.value,filter};
 };
 return {fields:[el('div',{class:'pw-inline pw-plan-rday'},el('label',{},'Rule Day',day),el('label',{},'Meal Type',meal)),rows,el('div',{class:'pw-plan-faddrow'},addField),summary],read};
}
function rulesView(ui){
 const got=ui.aux.rules,pane=el('div',{class:'pw-pane pw-plan-rules'});
 pane.append(el('div',{class:'pw-plan-rback'},button(el('span',{class:'pw-plan-addf'},icon('chevron-left',{size:20}),'Meal Planner'),()=>closeRules(),{class:'pw-btn plain pw-back'})));
 pane.append(el('header',{class:'pw-title'},el('span',{class:'disc','aria-hidden':'true'},icon('calendar-edit',{size:44})),el('h2',{},'Meal Plan Rules'),
  el('p',{},'Rules decide which recipes Random picks from when it plans a meal. A rule applies to one day of the week or to every day, and to one meal or to every meal; when several rules apply to a meal, the recipe must match all of them.')));
 if(!got){pane.append(el('div',{class:'empty'},el('h3',{},'The rules are not available'),el('p',{},'This account cannot read the meal-plan rules.')));return pane;}
 if(has(TOOLS.rulesSet)){
  const form=ruleForm(null),error=el('p',{role:'alert',class:'form-error'});
  const create=button(el('span',{class:'pw-plan-addf'},icon('plus',{size:20}),'Create'),async()=>{
   error.textContent='';delete error.dataset.code;
   let args;try{args=form.read();const p=schemaProblem(schemas.get(TOOLS.rulesSet),args);if(p)throw Object.assign(Error(p),{code:'form_check'});}
   catch(e){error.textContent=e.message;error.dataset.code=e.code||'form_check';return;}
   create.setAttribute('aria-busy','true');create.querySelector('.pw-plan-addf').lastChild.textContent='Saving…';
   try{const r=await write(TOOLS.rulesSet,args,{silent:true,before:null});announce('Saved: the rule '+ruleTitle(args)+'.');focusRule(r.id);}
   catch(e){error.textContent=e.message;error.dataset.code=e.code||'request_failed';}
   finally{if(create.isConnected){create.removeAttribute('aria-busy');create.querySelector('.pw-plan-addf').lastChild.textContent='Create';}}
  },{class:'primary pw-plan-create'});
  pane.append(el('section',{class:'pw-outlined pw-plan-newrule','aria-label':'New Rule'},el('h3',{},'New Rule'),
   el('p',{class:'muted'},'A rule can hold for one day of the week and one meal, or for Any day or meal; its fields say which recipes Random may choose.'),
   ...form.fields,error,el('div',{class:'pw-plan-ract'},create)));
 }
 pane.append(el('h3',{class:'pw-plan-rhead'},'Recipe Rules'));
 const list=el('div',{class:'pw-plan-rlist'});
 for(const r of got.rules){
  list.append(el('article',{class:'pw-outlined pw-plan-rule','data-record-id':r.id},
   el('div',{class:'pw-plan-rtop'},el('h4',{},cap(r.day==='any'?'Any day':r.day)+' · '+cap(r.meal==='any'?'Any meal':r.meal)),
    has(TOOLS.rulesSet)?button(icon('square-edit-outline'),()=>editRule(r),{class:'pw-round','aria-label':'Edit the rule '+ruleTitle(r),title:'Edit'}):null,
    has(TOOLS.rulesRemove)?button(icon('delete'),()=>confirmDialog('Delete the rule '+ruleTitle(r)+'?',TOOLS.rulesRemove,{id:r.id},'Random no longer follows it.',null,'Delete'),{class:'pw-round','aria-label':'Delete the rule '+ruleTitle(r),title:'Delete'}):null),
   el('p',{},ruleFilterText(r.filter))));
 }
 if(!got.rules.length)list.append(el('p',{class:'muted'},'No rules yet: Random chooses from every recipe in the box.'));
 pane.append(list);
 return pane;
}
function editRule(r){
 const form=ruleForm(r);
 return formDialog({title:'Edit the rule '+ruleTitle(r),tool:TOOLS.rulesSet,submitLabel:'Save rule',fields:form.fields,build:()=>form.read(),before:r,after:()=>focusRule(r.id)});
}
function focusRule(id){restoreFocus({node:null,tag:'BUTTON',name:'',holder:'[data-record-id="'+window.CSS.escape(id)+'"]'});}

// Layout of the planner's additions (class prefix pw-plan-).
addCss(`
body[data-app=platewright] .pw-plantop .nav{display:inline-grid;place-items:center}
body[data-app=platewright] .pw-plantop h3.pw-plan-range{gap:8px}
body[data-app=platewright] .pw-plan-seg{display:inline-flex;height:40px;border:1px solid #e0e0e0;border-radius:4px;overflow:hidden;margin-left:16px}
body[data-app=platewright] .pw-plan-segbtn{border:0;border-radius:0;padding:0 16px;background:#fff;color:#212121;font-size:15px;min-width:76px}
body[data-app=platewright] .pw-plan-segbtn+.pw-plan-segbtn{border-left:1px solid #e0e0e0}
body[data-app=platewright] .pw-plan-segbtn[aria-pressed=true]{background:var(--soft);color:var(--accent)}
body[data-app=platewright] .pw-jump .pw-icon{color:#616161}
body[data-app=platewright] .pw-plan-cardrow{display:flex;align-items:stretch;gap:4px}
body[data-app=platewright] .pw-plan-cardrow>.pw-slot{flex:1;min-width:0}
body[data-app=platewright] .pw-plan-cardrow .pw-slot .txt :is(strong,small){word-break:keep-all}
body[data-app=platewright] .pw-plan-drag{flex:none;display:grid;place-items:center;width:28px;padding:0;border:0;border-radius:4px;background:transparent;color:#757575;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
body[data-app=platewright] .pw-plan-drag:hover{background:#0000000a}
body[data-app=platewright] .pw-plan-drag[aria-disabled=true]{color:#d0d0d0;cursor:not-allowed}
body[data-app=platewright].pw-plan-dragmode,body[data-app=platewright].pw-plan-dragmode *{cursor:grabbing!important;user-select:none}
body[data-app=platewright] .pw-plan-ghost{position:fixed;z-index:60;pointer-events:none;opacity:.85;background:#fff;box-shadow:0 8px 10px 1px #00000024,0 3px 14px 2px #0000001f;border-radius:4px}
body[data-app=platewright] .pw-plan-dragging{opacity:.35}
body[data-app=platewright] .pw-plan-over{outline:2px dashed var(--accent);outline-offset:4px;border-radius:4px}
body[data-app=platewright] [data-slot-wrap][aria-busy=true]{opacity:.6}
body[data-app=platewright] .pw-plan-dayacts{display:flex;justify-content:flex-end;gap:8px;padding:8px 0 0}
body[data-app=platewright] .pw-plan-dayacts .pw-round{color:#616161}
body[data-app=platewright] .pw-plan-dayacts .pw-round[aria-disabled=true]{color:#c4c4c4;cursor:not-allowed}
body[data-app=platewright] .pw-plan-dayacts .pw-kmenu{right:0}
body[data-app=platewright] .pw-plan-noteic{display:grid;place-items:center;background:var(--soft);color:var(--accent)}
body[data-app=platewright] .pw-plan-noteic.s{width:40px;height:40px;border-radius:4px}
body[data-app=platewright] .pw-slot.pw-plan-note .txt strong{font-weight:500}
body[data-app=platewright] .pw-plan-notetext{white-space:pre-line}
body[data-app=platewright] .pw-plan-tabs{display:grid;grid-template-columns:1fr 1fr;margin:16px 20px 0;border:1px solid #e0e0e0;border-radius:4px;overflow:hidden}
body[data-app=platewright] .pw-plan-tab{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;border:0;border-radius:0;background:#fff;color:#424242;font-size:15px}
body[data-app=platewright] .pw-plan-tab+.pw-plan-tab{border-left:1px solid #e0e0e0}
body[data-app=platewright] .pw-plan-tab[aria-selected=true]{background:var(--soft);color:var(--accent)}
body[data-app=platewright] .pw-plan-why{margin:8px 0 0}
body[data-app=platewright] .pw-plan-rules{max-width:1000px;margin:0 auto}
body[data-app=platewright] .pw-plan-rback{margin-bottom:4px}
body[data-app=platewright] .pw-plan-addf{display:inline-flex;align-items:center;gap:6px}
body[data-app=platewright] .pw-plan-rday{display:grid;grid-template-columns:1fr 1fr;gap:12px}
body[data-app=platewright] .pw-plan-rday select{width:100%}
body[data-app=platewright] .pw-plan-frows{display:grid;gap:8px;margin:16px 0 8px}
body[data-app=platewright] .pw-plan-frow{display:grid;grid-template-columns:28px 160px 130px minmax(0,1fr) 40px;gap:12px;align-items:center}
body[data-app=platewright] .pw-plan-fdrag{color:#9e9e9e}
body[data-app=platewright] .pw-plan-fvals{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
body[data-app=platewright] .pw-plan-fvals select{min-width:140px;flex:1}
body[data-app=platewright] .pw-plan-faddrow,body[data-app=platewright] .pw-plan-ract{display:flex;justify-content:flex-end}
body[data-app=platewright] .pw-plan-rsum{font-size:14px;color:#424242;margin:12px 0 4px}
body[data-app=platewright] .pw-plan-rhead{font-size:22px;font-weight:400;margin:28px 0 8px;padding-bottom:8px;border-bottom:1px solid #e0e0e0}
body[data-app=platewright] .pw-plan-rtop{display:flex;align-items:center;gap:4px}
body[data-app=platewright] .pw-plan-rtop h4{margin:0 auto 0 0;font-size:17px;font-weight:500}
body[data-app=platewright] .pw-plan-rule p{margin:4px 0 0;color:#424242}
@media(max-width:700px){
 body[data-app=platewright] .pw-plantop{gap:6px}
 body[data-app=platewright] .pw-plan-seg{order:5;margin-left:0}
 body[data-app=platewright] .pw-plantop>.pw-btn.plain{order:6}
 body[data-app=platewright] .pw-plantop>.pw-jump{order:7}
 body[data-app=platewright] .pw-plantop>.grow{order:8}
 body[data-app=platewright] .pw-plantop>.pw-plan-menu{order:9}
 body[data-app=platewright] .pw-plan-golabel{display:none}
 body[data-app=platewright] .pw-plan-tabs{margin:12px 16px 0}
 body[data-app=platewright] .pw-plan-rday{grid-template-columns:1fr}
 body[data-app=platewright] .pw-plan-frow{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 40px}
 body[data-app=platewright] .pw-plan-fdrag{display:none}
 body[data-app=platewright] .pw-plan-fvals{grid-column:1/-1;grid-row:2}
}
`);

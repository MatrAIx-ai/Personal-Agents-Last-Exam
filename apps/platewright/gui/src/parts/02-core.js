
// ---- Small helpers --------------------------------------------------------------------------------
let UI=null,schemas=new Map(),weekStart=null,activityDays=45;
// Page state only (what is open or chosen on screen); no business data is kept between reads.
let keepRecipe,reselecting=null,recipeOpen=false,pastOpen=false,basketOpen=false,savedScroll=0,activityWho='',activityKind='',shopOpen=false,routeEdit=false;
// The recipe box loads its cards a page at a time, as Mealie's recipe home does (32 a page, recipes.search offset / next_offset).
const PAGE=32;
let recipeMore={items:[],next:null,loading:false};
const focus={week:null,shopping:null,pantry:null,household:null};
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const dayLabel=(d,o={weekday:'short',day:'numeric',month:'short'})=>new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',...o}).format(new Date(d+'T12:00:00Z')).replace(/,/g,'');
// Times are shown as the household recorded them (the wall clock in their UTC offset), not in the browser's zone.
const time=at=>at?dayLabel(at.slice(0,10),{day:'numeric',month:'short',year:'numeric'})+', '+at.slice(11,16):'—';
const words=s=>String(s??'').replace(/_/g,' ');
const cap=s=>words(s).replace(/^./,c=>c.toUpperCase());
const qty=(q,u)=>q==null?'':(Math.round(q*100)/100)+(u==='each'?'':' '+words(u));
// Dates and meals are always shown the same way: "20 Nov 2026", "Sat 14 Nov dinner".
const fullDate=d=>d?dayLabel(d.slice(0,10),{day:'numeric',month:'short',year:'numeric'}):'';
const slotLabel=id=>dayLabel(String(id).slice(0,10))+' '+String(id).slice(11);
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const daysLeft=n=>n===0?'last day':n===1?'1 day left':n+' days left';
// Names for what the tools refer to by ID. The ingredient table cannot change during a run (no tool or
// event edits it), so it is read once per page load. Recipe titles come from every read that carries
// them and are read again only when a shown record names a recipe the page has not seen.
const ingredientNames=new Map(),recipeTitles=new Map();
// Ingredients with no published nutrition values (nutrition_per_100g null): their recipes' nutrition is unknown.
const ingredientsWithoutValues=new Set();
const ingredientName=id=>ingredientNames.get(id)||'an ingredient';
const recipeTitle=id=>recipeTitles.get(id)||'a recipe';
const learnTitles=rows=>{for(const r of rows||[])if(r?.id&&r.title&&('revision' in r||'variant_of' in r))recipeTitles.set(r.id,r.title);};
const has=name=>!!UI&&UI.has(name);
const enumOf=(tool,...path)=>{let s=schemas.get(tool);for(const k of path)s=s&&(k==='[]'?s.items:(s.properties||{})[k]);return s?.enum||s?.items?.enum||[];};
// Member names cannot change through any tool or event, so they are kept from the last household read.
const memberNames=new Map();
const learnMembers=members=>{for(const m of members||[]){memberNames.set(m.person_id,m.display_name);if(m.account_holder){holderName=m.display_name;holderId=m.person_id;}}};
// The household's name cannot change through any tool either; it is kept from the last full household read.
let holderName=null,holderId=null,householdName=null;
const learnHousehold=h=>{if(h?.household?.name)householdName=h.household.name;learnMembers(h?.members);};
// The status line is shown only as a banner after a write or for an error; the routine lines the shared
// client writes after every read ("All changes saved", "Connecting…") are not shown.
const QUIET=['All changes saved','Connecting…',''];
function watchStatus(){
 const s=document.querySelector('#status');if(!s||s.dataset.pwWatched)return;s.dataset.pwWatched='1';
 const sync=()=>s.classList.toggle('pw-show',!s.dataset.error&&!QUIET.includes(s.textContent));
 new MutationObserver(sync).observe(s,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});sync();
}
const announce=text=>{const s=document.getElementById('status');if(s){delete s.dataset.error;s.textContent=text;}};
const memberName=id=>memberNames.get(id)||'A household member';
// A button whose action is still running (an opener reading what its dialog shows, a view being read) ignores
// further presses, so a double click or a double tap opens one dialog and runs one action. A write that
// must count every press (the servings steps, the ticks) returns at once and queues its write instead.
const button=(label,onclick,extra={})=>{const b=el('button',{type:'button',onclick:e=>{e.stopPropagation();if(b.dataset.pwRunning)return;
 let r;try{r=onclick(e);}catch(err){UI.error(err);return;}
 if(r&&typeof r.then==='function'){b.dataset.pwRunning='1';r.catch(err=>UI.error(err)).finally(()=>{delete b.dataset.pwRunning;});}},...extra},label);return b;};
// Opening a dialog after a read: the person may have moved on meanwhile (another view, another address). Every
// move adds one to the generation; an opener that started in an earlier generation does not open.
let moves=0;
const moved=since=>since!==moves;

// ---- Writes -------------------------------------------------------------------------------------------------
// Every write of the page goes through write(): one at a time, in the order the person pressed (a press made
// while another write runs waits for it, none is lost), with "Saving…" in the status line while it runs. An
// error stays on screen until the last queued write is done: a later success never replaces it.
// A refusal for a stale version means the household changed after this page last read it, often in something
// the write does not touch (another member's need, the pantry while a meal is planned). The page then reads
// the record the write changes: if it is as the page showed it, the write is sent again with the version of
// that read; if it changed, nothing is saved and the message says what changed (a form keeps what was typed).
let writeQueue=Promise.resolve(),writesWaiting=0,batchError=null;
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
function write(tool,args,{before,success,silent,settle,stay}={}){
 if(!writesWaiting)batchError=null;
 writesWaiting++;
 let settled=false;const done=()=>{if(!settled){settled=true;settle?.();}};
 const job=writeQueue.then(async()=>{
  if(!batchError)announce('Saving…');
  try{
   const a=typeof args==='function'?args():args;
   if(a==null){done();if(!batchError&&writesWaiting===1)announce('All changes saved');return null;}
   const b=before===undefined?pageRecord(tool,a):typeof before==='function'?before():before;
   const result=await sendWrite(tool,a,b,done,stay);
   // While later writes wait, the status line keeps "Saving…" (a person, and a check, sees the page is not done);
   // the success words of the last write follow.
   if(batchError)UI.error(batchError);else if(writesWaiting>1)announce('Saving…');else if(success)announce(typeof success==='function'?success(result):success);
   return result;
  }catch(e){done();if(!silent){batchError=e;UI.error(e);}else if(batchError)UI.error(batchError);else announce('');throw e;}
  finally{writesWaiting--;}
 });
 writeQueue=job.catch(()=>{});
 return job;
}
async function sendWrite(tool,args,before,sent,stay){
 let result=null;
 try{result=await UI.perform(tool,args,{refreshAfter:false});}
 catch(e){
  if(e.code!=='stale_version')throw e;
  for(let i=0;i<3&&!result;i++){
   const now=await readTarget(tool,args);
   const change=changeText(tool,args,before,now.record);
   // The page then reads again, so what it shows (and the next form) is the record as it is now and a second attempt
   // can save; an open form keeps what was typed.
   if(change){keepRecipe=UI.selected?.id;try{await UI.refresh(UI.selected?.id);}catch(_){}finally{keepRecipe=undefined;}
    while(reselecting){const r=reselecting;reselecting=null;await r;}
    throw Object.assign(Error(change+', so nothing was saved.'),{code:'stale_version'});}
   try{result=await UI.call(tool,{...clone(args),expected_version:now.version,request_id:'web-'+crypto.randomUUID()});}
   catch(e2){if(e2.code!=='stale_version')throw e2;}
  }
  if(!result)throw Object.assign(Error('Other changes kept arriving, so nothing was saved. Try again in a moment.'),{code:'stale_version'});
 }
 sent?.();
 const want=stay||afterWrite(result.id);
 keepRecipe=want;
 try{await UI.refresh(want);}finally{keepRecipe=undefined;}
 if(reselecting&&!batchError)announce('Saving…');
 // The open recipe selected again after the read (90-mount renderList) is drawn before the write counts as done, so
 // the caller puts the focus back into the page that stays.
 while(reselecting){const r=reselecting;reselecting=null;await r;}
 return result;
}
// The record the page shows after a write (write(...,{stay:id}) names it: the recipe page and its editor stay on their
// recipe whatever the write returns). Otherwise: a write returns the ID of the record it made or changed. The page moves
// to that record only when the write made a new record of the kind the open view lists (a new recipe or variant on the
// recipe pages); otherwise it stays on the record it was on: a comment, a timeline entry, a shopping line or a meal
// written from the recipe page, or a rating of another recipe's card, never moves it. The kind is the ID's prefix
// (`rec-`, `cmt-`, `li-`, a date for a meal).
const idKind=id=>String(id||'').split(/[-:]/)[0];
function afterWrite(id){
 const here=UI.selected?.id;
 if(!id||!here||id===here)return id||here;
 return idKind(id)===idKind(here)&&!UI.records.some(r=>r.id===id)?id:here;
}
// The record a write changes, as the page last showed it: undefined when the page did not show it (then only
// the App's own rules decide), null when the page showed there was none.
const slotDate=id=>String(id||'').slice(0,10);
function pageRecord(tool,a){
 const x=UI.aux||{};
 {const w=WRITE_TARGETS.get(tool);if(w)return w.record?w.record(a,x):undefined;}
 if(tool===TOOLS.update||tool===TOOLS.variant)return UI.selected?.id===a.id?UI.selected:undefined;
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark){const p=x.plan;if(!p||slotDate(a.id)<p.start||slotDate(a.id)>p.end)return undefined;return p.slots.find(s=>s.id===a.id)||null;}
 if(tool===TOOLS.pantrySet)return x.pantry?x.pantry.items.find(i=>i.ingredient_id===a.id)||null:undefined;
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove){if(!a.id)return undefined;const l=x.shopping?.list;return l?l.lines.find(i=>i.id===a.id)||null:undefined;}
 if(tool===TOOLS.constraintSet||tool===TOOLS.constraintRemove){const cid=tool===TOOLS.constraintSet?a.constraint?.id:a.constraint_id;if(!cid)return undefined;
  const m=(x.household?.members||[]).find(p=>p.person_id===a.id);return m?m.constraints.find(c=>c.id===cid)||null:undefined;}
 return undefined;
}
// Reads that record now, with the version of the read.
async function readTarget(tool,a){
 {const w=WRITE_TARGETS.get(tool);if(w?.read)return w.read(a);}
 if(tool===TOOLS.update||tool===TOOLS.variant){const r=await UI.call(TOOLS.recipe,{id:a.id});return {version:r.version,record:r.recipe};}
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark){const d=slotDate(a.id),r=await UI.call(TOOLS.plan,{start:d,end:d});return {version:r.version,record:r.slots.find(s=>s.id===a.id)||null};}
 if(tool===TOOLS.pantrySet){const r=await UI.call(TOOLS.pantry,{include_out:true});return {version:r.version,record:r.items.find(i=>i.ingredient_id===a.id)||null};}
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove||tool===TOOLS.generate){const r=await UI.call(TOOLS.shopping,{});return {version:r.version,record:a.id?r.list?.lines.find(l=>l.id===a.id)||null:null};}
 const r=await UI.call(TOOLS.household,{});
 const cid=tool===TOOLS.constraintSet?a.constraint?.id:tool===TOOLS.constraintRemove?a.constraint_id:null;
 return {version:r.version,record:cid?(r.members.find(m=>m.person_id===a.id)?.constraints.find(c=>c.id===cid)||null):null};
}
// What of a record a write depends on: a dish's servings only when they were set for the meal (the others follow
// who is eating), a line's amount only when it was typed by hand, a need without its history.
function fingerprint(tool,r){
 if(r==null)return null;
 {const w=WRITE_TARGETS.get(tool);if(w?.fingerprint)return w.fingerprint(r);}
 if(tool===TOOLS.update)return JSON.stringify([r.revision,r.state]);
 // A variant copies the ingredients and servings; a change elsewhere to the description or steps does not stop it.
 if(tool===TOOLS.variant)return JSON.stringify([r.state,r.servings,r.lines]);
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark)return JSON.stringify([r.state,r.dishes.map(d=>[d.kind,d.recipe_id,d.servings_source==='explicit'?d.servings:null,d.leftovers_of,d.portions]),
  r.attendees,r.guests.map(g=>[g.guest_id,g.name,g.constraints]),r.note||null]);
 if(tool===TOOLS.pantrySet)return JSON.stringify([r.state,r.quantity,r.unit,r.use_by||null]);
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove)return JSON.stringify([r.state,r.kind==='manual'?[r.text,r.ingredient_id,r.quantity,r.unit]:null]);
 const {history,...rest}=r;return JSON.stringify(rest);
}
// The words for what changed, or null when the write may go ahead.
function changeText(tool,a,before,now){
 if(before===undefined||fingerprint(tool,before)===fingerprint(tool,now))return null;
 {const w=WRITE_TARGETS.get(tool);if(w?.changeText)return w.changeText(a,before,now);}
 if(tool===TOOLS.update||tool===TOOLS.variant)return recipeChangeText(before,now);
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark)return slotChangeText(a,before,now);
 if(tool===TOOLS.pantrySet){const name=(now||before).name;
  if(!before)return name+' was added to the pantry elsewhere while this was open ('+qty(now.quantity,now.unit)+')';
  if(now.state==='out'&&before.state!=='out')return name+' was marked used up elsewhere while this was open';
  return name+'\u2019s stock was changed elsewhere while this was open (now '+(now.state==='out'?'none left':qty(now.quantity,now.unit))+(now.use_by?', use by '+fullDate(now.use_by):'')+')';}
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove){const name=before.name||before.text;
  if(!now)return name+' was removed from the list elsewhere while this was open';
  if(before.state!==now.state)return name+' was '+({ticked:'ticked',needed:'put back on the list',excluded:'left off the list'}[now.state]||words(now.state))+' elsewhere while this was open';
  return name+' was changed elsewhere while this was open (now '+qty(now.quantity,now.unit)+')';}
 const who=memberName(a.id),what=constraintText(before).replace(/^./,x=>x.toLowerCase());
 if(!now)return who+'\u2019s need ('+what+') was removed elsewhere while this was open';
 if(now.ended_at&&!before.ended_at)return who+'\u2019s need ('+what+') was ended elsewhere while this was open';
 const parts=[];
 if(constraintText(before)!==constraintText(now))parts.push('it is now: '+constraintText(now).replace(/^./,x=>x.toLowerCase()));
 if((before.effective_from||null)!==(now.effective_from||null))parts.push(now.effective_from?'it now starts on '+fullDate(now.effective_from):'it no longer has a start date');
 if((before.expires_on||null)!==(now.expires_on||null))parts.push(now.expires_on?'it now ends on '+fullDate(now.expires_on):'it no longer has an end date');
 if((before.note||'')!==(now.note||''))parts.push(now.note?'its note now reads \u201c'+now.note+'\u201d':'its note was removed');
 return who+'\u2019s need ('+what+') was changed elsewhere while this was open'+(parts.length?' ('+parts.join('; ')+')':'');
}
// What changed in a recipe, named field by field (the title, the description, the ingredients, ...), never by revision.
const RECIPE_FIELDS=[['title','title'],['description','description'],['servings','servings'],['yield_text','yield'],['lines','ingredients'],
 ['steps','steps'],['method_tags','methods'],['tags','tags'],['active_minutes','active time'],['total_minutes','total time'],['original_url','original URL'],
 ['category_ids','categories'],['tag_ids','tags'],['tool_ids','tools'],['image','photo']];
function recipeFieldsChanged(before,now){
 const out=[];
 for(const [k,label] of RECIPE_FIELDS){const a=k==='image'?before.image?.sha256:before[k],b=k==='image'?now.image?.sha256:now[k];
  if(a===undefined&&b===undefined)continue;
  if(JSON.stringify(a??null)!==JSON.stringify(b??null)&&!out.includes(label))out.push(label);}
 return out;
}
const listWords=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
function recipeChangeText(before,now){
 const name=before.title||now.title;
 if(before.state!==now.state)return name+' was '+(now.state==='archived'?'archived':'restored')+' elsewhere while this was open';
 const fields=recipeFieldsChanged(before,now);
 if(fields.includes('title')&&fields.length===1)return name+' was renamed to \u201c'+now.title+'\u201d elsewhere while this was open';
 if(!fields.length)return name+' was changed elsewhere while this was open';
 return 'The '+listWords(fields)+' of '+name+(fields.length>1?' were':' was')+' changed elsewhere while this was open';
}
const rerender=()=>UI.navigate(UI.section);
const show=(section,key,id)=>{if(PAGE_KEYS[section]&&section===UI.section&&document.body.dataset.pwDetail!=='open'){listScroll=window.scrollY;listScrollFor=section;}focus[key]=id;return UI.navigate(section);};
function field(label,input,help){return el('label',{class:'field'},el('span',{},label),input,help?el('small',{},help):null);}
function select(options,value,attrs={}){const s=el('select',attrs);for(const o of options){const [v,l]=Array.isArray(o)?o:[o,cap(o)];s.append(el('option',{value:v},l));}if(value!=null)s.value=String(value);return s;}
// A date field takes four-digit years only (the App's dates are YYYY-MM-DD); the browser stops a form with a longer year.
const dateInput=(value,attrs={})=>el('input',{type:'date',value:value||'',min:'1000-01-01',max:'9999-12-31',...attrs});
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const numberInput=(value,attrs={})=>el('input',{type:'number',step:'any',value:value??'',...attrs});
const textInput=(value,attrs={})=>el('input',{type:'text',value:value??'',...attrs});
function checks(options,chosen){const box=el('div',{class:'pw-checks'});for(const [v,l] of options)box.append(el('label',{},el('input',{type:'checkbox',value:v,checked:chosen.includes(v)}),l));box.values=()=>[...box.querySelectorAll('input:checked')].map(i=>i.value);return box;}
// Recipe pictures: page assets keyed by recipe ID (not business data; no tool returns them), served by the
// Host as same-origin files from the App's declared static root (gui/public/, which holds only the pictures and the page illustrations, so gui/public/pictures/<id>.jpg is
// /pictures/<id>.jpg). The build lists which recipes have a picture (360 px) and which also have the larger one the
// recipe page shows (pictures/hero/<id>.jpg, 800 px or the original's shorter side when smaller). A recipe shows only its own picture: a variant changes what is
// on the plate (a meatless chili, a turkey bolognese), so it shows the drawing, as any recipe without a picture.
const PICTURES=new Set(),HERO=new Set(); // filled in by scripts/build-controller.cjs
function pictureUrl(id,large){
 if(!PICTURES.has(id))return null;
 return large&&HERO.has(id)?'/pictures/hero/'+id+'.jpg':'/pictures/'+id+'.jpg';
}
// A recipe's picture, or for a recipe without one (a recipe a task adds) the page's own drawing of a plate between
// a fork and a knife, where Mealie shows its fork-and-knife drawing (gui/public/illustrations/no-picture.svg).
const NO_PICTURE='/illustrations/no-picture.svg';
// On the recipe page the picture is the large file; a recipe whose large file does not exist shows its 360 px picture
// at its own size, centred (never stretched).
const thumb=(id,title,size='')=>{const url=pictureUrl(id,size==='hero'),native=size==='hero'&&url&&!HERO.has(id);
 return el('span',{class:'pw-thumb photo'+(url?'':' none')+(size?' '+size:'')+(native?' native':''),'aria-hidden':'true'},el('img',{src:url||NO_PICTURE,alt:'',decoding:'async'}));};
// A round icon button whose name is its tooltip and its accessible name (Mealie's buttons under the picture).
const iconButton=(glyph,label,onclick,extra={})=>button(glyph,onclick,{class:'pw-ib'+(extra.class?' '+extra.class:''),title:label,'aria-label':label,...Object.fromEntries(Object.entries(extra).filter(([k])=>k!=='class'))});
const mealChip=meal=>el('span',{class:'pw-meal '+meal},cap(meal));
const avatar=(name,other)=>el('span',{class:'pw-avatar'+(other?' other':''),'aria-hidden':'true'},[...String(name||'?')][0].toUpperCase());
// Courses for the recipe box, in this order; a recipe goes under the first course its tags name.
const COURSES=[['Soups',t=>t.includes('soup')],['Breakfast and brunch',t=>t.includes('breakfast')||t.includes('brunch')],['Baking and desserts',t=>t.includes('baking')||t.includes('dessert')||t.includes('treat')],
 ['Snacks',t=>t.includes('snack')],['Lunch',t=>t.includes('lunch')],['Dinner',()=>true]];
const courseOf=r=>COURSES.find(([,test])=>test(r.tags||[]))[0];
// Shop order for the shopping list's aisles; lines added by hand come last.
const AISLES=['produce','bakery','meat and fish','dairy and eggs','chilled','frozen','grains and pulses','canned','sauces','oils','baking','herbs and spices','nuts and seeds','drinks'];
const activate=handler=>e=>{if(e.key==='Enter'||e.key===' '){if(e.target!==e.currentTarget)return;e.preventDefault();handler(e);}};
// History rows name what happened; a few actions read better in other words.
const ACTION_WORDS={event:'Changed',derived:'Added from the plan',needed_again:'Needed again',revised:'Edited'};
function history(rows,describe,limit=12,labels={}){
 const list=el('ol',{class:'pw-history',reversed:true});const shown=[...rows].reverse();
 const fill=n=>{list.replaceChildren(...shown.slice(0,n).map(r=>el('li',{},el('strong',{},labels[r.action]||ACTION_WORDS[r.action]||cap(r.action)),' · '+time(r.at)+(r.by?' · '+memberName(r.by)+(r.actor==='event'?' (their change)':''):r.actor==='event'?' · another household member':''),describe?.(r)?el('small',{},describe(r)):null)));};
 fill(limit);
 const more=shown.length>limit?button('Show all '+shown.length,()=>{fill(shown.length);more.remove();}):null;
 return el('div',{},list,more);
}
// The whole ingredient table, read once per page load: the first page gives the total, the other
// pages are requested together.
let ingredientTable=null;
function allIngredients(){
 if(!ingredientTable)ingredientTable=(async()=>{
  const first=await UI.call(TOOLS.ingredients,{limit:100,offset:0}),offsets=[];
  for(let o=first.items.length;o<first.total;o+=100)offsets.push(o);
  const rest=await Promise.all(offsets.map(offset=>UI.call(TOOLS.ingredients,{limit:100,offset})));
  const out=[first,...rest].flatMap(r=>r.items).sort((a,b)=>a.name.localeCompare(b.name));
  for(const i of out){ingredientNames.set(i.id,i.name);if(i.nutrition_per_100g==null)ingredientsWithoutValues.add(i.id);}
  return out;
 })().catch(e=>{ingredientTable=null;throw e;});
 return ingredientTable;
}
// Every recipe, archived ones included (read fresh each time: recipes can change during a run).
async function allRecipes(){
 const out=[];let offset=0;
 while(offset!==null){const r=await UI.call(TOOLS.search,{limit:100,offset,include_archived:true});out.push(...r.items);offset=r.next_offset;}
 learnTitles(out);return out;
}
// Reads the ingredient names only when something about to be shown names an ingredient.
const namesIngredients=value=>JSON.stringify(value??null).includes('"ingredient_id"');
const ensureIngredientNames=value=>has(TOOLS.ingredients)&&namesIngredients(value)?allIngredients().catch(()=>null):null;
const unitsFor=(ing,tool)=>{const all=enumOf(tool,'unit').length?enumOf(tool,'unit'):enumOf(TOOLS.create,'lines','[]','unit');return all.filter(u=>!ing||ing.measures.some(m=>UNITS_BY[m].includes(u)));};
const unitOptions=(ing,tool)=>unitsFor(ing,tool).map(u=>[u,words(u)]);
const unitSelect=(ing,tool,value,attrs={})=>select(unitOptions(ing,tool),value,attrs);
const refillUnits=(box,ing,tool)=>box.replaceChildren(...unitOptions(ing,tool).map(([v,l])=>el('option',{value:v},l)));
// What the check found, in words, with the names of the ingredients involved.
function findingText(f,lineName){
 const names=[...new Set(f.lines.map(lineName))].join(', ');
 const text={contains_allergen:()=>'contains '+words(f.allergen),may_contain_allergen:()=>'may contain '+words(f.allergen),
  medical_ingredient:()=>'medically excluded',medical_flag:()=>'medically excluded ('+words(f.flag)+')',
  diet_flag:()=>'not '+words(f.diet)+' ('+(f.flags||[]).map(words).join(', ')+')',
  over_limit:()=>Math.round(f.value*10)/10+' '+(AMOUNT[f.nutrient]||words(f.nutrient))+', more than the '+f.max+' allowed',
  disliked_ingredient:()=>'disliked',disliked_tag:()=>'disliked ('+words(f.tag)+')'}[f.reason];
 return (text?text():words(f.reason))+(names&&f.reason!=='over_limit'?': '+names:'');
}

// What a form would send that its tool's input schema refuses, named for a person (Core would only
// answer that the arguments do not match the schema). Every form runs it before sending; it returns
// null when the arguments fit. The App itself still checks every rule after this.
const FIELD_WORDS={title:'The title',method_tags:'Method',tags:'Each tag',steps:'Each step',note:'The note',reason:'The reason',text:'The item text',
 name:'Each guest name',lines:'Ingredients',servings:'Servings',quantity:'The quantity',portions:'Portions',made:'Portions made',eaten:'Portions eaten',
 max:'The maximum',tag:'The tag',use_by:'The use-by date',effective_from:'The start date',expires_on:'The end date',start:'The first day',end:'The last day',date:'The date',active_minutes:'Active minutes',total_minutes:'Total minutes',dishes:'Dishes',guests:'Guests',attendees:'Who is eating',constraints:'Needs'};
const AT_LEAST={method_tags:'Choose at least one method.',steps:'Add at least one step.',lines:'Add at least one ingredient.',swaps:'Choose at least one swap.'};
const fieldWords=key=>FIELD_WORDS[key]||cap(words(key||'a value'));
function schemaProblem(s,v,key=''){
 if(!s||typeof s!=='object')return null;
 if(s.anyOf)return s.anyOf.some(x=>!schemaProblem(x,v,key))?null:schemaProblem(s.anyOf.find(x=>x.type!=='null')||s.anyOf[0],v,key);
 const name=fieldWords(key);
 if(s.type==='null')return v===null?null:name+' must be left empty.';
 if(s.enum&&!s.enum.includes(v))return name+' has a value the App does not offer.';
 if(s.type==='string'){
  if(typeof v!=='string')return name+' must be text.';
  if(s.minLength&&v.length<s.minLength)return name+' cannot be empty.';
  // The length is counted as the schema counts it (UTF-16 units), so an emoji can count as two or more.
  if(s.maxLength!=null&&v.length>s.maxLength)return name+' can be at most '+s.maxLength+' characters'+([...v].length<v.length?' (an emoji or some other symbols count as two or more)':'')+'.';
  if(s.pattern&&!new RegExp(s.pattern).test(v))return s.pattern==='^\\d{4}-\\d{2}-\\d{2}$'?name+' must be a full date with a four-digit year.':name+' is not in the expected form.';
 }
 if(s.type==='number'||s.type==='integer'){
  if(typeof v!=='number'||!Number.isFinite(v))return name+' must be a number.';
  if(s.type==='integer'&&!Number.isInteger(v))return name+' must be a whole number.';
  if(s.minimum!=null&&v<s.minimum)return name+' must be at least '+s.minimum+'.';
  if(s.maximum!=null&&v>s.maximum)return name+' can be at most '+s.maximum+'.';
 }
 if(s.type==='array'){
  if(!Array.isArray(v))return name+' must be a list.';
  if(s.minItems&&v.length<s.minItems)return AT_LEAST[key]||name+' needs at least '+s.minItems+'.';
  if(s.maxItems!=null&&v.length>s.maxItems)return name+': at most '+s.maxItems+'.';
  if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)return key==='tags'?'The same tag is given twice.':name+': the same entry is given twice.';
  for(const x of v){const p=schemaProblem(s.items,x,key);if(p)return p;}
 }
 if(s.type==='object'&&v&&typeof v==='object'){
  for(const k of s.required||[])if(v[k]===undefined&&!['expected_version','request_id'].includes(k))return fieldWords(k)+' is missing.';
  for(const [k,x] of Object.entries(v))if(s.properties&&s.properties[k]){const p=schemaProblem(s.properties[k],x,k);if(p)return p;}
 }
 return null;
}

// A modal form for one write. The page keeps no business data of its own: the write goes through the
// shared client's perform(), which sends the version this page last read (the form is modal, so
// that is the version seen when it opened) and reuses the request ID when an unchanged form is
// submitted again; Core decides. A refusal shows the App's message (its code is kept on the element
// for tests) and nothing is assumed.
let formNumber=0;
function formDialog({title,tool,fields=[],build,submitLabel,note,after,danger,page,aside,head,onClose,onCancel,before,since}){
 if(!has(tool))throw Error('This operation is not allowed for the current account and policy.');
 // One form at a time: an opener pressed twice, or two openers pressed one after the other while their reads
 // ran, open one dialog; an opener whose read finished after the person moved on opens nothing.
 if(since!==undefined&&moved(since))return null;
 if(!page){const open=document.querySelector('dialog[open][data-operation],dialog.pw-filterdlg[open]');if(open)return open;}
 const returnTo=focusMemo(document.activeElement);
 const error=el('p',{role:'alert',class:'form-error'}),formId='pw-form-'+(++formNumber);
 const submit=el('button',{type:'submit',class:danger?'':'primary',form:formId},submitLabel||title);
 // Dialogs are Mealie's: a title bar (red for a destructive action), the fields, Cancel at the left and the action
 // at the right. A form page (page: true) takes the place of the view, as Mealie's recipe editor does under the
 // recipe's header (head); Cancel or Escape goes back to the view as it was. Both send the same version.
 const d=page?el('section',{class:'pw-formpage','aria-label':title,'data-operation':tool,'data-section':UI.section}):el('dialog',{'aria-label':title,'data-operation':tool,class:danger?'pw-danger':''});
 let saved=false;
 const actions=el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},page&&head?'Close':'Cancel'),submit);
 const form=el('form',{id:formId},el('h2',{},title),note?el('p',{class:'muted'},note):null,el('div',{class:'fields'},...(aside&&!page?[aside]:[]),...fields),error,head?null:actions);
 if(head)head.append(el('div',{class:'pw-editbar'},actions));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(submit.disabled)return;error.textContent='';delete error.dataset.code;submit.disabled=true;
  // While the write runs the button says so and the form is marked busy (a save can take a few seconds).
  const label=submit.textContent;submit.textContent='Saving…';d.setAttribute('aria-busy','true');
  // A problem found before anything is sent (build, the schema) is the form's own check.
  let sent=false;
  try{const args=await build();const problem=schemaProblem(schemas.get(tool),args);if(problem)throw Object.assign(Error(problem),{code:'form_check'});
   sent=true;const result=await write(tool,args,{before,silent:true});saved=true;d.dataset.saved='1';d.close();onClose?.();announce(savedText(title,submitLabel));await after?.(result);
   restoreFocus(returnTo);}
  catch(e){error.textContent=e.message;error.dataset.code=e.code||(sent?'request_failed':'form_check');}
  finally{submit.disabled=false;submit.textContent=label;d.removeAttribute('aria-busy');}
 });
 if(head)d.append(head);
 d.append(form);
 if(page){
  d.close=()=>{if(!d.isConnected)return;d.remove();if(!document.querySelector('.pw-formpage'))delete document.body.dataset.pwForm;if(!saved){onClose?.();if(!d.dataset.left)rerender().then(()=>restoreFocus(returnTo)).catch(e=>UI.error(e));}};
  d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();d.close();}});
  sheetDone();for(const f of document.querySelectorAll('.pw-formpage')){f.dataset.left='1';f.close();}
  const main=document.querySelector('.app-main');main.insertBefore(d,main.querySelector('.workspace'));document.body.dataset.pwForm='1';window.scrollTo(0,0);
  d.querySelector('input:not([disabled]),select,textarea')?.focus();
 }else{d.addEventListener('close',()=>{d.remove();if(!saved&&!d.dataset.replaced)onCancel?.();});document.body.append(d);d.showModal();}
 return d;
}
// The words after a save: the button's own words when they name the action ("Saved: Archive recipe."), the form's
// title when the button only says save ("Save", "Save changes": "Saved: Edit recipe." would repeat nothing useful).
function savedText(title,label){
 const l=(label||'').replace(/\?$/,'').trim();
 if(l&&!/^save( changes| it)?$/i.test(l))return 'Saved: '+l+'.';
 return 'Saved: '+String(title).replace(/\?$/,'')+'.';
}
// A confirmation names the record in its title ("Archive Shakshuka?") and the action on its button.
const confirmDialog=(title,tool,args,note,after,submitLabel,danger=true)=>formDialog({title,tool,note,build:()=>args,after,submitLabel:submitLabel||title,danger});

// ---- What is open ----------------------------------------------------------------------------------
// A record of a list (a shopping line, a pantry item, a member) opens on its own page in place of the list,
// with a way back; a meal opens in a sheet over the week. Both are drawn from the reads of the view, so a
// write from them sends the version those reads returned.
let sheet=null,listScroll=0,listScrollFor=null;
// Focus after a dialog, a sheet or a form closes on a save: back on the control that opened it, or, when the
// save redrew the view, on the control with the same name in the new drawing (the same meal, the same row's
// button), else on the heading of what is shown. Escape and Cancel leave it to the browser, which returns it to
// the opener. Nothing moves the focus when the person already put it somewhere.
const nameOf=e=>e?(e.getAttribute('aria-label')||e.textContent||'').trim():'';
function focusMemo(e){
 if(!e||e===document.body||!e.closest?.('#app'))return null;
 const holder=e.closest('[data-slot-id],[data-line-id],[data-item-id],[data-record-id],[data-person-id],[data-constraint-id]');
 return {node:e,tag:e.tagName,name:nameOf(e),holder:holder?[...holder.attributes].filter(a=>a.name.startsWith('data-')&&a.name.endsWith('-id')).map(a=>'['+a.name+'="'+window.CSS.escape(a.value)+'"]').join(''):null};
}
function findFocus(m){
 if(m?.node?.isConnected&&m.node.getClientRects().length)return m.node;
 const shown=e=>e.getClientRects().length&&!e.disabled&&!e.closest('[hidden],dialog:not([open])');
 if(m){const pool=[...document.querySelectorAll('#app '+m.tag.toLowerCase())].filter(shown);
  const same=pool.filter(e=>nameOf(e)===m.name);
  // The same control in the same record; else the record itself when it takes the focus, else its first control.
  const focusable=e=>e&&(e.matches('button,a[href],input,select,textarea,[tabindex]')?e:[...e.querySelectorAll('button,a[href],input,select,textarea')].find(shown));
  const inHolder=m.holder?same.find(e=>e.closest(m.holder))||focusable([...document.querySelectorAll('#app '+m.holder)].find(shown)):null;
  if(inHolder||same.length===1)return inHolder||same[0];}
 const h=[...document.querySelectorAll('#app .pw-page h2,#app .pw-rhead h2,#app .pw-title h2,#app .pw-pane h2,#app .pw-pane h3')].find(shown);
 if(h&&!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');
 return h||null;
}
function restoreFocus(m,tries=200){
 const go=()=>{
  if(document.querySelector('dialog[open]')||(document.activeElement&&document.activeElement!==document.body&&document.activeElement.isConnected))return;
  const busy=document.querySelector('#app')?.getAttribute('aria-busy')==='true'||document.querySelector('#records .empty h3')?.textContent.startsWith('Loading');
  const t=busy?null:findFocus(m);
  if(t){t.focus({preventScroll:true});guard(t);}else if(tries-->0)setTimeout(go,50);
 };
 // A read that lands after the focus was put back can draw the view again and take the focused control away (the
 // focus then falls to the body); for two seconds the focus follows the control into the new drawing.
 const guard=t=>{const until=Date.now()+4000,memo={node:null,tag:t.tagName,name:nameOf(t),holder:focusMemo(t)?.holder||m?.holder||null};
  // It stops as soon as the person moves (another view, another address) or puts the focus somewhere else.
  const since=moves;
  const watch=()=>{if(Date.now()>until||moved(since))return;
   const a=document.activeElement;if(a&&a!==document.body&&a!==t)return;
   if(!t.isConnected&&(document.activeElement===document.body||!document.activeElement)&&!document.querySelector('dialog[open]')){const n=findFocus(memo);if(n){n.focus({preventScroll:true});t=n;}}
   setTimeout(watch,50);};
  setTimeout(watch,50);};
 setTimeout(go,0);
}
// Called at the start of every draw: the sheet of the previous draw goes, and what is open stays open.
function sheetDone(){if(!sheet)return;const d=sheet;sheet=null;d.dataset.replaced='1';if(d.open)d.close();d.remove();}
function openSheet(label,content){
 const d=el('dialog',{class:'pw-sheet','aria-label':label});
 d.append(el('header',{},el('h2',{},label),button('Close',()=>d.close())),content);
 const id=focus.week;
 d.addEventListener('close',()=>{if(d.dataset.replaced)return;sheet=null;d.remove();focus.week=null;scheduleSync();
  for(const b of document.querySelectorAll('.pw-slot[aria-pressed=true]'))b.setAttribute('aria-pressed','false');
  // Closing the meal puts the focus back on the meal's card in the week (the card was drawn again when the sheet opened).
  if(document.activeElement===document.body||!document.activeElement){const card=document.querySelector('.pw-slot[data-slot-id="'+window.CSS.escape(String(id))+'"]');if(card)card.focus({preventScroll:true});}});
 document.body.append(d);sheet=d;d.showModal();
}
const backTo=(key,label)=>button('‹ '+label,()=>{focus[key]=null;return rerender();},{class:'pw-back'});
const PAGE_KEYS={shopping:'shopping',pantry:'pantry',household:'household'};
function pageOpen(ui){
 const k=PAGE_KEYS[ui.section],a=ui.aux;if(!k||!focus[k]||!ready(ui))return false;
 if(k==='shopping')return shopOpen&&!!a.shopping?.list?.lines.some(x=>x.id===focus.shopping);
 if(k==='pantry')return !!a.pantry?.items.some(x=>x.ingredient_id===focus.pantry);
 return !!a.household?.members.some(x=>x.person_id===focus.household);
}
// Coming to a view from another one shows its list; the list and the page keep their own scroll position.
let pageSection=null;
// The list's place is taken when a record is opened from it (show(), before the view is drawn again) and given
// back when the list returns (‹ Back, the browser's Back).
function markPage(ui){
 if(pageSection!==ui.section)pageSection=ui.section;
 const was=document.body.dataset.pwDetail==='open',open=pageOpen(ui);
 document.body.dataset.pwDetail=open?'open':'closed';
 if(open&&!was){if(listScrollFor!==ui.section){listScroll=0;listScrollFor=ui.section;}window.scrollTo(0,0);}
 else if(!open&&was){const y=listScrollFor===ui.section?listScroll:0;listScrollFor=null;setTimeout(()=>window.scrollTo(0,y),0);}
}

// ---- Registries -----------------------------------------------------------------------------------------
// The parts after this one add their views, Create items, Settings items and write targets here, at load time
// (top-level calls, before 90-mount.js reads the registries). Nothing else of this part changes for them.
//
// registerView(section,spec): a new view, or additions to one of the views 90-mount.js defines (recipes, archived,
// week, shopping, pantry, household, activity). A section may be registered by several parts: the fields list,
// collection, args, query, recipeSearch, path, render, detail and drawer belong to one of them (a second one is an
// error); parse, reset and load run for every registration, route is chained, routeKey joined. Every field is optional:
//   list, collection, args()      the view's list read (the shared client's list call); query: the field the
//                                 app bar's search fills (only views that list recipes, rule 1 of the page)
//   recipeSearch                  true when the app bar's search applies to this view (it lists recipes)
//   path                          the first segment of its address (#/<path>/...); a new view needs one
//   parse(route)                  puts the state an address names in place ({section, parts, query}); called after
//                                 every view's reset() on the first load and on back/forward
//   route(query,path)             adds its state to the address: sets keys on the URLSearchParams, returns the path
//                                 (path plus any further segments) or nothing to keep it
//   routeKey()                    a string for the state back/forward must read again (it re-reads when it changes)
//   reset()                       back to the view as it starts (drawer choice, back/forward)
//   load(ui,read,aux)             reads after the list read; returns fields merged into ui.aux
//   render(shown,ui)              draws the view (in place of the built-in drawing of that view)
//   detail(ui)                    draws a selected record's page (in place of the built-in one)
//   drawer:{order,label,symbol}   a drawer item (order: 10 recipes, 20 finder, 30 week, 40 shopping, 50 activity,
//                                 60 cookbooks, 70-72 organizers, 80 cookbook entries, 85 archived, 90 pantry,
//                                 95 household); shown when the run's policy lists its list tool
// registerCreate(order,label,hint,go,tool): an item of the drawer's Create menu (the built-in four are 10-40), shown when
//   the run's policy lists tool. registerSetting(order,label,icon,go): an item of the Settings menu (drawn by the
//   frame). registerWriteTarget(tool,{record(a,aux),read(a),fingerprint(r),changeText(a,before,now)}): how write()
//   finds, reads and compares the record a write changes (see pageRecord, readTarget, fingerprint and changeText
//   above for the built-in tools); a write of a tool without one that is refused for a stale version is sent again with
//   the version of a fresh read, without comparing (the App's own rules decide).
const VIEW_SPECS={},CREATES=[],SETTINGS=[],WRITE_TARGETS=new Map();
const VIEW_OWNED=['list','collection','args','query','recipeSearch','path','render','detail','drawer'];
function registerView(section,spec){
 const v=VIEW_SPECS[section]||(VIEW_SPECS[section]={parts:[]});v.parts.push(spec);
 for(const k of VIEW_OWNED)if(k in spec){if(k in v)throw Error('view '+section+': '+k+' registered twice');v[k]=spec[k];}
 const all=k=>v.parts.filter(x=>x[k]);
 if(spec.parse)v.parse=r=>{for(const x of all('parse'))x.parse(r);};
 if(spec.reset)v.reset=()=>{for(const x of all('reset'))x.reset();};
 if(spec.route)v.route=(q,path)=>{for(const x of all('route')){const more=x.route(q,path);if(typeof more==='string')path=more;}return path;};
 if(spec.routeKey)v.routeKey=()=>all('routeKey').map(x=>x.routeKey()).join('|');
 if(spec.load)v.load=async(ui,read,aux)=>{const got={};for(const x of all('load'))Object.assign(got,await x.load(ui,read,{...aux,...got})||{});return got;};
}
function registerCreate(order,label,hint,go,tool){CREATES.push({order,label,hint,go,tool});CREATES.sort((a,b)=>a.order-b.order);}
function registerSetting(order,label,icon,go){SETTINGS.push({order,label,icon,go});SETTINGS.sort((a,b)=>a.order-b.order);}
function registerWriteTarget(tool,spec){if(WRITE_TARGETS.has(tool))throw Error('write target registered twice: '+tool);WRITE_TARGETS.set(tool,spec);}
const viewSpec=section=>VIEW_SPECS[section]||null;
const resetViews=()=>{for(const v of Object.values(VIEW_SPECS))v.reset?.();};

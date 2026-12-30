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

// ---- The recipe page (Mealie's order) ------------------------------------------------------------------
// Page state only: cook mode is part of the address (#/recipes/<id>?cook=true), the current step and the screen
// lock live while the page is shown. An upload this environment refuses (invalid_state) stays refused for the
// page's life.
let cookOn=false,cookFor=null,cookStep=0,wakeLock=null,imageRefused=null;
for(const section of ['recipes','archived'])registerView(section,{
 parse:r=>{cookOn=r.query.get('cook')==='true'&&!!r.parts[0];cookFor=cookOn?r.parts[0]:null;cookStep=0;},
 reset:()=>{cookOn=false;cookFor=null;cookStep=0;},
 route:q=>{if(cookOn&&recipeOpen&&!routeEdit&&UI?.selected?.id&&cookFor===UI.selected.id)q.set('cook','true');},
 routeKey:()=>cookOn?'cook:'+cookFor:''});
// A write from the recipe page: the shared client reads the view again after it, choosing the record the write names
// (a comment, a timeline entry, a shopping line); the page then shows the same recipe again and puts the focus back.
const stayOn=id=>{if(!recipeOpen||!RECIPE_VIEWS.includes(UI.section)||UI.selected?.id===id)return null;
 return UI.select(id).then(()=>{document.body.dataset.pwRecipe='open';scheduleSync();});};
function recipeWrite(r,tool,args,opts={}){
 const memo=focusMemo(opts.focus||document.activeElement);
 return write(tool,args,opts).then(async x=>{await stayOn(r.id);restoreFocus(memo);return x;});
}
// How write() compares the record each of these tools changes when a write is refused for a stale version.
const selectedRecipe=a=>UI.selected?.id===a.id?UI.selected:undefined;
const readRecipe=async id=>{const x=await UI.call(TOOLS.recipe,{id});return {version:x.version,record:x.recipe};};
const recipeChanged=(a,before,now)=>before.state!==now.state?now.title+' was '+(now.state==='archived'?'archived':'restored')+' elsewhere while this was open':now.title+' was edited elsewhere while this was open (it is now revision '+now.revision+')';
registerWriteTarget(TOOLS.rate,{record:a=>{const r=selectedRecipe(a);return r&&{title:r.title,my_rating:r.my_rating,favourite:r.favourite};},
 read:async a=>{const x=await readRecipe(a.id);return {version:x.version,record:{title:x.record.title,my_rating:x.record.my_rating,favourite:x.record.favourite}};},
 fingerprint:r=>JSON.stringify([r.my_rating,r.favourite]),changeText:(a,b,n)=>'Your rating of '+n.title+' was changed elsewhere while this was open'});
const commentOf=id=>{const c=(UI.selected?.comments||[]).find(x=>x.id===id);return c?{...c,recipe_id:UI.selected.id}:undefined;};
const readComment=async a=>{const rid=commentOf(a.id)?.recipe_id||UI.selected?.id;const x=await readRecipe(rid);return {version:x.version,record:x.record.comments.find(c=>c.id===a.id)||null};};
for(const tool of [TOOLS.commentUpdate,TOOLS.commentRemove])registerWriteTarget(tool,{record:a=>commentOf(a.id),read:readComment,
 fingerprint:c=>JSON.stringify([c.text,c.updated_at]),changeText:(a,b,n)=>!n?'The comment was deleted elsewhere while this was open':'The comment was edited elsewhere while this was open'});
registerWriteTarget(TOOLS.commentAdd,{record:()=>undefined,read:async a=>({version:(await readRecipe(a.id)).version,record:null})});
registerWriteTarget(TOOLS.made,{record:()=>undefined,read:async a=>({version:(await readRecipe(a.id)).version,record:null})});
for(const tool of [TOOLS.jsonSet,TOOLS.organize])registerWriteTarget(tool,{record:selectedRecipe,read:a=>readRecipe(a.id),
 fingerprint:r=>JSON.stringify([r.revision,r.state,r.category_ids,r.tag_ids,r.tool_ids]),changeText:recipeChanged});
for(const tool of [TOOLS.imageSet,TOOLS.imageRemove])registerWriteTarget(tool,{record:selectedRecipe,read:a=>readRecipe(a.id),
 fingerprint:r=>JSON.stringify([r.state,r.image?.sha256||null]),changeText:(a,b,n)=>n.image?'A photo of '+n.title+' was uploaded elsewhere while this was open':'The photo of '+n.title+' was removed elsewhere while this was open'});

// The shared client disables every button of the record pane while a write or a read runs; a toggle that counts every
// press (the stars, the heart) stays pressable then, so a second press during the first write is sent after it.
function keepPressable(node){
 const free=()=>{for(const b of node.querySelectorAll?node.querySelectorAll('button'):[])if(b.disabled)b.disabled=false;if(node.disabled)node.disabled=false;};
 new MutationObserver(free).observe(node,{attributes:true,attributeFilter:['disabled'],subtree:true});return node;
}
const minutesText=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+(n%60)+' min':'');
const bytesText=n=>n<1024?n+' bytes':Math.round(n/1024)+' KB';
const photoCaption=img=>img?'Photo uploaded: '+img.filename+', '+bytesText(img.bytes)+', '+fullDate(img.at):'';
// The recipe's header as Mealie draws it. Left half: the title, five stars (your rating; the average in the tooltip),
// the owner, the description, a rule, Yield at the left and the times at the right, the Last Made pill. Right half:
// the picture filling the half (a file smaller than the half is shown at its own size, never stretched), the four
// round buttons over its foot, and the uploaded photo's name when there is one (its bytes are not served back).
function recipeHead(r,{actions,lastMade,editing,ui}={}){
 const avg=r.rating==null?'No ratings yet':(Math.round(r.rating*10)/10)+' from '+plural(r.rating_count,'rating');
 const rate=!editing&&has(TOOLS.rate)?stars(r.my_rating??null,{size:24,label:'Your rating',onRate:next=>recipeWrite(r,TOOLS.rate,{id:r.id,rating:next},{success:next==null?'Rating removed.':'Rated '+plural(next,'star')+'.'})})
  :stars(r.rating,{average:true,size:24,label:'Average rating'});
 rate.classList.add('pw-rp-stars');rate.title=avg;if(!editing&&has(TOOLS.rate))keepPressable(rate);
 const owner=r.owner?.display_name||'Household recipe';
 const facts=el('div',{class:'pw-rp-facts'},
  el('div',{class:'pw-rp-yield'},icon('cookie',{size:28}),el('div',{},el('strong',{},'Yield'),el('span',{},r.yield_text||'Serves '+(r.base_servings??r.servings)))),
  r.total_minutes!=null||r.active_minutes!=null?el('div',{class:'pw-rp-times'},
   [['Total time',r.total_minutes],['Active time',r.active_minutes]].filter(([,v])=>v!=null).map(([k,v])=>el('div',{},el('strong',{},k),el('span',{},minutesText(v))))):null);
 return el('div',{class:'pw-rhead'},
  el('div',{class:'left'},el('h2',{},r.title),rate,
   el('div',{class:'pw-rp-owner'},avatar(owner,!r.owner),el('span',{},owner)),
   r.description?el('p',{class:'pw-rp-desc'},r.description):null,el('hr',{class:'pw-rp-rule'}),facts,lastMade||null),
  el('div',{class:'right'},thumb(r.id,r.title,'hero'),actions||null,el('p',{class:'pw-rp-photo','aria-live':'polite'},photoCaption(r.image))));
}
// "Last Made": the latest "I made this" or cooked meal of this recipe (recipes.get last_made); its + is I Made This.
function lastMadePill(r,ui){
 const today=ui.aux.today||lastToday,d=r.last_made?r.last_made.slice(0,10):null;
 const why=!has(TOOLS.made)?'This account cannot record that a recipe was made':null;
 const plus=button(icon('plus'),()=>madeDialog(r,ui),{class:'pw-lmplus',title:why||'I made this','aria-label':why?'I made this (unavailable: '+why.toLowerCase()+')':'I made this',disabled:!!why});
 return el('div',{class:'pw-lastmade'},icon('calendar',{size:22}),el('span',{class:'t'},el('strong',{},'Last Made'),el('span',{class:'v'},d?(d===today?'Today':fullDate(d)):'Never')),plus);
}
// The household's UTC offset on a day, for a time the household recorded ("-05:00").
function offsetOn(day){
 try{const tz=UI.aux?.household?.household?.time_zone;if(!tz)return 'Z';
  const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'longOffset'}).formatToParts(new Date(day+'T17:00:00Z')).find(x=>x.type==='timeZoneName')?.value||'';
  const m=/GMT([+-]\d{2}):?(\d{2})?/.exec(p);return m?m[1]+':'+(m[2]||'00'):'+00:00';}catch(e){return 'Z';}
}
// I Made This (Mealie's dialog from Last Made): a day (today or earlier) and a note. When the recipe is on today's
// plan, the cook dialog of that meal (with the pantry deduction) is offered instead.
async function madeDialog(r,ui){
 const since=moves,today=ui.aux.today||lastToday;
 const plan=today&&has(TOOLS.plan)?await ui.call(TOOLS.plan,{start:today,end:today}).catch(()=>null):null;
 const now=(plan?.slots||[]).find(s=>s.date===today&&s.state==='planned'&&s.dishes.some(x=>x.kind==='recipe'&&x.recipe_id===r.id));
 const day=dateInput(today,{max:today||'9999-12-31','aria-label':'Made on',required:true}),note=el('textarea',{rows:3,'aria-label':'Note',maxlength:'2000'});
 let d=null;
 const instead=now&&has(TOOLS.slotMark)?button('Mark today’s '+now.meal+' cooked instead',()=>{d.dataset.replaced='1';d.close();markDialog(now,'cooked',ui,false);},{class:'pw-btn plain pw-rp-instead'}):null;
 d=formDialog({since,title:'I made this',tool:TOOLS.made,submitLabel:'I made this',note:'Adds an entry to the recipe’s timeline and sets Last Made.',
  fields:[field('Made on',day),field('Note',note,'Optional'),instead],
  build:()=>{const v=day.value;if(!DAY.test(v))throw Object.assign(Error('The date must be a full date with a four-digit year.'),{code:'form_check'});
   if(today&&v>today)throw Object.assign(Error('The date cannot be after today.'),{code:'form_check'});
   const msg=note.value.trim();return {id:r.id,...(v!==today?{at:v+'T19:00:00'+offsetOn(v)}:{}),...(msg?{message:msg}:{})};},
  after:()=>stayOn(r.id)});
}
// The recipe's timeline (Mealie's Timeline dialog): its entries newest first on a line, each with its day, a chef's hat
// for a meal made and a note mark for a note, who and what.
function timelineDialog(r){
 if(document.querySelector('dialog[open]:not(.pw-sheet)'))return;
 const rows=[...(r.timeline||[])].sort((a,b)=>b.at.localeCompare(a.at));
 const d=el('dialog',{class:'pw-rp-tl','aria-label':'Timeline'});
 d.append(el('header',{},icon('timeline-text',{size:28}),el('h2',{},'Timeline')),
  el('ol',{class:'pw-rp-tlist'},rows.length?rows.map(t=>el('li',{},el('span',{class:'pw-rp-day'},icon('calendar',{size:16}),fullDate(t.at)),
   el('span',{class:'dot'},icon(t.kind==='made'?'chef-hat':'note-text-outline',{size:20})),
   el('div',{class:'card'},t.by?avatar(memberName(t.by)):null,el('div',{},el('strong',{},t.subject),el('small',{},(t.by?memberName(t.by)+' · ':'')+time(t.at)),t.message?el('p',{},t.message):null)))):
   el('li',{class:'pw-rp-none'},'Nothing on this recipe’s timeline yet.')),
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Close')));
 const back=focusMemo(document.activeElement);
 d.addEventListener('close',()=>{d.remove();restoreFocus(back);});document.body.append(d);d.showModal();
}
// Add to List: the recipe's lines (as shown, all ticked) onto a chosen list, one queued line each; lines the App
// refuses are named together at the end.
async function addToListDialog(r,ui){
 const since=moves;
 const lists=has(TOOLS.listsGet)?(await ui.call(TOOLS.listsGet,{})).lists:[{id:null,name:'Shopping list',main:true}];
 if(moved(since)||document.querySelector('dialog[open]:not(.pw-sheet)'))return;
 const sorted=[...lists].sort((a,b)=>(b.main?1:0)-(a.main?1:0));
 const which=select(sorted.map(l=>[l.id||'',l.name+(l.main?' (main list)':'')]),sorted[0]?.id||'',{'aria-label':'List'});
 const shown=UI.selected?.id===r.id?UI.selected:r;
 const boxes=checks(shown.lines.map(l=>[String(l.line),(qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'')+l.name]),shown.lines.map(l=>String(l.line)));
 const error=el('p',{role:'alert',class:'form-error'}),go=el('button',{type:'submit'},'Add to List');
 const d=el('dialog',{'aria-label':'Add to List','data-operation':TOOLS.lineSet,class:'pw-rp-addlist'});
 const form=el('form',{},el('h2',{},'Add '+r.title+' to a list'),el('div',{class:'fields'},field('List',which),el('fieldset',{class:'pw-rp-lines'},el('legend',{},'Ingredients'),boxes)),error,
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Cancel'),go));
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(go.disabled)return;error.textContent='';delete error.dataset.code;
  const picked=shown.lines.filter(l=>boxes.values().includes(String(l.line)));
  if(!picked.length){error.textContent='Tick at least one ingredient.';error.dataset.code='form_check';return;}
  const list=sorted.find(l=>(l.id||'')===which.value)||sorted[0];
  go.disabled=true;d.setAttribute('aria-busy','true');let done=0;const failed=[];go.textContent='Adding 0 of '+picked.length+'…';
  await Promise.all(picked.map(l=>write(TOOLS.lineSet,{...(list.id&&!list.main?{list_id:list.id}:{}),ingredient_id:l.ingredient_id,quantity:l.quantity,unit:l.unit},{silent:true})
   .then(()=>{},x=>{failed.push(l.name+': '+x.message);}).finally(()=>{done++;go.textContent='Adding '+done+' of '+picked.length+'…';})));
  d.dataset.saved='1';d.close();await stayOn(r.id);
  const ok=picked.length-failed.length;
  if(failed.length)UI.error(Object.assign(Error(ok+' of '+picked.length+' added to '+list.name+'; '+failed.join('; ')),{code:'partial'}));
  else announce(plural(ok,'ingredient')+' added to '+list.name+'.');
 });
 d.append(form);const back=focusMemo(document.activeElement);
 d.addEventListener('close',()=>{d.remove();restoreFocus(back);});document.body.append(d);d.showModal();
}
// Keep Screen Awake (Mealie's switch): the screen lock is asked for on a press, released when the switch is turned off
// or the page leaves the recipe.
function releaseWake(){const w=wakeLock;wakeLock=null;if(w)w.release().catch(()=>{});}
function awakeSwitch(on){
 const ok='wakeLock' in navigator;
 const sw=el('input',{type:'checkbox',role:'switch',checked:false,disabled:!ok,'aria-label':'Keep Screen Awake'});
 const set=async(want,quiet)=>{
  if(!want){releaseWake();sw.checked=false;return;}
  try{const w=await Promise.race([navigator.wakeLock.request('screen'),new Promise((ok,no)=>setTimeout(()=>no(Error('it did not answer')),3000))]);releaseWake();wakeLock=w;sw.checked=true;
   w.addEventListener('release',()=>{if(wakeLock===w)wakeLock=null;if(sw.isConnected)sw.checked=false;});
   const watch=setInterval(()=>{if(!sw.isConnected||!sw.checked){clearInterval(watch);if(wakeLock===w&&!document.querySelector('.pw-rp-awake input:checked'))releaseWake();}},1000);}
  catch(e){sw.checked=false;if(!quiet)UI.error(Object.assign(Error('The browser did not keep the screen awake: '+e.message),{code:'wake_lock'}));}
 };
 sw.addEventListener('change',()=>set(sw.checked));
 if(on&&ok)setTimeout(()=>set(true,true),0);
 return el('label',{class:'pw-rp-awake',title:ok?'Keep Screen Awake':'This browser cannot keep the screen awake'},sw,el('span',{},'Keep Screen Awake'),ok?null:el('small',{},'This browser cannot keep the screen awake'));
}
// Comments (Mealie's): each with its author, day and text; your own carry a menu with Edit and Delete. The box under them
// keeps what was typed until the comment is saved.
function commentsBlock(r){
 const own=c=>c.own&&(has(TOOLS.commentUpdate)||has(TOOLS.commentRemove))?kebab([
  has(TOOLS.commentUpdate)&&{label:'Edit',icon:'pencil',go:()=>{const text=el('textarea',{rows:4,'aria-label':'Comment',maxlength:'2000'},c.text);
   formDialog({title:'Edit comment',tool:TOOLS.commentUpdate,submitLabel:'Save comment',fields:[field('Comment',text)],
    build:()=>{const t=text.value.trim();if(!t)throw Object.assign(Error('Write a comment first.'),{code:'form_check'});return {id:c.id,text:t};},after:()=>stayOn(r.id)});}},
  has(TOOLS.commentRemove)&&{label:'Delete',icon:'delete',go:()=>confirmDialog('Delete your comment?',TOOLS.commentRemove,{id:c.id},'“'+c.text.slice(0,80)+(c.text.length>80?'…':'')+'”',()=>stayOn(r.id),'Delete comment')}],
  {label:'Comment actions',cls:'pw-rp-cmenu'}):null;
 const list=el('ol',{class:'pw-rp-comments'},(r.comments||[]).map(c=>el('li',{'data-comment-id':c.id},avatar(c.author_name,!c.own),
  el('div',{class:'body'},el('div',{class:'who'},el('strong',{},c.author_name),el('small',{},time(c.created_at)+(c.edited?' · edited':'')),own(c)),el('p',{},c.text)))));
 const box=el('section',{class:'pw-rp-commentsect'},el('h3',{class:'pw-sect'},icon('comment-text-multiple-outline',{size:30}),'Comments'),list);
 if(!(r.comments||[]).length)list.append(el('li',{class:'pw-rp-none'},'No comments yet.'));
 if(has(TOOLS.commentAdd)){
  const text=el('textarea',{rows:3,'aria-label':'Join the conversation',placeholder:'Join the conversation',maxlength:'2000'}),error=el('p',{role:'alert',class:'form-error'});
  const submit=button([icon('check',{size:18}),el('span',{},'Submit')],()=>{
   error.textContent='';delete error.dataset.code;const t=text.value.trim();
   if(!t){error.textContent='Write a comment first.';error.dataset.code='form_check';return;}
   submit.lastChild.textContent='Saving…';text.setAttribute('aria-busy','true');
   return recipeWrite(r,TOOLS.commentAdd,{id:r.id,text:t},{silent:true,success:'Comment added.',focus:text}).then(()=>{announce('Comment added.');},e=>{error.textContent=e.message;error.dataset.code=e.code||'request_failed';})
    .finally(()=>{if(submit.isConnected)submit.lastChild.textContent='Submit';text.removeAttribute('aria-busy');});},{class:'pw-btn ok pw-rp-submit',disabled:true});
  text.addEventListener('input',()=>{submit.disabled=text.value==='';});
  box.append(el('div',{class:'pw-rp-newcomment'},text,error,submit));
 }
 return box;
}
function recipeView(r,ui){
 const art=el('article',{class:'pw-recipe'});
 if(cookFor!==r.id){cookOn=false;cookFor=null;}
 const systems=enumOf(TOOLS.recipe,'unit_system').length?enumOf(TOOLS.recipe,'unit_system'):['recipe','metric','us'];
 let system=r.unit_system;
 const SYSTEM_WORDS={recipe:'As written',metric:'Metric',us:'US'};
 // Servings: − and + rescale at once; the unit system is a switch. Exact values stay with the App.
 const chipRow=(onScaled)=>{
  const servings=numberInput(r.servings,{min:1,max:200,'aria-label':'Servings'});
  let scaleTicket=0;
  const scale=async()=>{const n=Number(servings.value);if(!Number.isFinite(n)||n<1||n>200)return;const t=++scaleTicket;const x=(await ui.call(TOOLS.recipe,{id:r.id,servings:n,unit_system:system})).recipe;if(t!==scaleTicket)return;onScaled(x);};
  const step=d=>{servings.value=String(Math.min(200,Math.max(1,(Number(servings.value)||r.servings)+d)));return scale();};
  servings.addEventListener('change',()=>scale().catch(ui.error));
  const seg=el('div',{class:'pw-seg',role:'group','aria-label':'Units'},systems.map(u=>button(SYSTEM_WORDS[u]||cap(u),async()=>{system=u;for(const b of seg.children)b.setAttribute('aria-pressed',String(b.dataset.unit===u));await scale();},{'data-unit':u,'aria-pressed':String(u===system)})));
  seg.prepend(el('span',{class:'pw-rp-beaker','aria-hidden':'true'},icon('beaker-outline',{size:18})));
  return el('div',{class:'pw-chiprow'},seg,el('div',{class:'pw-stepper'},el('span',{class:'serve'},'Serves',servings),button('−',()=>step(-1),{'aria-label':'Fewer servings'}),button('+',()=>step(1),{'aria-label':'More servings'})));
 };
 const enterCook=()=>{cookOn=true;cookFor=r.id;cookStep=0;draw();scheduleSync();window.scrollTo(0,0);};
 const leaveCook=()=>{cookOn=false;cookFor=null;releaseWake();draw();scheduleSync();window.scrollTo(0,0);};
 // The four round buttons and the menu (Mealie's favourite, timeline, edit and menu).
 const buttons=()=>{
  const bar=el('div',{class:'pw-actions pw-iconbar pw-rp-buttons'});
  if(has(TOOLS.rate)){const h=heartButton(r.favourite,next=>recipeWrite(r,TOOLS.rate,{id:r.id,favourite:next},{success:next?'Added to your favourites.':'Removed from your favourites.'}));h.classList.add('pw-rp-round');bar.append(keepPressable(h));}
  bar.append(roundButton('timeline-text','Timeline',()=>timelineDialog(UI.selected?.id===r.id?UI.selected:r),{class:'pw-rp-round'}));
  if(has(TOOLS.update)){const why=r.state!=='active'?'restore it to edit it':r.variant?'a variant changes by swapping ingredients in its base':null;
   const label=why?'Edit recipe (unavailable: '+why+')':'Edit recipe';
   bar.append(roundButton('square-edit-outline',label,()=>recipeEditor(r),{class:'pw-rp-round',disabled:!!why}));}
  const menu=kebab(()=>[
   r.state==='active'&&has(TOOLS.slotSet)&&{label:'Plan this',icon:'calendar',go:()=>slotEditor({date:ui.aux.today,recipe_id:r.id})},
   has(TOOLS.lineSet)&&{label:'Add to List',icon:'cart-check',go:()=>addToListDialog(r,ui)},
   r.state==='active'&&!r.variant&&has(TOOLS.variant)&&{label:'Swap ingredients',icon:'swap-horizontal',go:()=>variantDialog(r)},
   {label:'Print',icon:'printer',go:()=>window.print()},
   has(TOOLS.update)&&(r.state==='active'?{label:'Archive',icon:'archive-arrow-down',go:()=>confirmDialog('Archive '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:true}},'It stays readable and stays in past plans.',()=>{recipeOpen=true;return UI.navigate('archived');},'Archive recipe')}:
    {label:'Restore',icon:'archive-arrow-up',go:()=>confirmDialog('Restore '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:false}},'It goes back into the recipe box.',()=>{recipeOpen=true;return UI.navigate('recipes');},'Restore recipe',false)})],
   {label:'More actions',cls:'pw-rp-menu'+(r.state==='active'&&has(TOOLS.update)?' archive':'')});
  menu.querySelector('button').classList.add('pw-rp-round');bar.append(menu);
  return bar;
 };
 const steps=()=>el('ol',{class:'pw-stepcards'},r.steps.map((s,i)=>el('li',{},el('b',{},'Step: '+(i+1)),s)));
 const page=()=>{
  const ingredients=el('div',{},ingredientRows(r)),nutrition=el('div',{},nutritionBlock(r.nutrition,r.missing_for,r));
  const copy=roundButton('content-copy','Copy ingredients',async()=>{
   const text=[...ingredients.querySelectorAll('.pw-ing tr')].map(tr=>tr.children[1].textContent.replace(/\s+/g,' ').trim()).join('\n');
   try{await navigator.clipboard.writeText(text);announce('Ingredients copied.');}catch(e){throw Object.assign(Error('The browser did not allow copying.'),{code:'clipboard'});}},{class:'pw-rp-copy'});
  // The members and the day for the check for the table.
  const members=ui.aux.household?.members||[],who=checks(members.map(m=>[m.person_id,m.display_name]),members.map(m=>m.person_id)),on=dateInput(ui.aux.today),verdicts=el('div',{class:'pw-verdicts'});
  const runCheck=async()=>{if(on.value&&!DAY.test(on.value))throw Error('The date must be a full date with a four-digit year.');const c=await ui.call(TOOLS.check,{id:r.id,members:who.values(),...(on.value?{date:on.value}:{})});
   verdicts.replaceChildren(...c.verdicts.map(v=>el('div',{'data-verdict':v.verdict},el('strong',{},v.name),el('span',{class:'pw-warn '+v.verdict},VERDICT[v.verdict]),
    el('small',{},[...v.findings.map(f=>findingText(f,lineNamer(r))),...(v.unchecked.length?['limit cannot be checked: nutrition unknown']:[])].join('; ')))));};
  const url=r.original_url&&/^https?:\/\/\S+$/.test(r.original_url)?el('a',{class:'pw-rp-url',href:r.original_url,target:'_blank',rel:'noopener noreferrer'},'Original URL'):null;
  return [recipeHead(r,{actions:buttons(),lastMade:lastMadePill(r,ui),ui}),
   chipRow(x=>{ingredients.replaceChildren(ingredientRows(x));nutrition.replaceChildren(nutritionBlock(x.nutrition,x.missing_for,x));}),
   el('div',{class:'pw-rcols'},
    el('section',{},el('div',{class:'pw-rp-colhead'},el('h3',{},'Ingredients'),copy),ingredients),
    el('section',{},el('div',{class:'pw-rp-colhead'},el('h3',{},'Instructions'),button([icon('silverware-variant',{size:18}),el('span',{},'Cook Mode')],enterCook,{class:'pw-rp-cook'})),steps())),
   el('div',{class:'pw-rp-foot'},url,awakeSwitch(false)),
   commentsBlock(r),
   // Platewright's own parts, below Mealie's.
   el('h3',{class:'pw-sect pw-rp-own'},icon('food-apple',{size:26}),'Nutrition'),nutrition,
   el('h3',{class:'pw-sect pw-rp-own'},icon('alert-circle-outline',{size:26}),'Allergens'),
   el('div',{class:'pw-rp-allergens'},metadata('Contains',r.contains.map(words).join(', ')||'None of the nine allergens'),r.may_contain.length?metadata('May contain',r.may_contain.map(words).join(', ')):null,
    metadata('Flags',r.flags.map(words).join(', ')||'None'),
    r.variant?metadata('Variant of',r.variant.base_title+' (revision '+r.variant.base_revision+')'+(r.variant.stale_base?' · the base has changed since':'')+(r.variant.unverified?' · unverified swap':'')):null),
   el('h3',{class:'pw-sect pw-rp-own'},icon('account-check-outline',{size:26}),'Check for the table'),el('div',{class:'pw-subform'},who,el('div',{class:'pw-inline'},el('label',{},'On',on),button('Check',runCheck)),verdicts),
   el('h3',{class:'pw-sect pw-rp-own'},icon('history',{size:26}),'Revisions'),
   el('p',{class:'muted'},'Revision '+r.revision+(r.variant?' · a variant':'')+(r.state==='archived'?' · archived':'')),history(r.history,x=>x.revision?'revision '+x.revision:'')].filter(x=>x!=null);
 };
 // Cook mode (Mealie's ?cook=true): the header goes; the ingredients at the left (folded above the steps on a phone),
 // the steps at the right with the current one marked (a press or Space moves on), a round close at the top right.
 const cook=()=>{
  const ingredients=el('div',{},ingredientRows(r));
  const fold=el('details',{class:'pw-rp-cooking',open:!window.matchMedia('(max-width:760px)').matches},el('summary',{},'Ingredients ('+r.lines.length+')'),ingredients);
  const list=el('ol',{class:'pw-stepcards pw-rp-cooksteps'});
  const mark=()=>[...list.children].forEach((li,i)=>{li.classList.toggle('current',i===cookStep);if(i===cookStep)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');});
  r.steps.forEach((s,i)=>{const li=el('li',{tabindex:'0','aria-label':'Step '+(i+1)},el('b',{},'Step: '+(i+1)),s);
   const next=()=>{cookStep=i===cookStep?Math.min(i+1,r.steps.length-1):i;mark();};
   li.addEventListener('click',next);li.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();next();}});list.append(li);});
  mark();
  return [el('div',{class:'pw-rp-cookbar'},el('h2',{},r.title),roundButton('close','Close cook mode',leaveCook,{class:'pw-rp-round pw-rp-close'})),
   chipRow(x=>ingredients.replaceChildren(ingredientRows(x))),
   el('div',{class:'pw-rp-cookcols'},fold,el('section',{},el('h3',{},'Instructions'),list,
    has(TOOLS.made)?button([icon('chef-hat',{size:18}),el('span',{},'I made this')],()=>madeDialog(r,ui),{class:'pw-btn ok pw-rp-made'}):null)),
   el('div',{class:'pw-rp-foot'},awakeSwitch(true))];
 };
 const draw=()=>{art.classList.toggle('pw-rp-cookmode',cookOn);art.replaceChildren(...(cookOn?cook():page()));};
 draw();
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
  const li=el('li',{class:'pw-stepcard'},el('header',{},el('span',{class:'handle','aria-hidden':'true'},icon('drag',{size:20})),el('b',{},''),
    button(icon('delete',{size:20}),()=>{li.remove();if(!box.children.length)box.append(card(''));renumber();},{class:'pw-ib flat del',title:'Delete'}),
    button(icon('dots-vertical',{size:20}),()=>{menu.hidden=!menu.hidden;},{class:'pw-ib flat menu',title:'More','aria-haspopup':'menu'}),menu),area);
  menu.append(...[['Move up',()=>{if(li.previousElementSibling)box.insertBefore(li,li.previousElementSibling);}],['Move down',()=>{if(li.nextElementSibling)box.insertBefore(li.nextElementSibling,li);}],
   ['Add a step below',()=>{li.after(card(''));}]].map(([t,f])=>button(t,()=>{f();menu.hidden=true;renumber();},{role:'menuitem'})));
  return li;};
 for(const t of steps.length?steps:[''])box.append(card(t));renumber();
 const node=el('div',{},box,el('div',{class:'pw-addrow'},button('+ Add a step',()=>{box.append(card(''));renumber();box.lastChild.querySelector('textarea').focus();},{class:'pw-btn ok'})));
 node.values=()=>[...box.querySelectorAll('textarea')].map(t=>t.value.trim()).filter(Boolean);
 return node;
}
// A picker of categories, tags or tools (Mealie's organizer selects): chips with the names, a list to add from.
function organizerPicker(label,options,chosen){
 const values=[...chosen],chips=el('div',{class:'pw-pchips'}),name=id=>options.find(o=>o.id===id)?.name||'Removed';
 const pick=select([['','Add…'],...options.map(o=>[o.id,o.name])],'',{'aria-label':label});
 const draw=()=>chips.replaceChildren(...values.map((v,i)=>el('span',{class:'pw-chip'},name(v),button(icon('close',{size:14}),()=>{values.splice(i,1);draw();},{'aria-label':'Remove '+name(v)}))));
 pick.addEventListener('change',()=>{if(pick.value&&!values.includes(pick.value))values.push(pick.value);pick.value='';draw();});
 draw();const node=el('div',{class:'pw-picker2'},chips,pick);node.values=()=>[...values];return node;
}
const URL_RE=/^https?:\/\/\S+$/;
// The recipe image card (Mealie's "Recipe Image"): Upload a PNG or JPEG of at most 512 KB, previewed in the card
// before it is sent; Remove the uploaded one. The page keeps showing the recipe's own picture or drawing.
function imageCard(r,caption){
 if(document.querySelector('dialog[open]:not(.pw-sheet)'))return;
 const file=el('input',{type:'file',accept:'image/png,image/jpeg','aria-label':'Choose a picture'}),preview=el('img',{class:'pw-rp-preview',alt:'',hidden:true});
 const error=el('p',{role:'alert',class:'form-error'});let blob=null;
 const d=el('dialog',{class:'pw-rp-imgcard','aria-label':'Recipe Image','data-operation':TOOLS.imageSet});
 const fail=(text,code)=>{error.textContent=text;error.dataset.code=code;};
 const upload=button([icon('cloud-upload',{size:18}),el('span',{},'Upload')],async()=>{
  error.textContent='';delete error.dataset.code;const f=file.files[0];
  if(!f){fail('Choose a picture first.','form_check');return;}
  if(!['image/png','image/jpeg'].includes(f.type)){fail('Choose a PNG or JPEG picture.','form_check');return;}
  if(f.size>512*1024){fail('Pictures can be at most 512 KB.','form_check');return;}
  upload.lastChild.textContent='Uploading…';d.setAttribute('aria-busy','true');
  try{const bytes=new Uint8Array(await f.arrayBuffer());
   const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
   let bin='';for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
   const x=await recipeWrite(r,TOOLS.imageSet,{id:r.id,filename:f.name.slice(-160)||'picture',mime_type:f.type,base64:btoa(bin),sha256:sha},{silent:true});
   caption.textContent=photoCaption(x.image);announce('Photo uploaded.');d.close();}
  catch(e){if(e.code==='invalid_state'){imageRefused=e.message;upload.disabled=true;upload.title=e.message;}fail(e.message,e.code||'request_failed');}
  finally{if(upload.isConnected)upload.lastChild.textContent='Upload';d.removeAttribute('aria-busy');}
 },{class:'pw-btn info',disabled:!!imageRefused,title:imageRefused||null});
 file.addEventListener('change',()=>{error.textContent='';if(blob)URL.revokeObjectURL(blob);blob=null;const f=file.files[0];
  if(f&&['image/png','image/jpeg'].includes(f.type)){blob=URL.createObjectURL(f);preview.src=blob;preview.hidden=false;}else preview.hidden=true;});
 const current=UI.selected?.id===r.id?UI.selected.image:r.image;
 const remove=current&&has(TOOLS.imageRemove)?button([icon('delete',{size:18}),el('span',{},'Remove')],()=>{d.close();
  confirmDialog('Remove the uploaded photo of '+r.title+'?',TOOLS.imageRemove,{id:r.id},current.filename,()=>{caption.textContent='';return stayOn(r.id);},'Remove photo');},{class:'pw-btn bad'}):null;
 d.append(el('header',{},icon('file-image',{size:24}),el('h2',{},'Recipe Image')),
  el('p',{class:'muted'},'Uploaded photos are stored with the household; this page shows the recipe’s own picture.'),
  ...[current?el('p',{},photoCaption(current)):null,file,preview,error,
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Close'),remove,upload)].filter(Boolean));
 const back=focusMemo(document.activeElement);
 d.addEventListener('close',()=>{if(blob)URL.revokeObjectURL(blob);d.remove();restoreFocus(back);});document.body.append(d);d.showModal();
}
async function recipeEditor(r){
 const since=moves;
 const [ingredients,known,orgs]=await Promise.all([allIngredients(),allRecipes().catch(()=>[]),has(TOOLS.organizersList)?UI.call(TOOLS.organizersList,{}).catch(()=>null):null]),byId=new Map(ingredients.map(i=>[i.id,i]));
 const title=textInput(r?.title,{required:true}),servings=numberInput(r?.base_servings??r?.servings??4,{min:1,max:200,required:true});
 const yieldText=textInput(r?.yield_text,{maxlength:'120',placeholder:'For example: 1 loaf'}),description=el('textarea',{rows:4,maxlength:'2000'},r?.description||'');
 const url=textInput(r?.original_url,{maxlength:'500',inputmode:'url'});
 const active=numberInput(r?.active_minutes,{min:0}),total=numberInput(r?.total_minutes,{min:0});
 const tagOptions=[...new Set(known.flatMap(x=>x.tags))].sort();
 // The parts the JSON view can replace are drawn by fill(): steps, lines, the method, the keywords and the organizers.
 const stepsBox=el('div',{}),methodBox=el('div',{}),tagsBox=el('div',{}),orgBoxes={category_ids:el('div',{}),tag_ids:el('div',{}),tool_ids:el('div',{})};
 let steps,methods,tags;const orgPick={};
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
 const fill=v=>{
  steps=stepCards(v.steps||[]);stepsBox.replaceChildren(steps);
  methods=chipPicker({label:'Method',options:enumOf(TOOLS.create,'method_tags'),chosen:v.method_tags||[]});methodBox.replaceChildren(methods);
  tags=chipPicker({label:'Tags',options:tagOptions,chosen:v.tags||[],free:true});tagsBox.replaceChildren(tags);
  for(const [k,kind,label] of [['category_ids','categories','Categories'],['tag_ids','tags','Tags'],['tool_ids','tools','Tools']]){orgPick[k]=organizerPicker(label,orgs?.[kind]||[],v[k]||[]);orgBoxes[k].replaceChildren(orgPick[k]);}
  for(const x of lines.querySelectorAll('[data-line]'))x.remove();
  for(const l of v.lines?.length?v.lines:[{}])addLine(l.ingredient_id?l:null);
 };
 fill({steps:r?.steps,method_tags:r?.method_tags,tags:r?.tags,lines:r?.lines,category_ids:r?.category_ids,tag_ids:r?.tag_ids,tool_ids:r?.tool_ids});
 const readLines=()=>{const out=[...lines.querySelectorAll('[data-line]')].map(x=>x.read()).filter(Boolean);if(!out.length)throw Error('Add at least one ingredient.');return out;};
 const opt=x=>{const t=x.value.trim();return t===''?null:t;};
 const read=()=>{const u=opt(url);if(u!=null&&!URL_RE.test(u))throw Object.assign(Error('Enter a full web address, beginning with http or https.'),{code:'form_check'});
  return {title:title.value.trim(),servings:Number(servings.value),lines:readLines(),method_tags:methods.values(),steps:steps.values(),tags:tags.values(),
   active_minutes:active.value===''?null:Number(active.value),total_minutes:total.value===''?null:Number(total.value),description:opt(description),yield_text:opt(yieldText),original_url:u};};
 const readOrgs=()=>Object.fromEntries(Object.keys(orgBoxes).map(k=>[k,orgPick[k].values()]));
 if(moved(since))return;
 if(r){routeEdit=true;scheduleSync();}
 const caption=el('span',{});
 const head=r?recipeHead(r,{editing:true}):null;
 if(head){const p=head.querySelector('.pw-rp-photo');p.replaceChildren(caption);caption.textContent=photoCaption(r.image);}
 const n=r?.nutrition;
 const card=(h,picker,node)=>el('section',{class:'pw-ecard','data-picker':picker},el('h3',{},h),node);
 const jsonText=el('textarea',{class:'pw-rp-json',spellcheck:'false','aria-label':'Recipe JSON',wrap:'off'}),gutter=el('pre',{class:'pw-rp-gutter','aria-hidden':'true'});
 const syncGutter=()=>{gutter.textContent=jsonText.value.split('\n').map((x,i)=>String(i+1)).join('\n');gutter.scrollTop=jsonText.scrollTop;};
 jsonText.addEventListener('input',syncGutter);jsonText.addEventListener('scroll',()=>{gutter.scrollTop=jsonText.scrollTop;});
 const jsonView=el('div',{class:'pw-rp-jsonview',hidden:true},gutter,jsonText);
 const formFields=[field('Title',title),el('div',{class:'pw-inline'},el('label',{},'Serves',servings),el('label',{},'Yield text',yieldText)),
   el('div',{class:'pw-inline'},el('label',{},'Total minutes',total),el('label',{},'Active minutes',active)),
   el('label',{class:'field'},el('span',{},'Description'),description),
   r?el('div',{class:'pw-rp-imgrow'},has(TOOLS.imageSet)?button([icon('file-image',{size:18}),el('span',{},'Image')],()=>imageCard(r,caption),{class:'pw-btn info','aria-haspopup':'dialog'}):el('span',{}),
    el('span',{class:'pw-rp-ownerro'},el('small',{},'Owner'),r.owner?.display_name||'Household recipe')):null,
   field('Ingredients',lines),
   el('div',{class:'pw-ecols'},el('div',{class:'side'},
     orgs?card('Categories','categories',orgBoxes.category_ids):null,orgs?card('Tags','org-tags',orgBoxes.tag_ids):null,orgs?card('Required Tools','tools',orgBoxes.tool_ids):null,
     card('Method','method',methodBox),card('Keywords','tags',tagsBox),
     r?el('section',{class:'pw-ecard pw-rp-nutri'},el('h3',{},'Nutrition'),el('p',{class:'muted'},'Per serving, calculated from the ingredients.'),n?nutritionBlock(n,r.missing_for,r):el('p',{class:'muted'},'Not known for every ingredient.')):null),
    el('section',{class:'main','data-steps':''},el('h3',{},'Instructions'),stepsBox)),
   el('label',{class:'field'},el('span',{},'Original URL'),url)].filter(Boolean);
 const wrap=el('div',{class:'pw-rp-formfields'},...formFields);
 const d=formDialog({since,title:r?'Edit recipe':'New recipe',tool:r?TOOLS.update:TOOLS.create,submitLabel:r?'Save changes':'Save recipe',note:r?'Saving adds a revision; earlier revisions stay readable.':null,
  page:true,head,onClose:()=>{if(r){routeEdit=false;scheduleSync();}},
  fields:[wrap,jsonView],
  build:()=>{const v=read();const o=readOrgs();
   return {...Object.fromEntries(Object.entries(v).filter(([k,x])=>!(['description','yield_text','original_url'].includes(k)&&x==null))),...Object.fromEntries(Object.entries(o).filter(([,x])=>x.length))};},
  after:x=>{recipeOpen=true;routeEdit=false;return UI.navigate('recipes').then(()=>UI.select(x.id)).then(()=>{document.body.dataset.pwRecipe='open';scheduleSync();});}});
 if(!d||!r)return;
 // Editing an existing recipe: Archive · JSON · Close · Save, as Mealie's row on the picture's foot. Save sends the
 // changed content (recipes.update) and then, when they changed, the categories, tags and tools (recipes.organize);
 // with JSON on it sends the JSON (recipes.json.set).
 const form=d.querySelector('form'),error=form.querySelector('.form-error'),submit=d.querySelector('button[type=submit]');
 let jsonOn=false,jsonLoaded=null,contentSaved=false;
 const jsonBtn=button([icon('code-json',{size:18}),el('span',{},'JSON')],async()=>{
  error.textContent='';delete error.dataset.code;
  if(!jsonOn){const s=moves;const j=await UI.call(TOOLS.jsonGet,{id:r.id});if(moved(s)||!d.isConnected)return;
   jsonLoaded=j.json;jsonText.value=j.json;syncGutter();jsonOn=true;wrap.hidden=true;jsonView.hidden=false;jsonBtn.setAttribute('aria-pressed','true');jsonText.focus();return;}
  if(jsonText.value!==jsonLoaded){let v;try{v=JSON.parse(jsonText.value);if(!v||typeof v!=='object'||Array.isArray(v))throw Error('it is not an object');}
   catch(e){error.textContent='The JSON cannot be read: '+e.message;error.dataset.code='form_check';return;}
   if('title' in v)title.value=v.title??'';if('servings' in v)servings.value=v.servings??'';if('yield_text' in v)yieldText.value=v.yield_text??'';if('description' in v)description.value=v.description??'';
   if('original_url' in v)url.value=v.original_url??'';if('active_minutes' in v)active.value=v.active_minutes??'';if('total_minutes' in v)total.value=v.total_minutes??'';
   const cur={...readOrgs(),steps:steps.values(),method_tags:methods.values(),tags:tags.values(),lines:null};
   fill({...cur,...Object.fromEntries(['steps','method_tags','tags','category_ids','tag_ids','tool_ids'].filter(k=>Array.isArray(v[k])).map(k=>[k,v[k]])),
    lines:Array.isArray(v.lines)?v.lines:(()=>{try{return readLines();}catch(e){return [];}})()});}
  jsonOn=false;wrap.hidden=false;jsonView.hidden=true;jsonBtn.setAttribute('aria-pressed','false');
 },{class:'pw-rp-json-toggle','aria-pressed':'false',disabled:!has(TOOLS.jsonGet)||!has(TOOLS.jsonSet)});
 const archive=has(TOOLS.update)?button([icon('archive-arrow-down',{size:18}),el('span',{},'Archive')],()=>confirmDialog('Archive '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:true}},'It stays readable and stays in past plans.',()=>{const p=document.querySelector('.pw-formpage');if(p){p.dataset.left='1';p.close();}recipeOpen=true;routeEdit=false;return UI.navigate('archived');},'Archive recipe'),{class:'pw-rp-archive'}):null;
 d.querySelector('.pw-editbar .form-actions').prepend(...[archive,jsonBtn].filter(Boolean));
 const finish=async x=>{d.dataset.left='1';d.dataset.saved='1';d.close();recipeOpen=true;routeEdit=false;await UI.select(r.id);document.body.dataset.pwRecipe='open';scheduleSync();announce(x);};
 d.addEventListener('submit',async e=>{
  e.preventDefault();e.stopPropagation();if(submit.disabled)return;error.textContent='';delete error.dataset.code;
  const label=submit.textContent;submit.disabled=true;submit.textContent='Saving…';d.setAttribute('aria-busy','true');
  try{
   if(jsonOn){await write(TOOLS.jsonSet,{id:r.id,json:jsonText.value},{silent:true});await finish('Saved: the recipe from its JSON.');return;}
   const v=read(),o=readOrgs();
   const before={title:r.title,servings:r.base_servings,lines:r.lines.map(l=>({ingredient_id:l.ingredient_id,quantity:l.as_written.quantity,unit:l.as_written.unit,optional:l.optional,...(l.note?{note:l.note}:{})})),
    method_tags:r.method_tags,steps:r.steps,tags:r.tags,active_minutes:r.active_minutes,total_minutes:r.total_minutes,description:r.description,yield_text:r.yield_text,original_url:r.original_url};
   const patch=contentSaved?{}:Object.fromEntries(Object.entries(v).filter(([k,x])=>JSON.stringify(x)!==JSON.stringify(before[k])));
   const orgChanged=has(TOOLS.organize)&&orgs&&Object.keys(o).some(k=>JSON.stringify(o[k])!==JSON.stringify(r[k]||[]));
   if(!Object.keys(patch).length&&!orgChanged)throw Object.assign(Error(contentSaved?'The recipe is saved; nothing else changed.':'No changes to save.'),{code:'form_check'});
   if(Object.keys(patch).length){const args={id:r.id,patch};const p=schemaProblem(schemas.get(TOOLS.update),args);if(p)throw Object.assign(Error(p),{code:'form_check'});
    await write(TOOLS.update,args,{silent:true});contentSaved=true;}
   if(orgChanged){try{await write(TOOLS.organize,{id:r.id,...o},{silent:true});}
    catch(x){throw Object.assign(Error(contentSaved&&Object.keys(patch).length?'Saved the recipe; categories not saved: '+x.message:x.message),{code:x.code});}}
   await finish('Saved: Save changes.');
  }catch(x){if(d.isConnected){error.textContent=x.message;error.dataset.code=x.code||'request_failed';}}
  finally{submit.disabled=false;submit.textContent=label;d.removeAttribute('aria-busy');}
 },true);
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
// Layout of the recipe page and editor (class prefix pw-rp-; rules for the earlier pw-rhead, pw-lastmade, pw-iconbar
// classes of this page are overridden here, after the base sheet).
addCss(`
.pw-rhead .left{gap:12px}
.pw-rhead h2{font-size:24px;line-height:1.25}
.pw-rp-stars .pw-star{width:40px;height:40px}
.pw-rp-stars .pw-icon{color:var(--accent)}
.pw-rp-owner{display:flex;align-items:center;gap:10px;font-size:15px;color:#212121}
.pw-rp-desc{margin:0;width:100%;text-align:left;font-size:15px;line-height:1.5;color:#212121;white-space:pre-line;overflow-wrap:anywhere}
.pw-rp-rule{width:100%;border:0;border-top:1px solid #e0e0e0;margin:2px 0}
.pw-rp-facts{display:flex;width:100%;align-items:center;justify-content:center;gap:24px;flex-wrap:wrap}
.pw-rp-yield{display:flex;align-items:center;gap:10px;color:var(--accent);margin-right:auto}
.pw-rp-facts>.pw-rp-yield:only-child{margin:0 auto}
.pw-rp-yield>div,.pw-rp-times>div{display:grid;text-align:left;color:#424242;font-size:15px;line-height:1.35}
.pw-rp-yield strong,.pw-rp-times strong{font-size:16px;color:#424242}
.pw-rp-times{display:flex;gap:22px}
.pw-lastmade{gap:10px;padding:0 4px 0 14px}
.pw-lastmade>.pw-icon{color:var(--accent)}
.pw-lmplus{display:inline-grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--accent)}
.pw-lmplus:hover{background:var(--soft)}.pw-lmplus:disabled{opacity:.45}
.pw-rhead .right .pw-iconbar.pw-rp-buttons{top:380px;bottom:auto;gap:4px}
.pw-rp-round,body[data-app=platewright] .pw-rp-round{background:var(--info);color:#fff;box-shadow:var(--el1)}
body[data-app=platewright] .pw-rp-round:hover{background:#285fa6}
body[data-app=platewright] .pw-rp-round:disabled{opacity:.5;cursor:not-allowed}
body[data-app=platewright] .pw-rp-round.pw-heart[aria-pressed=true]{color:#fff}
.pw-rp-menu.archive .pw-kmenu>button:last-child{color:var(--bad)}.pw-rp-menu.archive .pw-kmenu>button:last-child .pw-icon{color:var(--bad)}
.pw-rp-photo{margin:28px 12px 0;font-size:13px;color:#616161;text-align:right}.pw-rp-photo:empty{display:none}
.pw-seg .pw-rp-beaker{display:inline-grid;place-items:center;padding:0 2px 0 8px;background:#fff;color:var(--serve)}
.pw-rp-colhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 0 8px}
.pw-rp-colhead h3{font-size:21px;font-weight:400;color:#424242;margin:0}
.pw-rcols>section>.pw-rp-colhead h3{margin:0}
body[data-app=platewright] .pw-rp-copy{color:#424242}
.pw-rp-cook{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:var(--accent);font-size:14px;padding:6px 8px;border-radius:4px}
.pw-rp-cook:hover{background:var(--soft)}
.pw-rp-foot{display:flex;flex-direction:column;align-items:flex-end;gap:16px;margin:16px 0 8px}
.pw-rp-url{display:inline-block;padding:6px 10px;border-radius:4px;background:var(--serve);color:#fff;font-size:13px;text-decoration:none;box-shadow:var(--el1)}
.pw-rp-awake{display:inline-flex;align-items:center;gap:10px;font-size:16px;color:#212121}
.pw-rp-awake input{appearance:none;width:36px;height:14px;border-radius:7px;background:#bdbdbd;position:relative;margin:0 4px;cursor:pointer}
.pw-rp-awake input::after{content:"";position:absolute;top:-5px;left:-4px;width:24px;height:24px;border-radius:50%;background:#fafafa;box-shadow:var(--el1);transition:left .15s}
.pw-rp-awake input:checked{background:#9fd0b6}.pw-rp-awake input:checked::after{left:16px;background:var(--accent)}
.pw-rp-awake input:disabled{opacity:.45;cursor:not-allowed}.pw-rp-awake small{color:#757575;font-size:12px}
.pw-rp-commentsect .pw-sect .pw-icon{color:#424242}
.pw-rp-comments{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:14px}
.pw-rp-comments>li{display:flex;gap:12px;align-items:flex-start}.pw-rp-comments>li.pw-rp-none{color:#757575;font-size:15px}
.pw-rp-comments .body{flex:1;min-width:0}.pw-rp-comments .who{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pw-rp-comments .who small{color:#757575}.pw-rp-comments .who .pw-kebab{margin-left:auto}
.pw-rp-comments .who .pw-round{width:32px;height:32px}
.pw-rp-comments p{margin:4px 0 0;font-size:15px;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere}
.pw-rp-newcomment{display:grid;gap:6px;margin-left:44px}
.pw-rp-newcomment textarea{width:100%;min-height:64px;font:inherit;font-size:16px;padding:10px 14px;border:1px solid #9e9e9e;border-radius:4px;resize:vertical;box-sizing:border-box}
.pw-rp-submit{justify-self:end;display:inline-flex;align-items:center;gap:6px}
.pw-rp-own{margin-top:40px}.pw-rp-own .pw-icon{color:#424242}
.pw-rp-allergens{display:grid;gap:4px}
.pw-rp-tl{width:min(880px,calc(100vw - 24px));max-height:calc(100vh - 48px);padding:0!important;overflow:hidden}
.pw-rp-tl[open]{display:flex;flex-direction:column}
.pw-rp-tl>.pw-rp-tlist{overflow:auto;flex:1;min-height:0}
.pw-rp-tl>header,.pw-rp-imgcard>header{display:flex;align-items:center;gap:16px;padding:12px 16px;background:var(--accent);color:#fff}
.pw-rp-tl>header h2,.pw-rp-imgcard>header h2{margin:0;font-size:20px;font-weight:400;color:#fff}
.pw-rp-tlist{list-style:none;margin:0;padding:16px;display:grid;gap:14px;position:relative}
.pw-rp-tlist>li{display:grid;grid-template-columns:minmax(0,1fr) 40px minmax(0,1.3fr);gap:12px;align-items:center}
.pw-rp-tlist>li.pw-rp-none{display:block;color:#757575}
.pw-rp-day{justify-self:end;display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:4px;background:#eeeeee;font-size:13px}
.pw-rp-tlist .dot{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--accent);color:#fff}
.pw-rp-tlist .card{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:4px;box-shadow:var(--el1);background:#fff}
.pw-rp-tlist .card strong{display:block;font-size:16px;font-weight:400}.pw-rp-tlist .card small{color:#757575}.pw-rp-tlist .card p{margin:4px 0 0}
.pw-rp-tl>.form-actions{padding:8px 16px 12px;border-top:1px solid #e0e0e0}
.pw-rp-imgcard{width:min(420px,calc(100vw - 24px));padding:0!important}
.pw-rp-imgcard>p,.pw-rp-imgcard>input,.pw-rp-imgcard>.form-error{margin:12px 16px}
.pw-rp-imgcard>.form-actions{padding:8px 16px 12px;display:flex;gap:8px;justify-content:flex-end}
.pw-rp-imgcard button{display:inline-flex;align-items:center;gap:6px}
.pw-rp-preview{display:block;max-width:calc(100% - 32px);max-height:200px;margin:0 16px;object-fit:contain}
.pw-rp-lines .pw-checks{display:grid;gap:4px}
.pw-rp-imgrow{display:flex;align-items:center;justify-content:space-between;gap:12px}
.pw-rp-imgrow .pw-btn{display:inline-flex;align-items:center;gap:6px}
.pw-rp-ownerro{display:grid;text-align:right;font-size:15px}.pw-rp-ownerro small{color:#757575;font-size:12px}
.pw-editbar .form-actions button{display:inline-flex;align-items:center;gap:6px}
body[data-app=platewright] .pw-editbar .form-actions>button.pw-rp-archive{background:var(--bad);color:#fff}
body[data-app=platewright] .pw-editbar .form-actions>.pw-rp-json-toggle{background:var(--info);color:#fff}
body[data-app=platewright] .pw-editbar .form-actions>.pw-rp-json-toggle[aria-pressed=true]{background:#1d4a82}
.pw-rp-jsonview{display:grid;grid-template-columns:auto minmax(0,1fr);border:1px solid #bdbdbd;border-radius:4px;overflow:hidden;height:min(70vh,640px)}
.pw-rp-jsonview[hidden]{display:none}
.pw-rp-gutter{margin:0;padding:10px 8px;background:#f5f5f5;color:#9e9e9e;text-align:right;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;overflow:hidden;user-select:none}
.pw-rp-json{margin:0;border:0!important;border-radius:0!important;padding:10px!important;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace!important;resize:none;height:100%;width:100%;box-sizing:border-box;white-space:pre;tab-size:2}
.pw-rp-formfields{display:grid;gap:16px}.pw-rp-formfields[hidden]{display:none}
.pw-rp-formfields textarea{font:inherit;font-size:16px}
.pw-rp-cookmode{padding-top:8px}
.pw-rp-cookbar{display:flex;align-items:center;gap:12px}.pw-rp-cookbar h2{flex:1;font-size:22px;font-weight:400;margin:0}
.pw-rp-cookcols{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:28px;margin-top:12px}
.pw-rp-cookcols>section>h3{font-size:22px;font-weight:400;color:#424242;margin:4px 0 14px}
.pw-rp-cooking>summary{font-size:20px;color:#424242;cursor:pointer;margin:4px 0 8px;list-style:none}
.pw-rp-cooksteps li{cursor:pointer;outline-offset:2px}
.pw-rp-cooksteps li.current{box-shadow:0 0 0 2px var(--accent),var(--el1);background:var(--soft)}
.pw-rp-made{display:inline-flex;align-items:center;gap:6px}
@media(min-width:761px){.pw-rp-cooking>summary{pointer-events:none}}
@media(max-width:760px){
 .pw-rhead .right>.pw-thumb.hero{height:220px}
 .pw-rhead .right .pw-iconbar.pw-rp-buttons{order:1;position:static;justify-content:flex-end}
 .pw-rhead .right>.pw-rp-photo{order:2;margin:0}
 .pw-rp-stars .pw-star{width:44px;height:44px}
 .pw-rp-facts{gap:14px}
 .pw-rp-times{gap:14px}
 .pw-rp-newcomment{margin-left:0}
 .pw-rp-cookcols{grid-template-columns:minmax(0,1fr);gap:8px}
 .pw-rp-cooking>summary{list-style:revert}
 .pw-rp-tlist>li{grid-template-columns:minmax(0,1fr);gap:6px}.pw-rp-day{justify-self:start}.pw-rp-tlist .dot{display:none}
 .pw-rp-jsonview{height:60vh}
 .pw-editbar .form-actions{flex-wrap:wrap;justify-content:center}
}
@media print{
 body[data-app=platewright] .sidebar,body[data-app=platewright] .toolbar,body[data-app=platewright] #status,.pw-rp-buttons,.pw-chiprow,.pw-rp-foot,.pw-rp-newcomment,.pw-rp-copy,.pw-rp-cook,.pw-lmplus{display:none!important}
}
`);


// Mealie's recipe home: a filter bar, the "Recipes" header with its action, one grid of cards (picture on top,
// title, a short line), more cards loaded as the end of the grid is reached.
const searchBox=()=>document.querySelector('.toolbar input[type=search]');
function recipeCard(r,ui){
 return el('button',{type:'button',class:'pw-rcard','data-record-id':r.id,'aria-pressed':String(ui.selected?.id===r.id&&recipeOpen),
   onclick:()=>{savedScroll=window.scrollY;recipeOpen=true;routeEdit=false;ui.select(r.id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();}).catch(ui.error);}},
  thumb(r.id,r.title,'card'),el('span',{class:'body'},el('strong',{},r.title),
   el('small',{},[r.total_minutes?r.total_minutes+' min':null,'serves '+r.servings,r.variant_of?'variant':null].filter(Boolean).join(' · ')),
   r.contains.length?el('small',{},'Contains '+r.contains.map(words).join(', ')):el('small',{},'None of the nine allergens'),
   el('span',{class:'tag'},courseOf(r))));
}
// The recipe box's own search field, Add Filter and the active filters as chips (Mealie's row over the grid). The
// filters are the ones recipes.search takes (allergen-free, diet, tags, total time) and are sent with every page read.
let recipeFilters={allergen_free:[],strict:false,diet:[],tags:[],max_total_minutes:null},rsearchFocused=false;
const filterArgs=()=>({...(recipeFilters.allergen_free.length?{allergen_free:recipeFilters.allergen_free,...(recipeFilters.strict?{strict:true}:{})}:{}),
 ...(recipeFilters.diet.length?{diet:recipeFilters.diet}:{}),...(recipeFilters.tags.length?{tags:recipeFilters.tags}:{}),
 ...(recipeFilters.max_total_minutes!=null?{max_total_minutes:recipeFilters.max_total_minutes}:{})});
const filterChips=()=>[...recipeFilters.allergen_free.map(a=>['allergen_free',a,'No '+words(a)+(recipeFilters.strict?' (strict)':'')]),...recipeFilters.diet.map(d=>['diet',d,cap(d)]),
 ...recipeFilters.tags.map(t=>['tags',t,'Tag: '+t]),...(recipeFilters.max_total_minutes!=null?[['max_total_minutes',null,'At most '+recipeFilters.max_total_minutes+' min']]:[])];
async function filterDialog(ui){
 const since=moves;
 const tags=[...new Set((await allRecipes()).filter(r=>r.state==='active').flatMap(r=>r.tags))].sort();
 const allergens=checks(ALLERGENS.map(a=>[a,cap(a)]),recipeFilters.allergen_free),strict=el('input',{type:'checkbox',checked:recipeFilters.strict});
 const diets=checks(DIETS.map(d=>[d,cap(d)]),recipeFilters.diet),tagBox=checks(tags.map(t=>[t,t]),recipeFilters.tags);
 const minutes=numberInput(recipeFilters.max_total_minutes??'',{min:0,step:'1','aria-label':'At most minutes in all'});
 const d=el('dialog',{'aria-label':'Filters',class:'pw-filterdlg'});
 const form=el('form',{},el('h2',{},'Filters'),el('div',{class:'fields'},
   el('section',{class:'pw-fsect','data-filter':'allergen_free'},el('h3',{},'Free of'),allergens,el('label',{class:'pw-checks'},strict,'Strict: leave out “may contain” too')),
   el('section',{class:'pw-fsect','data-filter':'diet'},el('h3',{},'Diet'),diets),el('section',{class:'pw-fsect','data-filter':'tags'},el('h3',{},'Tags'),tagBox),
   el('section',{class:'pw-fsect','data-filter':'time'},el('h3',{},'Total time'),el('label',{class:'pw-inline'},'At most',minutes,'minutes'))),
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Cancel'),el('button',{type:'submit'},'Apply')));
 form.addEventListener('submit',e=>{e.preventDefault();const m=minutes.value===''?null:Math.max(0,Math.round(Number(minutes.value)));
  recipeFilters={allergen_free:allergens.values(),strict:strict.checked,diet:diets.values(),tags:tagBox.values(),max_total_minutes:Number.isFinite(m)?m:null};d.close();ui.refresh().catch(ui.error);});
 if(moved(since)||document.querySelector('dialog[open][data-operation],dialog.pw-filterdlg[open]'))return;
 d.append(form);d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
function recipeList(shown,ui){
 const pane=el('div',{class:'pw-pane'}),archived=ui.section==='archived';
 // Coming back from a recipe to the grid (Back, or the drawer's Recipes) returns to the card that was opened,
 // reading the further pages again when the card was on one of them.
 const backY=document.body.dataset.pwRecipe==='open'&&!recipeOpen?savedScroll:0;
 document.body.dataset.pwRecipe=recipeOpen?'open':'closed';
 const box=searchBox();
 // The field mirrors the app bar's search (one query, sent with the list read); typing keeps the focus here.
 const find=el('input',{type:'search',class:'pw-rsearch-input',placeholder:'Search','aria-label':'Search the recipe box',value:box?.value||''});
 find.addEventListener('input',()=>{rsearchFocused=true;if(box){box.value=find.value;box.dispatchEvent(new Event('input'));}});
 find.addEventListener('blur',()=>{setTimeout(()=>{if(!document.querySelector('.pw-rsearch-input:focus'))rsearchFocused=false;},0);});
 if(rsearchFocused)setTimeout(()=>{if(find.isConnected){find.focus();find.setSelectionRange(find.value.length,find.value.length);}},0);
 const chips=archived?[]:filterChips();
 pane.append(el('div',{class:'pw-rsearch'},el('span',{class:'ic','aria-hidden':'true'},'⌕'),find,
  archived?null:button('Add Filter',()=>filterDialog(ui),{class:'pw-btn info','aria-haspopup':'dialog'})));
 if(chips.length)pane.append(el('div',{class:'pw-fchips','aria-label':'Active filters'},chips.map(([k,v,label])=>el('span',{class:'pw-chip'},label,button('✕',()=>{
   if(k==='max_total_minutes')recipeFilters.max_total_minutes=null;else recipeFilters[k]=recipeFilters[k].filter(x=>x!==v);return ui.refresh();},{'aria-label':'Remove filter '+label}))),
   button('Clear filters',()=>{recipeFilters={allergen_free:[],strict:false,diet:[],tags:[],max_total_minutes:null};return ui.refresh();},{class:'pw-btn plain'})));
 pane.append(el('div',{class:'pw-rhead-bar'},el('h3',{},el('span',{class:'ic','aria-hidden':'true'},archived?'▣':'❦'),archived?'Archived recipes':'Recipes')));
 const grid=el('div',{class:'pw-rgrid'});
 const add=rs=>grid.append(...rs.map(r=>recipeCard(r,ui)));
 add(shown);if(!archived)add(recipeMore.items);
 pane.append(grid);
 // Further pages: read when the end of the grid comes into view (or with the button), each from the
 // next_offset the last page returned.
 if(!archived&&recipeMore.next!==null){
  const more=button('Load more recipes',()=>loadMore(ui,add,more),{class:'pw-btn plain','data-next':String(recipeMore.next)});
  const foot=el('div',{class:'pw-more-recipes'},more);pane.append(foot);
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&foot.isConnected)loadMore(ui,add,more).catch(ui.error);else if(!foot.isConnected)io.disconnect();},{rootMargin:'200px'});io.observe(foot);}
 }
 if(backY>0){savedScroll=0;const more=pane.querySelector('.pw-more-recipes button');
  setTimeout(async()=>{try{for(let n=0;n<100&&more&&pane.isConnected&&recipeMore.next!==null&&document.documentElement.scrollHeight<backY+innerHeight;n++){if(recipeMore.loading)await new Promise(r=>setTimeout(r,50));else await loadMore(ui,add,more);}}catch(e){/* the grid stays as it is */}
   if(pane.isConnected&&!recipeOpen)window.scrollTo(0,backY);},0);}
 const all=shown.length+(archived?0:recipeMore.items.length);
 if(!all||!grid.children.length){
  pane.append(el('div',{class:'empty'},el('h3',{},'No recipes here'),el('p',{},box?.value?'Nothing matches “'+box.value+'”'+(chips.length?' with these filters.':'.'):chips.length?'No recipe matches these filters.':'Try a different search.'),
   box?.value?button('Clear search',()=>{box.value='';box.dispatchEvent(new Event('input'));}):null));
 }
 return pane;
}
async function loadMore(ui,add,more){
 if(recipeMore.loading||recipeMore.next===null)return;
 recipeMore.loading=true;more.disabled=true;const at=recipeMore;
 try{
  const box=searchBox(),args={limit:PAGE,offset:recipeMore.next,...filterArgs(),...(box?.value?{query:box.value}:{})};
  const r=await ui.call(TOOLS.search,args);if(at!==recipeMore)return;
  learnTitles(r.items);recipeMore.items.push(...r.items);recipeMore.next=r.next_offset??null;add(r.items);
  if(recipeMore.next===null)more.parentElement?.remove();else more.dataset.next=String(recipeMore.next);
 }finally{at.loading=false;more.disabled=false;}
}

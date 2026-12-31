
// ---- Activity --------------------------------------------------------------------------------------
const KIND_WORDS={'plan.changed':'Plan','guest.changed':'Guests','pantry.changed':'Pantry','shopping.changed':'Shopping list','member.updated':'Needs','recipe.added':'Recipes'};
// Mealie's timeline: a page title, Filter at the right, a line down the middle with the cards alternating on
// either side and the day on the line. Mealie's timeline is one recipe's events; Platewright's is every change
// other members made, so a card carries the recipe's picture when it is about a recipe or a planned meal.
function activityView(shown,ui){
 const all=ui.aux.notifications?.notifications,pane=el('div',{class:'pw-pane'});
 if(!all)return el('div',{class:'empty'},el('h3',{},'Activity is not available'));
 const since=ui.aux.activitySince,pics=ui.aux.activityPictures||new Map();
 pane.append(pageTitle('timeline','Household timeline','What other members of the household changed, newest first.'));
 // Filters by person and by kind of change; they only narrow what this read returned.
 const people=[...new Set(all.map(x=>x.by).filter(Boolean))],kinds=[...new Set(all.map(x=>x.kind))];
 const who=select([['','Everyone'],...people.map(p=>[p,memberName(p)]),...(all.some(x=>!x.by)?[['none','Not a member']]:[])],activityWho,{'aria-label':'Who'});
 const kind=select([['','Every kind'],...kinds.map(k=>[k,KIND_WORDS[k]||cap(k)])],activityKind,{'aria-label':'Kind of change'});
 who.addEventListener('change',()=>{activityWho=who.value;rerender();});kind.addEventListener('change',()=>{activityKind=kind.value;rerender();});
 pane.append(el('div',{class:'pw-feedbar pw-bar'},el('span',{},'What others changed'+(since?', last '+activityDays+' days':'')),el('span',{class:'muted'},icon('filter',{size:18}),' Filter'),el('div',{class:'pw-filter'},who,kind),
  button('Show older',()=>{activityDays+=180;return ui.refresh();})));
 const feed=el('div',{class:'pw-feed'});pane.append(feed);
 const n=all.filter(x=>(!activityWho||(activityWho==='none'?!x.by:x.by===activityWho))&&(!activityKind||x.kind===activityKind));
 let day=null;
 for(const x of [...n].reverse()){
  const d=x.at.slice(0,10);if(d!==day){day=d;feed.append(el('h4',{class:'pw-group'},dayLabel(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})));}
  const pic=pics.get(x.object_id);
  feed.append(el('article',{class:'pw-act'+(pic?'':' nopic'),'data-notification-id':x.id},
   el('header',{},avatar(x.by?memberName(x.by):'?',!x.by),el('strong',{},x.title)),
   pic?thumb(pic.id,pic.title,'m'):null,
   el('div',{class:'txt'},el('p',{class:'pw-free'},x.body),el('small',{class:'when'},(x.by?memberName(x.by):'Not a member')+' · '+(KIND_WORDS[x.kind]||cap(x.kind))+' · '+time(x.at)))));
 }
 if(!n.length)feed.append(el('p',{class:'muted'},all.length?'Nothing matches these filters.':'Nothing in this period.'));
 return pane;
}
// The recipe each notification is about: a recipe added names it; a change to a meal or its guests names the
// meal, whose dish is read from the plan (the dates of those meals, in windows of at most 42 days, read together).
async function activityPictures(rows,read){
 const out=new Map();
 for(const x of rows)if(x.kind==='recipe.added')out.set(x.object_id,{id:x.object_id,title:recipeTitles.get(x.object_id)||x.body.split(' (')[0]});
 const dates=[...new Set(rows.filter(x=>(x.kind==='plan.changed'||x.kind==='guest.changed')&&/^\d{4}-\d{2}-\d{2}:/.test(x.object_id)).map(x=>x.object_id.slice(0,10)))].sort();
 if(!dates.length||!has(TOOLS.plan))return out;
 const windows=[];let start=dates[0],end=dates[0];
 for(const d of dates.slice(1)){if(addDays(start,41)>=d)end=d;else{windows.push([start,end]);start=end=d;}}
 windows.push([start,end]);
 const plans=await Promise.all(windows.map(([s,e])=>read(TOOLS.plan,{start:s,end:e}).catch(()=>null)));
 for(const p of plans)for(const s of p?.slots||[]){
  const dish=s.dishes.find(d=>d.kind==='recipe')||null;
  if(dish){out.set(s.id,{id:dish.recipe_id,title:dish.title});continue;}
  if(s.title&&s.kind==='note')continue; // a note-only meal (eating out) shows no recipe's picture
  // A cleared meal shows the dish it last had.
  const last=[...s.history].reverse().find(h=>h.dishes?.some(d=>!d.leftovers_of));
  if(last){const id=last.dishes.find(d=>!d.leftovers_of).recipe_id;out.set(s.id,{id,title:recipeTitles.get(id)||'A recipe'});}
 }
 return out;
}

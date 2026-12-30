// ---- Shopping labels --------------------------------------------------------------------------------
// The shared client accepts only sections present in sections(). The mount currently includes a
// registered section only when it has a drawer entry. Supply a hidden entry just while this route
// is active. Its visible navigation belongs to Settings, not the main drawer.
function shoppingLabelsRoute(){
 viewSpec('labels').drawer={order:40,label:'Labels',symbol:el('span',{class:'pw-lbl-route'})};
}
function openShoppingLabels(){
 leaveForNav();shoppingLabelsRoute();window.scrollTo(0,0);
 return UI.navigate('labels');
}
registerView('labels',{
 list:TOOLS.labelsList,collection:'labels',path:'labels',parse:shoppingLabelsRoute,
 reset(){viewSpec('labels').drawer=null;},
 load:ui=>({labels:ui.records}),render:shoppingLabelsView,detail:()=>el('div',{})
});
registerSetting(40,'Labels','tag-multiple-outline',openShoppingLabels);
registerCreate(70,'Label','Group shopping items by label',()=>shoppingLabelDialog(),TOOLS.labelsSet);

const SHOPPING_COLORS=['#959595','#b44443','#d66a27','#b77926','#558b2f','#2e7d57','#00707f','#3478b9','#4055a8','#7a609f','#be3974','#6d4c41'];
// Choose black or white ink by relative luminance so even a custom colour keeps the chip readable.
function labelInk(color){
 const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b>.179?'pw-lbl-black':'pw-lbl-white';
}
function shoppingLabelChip(label){
 return el('span',{class:'pw-lbl-chip '+labelInk(label.color)},shoppingPaint(label.color,'pw-lbl-paint'),el('span',{},label.name));
}
function shoppingColorPicker(initial){
 const hex=textInput(initial,{placeholder:'#959595','aria-label':'Colour',spellcheck:'false',autocomplete:'off'});
 const preview=el('span',{class:'pw-lbl-preview','aria-hidden':'true'});
 const swatches=SHOPPING_COLORS.map(color=>button([shoppingPaint(color,'pw-lbl-paint'),icon('check',{size:20})],()=>{
  hex.value=color;hex.dispatchEvent(new Event('input',{bubbles:true}));
 },{class:'pw-lbl-swatch '+labelInk(color),title:color,'aria-label':'Use '+color}));
 function draw(){
  const color=hex.value.trim().toLowerCase();
  swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(SHOPPING_COLORS[i]===color)));
  preview.replaceChildren();
  if(/^#[0-9a-f]{6}$/.test(color))preview.append(shoppingPaint(color,'pw-lbl-paint'));
 }
 hex.addEventListener('input',draw);draw();
 return {field:el('div',{class:'pw-lbl-color'},field('Colour',el('div',{class:'pw-lbl-hex'},preview,hex)),
   el('div',{role:'group','aria-label':'Colour swatches',class:'pw-lbl-swatches'},swatches)),
  value:()=>{
   const color=hex.value.trim().toLowerCase();
   if(!/^#[0-9a-f]{6}$/.test(color))shoppingProblem('Choose a colour or enter # followed by six hex digits, for example #3478b9.');
   return color;
  }};
}
function shoppingDefaults(ingredients,selected){
 const chosen=new Set(selected),chips=el('div',{class:'pw-lbl-chosen'});
 const pick=select([],null,{'aria-label':'Default ingredients'});
 function draw(){
  chips.replaceChildren(...[...chosen].map(id=>el('span',{class:'pw-chip'},ingredientName(id),
   roundButton('close','Remove '+ingredientName(id),()=>{chosen.delete(id);draw();pick.dispatchEvent(new Event('input',{bubbles:true}));pick.focus();}))));
  pick.replaceChildren(el('option',{value:''},'Add an ingredient…'),...ingredients.filter(i=>!chosen.has(i.id)).map(i=>el('option',{value:i.id},i.name)));
 }
 pick.addEventListener('change',()=>{if(pick.value)chosen.add(pick.value);draw();});draw();
 return {field:el('div',{class:'pw-lbl-defaults'},field('Default ingredients',pick,'New items from the plan use this label.'),chips),value:()=>[...chosen]};
}
async function shoppingLabelDialog(label){
 const since=moves,available=has(TOOLS.ingredients);
 const ingredients=available?await shoppingWait('Loading ingredients…',allIngredients()):[];
 if(moved(since))return;
 const name=textInput(label?.name||'',{'aria-label':'Name',autocomplete:'off'});
 const color=shoppingColorPicker(label?.color||SHOPPING_COLORS[0]);
 const defaults=available?shoppingDefaults(ingredients,label?.ingredient_ids||[]):null;
 shoppingDialog({since,title:label?'Edit label':'Create label',tool:TOOLS.labelsSet,submitLabel:label?'Save':'Create',
  fields:[field('Name',name),color.field,defaults?.field],before:label,
  build:()=>({...label?{id:label.id}:{},name:shoppingName(name,TOOLS.labelsSet,'label'),color:color.value(),...defaults?{ingredient_ids:defaults.value()}:{}}),
  success:label?'Label saved.':'Label created.',after:()=>{if(UI.section!=='labels')return openShoppingLabels();}},'tag-multiple-outline');
}

// The label read has defaults but no usage count. Read only nonempty lists, and only on Delete.
// Each group includes the ticked and excluded items too. A changed assignment invalidates the count.
async function shoppingLabelUses(id,since){
 const {lists}=await UI.call(TOOLS.listsGet,{}),uses=[];
 for(const l of lists){
  if(since!==undefined&&moved(since))break;
  if(!l.line_count)continue;
  const {list}=await UI.call(TOOLS.listsGet,{id:l.id});
  const group=list.groups.find(g=>g.label_id===id);
  if(group)for(const line of group.line_ids)uses.push(l.id+'/'+line);
 }
 return uses;
}
async function removeShoppingLabel(label,button){
 const since=moves;
 button.setAttribute('aria-busy','true');
 try{
  const uses=await shoppingWait('Counting items…',shoppingLabelUses(label.id,since));
  if(moved(since))return;
  shoppingDialog({since,title:'Delete '+label.name+'?',tool:TOOLS.labelsRemove,submitLabel:'Delete label',danger:true,
   note:plural(uses.length,'line')+' will lose this label. The items stay on their lists.',
   before:{...label,uses},success:'Deleted '+label.name+'.',build:()=>({id:label.id})});
 }finally{button.removeAttribute('aria-busy');}
}

// Positions are stored on individual labels. A tie sorts by name, so assigning the neighbour's
// number alone would sometimes leave the order unchanged. Exchange both positions, keeping gaps.
// Where an existing tie crosses the moved pair, give that run distinct increasing positions too.
let movingLabel=null;
function labelPositionChanges(labels,i,step){
 const next=labels.slice(),other=i+step;
 [next[i],next[other]]=[next[other],next[i]];
 let first=Math.min(i,other),last=Math.max(i,other);
 while(first>0&&labels[first-1].position===labels[first].position)first--;
 while(last+1<labels.length&&labels[last+1].position===labels[last].position)last++;
 const changes=[];
 let previous=0;
 for(let j=first;j<labels.length;j++){
  if(j>last&&labels[j].position>previous)break;
  const label=next[j],position=Math.max(previous+1,labels[j].position);previous=position;
  if(position!==label.position)changes.push({label,position});
 }
 return changes;
}
async function moveShoppingLabel(labels,i,step,button){
 if(movingLabel)return;
 const memo=focusMemo(button),label=labels[i],since=moves;
 const changes=labelPositionChanges(labels,i,step);
 movingLabel={id:label.id,step};
 function busy(){
  for(const b of document.querySelectorAll('.pw-lbl-position button')){
   b.disabled=!!movingLabel||b.hasAttribute('data-edge');
   b.setAttribute('aria-busy',String(!!movingLabel&&b.dataset.itemId===button.dataset.itemId));
  }
 }
 busy();
 // Reserve the writes together in press order. If one is refused, skip the rest of this exchange.
 let stopped=false;
 try{
  await Promise.all(changes.map(({label:target,position},index)=>write(TOOLS.labelsSet,()=>{
   if(stopped)return null;
   const current=UI.aux.labels?.find(l=>l.id===target.id);
   if(UI.aux.labels&&(!current||labelKey(current)!==labelKey(target)))throw Error(labelChange(target,current)+'.');
   return {id:target.id,name:target.name,position};
  },{before:()=>UI.aux.labels||labels,success:index===changes.length-1?()=>shoppingNotice('Moved '+label.name+' '+(step<0?'up.':'down.')):null})
   .catch(e=>{
    stopped=true;
    if(index)UI.error(Error('The label order was only partly saved. '+e.message));
   })));
 }finally{
  movingLabel=null;busy();
  if(!moved(since)){
   const twin=document.querySelector('.pw-lbl-position button[data-item-id="'+window.CSS.escape(button.dataset.itemId)+'"]');
   restoreFocus(twin?.disabled?focusMemo(twin.parentNode.querySelector('button:enabled')):memo);
  }
 }
}
function shoppingLabelsView(shown,ui){
 shoppingSync();
 const labels=ui.aux.labels,canEdit=has(TOOLS.labelsSet),canDelete=has(TOOLS.labelsRemove)&&has(TOOLS.listsGet);
 const title=pageTitle('pantry','Labels','Group shopping items by section. Labels appear in this order on every list.');
 title.querySelector('h2').prepend(icon('tag-multiple-outline'));
 const pane=el('div',{class:'pw-pane pw-lbl-page'},title);
 if(canEdit)pane.append(el('div',{class:'pw-bar'},shoppingCreate(()=>shoppingLabelDialog())));
 const head=el('tr',{},el('th',{scope:'col'},'Name'),el('th',{scope:'col'},el('span',{class:'pw-lbl-long'},'Default ingredients'),el('span',{class:'pw-lbl-short'},'Defaults')),
  el('th',{scope:'col'},'Position'),canEdit||canDelete?el('th',{scope:'col'},el('span',{class:'pw-sr'},'Actions')):null);
 const table=el('table',{class:'pw-lbl-table','aria-label':'Shopping labels'},el('thead',{},head));
 if(labels.some(l=>l.position>=10))table.classList.add('pw-lbl-wide');
 const body=el('tbody',{});
 labels.forEach((l,i)=>{
  const shift=step=>{
   const edge=!labels[i+step],dir=step<0?'up':'down';
   return roundButton(step<0?'chevron-up':'chevron-down','Move '+l.name+' '+dir,e=>moveShoppingLabel(labels,i,step,e.currentTarget),
    {'data-edge':edge,'data-item-id':dir+'-'+l.id,disabled:edge||!!movingLabel,'aria-busy':String(movingLabel?.id===l.id&&movingLabel.step===step)});
  };
  const actions=el('div',{class:'pw-lbl-actions'});
  if(canEdit)actions.append(roundButton('square-edit-outline','Edit '+l.name,()=>shoppingLabelDialog(l),{'data-item-id':'edit-'+l.id}));
  if(canDelete)actions.append(roundButton('delete','Delete '+l.name,e=>removeShoppingLabel(l,e.currentTarget)));
  body.append(el('tr',{'data-label-id':l.id},el('th',{scope:'row'},shoppingLabelChip(l)),el('td',{},String(l.ingredient_ids.length)),
   el('td',{},el('div',{class:'pw-lbl-position'},canEdit?shift(-1):null,el('span',{},String(l.position)),canEdit?shift(1):null)),
   canEdit||canDelete?el('td',{},actions):null));
 });
 table.append(body);pane.append(table);
 if(!labels.length)pane.append(el('p',{class:'pw-lbl-empty'},'No labels yet.'));
 return pane;
}

const labelKey=l=>JSON.stringify([l.id,l.name,l.color,l.position,l.ingredient_ids,l.uses]);
function labelChange(old,now){
 if(!old&&!now)return 'The order of the labels changed elsewhere while this was open';
 if(!old)return now.name+' was added elsewhere while this was open';
 if(!now)return old.name+' was deleted elsewhere while this was open';
 if(old.name!==now.name)return old.name+' was renamed to '+now.name+' elsewhere while this was open';
 if(old.color!==now.color)return 'The colour of '+old.name+' was changed elsewhere to '+now.color;
 if(old.position!==now.position)return old.name+' was moved to position '+now.position+' elsewhere while this was open';
 if(JSON.stringify(old.uses)!==JSON.stringify(now.uses))return 'The items with '+old.name+' changed elsewhere (now '+plural(now.uses?.length||0,'line')+')';
 return 'The default ingredients for '+old.name+' changed elsewhere while this was open';
}
const labelWriteTarget={
 record:(a,x)=>a.position?x.labels:x.labels?.find(l=>l.id===a.id),
 async read(a){
  const r=await UI.call(TOOLS.labelsList,{});
  return {version:r.version,record:a.position?r.labels:r.labels.find(l=>l.id===a.id)||null};
 },
 fingerprint:r=>Array.isArray(r)?JSON.stringify(r.map(l=>[l.id,l.name,l.position])):labelKey(r),
 changeText:(a,b,n)=>{
  if(!Array.isArray(b))return labelChange(b,n);
  const current=new Map(n.map(l=>[l.id,l]));
  const old=b.find(l=>l.position!==current.get(l.id)?.position||l.name!==current.get(l.id)?.name);
  return old?labelChange(old,current.get(old.id)):labelChange(null,n.find(l=>!b.some(o=>o.id===l.id)));
 }
};
registerWriteTarget(TOOLS.labelsSet,labelWriteTarget);
registerWriteTarget(TOOLS.labelsRemove,{...labelWriteTarget,async read(a){
 const r=await labelWriteTarget.read(a);
 if(r.record)r.record.uses=await shoppingLabelUses(a.id);
 return r;
}});

addCss(`
body[data-app=platewright] .sidebar nav button:has(.pw-lbl-route),
body[data-pw-view=labels] .sidebar nav button[aria-current=page]{display:none}
.pw-lbl-page{color:#212121;padding-bottom:88px}
.pw-lbl-page .pw-title .pw-illus{width:200px;height:125px}
.pw-lbl-page .pw-title h2{display:flex;align-items:center;gap:10px}
.pw-lbl-page .pw-bar{margin-bottom:24px}
.pw-lbl-table{width:100%;table-layout:fixed;border-collapse:collapse;box-shadow:var(--el1);font-size:15px}
.pw-lbl-table tr{border-bottom:1px solid #e0e0e0}
.pw-lbl-table tr:last-child{border:0}
.pw-lbl-table tbody tr:hover{background:#f8faf9}
.pw-lbl-table :is(th,td){padding:6px 16px;text-align:center;height:52px}
.pw-lbl-table th{font-size:14px;font-weight:400}
.pw-lbl-table thead th{height:56px;border-bottom:1px solid #e0e0e0}
.pw-lbl-table th:first-child{text-align:left;width:40%}
.pw-lbl-table th:nth-child(3){width:20%}
.pw-lbl-table th:nth-child(4){width:132px}
.pw-lbl-short{display:none}
.pw-lbl-chip{display:inline-flex;position:relative;padding:6px 12px;border-radius:4px;max-width:100%;vertical-align:middle}
body[data-app=platewright] .pw-lbl-chip span{position:relative;overflow-wrap:anywhere;min-width:0}
.pw-lbl-black{color:#000}
.pw-lbl-white{color:#fff}
.pw-lbl-paint{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;pointer-events:none}
.pw-lbl-actions,.pw-lbl-position{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;color:#616161}
.pw-lbl-actions{justify-content:flex-end;gap:8px}
.pw-lbl-position button{flex:none}
body[data-app=platewright] .pw-lbl-position span{min-width:0;overflow-wrap:anywhere}
.pw-lbl-position button:disabled{opacity:.3}
.pw-lbl-table button[aria-busy=true]{background:var(--soft)}
.pw-lbl-actions .pw-icon{width:21px;height:21px}
.pw-lbl-empty{padding:22px 16px;text-align:center;color:#616161}
.pw-lbl-hex{display:flex;align-items:center;gap:12px}
.pw-lbl-preview{flex:none;display:block;position:relative;width:32px;height:32px;border-radius:50%;border:1px solid #ccc}
.pw-lbl-swatches{display:grid;grid-template-columns:repeat(12,1fr);gap:6px;margin-top:12px;justify-items:center}
.pw-lbl-swatch{display:grid;place-items:center;position:relative;width:36px;height:36px;border-radius:50%;padding:0;border:0}
.pw-lbl-swatch .pw-icon{position:relative}
.pw-lbl-swatch[aria-pressed=false] .pw-icon{visibility:hidden}
.pw-lbl-swatch[aria-pressed=true]{box-shadow:0 0 0 2px #fff,0 0 0 4px #616161}
.pw-lbl-defaults .field small{font-size:13px;color:#616161}
.pw-lbl-chosen{display:flex;flex-wrap:wrap;max-height:164px;overflow-y:auto;gap:4px}
.pw-lbl-chosen:not(:empty){margin-top:8px}
body[data-app=platewright] .pw-lbl-chosen .pw-chip{overflow-wrap:anywhere}
body[data-app=platewright] .pw-lbl-chosen button{width:30px;height:30px;flex:none}
.pw-lbl-chosen svg{width:18px;height:18px}
@media(max-width:760px){
 .pw-lbl-table :is(td,th){padding:6px 3px}
 .pw-lbl-table th:first-child{width:auto;padding-left:8px}
 .pw-lbl-table th:nth-child(2){width:64px}
 .pw-lbl-table th:nth-child(3){width:96px}
 .pw-lbl-table th:nth-child(4){width:86px}
 .pw-lbl-table thead th{font-size:13px}
 .pw-lbl-long{display:none}.pw-lbl-short{display:inline}
 .pw-lbl-chip{padding:5px 8px}
 .pw-lbl-actions,.pw-lbl-position{gap:0}
 .pw-lbl-wide .pw-lbl-position{flex-wrap:wrap}
 .pw-lbl-wide .pw-lbl-position span{order:-1;flex:0 0 100%}
 .pw-lbl-swatches{grid-template-columns:repeat(6,1fr);row-gap:12px}
}
`);

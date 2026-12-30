import {icon} from '/icons.js';
import {birley} from '/birley.js';
import {el} from '/shared/client.js';
import '/basket.js';
const {basePrice,onMenu,deliveryProblem,itemClosed}=globalThis.tableplanBasket;
const art=['Morning boxes','Breakfast','Lunch boxes','Sandwiches','Sharing trays','Salads','Sweet bites','Snacks','Drinks'];
const diet={CF:'Caffeine free',V:'Vegetarian',VE:'Vegan',GF:'Gluten Free',DF:'Dairy Free',Hot:'Served Hot'};
function mark(name){
 return el('span',{class:'diet-icon',role:'img',title:name,'aria-label':name},icon(name));
}

export function shopMenu({shop,area,slot,now,money,addLines,button,selected,select}){
 const live=!!shop.postcodes;
 const products=shop.products.filter(p=>onMenu(p,area,slot));
 if(live){
  const order=birley.order[slot.period];
  products.sort((a,b)=>order.indexOf(a.section)-order.indexOf(b.section));
 }
 const byCategory=p=>p.category||'Other';
 const categories=[...new Set(products.map(byCategory))];
 const current=categories.includes(selected)?selected:'';
 const menu=el('section',{class:'shop-menu'});
 const tabs=el('div',{class:'shop-tabs',role:'group','aria-label':'Menu categories'});
 const mobile=el('select',{'aria-label':'Menu category',onchange:e=>select(e.target.value)});
 if(live)mobile.append(el('option',{value:'',selected:!current},'Choose a category'));
 for(const key of live?categories:['',...categories]){
  const name=key||'All menus';
  const tab=button(name,()=>select(key));
  tab.setAttribute('aria-pressed',String(key===current));
  tabs.append(tab);
  mobile.append(el('option',{value:key,selected:key===current},name));
 }
 if(live){
  const arrow=(direction,label)=>{
   const control=button(direction<0?'‹':'›',()=>tabs.scrollBy({left:direction*tabs.clientWidth*.7}));
   control.setAttribute('aria-label',label);
   return control;
  };
  const prev=arrow(-1,'Previous categories'),next=arrow(1,'Next categories');
  const rail=el('div',{class:'category-rail'},prev,tabs,next);
  const update=()=>{
   prev.disabled=tabs.scrollLeft<1;
   next.disabled=tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-1;
  };
  tabs.onscroll=update;
  new ResizeObserver(()=>{
   // Measure the full rail so adding arrows cannot cause its own overflow.
   rail.classList.toggle('scrollable',tabs.scrollWidth>rail.clientWidth+1);
   const active=tabs.querySelector('[aria-pressed=true]');
   if(active&&active.offsetWidth)tabs.scrollLeft=active.offsetLeft<tabs.clientWidth-active.clientWidth?0:active.offsetLeft+active.offsetWidth-tabs.clientWidth;
   update();
  }).observe(rail);
  menu.append(rail,mobile);
 }else menu.append(tabs,mobile);
 if(!categories.length){menu.append(el('p',{},'No items available. Choose another delivery.'));return menu;}
 if(!current){
  const grid=el('div',{class:'category-grid'});
  for(const key of categories){
   const card=button('',()=>select(key)),index=art.indexOf(key);
   if(!live&&index>=0&&!shop.readings)card.append(el('div',{class:'orchard-art illustration-'+index,'aria-hidden':true}));
   card.append(el('span',{},key));
   grid.append(card);
  }
  menu.append(grid);
  if(!live)menu.append(el('small',{},'Illustrated sample menu · All products and prices are fictional.'));
  return menu;
 }
 const items=products.filter(p=>byCategory(p)===current);
 if(live){
  const grid=el('div',{class:'birley-menus'});
  menu.append(grid);
  const sections=[...new Set(items.map(p=>p.section))];
  const rowsPerColumn=Math.ceil(sections.length/2);
  let column;
  for(const [index,section] of sections.entries()){
   if(index===0||index===rowsPerColumn){
    column=el('div',{class:'menu-column'});
    grid.append(column);
   }
   const info=birley.menus[section],rows=items.filter(p=>p.section===section);
   const card=el('details',{class:'birley-card'},el('summary',{},
    el('div',{},el('div',{class:'menu-heading'},el('strong',{},section),info?.parts?el('span',{},money(rows[0].cents)):''),
     info.description.split('\n').map(text=>el('p',{},text)))));
   editor(card,section,rows,info);
   if(sections.length===1)card.open=true;
   // The source lists each column top to bottom. On phones read across rows.
   card.style.order=index%rowsPerColumn;
   column.append(card);
  }
  return menu;
 }
 menu.append(el('h2',{},current));
 for(const section of new Set(items.map(p=>p.section))){
  if(section)menu.append(el('h3',{},section));
  const grid=el('div',{class:'offer-grid'});
  for(const product of items.filter(p=>p.section===section))grid.append(offer(product));
  menu.append(grid);
 }
 menu.append(el('small',{},'V Vegetarian · VE Vegan · GF Gluten free · DF Dairy free · CF Caffeine free'),
  el('small',{},'Sample dietary information only. Shared kitchen. Ask about allergens before ordering.'));
 return menu;

 // One editor per original menu. All rows are validated as one prospective
 // basket before market.js publishes any of them.
 function editor(card,section,rows,info){
  const bundle=info.parts&&rows[0],fields=[],choices=[];
  const status=el('small',{role:'status'});
  const add=button('Add to Order',submit,true);
  add.setAttribute('aria-label','Add '+section);
  const close=button('Close menu',()=>{card.open=false;card.querySelector('summary').focus();});
  const stepper=(p,minimum)=>{
   const input=el('input',{type:'number',min:minimum,max:100,step:1,value:'',
    'aria-label':'Quantity for '+p.name,oninput:refresh,disabled:itemClosed(p,slot,now)});
   fields.push({p,input,minimum});
   const step=delta=>{
    const control=button(delta>0?'+':'−',()=>{
     input.value=Math.max(0,Math.min(100,Number(input.value)+delta))||'';
     refresh();
    });
    control.disabled=input.disabled;
    control.setAttribute('aria-label',(delta>0?'More ':'Fewer ')+p.name);
    return control;
   };
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit();}};
   return el('div',{class:'step'},step(-1),input,step(1));
  };
  function details(part,title=part.name){
   const marks=part.marks.map(mark);
   return el('details',{class:'part-info'},el('summary',{},title,marks),
    el('small',{},part.marks.join(' · ')),el('small',{},'Allergens · '+(part.allergens||'Ask the kitchen')));
  }
  if(bundle){
   card.append(el('div',{class:'bundle-quantity'},'Quantity',stepper(bundle,1)));
   for(const [i,group] of bundle.groups.entries()){
    const field=el('fieldset',{class:'bundle-group'},el('legend',{},group.name));
    const options=group.options.map(o=>{
     const radio=el('input',{type:'radio',name:bundle.id+'-choice-'+i,value:o.id,onchange:refresh});
     const part=info.parts.find(x=>x.section===group.name&&x.name===o.name);
     field.append(el('div',{class:'bundle-option'},el('label',{},o.name,radio),details(part,'Details')));
     return radio;
    });
    choices.push({group,options});
    card.append(field);
   }
   const fixed=info.parts.filter(x=>!bundle.groups.some(g=>g.name===x.section));
   if(fixed.length)card.append(el('div',{class:'included'},el('h3',{},'Includes'),fixed.map(part=>details(part))));
  }else{
   let previous;
   for(const p of rows){
    const {group}=birley.items[p.id];
    if(group!==previous&&group!==section)card.append(el('h3',{class:'item-group'},group));
    previous=group;
    const tags=(p.tags||[]).map(t=>mark(diet[t]));
    const info=el('details',{class:'offer'},el('summary',{},el('div',{},el('strong',{},p.name),tags),
      el('span',{},money(basePrice(p,area,slot.period)))),
      el('small',{},'Allergens · '+(p.allergens||'Ask the kitchen')+' · VAT '+p.vat_bps/100+'%'));
    const problem=deliveryProblem(p,area,slot,now);
    card.append(el('div',{class:'item-line'},info,el('div',{class:'buy'},stepper(p,0)),
     problem?el('small',{class:'warning'},problem):''));
   }
   for(const entry of Object.values(birley.items))if(entry.unpriced&&entry.section===section)
    card.append(el('p',{},entry.unpriced+' · Price unavailable'));
  }
  function refresh(){
   const total=fields.reduce((n,{p,input})=>n+(input.validity.valid?Number(input.value):0)*basePrice(p,area,slot.period),0);
   add.textContent='Add to Order'+(total?' · '+money(total):'');
   status.textContent='';
  }
  function submit(){
   const lines=[];
   for(const {p,input,minimum} of fields){
    if(input.disabled)continue;
    if(!input.reportValidity()||Number(input.value)<minimum){
     input.focus();status.textContent='Check the quantity for '+p.name;return;
    }
    if(input.valueAsNumber>0)lines.push({item_id:p.id,quantity:input.valueAsNumber});
   }
   if(!lines.length){status.textContent='Enter a quantity to add items.';return;}
   for(const {group,options} of choices){
    const selected=options.find(x=>x.checked);
    if(!selected){options[0].focus();status.textContent='Choose one option for '+group.name;return;}
    (lines[0].choices??=[]).push(selected.value);
   }
   try{addLines(lines);}catch(e){status.textContent=e.message;return;}
   for(const {input} of fields)input.value='';
   for(const {options} of choices)for(const radio of options)radio.checked=false;
   refresh();status.textContent='Basket updated';
  }
  card.append(el('div',{class:'menu-batch-actions'},close,add,status));
  refresh();
 }

 function offer(p){
  const price=basePrice(p,area,slot.period);
  const tags=(p.tags||[]).map(t=>el('span',{class:'diet',title:diet[t]||t},t));
  const card=el('details',{class:'offer'},el('summary',{},
   el('div',{},el('strong',{},p.name),el('small',{},p.description||'',tags)),
   el('span',{},money(price))));
  const alert=el('small',{role:'status'});
  const quantity=el('input',{type:'number',min:1,max:100,required:true,value:1,'aria-label':'Quantity for '+p.name});
  const step=delta=>{
   const b=button(delta>0?'+':'−',()=>{quantity.value=Math.max(1,Math.min(100,Number(quantity.value)+delta));refresh();});
   b.disabled=quantity.disabled;
   b.setAttribute('aria-label',(delta>0?'More ':'Fewer ')+p.name);
   return b;
  };
  const choices=(p.groups||[]).map(group=>{
   const choice=el('select',{'aria-label':group.name+' for '+p.name,required:true,onchange:refresh},el('option',{value:''},'Choose one'),
    group.options.map(o=>el('option',{value:o.id},o.name+(o.extra?'  +'+money(o.extra):''))));
   card.append(el('label',{},group.name,choice));
   return choice;
  });
  const add=button('Add to Order',()=>{
   for(const control of [...choices,quantity])if(!control.reportValidity())return;
   const line={item_id:p.id,quantity:quantity.valueAsNumber};
   if(choices.length)line.choices=choices.map(s=>s.value);
   try{addLines([line]);}catch(e){alert.textContent=e.message;return;}
   quantity.value=1;refresh();alert.textContent='Added to basket';
  },true);
  add.setAttribute('aria-label','Add '+p.name);
  function refresh(){
   const extra=choices.reduce((sum,s,i)=>sum+(p.groups[i].options.find(o=>o.id===s.value)?.extra||0),0);
   add.textContent='Add to Order · '+money((price+extra)*(quantity.validity.valid?quantity.valueAsNumber:1));
   alert.textContent='';
  }
  quantity.oninput=refresh;
  refresh();
  card.append(el('small',{},'Allergens · '+(p.allergens||'Ask the kitchen')+' · VAT '+p.vat_bps/100+'%'));
  const controls=el('div',{class:'buy'},el('div',{class:'step'},step(-1),quantity,step(1)),add);
  card.append(controls,alert);
  return card;
 }
}

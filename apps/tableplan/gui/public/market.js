import {icon} from '/icons.js';
import {birley} from '/birley.js';
import {shopMenu} from '/shop-menu.js';
import {checkoutFields} from '/checkout.js';
import '/basket.js';
import {el,metadata} from '/shared/client.js';
document.head.append(el('link',{rel:'stylesheet',href:'/shop.css'}));
const {deliveryShop,optionsFor,lineName,londonSlot,postcode,district,postcodeProblem,deliveryProblem,priceBasket}=globalThis.tableplanBasket;
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
.market{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(290px,1fr);gap:32px;align-items:start;margin:16px auto 40px;max-width:1080px}
.market h2{font-size:28px;font-weight:500;margin:0 0 18px}
.market h3{margin:18px 0 12px;font-weight:500;font-size:20px}
.market aside,.market fieldset,.market .products{min-width:0;border:1px solid #ddd;border-radius:9px;padding:18px;margin:0 0 18px}
.market aside{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}
.market label{display:grid;gap:6px;font-size:14px;min-width:0}
.market input,.market textarea,.market select{border:1px solid #b7b7b7;background:white;border-radius:5px;padding:10px;width:100%;min-width:0;color:inherit}
.market .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end;margin:12px 0}
.market .shop-row{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #eee;padding:14px 0;flex-wrap:wrap}
.market small{display:block;font-size:14px;color:#5e6264;margin-top:5px}
.market .step{display:flex;align-items:center;gap:5px}
.market .step button{font-size:18px;padding:6px 10px}
.market .step input{width:66px;text-align:center;padding:8px 4px}
.market .warning{color:#973400;margin:10px 0}
.market aside .shop-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}
.market aside .step{grid-column:1/-1;gap:10px}
.market aside .step .remove{margin-left:auto}
.market aside>button+button{margin-left:6px}
.market aside>button.primary{margin-left:0}
.market .shop-row strong{white-space:nowrap}
.market aside .primary{display:block;width:100%;margin:12px 0}
.market aside .metadata-line{grid-template-columns:1fr auto;padding:8px 0}
.market .remove{border:0;padding:6px;text-decoration:underline}
.market .total{font-size:21px;border-top:1px solid #aaa;padding:12px 0}
.market .total strong{float:right}
.market fieldset>label{margin-top:12px}
@media(max-width:800px){.market{grid-template-columns:minmax(0,1fr);gap:4px}.market aside{position:static;max-height:none}.market .pair{grid-template-columns:minmax(0,1fr)}}
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];

export function market({catalog,occasion,candidate,order,selection,button,money,when,save,back,book,update,basketCount,editDetails}){
 const pkg=catalog.packages[0],shop=pkg.definition.shop;
 const existing=order?.revisions.at(-1).configuration;
 const initial=candidate?.revisions.at(-1).configuration||existing||selection;
 const lines=structuredClone(initial.basket||[]);
 // A saved line may reference an item or option removed from today's catalogue.
 const stale=line=>{
  const p=shop.products.find(p=>p.id===line.item_id);
  if(!p)return true;
  try{optionsFor(p,line.choices);return false;}catch{return true;}
 };
 const modifying=Boolean(order);
 const windows=catalog.windows.filter(w=>modifying?w.id===existing.window_id:w.booking_open);
 const first=initial.window_id?catalog.windows.find(w=>w.id===initial.window_id):windows[0];
 const form=el('form',{class:'market','aria-label':'Catering basket'});
 const main=el('div'),summary=el('aside',{'aria-label':'Order Summary'});
 const live=!!shop.postcodes;
 const zip=el('input',{required:true,placeholder:'Enter postcode',value:initial.postcode||'',readonly:modifying,maxlength:10});
 const date=el('input',{type:'date',required:true,disabled:modifying,value:first?londonSlot(first.start).date:''});
 const time=el('select',{'aria-label':'Delivery time',required:true,disabled:modifying});
 const schedule=el('div',{class:'schedule'}),message=el('p',{role:'status'}),menu=el('section');
 const guests=el('input',{type:'number',required:true,min:4,max:40,value:initial.headcount||4});
 const title=el('input',{required:true,maxlength:200,value:occasion?.title||'',readonly:Boolean(occasion)});
 let checking=false;
 const notes=el('textarea',{'aria-label':'Special requests',rows:2,maxlength:10000},initial.instructions||'');
 const label=(name,node)=>el('label',{},name,node);
 const pair=(...nodes)=>el('div',{class:'pair'},...nodes);
 const fields=checkoutFields({initial,book,update,locked:modifying,zip,title,guests,notes,reprice:totals});
 const details=fields.root;details.disabled=true;
 const browse=el('div'),drawer=el('dialog',{class:'shop-drawer','aria-label':'Shopping basket'});
 const close=button('Close',()=>drawer.close());
 close.className='close-drawer';
 if(live){close.textContent='×';close.setAttribute('aria-label','Close');}
 drawer.append(summary);
 const delivery=el('div',{class:'delivery-start'},el('h2',{},live?'Place Delivery Order Now':'Start your order'),
  live?el('p',{},'Enter your London postcode to check delivery times and see the menu.'):'',
  live?el('div',{class:'pair postcode-search'},el('label',{},'Postcode',icon('pin'),zip),button('Search',chooseArea,true)):
   pair(label('Postcode',zip),button('Search',chooseArea,true)),
  live?'':el('small',{},shop.readings?'London delivery · Try '+shop.readings[0].postcode:'London delivery · Try EC2M 0AA or E14 0AA'),schedule,message);
 browse.append(delivery,menu);
 main.append(browse,details);
 form.append(main,drawer);
 const current=()=>windows.find(w=>w.id===time.value);
 let area='',blocked=true,category='',shopping=Boolean(initial.postcode);
 const enter=button(live?'Continue':'View menus',()=>{shopping=true;draw();},true);
 function chooseArea(){
  area=district(shop,zip.value);
  if(!area){
   message.textContent=postcodeProblem(shop,zip.value).message;
   schedule.replaceChildren();shopping=false;draw();return;
  }
  zip.value=postcode(zip.value);
  schedule.replaceChildren(pair(label('Date',date),label('Delivery time',time)),enter);
  chooseDate(time.value||(live&&!initial.window_id?'':first?.id));
 }
 function chooseDate(preferred){
  const slots=windows.filter(w=>londonSlot(w.start).date===date.value&&
   (!shop.readings||deliveryShop(shop,zip.value,w.start).products.length));
  time.replaceChildren(...slots.map(w=>el('option',{value:w.id,selected:w.id===preferred},londonSlot(w.start).time)));
  if(live&&slots.length){
   time.prepend(el('option',{value:''},'Select time'));
   time.value=slots.some(w=>w.id===preferred)?preferred:'';
  }
  if(!slots.length)shopping=false;
  draw();
 }
 zip.oninput=()=>{area='';schedule.replaceChildren();message.textContent='Search again to check this postcode.';draw();};
 zip.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();chooseArea();}};
 date.onchange=()=>chooseDate();
 time.onchange=()=>draw();
 guests.oninput=()=>totals();
 form.lineCount=()=>lines.length;
 form.updateDefaults=fields.updateDefaults;
 form.openBasket=()=>{
  if(checking){summary.scrollIntoView({block:'start'});return;}
  totals();drawer.showModal();
 };
 function price(rows){
  const w=area&&current();
  const menu=deliveryShop(shop,zip.value,w?.start);
  const invalid=new Set(rows.filter(row=>stale(row)||!menu.products.some(p=>p.id===row.item_id)));
  const valid=rows.filter(row=>!invalid.has(row));
  const bill=priceBasket(menu,valid,w?w.terms.definition.delivery_fee_cents:0,area,w?londonSlot(w.start).period:'',fields.voucher);
  let index=0;
  const items=bill.items;
  bill.items=rows.map(row=>invalid.has(row)?null:items[index++]);
  return bill;
 }
 function draw(){
  const w=area&&current();
  delivery.hidden=shopping;menu.hidden=!shopping;
  enter.disabled=!w;
  if(live){
   enter.hidden=!w;
   form.classList.toggle('birley-start',!shopping);
  }
  menu.replaceChildren();
  if(area){
   const closed=!w&&catalog.windows.some(x=>londonSlot(x.start).date===date.value&&!x.booking_open&&x.remaining_meals>=4);
   message.textContent=live&&time.options.length?'':w?'Order by '+when(w.terms.definition[modifying?'change_cutoff':'booking_cutoff'])+' · London time':
    closed?'Ordering has closed for this date. Choose another weekday.':'No delivery times available. Choose another weekday within the published schedule.';
  }
  if(shopping&&w){
   const slot=londonSlot(w.start);
   if(!live)menu.append(el('div',{class:'delivery-strip'},el('div',{},el('strong',{},modifying?'Change order':'Delivery to '+zip.value),
    el('small',{},when(w.start)+' · London time')),modifying?button('Cancel Edit',back):button('Change delivery',changeDelivery)));
   menu.append(shopMenu({shop:deliveryShop(shop,zip.value,w.start),area,slot,now:catalog.virtual_now,money,button,selected:category,
     select:key=>{category=key;draw();window.scrollTo(0,0);},
     addLines:batch=>{price([...lines,...batch]);lines.push(...batch);totals();}}));
  }
  totals();
 }
 function changeDelivery(){
  drawer.close();
  shopping=false;category='';draw();
  window.scrollTo(0,0);zip.focus();
 }
 function iconButton(name,label,action){
  const control=button('',action);
  control.className='basket-icon';
  control.title=label;
  control.setAttribute('aria-label',label);
  control.append(icon(name));
  return control;
 }
 function editLine(index,product){
  const original=lines[index];
  const quantity=el('input',{type:'number',min:1,max:100,step:1,required:true,value:original.quantity});
  const options=(product.groups||[]).map((group,i)=>el('select',{},
   group.options.map(o=>el('option',{value:o.id,selected:o.id===original.choices[i]},o.name))));
  const warning=el('p',{role:'alert'});
  const editor=el('dialog',{class:'line-editor','aria-label':'Edit basket item'},
   el('h2',{},product.name),label('Quantity',quantity),
   options.map((select,i)=>label(product.groups[i].name,select)),warning,
   button('Cancel',()=>editor.close()),button('Save changes',commit,true));
  function commit(){
   if(!quantity.reportValidity())return;
   const updated={...original,quantity:quantity.valueAsNumber};
   if(options.length)updated.choices=options.map(s=>s.value);
   try{price(lines.map((row,i)=>i===index?updated:row));}
   catch(error){warning.textContent=error.message;return;}
   lines[index]=updated;
   editor.close();totals();
   summary.querySelector('[data-line="'+index+'"] .basket-icon')?.focus();
  }
  quantity.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit();}};
  editor.onclose=()=>editor.remove();
  form.append(editor);editor.showModal();quantity.select();
 }
 function totals(){
  const w=area&&current();
  const slot=w&&londonSlot(w.start);
  const bill=price(lines);
  basketCount(lines.length);
  const heading=el('h2',{},'Order Summary');
  summary.replaceChildren(checking?heading:el('div',{class:'drawer-heading'},heading,close));
  if(w){
   const location=live&&birley.delivery[zip.value];
   const destination=location?location+' · '+zip.value:zip.value;
   const change=live&&!checking&&!modifying?iconButton('pencil','Change delivery',changeDelivery):'';
   summary.append(live?el('div',{class:'summary-slot'},icon('truck'),'Delivered to:',el('span',{title:destination},location||zip.value,el('br'),when(w.start)),change):
    el('p',{},zip.value+' · '+when(w.start)));
  }
  let unavailable=false;
  // Keep repeat additions together in the drawer without changing pricing or edit indices.
  const rows=Array.from(lines.keys());
  if(live&&!checking){
   const firstIndex=new Map();
   for(const i of rows)if(!firstIndex.has(lines[i].item_id))firstIndex.set(lines[i].item_id,i);
   rows.sort((a,b)=>firstIndex.get(lines[a].item_id)-firstIndex.get(lines[b].item_id));
  }
  for(const index of rows){
   const line=lines[index];
   const p=shop.products.find(p=>p.id===line.item_id)||{name:'Retired product'};
   const item=bill.items[index];
   const problem=item&&w?deliveryProblem(p,area,slot,catalog.virtual_now):'Unavailable for this delivery';
   const allowed=!problem;
   if(!allowed)unavailable=true;
   if(live){
    const edit=iconButton('pencil','Edit '+p.name,()=>editLine(index,p));
    edit.disabled=!item;
    const remove=iconButton('bin','Remove '+p.name,()=>{
     lines.splice(index,1);totals();
     (summary.querySelector('.shop-row .basket-icon:not(:disabled)')||close).focus();
    });
    summary.append(el('div',{class:'shop-row','data-line':index},
     el('div',{},el('span',{},item?lineName(shop,line):p.name),item?el('small',{},money(item.unit_cents)+' each'):'',
      !allowed?el('p',{class:'warning'},problem):''),
     el('div',{class:'line-tools'},edit,remove),el('span',{class:'line-qty'},String(line.quantity)),
     el('strong',{},item?money(item.subtotal_cents):'—')));
    continue;
   }
   const adjust=delta=>{
    const next=lines.map((row,i)=>i===index?{...row,quantity:row.quantity+delta}:row);
    try{price(next);}catch(e){summary.prepend(el('p',{role:'alert'},e.message));return;}
    line.quantity+=delta;totals();
   };
   const step=(delta,text)=>{
    const b=button(text,()=>adjust(delta));
    b.setAttribute('aria-label',(delta>0?'Increase ':'Decrease ')+p.name);
    b.disabled=!allowed||(delta<0&&line.quantity===1);return b;
   };
   const remove=button('Remove',()=>{lines.splice(index,1);totals();});
   remove.className='remove';remove.setAttribute('aria-label','Remove '+p.name);
   summary.append(el('div',{class:'shop-row'},el('div',{},el('span',{},item?lineName(shop,line):p.name),item?el('small',{},money(item.unit_cents)+' each'):'',
    !allowed?el('p',{class:'warning'},problem):''),
    el('strong',{},item?money(item.subtotal_cents):'—'),
    el('div',{class:'step'},step(-1,'−'),String(line.quantity),step(1,'+'),remove)));
  }
  if(!lines.length)summary.append(el('p',{},'Your basket is empty.'));
  if(!live&&lines.length)summary.append(button('Clear basket',()=>{lines.length=0;totals();}));
  const totalsStart=el('div',{class:'basket-totals'});
  summary.append(totalsStart);
  totalsStart.append(metadata('Subtotal',money(bill.subtotal)),metadata('Delivery',money(bill.fee)),
   metadata('VAT',money(bill.tax)),bill.credit?metadata('Voucher credit','−'+money(bill.credit)):'',el('div',{class:'total'},'Total',el('strong',{},money(bill.total))));
  if(modifying)summary.append(metadata('Previous total',money(order.revisions.at(-1).amounts.total_cents)),
   metadata('Difference',money(bill.total-order.revisions.at(-1).amounts.total_cents)));
  const capacity=w?w.remaining_meals+(existing?.headcount||0):0;
  const full=Number(guests.value)>capacity;
  const closed=!w||!pkg.definition.available||(modifying&&!order.allowed_actions.includes('amend'));
  if(w&&full)summary.append(el('p',{class:'warning'},'Only '+capacity+' guests available.'));
  if(bill.shortfall)summary.append(el('p',{class:'warning'},'Add '+money(bill.shortfall)+' to reach the '+money(shop.minimum_cents)+' item minimum.'));
  if(w&&closed)summary.append(el('p',{class:'warning'},'Ordering is closed.'));
  blocked=!!(closed||!lines.length||unavailable||(checking&&full));
  function showCheckout(value){
   drawer.close();
   checking=value;
   form.classList.toggle('checking',value);
   if(value){form.append(summary);main.append(message);}
   else{drawer.append(summary);delivery.append(message);}
   browse.hidden=value;
   details.hidden=!value;details.disabled=!value;
   message.textContent='';
   if(value){fields.open();menu.replaceChildren();totals();}else draw();
   window.scrollTo(0,0);
  }
  form.editDetails=()=>showCheckout(true);
  if(!checking){
   const next=button('Checkout',()=>showCheckout(true),true);
   next.disabled=blocked||!!bill.shortfall;
   const draft=button('Delivery details',()=>showCheckout(true));
   draft.disabled=blocked;
   const more=button(shopping?'Add More Items':'Choose delivery',()=>drawer.close());
   if(live){
    if(modifying||bill.shortfall)totalsStart.before(el('div',{class:'basket-links'},
     modifying?button('Cancel Edit',()=>{drawer.close();back();}):'',bill.shortfall?draft:''));
    summary.append(next);
   }
   else summary.append(next,...(bill.shortfall?[draft]:[]),more);
   if(!shopping)next.disabled=draft.disabled=true;
   return;
  }
  const checkout=el('button',{type:'submit',class:'primary',disabled:blocked||!!bill.shortfall},'Get quote');
  const draft=el('button',{type:'submit',value:'draft',disabled:blocked},'Save basket');
  if(live)summary.append(fields.voucherPanel);
  const more=button('Add More Items',()=>showCheckout(false));
  if(live)more.className='add-more';
  summary.append(more,checkout,draft,button(modifying?'Cancel Edit':'Back',back),
   el('small',{},'A quote is private until you confirm. No payment is collected.'));
 }
 form.onsubmit=async e=>{
  e.preventDefault();
  if(blocked||!checking)return;
  const quote=e.submitter?.value!=='draft';
  if(quote&&price(lines).shortfall)return;
  if(!title.value.trim()){message.textContent='Enter an event name.';return;}
  const checkout=fields.read();if(!checkout)return;
  const configuration={package_id:pkg.id,option_id:'standard',headcount:Number(guests.value),window_id:time.value,
   service_area:catalog.service_area,postcode:postcode(zip.value),address:checkout.delivery.street,checkout,instructions:notes.value,basket:structuredClone(lines)};
  const args={configuration,...(occasion?{occasion_id:occasion.id}:{title:title.value.trim()}),...(candidate?{candidate_id:candidate.id}:{})};
  form.inert=true;message.textContent=quote?'Preparing quote…':'Saving basket…';
  try{await save(args,quote,order?.id);}
  catch(err){message.textContent=err.message;form.inert=false;message.scrollIntoView({block:'center'});}
 };
 if(initial.postcode)chooseArea();else draw();
 if(editDetails&&shopping&&!blocked)form.editDetails();
 return form;
}

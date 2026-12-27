import {el,human} from '/shared/client.js';
// HarvestShare GUI: five hash-routed views over the same Core run state as
// the harvestshare.* tools. Catalogue views mirror the reference shop layout
// (header, category rail, product card grid with pictures and prices).
const money=c=>'$'+(c/100).toFixed(2);
const day=v=>v?String(v).slice(0,10):'—';
document.body.dataset.app='harvestshare';document.title='HarvestShare · PALE';
let csrf='',version=null;
let route=(location.hash.replace('#/','')||'hs-box-preview');
const ROUTES=[['hs-share','My share'],['hs-box-preview','Box preview'],['hs-swap','Swap & add-ons'],['hs-pickup','Pickup'],['hs-credits','Credits']];
let data={products:[],categories:[],options:[],sites:[],shares:[],boxes:[],credits:[],orders:[],household:null};
let query='',category='featured',sort='featured',shown=24,swapRemove=null,selectedSite=null;
const status=el('p',{class:'hs-status',role:'status','aria-live':'polite',id:'status'},'Connecting…');
const search=el('input',{type:'search',placeholder:'Search products','aria-label':'Search products'});
const main=el('div',{class:'hs-main'});
const nav=el('nav',{class:'hs-nav','aria-label':'HarvestShare navigation'});
const catNav=el('nav',{class:'hs-catnav','aria-label':'Shop categories'});
const dialog=el('dialog',{'aria-label':'Confirm action'});
async function request(url,method='GET',value){
  const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(value)}:{})});
  const out=await r.json();if(!r.ok)throw Error(out.error||'Request failed');return out;
}
async function call(name,args={}){
  const r=await request('/api/call','POST',{name,arguments:args});
  if(!['ok','committed','ready'].includes(r.status))throw Error(r.message||r.status);
  if(r.version)version=r.version;return r;
}
async function listAll(name,args={}){
  const items=[];let cursor=null;
  do{const r=await call(name,{...args,limit:100,...(cursor?{cursor}:{})});items.push(...r.items);cursor=r.next_cursor;}while(cursor);
  return items;
}
async function write(name,args,message){
  try{
    const r=await call(name,{...args,expected_version:version,request_id:'web-'+crypto.randomUUID()});
    status.textContent=message||'Saved.';status.dataset.error='false';
    await refresh();return r;
  }catch(e){status.textContent=e.message;status.dataset.error='true';throw e;}
}
function confirmAction(title,text,confirmLabel,onConfirm){
  const yes=el('button',{type:'button',class:'hs-btn',onclick:async()=>{dialog.close();await onConfirm().catch(()=>{});}},confirmLabel);
  dialog.replaceChildren(el('h2',{},title),el('p',{},text),
    el('div',{class:'hs-dialog-actions'},el('button',{type:'button',class:'hs-btn secondary',onclick:()=>dialog.close()},'Cancel'),yes));
  dialog.showModal();
}
const memberShare=()=>data.shares.find(s=>s.id==='share-001')||data.shares.find(s=>s.household_id==='household-001'&&s.status==='active')||data.shares[0];
const memberBoxes=()=>data.boxes.filter(b=>b.share_id===(memberShare()||{}).id).sort((a,b)=>a.pickup_date.localeCompare(b.pickup_date));
const nextBox=()=>memberBoxes().find(b=>['planned','customised'].includes(b.status));
const product=id=>data.products.find(p=>p.id===id);
const site=id=>data.sites.find(s=>s.id===id);
const option=id=>data.options.find(o=>o.id===id);
function priceLine(p){
  return el('p',{class:'hs-price'},p.sale_price_cents!=null?el('s',{},money(p.price_cents)):null,
    money(p.sale_price_cents??p.price_cents)+' / '+p.unit,
    p.sale_price_cents!=null?el('span',{class:'hs-sale'},' Sale'):null);
}
function productCard(p,action){
  return el('article',{class:'hs-card','data-record-id':p.id},
    el('img',{src:'/'+p.image,alt:p.name,loading:'lazy'}),
    el('div',{class:'hs-card-body'},el('h3',{},p.name),el('span',{class:'hs-producer'},p.producer),
      priceLine(p),
      el('span',{class:'hs-stock'+(p.stock<=0?' out':'')},p.stock<=0?'Out of stock':p.stock+' in stock'),
      action||null));
}
function catalogueProducts(){
  let items=data.products.filter(p=>{
    if(query&&!(p.name+' '+p.producer+' '+p.subcategory).toLowerCase().includes(query))return false;
    if(category==='featured')return p.featured;
    if(category==='new')return p.featured||p.sale_price_cents!=null;
    if(category==='deals')return p.sale_price_cents!=null;
    const cat=data.categories.find(c=>c.slug===category);
    if(!cat)return true;
    if(p.category_id===cat.id)return true;
    const parent=data.categories.find(c=>c.id===p.category_id);
    return parent&&parent.parent_id===cat.id;
  });
  if(sort==='price-asc')items=[...items].sort((a,b)=>(a.sale_price_cents??a.price_cents)-(b.sale_price_cents??b.price_cents));
  if(sort==='price-desc')items=[...items].sort((a,b)=>(b.sale_price_cents??b.price_cents)-(a.sale_price_cents??a.price_cents));
  if(sort==='name')items=[...items].sort((a,b)=>a.name.localeCompare(b.name));
  return items;
}
function rail(){
  const ORDER=['featured','new','produce','meat-seafood','dairy-eggs','prepared-foods','frozen','bakery','pantry','drinks','holiday','deals'];
  const tops=data.categories.filter(c=>c.level===1).sort((a,b)=>ORDER.indexOf(a.slug)-ORDER.indexOf(b.slug));
  const subs=data.categories.filter(c=>c.parent_id==='cat-produce');
  const btn=c=>el('button',{type:'button','aria-current':String(category===c.slug),
    onclick:()=>{category=c.slug;shown=24;render();}},c.name);
  return el('aside',{class:'hs-rail','aria-label':'Categories'},el('h3',{},'Shop'),
    ...tops.map(btn),el('h3',{},'Produce'),...subs.map(btn));
}
function toolbar(title,count){
  const select=el('select',{'aria-label':'Sort products',onchange:e=>{sort=e.target.value;render();}},
    ...[['featured','Featured'],['price-asc','Price: low to high'],['price-desc','Price: high to low'],['name','Name A–Z']]
      .map(([v,l])=>el('option',{value:v,...(sort===v?{selected:'selected'}:{})},l)));
  return el('div',{class:'hs-toolbar'},el('h2',{},title),el('span',{},count+' products'),
    el('label',{},'Sort ',select));
}
function gridView(title,actionFor){
  const items=catalogueProducts();
  const grid=el('div',{class:'hs-grid'},...items.slice(0,shown).map(p=>productCard(p,actionFor?actionFor(p):null)));
  const more=items.length>shown?el('p',{},el('button',{type:'button',class:'hs-btn secondary',
    onclick:()=>{shown+=24;render();}},'Show more ('+(items.length-shown)+' remaining)')):null;
  return el('div',{class:'hs-layout'},rail(),el('div',{class:'hs-main'},toolbar(title,items.length),
    items.length?grid:el('p',{},'No products match. Clear the search or pick another category.'),more));
}
function boxSummary(box){
  if(!box)return el('section',{class:'hs-panel'},el('h3',{},'No upcoming box'),el('p',{},'Subscribe to a share to see your next box.'));
  const s=site(box.pickup_site_id);
  return el('section',{class:'hs-panel'},el('h3',{},'Your next box — '+day(box.pickup_date)),
    el('p',{},el('span',{class:'hs-tag'},human(box.status)),' Collect from '+(s?s.name+' ('+s.day+')':box.pickup_site_id)+
      '. Swap, hold or donate before the cutoff (Wednesday 17:00 before pickup).'),
    el('div',{class:'hs-rows'},...box.items.map(id=>{const p=product(id);return p?el('div',{class:'hs-row'},
      el('img',{src:'/'+p.image,alt:p.name}),el('div',{class:'grow'},el('strong',{},p.name),
      el('div',{class:'hs-producer'},p.producer)),priceLine(p)):null;})));
}
function shareView(){
  const share=memberShare();const box=nextBox();const opt=share?option(share.option_id):null;
  const sizeSelect=el('select',{'aria-label':'Share size'},
    ...data.options.map(o=>el('option',{value:o.id,...(share&&o.id===share.option_id?{selected:'selected'}:{})},
      o.name+' — '+money(o.price_cents)+' / delivery')));
  const siteSelect=el('select',{'aria-label':'Pickup site for a new share'},
    ...data.sites.map(s=>el('option',{value:s.id},s.name+' ('+s.day+')'+(s.assigned_count>=s.capacity?' — full':''))));
  const nameInput=el('input',{type:'text',placeholder:'Household name','aria-label':'Household name'});
  return el('div',{class:'hs-main'},
    el('div',{class:'hs-toolbar'},el('h2',{},'My share')),
    share?el('section',{class:'hs-panel'},el('h3',{},opt?opt.name:'Farm share'),
      el('p',{},el('span',{class:'hs-tag'},human(share.status)),' '+money(opt?opt.price_cents:0)+' per delivery · '+
        (opt?opt.frequency:'')+' · subscribed '+day(share.subscribed_at)),
      el('p',{},'Pickup: '+(site(share.pickup_site_id)||{}).name),
      el('div',{class:'hs-form'},el('label',{},'Change size',sizeSelect),
        el('button',{type:'button',class:'hs-btn',onclick:()=>write('harvestshare.shares.update_size',
          {id:share.id,option_id:sizeSelect.value},'Share size updated.')},'Update size'),
        box?el('button',{type:'button',class:'hs-btn secondary',onclick:()=>confirmAction('Vacation hold',
          'Hold the box for '+day(box.pickup_date)+'? No box will be packed that week.','Hold box',
          ()=>write('harvestshare.shares.hold',{id:share.id,box_id:box.id},'Hold confirmed; confirmation Mail recorded.'))},'Hold next box'):null,
        box?el('button',{type:'button',class:'hs-btn secondary',onclick:()=>confirmAction('Donate box',
          'Donate the box for '+day(box.pickup_date)+' instead of collecting it?','Donate box',
          ()=>write('harvestshare.shares.donate',{id:share.id,box_id:box.id},'Box will be donated.'))},'Donate next box'):null,
        el('button',{type:'button',class:'hs-btn danger',onclick:()=>confirmAction('Cancel share',
          'Cancel this share? Future boxes stop and your pickup place is released.','Cancel share',
          ()=>write('harvestshare.shares.cancel',{id:share.id},'Share cancelled.'))},'Cancel share'))):null,
    boxSummary(box),
    el('section',{class:'hs-panel'},el('h3',{},'Subscribe or renew'),
      el('div',{class:'hs-form'},el('label',{},'Household',nameInput),el('label',{},'Share',sizeSelect.cloneNode(true)),
        el('label',{},'Pickup site',siteSelect),
        el('button',{type:'button',class:'hs-btn',onclick:e=>{
          const form=e.target.closest('.hs-form');const selects=form.querySelectorAll('select');
          write('harvestshare.shares.subscribe',{household_name:nameInput.value||undefined,
            household_id:nameInput.value?undefined:'household-001',option_id:selects[0].value,
            pickup_site_id:selects[1].value,renews_share_id:share?share.id:undefined},
            'Subscription created; renewal Mail recorded.').catch(()=>{});}},'Subscribe'))),
    el('section',{class:'hs-panel'},el('h3',{},'Box history'),
      el('div',{class:'hs-rows'},...memberBoxes().slice(-8).reverse().map(b=>el('div',{class:'hs-row'},
        el('div',{class:'grow'},el('strong',{},day(b.pickup_date)),el('div',{class:'hs-producer'},b.items.length+' items')),
        el('span',{class:'hs-tag'},human(b.status)))))));
}
function swapView(){
  const box=nextBox();
  if(!box)return el('div',{class:'hs-main'},el('h2',{},'Swap & add-ons'),boxSummary(null));
  if(!swapRemove||!box.items.includes(swapRemove))swapRemove=box.items[0];
  const removeSelect=el('select',{'aria-label':'Item to swap out',onchange:e=>{swapRemove=e.target.value;render();}},
    ...box.items.map(id=>{const p=product(id);return el('option',{value:id,...(id===swapRemove?{selected:'selected'}:{})},p?p.name:id);}));
  const head=el('div',{class:'hs-main'},el('div',{class:'hs-toolbar'},el('h2',{},'Swap & add-ons')),
    el('section',{class:'hs-panel'},el('h3',{},'Customise your '+day(box.pickup_date)+' box'),
      el('p',{},'Pick the item you do not want, then swap in anything in stock below. Changes close at the Wednesday 17:00 cutoff.'),
      el('div',{class:'hs-form'},el('label',{},'Swap out',removeSelect))),
    boxSummary(box));
  const grid=gridView('Swap in',p=>el('button',{type:'button',disabled:p.stock<=0||box.items.includes(p.id)?'disabled':false,
    onclick:()=>write('harvestshare.boxes.swap',{box_id:box.id,remove_product_id:swapRemove,add_product_id:p.id},
      'Swapped in '+p.name+'.').catch(()=>{})},box.items.includes(p.id)?'Already in box':'Swap in'));
  const addons=data.products.filter(p=>!['cat-produce','cat-fruit','cat-vegetables','cat-herbs-aromatics'].includes(p.category_id));
  const orders=data.orders.filter(o=>o.household_id==='household-001');
  const addonPanel=el('div',{class:'hs-main'},el('section',{class:'hs-panel'},el('h3',{},'Add-ons for this box'),
    el('p',{},'Eggs, dairy, bread and pantry extras ride along with your box. Issued credit is applied first when you order.'),
    el('div',{class:'hs-grid'},...addons.slice(0,12).map(p=>productCard(p,
      el('button',{type:'button',disabled:p.stock<=0?'disabled':false,
        onclick:()=>write('harvestshare.addons.order',{household_id:'household-001',product_id:p.id,box_id:box.id,quantity:1,use_credit:true},
          'Add-on ordered: '+p.name).catch(()=>{})},'Add to box')))),
    orders.length?el('div',{},el('h3',{},'Your add-on orders'),el('div',{class:'hs-rows'},
      ...orders.map(o=>{const p=product(o.product_id);return el('div',{class:'hs-row'},
        el('div',{class:'grow'},el('strong',{},p?p.name:o.product_id),
          el('div',{class:'hs-producer'},day(o.ordered_at)+' · '+money(o.price_cents*o.quantity)+
            (o.credit_applied_cents?' · credit applied '+money(o.credit_applied_cents):''))),
        el('span',{class:'hs-tag'},human(o.status)),
        o.status==='ordered'?el('button',{type:'button',class:'hs-btn secondary',
          onclick:()=>write('harvestshare.addons.cancel',{id:o.id},'Add-on cancelled; credit reissued.').catch(()=>{})},'Cancel'):null);}))) :null));
  return el('div',{},head,grid,addonPanel);
}
function pickupView(){
  const share=memberShare();
  if(!selectedSite)selectedSite=share?share.pickup_site_id:null;
  return el('div',{class:'hs-main'},el('div',{class:'hs-toolbar'},el('h2',{},'Pickup site & day')),
    el('p',{},'Choose where you collect. Full sites cannot take new shares; changes close at the Wednesday 17:00 cutoff before pickup.'),
    el('div',{class:'hs-rows'},...data.sites.map(s=>el('label',{class:'hs-row'},
      el('input',{type:'radio',name:'pickup-site',value:s.id,...(s.id===selectedSite?{checked:'checked'}:{}),
        onchange:()=>{selectedSite=s.id;render();}}),
      el('div',{class:'grow'},el('strong',{},s.name),
        el('div',{class:'hs-producer'},s.day+' pickup · cutoff '+s.cutoff)),
      el('span',{class:'hs-tag'},s.assigned_count>=s.capacity?'Full':(s.capacity-s.assigned_count)+' places left'),
      share&&s.id===share.pickup_site_id?el('span',{class:'hs-tag'},'Your site'):null))),
    el('p',{},el('button',{type:'button',class:'hs-btn',
      onclick:()=>write('harvestshare.pickup.change_site',{share_id:share.id,to_site_id:selectedSite},
        'Pickup site changed; confirmation Mail recorded.').catch(()=>{})},'Change pickup site')));
}
function creditsView(){
  const mine=data.credits.filter(c=>c.household_id==='household-001');
  const balance=mine.filter(c=>c.status==='issued').reduce((s,c)=>s+c.amount_cents-(c.applied_cents||0),0);
  return el('div',{class:'hs-main'},el('div',{class:'hs-toolbar'},el('h2',{},'Credits')),
    el('section',{class:'hs-panel'},el('h3',{},'Balance '+money(balance)),
      el('p',{},'Harvest-shortfall credits expire 90 days after issue and are applied first when you order add-ons.')),
    el('table',{class:'hs-table'},el('thead',{},el('tr',{},
      ...['Issued','Reason','Amount','Applied','Expires','Status'].map(h=>el('th',{},h)))),
      el('tbody',{},...(mine.length?mine.map(c=>el('tr',{},
        el('td',{},day(c.issued_at)),el('td',{},human(c.reason)),el('td',{},money(c.amount_cents)),
        el('td',{},money(c.applied_cents||0)),el('td',{},day(c.expires_at)),
        el('td',{},el('span',{class:'hs-tag'},human(c.status)))))
        :[el('tr',{},el('td',{colspan:'6'},'No credits yet. Short harvests issue credit here.'))]))));
}
function hero(){
  const box=nextBox();
  return el('section',{class:'hs-hero'},el('img',{src:'/img/pic-10.jpg',alt:'Seasonal farm box'}),
    el('div',{},el('h2',{},category==='featured'?'Featured':'Shop '+human(category)),
      el('p',{},'Seasonal boxes from Riverbend Farm. Preview the week, swap what you dislike, hold or donate when you are away.'),
      el('p',{},box?'Next box '+day(box.pickup_date)+' · '+box.items.length+' items · collect from '+(site(box.pickup_site_id)||{}).name:'No upcoming box')));
}
function render(){
  if(!ROUTES.some(([id])=>id===route))route='hs-box-preview';
  nav.replaceChildren(...ROUTES.map(([id,label])=>el('button',{type:'button','data-route':id,
    'aria-current':id===route?'page':false,onclick:()=>{location.hash='/'+id;}},label)));
  const ORDER=['featured','new','produce','meat-seafood','dairy-eggs','prepared-foods','frozen','bakery','pantry','drinks','holiday','deals'];
  catNav.replaceChildren(...data.categories.filter(c=>c.level===1)
    .sort((a,b)=>ORDER.indexOf(a.slug)-ORDER.indexOf(b.slug))
    .map(c=>el('button',{type:'button','aria-current':String(category===c.slug),
      onclick:()=>{category=c.slug;shown=24;if(route!=='hs-box-preview')location.hash='/hs-box-preview';else render();}},c.name)));
  const view=route==='hs-share'?shareView():route==='hs-swap'?swapView():
    route==='hs-pickup'?pickupView():route==='hs-credits'?creditsView():
    el('div',{},hero(),gridView(category==='featured'?'Featured this week':'Shop '+human(category),null));
  main.replaceChildren(view);
}
async function refresh(){
  // Sequential: the Web Host serialises MCP calls, and parallel list calls
  // can queue past the client timeout on reload.
  const products=await listAll('harvestshare.products.list');
  const categories=await listAll('harvestshare.categories.list');
  const options=await listAll('harvestshare.share_options.list');
  const sites=await listAll('harvestshare.pickup_sites.list');
  const shares=await listAll('harvestshare.shares.list',{household_id:'household-001'});
  const boxes=await listAll('harvestshare.boxes.list',{share_id:'share-001'});
  const credits=await listAll('harvestshare.credits.list',{household_id:'household-001'});
  const orders=await listAll('harvestshare.addon_orders.list',{household_id:'household-001'});
  const household=await call('harvestshare.households.get',{id:'household-001'});
  data={products,categories,options,sites,shares,boxes,credits,orders,household:household.item};
  render();
}
search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();shown=24;
  if(route!=='hs-box-preview'&&route!=='hs-swap')location.hash='/hs-box-preview';else render();});
window.addEventListener('hashchange',()=>{route=location.hash.replace('#/','')||'hs-box-preview';render();});
document.querySelector('#app').replaceChildren(el('div',{class:'hs-shell'},
  el('header',{class:'hs-top'},el('div',{class:'hs-top-inner'},
    el('div',{class:'hs-logo'},'HarvestShare',el('small',{},'RIVERBEND FARM · CSA')),
    nav,el('div',{class:'hs-search'},search,
      el('button',{type:'button',class:'hs-btn secondary',onclick:()=>refresh().catch(e=>{status.textContent=e.message;})},'Refresh'))),catNav),
  status,main),dialog);
try{
  const token=new URLSearchParams(location.hash.slice(1)).get('access');
  if(token){history.replaceState(null,'',location.pathname+'#/hs-box-preview');route='hs-box-preview';({csrf}=await request('/session','POST',{token}));}
  else ({csrf}=await request('/session'));
  await refresh();status.textContent='All changes saved';
}catch(e){status.textContent=e.message;status.dataset.error='true';}

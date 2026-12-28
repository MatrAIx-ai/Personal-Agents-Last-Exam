'use strict';
// The web host owns authentication and the MCP connection. Only committed reads
// populate the page. The catalogue file contains public labels and no prices.
const $=s=>document.querySelector(s);
const main=$('main'), notice=$('#notice'), search=$('[data-testid=search]');
const escape=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const formats=new Map();
function currencyFormat(currency){
  if(!formats.has(currency))formats.set(currency,new Intl.NumberFormat('en-IE',{
    style:'currency',currency,currencyDisplay:currency==='EUR'?'symbol':'code'
  }));
  return formats.get(currency);
}
// Work with decimal strings so saving a large integer ceiling cannot round it.
function decimal(minor,digits){
  const raw=String(minor).padStart(digits+1,'0');
  return digits?raw.slice(0,-digits)+'.'+raw.slice(-digits):raw;
}
function money(minor,currency='EUR'){
  if(minor==null)return 'Unknown';
  const format=currencyFormat(currency);
  return format.format(decimal(minor,format.resolvedOptions().maximumFractionDigits));
}
const jarCount=n=>n===1?'One jar':n+' jars';
const packLabel=(p,n)=>n===1?'One '+p.grams+' g jar':n+' × '+p.grams+' g jars';
const historyNote='Prices marked “History only” are for comparison. Alerts never checked them.';
const stamp=(d,withTime=false)=>new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',
  ...(withTime?{hour:'2-digit',minute:'2-digit'}:{}),timeZone:'Europe/Paris'});
const link=(to,label,id='',cls='')=>`<a href="#/${escape(to)}" class="${cls}" data-testid="${escape(id)}">${escape(label)}</a>`;
const outside=(url,label)=>`<a target="_blank" rel="noreferrer noopener" href="${escape(url)}">${escape(label)} ↗</a>`;
const countLabel=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const routePath=()=>location.hash.slice(2).split('?')[0];
const route=()=>routePath().split('/').map(v=>{try{return decodeURIComponent(v);}catch{return '';}});
const navigate=hash=>{if(location.hash==='#/'+hash)render();else location.hash='/'+hash;};
// Keep private form and viewport state on this history entry only. A shared
// URL carries filters, never a draft. The Host remains the source of all prices.
history.scrollRestoration='manual';
function entry(){
  const saved=history.state;
  return saved?.path===location.hash&&saved.epoch===view.version.epoch?saved:{};
}
function remember(changes){
  if(main.dataset.ready!=='true'||main.dataset.route!==location.hash.slice(2))return;
  history.replaceState({...entry(),path:location.hash,epoch:view.version.epoch,y:scrollY,...changes},'');
}
function rememberPlace(){
  if(main.dataset.ready==='true'&&scrollY!==entry().y)remember({});
}
window.addEventListener('scrollend',rememberPlace);
window.addEventListener('pagehide',rememberPlace);
document.addEventListener('click',rememberPlace,true);
main.addEventListener('toggle',e=>{
  if(e.target.matches('details.offer'))remember({open:[...main.querySelectorAll('details.offer[open]')].map(row=>row.dataset.offer)});
},true);
let openingPress;
// Only choices offered by the page can be restored from a shared link.
function bindList(ids,draw,rangeButtons=[]){
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const controls=ids.map(id=>$('#'+id));
  const ranges=Array.from(rangeButtons,btn=>btn.dataset.range);
  let range=ranges.find(value=>value===params.get('range'))??ranges[0];
  function change(){
    const next=new URLSearchParams();
    for(const box of controls)if(box.selectedIndex>0)next.set(box.id,box.value);
    if(range!==ranges[0])next.set('range',range);
    const hash=routePath()+(next.toString()?'?'+next:'');
    history.pushState(null,'','#/'+hash);
    main.dataset.route=hash;
    draw(range);
  }
  for(const box of controls){
    const choice=params.get(box.id);
    box.selectedIndex=0;
    if([...box.options].some(o=>o.value===choice))box.value=choice;
    box.onchange=change;
  }
  for(const btn of rangeButtons)btn.onclick=()=>{
    if(range===btn.dataset.range)return;
    range=btn.dataset.range;
    change();
  };
  draw(range);
}
let csrf,catalog,canWrite,view,refreshEditor,sequence=0,pending=false;
const product=id=>catalog.products.find(p=>p.gtin===id);
const shop=id=>catalog.sellers.find(s=>s.id===id);
const name=p=>p?(p.brand.includes('Nutella')?'':p.brand+' ')+p.display_name_en:'Other product';
const image=(p,size='')=>p?`<img class="pack ${size}" src="/${p.gtin}.jpg" alt="${escape(name(p))}, ${p.grams} g">`:'';
const site=q=>catalog.locations[q.source_id]||[];
const place=q=>[shop(q.seller_id)?.name||'Other shop',site(q)[0]].filter(Boolean).join(' · ');
const isMatch=q=>q.effective_status==='available'&&q.eligibility==='eligible'&&!q.missing_fields.length;
const forItem=p=>view.offers.filter(q=>q.product_family_id===p.gtin&&q.variant_revision==='standard'&&q.pack_amount===p.grams&&q.pack_unit==='g'&&q.quantity===1&&q.currency==='EUR'&&q.total_minor!=null);
const byDate=(a,b)=>Date.parse(b.valid_from)-Date.parse(a.valid_from);
const available=p=>forItem(p).filter(isMatch).sort((a,b)=>a.total_minor-b.total_minor);
const current=w=>w.state==='paused'?'Paused':'Active';
function showError(msg){
  notice.innerHTML=`<div role="alert" data-testid="error">${escape(msg)}</div>`;
  notice.scrollIntoView({block:'nearest'});
}
async function request(path,body){
  const response=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json',...(csrf?{'x-pale-csrf':csrf}:{})},body:JSON.stringify(body)}:{});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'The service is unavailable.');
  return result;
}
const call=(op,args={})=>request('/api/call',{name:'pricewatch.'+op,arguments:args});
const versionKey=v=>v.epoch+'-'+v.revision;
async function readState(){
  // Discard a split view if another client commits between pages.
  for(let attempt=0;attempt<3;attempt++){
    const versions=new Set();
    async function pages(op,params={}){
      const rows=[];let offset=0,page;
      do{
        page=await call(op,{...params,offset,limit:100});
        if(page.status!=='ok')throw Error('Unable to read current prices and alerts.');
        versions.add(versionKey(page.version));
        rows.push(...page.items);offset=page.next_offset;
      }while(offset!==null);
      return {rows,version:page.version,now:page.as_of};
    }
    const [prices,alerts]=await Promise.all([pages('offers.list',{include_inactive:true}),pages('watch.list')]);
    const [action,id]=route();
    let detail=null;
    if(['watch','edit','pause','resume'].includes(action)&&alerts.rows.some(w=>w.id===id)){
      const candidates=[],transitions=[];
      let co=0,ho=0;
      do{
        const result=await call('watch.get',{watch_id:id,candidate_offset:co??candidates.length,history_offset:ho??transitions.length,limit:100});
        if(result.status!=='ok') throw Error('This alert has changed. Refresh to see the latest version.');
        versions.add(versionKey(result.version));
        candidates.push(...result.candidates);transitions.push(...result.transitions);
        detail={watch:result.watch,candidates,transitions};
        co=result.next_candidate_offset;ho=result.next_history_offset;
      }while(co!==null||ho!==null);
    }
    if(versions.size===1)return {offers:prices.rows,watches:alerts.rows,detail,version:prices.version,now:prices.now};
  }
  throw Error('Prices changed during loading. Refresh to get the latest prices.');
}
function crumbs(extra=''){
  return `<nav class="trail">${link('browse','Home')} <span>›</span> ${link('browse','Groceries')} <span>›</span> ${link('browse','Spreads')} ${extra?' <span>›</span> '+escape(extra):''}</nav>`;
}
function browse(q=''){
  search.value=q;
  const rows=catalog.products.filter(p=>forItem(p).length&&(name(p)+' '+p.name+' '+p.grams+' g').toLowerCase().includes(q.toLowerCase()));
  // Keep current offers first, then compare the amounts actually shown on the cards.
  const cards=rows.map(p=>{
    const best=available(p)[0];
    return {p,live:!!best,price:(best||forItem(p).sort(byDate)[0]).total_minor};
  });
  const card=({p,live,price})=>{
    return `<article class="tile">
      <a href="#/product/${p.gtin}" data-testid="product-${p.gtin}">
        ${image(p)}<h2>${escape(name(p))} · ${p.grams} g</h2>
        <p>${countLabel(forItem(p).length,'price observation')}</p>
        <div class="from">${live?'From':'Last seen'} <strong>${money(price)}</strong></div>
        <span class="btn dark">Compare prices</span>
      </a></article>`;
  };
  main.innerHTML=crumbs()+`<h1>${q?'Results for “'+escape(q)+'”':'Peanut butter & spreads'}</h1>
    <div class="shelf"><div><p>${countLabel(rows.length,'product')} · Prices observed in France</p><div class="filters">
    ${['','Peanut','Hazelnut','Creamy','Crunchy'].map(f=>link('browse'+(f?'/'+f:''),f||'All spreads','','chip '+(q===f?'chosen':''))).join('')}</div></div>
    <label>Sort by <select id="order"><option value="featured">Featured</option><option value="price">Lowest price</option><option value="name">Product name</option></select></label></div>
    <section class="grid"></section>`;
  const update=()=>{
    const sort=$('#order').selectedIndex;
    const ordered=[...cards];
    if(sort===1)ordered.sort((a,b)=>Number(b.live)-Number(a.live)||a.price-b.price);
    if(sort===2)ordered.sort((a,b)=>name(a.p).localeCompare(name(b.p)));
    $('.grid').innerHTML=ordered.map(card).join('')||
      '<p>No matching products. <a href="#/browse">Browse all spreads</a></p>';
  };
  bindList(['order'],update);
}
function tabs(p,on){
  return `<nav class="tabs">${[['product','Prices','prices'],['history','Price history','history'],['about','Product details','about']]
    .map(([path,text,id])=>link(path+'/'+p.gtin,text,id,on===path?'selected':'')).join('')}</nav>`;
}
function alertCTA(p){
  return canWrite?link('alert/'+p.gtin,'Create price alert','new-alert','btn blue'):'<span class="pill">View only</span>';
}
function productPage(p,on){
  const quotes=forItem(p).sort(byDate),best=available(p)[0];
  const different=catalog.products.filter(s=>s.gtin!==p.gtin&&forItem(s).length);
  main.innerHTML=crumbs(p.display_name_en)+`<section class="hero">
    <div class="photo">${image(p,'big')}</div>
    <div class="description"><h1>${escape(name(p))} (${p.grams} g)</h1>
    <b class="tag">${countLabel(quotes.length,'price')}</b> <span>One jar · In store</span>
    <p>${best?'Lowest matching price':'Last observed price'} <strong>${money((best||quotes[0]).total_minor)}</strong></p>
    ${alertCTA(p)}<p class="fine">Seen ${stamp((best||quotes[0]).valid_from)} · Includes tax</p></div>
  </section>${tabs(p,on)}<section id="body"></section>`;
  if(on==='about'){
    $('#body').innerHTML=`<h2>Product details</h2><p>${escape(p.name)} · ${p.pack_count} × ${p.grams} g</p>
      <p>${escape(p.credit)} ${link('sources','Photo credits')}</p>
      <h2>Other spreads</h2><div class="filters">${different.map(s=>link('product/'+s.gtin,name(s),'','chip')).join('')}</div>`;
    return;
  }
  if(on==='history'){historyPanel(p,quotes);return;}
  $('#body').innerHTML=`<h2>Compare prices and shops</h2>
    <p class="fine">Store labels as of ${stamp(view.now)}. Published offers have a 45-day alert window. ${historyNote}</p>
    <div class="filters"><select aria-label="Filter by shop" id="shop">${shops(quotes)}</select>
    <select aria-label="Which prices" id="scope"><option value="all">All observations</option><option value="eligible">Eligible now</option><option value="conditional">Conditional prices</option></select>
    <select id="sort" aria-label="Order prices"><option value="recent">Recent first</option><option value="lowest">Lowest first</option></select></div>
    <section id="offers"></section>`;
  function draw(){
    const selection=$('#scope').selectedIndex;
    const filtered=quotes.filter(q=>(!$('#shop').value||q.seller_id===$('#shop').value)&&
      (!selection||(selection===1?isMatch(q):q.eligibility!=='eligible')));
    if($('#sort').selectedIndex)filtered.sort((a,b)=>a.total_minor-b.total_minor);
    const batch=8,size=Math.max(batch,entry().rows||0),offers=$('#offers');
    offers.innerHTML=filtered.slice(0,size).map(offerRow).join('')+(filtered.length>size?'<button class="btn light" id="more">Show more prices</button>':'')||
      '<p>No matching prices. Try a different shop or price filter.</p>';
    const more=$('#more');
    if(more)more.onclick=()=>{
      const first=offers.children.length-1;
      more.insertAdjacentHTML('beforebegin',filtered.slice(first,first+batch).map(offerRow).join(''));
      remember({rows:offers.children.length-1});
      if(first+batch>=filtered.length){
        if(document.activeElement===more)offers.children[first].querySelector('summary').focus({preventScroll:true});
        more.remove();
      }
    };
  }
  bindList(['shop','scope','sort'],draw);
}
function shops(rows){
  return '<option value="">All shops</option>'+catalog.sellers.filter(s=>rows.some(q=>q.seller_id===s.id))
     .map(s=>`<option value="${s.id}">${escape(s.name)}</option>`).join('');
}
function shopLogo(terms){
  // Only the packaged catalogue supplies file names. The adjacent text names the shop.
  return terms?`<img class="shop-logo" src="/shops/${escape(terms.id)}.png" alt="" width="104" height="28">`:'';
}
function offerRow(q){
  const [city,branch,discount,discounted]=site(q);
  const terms=shop(q.seller_id);
  const type=({QUANTITY:'Multi-buy',LOYALTY_PROGRAM:'Members only',SALE:'Sale'})[discount]||'Conditions apply';
  const status=isMatch(q)?'Eligible':q.eligibility!=='eligible'?type:q.history_only?'History only':'Past price';
  const isPublic=Object.hasOwn(catalog.locations,q.source_id);
  const discountText=discounted && !q.eligible_discount_minor
    ?'included in the tag (amount unavailable)':money(q.eligible_discount_minor);
  return `<details class="offer" data-offer="${escape(q.offer_episode_id)}"><summary>
    <span class="merchant">${shopLogo(terms)}<span><b>${escape(terms?.name||'Shop')}</b><small>${escape(city||'In store')}</small></span></span>
    <span class="when">${stamp(q.valid_from)}<small>${escape(branch||'Store offer')}</small></span>
    <span class="quote"><span><b>${money(q.total_minor)}</b><small class="${isMatch(q)?'positive':''}">${status}</small>${q.history_only&&status!=='History only'?'<small>History only</small>':''}</span><span class="btn dark">Details</span></span>
    </summary>
    <div class="breakdown"><div><h3>${discount==='QUANTITY'?'Per jar with multi-buy':'One jar'}</h3>Item ${money(q.item_total_minor)} · Shipping ${money(q.shipping_minor)} · Tax ${isPublic?'included':money(q.tax_minor)} · Discount ${discountText}
    <p><strong>${isMatch(q)?'Eligible total':'Observed total'} ${money(q.total_minor)}</strong> · ${q.eligibility==='eligible'?'Standard terms':'Excluded from matches. '+type}</p>
    <p>${q.history_only?'History only · Never checked for alerts':q.effective_status==='expired'?'Past observation':q.effective_status==='available'?'Price window ends '+stamp(q.valid_until,true)+' Paris time':'No longer offered'}</p>
    </div>
    <div><h3>Shop terms</h3>${escape(terms?.terms_summary)}</div></div></details>`;
}

function historyPanel(p,quotes){
  $('#body').innerHTML=`<h2>Price history</h2>
    <p>Lowest reported shelf price on each observed day, including advertised promotions. Select a point to see the shop and terms. ${historyNote}</p>
    <div class="chartbar"><select id="shop" aria-label="Select shop">${shops(quotes)}</select><div class="filters">
    ${[[3,'3 months'],[6,'6 months'],[12,'1 year'],[24,'2 years'],[0,'All']].map(([n,t])=>`<button data-range="${n}" class="chip">${t}</button>`).join('')}</div></div>
    <div id="graph"></div><div id="stats"></div><div id="selected"></div>`;
  function draw(months){
    window.onresize=null;
    const from=new Date(view.now);from.setUTCMonth(from.getUTCMonth()-months);
    const byDay=new Map();
    for(const q of quotes){
      if((months&&Date.parse(q.valid_from)<from.getTime())||($('#shop').value&&q.seller_id!==$('#shop').value))continue;
      const day=q.valid_from.slice(0,10);
      if(!byDay.has(day)||byDay.get(day).total_minor>q.total_minor)byDay.set(day,q);
    }
    document.querySelectorAll('[data-range]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.range===months)));
    const points=[...byDay.values()].sort((a,b)=>byDate(b,a));
    $('#selected').replaceChildren();$('#stats').replaceChildren();
    if(!points.length){$('#graph').innerHTML='<p>No prices recorded in this period. Try a longer range.</p>';return;}
    $('#graph').innerHTML='<canvas tabindex="0" aria-label="Price history. Use left and right arrow keys to inspect prices."></canvas>';
    const canvas=$('canvas');
    const values=points.map(q=>q.total_minor);
    const low=Math.min(...values), high=Math.max(...values);
    const observed=points.at(-1);
    $('#stats').innerHTML=`<div><small>Last reported · ${stamp(observed.valid_from)}</small><h2>${money(observed.total_minor)}</h2>
      <span class="merchant">${shopLogo(shop(observed.seller_id))}<span>${escape(place(observed))}</span></span></div>
      <div><small>Price range · ${countLabel(points.length,'observed day')}</small><h2>${money(low)} – ${money(high)}</h2>${link('product/'+p.gtin,'Compare all prices')}</div>`;
    const previous=points.findIndex(q=>q.offer_episode_id===entry().point);
    let index=previous<0?points.length-1:previous,shown=-1;
    function plot(){
      const ratio=window.devicePixelRatio||1,w=canvas.clientWidth,h=canvas.clientHeight;
      canvas.width=w*ratio;canvas.height=h*ratio;
      const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);ctx.font='13px system-ui';
      const l=6,r=w-58,base=h-38,top=24,ymax=Math.ceil(high/100+0.2)*100;
      const x0=months?from.getTime():Date.parse(points[0].valid_from);
      const x=i=>l+(r-l)*(Date.parse(points[i].valid_from)-x0)/Math.max(1,Date.parse(view.now)-x0);
      const y=i=>base-(base-top)*values[i]/ymax;
      ctx.fillStyle='#486074';
      for(let step=0;step<=4;step++){
        const pos=base-(base-top)*step/4;
        ctx.strokeStyle='#d7e2eb';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(l,pos);ctx.lineTo(r,pos);ctx.stroke();
        ctx.fillText(money(Math.round(ymax*step/4)),r+6,pos+4);
      }
      ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(x(0),base);
      points.forEach((q,i)=>ctx.lineTo(x(i),y(i)));ctx.lineTo(x(points.length-1),base);ctx.closePath();
      const fade=ctx.createLinearGradient(0,top,0,base);fade.addColorStop(0,'#9ad3ff');fade.addColorStop(1,'#f5fbff');
      ctx.fillStyle=fade;ctx.fill();ctx.strokeStyle='#0876dc';ctx.lineWidth=2;ctx.beginPath();
      points.forEach((q,i)=>ctx.lineTo(x(i),y(i)));ctx.stroke();
      ctx.fillStyle='#096aba';points.forEach((q,i)=>{ctx.beginPath();ctx.arc(x(i),y(i),i===index?6:3,0,2*Math.PI);ctx.fill();});
      ctx.fillStyle='#486074';ctx.fillText(stamp(x0),l,h-11);
      ctx.textAlign='right';ctx.fillText(stamp(view.now),r,h-11);
      const q=points[index];
      // Resizing the canvas must leave the open details and focus intact.
      if(shown!==index) $('#selected').innerHTML=`<p><strong>${stamp(q.valid_from)} · ${money(q.total_minor)}</strong> · ${escape(place(q))} · ${q.history_only?'History only · Never checked for alerts':q.eligibility==='eligible'?'Regular eligibility':'Restrictions apply'}</p>${offerRow(q)}`;
      if(shown!==-1&&shown!==index)remember({point:q.offer_episode_id,open:[]});
      shown=index;
      canvas.onclick=e=>{
        const dx=e.clientX-canvas.getBoundingClientRect().left;
        index=points.reduce((b,_,i)=>Math.abs(x(i)-dx)<Math.abs(x(b)-dx)?i:b,0);plot();
      };
    }
    canvas.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();index=Math.max(0,Math.min(points.length-1,index+(e.key==='ArrowRight'?1:-1)));plot();}};
    plot();window.onresize=plot;
  }
  // The first button is the default. Zero explicitly means all dates.
  bindList(['shop'],range=>draw(Number(range)),document.querySelectorAll('[data-range]'));
}
function watchList(){
  main.innerHTML=`<h1>My alerts</h1><p>Review new matches here. Pausing an alert keeps its price history.</p>
    <div class="filters"><select id="filter" aria-label="Show alerts"><option value="">All alerts</option><option value="active">Active</option><option value="paused">Paused</option></select>
    ${link('browse','Find a product','','btn dark')}</div><section id="list"></section>`;
  const update=()=>{
    $('#list').innerHTML=view.watches.filter(w=>!$('#filter').value||w.state===$('#filter').value).map(w=>{
      const p=product(w.criteria.product_family_id),c=w.criteria;
      return `<a class="watchrow" href="#/watch/${escape(w.id)}" data-testid="watch-${escape(w.id)}">
        ${image(p,'small')}<div><h3>${escape(name(p))} · ${c.quantity===1?'':c.quantity+' × '}${c.pack_amount} ${escape(c.pack_unit)}</h3>
        <small>${current(w)} · ${countLabel(w.available_candidate_count,'current match','current matches')}</small></div>
        <strong>${money(c.ceiling_minor,c.currency)} <span>›</span></strong></a>`;
    }).join('')||'<p>No alerts in this view.</p>';
  };
  bindList(['filter'],update);
}
function heading(p,quantity=1){
  return `<div class="mini">${image(p,'small')}<div><h2>${escape(name(p))}</h2><p>${packLabel(p,quantity)} · In store</p></div></div>`;
}
function detailPage(p,d){
  const w=d.watch,c=w.criteria,pause=w.state==='active',state=pause?'pause':'resume';
  const active=d.candidates.filter(k=>k.effective_status==='available_in_app');
  const candidate=k=>{
    const q=view.offers.find(o=>o.offer_episode_id===k.offer_episode_id);
    return `<article class="match" data-testid="candidate">
      <div><strong>${money(k.total_minor,k.currency)} · ${escape(q?place(q):'Store price')}</strong><small>Match window ends ${stamp(k.valid_until,true)} Paris time</small></div>
      ${link('product/'+p.gtin,'See prices','','btn dark')}</article>`;
  };
  const events={watch_created:'Alert created',criteria_changed:'Target updated',paused:'Paused',resumed:'Resumed',
    candidate_available:'Price matched',candidate_withdrawn:'Match withdrawn',candidate_expired:'Match expired'};
  // A clock advance changes availability without writing a transition. Show
  // the window end immediately, and use the same date after settlement, even
  // for older saved histories that recorded the later processing time.
  const byId=new Map(d.candidates.map(k=>[k.id,k]));
  const timeline=d.transitions.map(t=>t.kind==='candidate_expired'
    ? {...t,at:byId.get(t.candidate_id).valid_until} : t);
  for(const k of d.candidates){
    if(k.status==='available_in_app'&&k.effective_status==='expired')
      timeline.push({kind:'candidate_expired',candidate_id:k.id,at:k.valid_until});
  }
  const activity=timeline.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).reverse().map(t=>{
    const k=byId.get(t.candidate_id);
    const amount=t.criteria?money(t.criteria.ceiling_minor,t.criteria.currency):k?money(k.total_minor,k.currency):'';
    const desc=t.criteria?name(product(t.criteria.product_family_id))+' · '+jarCount(t.criteria.quantity):k?({available_in_app:'Current',expired:'Past offer',withdrawn:'Withdrawn'})[k.effective_status]:'';
    return `<li><span>${escape(events[t.kind]||'Alert changed')} ${escape(amount)} <small>${escape(desc)}</small></span><time>${stamp(t.at,true)}</time></li>`;
  }).join('');
  main.innerHTML=`<section class="narrow">${link('watches','‹ My alerts')}<h1>Alert details</h1>${heading(p,c.quantity)}
    <article class="box"><span class="pill">${current(w)}</span><p>Target including tax and shipping</p>
    <h1 data-testid="target">${money(c.ceiling_minor,c.currency)}</h1><p>${escape(c.allowed_seller_ids.map(id=>shop(id)?.name||'Other shop').join(' · '))}</p>
    <div class="filters">${canWrite?link('edit/'+w.id,'Edit alert','edit','btn dark')+link(state+'/'+w.id,pause?'Pause alert':'Resume alert',state,'btn light'):'Read only'}</div></article>
    <h2>Current matches</h2>${active.map(candidate).join('')||`<p>${pause?'There are no qualifying offers right now.':'Alerts are paused. Previous matches remain in your history.'}</p>`}
    <h2>Activity</h2><p class="fine">${historyNote}</p><ul class="activity">${activity}</ul></section>`;
  const trigger=main.querySelector('[data-testid="'+state+'"]');
  if(trigger)trigger.onclick=e=>{
    if(e.detail&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)
      openingPress={path:trigger.hash,x:e.clientX,y:e.clientY};
  };
}
function changePage(p,w,mode){
  const confirm=['pause','resume'].includes(mode),verb=mode==='pause'?'Pause':'Resume';
  const draft=!confirm&&entry().draft;
  const key=w?.watch_key||draft?.key||'basket-'+crypto.randomUUID();
  const cancel=w?'watch/'+w.id:'product/'+p.gtin;
  const limit=w?.criteria.ceiling_minor??available(p)[0]?.total_minor??forItem(p)[0]?.total_minor;
  const quantity=w?.criteria.quantity??1,currency=w?.criteria.currency??'EUR';
  const digits=currencyFormat(currency).resolvedOptions().maximumFractionDigits;
  const initialAmount=decimal(limit,digits),step=decimal(1,digits);
  const maxMinor=1000000*10**digits-1;
  const headingText=confirm?verb+' this alert?':w?'Edit price alert':'Create a price alert';
  const opts=catalog.products.filter(v=>forItem(v).length);
  main.innerHTML=`<section class="narrow">${link(cancel,'‹ Go back')}<h1>${headingText}</h1>
    <div id="itemHeading">${heading(p,quantity)}</div>
    <form class="box" id="editor" novalidate>
      ${confirm?`<p>${mode==='pause'?'Existing matches will be withdrawn. No new matches will appear while this alert is paused.':'We’ll check current prices against your saved target. Previously withdrawn matches will stay in your history.'}</p>
        <h2>Target ${money(limit,currency)}</h2>`:`
      ${w?`<label>Product and pack<select id="variant">${opts.map(i=>`<option value="${i.gtin}" ${i.gtin===p.gtin?'selected':''}>${escape(name(i))} · ${i.grams} g</option>`).join('')}</select></label>`:''}
      <label>Alert me at or below (${currency==='EUR'?'€':currency})<input type="number" id="amount" min="${step}" max="${decimal(maxMinor,digits)}" step="${step}" required value="${initialAmount}" data-testid="ceiling"></label>
      <p class="fine">${jarCount(quantity)}, including tax and shipping. Only offers for this quantity in ${currency} can match. Multi-buy and unverified membership prices are excluded.</p>
      <fieldset><legend>Shops</legend>${catalog.sellers.map(s=>`<label><input type="checkbox" name="merchant" value="${s.id}" ${!w||w.criteria.allowed_seller_ids.includes(s.id)?'checked':''}> ${escape(s.name)}</label>`).join('')}</fieldset>
      <p>${w?.state==='paused'?'Saving changes will keep this alert paused.':'Matches appear in My alerts.'}</p>`}
      <div class="filters">${confirm?link(cancel,'Cancel','','btn light'):''}
      <button class="btn blue" data-testid="${confirm?'confirm':'save'}">${confirm?verb+' alert':w?'Save changes':'Save alert'}</button>
      ${confirm?'':link(cancel,'Cancel','','btn light')}</div></form></section>`;
  if($('#variant'))$('#variant').onchange=e=>{$('#itemHeading').innerHTML=heading(product(e.target.value),quantity);};
  const form=$('#editor'),button=form.querySelector('button'),path=location.hash,seq=sequence;
  const here=()=>seq===sequence&&path===location.hash;
  if(confirm&&openingPress?.path===path){
    // The old link can overlap either action after the new page scrolls to
    // the top. Suppress only a repeated pointer press near the opening point.
    const {x,y}=openingPress,until=performance.now()+1400;
    form.addEventListener('click',e=>{
      if(e.detail&&performance.now()<until&&Math.hypot(e.clientX-x,e.clientY-y)<=24)e.preventDefault();
    },true);
  }
  const identity=row=>row&&{id:row.id,key:row.watch_key,revision:row.watch_revision,activation:row.activation_count,
    state:row.state,currency:row.criteria.currency,quantity:row.criteria.quantity};
  let original=draft?.original??identity(w),version=view.version,retry=null,conflict=false;
  const selectedShops=()=>[...form.querySelectorAll('input[name=merchant]:checked')].map(el=>el.value);
  function keep(){
    if(!confirm&&here())remember({draft:{key,original,amount:$('#amount').value,
      product:$('#variant')?.value,shops:selectedShops()}});
  }
  if(draft){
    $('#amount').value=draft.amount;
    if($('#variant')&&opts.some(item=>item.gtin===draft.product)){
      $('#variant').value=draft.product;
      $('#itemHeading').innerHTML=heading(product(draft.product),quantity);
    }
    for(const box of form.querySelectorAll('input[name=merchant]'))box.checked=draft.shops.includes(box.value);
  }
  form.oninput=()=>{keep();if(!conflict)notice.replaceChildren();};
  form.onchange=keep;
  form.querySelector('a').onclick=e=>{
    if(!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)remember({draft:null});
  };
  // A Core revision also advances for clock ticks, offers and other alerts.
  // Never replay a draft across resets, criteria edits or a pause/resume cycle.
  function compatible(latest){
    if(!here())return false;
    const saved=latest.watches.find(row=>row.watch_key===key);
    const sameEpoch=version.epoch===latest.version.epoch;
    const sameTerms=w&&saved&&saved.id===original.id&&saved.watch_key===original.key&&
      saved.state===original.state&&saved.criteria.currency===original.currency&&saved.criteria.quantity===original.quantity;
    const sameWatch=w?sameTerms&&saved.watch_revision===original.revision&&saved.activation_count===original.activation:!saved;
    if(sameEpoch&&sameWatch){
      version=latest.version;
      return true;
    }
    conflict=true;
    if(!sameEpoch||!saved||!w||saved.id!==w.id){
      showError(!sameEpoch?'This session was reset. Reopen the alert before making changes.':
        'Check My alerts before continuing. This form can no longer save safely.');
      return false;
    }
    const c=saved.criteria,shops=c.allowed_seller_ids.map(id=>shop(id)?.name||'Other shop').join(', ');
    const desc=name(product(c.product_family_id))+' · '+packLabel(product(c.product_family_id),c.quantity);
    showError('This alert changed elsewhere. Saved: '+desc+' · '+current(saved)+' · '+
      money(c.ceiling_minor,c.currency)+' · '+shops+'. '+(confirm?'Review the saved alert before confirming.':'Your draft is still below.'));
    const actions=document.createElement('p');
    const action=(label,id,fn)=>{
      const btn=document.createElement('button');
      btn.type='button';btn.className='btn light';btn.textContent=label;btn.dataset.testid=id;
      btn.onclick=()=>{if(here()&&!pending)fn();};
      actions.append(btn);
    };
    action('Load saved alert','load-saved',()=>{remember({draft:null});render();});
    if(!confirm&&sameTerms){
      action('Keep my draft','keep-draft',()=>{
        w=saved;original=identity(w);version=latest.version;retry=null;conflict=false;keep();
        notice.replaceChildren();button.disabled=false;button.focus();
      });
    }
    notice.firstElementChild.append(actions);
    return false;
  }
  const reconcile=async()=>compatible(await readState());
  if(draft&&!compatible(view))button.disabled=true;
  if(!confirm)refreshEditor=async()=>{
    pending=true;button.disabled=true;
    try{if(await reconcile())notice.replaceChildren();}
    catch{if(here()&&!conflict)showError('Refresh failed. Your draft is still here. Try again.');}
    finally{pending=false;button.disabled=conflict;}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(pending||conflict||!here())return;
    let criteria=w?.criteria;
    if(!confirm){
      const amount=$('#amount'),sellers=selectedShops();
      let ceiling=w?.criteria.ceiling_minor;
      if(!w||amount.value!==decimal(ceiling,digits)){
        const [whole,fraction='']=amount.value.split('.');
        if(!amount.validity.valid||!/^(?:\d+|\d*\.\d+)$/.test(amount.value)||fraction.length>digits){
          const precision=digits?' with up to '+digits+' decimal places':' in whole units';
          return showError('Enter an amount between '+money(1,currency)+' and '+money(maxMinor,currency)+precision+'.');
        }
        ceiling=Number((whole||'0')+fraction.padEnd(digits,'0'));
      }
      if(!sellers.length)return showError('Select at least one shop.');
      const choice=product($('#variant')?.value||p.gtin);
      criteria={product_family_id:choice.gtin,variant_revision:'standard',pack_amount:choice.grams,pack_unit:'g',
        quantity,currency,allowed_seller_ids:sellers,ceiling_minor:ceiling};
    }
    const save=()=>{
      const body={watch_key:key,criteria,state:confirm?(mode==='pause'?'paused':'active'):w?.state||'active',expected_version:version};
      const encoded=JSON.stringify(body);
      if(retry?.encoded!==encoded)retry={encoded,request_id:crypto.randomUUID()};
      return call('watch.upsert',{...body,request_id:retry.request_id});
    };
    keep();
    const focused=document.activeElement;
    button.disabled=true;pending=true;
    try{
      let r=await save();
      if(!here())return;
      if(r.status==='stale_version'){
        if(!await reconcile())return;
        // Retry once with a fresh expected_version. Another race must still fail closed.
        r=await save();
        if(!here())return;
      }
      if(r.status==='committed'){
        remember({draft:null});
        const destination='watch/'+encodeURIComponent(r.watch_id);
        // Revisiting the create form would generate a fresh watch key for the same save.
        if(mode==='edit')navigate(destination);
        else location.replace('#/'+destination);
        return;
      }
      showError(r.status==='stale_version'?'Prices or alerts changed again. Your input is intact. Try again.':'Your alert was not saved. Check your selection and refresh.');
    }catch{if(here())showError('Could not confirm this change. Retry with the same settings or refresh to check your alerts.');}
    finally{
      button.disabled=conflict;pending=false;
      if(here()&&notice.firstElementChild&&document.activeElement===document.body){
        const target=conflict?notice.querySelector('button'):focused;
        if(target&&form.contains(focused))target.focus({preventScroll:true});
      }
    }
  };
}
async function render(){
  const seq=++sequence;
  refreshEditor=null;
  main.dataset.ready='false';notice.replaceChildren();window.onresize=null;
  main.setAttribute('inert','');main.setAttribute('aria-busy','true');
  try{
    const snapshot=await readState();
    if(seq!==sequence)return;
    view=snapshot;
    let [page,id]=route();page=page||'browse';
    const p=product(id),w=view.detail?.watch;
    const watched=w&&product(w.criteria.product_family_id);
    // A bookmark or another client may still point at an obsolete confirmation.
    if(watched&&((page==='pause'&&w.state==='paused')||(page==='resume'&&w.state==='active'))){
      page='watch';
      history.replaceState(null,'','#/watch/'+encodeURIComponent(w.id));
    }
    if(page!=='browse')search.value='';
    const labels={browse:'Compare prices',watches:'My alerts',watch:'Alert details',alert:'Create a price alert',
      edit:'Edit price alert',pause:'Pause alert',resume:'Resume alert',sources:'Prices and photographs',
      history:'Price history',about:'Product details'};
    let title=labels[page];
    const item=watched||(page!=='browse'&&p);
    if(item)title=title?title+' · '+name(item):name(item);
    if(page==='browse')browse(id);
    else if(p&&forItem(p).length&&['product','history','about'].includes(page))productPage(p,page);
    else if(page==='watches')watchList();
    else if(watched&&page==='watch')detailPage(watched,view.detail);
    else if(canWrite&&page==='alert'&&p&&forItem(p).length)changePage(p,null,'alert');
    else if(canWrite&&watched&&
      (page==='edit'||page===(w.state==='paused'?'resume':'pause')))changePage(watched,w,page);
    else if(page==='sources'){
      main.innerHTML=`<h1>Prices and photographs</h1><p>French shelf prices reported to Open Prices. Published offers use a 45-day alert window. ${historyNote} Stores do not guarantee availability. Private alerts stay on this device’s local service.</p>
      <p>Product photographs © Open Food Facts contributors · ${outside('https://creativecommons.org/licenses/by-sa/3.0/','CC BY-SA 3.0')}. Package artwork and trademarks belong to their owners.</p>
      <p>Shop wordmarks from Wikimedia Commons · Carrefour S.A., E.Leclerc and Auchan Retail S.A. Used for identification only.</p>
      ${catalog.products.map(i=>`<article class="mini">${image(i,'small')}<div>${escape(i.credit)}</div></article>`).join('')}`;
    }else{
      title='Page unavailable';
      main.innerHTML=`<h1>This page is unavailable</h1>${link('watches','My alerts')} · ${link('browse','Browse products')}`;
    }
    openingPress=null;
    document.title='PriceWatch · '+title;
    const saved=entry();
    if(saved.open)for(const row of main.querySelectorAll('details.offer')){
      if(saved.open.includes(row.dataset.offer))row.open=true;
    }
    window.scrollTo(0,notice.firstElementChild?0:saved.y||0);
    main.dataset.route=location.hash.slice(2);
    main.dataset.ready='true';
  }catch{if(seq===sequence){document.title='PriceWatch · Load error';main.replaceChildren();showError('We couldn’t load your prices. Refresh to try again.');}}
  finally{if(seq===sequence){main.removeAttribute('inert');main.removeAttribute('aria-busy');}}
}
async function start(){
  const access=new URLSearchParams(location.hash.slice(1)).get('access');
  if(access)history.replaceState(null,'','/#/browse');
  csrf=(await request('/session',access?{token:access}:null)).csrf;
  const [tools,labels]=await Promise.all([request('/api/tools'),request('/catalog.json')]);
  catalog=labels;canWrite=tools.tools.some(t=>t.name==='pricewatch.watch.upsert');
  $('#search').onsubmit=e=>{e.preventDefault();navigate('browse/'+encodeURIComponent(search.value.trim()));};
  $('.refresh').onclick=()=>{if(!pending)(refreshEditor||render)();};
  window.addEventListener('hashchange',render);
  await render();
}
start().catch(()=>{main.textContent='Please reopen your PriceWatch access link.';});

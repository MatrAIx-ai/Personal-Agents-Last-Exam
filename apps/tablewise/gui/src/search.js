const values=select=>[...new Set(workspace.venues.flatMap(select).filter(Boolean))].sort();
const band=v=>'$'.repeat(v.listing?.band||0);
const rooms=v=>v.listing?.private_rooms||[];
const hasRoom=v=>rooms(v).length||workspace.slots.some(s=>s.venue_id===v.id&&s.room);
const timeDistance=s=>{
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  return Math.abs(minutes(timeValue(s.starts_at))-minutes(filters.time));
};
function preset(changes){
  Object.assign(filters,defaults,changes);
  return go('discover');
}
function select(label,items,current){
  return el('select',{'aria-label':label},items.map(item=>Array.isArray(item)?option(...item,current):option(item,item,current)));
}
function searchForm(mode){
  const date=el('input',{'aria-label':'Dining date',type:'date',required:true,min:localDate(now),value:filters.date});
  const hours=Array.from({length:96},(_,i)=>String(Math.floor(i/4)).padStart(2,'0')+':'+String((i%4)*15).padStart(2,'0'));
  const time=select('Dining time',hours.map(t=>[t,dinerTime(t)]),filters.time);
  const maxSize=Math.max(20,...workspace.venues.map(v=>Math.min(v.max_party_size,100)));
  const party=select('Party size',Array.from({length:maxSize},(_,i)=>[i+1,i===0?'1 person':(i+1)+' people']),filters.party);
  const place=el('input',{'aria-label':'Location, restaurant, or cuisine',type:'search',placeholder:'Location, Restaurant, or Cuisine',
    value:filters.query,list:'suggestions'});
  const submit=el('button',{type:'submit',class:'primary'},mode==='home'?"Let’s go":'Find a table');
  const form=el('form',{class:'search-form '+mode,onsubmit:e=>{
    e.preventDefault();
    Object.assign(filters,{page:1,query:mode==='venue'?filters.query:place.value.trim(),date:date.value,party:Number(party.value),time:time.value});
    if(mode==='venue')action(refresh).catch(showError);else go('discover').catch(showError);
  }});
  const box=(key,control)=>node('label','picker',icon(key),control);
  const day=box('calendar',date);
  if(mode!=='venue'){
    const display=node('span','date-label');
    const sync=()=>display.textContent=date.valueAsDate?date.valueAsDate.toLocaleDateString('en-US',
      {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'Date';
    date.addEventListener('input',sync);sync();
    day.classList.add('date-field');day.append(display);
    date.addEventListener('click',()=>{if(date.showPicker&&navigator.userActivation.isActive)date.showPicker();});
  }
  form.append(node('div','when',day,box('clock',time),box('person',party)));
  if(mode!=='venue')form.append(box('search',place),el('datalist',{id:'suggestions'},values(v=>[v.name,v.cuisine,v.neighborhood]).map(value=>el('option',{value}))));
  form.append(submit);
  return form;
}
function availableSlots(v,day=filters.date,party=filters.party){
  return workspace.slots.filter(slot=>{
    if(slot.venue_id!==v.id||localDate(slot.starts_at)!==day||Date.parse(slot.starts_at)<=Date.parse(now)||party>v.max_party_size||
      (slot.party_sizes&&!slot.party_sizes.includes(party)))return false;
    const held=workspace.holds.filter(h=>h.slot_id===slot.id&&h.status==='held'&&Date.parse(h.expires_at)>Date.parse(now))
      .reduce((n,h)=>n+h.party_size,0);
    const booked=workspace.reservations.filter(r=>r.status==='confirmed'&&r.snapshot.slot_id===slot.id)
      .reduce((n,r)=>n+r.guaranteed_headcount,0);
    const reserved=workspace.reservations.filter(r=>r.status==='confirmed').flatMap(r=>r.alternatives||[])
      .filter(a=>a.slot_id===slot.id&&Date.parse(a.expires_at)>Date.parse(now)).reduce((n,a)=>n+a.party_size,0);
    if(slot.room&&(held||booked||reserved||slot.external_booked_seats||Date.parse(slot.room.book_until)<=Date.parse(now)))return false;
    return slot.capacity-slot.external_booked_seats-held-booked-reserved>=party;
  }).sort(chronological);
}
function slotsFor(v,scope=filters){
  return availableSlots(v).filter(s=>(!scope.experience&&!scope.offer)||(scope.experience&&s.experience)||(scope.offer&&s.offer));
}
function bonusPoints(v,s,party=filters.party){
  const c=v.listing?.search_card;
  return c&&s&&s.venue_id===v.id&&s.source_page_sha256===c.page_sha256&&localDate(s.starts_at)===c.date&&
    c.party_size===party&&s.party_sizes?.includes(party)?
    c.bonus_points?.[timeValue(s.starts_at)]:undefined;
}
function searchCard(v){
  const card=v.listing?.search_card;
  return card?.date===filters.date&&card.party_size===filters.party?card:null;
}
function timeButtons(v,slots,max=5){
  const closest=[...slots].sort((a,b)=>timeDistance(a)-timeDistance(b)).slice(0,max).sort(chronological);
  if(!closest.length){
    const rule=releaseRules.find(r=>r.venue_id===v.id&&r.date===filters.date);
    return node('div','times',rule?note('Booking opens '+when(rule.opens_at)):
      note(v.listing&&!v.listing.url?'No times recorded for this search':'No tables available'),dinerNotify(v.id));
  }
  const card=searchCard(v);
  function control(s){
    if(!s)return el('span',{class:'empty-time','aria-hidden':'true'});
    const points=bonusPoints(v,s);
    const btn=button(timeOf(s.starts_at)+(s.experience||s.offer?' ◇':''),
      ()=>dinerAccess(()=>action(()=>startBooking(s))),'time-btn',{'data-slot':s.id,title:s.experience?.name||s.offer?.name||s.room?.name});
    return !points?btn:node('div','bonus-slot',btn,node('small','',icon('points'),points+' pts'));
  }
  if(max===5&&card?.query===filters.time&&card.buttons&&closest.every(s=>s.source_page_sha256===card.page_sha256)){
    const byTime=new Map(closest.map(s=>[timeValue(s.starts_at),s]));
    return node('div','times time-grid',card.buttons.map(t=>control(byTime.get(t))));
  }
  return node('div','times',closest.map(control));
}
function rating(v,l=v.listing){
  if(!l?.stars)return node('span','muted','Rating unavailable');
  return node('span','rating',node('span','star','★'),(l.stars/10).toFixed(1)+' ('+l.count.toLocaleString('en-US')+')');
}
const bookingCount=(v,l=v.listing)=>l?.booked?node('div','trend',icon('trend'),'Booked '+l.booked+' times today'):null;
const venueLink=v=>button(v.name,()=>go('venue',v.id),'name-link');
function restaurantCard(v,compact=false,scope=filters){
  const snapshot=searchCard(v),l=snapshot||v.listing||{},slots=slotsFor(v,scope);
  const details=node('div','details-line',rating(v,l),...([band(v),v.cuisine,v.neighborhood].filter(Boolean).map(f=>node('span','fact',f))));
  const card=el('article',{'data-venue':v.id,class:compact?'tile':'result'});
  const headline=el('h2',{},venueLink(v));
  const special=slots.find(slot=>slot.experience||slot.offer);
  const highlight=special?.experience?.name||special?.offer?.name||l.highlight;
  const left=l.times_left&&slots.length&&filters.time===l.query?
    node('div','trend',icon('clock'),'Only '+Math.min(slots.length,l.times_left)+' time slots left'):null;
  const preview=compact||pictures(v).length||v.listing?.address;
  if(!preview)card.classList.add('text-result');
  card.append(preview?carousel(v):dinerSave(v.id,true),node('div','result-details',
    l.badge?node('small','badge',l.badge):null,headline,details,compact?null:left,bookingCount(v,l),
    !slots.length&&(scope.experience||scope.offer)?button(scope.experience?'See experiences':'See offers',()=>go('venue',v.id),'text-link'):
      timeButtons(v,slots,compact?3:5),!compact&&highlight?node('div','highlight','◇ '+highlight):null));
  return card;
}
function home(){
  const mode=button('Describe in your own words',()=>open('Describe in your own words',[
    unavailable('Conversational search','This local edition has no connected recommendation model. Search by restaurant, location, dish or cuisine instead.')]));
  const hero=node('section','wrap hero',el('h1',{class:'sr-only'},'Find a restaurant'),
    node('div','mode-switch',button([icon('search'),'Search'],()=>content.querySelector('input[type=search]').focus(),'selected'),mode),
    searchForm('home'),button([icon('pin'),'Use a different location'],chooseLocation,'text-link'));
  content.append(hero);
  const collection=(title,venues,changes)=>{
    if(!venues.length)return;
    const slider=node('div','slider',venues.slice(0,12).map(v=>restaurantCard(v,true,changes)));
    const slide=n=>slider.scrollBy({left:n*slider.clientWidth*.8,behavior:'smooth'});
    content.append(node('section','wrap collection',node('div','split',el('h2',{},title),
      node('div','actions',button('View all',()=>preset(changes),'text-link'),
        button('‹',()=>slide(-1),'round',{'aria-label':'Previous '+title}),button('›',()=>slide(1),'round',{'aria-label':'Next '+title}))),slider));
  };
  const all=workspace.venues;
  collection('Available for dinner in '+city,all.filter(v=>availableSlots(v).length).sort((a,b)=>Number(!!pictures(b).length)-Number(!!pictures(a).length)),{available:true});
  collection('Restaurants with photos',all.filter(v=>pictures(v).length),{photos:true});
  collection('Experiences',all.filter(v=>v.listing?.experiences?.length),{experience:true});
  collection('Most booked in '+city,[...all].sort((a,b)=>((searchCard(b)||b.listing)?.booked||0)-((searchCard(a)||a.listing)?.booked||0)),{order:'Most booked'});
  collection('Private dining',all.filter(hasRoom),{private:true});
  if(!all.some(v=>availableSlots(v).length))content.prepend(note('No tables are available on this date. Try another day or set an availability alert.'));
}
function filterMenu(){
  const choices={
    cuisine:['Cuisine',values(v=>v.cuisine)],area:['Neighborhood',values(v=>v.neighborhood)],
    price:['Price',values(band)],style:['Dining style',values(v=>v.listing?.details?.dining_style)],
    seating:['Seating',values(v=>v.listing?.seating||[])],feature:['Features',values(v=>(v.listing?.details?.additional||'').split(/, */))],
    rating:['Minimum rating',['3.5','4','4.5','4.7','4.8','4.9']]
  };
  const inputs={},boxes={};
  for(const [key,[label,items]] of Object.entries(choices)){
    inputs[key]=select(label,[['','Any'],...items],String(filters[key]||''));
  }
  const toggles={photos:'With photos',bonus:'Bonus Points',brunch:'Brunch',available:'Available now',experience:'Experiences',offer:'Offers',outdoor:'Outdoor dining',private:'Private dining',accessible:'Wheelchair access'};
  for(const key of Object.keys(toggles))boxes[key]=el('input',{type:'checkbox',checked:filters[key]});
  open('Filters',[node('div','inquiry-grid',Object.entries(inputs).map(([k,input])=>field(choices[k][0],input))),
    node('div','inquiry-grid',Object.entries(boxes).map(([k,input])=>el('label',{class:'check'},input,toggles[k])))],
    [button('Show results',()=>{
      for(const [k,input] of Object.entries(inputs))filters[k]=input.value;
      for(const [k,input] of Object.entries(boxes))filters[k]=input.checked;
      dialog.close();refine();
    },'primary'),button('Reset filters',()=>{dialog.close();Object.assign(filters,defaults);render();})]);
}
function refine(changes={}){
  Object.assign(filters,changes,{page:1});render();window.scrollTo(0,0);
}
const normalizeSearch=value=>value.normalize('NFKD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase();
function matches(v){
  const l=v.listing||{},f=filters;
  const search=[city,v.name,v.cuisine,v.neighborhood,v.description,l.address,l.details?.additional,...l.dishes||[],
    ...[...l.menu||[],...l.experiences||[],...l.offers||[]].map(item=>item.name)].join(' ').toLowerCase();
  const facts=searchCard(v)||l;
  return normalizeSearch(search).includes(normalizeSearch(f.query))&&(!f.photos||pictures(v).length)&&
    (!f.bonus||slotsFor(v).some(s=>bonusPoints(v,s)))&&
    (!f.brunch||/brunch/i.test(l.details?.hours))&&(!f.cuisine||v.cuisine===f.cuisine)&&(!f.area||v.neighborhood===f.area)&&
    (!f.price||band(v)===f.price)&&(!f.rating||facts.stars>=10*Number(f.rating))&&(!f.top||facts.stars>=47)&&
    (!f.private||hasRoom(v))&&(!f.outdoor||v.outdoor)&&(!f.accessible||v.accessible)&&(!f.available||slotsFor(v).length)&&
    (!f.seating||l.seating?.includes(f.seating))&&(!f.style||l.details?.dining_style===f.style)&&
    (!f.feature||l.details?.additional?.split(/, */).includes(f.feature))&&((!f.offer&&!f.experience)||(f.offer&&l.offers?.length)||(f.experience&&l.experiences?.length));
}
function filterBar(sorters,mapVisible){
  const order=select('Sort restaurants',['Featured',...Object.keys(sorters)],filters.order);
  order.onchange=()=>refine({order:order.value});
  const chip=(key,label,glyph)=>button(glyph?[icon(glyph),label]:label,()=>refine({[key]:!filters[key]}),
    'chip',{'aria-pressed':String(filters[key])});
  const pick=(key,label,items)=>{
    const control=select(label,[['',label],...items],filters[key]);
    control.onchange=()=>refine({[key]:control.value});
    return control;
  };
  const choice=(label,value=label,glyph='food')=>button([icon(glyph),label],
    ()=>refine({cuisine:filters.cuisine===value?'':value}),'chip',{'aria-pressed':String(filters.cuisine===value)});
  const mood=label=>button(label,()=>open(label,[unavailable('Diner tags',
    'The saved listings do not contain the diner tags used for this filter. Try a cuisine or dining style.')]),'chip');
  const strip=node('div','chip-strip',chip('bonus','Bonus Points','points'),mood('♡ Romantic'),
    choice('Italian'),chip('brunch','Brunch','coffee'),choice('Mexican'),choice('Pizza','Pizzeria','pizza'),
    choice('Seafood','Seafood','fish'),choice('American'),mood('Fun'),chip('photos','With photos','camera'),
    pick('price','Price',values(band)),pick('cuisine','Cuisine',values(v=>v.cuisine)),chip('top','★ 4.7+'),
    chip('available','Available'),chip('outdoor','Outdoor dining'),chip('experience','Experiences'),
    chip('offer','Offers'),chip('private','Private dining'));
  // Keep the active filters visible when a chip selection redraws the row.
  const active=[...strip.querySelectorAll('[aria-pressed=true],select')].filter(item=>item.tagName!=='SELECT'||item.value);
  strip.prepend(...active);
  const move=n=>strip.scrollBy({left:n*strip.clientWidth*.8,behavior:'smooth'});
  const previous=button('‹',()=>move(-1),'round',{'aria-label':'Previous filters',hidden:true});
  const next=button('›',()=>move(1),'round',{'aria-label':'More filters'});
  const update=()=>{
    previous.hidden=strip.scrollLeft<=1;
    next.hidden=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
  };
  strip.onscroll=update;
  requestAnimationFrame(update);
  const changed=Object.keys(defaults).some(k=>k!=='page'&&filters[k]!==defaults[k]);
  const reset=button('Reset',()=>refine(defaults),'text-link');
  if(!changed)strip.append(reset);
  const bar=node('div','chipbar',order,button(icon('sliders'),filterMenu,'chip',{'aria-label':'Filters'}),
    changed?reset:null,node('span','divider'),previous,strip,next);
  if(city==='Los Angeles')bar.append(button([node('span','show-desktop',mapVisible?'Hide map':'Show map'),
    node('span','show-phone',mapVisible?'☷  List':'Map')],()=>{showMap=!showMap;render();},'map-switch',
    {'aria-label':mapVisible?'Hide map':'Show map'}));
  return bar;
}
function discover(){
  const all=workspace.venues.filter(matches);
  const value=(v,key)=>(searchCard(v)||v.listing)?.[key];
  const descending=key=>(a,b)=>(value(b,key)||0)-(value(a,key)||0);
  const slots=new Map(all.map(v=>[v.id,slotsFor(v)]));
  const sorters={'Most booked':descending('booked'),'Highest rated':descending('stars'),
    'Earliest available':(a,b)=>(Date.parse(slots.get(a.id)[0]?.starts_at)||Infinity)-(Date.parse(slots.get(b.id)[0]?.starts_at)||Infinity),
    'Most reviewed':descending('count'),'Price: low to high':(a,b)=>(value(a,'band')??Infinity)-(value(b,'band')??Infinity),
    'Name':(a,b)=>a.name.localeCompare(b.name)};
  if(sorters[filters.order])all.sort(sorters[filters.order]);
  else{
    const ranked=new Map(workspace.slots.filter(s=>s.source_page_sha256&&s.starts_at.slice(0,10)===filters.date&&s.party_sizes?.includes(filters.party)).map((s,i)=>[s.venue_id,i]));
    all.sort((a,b)=>(ranked.get(a.id)??Infinity)-(ranked.get(b.id)??Infinity));
  }
  const mapVisible=showMap&&city==='Los Angeles';
  const count=all.filter(v=>slots.get(v.id).length).length;
  const pageSize=50,pages=Math.max(1,Math.ceil(all.length/pageSize));
  const page=Math.min(filters.page,pages),first=(page-1)*pageSize;
  const list=all.slice(first,first+pageSize);
  const rank=button(['How are Featured results ranked',icon('info')],()=>open('Featured results',[
    el('p',{},'Matching restaurants follow the order in the saved search. Other locations follow in directory order.'),
    note('The available count includes only locations with an open time for your date and party. The map includes locations with published coordinates.')]),'rank');
  const results=node('section','results',node('div','split',el('h1',{},
    count+(count===1?' restaurant':' restaurants')+' available'+(filters.area?' in '+filters.area:'')),rank),
    all.length?list.map(v=>restaurantCard(v)):node('div','empty',el('h2',{},'No matching restaurants'),
      note('Try a different place, date or party size.'),button('Clear filters',()=>preset({}),'secondary')));
  function changePage(number){
    filters.page=number;
    history.pushState({search:{...filters}},'',location.href);
    render();window.scrollTo(0,0);
  }
  if(pages>1)results.append(el('nav',{class:'pages','aria-label':'Search results pages'},
    note((first+1)+'–'+(first+list.length)+' of '+all.length+' restaurants'),
    Array.from({length:pages},(_,i)=>button(String(i+1),()=>changePage(i+1),'round',
      {'aria-label':'Results page '+(i+1),'aria-current':page===i+1?'page':null}))));
  const locate=v=>{
    chosenVenue=v.id;
    const target=1+Math.floor(all.indexOf(v)/pageSize);
    if(innerWidth<=850){showMap=false;render();}
    if(target!==page)changePage(target);
    const card=content.querySelector('.result[data-venue="'+CSS.escape(v.id)+'"]');
    content.querySelectorAll('.result').forEach(r=>r.classList.toggle('current',r===card));
    card.scrollIntoView({block:'nearest'});card.querySelector('button.name-link').focus({preventScroll:true});
  };
  header.append(node('div','search-band',searchForm('results-search')),filterBar(sorters,mapVisible));
  content.append(node('div',mapVisible?'grid':'grid no-map',results,mapVisible?neighborhoodMap(all,list,results,locate):null));
}
function neighborhoodMap(venues,list,results,locate){
  const layer=node('div','map-layer');
  const canvas=node('div','map-canvas',layer);
  const preview=el('div',{class:'pin-card',hidden:true});
  const points=venues.filter(v=>Number.isFinite(v.listing?.lat)&&Number.isFinite(v.listing?.lon));
  const map=el('aside',{class:'neighborhood-map','aria-label':'Los Angeles neighborhood map'},canvas,
    node('small','credit','© U.S. Census Bureau · TIGER/Line 2025 · '+points.length+' of '+venues.length+' locations mapped'));
  const pins=new Map();
  function closePreview(){
    highlight(null);
    canvas.querySelector('.map-tools button').focus({preventScroll:true});
  }
  const put=(el,x,y)=>{el.style.left=x+'%';el.style.top=y+'%';layer.append(el);};
  for(const [name,x,y] of [['Los Angeles',62,67],['Hollywood',46,33],['Glendale',64,14],['Pasadena',88,12],
    ['Santa Monica',17,79],['Pacific Ocean',17,93],['Beverly Hills',32,49],['Culver City',33,69],['Burbank',51,7]]){
    put(node('span','map-label',name),x,y);
  }
  function highlight(v){
    for(const [id,pin] of pins)pin.setAttribute('aria-pressed',String(id===v?.id));
    if(!v){preview.hidden=true;preview.replaceChildren();return;}
    if(!preview.hidden&&preview.dataset.id===v.id)return;
    preview.dataset.id=v.id;preview.hidden=false;
    const facts=searchCard(v)||v.listing;
    const close=button('×',closePreview,'close-map-card',{'aria-label':'Close map preview'});
    preview.replaceChildren(node('div','preview-info',node('div','split',venueLink(v),dinerSave(v.id,true)),
      node('div','details-line',rating(v,facts),[band(v),v.cuisine].filter(Boolean).map(f=>node('span','fact',f))),
      node('div','street',icon('pin'),v.neighborhood),timeButtons(v,slotsFor(v).slice(0,3),3)),close);
    if(pictures(v).length)preview.prepend(carousel(v));
    else preview.prepend(node('div','map-address',v.listing.address,link('View photos ↗',v.listing.photo_url||v.listing.url)));
  }
  for(const v of points){
    const pin=button('',()=>{
      highlight(v);map.classList.remove('expanded');locate(v);
    },'map-pin',{'aria-label':v.name+' · '+v.neighborhood,'aria-pressed':'false',title:v.name});
    pins.set(v.id,pin);
    put(pin,(v.listing.lon+118.55)/.47*100,(34.2-v.listing.lat)/.26*100);
    const same=points.filter(p=>p.listing.lat===v.listing.lat&&p.listing.lon===v.listing.lon);
    if(same.length>1)pin.style.marginLeft=(same.indexOf(v)-(same.length-1)/2)*17+'px';
    pin.onfocus=pin.onmouseenter=()=>highlight(v);
    const row=results.querySelector('[data-venue="'+CSS.escape(v.id)+'"]');
    if(row)row.onmouseenter=()=>highlight(v);
  }
  let scale=1,x=0,y=0,drag;
  function repaint(){
    const clamp=(p,size)=>Math.min(0,Math.max(p,size*(1-scale)));
    x=clamp(x,canvas.clientWidth);y=clamp(y,canvas.clientHeight);
    layer.classList.toggle('zoomed',scale>1);
    layer.style.width=scale*100+'%';layer.style.height=scale*100+'%';
    layer.style.left=x+'px';layer.style.top=y+'px';
  }
  function zoom(factor){
    const next=Math.min(6,Math.max(1,scale*factor));
    x+=(x-canvas.clientWidth/2)*(next/scale-1);y+=(y-canvas.clientHeight/2)*(next/scale-1);
    scale=next;repaint();
  }
  layer.onpointerdown=e=>{
    if(scale===1||e.target.closest('button'))return;
    drag=[e.clientX-x,e.clientY-y];layer.setPointerCapture(e.pointerId);
  };
  layer.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];repaint();}};
  layer.onlostpointercapture=()=>{drag=null;};
  const reset=()=>{scale=1;x=y=0;repaint();};
  const expand=button(icon('expand'),()=>{
    const wide=map.classList.toggle('expanded');
    expand.setAttribute('aria-label',wide?'Restore map':'Expand map');reset();
  },'',{'aria-label':'Expand map'});
  map.onkeydown=e=>{
    if(e.key==='Escape'){
      if(map.classList.contains('expanded'))expand.click();
      else closePreview();
    }
  };
  canvas.append(node('div','map-controls',button('+',()=>zoom(1.5),'',{'aria-label':'Zoom in'}),
    button('−',()=>zoom(1/1.5),'',{'aria-label':'Zoom out'})),
    node('div','map-tools',button(icon('center'),reset,'',{'aria-label':'Recenter map'}),expand),preview);
  if(!points.length)canvas.append(node('p','map-empty','No coordinates recorded for these results.'));
  highlight(list.find(v=>pins.has(v.id)&&v.id===chosenVenue)||list.find(v=>pins.has(v.id)));
  return map;
}

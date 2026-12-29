// Local photos must be linked to this exact listing. Never borrow another venue's image.
function pictures(v){return PHOTO_CATALOG[v.listing?.url]||[];}
function photo(v,index=0){
  const entry=pictures(v)[index];
  if(entry)return el('img',{class:'venue-photo',src:entry.src,alt:entry.alt,loading:'lazy'});
  return node('span','photo-link',icon('pin'),v.neighborhood);
}
function carousel(v){
  const photos=pictures(v);
  let current=0;
  const l=v.listing||{};
  const location=node('span','place-card',icon('pin'),el('strong',{},v.neighborhood),
    l.address?node('span','street',l.address):null);
  const media=button(photos.length?photo(v):location,()=>go('venue',v.id),'photo-button',{'aria-label':'View '+v.name});
  const dots=node('div','carousel-dots',photos.map(()=>node('i','')));
  const display=()=>[...dots.children].forEach((dot,i)=>dot.classList.toggle('selected',i===current));
  const shift=step=>{
    current=(current+photos.length+step)%photos.length;
    media.replaceChildren(photo(v,current));display();
  };
  display();
  return node('div',photos.length?'carousel':'carousel address-panel',media,dinerSave(v.id,true),
    photos.length>1?dots:null,
    photos.length>1?node('div','carousel-controls',button('‹',()=>shift(-1),'round',{'aria-label':'Previous photo'}),
      button('›',()=>shift(1),'round',{'aria-label':'Next photo'})):null,
    !photos.length&&l.url?link('View photos ↗',l.photo_url||l.url):null);
}
function gallery(v){
  const photos=pictures(v),l=v.listing||{};
  function credit(p){
    const c=p.credit;
    return c?node('figcaption','photo-credit',link(c.title,c.work),' · '+c.author+' · ',link(c.license,c.url)):null;
  }
  function zoom(index){
    open(v.name,[node('figure','enlarged',photo(v,index),credit(photos[index])),note((index+1)+' of '+photos.length)],
      photos.length===1?[]:[button('Previous',()=>zoom((index+photos.length-1)%photos.length)),
        button('Next',()=>zoom((index+1)%photos.length))]);
  }
  if(!photos.length)return node('div','photo-missing',icon('camera'),
    node('div','',link(l.photo_url?'View the original photo on OpenTable ↗':'View photos on OpenTable ↗',l.photo_url||l.url),
      note('No photos are available locally for this restaurant.')));
  return node('div','photo-grid',photos.map((p,i)=>node('figure','',button(photo(v,i),()=>zoom(i),'photo-button',
    {'aria-label':'Enlarge '+p.alt}),credit(p))));
}
function detailList(v){
  const l=v.listing||{},d=l.details||{};
  const pairs=[
    ['pin','Location',l.address],['food','Cuisines',d.cuisines||v.cuisine],['clock','Hours of operation',d.hours],
    ['info','Phone number',l.phone?el('a',{href:'tel:'+l.phone.replace(/[^+\d]/g,'')},l.phone):null],
    ['info','Website',link('Visit restaurant website ↗',l.website)],['pin','Cross street',d.cross_street],
    ['food','Dining style',d.dining_style],['person','Dress code',d.dress_code],['pin','Parking details',d.parking],
    ['card','Payment options',d.payment_options],['info','Additional',d.additional],
    ['info','Restaurant profile',link('View on OpenTable ↗',l.url)]
  ];
  return node('div','detail-list',pairs.filter(([,k,x])=>x).map(([glyph,k,x])=>node('div','detail',icon(glyph),node('div','',el('strong',{},k),el('p',{},x)))));
}
function mealMenu(v){
  const dishes=v.listing?.menu||[];
  if(!dishes.length){
    if(!v.listing)return node('div','',note(v.terms.policy_text||v.description),v.terms.menu_cents?el('strong',{},money(v.terms.menu_cents)+' per guest'):null);
    return node('div','',note('This menu was unavailable in the saved listing.'),link('See restaurant menu ↗',v.listing.website||v.listing.url));
  }
  const menu=node('div','menu-list');
  const sections=[...new Set(dishes.map(d=>d.section||'Food'))];
  const choice=select('Menu section',[['','All sections'],...sections],'');
  function draw(){
    menu.replaceChildren(...sections.filter(s=>!choice.value||s===choice.value).map(s=>
      node('section','menu-category',el('h3',{},s),dishes.filter(d=>(d.section||'Food')===s).map(d=>
        node('div','dish',el('strong',{},d.name),d.price_cents==null?null:el('span',{},money(d.price_cents)))))));
  }
  choice.onchange=draw;draw();return node('div','',choice,menu);
}
function guestReviews(v){
  const l=v.listing||{};
  const rows=(l.reviews||[]).map(r=>({...r,rating:r.stars/10,...Object.fromEntries(['food','service','ambience','value'].filter(k=>r[k]).map(k=>[k,r[k]/10]))}));
  if(signedIn())rows.push(...dinerReviews(v.id));
  const order=select('Sort reviews',['Newest','Oldest','Highest rating','Lowest rating'],'Newest');
  const score=select('Filter reviews',[['','All ratings'],...[5,4,3,2,1].map(n=>[n,n+' stars'])],'');
  const word=el('input',{type:'search','aria-label':'Search reviews',placeholder:'Search reviews'});
  const reviews=node('div','reviews-list');
  const labels={food:'Food',service:'Service',ambience:'Ambience',value:'Value'};
  function draw(){
    const sorted=rows.filter(r=>(!score.value||Number(score.value)===Math.round(r.rating))&&
      (r.text||'').toLowerCase().includes(word.value.toLowerCase())).sort((a,b)=>({
        Newest:b.date.localeCompare(a.date),Oldest:a.date.localeCompare(b.date),
        'Highest rating':b.rating-a.rating,'Lowest rating':a.rating-b.rating
      })[order.value]);
    reviews.replaceChildren(...sorted.map(r=>node('article','review',node('div','review-author',
      el('strong',{},r.name||'OpenTable diner'),note('Dined on '+dinerDate(r.date))),
      node('div','',node('span','star','★'.repeat(Math.round(r.rating))),
        node('div','scores',Object.keys(labels).filter(k=>r[k]).map(k=>el('span',{},labels[k]+' '+r[k]))),
        r.text?el('p',{},r.id?r.text:'Review summary · '+r.text):note('Only the rating and date are available.'),r.id?dinerReview(r.id):null))));
    if(!sorted.length)reviews.append(note(rows.length?'No reviews match these filters.':'Individual reviews were unavailable in this listing.'));
  }
  order.onchange=score.onchange=word.oninput=draw;draw();
  const summary=node('div','review-summary',node('div','',el('h3',{},'Overall ratings and reviews'),rating(v),l.stars?note('Published restaurant rating'):null));
  if(l.rating_snapshot){
    const source=l.rating_snapshot;
    const caption=[source.date&&dinerDate(source.date),source.count!=null&&source.count.toLocaleString('en-US')+' published ratings'].filter(Boolean);
    if(caption.length)summary.firstChild.append(note(caption.join(' · ')));
    const scores=Object.entries(labels).filter(([key])=>source[key]!=null);
    if(scores.length)summary.firstChild.append(node('div','scores',scores.map(([key,label])=>
      el('span',{},label+' '+(source[key]/10).toFixed(1)))));
  }
  if(rows.length){
    const bars=node('div','histogram',note('Available ratings ('+rows.length+')'));
    for(const n of [5,4,3,2,1]){
      const count=rows.filter(r=>Math.round(r.rating)===n).length;
      bars.append(node('div','bar',String(n),el('progress',{max:rows.length,value:count,'aria-label':n+' stars'}),String(count)));
    }
    summary.append(bars);
    const stats=node('div','scores');
    for(const [k,label] of Object.entries(labels)){
      const scores=rows.filter(r=>r[k]).map(r=>r[k]);
      if(scores.length)stats.append(el('span',{},label+' '+(scores.reduce((s,x)=>s+x,0)/scores.length).toFixed(1)));
    }
    if(!l.rating_snapshot&&stats.childElementCount)summary.firstChild.append(note('Averages for the displayed sample'),stats);
  }
  return node('div','',summary,node('div','actions',order,score,word),reviews,link('See all reviews on OpenTable ↗',l.url));
}
function experiencePrice(item){
  if(item.price_cents!=null)return money(item.price_cents)+' per person';
  if(item.party_price_cents!=null)return money(item.party_price_cents)+' per party';
  const {min_price_cents:min,max_price_cents:max}=item;
  if(min!=null&&max!=null)return money(min)+' – '+money(max);
  if(min!=null)return 'From '+money(min);
  if(max!=null)return 'Up to '+money(max);
  return '';
}
function experienceParty({min_party:min,max_party:max}){
  if(min!=null&&max!=null&&min!==max)return min+'–'+max+' people';
  const size=min??max;
  if(size==null)return '';
  return (min==null?'Up to ':max==null?'At least ':'')+size+(size===1?' person':' people');
}
function experienceList(v,kind){
  const openByDay=new Map();
  function isOpen(slot){
    const date=localDate(slot.starts_at);
    if(!openByDay.has(date))openByDay.set(date,new Set(availableSlots(v,date).map(s=>s.id)));
    return openByDay.get(date).has(slot.id);
  }
  return node('div','experiences',v.listing[kind+'s'].map(item=>{
    // Prefer the requested date and nearest time. A full sitting must not
    // hide another bookable date for the same offer.
    const sittings=workspace.slots.filter(s=>s.venue_id===v.id&&s[kind]?.name===item.name&&
      Date.parse(s.starts_at)>Date.parse(now)&&(!item.date||item.date===localDate(s.starts_at)));
    const selected=s=>localDate(s.starts_at)===filters.date;
    sittings.sort((a,b)=>Number(selected(b))-Number(selected(a))||
      (selected(a)?timeDistance(a)-timeDistance(b):0)||chronological(a,b));
    const fits=filters.party>=(item.min_party??1)&&filters.party<=(item.max_party??Infinity);
    const slot=fits&&sittings.find(isOpen),target=sittings[0];
    const price=[experiencePrice(item),item.prepaid?'Prepaid':''].filter(Boolean).join(' · ');
    const details=[item.dates||(item.date&&dinerDate(item.date)),experienceParty(item)].filter(Boolean).join(' · ');
    const policy=[item.cancel_hours!=null&&'Cancel at least '+item.cancel_hours+' hours ahead.',
      item.cancel_fee_per_guest_cents!=null&&'Late fee '+money(item.cancel_fee_per_guest_cents)+' per person.'].filter(Boolean).join(' ');
    return node('article','experience',el('h3',{},item.name),price?el('strong',{},price):null,
      details?note(details):null,policy?note(policy):null,
      item.full_refund_through?note('Full refund through '+dinerDate(item.full_refund_through)):null,
      slot?button('Reserve · '+when(slot.starts_at),()=>dinerAccess(()=>action(()=>startBooking(slot))),'primary'):
        !target?note('No bookable sitting with complete terms in this edition.'):
        !fits?note('Choose a party size within the listed limits.'):
        dinerNotify(v.id,localDate(target.starts_at),filters.party,timeValue(target.starts_at)),
      link('See details ↗',v.listing.url));
  }));
}
function roomSection(v){
  return node('div','',node('div','room-list',rooms(v).map(r=>{
    const image=pictures(v).findIndex(p=>p.room===r.name);
    return node('article','room-card',image>=0?photo(v,image):null,el('h3',{},r.name),
      note((r.min_party?r.min_party+'–':'Up to ')+r.capacity+' seated'+(r.standing?' · '+r.standing+' standing':'')),
      button('Inquire',()=>dinerAccess(()=>inquiry(v,r)),'secondary'));
  })),button('Contact restaurant',()=>dinerAccess(()=>inquiry(v)),'primary'));
}
function renderVenue(){
  const v=venue(routeId);
  if(!v){content.append(note('This restaurant is no longer available.'));return;}
  const l=v.listing||{},slots=availableSlots(v);
  const tabs=node('nav','tabs'),details=node('div','venue-main');
  function sectionTab(label,body,title=label){
    const panel=node('section','venue-section',title?el('h2',{},title):null,body);
    const tab=button(label,()=>{
      tabs.querySelectorAll('button').forEach(b=>b.removeAttribute('aria-current'));
      tab.setAttribute('aria-current','true');panel.scrollIntoView({block:'start'});
    });
    if(!tabs.childElementCount)tab.setAttribute('aria-current','true');
    tabs.append(tab);details.append(panel);
  }
  const title=node('div','split',el('h1',{},v.name),dinerSave(v.id));
  const summary=node('div','venue-head',title,node('div','details-line',rating(v),[band(v),v.cuisine,v.neighborhood].filter(Boolean).map(t=>node('span','fact',t))));
  sectionTab('Overview',node('div','',el('h3',{},'About this restaurant'),el('p',{},l.details?.dining_style||v.description||v.cuisine),note(l.address||v.neighborhood),
    v.dietary_info?node('p','alert',v.dietary_info):null,
    l.details?.additional?node('div','tags',l.details.additional.split(', ').slice(0,5).map(s=>node('span','tag',s))):null),'');
  if(l.experiences?.length)sectionTab('Experiences',experienceList(v,'experience'));
  if(l.offers?.length)sectionTab('Offers',experienceList(v,'offer'));
  if(hasRoom(v)&&v.max_party_size>2)sectionTab('Private dining',roomSection(v));
  sectionTab('Concierge',unavailable('Ask the restaurant','Live concierge chat requires a connected restaurant. '+(l.phone?'Call '+l.phone+' for assistance.':'')));
  sectionTab('Photos',gallery(v),pictures(v).length?pictures(v).length+(pictures(v).length===1?' Photo':' Photos'):'Photos');
  if(l.dishes?.length)details.append(node('section','venue-section',el('h2',{},'Popular dishes'),
    node('div','dish-cards',l.dishes.map(d=>{
      const i=pictures(v).findIndex(p=>p.dish===d);
      const price=l.menu?.find(item=>item.name.toLowerCase()===d.toLowerCase());
      return node('article','dish-card',i>=0?photo(v,i):null,el('strong',{},d),price?.price_cents!=null?note(money(price.price_cents)):null,
        i<0?link('View restaurant photos ↗',l.url):null);
    }))));
  sectionTab('Menu',mealMenu(v));
  sectionTab('Reviews',guestReviews(v));
  sectionTab('Details',detailList(v),'Additional information');
  const featured=[];
  if(l.booked)featured.push(button('Most booked in '+city,()=>preset({order:'Most booked'}),'text-link'));
  if(hasRoom(v))featured.push(button('Private dining',()=>preset({private:true}),'text-link'));
  if(l.experiences?.length)featured.push(button('Experiences',()=>preset({experience:true}),'text-link'));
  if(featured.length)details.append(node('section','venue-section',el('h2',{},'Featured in'),...featured));
  const faq=(q,a)=>el('details',{},el('summary',{},q),el('p',{},a));
  details.append(node('section','venue-section faq',el('h2',{},'FAQs'),
    faq('Can I make a reservation at '+v.name+'?',slots.length?'Select a date, time and party size to see tables.':'No tables match the selected date and party size. You can request an alert.'),
    l.stars?faq('How is '+v.name+' rated?',(l.stars/10).toFixed(1)+' stars'+(l.count==null?'':' from '+l.count.toLocaleString('en-US')+' reviews')+'.'):null,
    l.address?faq('Where is '+v.name+'?',l.address):null));
  const side=node('aside','booking-panel',el('h2',{},'Make a reservation'),searchForm('venue'),el('h3',{},'Select a time'),timeButtons(v,slots,12),
    slots.length?dinerNotify(v.id):null,bookingCount(v),note('Local simulation · Availability may differ from OpenTable.'),
    l.address?node('div','detail',icon('pin'),l.address):null);
  const cover=pictures(v).length?button(photo(v),()=>tabs.querySelectorAll('button').forEach(tab=>{if(tab.textContent==='Photos')tab.click();}),'hero-photo',{'aria-label':'See all photos'}):null;
  content.append(cover,node('div','wrap venue-top',button(city,()=>go('discover'),'text-link'),' / '+v.neighborhood+' / '+v.name),
    node('div','wrap venue-page',node('div','venue-left',summary,tabs,details),side));
}

function roomControls(room,snapshot){
  if(!room)return {fields:[],values:()=>({})};
  const choose=(name,items,value)=>el('select',{'aria-label':name},...items.map(([key,label])=>option(key,label,value)));
  const profile=workspace.booking_profile;
  const menu=choose('Menu',room.menus.map(m=>[m.name,m.name+' · '+money(m.price_cents)+' per guest']),snapshot?.menu);
  const balance=choose('Pay balance',[['card','Card on file'],['in_person','In person'],['payment_link','Payment link']],snapshot?.balance_method);
  const email=el('input',{type:'email','aria-label':'Contact email',value:profile.default_email});
  const eligible=workspace.diner.cards.filter(c=>profile.card_labels.includes(c.label));
  const card=choose('Card on file',eligible.map(c=>[c.label,c.label]));
  return {fields:[el('h3',{},room.name),field('Menu',menu),field('Pay balance',balance),
    ...(!snapshot?[field('Card on file',card),field('Contact email',email),row('Mobile',profile.mobile)]:[])],
    values:()=>({menu:menu.value,balance_method:balance.value,...(!snapshot?{contact_email:email.value,card_label:card.value}:{})})};
}
async function startBooking(slot,savedHold){
  const party_size=savedHold?.party_size||filters.party;
  const roomCard=slot.room&&workspace.diner.cards.some(c=>workspace.booking_profile.card_labels.includes(c.label));
  if((slot.experience?.prepaid&&!workspace.diner.cards.length)||(slot.room&&!roomCard)){
    open('Payment method required',[note('Add a saved card accepted by the restaurant before booking.')],
      [button('Payment methods',()=>{dialog.close();return navigate('payments');},'primary')]);return;
  }
  const grant_id=grantFor(slot,party_size);
  const hold=savedHold||(await write('holds.create',{slot_id:slot.id,party_size,grant_id})).hold;
  const {preview}=await write('reservations.preview',{hold_id:hold.id,grant_id});
  await navigate('checkout',preview.id);
}
function reviewFields(snapshot){
  const occasion=select('Occasion',[['','Select an occasion (optional)'],'Birthday','Anniversary','Date night','Business meal','Celebration','Other'],snapshot.occasion||'');
  const request=el('input',{'aria-label':'Special request',placeholder:'Add a special request (optional)',maxlength:500,value:snapshot.special_request||''});
  const diet=el('input',{'aria-label':'Dietary note',placeholder:'Allergies or dietary restrictions (optional)',maxlength:500,value:snapshot.dietary_note||''});
  return {fields:[field('Occasion',occasion),field('Special request',request),field('Dietary note',diet)],
    values:()=>({occasion:occasion.value,special_request:request.value,dietary_note:diet.value})};
}
function renderCheckout(){
  const preview=workspace.previews.find(p=>p.id===routeId&&p.kind==='book');
  if(!preview||preview.used||Date.parse(preview.expires_at)<=Date.parse(now)||!workspace.holds.some(h=>h.id===preview.hold_id&&h.status==='held')){
    content.append(node('div','wrap empty',el('h1',{},'This table is no longer held'),button('My reservations',()=>go('reservations'),'primary'),
      button('Find another time',()=>go('discover'))));return;
  }
  const snap=preview.snapshot,v=venue(snap.venue_id),profile=workspace.diner.profile;
  const review=reviewFields(snap),room=roomControls(snap.room);
  const points=bonusPoints(v,workspace.slots.find(s=>s.id===snap.slot_id),snap.party_size);
  const card=snap.experience?.prepaid?select('Payment method',workspace.diner.cards.map(c=>c.label),snap.card_label):null;
  const observed=structuredClone(version);
  const charges=node('div','charges');
  const terms=snap.terms;
  const firstMenu=room.fields.length?room.fields[1].querySelector('select'):null;
  const due=()=>{
    if(!snap.room)return preview.charge_cents;
    const food=Math.max(terms.minimum_cents,snap.room.menus.find(m=>m.name===firstMenu.value).price_cents*snap.party_size);
    const total=food+Math.round(food*terms.service_bps/10000)+Math.round(food*terms.tax_bps/10000);
    return Math.round(total*snap.room.deposit_bps/10000);
  };
  const update=()=>charges.replaceChildren(...(due()?[el('strong',{},(snap.experience?.prepaid?'Prepay ':'Deposit due now ')+money(due()))]:[]));
  if(firstMenu)firstMenu.addEventListener('change',update);
  update();
  const confirm=button('Confirm reservation',()=>action(async()=>{
    const inputs={...review.values(),...room.values(),...(card?{card_label:card.value}:{})};
    const next=(await write('reservations.preview',{grant_id:preview.grant_id,hold_id:preview.hold_id,...inputs},observed)).preview;
    if(next.charge_cents!==due()||next.snapshot.terms.revision!==snap.terms.revision){
      await navigate('checkout',next.id);
      throw Error('The terms have changed. Please review the new amount before confirming.');
    }
    await write('reservations.confirm',{preview_id:next.id});
    await navigate('reservations');
    status.textContent='Reservation confirmed.';
  }),'primary');
  const policy=node('aside','checkout-policy',el('h2',{},'What to know before you go'),
    v.listing?.address?el('p',{},v.listing.address):null,
    snap.experience?.price_cents?note(money(snap.experience.price_cents)+' per person'):null,
    snap.room?note('Headcount and menu lock on '+when(snap.room.lock_at)+zoneLabel+'.'):null,
    snap.terms.cancel_hours||snap.terms.late_fee_cents||snap.room||snap.experience?.full_refund_through?
      el('p',{},'Cancel before '+when(snap.free_cancel_until)+zoneLabel+'. '+(terms.late_fee_cents?'Late fee '+money(terms.late_fee_cents)+'.':'Contact the restaurant after the deadline.')):
      note('Check with the restaurant about cancellation terms.'),
    v.dietary_info?el('p',{},v.dietary_info):null,note('Special requests are subject to availability.'),
    note('This is a local reservation. No restaurant will be contacted and no real payment will be made.'));
  const main=node('section','checkout-main',el('h1',{},'Complete your reservation'),
    node('div','checkout-sitting',photo(v),node('div','',el('h2',{},v.name),el('p',{},when(snap.starts_at)+zoneLabel+' · '+snap.party_size+' people'),
      snap.experience||snap.offer?el('strong',{},(snap.experience||snap.offer).name):null)),
    points?note('Earn '+points.toLocaleString('en-US')+' dining points after this visit.'):null,
    node('p','hold-notice','We’re holding this table for you until '+when(preview.expires_at)+zoneLabel+'.'),
    el('h2',{},'Reservation details'),node('div','pair',...review.fields.slice(0,2)),review.fields[2],...room.fields,card?field('Payment method',card):null,charges,
    node('div','actions',confirm,button('Close',()=>go('reservations'),'quiet')),
    note('Reserved by '+profile.name+' · '+(profile.email||profile.phone)));
  content.append(node('div','wrap checkout-page',main,policy));
}
function showPreview(preview){
  const cancellation=preview.kind==='cancel',snap=preview.snapshot,observed=structuredClone(version);
  const confirm=button(cancellation?'Confirm cancellation':'Confirm change',()=>action(async()=>{
    await write(cancellation?'reservations.cancel_confirm':'reservations.change_confirm',{preview_id:preview.id},observed);
    dialog.close();await navigate('reservations');
    status.textContent=cancellation?'Reservation cancelled.':'Reservation updated.';
  }),'primary');
  open(cancellation?'Review cancellation':'Review your change',[
    el('h3',{},venue(snap.venue_id).name),el('p',{},when(snap.starts_at)+zoneLabel+' · '+snap.party_size+' guests'),
    snap.experience||snap.offer?el('strong',{},(snap.experience||snap.offer).name):null,
    snap.room?el('p',{},[snap.room.name,snap.menu,snap.balance_method.replaceAll('_',' ')].join(' · ')):null,
    snap.service_menu?el('p',{},snap.service_menu.name+' · '+snap.service_menu.description):null,
    ...[snap.occasion,snap.special_request,snap.dietary_note].filter(Boolean).map(x=>el('p',{},x)),
    cancellation?row('Cancellation fee',money(preview.fee_cents)):null,
    row('Due now',money(preview.charge_cents)),
    preview.refund_due_cents?row('Refund pending',money(preview.refund_due_cents)):null,
    !cancellation&&snap.cost.total_cents?row('Meal estimate',money(snap.cost.total_cents)):null,
    !cancellation&&snap.terms.late_fee_cents?note('Cancel before '+when(snap.free_cancel_until)+' to avoid a '+money(snap.terms.late_fee_cents)+' fee.'):null
  ],[confirm]);
}
async function showReceipt(record) {
  const result = await call('receipts.get',{id:record.id});
  open('Original receipt',[el('pre',{class:'paper'},result.receipt.text)],[button('Download',()=>
    download(result.file.filename,result.file.mime_type,decode(result.file.base64)),'primary')]);
}

function changeContact(r){
  const args={id:r.id,grant_id:grantFor(r.snapshot,r.guaranteed_headcount)};
  const send=(op,fields)=>action(async()=>{
    await write('contact.'+op,{...args,...fields});
    dialog.close();
    await refresh();
  });
  if(r.pending_contact){
    const code=el('input',{'aria-label':'Verification code',inputMode:'numeric',maxLength:6});
    open('Verify contact email',[row('New address',r.pending_contact.email),
      el('p',{},'Enter the code sent to '+r.mobile+'. Other changes are paused.'),field('Verification code',code)],
      [button('Verify email',()=>send('confirm',{code:code.value}),'primary'),
       button('Cancel email change',()=>send('request',{contact_email:r.contact_email}),'secondary')]);
  }else{
    const email=el('input',{'aria-label':'New contact email',type:'email',value:r.contact_email});
    open('Change contact email',[field('New contact email',email),
      el('p',{},'The venue will immediately text a code to '+r.mobile+'. Other changes will pause until you verify or cancel.')],
      [button('Send code',()=>send('request',{contact_email:email.value}),'primary')]);
  }
}
function reservations() {
  content.append(node('div','split',el('h1',{},'My reservations'),button('Past reservations',()=>go('history'),'text-link')));
  for(const q of workspace.inquiries){
    const quotes=workspace.quotes.filter(x=>x.inquiry_id===q.id);
    const label=x=>x.revision<Math.max(...quotes.map(item=>item.revision))?'Superseded':
      Date.parse(x.valid_until)<=Date.parse(now)?'Expired':x.available?'Available':'Unavailable';
    content.append(node('article','inquiry',el('h2',{},venue(q.venue_id).name),note('Private dining · '+statusName(q.status)+' · '+q.party_size+' people'),
      el('p',{},q.menu_request),quotes.map(x=>el('p',{},'Venue quote '+x.revision+' · '+label(x)+' · '+x.dietary_reply+' · '+money(x.minimum_cents)+' minimum · Valid until '+when(x.valid_until)))));
  }
  const records=workspace.reservations.filter(r=>Date.parse(r.snapshot.starts_at)>Date.parse(now)&&r.status!=='attended').reverse();
  if (!records.length) content.append(el('section',{class:'empty'},el('h2',{},'No reservations yet'),
    el('p',{},'Confirmed reservations will appear here.'),button('Find a table',()=>action(()=>navigate('discover')),'primary')));
  for (const reservation of records) {
    const snapshot = reservation.snapshot;
    const restaurant = venue(snapshot.venue_id);
    const items = [];
    if(reservation.contact_email&&reservation.status==='confirmed'&&Date.parse(now)<Date.parse(snapshot.starts_at))
      items.push(button(reservation.pending_contact?'Enter code':'Change contact email',()=>changeContact(reservation),'secondary'));
    if (reservation.status==='confirmed'&&!reservation.pending_contact&&
      (!snapshot.room||Date.parse(now)<Date.parse(snapshot.room.lock_at))) {
      items.push(button('Change',()=>change(reservation),'secondary'),button('Cancel reservation',()=>action(async()=>{
        const fee = Date.parse(now)<Date.parse(snapshot.free_cancel_until)?0:snapshot.terms.late_fee_cents;
        const grant_id = grantFor(snapshot,reservation.guaranteed_headcount,Math.max(0,fee-reservation.deposit_paid_cents));
        const result = await write('reservations.cancel_preview',{id:reservation.id,grant_id});
        showPreview(result.preview);
      }),'quiet'));
    }
    const receipt = workspace.receipts.filter(item=>item.reservation_id===reservation.id).at(-1);
    if (receipt) items.push(button('Receipt',()=>action(()=>showReceipt(receipt)),'quiet'));
    content.append(el('article',{class:'booking','data-reservation':reservation.id},
      photo(restaurant),el('div',{class:'booking-info'},
      el('span',{class:'pill '+reservation.status},statusName(reservation.status)),
      el('h2',{},restaurant.name),el('p',{},when(snapshot.starts_at)+' · '+reservation.guaranteed_headcount+' guests'),
      ...[snapshot.experience?.name,snapshot.offer?.name,snapshot.occasion,snapshot.special_request].filter(Boolean).map(text=>el('p',{},text)),
      snapshot.cost.total_cents?el('p',{class:'muted'},'Meal estimate '+money(snapshot.cost.total_cents)+' · Deposit paid '+money(reservation.deposit_paid_cents)+
        ' · Remaining balance '+money(reservation.balance_due_cents??Math.max(0,snapshot.cost.total_cents-reservation.deposit_paid_cents))):null,
      snapshot.service_menu?el('p',{class:'alert'},snapshot.service_menu.name+' · '+snapshot.service_menu.description+
        (snapshot.service_menu.substitutions?'':' · No substitutions')):null,
      snapshot.room?el('div',{},row(snapshot.room.name,snapshot.menu),row('Contact email',reservation.contact_email),
        reservation.pending_contact?row('Awaiting verification',reservation.pending_contact.email):null,
        row('Headcount',reservation.locked_at?'Final':'Due '+when(snapshot.room.lock_at)+zoneLabel),
        row('Balance method',snapshot.balance_method==='card'?snapshot.card_label:snapshot.balance_method.replaceAll('_',' ')),
        ...reservation.payments.map(p=>row(p.kind==='balance'?'Balance paid':'Deposit paid',money(p.amount_cents)+' · '+p.method))):null,
      reservation.dietary_note?el('p',{},'Dietary note · '+reservation.dietary_note):null,
      ...(reservation.alternatives||[]).map(a=>el('p',{},'Held for you · '+when(a.starts_at)+' until '+when(a.expires_at))),
      reservation.status!=='cancelled'&&reservation.refund_due_cents?row('Refund due / paid',money(reservation.refund_due_cents)+' / '+money(reservation.refund_paid_cents)):null,
      reservation.status==='cancelled'
        ? el('p',{},'Fee '+money(reservation.fee_cents)+' · Refund due '+money(reservation.refund_due_cents)+' · Paid '+money(reservation.refund_paid_cents))
        : snapshot.terms.cancel_hours||snapshot.room||snapshot.experience?.full_refund_through||snapshot.terms.late_fee_cents?note('Free cancellation before '+when(snapshot.free_cancel_until)+zoneLabel):null,
      el('div',{class:'actions'},...items))));
  }
  const holds = workspace.holds.filter(item=>item.status==='held'&&Date.parse(item.expires_at)>Date.parse(now));
  if (!holds.length) return;
  content.append(el('h2',{},'Temporary holds'));
  for (const hold of holds) {
    const slot = workspace.slots.find(item=>item.id===hold.slot_id);
    content.append(el('div',{class:'booking'},photo(venue(slot.venue_id)),el('div',{class:'booking-info'},
      el('h3',{},venue(slot.venue_id).name),el('p',{},'Held until '+when(hold.expires_at)+zoneLabel),
      el('div',{class:'actions'},button('Continue booking',()=>action(async()=>{
        await startBooking(slot,hold);
      }),'primary'),button('Release',()=>action(async()=>{
        await write('holds.release',{id:hold.id});await refresh();
      }),'quiet')))));
  }
}

function change(reservation) {
  const snapshot = reservation.snapshot;
  const observed = structuredClone(version);
  const restaurant = venue(snapshot.venue_id);
  const controls=roomControls(snapshot.room,snapshot);
  const choices = workspace.slots.filter(slot=>(snapshot.room?slot.id===snapshot.slot_id:!slot.room)&&slot.venue_id===snapshot.venue_id&&Date.parse(slot.starts_at)>Date.parse(now));
  const review=reviewFields(snapshot);
  const sitting=select('New sitting',choices.sort(chronological).map(s=>[s.id,when(s.starts_at)+
    (reservation.alternatives?.some(a=>a.slot_id===s.id)?' · Held for you':'')+(s.experience?' · '+s.experience.name:'')]),snapshot.slot_id);
  const guests=el('input',{type:'number',min:1,max:restaurant.max_party_size,value:reservation.guaranteed_headcount,required:true,'aria-label':'New party size'});
  open('Change your reservation',[note(restaurant.name+' · '+when(snapshot.starts_at)),
    field('New sitting',sitting),...controls.fields,field('Guests',guests),...review.fields],[button('Review change',()=>action(async()=>{
    if(!guests.reportValidity())return;
    const next=choices.find(s=>s.id===sitting.value);
    if(!next)throw Error('Choose an available sitting.');
    const party_size=Number(guests.value),grant_id=grantFor(next,party_size);
    const result=await write('reservations.change_preview',{...controls.values(),...review.values(),id:reservation.id,slot_id:next.id,party_size,grant_id},observed);
    showPreview(result.preview);
  }),'primary')]);
}
function inquiry(v,room){
  const observed=structuredClone(version),p=workspace.diner.profile,names=p.name.split(' ');
  const input=(value,type='text',attrs={})=>el('input',{type,value,required:true,...attrs});
  const first=input(names[0]),last=input(names.slice(1).join(' ')),email=input(p.email,'email'),phone=input(p.phone,'tel');
  const company=input('','text',{required:false}),day=input(filters.date,'date',{min:localDate(now)}),time=input(filters.time,'time');
  const occasion=select('Event type',['Dinner','Birthday','Reunion','Business','Anniversary','Wedding'],'Dinner');
  const flexible=el('input',{type:'checkbox'}),list=rooms(v);
  const chosen=select('Room',[['','Any room'],...list.map(r=>[r.name,r.name+' · up to '+r.capacity])],room?.name||'');
  const size=input(Math.max(room?.min_party||Math.min(...list.map(r=>r.min_party||1),list.length?Infinity:1),Math.min(8,room?.capacity||v.max_party_size)),
    'number',{min:1,max:list.length?Math.max(...list.map(r=>r.capacity)):v.max_party_size,'aria-label':'Group size'});
  const message=el('textarea',{'aria-label':'Group request',placeholder:'What should the restaurant know?',required:true,maxlength:5000,rows:2});
  const form=node('div','inquiry-grid inquiry-fields',field('First name',first),field('Last name',last),field('Email',email),field('Phone',phone),
    field('Company (optional)',company),field('Event type',occasion),field('Requested date',day),field('Requested time',time),
    field('Group size',size),list.length?field('Room',chosen):null);
  open('Contact the restaurant',[note('Request an event at '+v.name+'. An inquiry does not reserve a table.'),form,
    el('label',{class:'check'},flexible,'My dates are flexible'),field('Your request',message)],[button('Send inquiry',()=>action(async()=>{
      if([...form.querySelectorAll('input'),message].some(control=>!control.reportValidity()))return;
      await write('inquiries.create',{venue_id:v.id,party_size:Number(size.value),menu_request:message.value.trim(),date:day.value,time:time.value,
        flexible:flexible.checked,occasion:occasion.value,first_name:first.value,last_name:last.value,contact_email:email.value,phone:phone.value,
        ...(company.value?{company:company.value}:{}),...(chosen.value?{room_name:chosen.value}:{})},observed);
      dialog.close();await navigate('reservations');status.textContent='Inquiry sent.';
    }),'primary')]);
}
function renderHistory(){
  const canonical=workspace.reservations.filter(r=>Date.parse(r.snapshot.starts_at)<=Date.parse(now)).map(r=>({
    id:r.id,date:localDate(r.snapshot.starts_at),venue_id:r.snapshot.venue_id,occasion:r.snapshot.occasion,party_size:r.guaranteed_headcount,
    total_cents:r.snapshot.cost.total_cents,status:r.status,refund:r.refund_paid_cents,
    receipt:workspace.receipts.filter(x=>x.reservation_id===r.id).at(-1)
  }));
  const ids=new Set(canonical.map(item=>item.id));
  const past=[...canonical,...workspace.history.filter(h=>!ids.has(h.source_ref))].sort((a,b)=>b.date.localeCompare(a.date));
  const year=select('History year',[['','All years'],...new Set(past.map(h=>h.date.slice(0,4)))],'');
  const list=node('div','past');
  function draw(){
    list.replaceChildren(...past.filter(h=>h.date.startsWith(year.value)).map(h=>{
      const v=venue(h.venue_id);
      return el('article',{class:'booking','data-history':h.id},photo(v),
        node('div','booking-info',el('h2',{},venueLink(v)),note(dinerDate(h.date)+' · '+h.party_size+' guests · '+statusName(h.status||'attended')),
          h.occasion?el('p',{},h.occasion):null,h.refund?note('Refund paid '+money(h.refund)):null,
          node('div','actions',dinerReview(h.id),h.receipt?button('Receipt',()=>action(()=>showReceipt(h.receipt)),'quiet'):null,button('Book again',()=>go('venue',v.id),'secondary'))));
    }));
    if(!list.childElementCount)list.append(note('No past reservations.'));
  }
  year.onchange=draw;draw();
  content.append(node('div','split',el('h1',{},'Past reservations'),year),list);
}

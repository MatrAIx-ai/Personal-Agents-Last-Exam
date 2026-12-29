// Diner pages use the same authenticated workspace, write envelope and router as reservations.
function dinerRoutes(){
  return {profile:'My profile',saved:'Saved restaurants',reviews:'My reviews',rewards:'Dining rewards',
    payments:'Payment methods',notifications:'Notifications',gifts:'Gift cards'};
}

function dinerDate(day){
  return new Intl.DateTimeFormat('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})
    .format(new Date(day.slice(0,10)+'T12:00:00Z'));
}
function dinerTime(hm){
  const hour=Number(hm.slice(0,2));
  return (hour%12||12)+hm.slice(2)+(hour>=12?' PM':' AM');
}
function dinerButton(label,handler,style=''){
  return button(label,handler,'tw-btn '+style);
}
function dinerLink(label,route,id){
  return dinerButton(label,()=>action(()=>navigate(route,id)),'tw-link');
}
function dinerSelect(values,current){
  return el('select',{},values.map(([key,label])=>el('option',{value:key,selected:key===current},label)));
}
function dinerNote(text){
  return el('p',{class:'tw-note'},text);
}
function dinerListRow(...nodes){
  return el('div',{class:'tw-item'},...nodes);
}
function dinerField(label,control){
  return el('label',{class:'tw-field'},el('span',{},label),control);
}
function dinerInput(value,attrs={}){
  return el('input',{type:'text',value,autocomplete:'off',...attrs});
}
function dinerArea(value,maxLength){
  return el('textarea',{maxlength:maxLength,rows:3},value);
}
function dinerConfirm(label,operation){
  return dinerButton(label,()=>action(operation),'tw-primary');
}
function dinerForm(show,fields,submitLabel,operation){
  const form=el('form',{class:'tw-form',onsubmit:e=>{
    e.preventDefault();
    action(operation).catch(showError);
  }},...fields,el('button',{type:'submit',class:'tw-btn tw-primary'},submitLabel));
  show.append(form);
}
async function dinerCommit(name,args,success,route=null){
  const result=await write('diner.'+name,args);
  if(dialog.open)dialog.close();
  if(route)await navigate(route);
  else await refresh();
  status.className='tw-success';
  status.textContent=typeof success==='function'?success(result):success;
}

function dinerSave(id,compact=false){
  const saved=signedIn()&&workspace.diner.saved.includes(id), name=venue(id).name;
  const label=saved?'Saved':'Save';
  const trigger=button('',()=>dinerAccess(()=>action(()=>dinerCommit('save',{venue_id:id,saved:!saved},
    saved?name+' removed from your saved restaurants.':name+' saved.'))),
    'tw-save'+(compact?' tw-compact':'')+(saved?' tw-saved':''),
    {'aria-label':(saved?'Unsave ':'Save ')+name,'aria-pressed':String(saved),title:label});
  trigger.append(el('span',{class:'tw-bookmark','aria-hidden':'true'}));
  if(!compact)trigger.append(label);
  return trigger;
}

function dinerNotify(id,date=filters.date,party=filters.party,time=filters.time){
  return dinerButton('Notify me',()=>dinerAccess(()=>{
    const v=venue(id),day=dinerInput(date||localDate(now),{type:'date',min:localDate(now)});
    const at=dinerInput(time||'19:00',{type:'time'});
    const guests=dinerInput(Math.min(party||2,v.max_party_size),{type:'number',min:1,max:v.max_party_size});
    const tolerance=dinerSelect([[0,'Exact time'],[30,'Within 30 minutes'],[60,'Within 1 hour'],[120,'Within 2 hours']],30);
    open('Notify me',[
      el('div',{class:'tw-form'},el('strong',{},v.name),dinerNote('You’ll see matching tables in Notifications when you refresh. An alert does not reserve a table.'),
        el('div',{class:'tw-pair'},dinerField('Date',day),dinerField('Party size',guests)),
        el('div',{class:'tw-pair'},dinerField('Time',at),dinerField('Time range',tolerance)))
    ],[dinerConfirm('Set alert',async()=>{
      if(!day.value||!day.checkValidity()||!at.value||!guests.value||!guests.checkValidity())
        throw Error('Choose a date, time and party size this restaurant can seat.');
      await dinerCommit('notify',{venue_id:id,date:day.value,time:at.value,party_size:guests.valueAsNumber,
        window_minutes:Number(tolerance.value)},result=>result.alert.matches.length?
          'A table is available. Check the times below.':'Your table alert is set.','notifications');
    })]);
  }),'tw-notify');
}

function dinerReviews(venueId){
  return workspace.diner.reviews.filter(r=>r.venue_id===venueId)
    .map(r=>({...r,name:workspace.diner.profile.name}));
}
function dinerReview(id){
  const a=workspace.diner,item=a.visits.find(r=>r.id===id);
  if(!item)return null;
  const review=a.reviews.find(r=>r.id===id);
  return dinerButton(review?'Edit review':'Write a review',()=>dinerAccess(()=>{
    const controls={};
    const rows=Object.entries({rating:'Overall',food:'Food',service:'Service',ambience:'Ambience',value:'Value'})
      .map(([key,title])=>{
        const group=el('fieldset',{class:'tw-stars'},el('legend',{},title));
        controls[key]=group;
        for(let n=1;n<=5;n++)group.append(el('label',{},
          el('input',{type:'radio',name:'tw-'+key,value:n,checked:review?.[key]===n,
            'aria-label':title+' '+n+(n===1?' star':' stars')}),el('span',{'aria-hidden':'true'},'★')));
        return group;
      });
    const text=dinerArea(review?.text||'',2000);
    const recommend=dinerSelect([['yes','Yes'],['no','No']],review?.recommend===false?'no':'yes');
    open(review?'Edit review':'Write a review',[el('div',{class:'tw-form'},
      el('strong',{},venue(item.venue_id).name),dinerNote('Dined on '+dinerDate(item.date)),...rows,
      dinerField('Would you recommend it to a friend?',recommend),
      dinerField('Tell us about your experience',text),dinerNote('Your review appears on this restaurant’s page in Tablewise.'))],
      [dinerConfirm(review?'Update review':'Publish review',async()=>{
        const values={};
        for(const [key,group] of Object.entries(controls)){
          const selected=group.querySelector('input:checked');
          if(!selected)throw Error('Rate '+group.querySelector('legend').textContent.toLowerCase()+' before publishing.');
          values[key]=Number(selected.value);
        }
        if(!text.value.trim())throw Error('Write a few words about your visit.');
        await dinerCommit('review',{...values,id,recommend:recommend.value==='yes',text:text.value},
          review?'Your review was updated.':'Your review was published.','reviews');
      })]);
  }),'tw-review');
}

function renderDiner(route){
  const a=workspace.diner,labels=dinerRoutes();
  const menu=el('div',{class:'tw-menu',role:'navigation','aria-label':'Diner account'},
    el('strong',{},a.profile.name),el('span',{},a.points.toLocaleString('en-US')+' dining points'));
  for(const [key,label] of Object.entries({profile:labels.profile,reservations:'My reservations',history:'Past reservations',...labels}))
    menu.append(button(label,()=>action(()=>navigate(key)),'tw-menu-item',{'aria-current':route===key?'page':null}));
  const panel=el('section',{class:'tw-panel'},el('h1',{},labels[route]));
  content.append(el('div',{class:'tw-account'},menu,panel));
  const current=menu.querySelector('[aria-current="page"]');
  if(current&&menu.scrollWidth>menu.clientWidth){
    const left=current.getBoundingClientRect().left-menu.getBoundingClientRect().left;
    menu.scrollLeft=left-(menu.clientWidth-current.clientWidth)/2;
  }
  ({profile:dinerProfile,saved:dinerSaved,reviews:dinerWritten,rewards:dinerRewards,
    payments:dinerPayments,notifications:dinerNotifications,gifts:dinerGifts}[route])(panel,a);
}

function dinerProfile(panel,a){
  const info=a.profile;
  const name=dinerInput(info.name,{required:true,maxlength:120});
  const email=dinerInput(info.email,{type:'email',required:true,maxlength:200});
  const phone=dinerInput(info.phone,{type:'tel',maxlength:32});
  const market=dinerInput(info.location,{required:true,maxlength:120});
  const dietary=dinerArea(info.dietary,500);
  panel.append(dinerNote('These details apply to your profile. Existing reservations keep the contact information used at booking.'));
  dinerForm(panel,[el('div',{class:'tw-pair'},dinerField('Full name',name),dinerField('Primary dining location',market)),
    el('div',{class:'tw-pair'},dinerField('Email address',email),dinerField('Phone number',phone)),
    dinerField('Dietary preferences',dietary),dinerNote('Only a request on a reservation is shared with the restaurant.')],
    'Save changes',()=>dinerCommit('profile',{name:name.value,email:email.value,phone:phone.value,
      location:market.value,dietary:dietary.value},'Your profile was updated.'));
  panel.append(el('h2',{},'Account settings'),
    dinerListRow(dinerLink('Notification preferences','notifications'),dinerLink('Payment methods','payments')));
}

function dinerSaved(panel,a){
  if(!a.saved.length)panel.append(dinerNote('Save a restaurant using the bookmark on its listing.'),
    dinerLink('Find a restaurant','discover'));
  for(const id of a.saved){
    const v=venue(id);
    panel.append(dinerListRow(
      pictures(v).length?el('div',{class:'tw-thumb'},photo(v)):null,
      el('div',{class:'tw-grow'},dinerLink(v.name,'venue',id),dinerNote([v.cuisine,v.neighborhood].filter(Boolean).join(' · '))),
      dinerSave(id)));
  }
}

function dinerWritten(panel,a){
  panel.append(el('h2',{},'Reviews you wrote'));
  if(!a.reviews.length)panel.append(dinerNote('Your reviews will appear here after you rate a completed meal.'));
  for(const r of a.reviews)panel.append(dinerListRow(
    el('div',{class:'tw-grow'},dinerLink(venue(r.venue_id).name,'venue',r.venue_id),
      el('p',{class:'tw-review-score','aria-label':r.rating+' out of 5 stars'},'★'.repeat(r.rating)+'☆'.repeat(5-r.rating)),
      dinerNote('Dined on '+dinerDate(r.date)),el('p',{class:'tw-quote'},r.text)),dinerReview(r.id)));
  panel.append(el('h2',{},'Meals to review'));
  const pending=a.visits.filter(v=>!a.reviews.some(r=>r.id===v.id));
  if(!pending.length)panel.append(dinerNote('You have no other completed visits to review.'));
  for(const visit of pending)panel.append(dinerListRow(
    el('div',{class:'tw-grow'},el('strong',{},venue(visit.venue_id).name),dinerNote('Dined on '+dinerDate(visit.date))),
    dinerReview(visit.id)));
}

function dinerRewards(panel,a){
  const names={dining:'Dining credit',experience:'Prepaid experience credit',gift:'Gift card reward'};
  panel.append(el('div',{class:'tw-points'},el('strong',{},a.points.toLocaleString('en-US')),el('span',{},' available points')),
    dinerNote('Completed reservations earn 100 points unless the selected time shows a higher award. Rewards stay in your simulated account.'),
    el('h2',{},'Redeem points'));
  for(const offer of a.offers){
    const text=money(offer.amount_cents)+' · '+names[offer.kind];
    const available=a.points>=offer.points;
    panel.append(dinerListRow(el('div',{class:'tw-grow'},el('strong',{},text),
      dinerNote(offer.points.toLocaleString('en-US')+' points')),
      available?dinerButton('Redeem',()=>{
        open('Redeem points',[el('strong',{},text),el('p',{},'Use '+offer.points.toLocaleString('en-US')+
          ' points? You’ll have '+(a.points-offer.points).toLocaleString('en-US')+' points left.')],
        [dinerConfirm('Confirm redemption',()=>dinerCommit('redeem',offer,'Your reward is in your points activity.'))]);
      }):dinerNote((offer.points-a.points).toLocaleString('en-US')+' more points needed')));
  }
  panel.append(el('h2',{},'Points activity'));
  if(!a.visits.length)panel.append(dinerNote('Your first completed visit will appear here.'));
  for(const reward of a.rewards)panel.append(dinerListRow(
    el('div',{class:'tw-grow'},el('strong',{},names[reward.kind]+' · '+money(reward.amount_cents)),
      dinerNote(dinerDate(localDate(reward.redeemed_at))+' · '+reward.id)),el('strong',{},'−'+reward.points)));
  for(const item of a.visits)panel.append(dinerListRow(
    el('div',{class:'tw-grow'},el('strong',{},venue(item.venue_id).name),dinerNote(dinerDate(item.date))),
    el('strong',{},'+'+item.points)));
}

function dinerPayments(panel,a){
  panel.append(dinerNote('Only masked test cards are available. No real payment details are collected.'));
  for(const [i,card] of a.cards.entries())panel.append(dinerListRow(
    el('div',{class:'tw-grow'},el('strong',{},card.label),!i?dinerNote('Default payment method'):null),
    i?dinerButton('Make default',()=>action(()=>dinerCommit('payment',{action:'prefer',id:card.id},
      'Your default payment method was updated.'))):null,
    dinerButton('Remove',()=>{
      open('Remove payment method?',[el('p',{},card.label),dinerNote('Existing reservation records stay unchanged.')],
        [dinerConfirm('Remove card',()=>dinerCommit('payment',{action:'remove',id:card.id},'Payment method removed.'))]);
    },'tw-link')));
  if(!a.cards.length)panel.append(dinerNote('No payment methods saved.'));
  if(a.available_cards.length)panel.append(dinerButton('Add payment method',()=>{
    const select=dinerSelect(a.available_cards.map(card=>[card.id,card.label]),a.available_cards[0].id);
    open('Add payment method',[dinerField('Choose a test card',select)],
      [dinerConfirm('Add card',()=>dinerCommit('payment',{action:'add',id:select.value},'Payment method added.'))]);
  },'tw-primary'));
}

function dinerNotifications(panel,a){
  const prefs=a.preferences,controls={};
  const labels={availability:'Table availability alerts',reminders:'Reservation reminders',
    review_requests:'Requests to review a meal',restaurant_news:'Updates from saved restaurants'};
  panel.append(el('h2',{},'Table alerts'));
  if(!a.alerts.length)panel.append(dinerNote('Select Notify me on a restaurant page to watch for a table.'));
  for(const item of a.alerts){
    const matches=item.matches.map(id=>workspace.slots.find(s=>s.id===id)).filter(Boolean);
    const detail=el('div',{class:'tw-grow'},el('strong',{},venue(item.venue_id).name),
      dinerNote([dinerDate(item.date),dinerTime(item.time)+(item.window_minutes?' ± '+item.window_minutes+' min':''),
        'Party\u00a0of\u00a0'+item.party_size].join(' · ')));
    if(item.expired)detail.append(dinerNote('Expired'));
    else if(!prefs.availability)detail.append(dinerNote('Availability alerts paused'));
    else if(!matches.length)detail.append(dinerNote('Watching for a table'));
    else detail.append(el('p',{class:'tw-available'},'Tables available'),
      el('div',{class:'tw-times'},matches.map(slot=>dinerButton(timeOf(slot.starts_at),()=>action(async()=>{
        Object.assign(filters,{date:item.date,party:item.party_size,time:timeValue(slot.starts_at)});
        await navigate('venue',item.venue_id);
      }),'tw-primary'))));
    panel.append(dinerListRow(detail,dinerButton('Remove alert',()=>action(()=>dinerCommit('unsubscribe',
      {id:item.id},'Table alert removed.')),'tw-link')));
  }
  panel.append(el('h2',{},'Notification preferences'),dinerNote('Choose what appears in your Tablewise inbox.'));
  const boxes=Object.entries(labels).map(([key,label])=>{
    controls[key]=el('input',{type:'checkbox',checked:prefs[key]});
    return el('label',{class:'tw-check'},controls[key],label);
  });
  dinerForm(panel,boxes,'Save preferences',()=>dinerCommit('preferences',
    Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.checked])),'Preferences saved.'));
  panel.append(el('h2',{},'Inbox'));
  const news=[];
  if(prefs.reminders)for(const r of workspace.reservations.filter(r=>r.status==='confirmed'&&Date.parse(r.snapshot.starts_at)>=Date.parse(now)))
    news.push(dinerListRow(el('div',{class:'tw-grow'},el('strong',{},venue(r.snapshot.venue_id).name),
      dinerNote('Your table for '+r.guaranteed_headcount+' · '+dinerDate(localDate(r.snapshot.starts_at))+' at '+timeOf(r.snapshot.starts_at))),
      dinerLink('View reservations','reservations')));
  if(prefs.review_requests){
    const next=a.visits.find(v=>!a.reviews.some(r=>r.id===v.id));
    if(next)news.push(dinerListRow(el('strong',{class:'tw-grow'},'How was your meal at '+venue(next.venue_id).name+'?'),dinerReview(next.id)));
  }
  if(prefs.restaurant_news)for(const id of a.saved){
    const next=workspace.slots.filter(s=>s.venue_id===id&&Date.parse(s.starts_at)>Date.parse(now))
      .sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0];
    if(next)news.push(dinerListRow(el('span',{class:'tw-grow'},venue(id).name+' has published times for '+
      dinerDate(localDate(next.starts_at))),dinerLink('Check times','venue',id)));
  }
  panel.append(...(news.length?news:[dinerNote('You’re all caught up.')]));
}

function dinerGifts(panel,a){
  panel.append(el('div',{class:'tw-gift'},el('strong',{},'Give the gift of dining'),el('p',{},'Tablewise · Digital gift card')),
    dinerNote('This is a simulated checkout. It does not charge a real card or send email.'));
  const orders=a.gifts.filter(g=>g.status!=='preview');
  if(orders.length)panel.append(el('h2',{},'Gift card orders'));
  for(const g of orders)panel.append(dinerListRow(
    el('div',{class:'tw-grow'},el('strong',{},g.recipient+' · '+money(g.amount_cents)),
      dinerNote(g.email+' · '+g.card_label),dinerNote('Ordered '+dinerDate(localDate(g.ordered_at))+' · '+g.id)),
    el('strong',{},g.status==='issued'?'Issued':'Payment pending')));
  if(orders.length)panel.append(el('h2',{},'Send another gift'));
  if(!a.cards.length)panel.append(dinerLink('Add a payment method','payments'));
  else{
    const recipient=dinerInput('',{required:true,maxlength:120});
    const email=dinerInput('',{type:'email',required:true,maxlength:200});
    const message=dinerArea('',300);
    const amount=dinerSelect([2500,5000,7500,10000,15000,20000].map(c=>[c,money(c)]),5000);
    const card=dinerSelect(a.cards.map(c=>[c.id,c.label]),a.cards[0].id);
    dinerForm(panel,[el('div',{class:'tw-pair'},dinerField('Amount',amount),dinerField('Payment method',card)),
      el('div',{class:'tw-pair'},dinerField('Recipient name',recipient),dinerField('Recipient email',email)),
      dinerField('Personal message (optional)',message)],'Review gift',async()=>{
      const {gift}=await write('diner.gift_preview',{recipient:recipient.value,email:email.value,message:message.value,
        card_id:card.value,amount_cents:Number(amount.value)});
      open('Review your gift',[el('strong',{},money(gift.amount_cents)+' for '+gift.recipient),
        el('p',{},gift.email),el('p',{class:'tw-quote'},gift.message),el('p',{},gift.card_label),
        dinerNote('The order stays pending until the simulated provider confirms payment.')],
        [dinerConfirm('Place gift order',()=>dinerCommit('gift_order',{id:gift.id},'Gift order placed. Payment pending.'))]);
    });
  }
}

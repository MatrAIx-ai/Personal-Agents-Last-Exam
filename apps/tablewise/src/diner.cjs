'use strict';

// These are sandbox payment tokens. No operation accepts a card number or CVV.
const tokens = [
  {id:'visa-demo',label:'Visa •••• 4242'},
  {id:'mastercard-demo',label:'Mastercard •••• 5555'},
  {id:'amex-demo',label:'American Express •••• 0005'}
];
const offers = [
  {kind:'dining',points:2000,amount_cents:1600},
  {kind:'experience',points:1000,amount_cents:800},
  {kind:'gift',points:2000,amount_cents:1000}
];
const model = () => require('./model.cjs');
const fields = (source,names) => Object.fromEntries(names.map(k=>[k,source[k]]));
const ratings = ['rating','food','service','ambience','value'];
const alertKeys = ['venue_id','date','party_size','time','window_minutes'];
const same = (a,b,keys) => keys.every(k=>a[k]===b[k]);
const standardPoints = 100;
const validPhone=value=>!value||/^\+?\d{7,15}$/.test(value.replace(/[() .-]/g,''));
const validDay=value=>{
  const day=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===value;
};

function cards(d) {
  const labels = d.delivery?.card_labels || (d.card_label ? [d.card_label] : []);
  return [...new Set(labels)].map((label,i)=>({id:'booking-'+i,label}));
}
function initial(ctx,d) {
  const owner=ctx.binding.people.find(p=>p.person_id===d.owner_person_id);
  const existing=cards(d);
  return {
    profile:{
      name:owner?.name||'Diner',email:d.delivery?.default_email||'diner@example.test',
      phone:d.delivery?.mobile||'+1 213 555 0100',location:d.city||'Los Angeles',dietary:''
    },
    preferences:{availability:true,reminders:true,review_requests:true,restaurant_news:false},
    cards:existing.length?existing:[tokens[0]],
    saved:[],reviews:[],alerts:[],rewards:[],gifts:[]
  };
}

const localClock=zone=>new Intl.DateTimeFormat('en-GB',{
  timeZone:zone||'America/Los_Angeles',hourCycle:'h23',hour:'2-digit',minute:'2-digit'
});

// The sandbox awards the displayed amount once for the final attended sitting.
// Neither a nearby time nor a promotional label alone establishes eligibility.
function pointsForVisit(d,snapshot,date) {
  const slot=d.slots.find(s=>s.id===snapshot.slot_id);
  if(!slot?.source_page_sha256||slot.venue_id!==snapshot.venue_id||slot.starts_at!==snapshot.starts_at||
    !slot.party_sizes?.includes(snapshot.party_size))return standardPoints;
  const card=d.venues.find(v=>v.id===slot.venue_id)?.listing?.search_card;
  if(!card?.bonus_points||card.page_sha256!==slot.source_page_sha256||card.date!==date||
    card.party_size!==snapshot.party_size)return standardPoints;
  const time=localClock(d.time_zone).format(new Date(slot.starts_at));
  const award=card.bonus_points[time];
  return Number.isSafeInteger(award)&&award>0?award:standardPoints;
}

// Summaries come from completed visits in smoke_history. Prefer the full record
// whenever it is loaded so the same meal cannot earn points or a review twice.
function visits(ctx,d) {
  const {localDate,stamp}=model(), now=stamp(ctx.virtual_now),today=localDate(now,d.time_zone);
  const booked=new Set(d.reservations.map(r=>r.id));
  const bySource=new Map();
  for(const h of d.history){
    if(!booked.has(h.source_ref)&&h.date<today)
      bySource.set(h.source_ref,{id:h.id,venue_id:h.venue_id,date:h.date,points:standardPoints});
  }
  for(const r of d.reservations){
    if(r.status!=='attended'||stamp(r.snapshot.starts_at)>now)continue;
    const date=localDate(r.snapshot.starts_at,d.time_zone);
    bySource.set(r.id,{id:r.id,venue_id:r.snapshot.venue_id,date,points:pointsForVisit(d,r.snapshot,date)});
  }
  return [...bySource.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
const balance=(a,meals)=>meals.reduce((sum,visit)=>sum+visit.points,0)-
  a.rewards.reduce((sum,r)=>sum+r.points,0);
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
function availability(ctx,d,alert) {
  const m=model(), zone=d.time_zone||'America/Los_Angeles';
  const clock=localClock(zone);
  const minuteOf=stamp=>minutes(clock.format(new Date(stamp)));
  const day=m.localDate(ctx.virtual_now,zone),target=minutes(alert.time);
  const expired=alert.date<day || (alert.date===day&&minuteOf(ctx.virtual_now)>target+alert.window_minutes);
  const matches=[];
  if(!expired)for(const slot of d.slots){
    if(slot.venue_id!==alert.venue_id||m.localDate(slot.starts_at,zone)!==alert.date||
       Math.abs(minuteOf(slot.starts_at)-target)>alert.window_minutes)continue;
    if(m.availability(ctx,d,slot,alert.party_size).status==='open')matches.push(slot);
  }
  matches.sort((a,b)=>m.stamp(a.starts_at)-m.stamp(b.starts_at));
  return {...alert,expired,matches:matches.map(s=>s.id)};
}
function view(ctx,d) {
  const a=structuredClone(d.diner||initial(ctx,d)),meals=visits(ctx,d);
  const choices=[...cards(d),...tokens].filter((card,i,all)=>
    !a.cards.some(c=>c.label===card.label)&&all.findIndex(c=>c.label===card.label)===i);
  a.alerts=a.alerts.map(item=>availability(ctx,d,item));
  return {...a,available_cards:choices,visits:meals,points:balance(a,meals),offers:structuredClone(offers)};
}

function editPayment(ctx,d,a,input) {
  const {need}=model(),found=a.cards.findIndex(c=>c.id===input.id);
  if(input.action==='add'){
    const token=view(ctx,d).available_cards.find(c=>c.id===input.id);
    need(token,'invalid_card','Choose an available payment method.');
    need(a.cards.length<20,'card_limit','Remove a payment method first.');
    a.cards.push(token);
  }else{
    need(found>=0,'invalid_card','That payment method is no longer saved.');
    if(input.action==='prefer')a.cards.unshift(...a.cards.splice(found,1));
    else {
      need(!a.gifts.some(g=>g.status==='pending'&&g.card_id===input.id),
        'card_in_use','This payment method is still needed for a pending gift order.');
      a.cards.splice(found,1);
    }
  }
}

function handle(ctx,d,op,input) {
  const m=model(),{find,need,stamp}=m;
  if(op==='diner.get')return {diner:view(ctx,d)};
  const a=d.diner??=initial(ctx,d),now=ctx.virtual_now;
  switch(op){
    case 'diner.profile': {
      const updated=Object.fromEntries(Object.keys(a.profile).map(k=>[k,input[k].trim()]));
      need(updated.name&&updated.location,'profile_required','Enter a name and primary dining location.');
      need(validPhone(updated.phone),'invalid_phone','Check the phone number.');
      a.profile=updated;
      break;
    }
    case 'diner.preferences':
      a.preferences=fields(input,Object.keys(a.preferences));
      break;
    case 'diner.save': {
      find(d,'venues',input.venue_id);
      if(!input.saved)a.saved=a.saved.filter(id=>id!==input.venue_id);
      else if(!a.saved.includes(input.venue_id)){
        need(a.saved.length<500,'save_limit','Remove a favorite before saving another.');
        a.saved.unshift(input.venue_id);
      }
      break;
    }
    case 'diner.review': {
      const item=visits(ctx,d).find(r=>r.id===input.id);
      need(item,'visit_required','Only a completed visit from your account can be reviewed.');
      const review=a.reviews.find(r=>r.id===item.id);
      need(review||a.reviews.length<250,'review_limit','This account has reached its review limit.');
      const text=input.text.trim();
      need(text,'review_required','Write a few words about your visit.');
      const values={id:item.id,venue_id:item.venue_id,date:item.date,created_at:review?.created_at||now,
        updated_at:now,...fields(input,[...ratings,'recommend']),text};
      if(review)Object.assign(review,values);
      else a.reviews.unshift(values);
      return {review:values};
    }
    case 'diner.notify': {
      const v=find(d,'venues',input.venue_id);
      need(input.party_size<=v.max_party_size,'invalid_party','Choose a party size this restaurant can seat.');
      need(validDay(input.date),
        'invalid_date','Choose a valid date.');
      let alert=a.alerts.find(s=>same(s,input,alertKeys));
      const draft=alert||{...fields(input,alertKeys),created_at:now,id:m.id(d,'table-alert')};
      const observed=availability(ctx,d,draft);
      need(!observed.expired,'alert_expired','Choose a future time for this alert.');
      if(!alert){
        need(a.alerts.length<64,'alert_limit','Remove a table alert before creating another.');
        a.alerts.unshift(draft);
      }
      return {alert:observed};
    }
    case 'diner.unsubscribe':
      need(a.alerts.some(s=>s.id===input.id),'alert_closed','This alert is no longer active.');
      a.alerts=a.alerts.filter(s=>s.id!==input.id);
      break;
    case 'diner.payment':
      editPayment(ctx,d,a,input);
      break;
    case 'diner.redeem': {
      const offer=offers.find(o=>same(o,input,['kind','points','amount_cents']));
      need(offer,'reward_changed','Review the current rewards and their values first.');
      need(balance(a,visits(ctx,d))>=offer.points,'insufficient_points','You need more points for this reward.');
      const reward={id:m.id(d,'reward'),...offer,redeemed_at:now};
      a.rewards.unshift(reward);
      return {reward};
    }
    case 'diner.gift_preview': {
      const card=a.cards.find(c=>c.id===input.card_id);
      need(card,'invalid_card','Choose a saved payment method.');
      const recipient=input.recipient.trim();
      need(recipient,'recipient_required','Enter the recipient’s name.');
      // Unordered previews do not accumulate in the account indefinitely.
      a.gifts=a.gifts.filter(g=>g.status!=='preview'||stamp(g.expires_at)>stamp(now));
      const values={recipient,card_label:card.label,...fields(input,['email','message','amount_cents','card_id'])};
      const existing=a.gifts.find(g=>g.status==='preview'&&same(g,values,Object.keys(values)));
      if(existing)return {gift:existing};
      need(a.gifts.length<100,'gift_limit','This account has reached its gift order limit.');
      const gift={...values,id:m.id(d,'gift'),status:'preview',created_at:now,
        expires_at:new Date(stamp(now)+5*60000).toISOString()};
      a.gifts.unshift(gift);
      return {gift};
    }
    case 'diner.gift_order': {
      const gift=a.gifts.find(g=>g.id===input.id);
      need(gift?.status==='preview'&&stamp(gift.expires_at)>stamp(now),
        'invalid_preview','Review this gift again. Its preview has expired or was already used.');
      need(a.cards.some(c=>c.id===gift.card_id&&c.label===gift.card_label),
        'invalid_card','The reviewed payment method is no longer saved.');
      gift.status='pending';gift.ordered_at=now;
      return {gift};
    }
    default: need(false,'unknown_tool','Unknown diner action.');
  }
  return {diner:view(ctx,d)};
}

function issue(ctx,d,payload) {
  const {need}=model(),g=d.diner?.gifts.find(g=>g.id===payload.id);
  need(g?.status==='pending','invalid_order','Only a pending gift order can be issued.');
  need(g.amount_cents===payload.amount_cents&&g.card_id===payload.card_id,
    'payment_mismatch','The payment method or amount differs from the reviewed gift.');
  need(payload.source_ref.trim()&&!d.diner.gifts.some(item=>item.source_ref===payload.source_ref),
    'invalid_source','A unique provider receipt is required.');
  g.status='issued';g.issued_at=ctx.virtual_now;g.source_ref=payload.source_ref;
}

function validate(ctx,d) {
  const a=d.diner;
  if(!a)return;
  const {find,stamp,need}=model(),meals=visits(ctx,d);
  const check=(v,message)=>need(v,'invalid_seed',message);
  const unique=values=>check(new Set(values).size===values.length,'Duplicate account item.');
  check(!['visits','points','available_cards','offers'].some(k=>Object.hasOwn(a,k)),'Store only original account records.');
  check(a.profile.name.trim()&&a.profile.location.trim()&&validPhone(a.profile.phone),'Invalid diner profile.');
  unique(a.saved);
  for(const id of a.saved)find(d,'venues',id);
  unique(a.cards.map(c=>c.id));
  unique(a.cards.map(c=>c.label));
  const allowed=[...cards(d),...tokens];
  for(const card of a.cards)check(allowed.some(c=>same(c,card,['id','label'])),'Only assigned masked cards can be stored.');
  for(const group of [a.alerts,a.reviews,a.rewards,a.gifts])unique(group.map(x=>x.id));
  unique(a.alerts.map(alert=>JSON.stringify(fields(alert,alertKeys))));
  for(const alert of a.alerts){
    const v=find(d,'venues',alert.venue_id);
    check(validDay(alert.date)&&stamp(alert.created_at)<=stamp(ctx.virtual_now),'Invalid alert date.');
    check(alert.party_size<=v.max_party_size&&!Object.hasOwn(alert,'matches')&&!Object.hasOwn(alert,'expired'),
      'An alert must match the restaurant and omit derived availability.');
  }
  for(const row of a.reviews)check(row.text.trim()&&meals.some(meal=>same(row,meal,['id','venue_id','date']))&&
    stamp(row.created_at)<=stamp(row.updated_at)&&stamp(row.updated_at)<=stamp(ctx.virtual_now),
    'Review is not tied to an attended visit.');
  for(const reward of a.rewards)check(offers.some(o=>same(o,reward,['kind','amount_cents','points']))&&
    stamp(reward.redeemed_at)<=stamp(ctx.virtual_now),'Invalid reward.');
  check(balance(a,meals)>=0,'Insufficient earned points.');
  unique(a.gifts.filter(g=>g.status==='issued').map(g=>g.source_ref));
  for(const gift of a.gifts){
    check(gift.recipient.trim()&&(gift.status!=='pending'||a.cards.some(c=>c.id===gift.card_id)),'Missing recipient or payment method.');
    check(allowed.some(c=>c.id===gift.card_id&&c.label===gift.card_label)&&
          stamp(gift.expires_at)-stamp(gift.created_at)===300000&&stamp(gift.created_at)<=stamp(ctx.virtual_now),
      'Invalid gift details.');
    if(gift.status==='preview')check(!gift.ordered_at,'Unconfirmed gift.');
    else check(stamp(gift.ordered_at)>=stamp(gift.created_at)&&stamp(gift.ordered_at)<stamp(gift.expires_at)&&
      stamp(gift.ordered_at)<=stamp(ctx.virtual_now),'Invalid order time.');
    if(gift.status==='issued')check(gift.source_ref?.trim()&&stamp(gift.issued_at)>=stamp(gift.ordered_at)&&
      stamp(gift.issued_at)<=stamp(ctx.virtual_now),'Missing provider evidence.');
    else check(!gift.source_ref&&!gift.issued_at,'Unissued gifts cannot have receipts.');
  }
}

module.exports={handle,view,validate,issue};

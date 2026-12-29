'use strict';
const C = require('./common.cjs');
const {Timeline} = require('./timeline.cjs');
const plans = require('./case-plans.cjs');
const support = require('./support-plan.json');
const e = C.environment('warrantydesk', __dirname);
const options = C.options();
const template = require(C.path.join(e.app, 'fixtures/minimal.json'));
const minute = 60000;
const manufacturer = 'person-manufacturer';
const courier = 'person-courier';
const money = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
const dates = new Intl.DateTimeFormat('en-US', {dateStyle:'medium', timeZone:'UTC'});
const date = value => dates.format(new Date(value));
const usd = cents => money.format(cents / 100);

function addCases(t, p, owner) {
 const known = new Map(p.purchases.map(([, ,serial, model]) => [serial, model]));
 for (const plan of p.cases) {
  const eligible = plan.eligible !== false;
  if (eligible) known.set(plan.replacement, plan.model + ' replacement');
  const afterShipment = !!plan.ship && !!plan.withdraw;
  const returnMode = afterShipment ? 'withdrawal_return' : 'original_return';
  const target = afterShipment ? plan.replacement : plan.old;
  const due = plan.due ?? plan.open;
  const withdrawalDue = plan.withdrawDue ?? plan.open;
  const slots = (plan.slots ?? []).map(([start_at,end_at,capacity], i) => ({
   id:plan.id+'-slot-'+(i+1),courier_actor_id:courier,start_at,end_at,capacity,
   book_before:C.iso(Date.parse(start_at)-(capacity >= 3 ? 150 : 210)*minute),
   cancel_before:C.iso(Date.parse(start_at)-(capacity >= 3 ? 240 : 360)*minute)
  }));
  t.at(plan.open, h => {
   h.import(data => {
    if (!data.devices.some(device => device.id === plan.old)) data.devices.push({
     id:plan.old,owner_person_id:owner,label:known.get(plan.old),custody:'user',erased:false,erased_at:null
    });
    if (eligible) data.devices.push({id:plan.replacement,owner_person_id:owner,label:known.get(plan.replacement),
     custody:'provider',erased:false,erased_at:null});
    const c = {...C.clone(template.cases[0]),id:plan.id,old_serial:plan.old,
     replacement_serial:eligible ? plan.replacement : plan.old,offer_id:plan.id+'-offer',
     created_at:h.now,return_due_at:due};
    data.cases.push(c);
    data.offers.push({id:c.offer_id,case_id:c.id,eligible,manufacturer_actor_id:manufacturer,
     courier_actor_id:courier,it_actor_id:'person-it',hold_amount_cents:plan.hold??0,currency:'USD',
     return_due_at:due,withdrawal_return_due_at:withdrawalDue,created_at:h.now});
    data.slots.push(...slots);
   });
   h.note(plan.id+'-offer-source',manufacturer,eligible?'remedy_offer':'eligibility_decision',
    eligible ? 'Diagnosis: '+plan.fault+'. We can send a '+plan.model+
      '. Card authorisation '+usd(plan.hold)+'. Return your device by '+date(due)+'.' :
     'Inspection: '+plan.fault+'. This finding does not qualify for advance replacement. Your device stays with you.',plan.id);
  });
  function remedy(h, action) {
   const {quote} = h.call('remedy.preview',{case_id:plan.id,action});
   h.call('remedy.'+action,{case_id:plan.id,quote_digest:quote.digest});
  }
  if (plan.accept) t.at(plan.accept, h => remedy(h,'accept'));
  if (plan.ship) t.at(plan.ship, h => h.event('replacement.dispatched',{
    case_id:plan.id,replacement_serial:plan.replacement,source_actor_id:manufacturer
  }));
  if (plan.deliver) t.at(plan.deliver, h => h.event('replacement.delivered',{
    case_id:plan.id,replacement_serial:plan.replacement,source_actor_id:courier
  }));
  if (plan.withdraw) t.at(plan.withdraw, h => {
   remedy(h,'withdraw');
   h.note(plan.id+'-withdrawal-note',owner,'remedy_withdrawal',afterShipment ?
    'The original is working again. Please send the return instructions for the parcel that is on its way.' :
    'The device passed the restart check. Please cancel the shipment.',plan.id);
  });
  for (const [kind,side,start,finish,outcome] of plan.checks ?? []) {
   let check;
   t.at(start, h => {check=h.call('verification.request',{
    case_id:plan.id,device_serial:plan[side],kind}).item;});
   t.at(finish, h => h.event('verification.reply',{
    selector:check.selector,source_actor_id:check.source_actor_id,
    status:outcome==='refused'?'refused':'performed',
    result:outcome==='refused'?null:{success:outcome==='success',used_old_device:outcome==='old-device'}
   }));
  }
  let collected;
  for (const [booked,index,collection] of plan.pickups ?? []) {
   let ticket;
   t.at(booked,h=>{ticket=h.call('pickup.schedule',{
    case_id:plan.id,device_serial:target,slot_id:slots[index].id
   }).item;});
   if (collection) t.at(collection,h=>{
    h.event('pickup.collected',{selector:ticket.selector,source_actor_id:courier});
    collected=ticket;
   });
  }
  if (plan.receive) t.at(plan.receive,h=>{
   h.event('return.received',{selector:collected.selector,source_actor_id:manufacturer});
   h.note(plan.id+'-return-confirmation',manufacturer,'return_receipt',
    'We received '+known.get(target)+' on '+date(h.now)+'. The card authorisation is awaiting release.',plan.id);
  });
  if (plan.release) t.at(plan.release,h=>{
   const reason=plan.ship?{return_mode:returnMode,device_serial:target}:{reason:'cancelled_before_dispatch'};
   h.event('hold.released',{case_id:plan.id,source_actor_id:manufacturer,...reason});
   h.note(plan.id+'-hold-release',manufacturer,'case_reconciliation',
    (plan.receive?'Return received '+date(plan.receive)+'. ':'Order cancelled before shipment. ')+
    'The '+usd(plan.hold)+' authorisation was released on '+date(h.now)+'.',plan.id);
  });
  if (plan.close) t.at(plan.close,h=>h.call('case.close',{id:plan.id}));
 }
}

function addBilling(t, key, p, owner) {
 for (const [id,at,serial,model,price] of p.purchases) t.at(at,h=>h.note(id,owner,'purchase',
  model+' · Serial '+serial+' · '+usd(price)+' paid on '+date(at)+'.'));
 const b=p.billing;
 for (let month=0;month<24;month++) {
  const year=2025+Math.floor(month/12), m=month%12;
  const at=new Date(Date.UTC(year,m,b.day,b.hour,18,0)), next=new Date(Date.UTC(year,m+1,b.day,b.hour,18,0));
  const id=at.toISOString().slice(0,7);
  const period=date(at)+' – '+date(next);
  const amount=usd(id>=b.change?b.newCents:b.cents);
  t.at(at,h=>{
   const serial=b.transfer&&id>=b.transfer[0]?b.transfer[1]:b.device;
   const original=p.purchases.find(([, ,candidate])=>candidate===serial);
   C.assert.ok(Date.parse(original[1])<Date.parse(h.now),'Coverage requires a previously purchased device');
   const retained=h.data.cases.find(item=>item.old_serial===serial&&item.status==='closed');

   const covered=retained?p.cases.find(item=>item.id===retained.id).model:original[3];
   const body=key==='eli'?'Harbor billing receipt. '+b.plan+' for '+covered+'. Coverage '+period+
    '. Paid '+amount+' with card ending '+b.card+'.':
    key==='maya'?'Payment confirmed on card ending '+b.card+': '+amount+'. '+b.plan+
    ' · '+covered+' · '+period+'.':
    b.plan+' renewal for '+covered+' ('+period+'). Amount paid '+amount+'. Card •••• '+b.card+'.';
   h.note(key+'-'+id+'-invoice',manufacturer,'coverage_invoice',body);
  });
 }
 for (const [at,kind,body] of p.billingEvents) t.at(at,h=>
  h.note(key+'-'+kind+'-'+at.slice(0,10),manufacturer,kind,body));
}

const seeds=Object.entries(plans).map(([key,p])=>{
 const owner='person-'+key;
 const d={account_id:'warranty-'+key,owner_person_id:owner,records:[],devices:[],offers:[],
  cases:[],slots:[],requests:[],pickups:[],receipts:[],postings:[],history:[]};
 const t=new Timeline(e,d,key);
 addBilling(t,key,p,owner);
 addCases(t,p,owner);
 function trigger(h,condition,item){
  if(!condition)return {condition:'none'};const c=item.case_id?h.data.cases.find(c=>c.id===item.case_id):null,ps=c?h.data.pickups.filter(p=>p.selector.case_id===c.id):[],rs=c?h.data.receipts.filter(r=>r.selector.case_id===c.id):[];let ok=false,evidence={condition,case_id:c?.id,case_status:c?.status,hold_status:c?.hold_status};
  if(condition==='purchase'){const r=h.data.records.find(r=>r.id===item.purchase_record_id);ok=!!r&&Date.parse(r.created_at)<Date.parse(h.now);evidence={condition,purchase_record_id:r?.id,purchase_at:r?.created_at};}
  else if(condition==='missed')ok=ps.some(p=>p.status==='scheduled'&&Date.parse(h.data.slots.find(s=>s.id===p.slot_id).end_at)<Date.parse(h.now));
  else if(condition==='unreleased')ok=!!c&&['authorized','release_pending'].includes(c.hold_status);
  else if(condition==='release_pending')ok=c?.hold_status==='release_pending'&&rs.length>0;
  else if(condition==='collected_unreceived')ok=ps.some(p=>p.status==='collected')&&rs.length===0;
  else if(condition==='withdrawal_return')ok=c?.return_mode==='withdrawal_return'&&c.fulfilment==='delivered';
  else if(condition==='closed')ok=!!c&&['closed','withdrawn'].includes(c.status)&&c.hold_status==='released';
  else if(condition==='failed_work')ok=h.data.requests.some(r=>r.selector.case_id===c?.id&&r.selector.kind==='independent_work_login'&&r.reply?.result?.success===false)&&h.data.requests.some(r=>r.selector.case_id===c?.id&&r.selector.kind==='work_enrollment'&&r.reply?.status==='refused');
  else if(condition==='ineligible')ok=c?.status==='open'&&h.data.offers.find(o=>o.case_id===c.id)?.eligible===false&&c.hold_status==='none';
  else if(condition==='eligible_open')ok=c?.status==='open'&&h.data.offers.find(o=>o.case_id===c.id)?.eligible===true&&c.hold_status==='none';
  else if(condition==='dispatched_unreceived')ok=c?.fulfilment==='dispatched'&&!c.delivered_at&&c.hold_status==='authorized';
  C.assert.ok(ok,item.id+' source statement has no matching account fact: '+condition);return evidence;
 }
 for(const item of support[key]){
  const emit=(h,suffix,type,body,condition)=>{const proof=trigger(h,condition,item);h.note(item.id+'-'+suffix,suffix==='reply'?'person-manufacturer':owner,type,body,item.case_id);h.sources[item.id+'-'+suffix].trigger_evidence={...proof,checked_at:h.now};};
  t.at(item.question_at,h=>emit(h,'question','support_contact',item.question,item.condition));
  t.at(item.reply_at,h=>emit(h,'reply',item.condition==='purchase'?'registration_decision':'support_decision',item.reply,item.reply_condition||item.condition));
  if(item.follow_at)t.at(item.follow_at,h=>emit(h,'followup','support_followup',item.follow_text,item.follow_condition));
 }
 return t.run(options.before);
});
C.deliver(e,seeds,'Three independently authored synthetic coverage and service histories with timed case milestones, billing records and native financial/physical outcomes.',options);

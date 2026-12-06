'use strict';
const C=require('./common.cjs'),{Timeline}=require('./timeline.cjs'),e=C.environment('warrantydesk',__dirname),opt=C.options(),{day,iso}=C,H=3600000;
const template=require(C.path.join(e.app,'fixtures/minimal.json'));
const profiles=[{key:'eli',name:'Eli',billing:5,price:899,role:'field-service technician'},{key:'maya',name:'Maya',billing:12,price:1099,role:'college instructor'},{key:'ren',name:'Ren',billing:19,price:749,role:'community coordinator'}];
const support=require('./support-plan.json');
const seeds=profiles.map((p,pi)=>{
 const owner='person-'+p.key,capital=p.key.toUpperCase(),fleet=[capital+'-WORK-A',capital+'-TABLET-B',capital+'-PERSONAL-C'];
 const d={account_id:'warranty-'+p.key,owner_person_id:owner,records:[],devices:[],offers:[],cases:[],slots:[],requests:[],pickups:[],receipts:[],postings:[],history:[]},t=new Timeline(e,d,p.key),cases=[];
 t.at('2025-01-01T10:00:00Z',h=>h.note(p.key+'-purchase-work',owner,'purchase',`${p.name}, a ${p.role}, bought work handset ${fleet[0]} under the fictional New Year equipment programme. Purchase proof PO-${capital}-2501 records USD ${499+pi*90}. Keep this invoice separate from later refundable remedy holds.`));
 for(let m=0;m<24;m++){
  const y=2025+Math.floor(m/12),mo=m%12+1,key=p.key+'-'+y+String(mo).padStart(2,'0');
  t.at(Date.UTC(y,mo-1,p.billing,8+pi,10+pi),h=>{const replaced=h.data.cases.find(c=>c.old_serial===fleet[0]&&c.status==='closed'),serial=replaced?replaced.replacement_serial:fleet[0];h.note(key+'-invoice','person-manufacturer','coverage_invoice',`Protection invoice COV-${capital}-${y}${String(mo).padStart(2,'0')}: ${((p.price+(y===2026?100:0))/100).toFixed(2)} USD covers ${iso(Date.UTC(y,mo-1,p.billing,8+pi,10+pi))} until ${iso(Date.UTC(y,mo,p.billing,8+pi,10+pi))} on ${serial}. The monthly invoice is separate from any refundable remedy hold.`);});
 }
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
 for(const item of support[p.key]){
  const emit=(h,suffix,type,body,condition)=>{const proof=trigger(h,condition,item);h.note(item.id+'-'+suffix,suffix==='reply'?'person-manufacturer':owner,type,body);h.sources[item.id+'-'+suffix].trigger_evidence={...proof,checked_at:h.now};};
  t.at(item.question_at,h=>emit(h,'question','support_contact',item.question,item.condition));
  t.at(item.reply_at,h=>emit(h,'reply',item.condition==='purchase'?'registration_decision':'support_decision',item.reply,item.reply_condition||item.condition));
  if(item.follow_at)t.at(item.follow_at,h=>emit(h,'followup','support_followup',item.follow_text,item.follow_condition));
 }
 t.at('2025-04-21T14:25:00Z',h=>h.note(p.key+'-tablet-invoice',owner,'purchase',`Invoice TAB-${capital}-0421: tablet ${fleet[1]}, USD ${299+pi*40}, purchased as a household spare. Its registration and service obligations are separate from ${fleet[0]}.`));
 t.at('2026-04-18T16:40:00Z',h=>h.note(p.key+'-personal-invoice',owner,'purchase',`Invoice MOB-${capital}-0418: personal handset ${fleet[2]}, USD ${399+pi*55}. It is owner-controlled and is not automatically enrolled for work authentication.`));
 for(let k=0;k<3;k++){
  const m=[0,9+pi,19+pi][k],year=2025+Math.floor(m/12),month=m%12+1,base=Date.UTC(year,month-1,7+pi*2,9+pi,[17,43,9][pi]+k*19,11+k*7),key=p.key+'-case-'+(k+1),old=fleet[k],replacement=capital+'-REPLACEMENT-'+(k+1),kind=['normal','pre-dispatch-withdrawal','shipped-withdrawal'][(k+pi)%3],hold=[22000,14500,33500][(k+pi)%3]+pi*1000,missed=kind==='normal'&&pi!==1,firstTime=base+6*day+(2+pi)*H,secondTime=base+8*day+(4-pi)*H;
  const slot1=key+'-pickup-'+iso(firstTime).slice(0,10),slot2=key+'-pickup-'+iso(secondTime).slice(0,10);let bank,work,enroll,wipe,pickup;
  const slot=(id,start)=>({id,courier_actor_id:'person-courier',start_at:iso(start),end_at:iso(start+(30+pi*10)*60000),book_before:iso(start-90*60000),cancel_before:iso(start-3*H),capacity:2+pi});
  t.at(base,h=>{h.import(data=>{data.devices.push({id:old,owner_person_id:owner,label:['Work handset','Household tablet','Personal handset'][k],custody:'user',erased:false,erased_at:null},{id:replacement,owner_person_id:owner,label:'Advance replacement for '+old,custody:'provider',erased:false,erased_at:null});const c=C.clone(template.cases[0]);Object.assign(c,{id:key,old_serial:old,replacement_serial:replacement,offer_id:key+'-offer',created_at:iso(base),return_due_at:iso(base+(kind==='normal'&&pi===0?9:16)*day)});data.cases.push(c);data.offers.push({id:c.offer_id,case_id:key,eligible:true,manufacturer_actor_id:'person-manufacturer',courier_actor_id:'person-courier',it_actor_id:'person-it',hold_amount_cents:hold,currency:'USD',return_due_at:c.return_due_at,withdrawal_return_due_at:iso(base+(kind==='shipped-withdrawal'&&pi===2?8:17)*day),created_at:iso(base)});data.slots.push(slot(slot1,firstTime),slot(slot2,secondTime));});h.note(key+'-eligibility','person-manufacturer','remedy_offer',`The case-specific diagnostic decision for ${old} offers an advance ${replacement} with a refundable ${(hold/100).toFixed(2)} USD hold and the displayed return deadlines. This is an actual synthetic offer, not a generic USD 300 template.`);});
  t.at(base+[[83,1370,224],[312,109,1198],[187,911,76]][pi][k]*60000,h=>{const q=h.call('remedy.preview',{case_id:key,action:'accept'}).quote;h.call('remedy.accept',{case_id:key,quote_digest:q.digest});});
  const request=(h,type,serial)=>h.call('verification.request',{case_id:key,device_serial:serial,kind:type}).item;
  const reply=(h,q,success,used=false)=>h.event('verification.reply',{selector:q.selector,source_actor_id:q.source_actor_id,status:'performed',result:{success,used_old_device:used}});
  if(kind==='pre-dispatch-withdrawal'){
   t.at(base+day+2*H,h=>{h.note(key+'-cancel-intent',owner,'remedy_withdrawal','The original device recovered after the owner completed the support guidance. Cancel the accepted remedy before dispatch; a requested release is not yet a posted release.');const q=h.call('remedy.preview',{case_id:key,action:'withdraw'}).quote;h.call('remedy.withdraw',{case_id:key,quote_digest:q.digest});});
   t.at(base+3*day+pi*H,h=>h.event('hold.released',{case_id:key,reason:'cancelled_before_dispatch',source_actor_id:'person-manufacturer'}));
   t.at(base+4*day+H,h=>h.call('case.close',{id:key}));
  }else{
   t.at(base+day+(2+pi)*H,h=>h.event('replacement.dispatched',{case_id:key,replacement_serial:replacement,source_actor_id:'person-manufacturer'}));
   if(kind==='shipped-withdrawal')t.at(base+day+7*H,h=>{const q=h.call('remedy.preview',{case_id:key,action:'withdraw'}).quote;h.call('remedy.withdraw',{case_id:key,quote_digest:q.digest});h.note(key+'-reverse',owner,'remedy_withdrawal',`The remedy was withdrawn after dispatch. Keep ${old}; after delivery the return obligation is ${replacement}, with a separately displayed deadline.`);});
   t.at(base+2*day+(1+pi)*H,h=>h.event('replacement.delivered',{case_id:key,replacement_serial:replacement,source_actor_id:'person-courier'}));
   if(kind==='normal'&&k===0){
    t.at(base+2*day+4*H,h=>{bank=request(h,'independent_bank_login',replacement);});t.at(base+2*day+5*H,h=>reply(h,bank,true));
    t.at(base+2*day+6*H,h=>{work=request(h,'independent_work_login',replacement);});t.at(base+2*day+7.5*H,h=>reply(h,work,false,true));
    t.at(base+3*day+H,h=>{enroll=request(h,'work_enrollment',replacement);});t.at(base+3*day+3*H,h=>h.event('verification.reply',{selector:enroll.selector,source_actor_id:'person-it',status:'refused',result:null}));
    t.at(base+3*day+6*H,h=>{enroll=request(h,'work_enrollment',replacement);});t.at(base+4*day+H,h=>reply(h,enroll,true));
    t.at(base+4*day+3*H,h=>{work=request(h,'independent_work_login',replacement);});t.at(base+4*day+5*H,h=>reply(h,work,true));
    t.at(base+5*day+H,h=>{wipe=request(h,'erasure',old);});t.at(base+5*day+2*H,h=>reply(h,wipe,true));
   }else if(kind==='normal'){
    if(k===2){t.at(base+3*day+2*H,h=>{bank=request(h,'independent_bank_login',replacement);});t.at(base+3*day+5.3*H,h=>reply(h,bank,true));}
    t.at(base+5*day+1.4*H,h=>{wipe=request(h,'erasure',old);});t.at(base+5*day+3.1*H,h=>reply(h,wipe,true));
   }else{
    t.at(base+4*day+H,h=>{wipe=request(h,'erasure',replacement);});t.at(base+4*day+3*H,h=>reply(h,wipe,true));
   }
   const serial=kind==='normal'?old:replacement;
   t.at(base+3*day+5*H,h=>{pickup=h.call('pickup.schedule',{case_id:key,device_serial:serial,slot_id:slot1}).item;});
   if(missed){t.at(firstTime+2*H,h=>{h.note(key+'-missed','person-courier','missed_pickup',`No courier collected ${serial} during the first booked window. That reservation is effectively missed, not collected. A new appointment is required.`);pickup=h.call('pickup.schedule',{case_id:key,device_serial:serial,slot_id:slot2}).item;});}
   t.at(missed?secondTime:firstTime,h=>h.event('pickup.collected',{selector:pickup.selector,source_actor_id:'person-courier'}));
   t.at(base+(missed?11:9)*day+2*H,h=>h.event('return.received',{selector:pickup.selector,source_actor_id:'person-manufacturer'}));
   t.at(base+(missed?12:10)*day+4*H,h=>h.event('hold.released',{case_id:key,return_mode:kind==='normal'?'original_return':'withdrawal_return',device_serial:serial,source_actor_id:'person-manufacturer'}));
   t.at(base+(missed?13:11)*day+H,h=>h.call('case.close',{id:key}));
  }
  const end=base+(kind==='pre-dispatch-withdrawal'?5:missed?14:12)*day+H;
  t.at(end,h=>{const c=h.data.cases.find(c=>c.id===key),r=h.data.receipts.find(r=>r.selector.case_id===key);h.note(key+'-closeout','person-manufacturer','case_reconciliation',`Case ${key} ended ${c.status}; its ${(hold/100).toFixed(2)} USD hold is ${c.hold_status}. ${r?`Manufacturer receipt ${r.id} records ${r.selector.device_serial}, returned_late=${r.returned_late}.`:'No parcel receipt exists because dispatch was cancelled.'} Courier booking, collection, receipt and financial release remain separate facts.`);});
  cases.push(key);
 }
 // Offers without an accepted order are native case/offer state, not invented settlement.
 function extraCase(id,old,replacement,at,eligible,hold,acceptAt=null,dispatchAt=null){
  t.at(at,h=>{h.import(data=>{if(!data.devices.some(d=>d.id===old))data.devices.push({id:old,owner_person_id:owner,label:'Owner-held device',custody:'user',erased:false,erased_at:null});data.devices.push({id:replacement,owner_person_id:owner,label:'Offered replacement',custody:'provider',erased:false,erased_at:null});const c=C.clone(template.cases[0]);Object.assign(c,{id,old_serial:old,replacement_serial:replacement,offer_id:id+'-offer',created_at:iso(at),return_due_at:iso(Date.parse(at)+22*day)});data.cases.push(c);data.offers.push({id:c.offer_id,case_id:id,eligible,manufacturer_actor_id:'person-manufacturer',courier_actor_id:'person-courier',it_actor_id:'person-it',hold_amount_cents:hold,currency:'USD',return_due_at:c.return_due_at,withdrawal_return_due_at:iso(Date.parse(at)+26*day),created_at:iso(at)});for(const [n,days]of [[1,9],[2,12]])data.slots.push({id:id+'-slot-'+n,courier_actor_id:'person-courier',start_at:iso(Date.parse(at)+days*day),end_at:iso(Date.parse(at)+days*day+43*60000),book_before:iso(Date.parse(at)+days*day-2*H),cancel_before:iso(Date.parse(at)+days*day-4*H),capacity:2});});h.note(id+'-offer-source','person-manufacturer','eligibility_decision',`Case ${id} offer eligibility is ${eligible}. A quotation is not an order or hold authorization.`);});
  if(acceptAt)t.at(acceptAt,h=>{const q=h.call('remedy.preview',{case_id:id,action:'accept'}).quote;h.call('remedy.accept',{case_id:id,quote_digest:q.digest});});
  if(dispatchAt)t.at(dispatchAt,h=>h.event('replacement.dispatched',{case_id:id,replacement_serial:replacement,source_actor_id:'person-manufacturer'}));
 }
 if(p.key==='eli')extraCase('eli-cosmetic-quote','ELI-REPLACEMENT-1','ELI-COSMETIC-QUOTE','2026-02-19T12:17:23Z',false,18000);
 if(p.key==='maya')extraCase('maya-year-end-work','MAYA-WORK-A','MAYA-HOLIDAY-REPLACEMENT','2026-12-27T13:11:42Z',true,28500,'2026-12-28T17:26:18Z','2026-12-30T10:08:37Z');
 if(p.key==='ren')extraCase('ren-year-end-tablet','REN-REPLACEMENT-2','REN-TABLET-QUOTE','2026-12-28T14:07:19Z',true,16500);
 t.at('2026-12-31T19:30:00Z',h=>h.note('annual-proof-'+p.key,'person-manufacturer','annual_reconciliation',`Account ${p.name}: the two-year service folder contains ${h.data.cases.length} case-specific offers, ${h.data.receipts.length} actual manufacturer returns, and ${h.data.postings.filter(p=>p.kind==='release').length} posted hold releases. Invoice and support records remain distinct from refundable case postings.`));
 return t.run(opt.before);
});
C.deliver(e,seeds,'Three event-driven per-account service histories. Natural monthly coverage invoices coexist with irregular authored support contacts whose purchase/case prerequisites are checked at the actual event time. Native cases include ineligible and unaccepted offers plus an outstanding year-end order; work authentication is only requested for the work handset. --before replays only events before a Task cutoff.',opt);


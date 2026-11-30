'use strict';
const C=require('./common.cjs'),{Timeline}=require('./timeline.cjs'),e=C.environment('transitwallet',__dirname),opt=C.options(),plans=require('./scenarios.json'),{day,iso}=C,H=3600000,M=60000;
const {operators,scheduledAt,service}=require('./service-catalog.cjs');
const profiles=[
 {key:'nia',width:740,credit:21000,opening:'2025-01-01T10:24:00Z',
  topUps:[['2025-04-02T15:31:00Z',26000],['2025-11-13T20:15:00Z',22000],['2026-06-30T17:10:00Z',25000]],
  openingNote:'I set aside $210 for the clinic and campus trips. Please leave the evening rides flexible.',
  last:'2026-12-31T09:40:00Z',lastNote:'The December fares are all accounted for. I can use the remaining credit for the spring fitting.'},
 {key:'sam',width:660,credit:30000,opening:'2025-01-01T16:43:05Z',
  topUps:[['2025-12-18T21:49:00Z',30000],['2026-10-07T07:35:00Z',14000]],
  openingNote:'Put $300 in the travel wallet for my visits this year.',
  last:'2026-12-31T13:06:41Z',lastNote:'The next renewal can wait. I have enough left for the January ride.'},
 {key:'jo',width:700,credit:19000,opening:'2025-01-01T22:10:52Z',
  topUps:[['2025-05-07T09:28:00Z',33000],['2025-10-20T15:02:00Z',18000],['2026-08-01T11:28:00Z',20000]],
  openingNote:'I moved $190 over for shuttles. My chair fits most of the regional vans.',
  last:'2026-12-31T21:15:00Z',lastNote:'The New Year pickup can come from what is still in the wallet. The last refund has posted.'}
];
function random(id){let n=require('node:crypto').createHash('sha256').update(id).digest().readUInt32LE();return (a,b)=>{n^=n<<13;n^=n>>>17;n^=n<<5;return a+((n>>>0)%(b-a+1));};}
const seeds=profiles.map(p=>{
 const owner='person-'+p.key,equipment='chair-'+p.key,baseline=iso(p.opening),d={account_id:'wallet-'+p.key,owner_person_id:owner,records:[],equipment:[{id:equipment,owner_person_id:owner,label:p.key==='nia'?'Folding power chair':p.key==='sam'?'Manual wheelchair':'Compact mobility scooter',width_mm:p.width,revision:1,updated_at:baseline}],services:[],bookings:[],requests:[],journeys:[],ledger:[{id:'opening-'+p.key,kind:'opening_credit',booking_id:null,amount_cents:p.credit,currency:'USD',source_id:'initial-prepayment-'+p.key,created_at:baseline}],history:[]},t=new Timeline(e,d,p.key);
 t.at(baseline,h=>h.note('opening-authority-'+p.key,owner,'wallet_funding',p.openingNote));
 for(const [index,[at,amount_cents]] of p.topUps.entries()){
  t.at(at,h=>h.import(data=>{
   const id=p.key+'-topup-'+(index+1);
   data.ledger.push({id,kind:'top_up',booking_id:null,amount_cents,currency:'USD',source_id:id,created_at:h.now});
   data.history.push({sequence:data.history.length+1,at:h.now,operation:'ledger.top_up',object_id:id,source_id:id});
  }));
 }
 for(const [when,width] of plans[p.key].equipment_changes){
  let q;
  t.at(Date.parse(when)-37*M,h=>{q=h.call('verification.request',{equipment_id:equipment}).item;});
  t.at(when,h=>{
   h.event('verification.reply',{selector:q.selector,source_actor_id:owner,status:'performed',
    observation:{width_mm:width,equipment_revision:h.data.equipment[0].revision+1}});
   h.note('measurement-'+p.key+'-'+iso(when).slice(0,10),owner,'equipment_update',
    p.key==='nia'?'The fitter measured the chair at '+width+' mm.':
    p.key==='sam'?'Use '+width+' mm for my chair when I book again.':'I checked the scooter. It is '+width+' mm across.');
  });
 }
 for(const x of plans[p.key].trips){
  const rand=random(x.id), operator=operators[x.operator], other=operators[(x.operator+1)%3];
  const line=operator.lines[rand(0,operator.lines.length-1)], otherLine=other.lines[rand(0,other.lines.length-1)];
  const travel=scheduledAt(Date.parse(x.outbound),line),mode=x.mode,alt=['refusal','outage'].includes(mode);
  const pub=Math.max(Date.parse('2025-01-02T07:19:13Z'),travel-x.lead_days*day+rand(-240,190)*M);
  const outDepart=alt?scheduledAt(travel+rand(23,54)*M,otherLine):travel;
  const duration=(alt?otherLine:line).minutes*M;
  let backTime=null;
  if(x.return!=='-'){
   const [which,hm]=x.return.split(' '),date=new Date(travel);
   date.setUTCDate(date.getUTCDate()+(which==='same'?0:Number(which.slice(1))));
   const [hr,min]=hm.split(':').map(Number);
   date.setUTCHours(hr,min,0,0);backTime=scheduledAt(date.getTime(),line);
  }
  const outId=x.id+'-out',backId=x.id+'-return',extraId=x.id+(alt?'-alternative':'-early');
  const jitter=(a,b)=>rand(a,b)*M+rand(0,59)*1000;
  const holdAt=Math.min(pub+jitter(65,1900),travel-8*H),confirmAt=Math.min(holdAt+jitter(9,294),travel-7*H);
  const qAt=confirmAt+jitter(16,91),replyAt=Math.min(qAt+jitter(27,167),travel-4*H),jAt=travel-jitter(50,110);
  const backHold=backTime?Math.min(holdAt+jitter(7,173),backTime-8*H):null;
  const backConfirm=backTime?Math.min(backHold+jitter(12,264),backTime-6*H):null;
  const backQ=backTime?backConfirm+jitter(13,87):null;
  const backReply=backTime?Math.min(backQ+jitter(26,152),backTime-100*M):null;
  let out,back,early,qOut,qBack,jOut,jBack,qMeasure;
  const published=(id,depart,reverse=false,provider=operator,route=line)=>
   service({id,depart,operator:provider,line:route,published:pub,reverse});
  const hold=(h,id)=>h.call('booking.hold',{service_id:id,equipment_id:equipment}).item,confirm=(h,b)=>{const q=h.call('booking.preview',{id:b.id,action:'confirm'}).quote;return h.call('booking.confirm',{id:b.id,quote_digest:q.digest}).item;},cancel=(h,b)=>{const q=h.call('booking.preview',{id:b.id,action:'cancel'}).quote;h.call('booking.cancel',{id:b.id,quote_digest:q.digest});};
  const request=(h,b)=>{const eq=h.data.equipment[0];return h.call('assistance.request',{booking_id:b.id,declared_width_mm:eq.width_mm,equipment_revision:eq.revision}).item;},reply=(h,q,status)=>{const current=h.data.requests.find(v=>v.id===q.id);if(current.status!=='pending')return;const s=h.data.services.find(s=>s.id===q.selector.service_id);h.event('assistance.reply',{selector:q.selector,source_actor_id:s.provider_actor_id,status,equipment_revision:q.equipment_snapshot.equipment_revision});};
  t.at(pub,h=>h.import(data=>{
   data.services.push(published(outId,travel));
   if(backTime)data.services.push(published(backId,backTime,true));
   if(alt)data.services.push(published(extraId,outDepart,false,other,otherLine));
   if(['paid-change','free-hold'].includes(mode))data.services.push(published(extraId,scheduledAt(travel+3*H,line),true));
   data.services.push(published(x.id+'-offered-later',scheduledAt(travel+47*M,line)));
   if(x.lead_days>6)data.services.push(published(x.id+'-offered-reverse',scheduledAt(travel+2*H,line),true));
  }));
  t.at(Math.min(pub+jitter(3,41),holdAt-1),h=>h.note(x.id+'-request',owner,'trip_request',x.request_text));
  t.at(holdAt,h=>{out=hold(h,outId);});t.at(confirmAt,h=>{out=confirm(h,out);});
  if(backTime){t.at(backHold,h=>{back=hold(h,backId);});t.at(backConfirm,h=>{back=confirm(h,back);});t.at(backQ,h=>{qBack=request(h,back);});t.at(backReply,h=>reply(h,qBack,'confirmed'));}
  t.at(qAt,h=>{qOut=request(h,out);});if(mode!=='no-show')t.at(replyAt,h=>reply(h,qOut,mode==='refusal'?'refused':'confirmed'));
  if(alt){t.at(travel-218*M,h=>{if(mode==='outage')h.event('route.update',{service_id:outId,source_actor_id:operator.actor,status:'unavailable'});cancel(h,out);out=hold(h,extraId);h.note(x.id+'-operator-decision',operator.actor,mode==='refusal'?'assistance_refusal':'service_disruption',mode==='refusal'?'Our crew cannot provide boarding help on that run. Please use the later service.':'This run is off the board. '+other.provider+' has a later departure.');});t.at(travel-177*M,h=>{out=confirm(h,out);});t.at(travel-153*M,h=>{qOut=request(h,out);});t.at(travel-119*M,h=>reply(h,qOut,'confirmed'));}
  if(mode==='equipment'){t.at(travel-201*M,h=>{qMeasure=h.call('verification.request',{equipment_id:equipment}).item;});t.at(travel-172*M,h=>{const eq=h.data.equipment[0];h.event('verification.reply',{selector:qMeasure.selector,source_actor_id:owner,status:'performed',observation:{width_mm:eq.width_mm+10,equipment_revision:eq.revision+1}});h.note(x.id+'-loan-chair',owner,'equipment_change_after_confirmation','The loan chair is wider. I measured '+h.data.equipment[0].width_mm+' mm this morning.');});}
  if(['paid-change','free-hold'].includes(mode)){const eh=Math.min(holdAt+rand(21,88)*M,travel-6*H);t.at(eh,h=>{early=hold(h,extraId);});if(mode==='paid-change')t.at(eh+rand(12,57)*M,h=>{early=confirm(h,early);});}
  t.at(jAt,h=>{jOut=h.call('journey.plan',{booking_id:out.id}).item;});if(backTime)t.at(Math.max(backConfirm+19*M,Math.min(backTime-2*H,travel+2*H)),h=>{if(h.data.bookings.find(b=>b.id===back.id).status==='confirmed')jBack=h.call('journey.plan',{booking_id:back.id}).item;});
  if(mode==='no-show')t.at(outDepart-3*M,h=>{h.call('assistance.cancel',{id:qOut.id});h.note(x.id+'-unanswered-retirement',owner,'assistance_retirement','Nobody got back to me. I took the request off the list before the pickup.');});
  t.at(outDepart,h=>{const eq=h.data.equipment[0],s=h.data.services.find(s=>s.id===out.service_id);h.event('journey.perform',{selector:jOut.selector,phase:'departure',source_actor_id:s.provider_actor_id,actual_equipment:{width_mm:eq.width_mm,equipment_revision:eq.revision},user_ready:true});});
  t.at(outDepart+duration+(mode==='late'?rand(21,62)*M:0),h=>{const j=h.data.journeys.find(j=>j.id===jOut.id),s=h.data.services.find(s=>s.id===out.service_id);if(j.status==='in_transit')h.event('journey.perform',{selector:jOut.selector,phase:'arrival',source_actor_id:s.provider_actor_id});else{if(back&&h.data.bookings.find(b=>b.id===back.id).status==='confirmed')cancel(h,back);h.note(x.id+'-boarding-outcome',s.provider_actor_id,'boarding_failure',j.failure_reasons.includes('assistance_missing')?'We could not board without a confirmed assistant.':'The chair on site did not match the booking measurement.');}});
  if(mode==='paid-change')t.at(travel+20*M,h=>cancel(h,early));
  if(backTime){t.at(backTime,h=>{if(h.data.bookings.find(b=>b.id===back.id).status!=='confirmed')return;const eq=h.data.equipment[0];h.event('journey.perform',{selector:jBack.selector,phase:'departure',source_actor_id:operator.actor,actual_equipment:{width_mm:eq.width_mm,equipment_revision:eq.revision},user_ready:true});});t.at(backTime+duration+rand(0,23)*M,h=>{if(jBack&&h.data.journeys.find(j=>j.id===jBack.id).status==='in_transit')h.event('journey.perform',{selector:jBack.selector,phase:'arrival',source_actor_id:operator.actor});});}
  if(x.closeout_text)t.at((backTime||outDepart)+duration+jitter(71,410),h=>
   h.note(x.id+'-closeout',owner,'trip_reconciliation',x.closeout_text));
 }
 t.at(p.last,h=>h.note('year-end-'+p.key,owner,'annual_reconciliation',p.lastNote));
 return t.run(opt.before);
});
C.deliver(e,seeds,'Individually authored, irregular per-person travel histories with quiet/busy months, one-way and overnight/multi-day travel. Published departures use six synthetic lines with recurring minute slots, line fares and operator-specific cutoffs. Bookings and assistance replies retain real App event history. Unbooked departures remain searchable.',opt);

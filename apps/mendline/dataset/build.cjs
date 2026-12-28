'use strict';
// Deterministic synthetic history, not scraped customer activity or model results.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {handleTool,applyEvent,validateSeed}=require('../plugin.cjs');
const {compile}=require('../../../runtime/contracts/schema-validator.cjs');
const valid=compile(require('../schemas/seed.schema.json'),path.resolve(__dirname,'../schemas'));
const requests=require('./requests.json');
const {createClock,nextOpen}=require('./service-clock.cjs');
const textileSpecs=require('./textile-specs.json');
const authoredSchedules=require('./history-schedules.json').profiles;
const authoredBriefs=require('./history-briefs.json').profiles;
const schedules=require('./history-cases.json').profiles;
const profiles=[
 {id:'ruth',name:'Ruth Bell',age:68,occupation:'Retired transit mechanic',annual_income_usd:43000,
  context:'Keeps work-shirt originals in a porch quilt; prefers invisible repairs on interview clothing. Item-specific memories outrank a general preference for neatness.',
  items:['Work-shirt quilt','Interview jacket','Porch cushion','Denim work vest','Wool scarf','Canvas shopping tote','Kitchen apron','Raincoat','Cotton blanket','Reading pillow','Garden trousers','Flannel overshirt']},
 {id:'devin',name:'Devin Brooks',age:22,occupation:'Culinary student with part-time kitchen shifts',annual_income_usd:19000,
  context:'Needs compliant uniforms for paid shifts and has a small wardrobe. Appearance rules apply to uniforms; off-duty clothes can have visible mends. Bus schedules constrain collection.',
  items:['White chef coat','Black kitchen trousers','Training apron','Nonuniform hoodie','Canvas book bag','Winter gloves','Interview shirt','Weekend jeans','Kitchen towel set','Dorm blanket','Rain shell','Work cap']},
 {id:'cam',name:'Cam Rivera',age:41,occupation:'Independent event producer',annual_income_usd:125000,
  context:'May arrange pickup for rental textiles without owning them. Rental stock cannot be discarded. Personally owned blankets have different consent and scheduling needs.',
  items:['Rented stage drape','Personal travel blanket','Event tool tote','Rented table runner','Winter coat','Home cushion','Rented chair cover','Camping quilt','Canvas apron','Rented backdrop','Linen shirt','Picnic cloth']},
 {id:'lee',name:'Lee Park',age:56,occupation:'Public-school librarian',annual_income_usd:62000,
  context:'Older jacket measurements are historical, not instructions for every item. Current notes reject tight cuffs. Workwear durability and personal gifts call for different treatments.',
  items:['Reading-room cardigan','Book cart tote','Current-fit jacket','Gifted patchwork blanket','Library apron','Winter scarf','Older fitted jacket','Linen trousers','Display cloth','Desk cushion','Rain jacket','Weekend overshirt']}
];
function build(profile){
 const person='person-'+profile.id,account='mendline-'+profile.id;
 const specs=textileSpecs[profile.id],schedule=schedules[profile.id];
 const briefs=authoredBriefs[profile.id];
 assert.equal(briefs.length,authoredSchedules[profile.id].length,'Every historical visit needs an authored request');
 assert.equal(new Set(briefs.map(b=>b.brief)).size,briefs.length,'Historical requests must have distinct text');
 for(const key of ['cancel','decline','carrier','hold','replace','claims']){assert.ok(Array.isArray(schedule[key]));assert.equal(new Set(schedule[key]).size,schedule[key].length);assert.ok(schedule[key].every(n=>Number.isInteger(n)&&n>=0&&n<30));}
 const special=['partial','reassess','refund','recover','missing'].map(k=>schedule[k]).filter(n=>n!==null);
 assert.ok(special.every(n=>Number.isInteger(n)&&n>=0&&n<30));assert.equal(new Set(special).size,special.length);
 const cancelled=[...schedule.cancel,...schedule.decline];assert.equal(new Set(cancelled).size,cancelled.length);
 assert.ok([...special,...schedule.hold,...schedule.replace,...schedule.claims].every(n=>!cancelled.includes(n)),'Cancelled visits cannot also promise later work');
 assert.ok(!schedule.hold.some(n=>n===schedule.partial||n===schedule.reassess),'Explicit partial/reassessment visits have their own pause sequence');
 const visits=authoredSchedules[profile.id];
 assert.ok(schedule.missing===null||!visits.slice(schedule.missing+1).some(v=>v.item_id===visits[schedule.missing].item_id),'Unresolved material cannot be reused in a later visit');

 const binding={people:[{person_id:person,name:profile.name}],accounts:[{app_id:'mendline',account_id:account,owner_person_id:person}],objects:{mendline:[]}};
 let data={account_id:account,owner_person_id:person,items:profile.items.map((name,k)=>({id:`${profile.id}-item-${k+1}`,name,service_episode:'initial',owner_kind:profile.id==='cam'&&k%3===0?'organization':'person',owner_ref:profile.id==='cam'&&k%3===0?'rental-cooperative':person,custody:'household',parts:[{id:`${profile.id}-part-${k+1}`,origin:'original',state:'attached',description:`Original ${specs[k].primary} of ${name.toLowerCase()}`}]})),jobs:[],assessment_specs:[],resolution_specs:[]};
 assert.ok(schedule.replace.every(n=>data.items.find(i=>i.id===visits[n].item_id)?.owner_kind==='person'),'Rental stock cannot use the personal replacement branch');
 binding.objects.mendline=data.items.map(i=>i.id);
 for(const [k,i] of data.items.entries())i.parts.push({id:i.id+'-secondary',origin:'original',state:'attached',description:'Original '+specs[k].secondary+' of '+i.name.toLowerCase()});
 data.refund_specs=[];
 let seq=0;const visitedItems=new Set();
 for(let n=0;n<30;n++){
  const visit=authoredSchedules[profile.id][n],base=Date.parse(visit.intake_at);
  const date=new Date(base),month=date.getUTCFullYear()*12+date.getUTCMonth()-2025*12;
  const serviceClock=createClock(base,visit.phase_days,visit.same_phase_gap_minutes);
  const iso=(_base,days=0)=>serviceClock.planned(days);
  const clock=days=>serviceClock.next(days);
  const window=(startDay,endDay)=>{const start=iso(base,startDay);return {start,end:new Date(nextOpen(Math.max(Date.parse(iso(base,endDay)),Date.parse(start)+4*3600000))).toISOString()};};
  const itemIndex=data.items.findIndex(item=>item.id===visit.item_id);
  assert.ok(itemIndex>=0,'Scheduled textile must belong to the household');
  const i=data.items[itemIndex],episode=`${profile.id}-${2025+Math.floor(month/12)}-${String(month%12+1).padStart(2,'0')}-${n+1}`;i.service_episode=episode;
  const ctx={binding,virtual_now:iso(base)};
  const call=(name,args,days=0)=>{ctx.virtual_now=clock(days);const out=handleTool(ctx,data,'mendline.'+name,args);data=out.data;return out.result;};
  const event=(operation,payload={},days=0)=>{ctx.virtual_now=clock(days);data=applyEvent(ctx,data,{event_id:`history-${++seq}`,operation,at:ctx.virtual_now,payload:{item_id:i.id,service_episode:episode,...payload}});};
  const part=i.parts.find(p=>p.state==='attached'),specId=episode+'-assessment';
  const textile=specs[itemIndex],price=textile.preserve_cents;
  assert.ok(typeof textile.replacement_method==='string'&&textile.replacement_method.trim(),'Replacement offer needs an authored textile-specific method');
  assert.ok(typeof textile.replacement_label==='string'&&textile.replacement_label.trim(),'Replacement offer needs an authored work description');
  const preserveMethod=visitedItems.has(i.id)?'follow-up-'+textile.method:textile.method;visitedItems.add(i.id);
  data.assessment_specs.push({id:specId,item_id:i.id,service_episode:episode,expires_at:iso(base,7),offers:[
   {method:preserveMethod,part_action:'preserve',part_ids:[part.id],costs:[{label:textile.primary+' conservation labor',amount_cents:price}],completion_window:{start:iso(base,2).slice(0,10),end:iso(base,3).slice(0,10)},dispositions:['hold','return']},
   {method:textile.replacement_method,part_action:'replace',part_ids:[part.id],costs:[{label:textile.replacement_label,amount_cents:textile.replace_cents}],completion_window:{start:iso(base,2).slice(0,10),end:iso(base,3).slice(0,10)},dispositions:['hold','return',...(i.owner_kind==='person'?['discard']:[])]}
  ]});
  if(i.owner_kind==='organization')data.assessment_specs.at(-1).offers.splice(1);
  if(itemIndex===4||itemIndex===9){const alternative=structuredClone(data.assessment_specs.at(-1).offers[0]);alternative.method='visible-support-patch';alternative.costs=[{label:'Visible reinforcing patch and labor',amount_cents:price+1700}];data.assessment_specs.at(-1).offers.push(alternative);}
  for(const offer of data.assessment_specs.at(-1).offers){
   offer.preparation_fee_cents=500;offer.cancellation_fee_cents=750;
   if(n===schedule.partial)offer.part_ids=i.parts.filter(p=>p.state==='attached').map(p=>p.id);
   const total=offer.costs.reduce((sum,c)=>sum+c.amount_cents,0)-500;
   offer.part_costs=offer.part_ids.map((id,index)=>({part_id:id,amount_cents:index===0?total-(offer.part_ids.length-1)*500:500}));
  }
  assert.equal(briefs[n].item_id,i.id,'Authored request must match the scheduled textile');
  assert.ok(typeof briefs[n].brief==='string'&&briefs[n].brief.trim().length>0);
  const job=call('intake.create',{item_id:i.id,brief:briefs[n].brief}).job;
  if(schedule.carrier.includes(n))event('custody.collect');
  event('custody.receive');event('assessment.issue',{assessment_spec_id:specId});
  let j=data.jobs.find(j=>j.id===job.id);
  if(schedule.cancel.includes(n)){call('ticket.cancel',{job_id:j.id});}
  else if(schedule.decline.includes(n)){call('quote.decline',{job_id:j.id,quote_id:j.quotes[0].id});call('ticket.cancel',{job_id:j.id});}
  else{
   const replacement=schedule.replace.includes(n)&&i.owner_kind==='person';const q=j.quotes[replacement?1:0];
   call('quote.accept',{job_id:j.id,quote_id:q.id,disposition:'return'});
   call('ticket.approve',{job_id:j.id,ticket_revision:1});event('production.start',{},1);
   if(schedule.hold.includes(n)){call('ticket.hold',{job_id:j.id,ticket_revision:1},1);call('ticket.approve',{job_id:j.id,ticket_revision:2},2);}
   if([schedule.partial,schedule.reassess].includes(n))event('production.prepare',{},1.25);
   if(n===schedule.partial){event('production.treat',{part_ids:[part.id]},1.5);call('ticket.cancel',{job_id:j.id,ticket_revision:j.ticket.revision},2);}
   else{
    if(n===schedule.reassess){
     const revised=structuredClone(data.assessment_specs.at(-1));revised.id=episode+'-remaining';revised.remaining_work=true;revised.offers=[revised.offers[0]];data.assessment_specs.push(revised);
     event('assessment.revise',{assessment_spec_id:revised.id},1.5);call('quote.accept',{job_id:j.id,quote_id:j.quotes.at(-1).id,disposition:'return'},1.6);call('ticket.approve',{job_id:j.id,ticket_revision:j.ticket.revision},1.65);event('production.start',{},1.7);
    }
    event('production.complete',{},2);
   }
   if(schedule.claims.includes(n)||[schedule.recover,schedule.missing].includes(n)){
    data.resolution_specs.push({id:episode+'-resolve',item_id:i.id,service_episode:episode,action:'verify_original_return'});
    call('case.open',{job_id:j.id,part_ids:[part.id],description:'Confirm that the identified original comes home with this repair.'},2);
   }
  }
  call('return.book',{job_id:j.id,address:({ruth:'48 Alder Row, Apt 2, Fictional Ward, NY 00000',devin:'215 College Walk, Room 304, Fictional Ward, NY 00000',cam:'70 Foundry Lane, Studio 6, Fictional Ward, NY 00000',lee:'9 Juniper Court, Fictional Ward, NY 00000'})[profile.id],window:window(4,5)},3);
  event('carrier.collect',{},4);event('carrier.deliver',[schedule.recover,schedule.missing].includes(n)?{missing_part_ids:[part.id]}:{},5);
  for(const o of j.obligations||[])event('charge.settle',{obligation_kind:o.kind,assessment_spec_id:j.quotes.find(q=>q.id===o.quote_id).assessment_spec_id},6);
  if(n===schedule.refund){
   const refundId=episode+'-credit';data.refund_specs.push({id:refundId,item_id:i.id,service_episode:episode,charge_kind:'repair_invoice',amount_cents:500,reason:'Synthetic service credit after rescheduling'});
   event('refund.authorize',{refund_spec_id:refundId},6);event('refund.settle',{obligation_kind:'repair_refund',refund_spec_id:refundId},6);
  }
  if(j.cases?.length){
   const c=j.cases[0];
   const recover=day=>{event('material.locate',{part_ids:[part.id]},day);call('case.return.book',{job_id:j.id,case_id:c.id,case_revision:c.revision,address:j.returns[0].address,window:window(day+1,day+2)},day);event('recovery.collect',{},day+1);event('recovery.deliver',{},day+2);};
   if(n===schedule.recover)recover(6);
   event('case.resolve',{resolution_spec_id:episode+'-resolve'},n===schedule.recover?8:6);
   if(n!==schedule.missing){
    call('case.close',{job_id:j.id,case_id:c.id,case_revision:c.revision},n===schedule.recover?8:6);
    if(n===schedule.recover){call('case.open',{job_id:j.id,case_id:c.id,case_revision:c.revision,part_ids:[part.id],description:'The return scan did not settle the missing-original concern; verify the identified piece again.'},9);event('material.missing',{part_ids:[part.id]},9);recover(9);event('case.resolve',{resolution_spec_id:episode+'-resolve'},11);call('case.close',{job_id:j.id,case_id:c.id,case_revision:c.revision},11);}
   }
  }
  if(j.status!=='cancelled'&&n!==schedule.missing)call('job.close',{job_id:j.id},n===schedule.recover?11:6);
  // Imported history is not an instruction to resend every old service notice.
  // Mail history is a separate task/App dataset, not fabricated delivery receipts.
  j.notifications=[];
 }
 require('./current-visits.cjs').openVisits(data);
 const mediaFile=path.join(__dirname,'partitions',profile.id,'media.json');
 if(fs.existsSync(mediaFile)){const media=JSON.parse(fs.readFileSync(mediaFile));for(const i of data.items)i.attachments=media.attachments_by_item[i.id]||[];}
 if(!valid(data))throw Error('Generated seed fails schema: '+profile.id);
 validateSeed({binding},data);
 return {data,binding};
}
function main(){
 const output=path.join(__dirname,'partitions');fs.mkdirSync(output,{recursive:true});const summary={synthetic:true,range:['2025-01-01','2026-12-31'],profiles:[],totals:{items:0,jobs:0,linked_records:0},monthly_jobs:{}};
 for(const profile of profiles){const {data,binding}=build(profile);const folder=path.join(output,profile.id);fs.mkdirSync(folder,{recursive:true});
  for(const [file,value]of [['seed.json',data],['binding.json',binding],['persona.json',{...profile,request_notes:requests[profile.id]}]])fs.writeFileSync(path.join(folder,file),JSON.stringify(value,null,2)+'\n');
  const counts={items:data.items.length,jobs:data.jobs.length,parts:data.items.reduce((s,i)=>s+i.parts.length,0),quotes:data.jobs.reduce((s,j)=>s+j.quotes.length,0),tickets:data.jobs.filter(j=>j.ticket).length,production:data.jobs.reduce((sum,j)=>sum+(j.production?1:0)+(j.production_history||[]).length,0),returns:data.jobs.reduce((s,j)=>s+(j.returns||[]).length,0),obligations:data.jobs.reduce((s,j)=>s+(j.obligations||[]).length,0),cases:data.jobs.reduce((s,j)=>s+(j.cases||[]).length,0),recoveries:data.jobs.reduce((s,j)=>s+(j.cases||[]).reduce((n,c)=>n+(c.recoveries||[]).length,0),0)};
  const linked=Object.values(counts).reduce((s,n)=>s+n,0);summary.profiles.push({id:profile.id,...counts,linked_records:linked,paused_jobs:data.jobs.filter(j=>j.production?.resumed_at).length,after_start_cancellations:data.jobs.filter(j=>j.status==='cancelled'&&j.production?.stopped_at).length,reassessed_jobs:data.jobs.filter(j=>j.production_history?.length).length,refunds:data.jobs.flatMap(j=>j.obligations||[]).filter(o=>o.kind==='repair_refund').length,reopened_cases:data.jobs.flatMap(j=>j.cases||[]).filter(c=>c.cycle>1).length,unresolved_cases:data.jobs.flatMap(j=>j.cases||[]).filter(c=>c.status==='open').length});summary.totals.items+=counts.items;summary.totals.jobs+=counts.jobs;summary.totals.linked_records+=linked;
  for(const j of data.jobs){const month=j.created_at.slice(0,7);summary.monthly_jobs[month]=(summary.monthly_jobs[month]||0)+1;}
 }
 fs.writeFileSync(path.join(__dirname,'coverage.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary.totals));
}
module.exports={build,profiles};if(require.main===module)main();

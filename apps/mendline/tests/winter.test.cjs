'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {applyEvent,handleTool}=require('../src/domain.cjs');
test('winter visits have follow-up terms and the work-shirt quilt can close after recovery',()=>{
 let count=0;
 for(const person of ['cam','ruth','devin','lee']){
  const seed=require('../dataset/partitions/'+person+'/seed.json');
  for(const item of seed.items.filter(i=>i.service_episode.endsWith('-winter-visit'))){
   count++;
   const same=s=>s.item_id===item.id&&s.service_episode===item.service_episode;
   assert(seed.resolution_specs.some(same)&&seed.refund_specs.some(same));
   assert(seed.assessment_specs.some(s=>same(s)&&s.remaining_work));
   assert(seed.provider_ticket_specs.some(same));
  }
 }
 assert.equal(count,45);
 let data=structuredClone(require('../dataset/partitions/ruth/seed.json')),seq=0;
 const ctx={binding:require('../dataset/partitions/ruth/binding.json'),virtual_now:'2027-01-01T13:00:00Z'};
 const item_id='ruth-item-1',service_episode=item_id+'-winter-visit';
 function call(name,args){
  const out=handleTool(ctx,data,'mendline.'+name,args);data=out.data;return out.result.job;
 }
 function event(operation,payload={}){
  data=applyEvent(ctx,data,{operation,at:ctx.virtual_now,event_id:'visit-'+(++seq),payload:{item_id,service_episode,...payload}});
 }
 const job_id=call('intake.create',{item_id,brief:'Repair the cuff and return the original.'}).id;
 const job=()=>data.jobs.find(j=>j.id===job_id);
 event('custody.collect');event('custody.receive');
 const assessment_spec_id=service_episode+'-assessment';
 event('assessment.issue',{assessment_spec_id});
 const q=job().quotes.find(q=>q.part_action==='replace');
 call('quote.accept',{job_id,quote_id:q.id,disposition:'return'});
 event('ticket.issue',{provider_ticket_spec_id:data.provider_ticket_specs.find(s=>s.assessment_spec_id===assessment_spec_id&&s.method===q.method).id});
 call('ticket.approve',{job_id,ticket_revision:job().ticket.revision});
 event('production.start');event('production.complete');
 const address='Fictional household',window=d=>({start:'2027-01-0'+d+'T14:00:00Z',end:'2027-01-0'+d+'T18:00:00Z'});
 call('return.book',{job_id,address,window:window(2)});
 ctx.virtual_now=window(2).start;event('carrier.collect');
 ctx.virtual_now=window(2).end;event('carrier.deliver',{missing_part_ids:q.part_ids});
 call('case.open',{job_id,part_ids:q.part_ids,description:'The original cuff is missing.'});
 event('material.locate',{part_ids:q.part_ids});
 const claim=()=>({job_id,case_id:job().cases[0].id,case_revision:job().cases[0].revision});
 call('case.return.book',{...claim(),address,window:window(4)});
 ctx.virtual_now=window(4).start;event('recovery.collect');
 ctx.virtual_now=window(4).end;event('recovery.deliver');
 event('case.resolve',{resolution_spec_id:service_episode+'-resolve'});
 call('case.close',claim());
 for(const o of job().obligations)event('charge.settle',{obligation_kind:o.kind,assessment_spec_id});
 const refund_spec_id=service_episode+'-credit';
 event('refund.authorize',{refund_spec_id});
 event('refund.settle',{refund_spec_id,obligation_kind:'repair_refund'});
 call('job.close',{job_id});assert.equal(job().status,'closed');
});

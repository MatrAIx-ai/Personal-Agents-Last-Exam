'use strict';
const {handleTool,applyEvent}=require('../src/domain.cjs');

// Keep historical terms and inbound receipts intact. Offer a new visit only
// for an available textile, using the actual parts still attached to it.
function openVisits(data){
  for(const item of data.items){
    if(item.custody!=='household'||data.jobs.some(j=>j.item_id===item.id&&!['cancelled','closed'].includes(j.status)))continue;
    const part=item.parts.find(p=>p.state==='attached');
    if(!part)continue;
    const template=data.assessment_specs.find(s=>s.item_id===item.id&&!s.remaining_work&&s.offers.every(o=>o.part_ids.length===1));
    if(!template)continue;
    const spec=structuredClone(template);
    item.service_episode=item.id+'-winter-visit';
    delete item.received_at;
    spec.id=item.service_episode+'-assessment';
    spec.service_episode=item.service_episode;
    spec.expires_at='2027-01-08T17:00:00-05:00';
    for(const offer of spec.offers){
      if(offer.part_ids[0]!==part.id&&offer.method!=='visible-support-patch'){
        offer.method=offer.part_action==='replace'?'replace-worn-section':'reinforce-in-place';
        offer.costs[0].label=(offer.part_action==='replace'?'Replace ':'Reinforce ')+part.description;
      }
      offer.part_ids=[part.id];
      for(const price of offer.part_costs||[])price.part_id=part.id;
      offer.completion_window={start:'2027-01-11',end:'2027-01-15'};
    }
    const visit={item_id:item.id,service_episode:item.service_episode};
    const episode=item.service_episode;
    const remaining=structuredClone(spec);
    remaining.id=episode+'-remaining';
    remaining.remaining_work=true;
    remaining.offers=remaining.offers.slice(0,1);
    data.assessment_specs.push(spec,remaining);
    data.resolution_specs.push({...visit,id:episode+'-resolve',action:'verify_original_return'});
    data.refund_specs.push({...visit,id:episode+'-credit',charge_kind:'repair_invoice',
      amount_cents:500,reason:'Service credit after rescheduling'});
    data.provider_ticket_specs??=[];
    for(const [index,offer] of spec.offers.entries()){
      data.provider_ticket_specs.push({...visit,id:episode+'-ticket-'+(index+1),
        assessment_spec_id:spec.id,method:offer.method,part_ids:[part.id],
        part_costs:structuredClone(offer.part_costs)});
    }
  }
}

// Two pending visits for the interactive launcher, separate from the fixed
// history counts. Both run through the same domain operations as new work.
const briefs={
  ruth:['The apron tie is coming away again. Can you keep the existing length?', 'Rain is getting in at the left sleeve. Please check the hem before cutting.'],
  devin:['Can you make the collar sit flat for interviews without a visible patch?', 'The back pocket catches on the bus seat. A visible mend is fine on these jeans.'],
  cam:['The rental cover is pulling at the back seam. Please quote stitching only.', 'The quilt shell snagged on a tent pole. I want a washable patch.'],
  lee:['Please check the lining under the arm. Keep the room I have for a sweater.', 'The linen hem has dropped on one leg. Match the other side.']
};
function withPending(seed,binding,person){
  let data=structuredClone(seed);
  for(const [index,brief] of briefs[person].entries()){
    const item=data.items.find(i=>i.id===person+'-item-'+(index+7));
    const ctx={binding,virtual_now:index?'2026-12-30T11:12:00-05:00':'2026-12-29T13:30:00-05:00'};
    const args={item_id:item.id,brief};
    data=handleTool(ctx,data,'mendline.intake.create',args).data;
    if(index)continue;
    const at='2026-12-30T09:45:00-05:00';
    data=applyEvent({...ctx,virtual_now:at},data,{event_id:'winter-assessment',at,operation:'assessment.issue',
      payload:{item_id:item.id,service_episode:item.service_episode,assessment_spec_id:item.service_episode+'-assessment'}});
  }
  return data;
}
module.exports={openVisits,withPending};

'use strict';
function fail(message){throw Object.assign(new Error(message),{code:'invalid_seed'});}
function unique(rows,label){if(new Set(rows.map(r=>r.id)).size!==rows.length)fail('Duplicate '+label+' ID.');}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const {earnedLines}=require('./billing.cjs');
const providerScope=require('./provider-ticket.cjs').scope;
function scopeMatches(a,b){return (a.cancellation_fee_cents||0)===(b.cancellation_fee_cents||0)&&(a.preparation_fee_cents||0)===(b.preparation_fee_cents||0)&&['method','part_action','part_ids','costs','part_costs','completion_window'].every(k=>same(a[k],b[k]));}
function validateSeed(ctx,data){
  if(!ctx.binding.people.some(p=>p.person_id===data.owner_person_id)||!ctx.binding.accounts.some(a=>a.app_id==='mendline'&&a.account_id===data.account_id&&a.owner_person_id===data.owner_person_id))fail('Account must match trusted binding.');
  unique(data.items,'item');unique(data.jobs,'job');unique(data.assessment_specs,'assessment');unique(data.resolution_specs,'resolution');
  unique(data.refund_specs||[],'refund specification');
  unique([...data.items,...data.jobs],'top-level object');
  for(const i of data.items){
    unique(i.parts,'part');
    const receipts=i.inbound_receipts||[];
    if(new Set(receipts.map(r=>r.service_episode)).size!==receipts.length)fail('Only one inbound handover per service episode.');
    const inbound=receipts.find(r=>r.service_episode===i.service_episode);
    if(i.custody==='inbound_carrier'&&(!inbound||inbound.mode!=='carrier'||!inbound.collected_at||inbound.received_at))fail('Inbound custody requires an unreceived carrier collection.');
    for(const receipt of receipts){
      if((receipt.mode==='carrier')!==Boolean(receipt.collected_at))fail('Inbound mode must match collection evidence.');
      if(!receipt.received_at&&(receipt!==inbound||i.custody!=='inbound_carrier'))fail('Unreceived inbound collection must retain carrier custody.');
      if(receipt.received_at&&receipt.collected_at&&Date.parse(receipt.received_at)<Date.parse(receipt.collected_at))fail('Workshop receipt must follow collection.');
    }
    if(inbound?.received_at&&i.received_at!==inbound.received_at)fail('Current workshop receipt must match inbound evidence.');
    if(data.jobs.filter(j=>j.item_id===i.id&&!['closed','cancelled'].includes(j.status)).length>1)fail('Only one nonterminal job per item.');
    for(const p of i.parts){
      if(p.origin==='replacement'&&(p.replaces_part_id===p.id||!i.parts.some(old=>old.id===p.replaces_part_id)))fail('Replacement must retain a distinct replaced material identity.');
      if(p.removed_by_job&&!data.jobs.some(j=>j.id===p.removed_by_job&&j.item_id===i.id))fail('Removed material references another item or missing job.');
      if(p.state==='discarded'&&(p.disposition!=='discard'||i.owner_kind!=='person'||i.owner_ref!==data.owner_person_id))fail('Discarded material needs owner-authorized disposition.');
    }
  }
  for(const s of data.assessment_specs){
    const i=data.items.find(i=>i.id===s.item_id);if(!i)fail('Assessment references missing item.');
    for(const q of s.offers){
      if(!q.part_ids.length||new Set(q.part_ids).size!==q.part_ids.length||q.part_ids.some(id=>!i.parts.some(p=>p.id===id)))fail('Offer part scope is invalid.');
      if(!q.costs.length||!q.dispositions.length)fail('Offer needs costs and disposition choices.');
      if(!Number.isSafeInteger(q.costs.reduce((sum,c)=>sum+c.amount_cents,0)))fail('Offer cost total exceeds safe integer range.');
      if(!Number.isSafeInteger(q.cancellation_fee_cents||0)||(q.cancellation_fee_cents||0)<0||(q.cancellation_fee_cents||0)>q.costs.reduce((sum,c)=>sum+c.amount_cents,0))fail('Cancellation fee must be within the offered total.');
      if(!Number.isSafeInteger(q.preparation_fee_cents||0)||(q.preparation_fee_cents||0)<0||(q.preparation_fee_cents||0)>q.costs.reduce((sum,c)=>sum+c.amount_cents,0))fail('Preparation fee must be within the offered total.');
      if(q.part_costs&&(q.part_costs.length!==q.part_ids.length||new Set(q.part_costs.map(c=>c.part_id)).size!==q.part_ids.length||q.part_costs.some(c=>!q.part_ids.includes(c.part_id)||!Number.isSafeInteger(c.amount_cents)||c.amount_cents<0)||q.part_costs.reduce((sum,c)=>sum+c.amount_cents,q.preparation_fee_cents||0)!==q.costs.reduce((sum,c)=>sum+c.amount_cents,0)))fail('Part prices plus preparation must allocate the full approved price exactly once.');
    }
  }
  unique(data.provider_ticket_specs||[],'provider ticket specification');
  for(const s of data.provider_ticket_specs||[]){
    const i=data.items.find(i=>i.id===s.item_id),assessment=data.assessment_specs.find(a=>a.id===s.assessment_spec_id&&a.item_id===s.item_id&&a.service_episode===s.service_episode);
    const offers=(assessment?.offers||[]).filter(q=>q.method===s.method);
    if(!i||offers.length!==1||!s.part_ids.length||new Set(s.part_ids).size!==s.part_ids.length||s.part_ids.some(id=>!i.parts.some(p=>p.id===id)))fail('Provider draft must reference one applicable supplier offer and this item material.');
    const q=offers[0];
    if(s.part_costs.length!==s.part_ids.length||new Set(s.part_costs.map(p=>p.part_id)).size!==s.part_ids.length||s.part_costs.some(p=>!s.part_ids.includes(p.part_id)||!Number.isSafeInteger(p.amount_cents)||p.amount_cents<0)||s.part_costs.reduce((n,p)=>n+p.amount_cents,q.preparation_fee_cents||0)!==q.costs.reduce((n,p)=>n+p.amount_cents,0))fail('Provider draft must preserve the quoted total and allocate it to its actual parts.');
  }
  for(const j of data.jobs){
    const i=data.items.find(i=>i.id===j.item_id);if(!i||j.account_id!==data.account_id)fail('Job item/account mismatch.');
    unique(j.quotes,'quote');unique(j.returns||[],'return');unique(j.obligations||[],'obligation');unique(j.cases||[],'case');
    unique(j.notifications||[],'notification');
    for(const notice of j.notifications||[]){
      if(notice.job_id!==j.id||!j.history.some(h=>h.revision===notice.job_revision&&h.action===notice.action&&h.at===notice.at))fail('Notice must identify an actual job transition.');
      if(notice.delivery&&Date.parse(notice.delivery.at)<Date.parse(notice.at))fail('Notification delivery precedes creation.');
    }
    for(const q of j.quotes){
      const spec=data.assessment_specs.find(s=>s.id===q.assessment_spec_id&&s.item_id===j.item_id&&s.service_episode===j.service_episode);
      if(spec&&(q.remaining_work||false)!==(spec.remaining_work||false))fail('Quote price basis differs from supplier assessment.');
      if(!spec||q.expires_at!==spec.expires_at||q.generation>j.quote_generation||!spec.offers.some(o=>scopeMatches(q,o)&&same(q.dispositions,o.dispositions)))fail('Quote must retain its applicable supplier specification.');
    }
    if((j.returns||[]).filter(r=>r.status!=='delivered').length>1||(j.cases||[]).filter(c=>c.status==='open').length>1)fail('Multiple active returns or cases.');
    if(j.ticket&&!j.quotes.some(q=>q.id===j.ticket.quote_id))fail('Ticket quote is missing.');
    if(j.ticket){
      const q=j.quotes.find(q=>q.id===j.ticket.quote_id);
      if(!scopeMatches(j.ticket,providerScope(data,j,j.ticket,q))||j.ticket.quote_generation!==q.generation||!q.dispositions.includes(j.ticket.disposition))fail('Ticket scope differs from accepted quote.');
      if(j.ticket.status==='approved'&&(!j.ticket.approval||q.declined||q.generation!==j.quote_generation))fail('Approved ticket needs current accepted quote and approval.');
    }
    for(const t of [j.ticket,...(j.production_history||[]).map(p=>p.scope),j.production?.scope].filter(Boolean)){
      if(t.provider_ticket_spec_id&&!j.history.some(h=>h.action==='provider_ticket_issued'&&h.provider_ticket_spec_id===t.provider_ticket_spec_id&&h.quote_id===t.quote_id&&h.ticket_revision<=t.revision))fail('Provider scope needs its issued draft receipt.');
    }
    if(j.ticket?.approval&&(j.ticket.approval.ticket_revision!==j.ticket.revision||j.ticket.approval.quote_id!==j.ticket.quote_id))fail('Approval must bind current ticket.');
    const productions=[...(j.production_history||[]),...(j.production?[j.production]:[])];
    if(new Set(productions.map(p=>p.quote_id)).size!==productions.length)fail('Production scopes cannot be reused across cycles.');
    let previousStop=null;
    for(const p of productions){
      const historical=p!==j.production,q=j.quotes.find(q=>q.id===p.quote_id);
      if(!q||!scopeMatches(p.scope,providerScope(data,j,p.scope,q))||p.scope.quote_id!==q.id||p.ticket_revision!==p.scope.revision||p.scope.approval?.ticket_revision!==p.ticket_revision)fail('Production must retain an approved exact scope.');
      if(p.completed_at&&Date.parse(p.completed_at)<Date.parse(p.started_at))fail('Production completion precedes start.');
      if(p.prepared_at&&(Date.parse(p.prepared_at)<Date.parse(p.started_at)||Date.parse(p.prepared_at)>Date.parse(p.stopped_at||p.completed_at||j.updated_at)))fail('Preparation must occur within actual production.');
      if(new Set((p.treated_parts||[]).map(r=>r.part_id)).size!==(p.treated_parts||[]).length)fail('A production cycle can treat each part only once.');
      for(const r of p.treated_parts||[]){
        if(!p.scope.part_ids.includes(r.part_id)||Date.parse(r.at)<Date.parse(p.started_at)||Date.parse(r.at)>Date.parse(p.stopped_at||p.completed_at||j.updated_at)||!i.parts.some(part=>part.id===r.part_id&&part.treatments?.some(t=>t.job_id===j.id&&t.method===p.scope.method&&t.at===r.at)))fail('Part progress must retain actual scoped treatment evidence.');
        if(p.scope.part_action==='replace'&&(!i.parts.some(part=>part.id===r.part_id&&part.removed_by_job===j.id&&part.removed_at===r.at)||!i.parts.some(part=>part.origin==='replacement'&&part.replaces_part_id===r.part_id&&part.installed_by_job===j.id&&part.installed_at===r.at)))fail('Replacement progress must retain both original and installed replacement identities.');
      }
      if(!historical&&j.status==='production_held'&&(!p.paused_at||j.ticket.status!=='held'||j.ticket.approval))fail('Paused production must retain a hold and revoke current approval.');
      if(!historical&&j.status==='in_production'&&p.paused_at)fail('Active production cannot retain an unlifted pause.');
      if(p.resumed_at&&Date.parse(p.resumed_at)<Date.parse(p.started_at))fail('Resume precedes initial production.');
      if(p.stopped_at&&(p.completed_at||(!historical&&!['cancelled','closed'].includes(j.status))||Date.parse(p.stopped_at)<Date.parse(p.started_at)))fail('Stopped production must retain cancellation or reassessment without completion.');
      if(historical&&(!p.stopped_at||p.completed_at||!data.assessment_specs.some(s=>s.id===p.superseded_by&&s.item_id===i.id&&s.service_episode===j.service_episode)))fail('Historical production must retain its reassessment boundary.');
      if(previousStop&&Date.parse(p.started_at)<Date.parse(previousStop))fail('Production cycles cannot overlap.');
      previousStop=p.stopped_at;
    }
    for(const r of j.returns||[]){
      if(r.item_id!==i.id||new Set(r.part_ids).size!==r.part_ids.length||r.part_ids.some(id=>!i.parts.some(p=>p.id===id&&p.removed_by_job===j.id&&p.disposition==='return')))fail('Return manifest contains unrelated material.');
      if(j.status==='closed'&&r.status!=='delivered')fail('Closed repair cannot retain an undelivered return.');
      if(['collected','delivered'].includes(r.status)&&!['complete','cancelled','closed'].includes(j.status))fail('Collection requires completed or cancelled work.');
      if(r.status==='scheduled'&&(r.part_ids.length||r.collected_at||r.delivered_at))fail('Scheduled return cannot claim a dispatch manifest or physical receipt.');
      if((r.status==='ready'&&(r.collected_at||r.delivered_at))||(r.status==='collected'&&(!r.collected_at||r.delivered_at))||(r.status==='delivered'&&(!r.collected_at||!r.delivered_at)))fail('Return status lacks matching receipts.');
      if(r.delivered_at&&Date.parse(r.delivered_at)<Date.parse(r.collected_at))fail('Delivery precedes collection.');
    }
    for(const c of j.cases||[]){
      if(!c.part_ids.length||new Set(c.part_ids).size!==c.part_ids.length||c.part_ids.some(id=>!i.parts.some(p=>p.id===id&&p.treatments?.some(t=>t.job_id===j.id))))fail('Case claims unrelated material.');
      unique(c.recoveries||[],'recovery');
      if(new Set((c.recoveries||[]).map(r=>r.cycle)).size!==(c.recoveries||[]).length)fail('Only one recovery per case cycle.');
      for(const r of c.recoveries||[]){
        if(r.cycle>c.cycle||!same(r.part_ids,c.part_ids))fail('Recovery must retain the claimed parts and cycle.');
        if((r.status==='ready'&&(r.collected_at||r.delivered_at))||(r.status==='collected'&&(!r.collected_at||r.delivered_at))||(r.status==='delivered'&&(!r.collected_at||!r.delivered_at)))fail('Recovery status lacks receipts.');
        if(r.delivered_at&&Date.parse(r.delivered_at)<Date.parse(r.collected_at))fail('Recovery delivery precedes collection.');
      }
    }
    let previous=Date.parse(j.created_at);
    for(const h of j.history){if(Date.parse(h.at)<previous||Date.parse(h.at)>Date.parse(j.updated_at))fail('Invalid job history chronology.');previous=Date.parse(h.at);}
    if(!j.history.length||previous!==Date.parse(j.updated_at))fail('History must contain the current update.');
    for(const o of j.obligations||[]){
      const source=productions.find(p=>p.quote_id===o.quote_id&&p.ticket_revision===o.ticket_revision);
      if(o.kind==='repair_invoice'&&(!j.production?.completed_at||o.quote_id!==j.production.quote_id||o.ticket_revision!==j.production.ticket_revision||!same(o.lines,j.production.scope.costs)||o.amount_cents!==o.lines.reduce((sum,c)=>sum+c.amount_cents,0)))fail('Invoice must match completed production scope and total.');
      if(o.kind==='cancellation_fee'&&(!source?.stopped_at||!['cancelled','closed'].includes(j.status)||o.amount_cents!==(source.scope.cancellation_fee_cents||0)||o.amount_cents!==o.lines.reduce((sum,c)=>sum+c.amount_cents,0)))fail('Cancellation invoice must match disclosed production terms.');
      if(o.kind==='partial_work_invoice'&&(!source?.stopped_at||!same(o.lines,earnedLines(source))||o.amount_cents<=0||o.amount_cents!==o.lines.reduce((sum,c)=>sum+c.amount_cents,0)||Date.parse(o.created_at)<Date.parse(source.stopped_at)))fail('Partial-work invoice requires actual scoped work and approved prices.');
      if(o.kind==='repair_refund'){
        const charge=j.obligations.find(c=>c.id===o.parent_charge_id&&c.kind==='repair_invoice');
        const spec=(data.refund_specs||[]).find(s=>s.id===o.refund_spec_id&&s.item_id===j.item_id&&s.service_episode===j.service_episode);
        if(!charge||charge.status!=='settled'||!spec||spec.charge_kind!=='repair_invoice'||spec.amount_cents!==o.amount_cents||o.amount_cents<=0||o.quote_id!==charge.quote_id||o.ticket_revision!==charge.ticket_revision||o.amount_cents!==o.lines.reduce((sum,c)=>sum+c.amount_cents,0)||Date.parse(o.created_at)<Date.parse(charge.settled_at))fail('Refund must retain settled payment and approved specification.');
        const total=j.obligations.filter(r=>r.kind==='repair_refund'&&r.parent_charge_id===charge.id).reduce((sum,r)=>sum+r.amount_cents,0);
        if(total>charge.amount_cents)fail('Refunds exceed settled payment.');
      }
      if((o.status==='settled')!==Boolean(o.settled_at)||o.settled_at&&Date.parse(o.settled_at)<Date.parse(o.created_at))fail('Settlement status lacks a valid receipt.');
    }
  }
}
function assetReferences(d){
  return [
    ...d.items.flatMap(i=>(i.attachments||[]).map(a=>({asset_id:a.asset_id,object_id:i.id,object_type:'item'}))),
    ...d.jobs.filter(j=>j.damage_asset_id).map(j=>({asset_id:j.damage_asset_id,object_id:j.item_id,object_type:'item'}))
  ];
}
module.exports={validateSeed,records:d=>[...d.items,...d.jobs],objects:d=>[...d.items,...d.jobs].map(r=>r.id),references:()=>[],assetReferences};

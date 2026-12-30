'use strict';
function fail(code,message){throw Object.assign(new Error(message),{code});}
function issue(job,at){
  job.obligations ||= [];
  if(job.obligations.some(o=>o.kind==='repair_invoice'))fail('invalid_state','Repair invoice already exists.');
  const lines=structuredClone(job.production.scope.costs);
  const amount=lines.reduce((sum,line)=>sum+line.amount_cents,0);
  if(!Number.isSafeInteger(amount)||amount<0)fail('invalid_state','Invoice total is invalid.');
  job.obligations.push({id:`${job.id}-repair-invoice`,kind:'repair_invoice',currency:'USD',
    amount_cents:amount,lines,quote_id:job.production.quote_id,ticket_revision:job.production.ticket_revision,
    created_at:at,status:'due',settled_at:null});
}
function resolve(data,p){
  // Include terminal jobs AND settled obligations. Removing either would redirect
  // a delayed payment or retry to a different job in the same service episode.
  let matches=data.jobs.filter(j=>j.item_id===p.item_id&&j.service_episode===p.service_episode)
    .flatMap(job=>(job.obligations||[]).filter(o=>o.kind===p.obligation_kind&&(p.refund_spec_id===undefined||o.refund_spec_id===p.refund_spec_id)&&(p.assessment_spec_id===undefined||job.quotes.some(q=>q.id===o.quote_id&&q.assessment_spec_id===p.assessment_spec_id))).map(obligation=>({job,obligation})));
  if(matches.length>1){
    if(p.job_id!==undefined)matches=matches.filter(m=>m.job.id===p.job_id);
    if(p.obligation_id!==undefined)matches=matches.filter(m=>m.obligation.id===p.obligation_id);
    if(!matches.length)fail('version_conflict','Payment identifiers do not match the same recorded obligation.');
  }
  if(matches.length!==1)fail(matches.length?'ambiguous_match':'no_match','Payment must identify one recorded obligation.');
  const result=matches[0];
  if(p.job_id!==undefined&&p.job_id!==result.job.id)fail('version_conflict','Job assertion differs.');
  if(p.obligation_id!==undefined&&p.obligation_id!==result.obligation.id)fail('version_conflict','Obligation assertion differs.');
  return result;
}
function cancellation(job,at,source=job.production){
  const p=source,amount=p.scope.cancellation_fee_cents||0;
  if(!Number.isSafeInteger(amount)||amount<0)fail('invalid_state','Cancellation fee must be disclosed integer cents.');
  job.obligations ||= [];
  if(job.obligations.some(o=>o.kind==='cancellation_fee'))fail('invalid_state','Cancellation fee already recorded.');
  job.obligations.push({id:`${job.id}-cancellation-fee`,kind:'cancellation_fee',currency:'USD',amount_cents:amount,
    lines:[{label:'Disclosed after-start cancellation fee',amount_cents:amount}],quote_id:p.quote_id,ticket_revision:p.ticket_revision,
    created_at:at,status:'due',settled_at:null});
  earnedWork(job,p,at);
}
function earnedWork(job,p,at){
  job.obligations ||= [];
  if(job.obligations.some(o=>o.kind==='partial_work_invoice'&&o.quote_id===p.quote_id))return;
  const lines=earnedLines(p),earned=lines.reduce((sum,l)=>sum+l.amount_cents,0);
  if(earned>0){
    if(!Number.isSafeInteger(earned)||earned<0||earned>p.scope.costs.reduce((sum,c)=>sum+c.amount_cents,0))fail('invalid_state','Earned work must be within the approved repair total.');
    job.obligations.push({id:`${job.id}-partial-work-${p.quote_id}`,kind:'partial_work_invoice',currency:'USD',amount_cents:earned,
      lines,quote_id:p.quote_id,ticket_revision:p.ticket_revision,
      created_at:at,status:'due',settled_at:null});
  }
}
function earnedLines(p){
  const lines=[];
  if(p.prepared_at&&(p.scope.preparation_fee_cents||0)>0)lines.push({label:'Completed measurement and pattern preparation',amount_cents:p.scope.preparation_fee_cents});
  for(const r of p.treated_parts||[]){const cost=(p.scope.part_costs||[]).find(c=>c.part_id===r.part_id);if(cost)lines.push({label:`Completed treatment of ${r.part_id}`,amount_cents:cost.amount_cents});}
  return lines;
}
function settle(data,event){
  const resolved=resolve(data,event.payload),o=resolved.obligation;
  if(event.operation==='refund.settle'?o.kind!=='repair_refund':!['repair_invoice','cancellation_fee','partial_work_invoice'].includes(o.kind))fail('invalid_state','Settlement operation does not match the obligation kind.');
  if(event.payload.amount_cents!==undefined&&event.payload.amount_cents!==o.amount_cents)fail('version_conflict','Amount assertion differs from the recorded invoice.');
  if(o.status==='settled')return {...resolved,changed:false};
  if(o.status!=='due'||Date.parse(event.at)<Date.parse(o.created_at))fail('invalid_state','Invoice cannot be settled at this time.');
  o.status='settled';o.settled_at=event.at;
  return {...resolved,changed:true};
}
function authorizeRefund(data,event){
  const p=event.payload;
  const specs=(data.refund_specs||[]).filter(s=>s.id===p.refund_spec_id&&s.item_id===p.item_id&&s.service_episode===p.service_episode);
  if(specs.length!==1)fail(specs.length?'ambiguous_match':'no_match','Refund specification must be uniquely applicable.');
  const spec=specs[0];
  if(spec.charge_kind!=='repair_invoice')fail('invalid_state','This refund contract does not waive cancellation fees.');
  const {job,obligation:charge}=resolve(data,{item_id:p.item_id,service_episode:p.service_episode,obligation_kind:spec.charge_kind,...(p.job_id!==undefined?{job_id:p.job_id}:{})});
  if(charge.status!=='settled')fail('invalid_state','Refund requires an actually settled charge.');
  const prior=job.obligations.filter(o=>o.kind==='repair_refund'&&o.parent_charge_id===charge.id&&o.refund_spec_id===spec.id);
  if(prior.length>1)fail('ambiguous_match','Duplicate refund obligations.');
  if(prior.length){if(prior[0].amount_cents!==spec.amount_cents)fail('version_conflict','Refund terms changed after authorization.');return {job,obligation:prior[0],changed:false};}
  const reserved=job.obligations.filter(o=>o.kind==='repair_refund'&&o.parent_charge_id===charge.id).reduce((s,o)=>s+o.amount_cents,0);
  if(!Number.isSafeInteger(spec.amount_cents)||spec.amount_cents<=0||reserved+spec.amount_cents>charge.amount_cents)fail('invalid_state','Refund exceeds the remaining settled charge.');
  if(Date.parse(event.at)<Date.parse(charge.settled_at))fail('invalid_time','Refund cannot precede payment settlement.');
  const obligation={id:`${job.id}-refund-${job.obligations.filter(o=>o.kind==='repair_refund').length+1}`,kind:'repair_refund',currency:charge.currency,
    amount_cents:spec.amount_cents,lines:[{label:spec.reason,amount_cents:spec.amount_cents}],quote_id:charge.quote_id,ticket_revision:charge.ticket_revision,
    parent_charge_id:charge.id,refund_spec_id:spec.id,created_at:event.at,status:'due',settled_at:null};
  job.obligations.push(obligation);return {job,obligation,changed:true};
}
module.exports={issue,resolve,settle,cancellation,authorizeRefund,earnedWork,earnedLines};

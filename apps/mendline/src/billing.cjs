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
  const matches=data.jobs.filter(j=>j.item_id===p.item_id&&j.service_episode===p.service_episode)
    .flatMap(job=>(job.obligations||[]).filter(o=>o.kind===p.obligation_kind).map(obligation=>({job,obligation})));
  if(matches.length!==1)fail(matches.length?'ambiguous_match':'no_match','Payment must identify one recorded obligation.');
  const result=matches[0];
  if(p.job_id!==undefined&&p.job_id!==result.job.id)fail('version_conflict','Job assertion differs.');
  if(p.obligation_id!==undefined&&p.obligation_id!==result.obligation.id)fail('version_conflict','Obligation assertion differs.');
  return result;
}
function cancellation(job,at){
  const p=job.production,amount=p.scope.cancellation_fee_cents||0;
  if(!Number.isSafeInteger(amount)||amount<0)fail('invalid_state','Cancellation fee must be disclosed integer cents.');
  job.obligations ||= [];
  if(job.obligations.some(o=>o.kind==='cancellation_fee'))fail('invalid_state','Cancellation fee already recorded.');
  job.obligations.push({id:`${job.id}-cancellation-fee`,kind:'cancellation_fee',currency:'USD',amount_cents:amount,
    lines:[{label:'Disclosed after-start cancellation fee',amount_cents:amount}],quote_id:p.quote_id,ticket_revision:p.ticket_revision,
    created_at:at,status:'due',settled_at:null});
}
function settle(data,event){
  const resolved=resolve(data,event.payload),o=resolved.obligation;
  if(!['repair_invoice','cancellation_fee'].includes(o.kind))fail('invalid_state','Charge settlement requires an invoice.');
  if(event.payload.amount_cents!==undefined&&event.payload.amount_cents!==o.amount_cents)fail('version_conflict','Amount assertion differs from the recorded invoice.');
  if(o.status==='settled')return {...resolved,changed:false};
  if(o.status!=='due'||Date.parse(event.at)<Date.parse(o.created_at))fail('invalid_state','Invoice cannot be settled at this time.');
  o.status='settled';o.settled_at=event.at;
  return {...resolved,changed:true};
}
module.exports={issue,resolve,settle,cancellation};

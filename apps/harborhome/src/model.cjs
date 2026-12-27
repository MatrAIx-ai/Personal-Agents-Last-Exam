'use strict';
const c=require('./common.cjs');
const at=v=>v?Date.parse(v):null;
function validateSeed(ctx,data){
  c.references(ctx,data);
  if(data.tenant.person_id!==data.owner_person_id)c.fail('invalid_seed','Tenant must be the account owner.');
  const seen=new Set();
  for(const coll of c.COLLECTIONS)for(const item of data[coll]){
    if(seen.has(item.id)||item.account_id!==data.account_id)c.fail('invalid_seed','Duplicate ID or wrong record account.');
    seen.add(item.id);
    if(!item.history.length||at(item.created_at)>at(item.updated_at))c.fail('invalid_seed','Invalid record timeline.');
    for(let i=1;i<item.history.length;i++)
      if(at(item.history[i].at)<at(item.history[i-1].at))c.fail('invalid_seed','History out of order for '+item.id+'.');
  }
  const properties=new Map(data.properties.map(p=>[p.id,p]));
  const units=new Map(data.units.map(u=>[u.id,u]));
  const vendors=new Map(data.vendors.map(v=>[v.id,v]));
  const requests=new Map(data.requests.map(r=>[r.id,r]));
  if(!units.has(data.tenant.unit_id))c.fail('invalid_seed','Tenant unit does not exist.');
  for(const unit of data.units)
    if(!properties.has(unit.property_id))c.fail('invalid_seed','Unit '+unit.id+' references a missing property.');
  for(const r of data.requests){
    if(!units.has(r.unit_id)||!properties.has(r.property_id))c.fail('invalid_seed','Request '+r.id+' references a missing unit/property.');
    if(units.get(r.unit_id).property_id!==r.property_id)c.fail('invalid_seed','Request '+r.id+' unit is not in its property.');
    if(r.vendor_id&&!vendors.has(r.vendor_id))c.fail('invalid_seed','Request '+r.id+' references a missing vendor.');
    if(at(r.submitted_at)!==at(r.created_at))c.fail('invalid_seed','Request '+r.id+' submitted_at must equal created_at.');
    if(at(r.sla_due_at)<=at(r.submitted_at))c.fail('invalid_seed','Request '+r.id+' SLA due time does not follow submission.');
    if(r.first_response_at&&at(r.first_response_at)<at(r.submitted_at))c.fail('invalid_seed','Request '+r.id+' responded before submission.');
    if(r.triaged_at&&at(r.triaged_at)<at(r.submitted_at))c.fail('invalid_seed','Request '+r.id+' triaged before submission.');
    if(r.dispatched_at&&(!r.triaged_at||at(r.dispatched_at)<at(r.triaged_at)))c.fail('invalid_seed','Request '+r.id+' dispatched before triage.');
    if(r.completed_at&&at(r.completed_at)<at(r.submitted_at))c.fail('invalid_seed','Request '+r.id+' completed before submission.');
    if(r.reopened_at&&!r.history.some(h=>h.action==='completed'&&at(h.at)<=at(r.reopened_at)))
      c.fail('invalid_seed','Request '+r.id+' reopened before completion.');
    if(r.withdrawn_at&&at(r.withdrawn_at)<at(r.submitted_at))c.fail('invalid_seed','Request '+r.id+' withdrawn before submission.');
    if(r.sla_breached_at&&at(r.sla_breached_at)<at(r.sla_due_at))c.fail('invalid_seed','Request '+r.id+' breach predates its SLA due time.');
    if(r.status==='withdrawn'&&!r.withdrawn_at)c.fail('invalid_seed','Withdrawn request '+r.id+' has no withdrawn_at.');
    if(r.status==='completed'&&!r.completed_at)c.fail('invalid_seed','Completed request '+r.id+' has no completed_at.');
  }
  for(const v of data.visits){
    const r=requests.get(v.request_id);
    if(!r)c.fail('invalid_seed','Visit '+v.id+' references a missing request.');
    if(v.vendor_id&&!vendors.has(v.vendor_id))c.fail('invalid_seed','Visit '+v.id+' references a missing vendor.');
    if(at(v.window_start)>=at(v.window_end))c.fail('invalid_seed','Visit '+v.id+' window is empty or reversed.');
    if(at(v.window_start)<at(r.submitted_at))c.fail('invalid_seed','Visit '+v.id+' window starts before its request was submitted.');
    if(v.access_confirmed_at&&at(v.access_confirmed_at)<at(r.submitted_at))c.fail('invalid_seed','Visit '+v.id+' access confirmed before submission.');
    if(v.reminder_sent_at&&!v.access_confirmed_at)c.fail('invalid_seed','Visit '+v.id+' reminder sent without confirmed access.');
    if(v.status==='completed'&&(!v.access_confirmed_at||!v.completed_at||at(v.completed_at)<at(v.window_start)))
      c.fail('invalid_seed','Visit '+v.id+' completed without confirmed access or before its window.');
    if(r.status==='withdrawn'&&['proposed','confirmed'].includes(v.status))
      c.fail('invalid_seed','Withdrawn request '+r.id+' still has a live visit '+v.id+'.');
  }
  for(const credit of data.credits){
    const r=requests.get(credit.request_id);
    if(!r)c.fail('invalid_seed','Credit '+credit.id+' references a missing request.');
    if(credit.status==='issued'){
      if(!r.sla_breached_at)c.fail('invalid_seed','Credit '+credit.id+' issued without a recorded SLA breach.');
      if(!credit.issued_at||at(credit.issued_at)<at(r.sla_due_at))c.fail('invalid_seed','Credit '+credit.id+' issued before the SLA breach.');
    }
  }
}
module.exports={validateSeed,
  records:data=>c.COLLECTIONS.flatMap(k=>data[k]),
  objects:data=>c.COLLECTIONS.flatMap(k=>data[k].map(r=>r.id)),
  references:()=>[],
  // Photo bytes live as static page pictures plus a capped catalog sample.
  // Until Infra lands runtime/registrations/harborhome.json, catalog asset
  // reads return not_available and pages show photo metadata with an explicit
  // unavailable state (approved proposal dependency), so no parent-object
  // asset mapping is declared yet.
  assetReferences:()=>[]};

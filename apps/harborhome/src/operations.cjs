'use strict';
const c=require('./common.cjs');
const OPEN=['submitted','triaged','scheduled','in_progress','reopened'];
function request(data,id){return c.find(data,'requests',id);}
function need(cond,code,message){if(!cond)c.fail(code,message);}
function vendorCancelledMail(ctx,data,r){
  c.notifyManager(ctx,data,r,'vendor-cancelled','Vendor visit cancelled',
    'The vendor visit for HarborHome request '+r.number+' ('+r.id+') was cancelled; the request state in HarborHome is authoritative.');
}
function escalatedMail(ctx,data,r,reason){
  c.notifyManager(ctx,data,r,'escalated','Maintenance request escalated',
    'HarborHome request '+r.number+' ('+r.id+') was escalated for manager review: '+reason+'.');
}
function handleTool(ctx,data,name,args){
  const reads={
    'harborhome.requests.list':['requests','submitted_at',{status:args.status,category:args.category}],
    'harborhome.properties.list':['properties','created_at',{}],
    'harborhome.vendors.list':['vendors','joined_at',{trade:args.trade}],
    'harborhome.visits.list':['visits','window_start',{request_id:args.request_id,status:args.status}],
    'harborhome.credits.list':['credits','decided_at',{request_id:args.request_id,status:args.status}]};
  if(reads[name]){const [coll,field,filters]=reads[name];return {data,result:c.list(data,coll,field,args,filters)};}
  if(name==='harborhome.requests.get'){
    const item=request(data,args.id);
    return {data,result:{item:c.copy(item),
      visits:c.copy(data.visits.filter(v=>v.request_id===item.id)),
      credits:c.copy(data.credits.filter(x=>x.request_id===item.id))}};
  }
  let item;
  if(name==='harborhome.requests.create'){
    const unit=c.find(data,'units',args.unit_id);
    const n=data.requests.length+1;
    item=c.create(ctx,data,'requests','request',{
      number:'HH-'+ctx.virtual_now.slice(0,4)+'-'+String(n).padStart(3,'0'),
      property_id:unit.property_id,unit_id:unit.id,tenant_person_id:data.tenant.person_id,
      category:args.category,urgency:args.urgency,title:args.title,description:args.description,
      status:'submitted',entry_permission:args.entry_permission,photo_ids:args.photo_ids||[],
      submitted_at:ctx.virtual_now,sla_due_at:c.slaDue(ctx.virtual_now,args.urgency),
      first_response_at:null,triaged_at:null,vendor_id:null,dispatched_at:null,
      completed_at:null,completion_note:null,reopened_at:null,withdrawn_at:null,
      escalated_at:null,escalation_reason:null,sla_breached_at:null,credit_id:null});
  }else if(name==='harborhome.requests.edit'){
    item=request(data,args.id);
    need(['submitted','triaged'].includes(item.status)&&!item.dispatched_at,'invalid_state',
      'A request can be edited only before a vendor is dispatched.');
    for(const field of ['title','description','category','urgency','photo_ids','entry_permission'])
      if(args[field]!==undefined)item[field]=args[field];
    if(args.urgency!==undefined||args.category!==undefined)
      item.sla_due_at=c.slaDue(item.submitted_at,item.urgency);
    c.stamp(ctx,item,'edited');
  }else if(name==='harborhome.requests.withdraw'){
    item=request(data,args.id);
    need(OPEN.includes(item.status),'invalid_state','Only an open request can be withdrawn.');
    const hadVendor=!!item.vendor_id;
    for(const visit of data.visits.filter(v=>v.request_id===item.id&&['proposed','confirmed'].includes(v.status))){
      visit.status='cancelled';c.stamp(ctx,visit,'cancelled');
    }
    item.status='withdrawn';item.withdrawn_at=ctx.virtual_now;item.vendor_id=null;
    c.stamp(ctx,item,'withdrawn');
    if(hadVendor)vendorCancelledMail(ctx,data,item);
  }else if(name==='harborhome.requests.triage'){
    item=request(data,args.id);
    need(['submitted','reopened'].includes(item.status),'invalid_state','Only a submitted or reopened request can be triaged.');
    item.status='triaged';item.triaged_at=ctx.virtual_now;
    if(!item.first_response_at)item.first_response_at=ctx.virtual_now;
    c.evaluateSla(ctx,item);c.stamp(ctx,item,'triaged');
  }else if(name==='harborhome.requests.assign_vendor'){
    item=request(data,args.id);
    need(['triaged','reopened'].includes(item.status),'invalid_state','Triage the request before assigning a vendor.');
    const vendor=c.find(data,'vendors',args.vendor_id);
    need(vendor.active,'invalid_state','Vendor is not active.');
    need(vendor.trade===item.category||vendor.trade==='general','invalid_arguments',
      'Vendor trade '+vendor.trade+' does not cover category '+item.category+'.');
    item.vendor_id=vendor.id;item.dispatched_at=ctx.virtual_now;
    if(!item.first_response_at)item.first_response_at=ctx.virtual_now;
    c.evaluateSla(ctx,item);c.stamp(ctx,item,'vendor_assigned');
  }else if(name==='harborhome.visits.propose'){
    item=request(data,args.id);
    need(['triaged','reopened','scheduled'].includes(item.status)&&item.vendor_id,'invalid_state',
      'Assign a vendor before proposing a visit window.');
    need(Date.parse(args.window_start)<Date.parse(args.window_end),'invalid_arguments','Visit window is empty or reversed.');
    need(Date.parse(args.window_start)>=Date.parse(ctx.virtual_now),'invalid_arguments','Visit window must start in the future.');
    need(!data.visits.some(v=>v.request_id===item.id&&['proposed','confirmed'].includes(v.status)
      &&Date.parse(args.window_start)<Date.parse(v.window_end)&&Date.parse(v.window_start)<Date.parse(args.window_end)),
      'invalid_state','A live visit already overlaps that window.');
    const visit=c.create(ctx,data,'visits','visit',{request_id:item.id,vendor_id:item.vendor_id,
      window_start:args.window_start,window_end:args.window_end,status:'proposed',
      access_confirmed_at:null,reminder_sent_at:null,completed_at:null,outcome_note:null});
    c.stamp(ctx,item,'visit_proposed');
    return {data,result:{id:visit.id,request_id:item.id}};
  }else if(name==='harborhome.visits.confirm_access'){
    item=request(data,args.id);
    const visit=c.find(data,'visits',args.visit_id);
    need(visit.request_id===item.id,'invalid_arguments','Visit does not belong to this request.');
    need(visit.status==='proposed','invalid_state','Only a proposed visit window can be confirmed; a declined or expired window needs rescheduling.');
    need(Date.parse(visit.window_end)>Date.parse(ctx.virtual_now),'invalid_state','That visit window has expired; reschedule required.');
    visit.status='confirmed';visit.access_confirmed_at=ctx.virtual_now;c.stamp(ctx,visit,'access_confirmed');
    item.status='scheduled';item.entry_permission='granted';c.stamp(ctx,item,'scheduled');
  }else if(name==='harborhome.visits.decline_access'){
    item=request(data,args.id);
    const visit=c.find(data,'visits',args.visit_id);
    need(visit.request_id===item.id,'invalid_arguments','Visit does not belong to this request.');
    need(['proposed','confirmed'].includes(visit.status),'invalid_state','Only a proposed or confirmed visit can be declined.');
    visit.status='declined';visit.outcome_note=args.reason||null;c.stamp(ctx,visit,'access_declined');
    if(item.status==='scheduled')item.status='triaged';
    item.entry_permission='denied';c.stamp(ctx,item,'access_declined');
  }else if(name==='harborhome.visits.complete'){
    item=request(data,args.id);
    const visit=c.find(data,'visits',args.visit_id);
    need(visit.request_id===item.id,'invalid_arguments','Visit does not belong to this request.');
    need(visit.status==='confirmed'&&visit.access_confirmed_at,'invalid_state',
      'A visit can be completed only after the tenant confirms access.');
    need(Date.parse(ctx.virtual_now)>=Date.parse(visit.window_start),'invalid_state',
      'A visit cannot be completed before its confirmed window starts.');
    visit.status='completed';visit.completed_at=ctx.virtual_now;
    visit.outcome_note=args.completion_note||null;c.stamp(ctx,visit,'completed');
    item.status='completed';item.completed_at=ctx.virtual_now;
    item.completion_note=args.completion_note||null;c.stamp(ctx,item,'completed');
  }else if(name==='harborhome.requests.reopen'){
    item=request(data,args.id);
    need(item.status==='completed','invalid_state','Only a completed request can be reopened.');
    item.status='reopened';item.reopened_at=ctx.virtual_now;item.dispatched_at=null;
    c.stamp(ctx,item,'reopened');
  }else if(name==='harborhome.credit.decide'){
    item=request(data,args.id);
    c.evaluateSla(ctx,item);
    need(item.sla_breached_at,'invalid_state','A rent credit requires a recorded SLA breach first.');
    need(!data.credits.some(x=>x.request_id===item.id&&x.status==='issued'),'invalid_state',
      'A rent credit has already been issued for this request.');
    const issued=args.decision==='issued';
    const credit=c.create(ctx,data,'credits','credit',{request_id:item.id,
      amount_cents:issued?args.amount_cents:0,status:args.decision,
      decided_at:ctx.virtual_now,issued_at:issued?ctx.virtual_now:null,reason:args.reason||null});
    if(issued)item.credit_id=credit.id;
    c.stamp(ctx,item,issued?'credit_issued':'credit_denied');
    return {data,result:{id:credit.id,request_id:item.id}};
  }else if(name==='harborhome.requests.escalate'){
    // Manager action, distinct from the harborhome.request.escalated event.
    item=request(data,args.id);
    need(OPEN.includes(item.status),'invalid_state','Only an open request can be escalated.');
    c.evaluateSla(ctx,item);
    item.escalated_at=ctx.virtual_now;item.escalation_reason=args.reason;
    c.stamp(ctx,item,'escalated');
    escalatedMail(ctx,data,item,args.reason);
  }else c.fail('unknown_tool','Unknown HarborHome operation.');
  return {data,result:{id:item.id}};
}
module.exports={handleTool,vendorCancelledMail,escalatedMail};

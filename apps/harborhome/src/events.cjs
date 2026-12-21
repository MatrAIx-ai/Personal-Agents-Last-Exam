'use strict';
const c=require('./common.cjs');
const {vendorCancelledMail,escalatedMail}=require('./operations.cjs');
// Incoming events arrive as {event_id, at, operation, payload} through
// env.apply_event (Infra), never as Agent tools. Precondition first: failure
// means no state change and no Mail. Core deduplicates a retried event_id;
// the notification record additionally deduplicates per (target, status), so
// exactly one Mail is sent per transition.
function applyEvent(ctx,data,event){
  const p=event.payload,ectx={...ctx,virtual_now:event.at};
  const need=cond=>{if(!cond)c.fail('precondition_failed','Event precondition does not hold; no state change, no Mail.');};
  if(event.operation==='harborhome.access.reminder_due'){
    const r=c.find(data,'requests',p.request_id),visit=c.find(data,'visits',p.visit_id);
    need(visit.request_id===r.id&&visit.status==='confirmed'&&visit.access_confirmed_at&&!visit.reminder_sent_at);
    visit.reminder_sent_at=event.at;c.stamp(ectx,visit,'reminder_sent');
    c.notifyTenant(ectx,data,r,'reminder','Maintenance visit reminder',
      'Reminder: your HarborHome maintenance visit for request '+r.number+' ('+r.id+') is scheduled '
      +visit.window_start+' to '+visit.window_end+'. Please confirm entry permission in HarborHome.');
  }else if(event.operation==='harborhome.request.escalated'){
    const r=c.find(data,'requests',p.request_id);
    need(['submitted','triaged','scheduled','in_progress','reopened'].includes(r.status)&&!r.escalated_at);
    c.evaluateSla(ectx,r);
    r.escalated_at=event.at;r.escalation_reason=p.reason;c.stamp(ectx,r,'escalated');
    escalatedMail(ectx,data,r,p.reason);
  }else if(event.operation==='harborhome.vendor.cancelled'){
    const r=c.find(data,'requests',p.request_id),visit=c.find(data,'visits',p.visit_id);
    need(visit.request_id===r.id&&['proposed','confirmed'].includes(visit.status)&&r.vendor_id===p.vendor_id);
    visit.status='cancelled';c.stamp(ectx,visit,'cancelled');
    r.vendor_id=null;r.dispatched_at=null;
    if(r.status==='scheduled')r.status='triaged';
    c.stamp(ectx,r,'vendor_cancelled');
    vendorCancelledMail(ectx,data,r);
  }else c.fail('invalid_event','Unsupported HarborHome event.');
  c.log(ctx,'harborhome.event_applied',{event_id:event.event_id,operation:event.operation});
  return data;
}
module.exports={applyEvent};

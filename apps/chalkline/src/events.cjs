'use strict';
const c=require('./common.cjs');
// Only the bound member has an account/Mail route in this instance; other
// members are background population, so event notices go to the bound
// member when they are affected, never to arbitrary member IDs.
function affected(data,wallId){return data.sends.some(s=>s.wall_id===wallId&&s.member_id===data.account_id)?[data.account_id]:[];}
function applyEvent(ctx,data,event){
 const p=event.payload||{},ectx={...ctx,virtual_now:event.at};
 c.sweepExpiring(ectx,data);
 if(event.operation==='chalkline.route.reset'){
  const wall=c.find(data,'walls',p.wall_id);
  for(const r of data.routes)if(r.wall_id===wall.id&&r.status==='current'){r.status='reset';r.retired_at=p.reset_at||event.at;c.stamp(ectx,r,'reset');}
  wall.status='open';wall.closed_reason=null;c.stamp(ectx,wall,'reopened');
  const fresh=p.new_routes&&p.new_routes.length?p.new_routes:[{name:'Blue 5.10a',grade:'5.10a',style:'sport',color:'Blue'},{name:'Green V3',grade:'V3',style:'boulder',color:'Green'}];
  for(const nr of fresh)c.create(ectx,data,'routes','route',{wall_id:wall.id,name:nr.name,grade:nr.grade,style:nr.style,color:nr.color||null,status:'current',set_at:p.reset_at||event.at,retired_at:null,picture:nr.picture||wall.picture||null,provenance:nr.provenance||'synthetic'});
  for(const mid of affected(data,wall.id))c.notify(ectx,data,{kind:'wall',target:wall,resulting_status:'route-reset',dedup_key:event.event_id+':'+mid,recipient_person_id:c.personFor(data,mid),title:'Chalkline route reset',text:'Routes on '+wall.name+' were reset at '+(p.reset_at||event.at)+'.'});
 }else if(event.operation==='chalkline.wall.closed'){
  const wall=c.find(data,'walls',p.wall_id);if(wall.status==='closed')c.fail('precondition_failed','Wall is already closed; no state change, no Mail.');
  wall.status='closed';wall.closed_at=p.closed_at||event.at;wall.closed_reason=p.reason||null;c.stamp(ectx,wall,'closed');
  for(const mid of affected(data,wall.id))c.notify(ectx,data,{kind:'wall',target:wall,resulting_status:'closed',dedup_key:event.event_id+':'+mid,recipient_person_id:c.personFor(data,mid),title:'Chalkline wall closed',text:wall.name+' closed at '+wall.closed_at+(p.reason?': '+p.reason:'')+'.'});
 }else if(event.operation==='chalkline.certification.result'){
  const cert=c.find(data,'certifications',p.certification_id);
  if(cert.status!=='booked'||cert.member_id!==p.member_id)c.fail('precondition_failed','Certification result precondition does not hold; no state change, no Mail.');
  if(p.result==='passed'){cert.status='passed';cert.issued_at=event.at;const exp=new Date(event.at);exp.setFullYear(exp.getFullYear()+1);cert.expires_at=exp.toISOString();}
  else if(p.result==='failed'){cert.status='failed';cert.issued_at=event.at;}
  else c.fail('invalid_event','Result must be passed or failed.');
  c.stamp(ectx,cert,cert.status);
  if(cert.member_id===data.account_id)c.notify(ectx,data,{kind:'certification',target:cert,resulting_status:cert.status,dedup_key:event.event_id+':'+cert.member_id,recipient_person_id:c.personFor(data,cert.member_id),title:'Chalkline certification result',text:'Your '+cert.kind+' certification result is '+cert.status+(cert.expires_at?'; valid until '+cert.expires_at.slice(0,10):'')+'.'});
 }else if(event.operation==='chalkline.certification.expiry_sweep'){
  // Explicit scheduler tick: env.advance_time invokes no handler and read
  // tools may not mutate, so the runner applies this event when the clock
  // crosses into a certification's 30-day expiry window. The sweep above
  // queues the exactly-once (dedup-keyed) certification-expiring notice;
  // re-applying the tick queues nothing new.
 }else c.fail('invalid_event','Unsupported Chalkline event.');
 return data;
}
module.exports={applyEvent};

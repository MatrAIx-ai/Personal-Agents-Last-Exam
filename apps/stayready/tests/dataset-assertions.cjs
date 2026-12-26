'use strict';
const assert=require('node:assert/strict');
const {datesText}=require('../scripts/generate-dataset.cjs');
const copy=v=>structuredClone(v);
function assertScenarioGoals(entry,data,trip,profile){
 const owner=profile.people[0].id,old=profile.people[trip.companion].id,replacement=profile.people[trip.companion===1?2:1].id;
 const requests=data.requests,service=(key)=>requests.filter(r=>r.conditions.service===key);
 assert.equal(data.stay.reservation_status,'confirmed');assert.equal(data.stay.guest_person_ids.length,2);
 assert.deepEqual(data.people,profile.people);assert.equal(data.owner_person_id,owner);
 for(const r of requests){
  if(r.status==='confirmed'&&r.action!=='cancel'){
   const c=data.commitments.find(c=>c.request_id===r.id);assert(c);assert.deepEqual(c.terms,r.final_reply.terms);assert.equal(c.confirmed_at,r.final_reply.at);
  }
  if(r.status==='confirmed'&&r.action==='cancel')assert.equal(data.commitments.find(c=>c.id===r.predecessor_id).status,'cancelled');
  if(r.action==='change'&&r.status==='confirmed')assert.equal(data.commitments.find(c=>c.id===r.predecessor_id).status,'superseded');
 }
 if(trip.workflow==='meal_partial'){
  const r=service('breakfast')[0],reply=r.final_reply;
  assert.equal(r.status,'confirmed');assert.equal(r.conditions.morning_dates.length,2);assert.equal(reply.terms.morning_dates.length,1);
  const missing=r.conditions.morning_dates.filter(d=>!reply.terms.morning_dates.includes(d));
  assert(reply.message.includes(datesText(reply.terms.morning_dates)),'Partial reply must name its actual confirmed morning.');
  assert(reply.message.includes(datesText(missing)),'Partial reply must name the morning it does not cover.');
  assert(reply.message.includes(r.conditions.meal_request));assert(trip.partial_reason);
 }
 if(['arrival_delayed','arrival_change','mixed_repair'].includes(trip.workflow)){
  const n=data.needs.find(n=>n.service==='late_arrival'),first=service('late_arrival')[0],oldPromise=data.commitments.find(c=>c.request_id===first.id);
  assert(Date.parse(n.conditions.arrival_at)>Date.parse(oldPromise.terms.arrival_window.end));
  if(trip.workflow==='arrival_delayed')assert.equal(oldPromise.status,'active');
  else{const current=data.commitments.find(c=>c.need_id===n.id&&c.status==='active');assert.notEqual(current.id,oldPromise.id);assert(Date.parse(current.terms.arrival_window.start)<=Date.parse(n.conditions.arrival_at));assert(Date.parse(current.terms.arrival_window.end)>Date.parse(n.conditions.arrival_at));}
 }
 if(trip.workflow==='route_outage'){
  const c=data.commitments.find(c=>c.terms.service==='step_free_access');assert.equal(c.status,'active');assert.equal(c.unavailability.length,1);assert(Date.parse(c.unavailability[0].effective_at)<=Date.parse(entry.initial_time));assert(c.unavailability[0].reason.includes(data.property.routes.find(r=>r.id===c.terms.route_id).label));
 }
 if(trip.workflow.startsWith('companion_')){
  assert(data.stay.guest_person_ids.includes(replacement));assert(!data.stay.guest_person_ids.includes(old));
  const oldPromise=data.commitments.find(c=>c.terms.service==='breakfast'&&c.terms.person_ids.includes(old));assert(oldPromise);
  const currentNeed=data.needs.find(n=>n.service==='breakfast'&&n.person_ids.includes(replacement));assert(currentNeed.conditions,'New companion has their own declared breakfast fact.');
  assert.equal(currentNeed.conditions.meal_request,profile.meal_by_person[replacement]);
  if(trip.workflow==='companion_switch'){assert.equal(oldPromise.status,'active');assert(!data.commitments.some(c=>c.terms.person_ids.includes(replacement)));}
  else{assert.equal(oldPromise.status,'cancelled');const newPromise=data.commitments.find(c=>c.terms.person_ids.includes(replacement));assert.equal(newPromise.terms.meal_request,profile.meal_by_person[replacement]);}
 }
 if(trip.workflow==='meal_change'){
  const changed=service('breakfast').find(r=>r.action==='change');assert.equal(changed.conditions.meal_request,trip.revised_meal);assert.equal(changed.status,'confirmed');
 }
 if(trip.workflow==='withdraw_plan'){assert.equal(requests[0].status,'withdrawn');assert.equal(data.commitments.length,0);assert(data.needs.every(n=>n.conditions===null));}
 if(trip.workflow==='cancel_meal'){assert.equal(requests.at(-1).status,'confirmed');assert.equal(data.commitments[0].status,'cancelled');assert(data.needs.every(n=>n.conditions===null));}
 if(trip.workflow==='cancel_refused'){assert.equal(requests.at(-1).status,'declined');assert.equal(data.commitments[0].status,'active');assert(data.needs.every(n=>n.conditions===null));}
 if(['arrival_pending','meal_unanswered'].includes(trip.workflow)){assert.equal(requests[0].status,'submitted');assert.equal(requests[0].replies.length,0);assert.equal(data.commitments.length,0);}
 if(['arrival_refused','meal_refused'].includes(trip.workflow)){assert.equal(requests[0].status,'declined');assert.equal(data.commitments.length,0);}
 if(trip.workflow==='arrival_clarify'){assert.equal(requests[0].status,'needs_clarification');assert.equal(data.commitments.length,0);}
 return true;
}
module.exports={assertScenarioGoals};

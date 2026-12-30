'use strict';
function fail(code,message){throw Object.assign(new Error(message),{code});}
function apply(item,event){
  const p=event.payload,at=event.at;
  if(item.service_episode!==p.service_episode)fail('no_match','Inbound event belongs to another service episode.');
  const prior=(item.inbound_receipts||[]).find(r=>r.service_episode===p.service_episode);
  if(event.operation==='custody.collect'){
    // Retain completed receipts: a delayed pickup must not take an already
    // returned item out of household custody again.
    if(prior)fail('invalid_state','This visit already has a handover receipt.');
    if(item.custody!=='household')fail('invalid_state','Inbound collection requires household custody.');
    item.inbound_receipts ||= [];
    item.inbound_receipts.push({service_episode:p.service_episode,mode:'carrier',collected_at:at,received_at:null});
    item.custody='inbound_carrier';return;
  }
  if(prior?.received_at||item.custody==='workshop')fail('invalid_state','This visit has already reached the workshop.');
  if(!['household','inbound_carrier'].includes(item.custody))fail('invalid_state','Inbound receipt cannot override an active return.');
  if(item.custody==='inbound_carrier'&&(!prior||prior.mode!=='carrier'))fail('invalid_state','Carrier receipt requires a collection record.');
  if(prior&&Date.parse(at)<Date.parse(prior.collected_at))fail('invalid_time','Workshop receipt precedes collection.');
  const receipt=prior||{service_episode:p.service_episode,mode:'dropoff',collected_at:null,received_at:null};
  if(!prior){item.inbound_receipts ||= [];item.inbound_receipts.push(receipt);}
  receipt.received_at=at;item.received_at=at;item.custody='workshop';
}
module.exports={apply};

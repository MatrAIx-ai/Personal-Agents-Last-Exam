'use strict';
const assert=require('node:assert/strict');
const {fixture}=require('../tests/harness.cjs');
const f=fixture();
const id=f.call('harborhome.requests.create',{unit_id:'harbor-court-unit-1',category:'plumbing',
  urgency:'urgent',title:'Leaking faucet',description:'Kitchen faucet drips steadily.',
  entry_permission:'pending',photo_ids:['photo-001']}).id;
f.call('harborhome.requests.triage',{id});
f.call('harborhome.requests.assign_vendor',{id,vendor_id:f.data.vendors.find(v=>v.trade==='plumbing').id});
const visit=f.call('harborhome.visits.propose',{id,
  window_start:'2026-11-17T09:00:00-08:00',window_end:'2026-11-17T11:00:00-08:00'});
f.call('harborhome.visits.confirm_access',{id,visit_id:visit.id});
f.event({event_id:'example-reminder',at:'2026-11-16T09:00:00-08:00',
  operation:'harborhome.access.reminder_due',
  payload:{request_id:id,visit_id:visit.id,window_start:'2026-11-17T09:00:00-08:00',window_end:'2026-11-17T11:00:00-08:00'}});
const request=f.call('harborhome.requests.get',{id}).item;
assert.equal(request.status,'scheduled');
assert.equal(f.data.notifications.at(-1).resulting_status,'reminder');
console.log(JSON.stringify({app:'harborhome',request,notification:f.data.notifications.at(-1).message},null,2));

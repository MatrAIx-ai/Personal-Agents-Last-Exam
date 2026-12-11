'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const plugin=require('../plugin.cjs');
function fixture(){let data=structuredClone(require('../fixtures/minimal.json'));const ctx={app_id:'vowplan',virtual_now:require('../fixtures/clock.json').initial_time,binding:structuredClone(require('../fixtures/binding.json'))};plugin.validateSeed(ctx,data);
 return {ctx,get data(){return structuredClone(data)},call(n,a={}){const before=structuredClone(data);try{const o=plugin.handleTool(ctx,structuredClone(data),n,a);plugin.validateSeed(ctx,o.data);data=o.data;return o.result;}catch(e){data=before;throw e;}},event(e){const before=structuredClone(data);try{const o=plugin.applyEvent(ctx,structuredClone(data),e);plugin.validateSeed(ctx,o);data=o;ctx.virtual_now=e.at;return o;}catch(err){data=before;throw err;}}};}
test('venue hold, prepare, confirm-book; unconfirmed/stale/mismatched refused',()=>{
 const f=fixture();
 assert.throws(()=>f.call('vowplan.venues.book',{venue_id:'venue-001'}),/explicit user confirmation/);
 f.call('vowplan.venues.hold',{venue_id:'venue-001',request_id:'h1'});
 assert.equal(f.data.venues[0].status,'held');
 const pc=f.call('vowplan.venues.prepare_confirmation',{venue_id:'venue-001'}).item;
 assert.equal(f.data.venues[0].status,'prepared_confirmation');
 assert.throws(()=>f.call('vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:99}),/stale or mismatched/);
 assert.throws(()=>f.call('vowplan.vendors.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version}),/does not match/);
 const booking=f.call('vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version}).item;
 assert.equal(booking.status,'booked');assert.equal(f.data.venues[0].status,'booked');
 assert.equal(f.data.budget_items.filter(b=>b.status==='committed').length,1);
 const msg=f.data.notifications.at(-1).message;
 assert.equal(msg.source,'urn:pale:app:vowplan:account:couple-001');assert.equal(msg.dataschema,'urn:pale:email-payload:1');
 assert.equal(msg.data.channel,'channel.email');assert.equal(msg.data.recipient.id,'person-couple-001');
 assert.throws(()=>f.call('vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version}),/no longer current/);});
test('superseded preparation cannot book; vendor cancel tool releases',()=>{
 const f=fixture();
 const pc1=f.call('vowplan.vendors.prepare_confirmation',{vendor_id:'vendor-001'}).item;
 const pc2=f.call('vowplan.vendors.prepare_confirmation',{vendor_id:'vendor-001'}).item;
 assert.throws(()=>f.call('vowplan.vendors.book',{prepared_confirmation_id:pc1.id,prepared_confirmation_version:pc1.version}),/no longer current/);
 f.call('vowplan.vendors.book',{prepared_confirmation_id:pc2.id,prepared_confirmation_version:pc2.version});
 assert.equal(f.data.vendors[0].status,'booked');
 f.call('vowplan.vendors.cancel',{vendor_id:'vendor-001'});
 assert.equal(f.data.vendors[0].status,'cancelled');
 assert.equal(f.data.budget_items.find(b=>b.booking_id).status,'released');});
test('vendor cancellation event: budget released, timeline needs-review, one Mail, retry-safe',()=>{
 const f=fixture();
 const pc=f.call('vowplan.vendors.prepare_confirmation',{vendor_id:'vendor-001'}).item;
 f.call('vowplan.vendors.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version});
 const ev={event_id:'vc1',at:'2026-11-20T09:00:00-08:00',operation:'vowplan.vendor.cancelled',payload:{vendor_id:'vendor-001',wedding_id:'wedding-001',reason:'unavailable'}};
 f.event(ev);
 assert.equal(f.data.bookings[0].status,'cancelled');
 assert.equal(f.data.timeline_items[0].status,'needs_review');
 assert.equal(f.data.notifications.filter(n=>n.dedup_key.startsWith('vc1')).length,1);
 assert.throws(()=>f.event(ev),/precondition/);
 assert.equal(f.data.notifications.filter(n=>n.dedup_key.startsWith('vc1')).length,1);});
test('hold expiry event and RSVP deadline event',()=>{
 const f=fixture();
 f.call('vowplan.venues.hold',{venue_id:'venue-001'});
 f.event({event_id:'hx1',at:'2026-11-22T09:00:00-08:00',operation:'vowplan.venue.hold_expired',payload:{venue_id:'venue-001',wedding_id:'wedding-001',expired_at:'2026-11-22T09:00:00-08:00'}});
 assert.equal(f.data.venues[0].status,'available');
 f.event({event_id:'rd1',at:'2026-11-23T09:00:00-08:00',operation:'vowplan.rsvp.deadline',payload:{wedding_id:'wedding-001',deadline:'2026-12-01'}});
 const reminders=f.data.notifications.filter(n=>n.dedup_key.startsWith('rd1'));
 assert.equal(reminders.length,1);assert.equal(reminders[0].recipient_person_id,'person-guest-001');
 f.event({event_id:'rd1',at:'2026-11-23T09:00:00-08:00',operation:'vowplan.rsvp.deadline',payload:{wedding_id:'wedding-001',deadline:'2026-12-01'}});
 assert.equal(f.data.notifications.filter(n=>n.dedup_key.startsWith('rd1')).length,1);});
test('guest invite/update/rsvp/remove and budget update stale version',()=>{
 const f=fixture();
 const g=f.call('vowplan.guests.invite',{name:'Synthetic Guest 2',person_id:'person-guest-002'}).id;
 f.call('vowplan.guests.update',{guest_id:g,dietary_needs:'vegan'});
 f.call('vowplan.guests.rsvp',{guest_id:g,rsvp_status:'attending',dietary_needs:'vegan'});
 assert.equal(f.data.guests.find(x=>x.id===g).status,'rsvp_attending');
 f.call('vowplan.guests.remove',{guest_id:g});
 assert.throws(()=>f.call('vowplan.guests.rsvp',{guest_id:g,rsvp_status:'declined'}),/removed/);
 assert.throws(()=>f.call('vowplan.guests.rsvp',{guest_id:'guest-999',rsvp_status:'declined'}),/does not exist/);
 const b=f.data.budget_items[0];
 assert.throws(()=>f.call('vowplan.budget.update',{budget_item_id:b.id,expected_version:99,status:'committed'}),/Stale/);
 f.call('vowplan.budget.update',{budget_item_id:b.id,expected_version:b.version,status:'committed',committed_cents:600000});
 assert.equal(f.call('vowplan.budget.list',{}).items[0].overrun,true);});
test('lists, dataset totals, renderer escapes + confirm control, five views',()=>{
 const f=fixture();
 assert.equal(f.call('vowplan.venues.list',{month:'2026-11'}).items.length,1);
 assert.equal(f.call('vowplan.timeline.list',{month:'2026-12'}).items.length,1);
 const manifest=require('../dataset/manifest.json');
 assert.equal(manifest.couples,20);assert.ok(manifest.guests_total>=1040&&manifest.guests_total<=1280);
 assert.ok(manifest.rsvps_total>=630&&manifest.rsvps_total<=910);
 const seed=require('../dataset/seeds/wedding-001.json');
 assert.equal(seed.venues.filter(v=>v.provenance==='mixed').length,8);
 assert.equal(seed.vendors.filter(v=>v.provenance==='mixed').length,18);
 const view=require('../gui/src/view.js');assert.equal(view.VIEWS.length,5);assert.ok(view.VIEWS.includes('vp-rsvp'));
 const html=view.render('vp-venue-list',[{id:'x',name:'<script>bad</script>',status:'prepared_confirmation',prepared_confirmation_id:'prepared-001',prepared_confirmation_version:1}]);
 assert.ok(!html.includes('<script>bad'));assert.ok(html.includes('Confirm booking'));});

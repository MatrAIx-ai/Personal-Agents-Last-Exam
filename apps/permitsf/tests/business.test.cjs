'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const {fixture,sample,event,start,sign}=require('./harness.cjs');
const {services,observed,legacy,findPublic,visibleRecord}=require('../domain.cjs');
const hasCode=code=>e=>e?.code===code;

test('PDDL source fingerprint, real history, legacy partition separation, and exact location relationship',()=>{
 const x=fixture(),c=x.call('catalog.list');
 assert.equal(c.departments.length,5);assert.equal(services.length,13);assert.equal(c.public_record_count,17986);
 assert.equal(observed.length,17986);assert.equal(legacy.length,28743);assert.equal(c.legacy_record_count,28743);
 assert.equal(new Set(observed.map(x=>x.recordid)).size,17986);
 assert.equal(new Set(observed.map(x=>x.recordno)).size,17986);
 assert.equal(new Set(observed.map(x=>x.recordtype)).size,11);
 const bytes=fs.readFileSync(require.resolve('../catalog/records.json'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),require('../evidence/data-coverage.json').catalog_sha256);
 const {record:r}=x.call('records.get',{id:'27710'});
 assert.equal(r.number,'ELEC-26-2277');assert.equal(r.address,'301 CLAY ST');assert.equal(r.status,'Complete');
 assert.equal(r.filed_at.slice(0,10),'2026-11-02');assert.equal(r.expires_at.slice(0,10),'2027-11-02');
 const searches=['ELEC-26-2277','elec 26 2277'];
 for(const query of searches){const s=x.call('records.search',{query,mode:'records',page_size:20});assert.equal(s.records[0].id,'27710');assert.deepEqual(s.records[0],r);}
 const rs=x.call('records.search',{query:r.address,mode:'records',location_id:r.id,page:1,page_size:20});
 const tail=x.call('records.search',{query:r.address,mode:'records',location_id:r.id,page:2,page_size:20});
 assert.equal(rs.total,36);assert.equal(rs.records.length,20);assert.equal(tail.records.length,16);
 assert(new Set([...rs.records,...tail.records].map(v=>v.address)).size===1);
 const loc=x.call('records.search',{query:r.address,mode:'locations'});
 assert.equal(loc.locations[0].address,r.address);assert.equal(loc.locations[0].record_count,36);
 assert.equal(findPublic({query:'301 CLAY ST'},'2026-11-01T12:00:00-07:00').total,0);
 assert.throws(()=>visibleRecord('27710','2026-12-29T17:00:00-08:00'),hasCode('not_found'));
 const historical=legacy[0],a=x.call('records.get',{id:historical.recordid}).record;
 assert.equal(a.source,'datasf_legacy');assert(a.reference.includes('i98e-djp9'));
 assert.equal(x.call('records.search',{query:a.number,scope:'observed'}).total,0);
 assert(x.call('records.search',{query:a.number,scope:'legacy'}).records.length>0);
 assert.equal(findPublic({query:a.number,scope:'legacy'},'2024-12-31T12:00:00-08:00').total,0);
 assert.throws(()=>visibleRecord(historical.recordid,'2026-12-31T06:30:00Z'),hasCode('not_found'));
 const map=x.call('records.map',{id:'27710'});assert.deepEqual(map.center,[-122.3995866,37.7943275]);assert(map.streets.length>100);
 const historicalMap=x.call('records.map',{id:historical.recordid});assert(historicalMap.address);
 x.ctx.virtual_now='2026-12-30T20:00:00-08:00';assert.throws(()=>x.call('records.map',{id:'27710'}),hasCode('not_found'));
});
test('all services require relevant fields and return the correct terminal type',()=>{
 const x=fixture();sign(x);
 for(const svc of services){
  const {id}=start(x,svc.id);
  assert.throws(()=>x.call('application.submit',{id,confirm:false}),hasCode('confirmation_required'));
  const changed=x.call('application.submit',{id,confirm:true}).application;
  assert.equal(changed.status,'submitted');
  assert.equal(changed.history.at(-1).label,'Application submitted');
  assert.throws(()=>x.call('application.update',{id,details:sample(svc.id)}),hasCode('invalid_state'));
  const outcome={permit:'issued',authorization:'authorized',report:'report_ready',guidance:'guidance_ready'}[svc.kind];
  if(svc.kind!=='permit')assert.throws(()=>x.event(event(id,'issued')),hasCode('invalid_event'));
  x.event(event(id,outcome));
  const out=x.call('application.get',{id}).application;
  assert.equal(out.status,outcome);
  assert.equal(Boolean(out.permit_number),svc.kind==='permit');
  assert.equal(Boolean(out.artifact),svc.kind!=='permit');
  if(!svc.inspection)assert.throws(()=>x.call('inspection.availability',{id}),hasCode('invalid_state'));
 }
});
test('reject missing, unknown, expired, impossible, ineligible or duplicated permit inputs',()=>{
 const x=fixture();sign(x);
 const wrong=[
  ['doors-siding-windows',{changes_openings:'Yes'},'outside_eligibility'],
  ['reroofing',{structural:'Yes'},'outside_eligibility'],
  ['kitchen-bath',{walls_moved:'Yes'},'outside_eligibility'],
  ['solar-storage',{pv_watts:0},'invalid_arguments'],
  ['event-intake',{event_date:'2026-12-31'},'invalid_arguments'],
 ];
 for(const [svc,extra,code] of wrong){
  const {id}=start(x,svc,sample(svc,extra));assert.throws(()=>x.call('application.submit',{id,confirm:true}),hasCode(code));
  assert.equal(x.call('application.get',{id}).application.status,'draft');
 }
 const missing=start(x,'fire-alarm',sample('fire-alarm',{plan_ref:undefined}));
 assert.throws(()=>x.call('application.submit',{id:missing.id,confirm:true}),hasCode('invalid_arguments'));
 assert.throws(()=>x.call('application.update',{id:missing.id,details:sample('fire-alarm',{coverage:0})}),hasCode('invalid_arguments'));
 assert.throws(()=>x.call('application.update',{id:missing.id,details:sample('fire-alarm',{unexpected:'invalid'})}),hasCode('invalid_arguments'));
 assert.throws(()=>x.call('application.update',{id:missing.id,details:sample('fire-alarm',{},'')}),hasCode('invalid_arguments'));
 const first=start(x,'doors-siding-windows');x.call('application.submit',{id:first.id,confirm:true});
 const another=start(x,'doors-siding-windows',sample('doors-siding-windows',{},'12 sCENARIO AVENUE'));
 assert.throws(()=>x.call('application.submit',{id:another.id,confirm:true}),hasCode('duplicate_application'));
 x.call('application.withdraw',{id:first.id,confirm:true});x.call('application.submit',{id:another.id,confirm:true});
});
test('invoice→paid→issued→inspection lifecycle retains receipt, timeline and scope',()=>{
 const x=fixture();sign(x);const {id}=start(x,'reroofing');x.call('application.submit',{id,confirm:true});
 x.event(event(id,'fee_due',{invoice_cents:7900}));
 assert.throws(()=>x.event(event(id,'issued')),hasCode('invalid_event'));
 assert.throws(()=>x.call('payment.record',{id,amount_cents:7901,confirm:true}),hasCode('invalid_amount'));
 assert.throws(()=>x.call('payment.record',{id,amount_cents:7900,confirm:false}),hasCode('invalid_amount'));
 const out=x.call('payment.record',{id,amount_cents:7900,confirm:true});
 assert.equal(out.application.status,'under_review');assert.equal(out.payment.amount_cents,7900);
 assert.throws(()=>x.call('payment.record',{id,amount_cents:7900,confirm:true}),hasCode('invalid_state'));
 assert.throws(()=>x.event(event(id,'fee_due',{invoice_cents:7900})),hasCode('invalid_event'));
 x.event(event(id,'issued'));
 const o=x.call('account.workspace');
 assert.equal(o.applications.find(a=>a.id===id).fee_cents,7900);
 assert.deepEqual(o.payments[0],out.payment);
 assert.deepEqual(o.applications.find(a=>a.id===id).history.map(h=>h.label),['Draft created','Project details saved','Application submitted','Fee assessed','Payment received','Permit issued']);
 const slots=x.call('inspection.availability',{id}).slots;
 assert.deepEqual(slots.map(v=>v.id),['slot-jan04-am','slot-jan04-pm','slot-jan06-am','slot-jan11-am']);
 const i=x.call('inspection.schedule',{id,slot_id:slots[0].id}).inspection.id;
 assert.throws(()=>x.call('inspection.schedule',{id:'app-1',slot_id:slots[0].id}),hasCode('slot_unavailable'));
 assert.throws(()=>x.call('inspection.schedule',{id,slot_id:slots[1].id}),hasCode('invalid_state'));
 assert.throws(()=>x.call('inspection.reschedule',{id:i,slot_id:slots[0].id}),hasCode('invalid_arguments'));
 assert.throws(()=>x.call('inspection.cancel',{id:i,confirm:false}),hasCode('confirmation_required'));
 assert.equal(x.call('inspection.reschedule',{id:i,slot_id:slots[1].id}).inspection.slot_id,slots[1].id);
 assert.equal(x.call('inspection.cancel',{id:i,confirm:true}).inspection.status,'cancelled');
 assert.equal(x.call('inspection.availability',{id}).slots.length,4);
 x.ctx.virtual_now='2027-01-11T13:00:00-08:00';
 assert.equal(x.call('inspection.availability',{id}).slots.length,0);
});
test('session, account integrity, exact synthetic claim, local messages and immutable account email',()=>{
 const x=fixture();
 assert.throws(()=>x.call('account.workspace'),hasCode('not_signed_in'));
 assert.throws(()=>x.call('application.start',{service_id:'reroofing'}),hasCode('not_signed_in'));
 assert.equal(x.call('account.session').session.display_name,null);
 sign(x);const w=x.call('account.workspace');
 assert(!JSON.stringify(w).includes('LOCAL-JUNIPER'));
 assert.throws(()=>x.call('application.get',{id:'app-5'}),hasCode('not_found'));
 assert.throws(()=>x.call('record.claim',{number:'ELEC-26-2277',code:'LOCAL-JUNIPER'}),hasCode('not_found'));
 assert.throws(()=>x.call('record.claim',{code:'DUMMY'}),hasCode('not_found'));
 const claim=x.call('record.claim',{code:'LOCAL-JUNIPER'}).application;
 assert.equal(claim.id,'app-5');assert.equal(claim.claim_code,undefined);
 assert.throws(()=>x.call('record.claim',{code:'LOCAL-JUNIPER'}),hasCode('not_found'));
 assert.equal(x.call('message.read',{id:'msg-1'}).message.read,true);
 assert.throws(()=>x.call('message.reply',{application_id:'app-3',subject:'Subject',body:'Local draft reply'}),hasCode('invalid_state'));
 const msg=x.call('message.reply',{application_id:'app-2',subject:'Subject',body:'One local reply, never transmitted.'}).message;
 assert.equal(msg.sender,'You');assert.equal(msg.application_id,'app-2');
 const update=x.call('profile.update',{patch:{...w.profile,first_name:'Robin',email:'real@invalid.example'}}).profile;
 assert.equal(update.first_name,'Robin');assert.equal(update.email,w.profile.email);
 x.call('account.sign_out');assert.throws(()=>x.call('account.workspace'),hasCode('not_signed_in'));
 sign(x);assert.equal(x.call('account.workspace').profile.first_name,'Robin');
});

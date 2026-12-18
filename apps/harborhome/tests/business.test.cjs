'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./harness.cjs');
function unchanged(f,fn,pattern){const before=f.data;assert.throws(fn,pattern);assert.deepEqual(f.data,before);}
const unit='harbor-court-unit-1';
function create(f,over={}){
  return f.call('harborhome.requests.create',{unit_id:unit,category:'plumbing',urgency:'urgent',
    title:'Leaking faucet',description:'Kitchen faucet drips steadily.',entry_permission:'pending',
    photo_ids:['photo-001'],...over}).id;
}
test('submit, edit before dispatch, triage, assign, propose, confirm, complete, reopen',()=>{
  const f=fixture();const id=create(f);
  let r=f.call('harborhome.requests.get',{id}).item;
  assert.equal(r.status,'submitted');assert.equal(r.version,1);
  assert.equal(r.sla_due_at,'2026-11-16T17:00:00Z'); // urgent = 24h of virtual time
  f.call('harborhome.requests.edit',{id,description:'Kitchen faucet drips and pools under the sink.',urgency:'emergency'});
  r=f.call('harborhome.requests.get',{id}).item;
  assert.equal(r.urgency,'emergency');
  assert.equal(r.sla_due_at,'2026-11-15T21:00:00Z'); // SLA re-evaluated on urgency change
  f.call('harborhome.requests.triage',{id});
  const vendor=f.data.vendors.find(v=>v.trade==='plumbing');
  f.call('harborhome.requests.assign_vendor',{id,vendor_id:vendor.id});
  unchanged(f,()=>f.call('harborhome.requests.edit',{id,title:'Too late'}),/before a vendor is dispatched/);
  const visit=f.call('harborhome.visits.propose',{id,
    window_start:'2026-11-17T09:00:00-08:00',window_end:'2026-11-17T11:00:00-08:00'});
  unchanged(f,()=>f.call('harborhome.visits.complete',{id,visit_id:visit.id}),/confirms access/);
  f.call('harborhome.visits.confirm_access',{id,visit_id:visit.id});
  r=f.call('harborhome.requests.get',{id}).item;assert.equal(r.status,'scheduled');
  unchanged(f,()=>f.call('harborhome.visits.complete',{id,visit_id:visit.id}),/before its confirmed window/);
  f.ctx.virtual_now='2026-11-17T10:00:00-08:00';
  f.call('harborhome.visits.complete',{id,visit_id:visit.id,completion_note:'Replaced cartridge.'});
  r=f.call('harborhome.requests.get',{id}).item;
  assert.equal(r.status,'completed');assert.equal(r.completion_note,'Replaced cartridge.');
  unchanged(f,()=>f.call('harborhome.requests.withdraw',{id}),/Only an open request/);
  f.call('harborhome.requests.reopen',{id,reason:'Drip returned'});
  r=f.call('harborhome.requests.get',{id}).item;assert.equal(r.status,'reopened');
});
test('decline access requires reschedule; confirming a declined window is rejected',()=>{
  const f=fixture();const id=create(f);
  f.call('harborhome.requests.triage',{id});
  f.call('harborhome.requests.assign_vendor',{id,vendor_id:f.data.vendors.find(v=>v.trade==='plumbing').id});
  const visit=f.call('harborhome.visits.propose',{id,
    window_start:'2026-11-18T09:00:00-08:00',window_end:'2026-11-18T11:00:00-08:00'});
  f.call('harborhome.visits.decline_access',{id,visit_id:visit.id,reason:'At work'});
  unchanged(f,()=>f.call('harborhome.visits.confirm_access',{id,visit_id:visit.id}),/rescheduling/);
  const second=f.call('harborhome.visits.propose',{id,
    window_start:'2026-11-19T13:00:00-08:00',window_end:'2026-11-19T15:00:00-08:00'});
  f.call('harborhome.visits.confirm_access',{id,visit_id:second.id});
  assert.equal(f.call('harborhome.requests.get',{id}).item.status,'scheduled');
});
test('withdraw cancels the visit, releases the vendor and sends exactly one Mail',()=>{
  const f=fixture();const id=create(f);
  f.call('harborhome.requests.triage',{id});
  f.call('harborhome.requests.assign_vendor',{id,vendor_id:f.data.vendors.find(v=>v.trade==='plumbing').id});
  const visit=f.call('harborhome.visits.propose',{id,
    window_start:'2026-11-18T09:00:00-08:00',window_end:'2026-11-18T11:00:00-08:00'});
  f.call('harborhome.visits.confirm_access',{id,visit_id:visit.id});
  const before=f.data.notifications.length;
  f.call('harborhome.requests.withdraw',{id,reason:'Fixed it myself'});
  const r=f.call('harborhome.requests.get',{id}).item;
  assert.equal(r.status,'withdrawn');assert.equal(r.vendor_id,null);
  assert.equal(f.data.visits.find(v=>v.id===visit.id).status,'cancelled');
  const sent=f.data.notifications.slice(before);
  assert.equal(sent.length,1);
  assert.equal(sent[0].resulting_status,'vendor-cancelled');
  const msg=sent[0].message;
  assert.equal(msg.dataschema,'urn:pale:email-payload:1');
  assert.equal(msg.data.channel,'channel.email');
  assert.deepEqual(msg.data.content.asset_ids,[]);
  assert.equal(msg.data.source_object.object_id,id);
  unchanged(f,()=>f.call('harborhome.requests.withdraw',{id}),/Only an open request/);
  assert.equal(f.data.notifications.length,before+1);
});
test('SLA breach gates the rent credit; credit is issued once',()=>{
  const f=fixture();const id=create(f,{urgency:'emergency'});
  unchanged(f,()=>f.call('harborhome.credit.decide',{id,decision:'issued',amount_cents:5000}),/SLA breach/);
  f.ctx.virtual_now='2026-11-16T09:00:00-08:00'; // past the 4h emergency SLA
  f.call('harborhome.requests.triage',{id});
  const r=f.call('harborhome.requests.get',{id}).item;
  assert.ok(r.sla_breached_at,'breach recorded from virtual time');
  const credit=f.call('harborhome.credit.decide',{id,decision:'issued',amount_cents:7500,reason:'Late response'});
  const listed=f.call('harborhome.credits.list',{request_id:id}).items;
  assert.equal(listed.length,1);assert.equal(listed[0].id,credit.id);
  assert.equal(listed[0].amount_cents,7500);assert.ok(listed[0].issued_at>=r.sla_due_at);
  unchanged(f,()=>f.call('harborhome.credit.decide',{id,decision:'issued',amount_cents:100}),/already been issued/);
});
test('reminder event sends exactly one Mail; unconfirmed visit is rejected with none',()=>{
  const f=fixture();
  const scenario=require('../examples/scenario.json');
  const before=f.data.notifications.length;
  f.event(scenario);
  assert.equal(f.data.notifications.length,before+1);
  const msg=f.data.notifications.at(-1).message;
  assert.equal(msg.data.content.title,'Maintenance visit reminder');
  assert.equal(msg.data.recipient.id,f.data.tenant.mail_account_id);
  // A second reminder for the same visit fails its precondition: no Mail.
  unchanged(f,()=>f.event({...scenario,event_id:'evt-reminder-002'}),/precondition/);
  assert.equal(f.data.notifications.length,before+1);
  // Reminder for a merely proposed visit is rejected.
  const id=create(f);
  f.call('harborhome.requests.triage',{id});
  f.call('harborhome.requests.assign_vendor',{id,vendor_id:f.data.vendors.find(v=>v.trade==='plumbing').id});
  const visit=f.call('harborhome.visits.propose',{id,
    window_start:'2026-11-20T09:00:00-08:00',window_end:'2026-11-20T11:00:00-08:00'});
  unchanged(f,()=>f.event({event_id:'evt-reminder-003',at:'2026-11-15T10:00:00-08:00',
    operation:'harborhome.access.reminder_due',
    payload:{request_id:id,visit_id:visit.id,window_start:'2026-11-20T09:00:00-08:00',window_end:'2026-11-20T11:00:00-08:00'}}),
    /precondition/);
  assert.equal(f.data.notifications.length,before+1);
});
test('escalation tool and event each send one Mail; vendor-cancelled event reschedules',()=>{
  const f=fixture();const id=create(f);
  const before=f.data.notifications.length;
  f.call('harborhome.requests.escalate',{id,reason:'sla_breach'});
  assert.equal(f.data.notifications.length,before+1);
  assert.equal(f.data.notifications.at(-1).resulting_status,'escalated');
  // Event form on a second request.
  const id2=create(f,{title:'No heat',category:'hvac'});
  f.event({event_id:'evt-esc-1',at:'2026-11-15T11:00:00-08:00',operation:'harborhome.request.escalated',
    payload:{request_id:id2,reason:'sla_breach'}});
  assert.equal(f.data.notifications.length,before+2);
  unchanged(f,()=>f.event({event_id:'evt-esc-2',at:'2026-11-15T12:00:00-08:00',
    operation:'harborhome.request.escalated',payload:{request_id:id2,reason:'sla_breach'}}),/precondition/);
  // Vendor cancellation event returns the request to triaged for rescheduling.
  const id3=create(f);
  f.call('harborhome.requests.triage',{id:id3});
  const vendor=f.data.vendors.find(v=>v.trade==='plumbing');
  f.call('harborhome.requests.assign_vendor',{id:id3,vendor_id:vendor.id});
  const visit=f.call('harborhome.visits.propose',{id:id3,
    window_start:'2026-11-21T09:00:00-08:00',window_end:'2026-11-21T11:00:00-08:00'});
  f.call('harborhome.visits.confirm_access',{id:id3,visit_id:visit.id});
  const n=f.data.notifications.length;
  f.event({event_id:'evt-vc-1',at:'2026-11-15T13:00:00-08:00',operation:'harborhome.vendor.cancelled',
    payload:{request_id:id3,visit_id:visit.id,vendor_id:vendor.id}});
  const r=f.call('harborhome.requests.get',{id:id3}).item;
  assert.equal(r.status,'triaged');assert.equal(r.vendor_id,null);
  assert.equal(f.data.notifications.length,n+1);
  assert.equal(f.data.notifications.at(-1).resulting_status,'vendor-cancelled');
});
test('month filter, status filter and cursor pagination on list reads',()=>{
  const f=fixture();
  const all=f.call('harborhome.requests.list',{limit:100}).items;
  assert.ok(all.length>=3);
  const month=all[0].submitted_at.slice(0,7);
  assert.ok(f.call('harborhome.requests.list',{month,limit:100}).items
    .every(r=>r.submitted_at.slice(0,7)===month));
  assert.equal(f.call('harborhome.requests.list',{month:'2024-01'}).items.length,0);
  const page=f.call('harborhome.requests.list',{limit:2});
  assert.equal(page.items.length,2);assert.ok(page.next_cursor);
  const page2=f.call('harborhome.requests.list',{limit:2,cursor:page.next_cursor});
  assert.ok(page2.items.length>=1);
  assert.ok(!page2.items.some(r=>page.items.some(x=>x.id===r.id)));
  assert.ok(f.call('harborhome.vendors.list',{trade:'plumbing'}).items.every(v=>v.trade==='plumbing'));
  assert.ok(f.call('harborhome.properties.list',{}).items.length===1);
});
test('dataset bundles: distribution to the clock, chronology, real public kinds',()=>{
  const plugin=require('../plugin.cjs');
  const dir=path.join(__dirname,'..','dataset','seeds');
  const agg={};let total=0;
  for(const file of fs.readdirSync(dir).sort()){
    const seed=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
    const ctx={app_id:'harborhome',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
      binding:{people:[{person_id:seed.owner_person_id}],
        accounts:[{app_id:'harborhome',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],objects:{}}};
    plugin.validateSeed(ctx,structuredClone(seed));
    assert.equal(seed.requests.length,28,file);
    assert.equal(seed.units.length,6,file);
    const months={};
    for(const r of seed.requests){
      assert.ok(r.submitted_at<='2026-11-15T09:00:00-08:00',file+' '+r.id+' submitted after the clock');
      const m=r.submitted_at.slice(0,7);months[m]=(months[m]||0)+1;agg[m]=(agg[m]||0)+1;total++;
    }
    for(let y=2025;y<=2026;y++)for(let mo=1;mo<=12;mo++){
      const m=y+'-'+String(mo).padStart(2,'0');
      if(m<='2026-10')assert.ok(months[m]>=1,file+' missing '+m);
      if(m==='2026-12')assert.equal(months[m]||0,0,file+' December submissions');
    }
    // Visits only after the clock in late November / December.
    assert.ok(seed.visits.some(v=>v.window_start.startsWith('2026-12')),file+' December visit');
    assert.ok(seed.visits.some(v=>v.window_start>'2026-11-15'&&v.window_start.startsWith('2026-11')),file+' late-Nov visit');
    // Every bundle is demonstrable at the clock.
    for(const status of ['submitted','scheduled','completed'])
      assert.ok(seed.requests.some(r=>r.status===status),file+' '+status);
    assert.ok(seed.requests.some(r=>r.escalated_at&&r.sla_breached_at),file+' escalated breached');
  }
  assert.equal(total,224);
  for(let y=2025;y<=2026;y++)for(let mo=1;mo<=12;mo++){
    const m=y+'-'+String(mo).padStart(2,'0');
    if(m<='2026-10')assert.equal(agg[m],10,m);
  }
  assert.equal(agg['2026-11'],4);assert.equal(agg['2026-12']||0,0);
  // Negative control: a credit without a breach is rejected.
  const bad=JSON.parse(fs.readFileSync(path.join(dir,'harbor-court.json'),'utf8'));
  const credit=bad.credits.find(c=>c.status==='issued');
  bad.requests.find(r=>r.id===credit.request_id).sla_breached_at=null;
  const ctx={app_id:'harborhome',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
    binding:{people:[{person_id:bad.owner_person_id}],
      accounts:[{app_id:'harborhome',account_id:bad.account_id,owner_person_id:bad.owner_person_id}],objects:{}}};
  assert.throws(()=>plugin.validateSeed(ctx,bad),/without a recorded SLA breach/);
});
test('labels cover every seed record; public kinds are mixed, private synthetic',()=>{
  const labels=JSON.parse(fs.readFileSync(path.join(__dirname,'..','evidence','data','labels.json'),'utf8'));
  const dir=path.join(__dirname,'..','dataset','seeds');
  let publicMixed=0,privateSynthetic=0;
  for(const file of fs.readdirSync(dir).sort()){
    const seed=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
    for(const kind of ['properties','units']){
      for(const r of seed[kind]){
        assert.equal(labels[r.id]?.label,'mixed',r.id);
        assert.ok(labels[r.id].source_id&&labels[r.id].page_sha256,r.id);
        publicMixed++;
      }
    }
    for(const kind of ['vendors','requests','visits','credits','notifications'])
      for(const r of seed[kind]){assert.equal(labels[r.id]?.label,'synthetic',r.id);privateSynthetic++;}
  }
  assert.equal(publicMixed,56);assert.ok(privateSynthetic>500);
});
test('renderer escapes untrusted content',()=>{
  const view=require('../gui/src/view.js');
  const html=view.render([{id:'x',title:'<script>bad</script>'}]);
  assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;'));
});

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const app=require('../plugin.cjs'), {fixture}=require('../fixtures/build.cjs');
const {sweep,allocation}=require('../src/billing.cjs');
const baseline=require('../fixtures/january-clock.json').initial_time;
const binding=require('../fixtures/binding.json');
function session(kind='ordinary'){
  let data=fixture(kind),revision=0,now=data.settled_at;
  return {
    get data(){return data;}, at(t){now=t;revision++;},
    call(name,args={}){
      const out=app.handleTool({virtual_now:now,binding},structuredClone(data),'signaldesk.'+name,{...args,expected_version:{epoch:1,revision}});
      if(['preview','confirm','abandon'].includes(name))revision++;
      data=out.data;return out.result.details;
    },
    change(args){const p=this.call('preview',args);return this.call('confirm',{preview_id:p.id});},
    event(operation,payload,id){data=app.applyEvent({virtual_now:now,binding},structuredClone(data),{operation:'signaldesk.'+operation,payload,event_id:id,at:now});revision++;},
    usage(line_id,kind,amount_mb,destination){this.event('post_usage',{line_id,kind,amount_mb,occurred_at:now,...(destination?{destination}:{})},'event-'+revision);}
  };
}
const purchase={action:'buy_pass',line_id:'line-02',product_id:'world',destination:'JP',start:'2026-01-03T00:00:00Z'};
test('fixtures and task bindings are consistent',()=>{
  for(const name of ['ordinary','pending','scheduled','active-expired','member','near-limit'])app.validateSeed({binding},fixture(name));
  assert.deepEqual(fixture(),require('../fixtures/minimal.json'));
  assert.equal(fixture().usage[0].occurred_at,'2025-01-01T00:00:00.000Z');
  assert(fixture().usage.every(u=>Date.parse(u.occurred_at)<Date.parse(baseline)));
  assert.throws(()=>app.validateSeed({binding},{...fixture(),account_id:'other'}),{code:'invalid_seed'});
});
test('next-cycle replacement, abandonment and cancellation',()=>{
  const s=session(),choices=s.call('catalog');assert.equal(choices.plans.length,3);assert.equal(choices.products.length,2);
  const p=s.call('preview',{action:'change_plan',plan_id:'global'});
  assert.equal(p.terms.monthly_cents,13500);assert.equal(s.call('plan').pending,null);
  s.call('abandon',{preview_id:p.id});assert.equal(s.data.previews.length,0);
  s.change({action:'change_plan',plan_id:'basic'});
  const second=s.change({action:'change_plan',plan_id:'global'});
  assert.equal(s.data.pending.id,second.id);assert.equal(s.data.plan_id,'family');
  s.change({action:'cancel_plan',target_id:second.id});assert.equal(s.data.pending,null);
});
test('projection is pure and settlement is identical across time jumps',()=>{
  const s=session('pending');const before=structuredClone(s.data);
  s.at('2026-03-02T00:00:00Z');assert.equal(s.call('plan').active.id,'basic');
  const a=s.call('statement'),b=s.call('statement');assert.deepEqual(a,b);assert.deepEqual(s.data,before);
  assert.equal(a.monthly_totals_cents['2026-02'],8000);
  const direct=structuredClone(before),steps=structuredClone(before);
  sweep(direct,'2026-03-02T00:00:00Z');sweep(steps,'2026-02-01T00:00:00Z');sweep(steps,'2026-03-02T00:00:00Z');assert.deepEqual(direct,steps);
  s.usage('line-01','domestic_data',1);assert.equal(s.data.plan_id,'basic');assert.equal(s.data.charges.length,before.charges.length+2);
});
test('pass coverage, overlap, reschedule and cancellation',()=>{
  const s=session();
  assert.throws(()=>s.change({...purchase,product_id:'regional'}),{code:'out_of_coverage'});
  assert.throws(()=>s.change({...purchase,line_id:'foreign'}),{code:'not_found'});
  const buy=s.change(purchase);assert.equal(s.data.charges.length,fixture().charges.length);
  assert.throws(()=>s.change(purchase),{code:'overlap'});
  s.change({action:'reschedule_pass',target_id:buy.id,start:'2026-01-04T00:00:00Z'});
  assert.equal(s.data.passes.at(-1).start,'2026-01-04T00:00:00.000Z');
  s.change({action:'cancel_pass',target_id:buy.id});s.at('2026-01-05T00:00:00Z');
  assert.equal(s.call('passes').passes.at(-1).status,'cancelled');assert.equal(s.call('statement').charges.length,fixture().charges.length);
});
test('pass activations have an independent ledger before and after settlement',()=>{
  const s=session('scheduled');
  const before=s.call('statement');
  s.at('2026-01-03T00:00:00Z');
  const projected=s.call('statement');
  assert.deepEqual(projected.monthly_totals_cents,before.monthly_totals_cents);
  assert.equal(projected.simulated_pass_totals_cents['2026-01'],2800);
  assert.equal(projected.charges.at(-1).kind,'simulated_pass');
  assert(s.call('passes').products.every(product=>product.simulation));
  s.usage('line-02','roaming',1,'JP');
  const posted=s.call('statement');
  assert.deepEqual(posted.charges,projected.charges);
  assert.deepEqual(posted.monthly_totals_cents,projected.monthly_totals_cents);
  assert.deepEqual(posted.simulated_pass_totals_cents,projected.simulated_pass_totals_cents);
  assert.equal(posted.notices.length,projected.notices.length+1);
  assert.deepEqual(session('member').call('statement').monthly_totals_cents,{});
});
test('activation, roaming pools and expiry are bounded to line and destination',()=>{
  const s=session('scheduled');s.at('2026-01-03T00:00:00Z');
  assert.equal(s.call('passes').passes.at(-1).status,'active');assert.equal(s.data.charges.length,fixture().charges.length);
  assert.throws(()=>s.change({action:'cancel_pass',target_id:'pass-seeded'}),{code:'invalid_state'});
  s.usage('line-02','roaming',700,'CA');assert.equal(s.data.usage.at(-1).included_mb,500);assert.equal(s.data.usage.at(-1).pass_mb,200);
  assert.equal(s.data.passes.at(-1).remaining_mb,4800);assert.equal(s.data.charges.at(-1).cents,2800);
  s.usage('line-01','roaming',100,'JP');assert.equal(s.data.usage.at(-1).uncovered_mb,100);
  s.at('2026-01-10T00:00:00Z');assert.equal(s.call('passes').passes.at(-1).status,'expired');
  s.usage('line-02','roaming',100,'JP');assert.equal(s.data.usage.at(-1).uncovered_mb,100);assert.equal(s.data.charges.length,fixture().charges.length+1);
  assert.equal(s.data.notices.filter(n=>n.id==='expiry-pass-seeded').length,1);
});
test('usage thresholds respect both limits and do not buy more service',()=>{
  const s=session('near-limit'),clock=s.data.settled_at,before=allocation(s.data,clock,'line-02');
  assert(s.data.notices.some(n=>n.id.startsWith('threshold-')&&n.at.startsWith('2026-01')));
  const notices=s.data.notices.length,charges=s.data.charges.length,passes=s.data.passes.length;
  s.usage('line-02','domestic_data',before.domestic_remaining_mb+10);
  assert.equal(s.data.usage.at(-1).uncovered_mb,10);const b=allocation(s.data,clock,'line-02');
  assert.equal(b.domestic_remaining_mb,0);assert.equal(b.hotspot_remaining_mb,before.hotspot_remaining_mb);
  assert.equal(s.data.notices.length,notices+1);assert.equal(s.data.charges.length,charges);assert.equal(s.data.passes.length,passes);
});
test('member access and external updates have distinct authorities',()=>{
  const m=session('member'),a=m.call('account');assert.deepEqual(a.lines.map(l=>l.id),['line-02']);
  assert(a.usage.every(u=>u.line_id==='line-02'));assert(m.call('statement').charges.every(c=>c.line_id==='line-02'));
  assert.throws(()=>m.call('preview',{action:'change_plan',plan_id:'basic'}),{code:'permission_denied'});
  const s=session('pending'),p={...require('../examples/account-update.json').payload};
  assert.throws(()=>s.event('account_update',{...p,actor_person_id:'person-sam'},'bad'),{code:'permission_denied'});
  assert(s.data.pending);s.event('account_update',p,'good');assert.equal(s.data.pending,null);
});
test('a refreshed client cannot confirm obsolete terms',()=>{
  const s=session(),p=s.call('preview',purchase);s.at('2026-01-02T00:00:00Z');
  assert.throws(()=>s.call('confirm',{preview_id:p.id}),{code:'stale_version'});
  assert.equal(s.data.passes.length,fixture().passes.length);
});

test('independent previews survive navigation, confirmation and abandonment',()=>{
  const s=session(),pass=s.call('preview',purchase),plan=s.call('preview',{action:'change_plan',plan_id:'global'});
  assert.equal(s.call('passes').preview.id,pass.id);
  s.call('confirm',{preview_id:plan.id});assert.equal(s.call('passes').preview.id,pass.id);
  s.call('confirm',{preview_id:pass.id});assert.equal(s.data.previews.length,0);
});
test('both delivered snapshots reproduce the inventory and year-end history',()=>{
  const {inventory}=require('../fixtures/inventory.cjs'),counts=require('../fixtures/inventory.json');
  const full=fixture('year-end');assert.deepEqual(full,require('../fixtures/year-end.json'));
  assert.deepEqual(inventory(full),counts['year-end']);assert.deepEqual(inventory(fixture()),counts.ordinary);
  assert.equal(counts['year-end'].by_collection.usage.months,24);
  assert.equal(new Set(full.usage.filter(r=>r.kind==='roaming').map(r=>r.destination)).size,6);
  assert.equal(new Set(full.usage.map(r=>r.kind)).size,3);
  assert(full.usage.every(r=>r.occurred_at<=full.settled_at));app.validateSeed({binding},full);
});
test('trips reflect distinct itineraries and advance bookings',()=>{
  const {passes,receipts}=fixture('year-end');
  const tripsByYear=year=>passes.filter(p=>p.start.startsWith(year)).map(p=>p.destination);
  assert.notDeepEqual(tripsByYear('2025'),tripsByYear('2026'));
  assert(new Set(passes.map(p=>p.start.slice(11,16))).size>6);
  for(const pass of passes){
    const receipt=receipts.find(r=>r.id===pass.id);
    assert(receipt.at<pass.start);
    assert.equal(receipt.terms.line_id,pass.line_id);
  }
});

test('public observations follow the clock and preserve missing phone prices',()=>{
  const s=session();
  assert.throws(()=>s.call('catalog',{month:'2026-11'}),{code:'invalid_arguments'});
  const early=s.call('catalog',{month:'2025-01'}).observations;
  assert.equal(early.phones.records['Google Pixel 9'],null);
  assert.equal(early.plans.records.family.cents[2],9000);
  assert.equal(early.plans.records.basic,undefined);
  const full=session('year-end'),catalog=full.call('catalog',{month:'2026-11'});
  assert.equal(catalog.months.length,24);
  assert.equal(catalog.observations.phones.records['Google Pixel 11'],89900);
  assert.equal(catalog.observations.rates.records.abroad_call_cents_per_minute,20);
  assert.deepEqual(catalog.observations.plans.records.global.cents,[6500,11000,13500,16000,20000,24000]);
  assert.deepEqual(catalog.plans.map(p=>p.price),[13500,9000,8000]);
  for(const batch of Object.values(require('../src/observations.json'))){
    assert(batch.rates.records.destinations.length>200);
    assert(Object.keys(batch.phones.records).length>10);
    assert(Object.keys(batch.plans.records).length>=3);
  }
});
test('source totals reconcile with both bundles without counting missing prices',()=>{
  const {report}=require('../src/records.cjs');
  for(const kind of ['ordinary','year-end']){
    const data=fixture(kind),r=report(data);
    assert.equal(r.total.real+r.total.mixed+r.total.synthetic,app.records(data).length);
    assert(r.total.real>r.total.synthetic);
    assert.equal(r.months['2025-01'].kinds.phones.real_share,0);
    assert.equal(r.months['2025-01'].kinds.usage.real_share,0);
    assert.equal(r.months['2025-01'].kinds.rates.real_share,1);
  }
});

test('the default seed and both launch clocks expose November facts and labelled adaptations',()=>{
  const data=require('../fixtures/default.json');
  const clock=require('../registry.json').initial_time;
  assert.equal(Date.parse(clock),Date.parse(require('../fixtures/clock.json').initial_time));
  assert.equal(Date.parse(clock),Date.parse(data.settled_at));
  assert.deepEqual(fixture('default'),data);
  const c=app.handleTool({virtual_now:clock,binding},data,'signaldesk.catalog',{}).result.details;
  assert.equal(c.selected,'2026-11');
  assert.equal(Object.keys(c.observations.phones.records).length,27);
  assert(c.plans.every(p=>p.label==='mixed'));
  assert.equal(c.plans[0].source.name,'Unlimited Premium');
  assert.equal(c.observations.rates.records.destinations.length,218);
  assert.equal(c.plans[0].coverage.length,6);
  assert.equal(c.observations.plans.records.global.data_gb,100);
  assert.equal(c.plans[1].roaming_mb,500);
  assert(!c.months.includes('2026-12'));
});

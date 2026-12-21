'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./harness.cjs');
const kale=f=>f.data.products.find(p=>p.name==='Green Curly Kale');
const spinach=f=>f.data.products.find(p=>p.name==='Spinach');
const eggs=f=>f.data.products.find(p=>p.name==='Pasture-raised Brown Eggs');

test('catalogue reads: featured, category, search, add-ons, taxonomy',()=>{
  const f=fixture();
  const featured=f.call('harvestshare.products.list',{featured:true,limit:100});
  assert.ok(featured.items.length>=10&&featured.items.every(p=>p.featured));
  const fruit=f.call('harvestshare.products.list',{category_id:'cat-fruit',limit:100});
  assert.equal(fruit.total,48); // whole public fruit category
  const search=f.call('harvestshare.products.list',{query:'kale'});
  assert.deepEqual(search.items.map(p=>p.name),['Green Curly Kale']);
  const addons=f.call('harvestshare.addons.list',{limit:100});
  assert.ok(addons.items.some(p=>p.name==='Pasture-raised Brown Eggs'));
  assert.ok(!addons.items.some(p=>p.category_id==='cat-fruit'));
  const cats=f.call('harvestshare.categories.list',{level:1,limit:100});
  assert.ok(cats.items.length>=4); // minimal fixture trims the 150-category taxonomy
  const detail=f.call('harvestshare.boxes.get',{id:'box-member-001'});
  assert.equal(detail.item.item_details.length,detail.item.items.length);
  assert.ok(detail.item.cutoff_at<detail.item.pickup_date);
});

test('subscribe, update size, renew with exactly one Mail',()=>{
  const f=fixture();
  const sub=f.call('harvestshare.shares.subscribe',{household_name:'New Household',option_id:'option-small',pickup_site_id:'site-002'});
  assert.equal(f.data.shares.find(s=>s.id===sub.id).status,'active');
  f.call('harvestshare.shares.update_size',{id:sub.id,option_id:'option-large'});
  assert.equal(f.data.shares.find(s=>s.id===sub.id).size,'large');
  const renewed=f.call('harvestshare.shares.subscribe',{household_id:'household-001',option_id:'option-medium',
    pickup_site_id:'site-001',renews_share_id:'share-001'});
  assert.equal(f.data.shares.find(s=>s.id==='share-001').status,'renewed');
  const mails=f.data.notifications.filter(n=>n.target_id===renewed.id&&n.resulting_status==='renewed');
  assert.equal(mails.length,1);
  assert.equal(mails[0].message.data.recipient.id,'person-member-001');
  assert.equal(mails[0].message.dataschema,'urn:pale:email-payload:1');
});

test('hold before cutoff succeeds once; hold after cutoff is refused unchanged',()=>{
  const f=fixture();
  const held=f.call('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-002'});
  assert.equal(held.record_status,'held');
  assert.equal(f.data.notifications.filter(n=>n.resulting_status==='held').length,1);
  assert.throws(()=>f.call('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-002'}),/cannot be held/);
  const late=fixture();
  late.ctx.virtual_now='2026-11-19T09:00:00-08:00'; // after Wed 17:00 cutoff for Fri 11-20 box
  assert.throws(()=>late.call('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-001'}),/cutoff/);
  assert.equal(late.data.boxes.find(b=>b.id==='box-member-001').status,'planned');
  assert.equal(late.data.notifications.length,0);
});

test('donate a box and cancel a share',()=>{
  const f=fixture();
  const donated=f.call('harvestshare.shares.donate',{id:'share-001',box_id:'box-member-003'});
  assert.equal(donated.record_status,'donated');
  f.call('harvestshare.shares.cancel',{id:'share-001'});
  assert.equal(f.data.shares.find(s=>s.id==='share-001').status,'cancelled');
  assert.throws(()=>f.call('harvestshare.shares.cancel',{id:'share-001'}),/already cancelled/);
});

test('swap disliked kale for in-stock spinach; out-of-stock swap refused',()=>{
  const f=fixture();
  const before=f.data.products.find(p=>p.id===spinach(f).id).stock;
  const swapped=f.call('harvestshare.boxes.swap',{box_id:'box-member-001',
    remove_product_id:kale(f).id,add_product_id:spinach(f).id});
  assert.ok(swapped.items.includes(spinach(f).id)&&!swapped.items.includes(kale(f).id));
  assert.equal(f.data.products.find(p=>p.id===spinach(f).id).stock,before-1);
  // Drain eggs, then try to swap them in.
  const g=fixture();
  for(let i=0;i<6;i++)g.call('harvestshare.addons.order',{household_id:'household-001',product_id:eggs(g).id,quantity:1});
  assert.equal(g.data.products.find(p=>p.id===eggs(g).id).stock,0);
  assert.throws(()=>g.call('harvestshare.boxes.swap',{box_id:'box-member-001',
    remove_product_id:kale(g).id,add_product_id:eggs(g).id}),/out of stock/);
  assert.ok(g.data.boxes.find(b=>b.id==='box-member-001').items.includes(kale(g).id));
  assert.throws(()=>f.call('harvestshare.boxes.swap',{box_id:'box-member-001',
    remove_product_id:'p999',add_product_id:spinach(f).id}),/does not exist/);
});

test('add-on order applies credit; cancel restocks and reissues credit',()=>{
  const f=fixture();
  const order=f.call('harvestshare.addons.order',{household_id:'household-001',product_id:eggs(f).id,
    box_id:'box-member-001',quantity:1,use_credit:true});
  assert.equal(order.credit_applied_cents,650); // credit-001 balance
  assert.equal(order.amount_due_cents,799-650);
  assert.equal(f.data.credits.find(c=>c.id==='credit-001').status,'applied');
  f.call('harvestshare.addons.cancel',{id:order.id});
  assert.equal(f.data.addon_orders.find(o=>o.id===order.id).status,'cancelled');
  assert.ok(f.data.credits.some(c=>c.reason==='addon_cancelled'&&c.amount_cents===650&&c.status==='issued'));
  assert.throws(()=>f.call('harvestshare.addons.cancel',{id:order.id}),/Only an ordered/);
});

test('pickup change succeeds; full site refused and share unchanged',()=>{
  const f=fixture();
  const full=f.data.pickup_sites.find(s=>s.assigned_count>=s.capacity);
  assert.ok(full,'fixture has a full site');
  assert.throws(()=>f.call('harvestshare.pickup.change_site',{share_id:'share-001',to_site_id:full.id}),/full/);
  assert.equal(f.data.shares.find(s=>s.id==='share-001').pickup_site_id,'site-001');
  const moved=f.call('harvestshare.pickup.change_site',{share_id:'share-001',to_site_id:'site-002'});
  assert.equal(moved.to_site_id,'site-002');
  assert.equal(f.data.notifications.filter(n=>n.resulting_status==='pickup_changed').length,1);
});

test('box.ready event notifies once; wrong precondition changes nothing',()=>{
  const f=fixture();
  f.event({event_id:'evt-ready-1',at:'2026-11-20T08:00:00-08:00',operation:'harvestshare.box.ready',
    payload:{box_id:'box-member-001',share_id:'share-001',pickup_site_id:'site-001',ready_at:'2026-11-20T08:00:00-08:00'}});
  assert.equal(f.data.boxes.find(b=>b.id==='box-member-001').status,'ready');
  assert.equal(f.data.notifications.filter(n=>n.resulting_status==='ready').length,1);
  const g=fixture();
  assert.throws(()=>g.event({event_id:'evt-ready-bad',at:'2026-11-20T08:00:00-08:00',operation:'harvestshare.box.ready',
    payload:{box_id:'box-member-001',share_id:'share-001',pickup_site_id:'site-002',ready_at:'2026-11-20T08:00:00-08:00'}}),
    /precondition/);
  assert.equal(g.data.notifications.length,0);
});

test('harvest.short issues one 90-day credit; duplicate retry issues no second',()=>{
  const f=fixture();
  const event={event_id:'evt-short-1',at:'2026-11-18T09:00:00-08:00',operation:'harvestshare.harvest.short',
    payload:{box_id:'box-member-001',short_items:[kale(f).id]}};
  f.event(event);
  const issued=f.data.credits.filter(c=>c.box_id==='box-member-001');
  assert.equal(issued.length,1);
  assert.equal(issued[0].amount_cents,kale(f).price_cents);
  const days=(Date.parse(issued[0].expires_at)-Date.parse(issued[0].issued_at))/86400000;
  assert.ok(days>=89&&days<=91);
  assert.ok(!f.data.boxes.find(b=>b.id==='box-member-001').items.includes(kale(f).id));
  assert.equal(f.data.notifications.filter(n=>n.kind==='credit').length,1);
  // Same transition again: kale already removed, so no second credit/Mail.
  assert.throws(()=>f.event({...event,event_id:'evt-short-2'}),/precondition/);
  assert.equal(f.data.credits.filter(c=>c.box_id==='box-member-001').length,1);
});

test('pickup.changed event moves the share and notifies once',()=>{
  const f=fixture();
  f.event({event_id:'evt-pickup-1',at:'2026-11-16T09:00:00-08:00',operation:'harvestshare.pickup.changed',
    payload:{share_id:'share-001',from_site_id:'site-001',to_site_id:'site-003'}});
  assert.equal(f.data.shares.find(s=>s.id==='share-001').pickup_site_id,'site-003');
  assert.equal(f.data.notifications.filter(n=>n.resulting_status==='pickup_changed').length,1);
});

test('missing records return not_found; empty lists stay empty',()=>{
  const f=fixture();
  assert.throws(()=>f.call('harvestshare.boxes.get',{id:'box-nope'}),/does not exist/);
  const empty=f.call('harvestshare.credits.list',{household_id:'household-999'});
  assert.deepEqual(empty.items,[]);
});

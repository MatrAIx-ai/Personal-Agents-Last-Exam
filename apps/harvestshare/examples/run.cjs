'use strict';
const assert=require('node:assert/strict');
const {fixture}=require('../tests/harness.cjs');
const f=fixture();
const kale=f.data.products.find(p=>p.name==='Green Curly Kale');
const spinach=f.data.products.find(p=>p.name==='Spinach');
const eggs=f.data.products.find(p=>p.name==='Pasture-raised Brown Eggs');
// "We're away next week and I can't stand kale — hold that week's box, swap
// this week's kale, use my credit for eggs, keep my usual pickup site."
const swapped=f.call('harvestshare.boxes.swap',{box_id:'box-member-001',remove_product_id:kale.id,add_product_id:spinach.id});
const order=f.call('harvestshare.addons.order',{household_id:'household-001',product_id:eggs.id,box_id:'box-member-001',quantity:1,use_credit:true});
const held=f.call('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-002'});
assert.equal(held.record_status,'held');
assert.equal(f.data.shares.find(s=>s.id==='share-001').pickup_site_id,'site-001');
console.log(JSON.stringify({app:'harvestshare',swapped,order,held,
  notifications:f.data.notifications.map(n=>n.message.data.content.title)},null,2));

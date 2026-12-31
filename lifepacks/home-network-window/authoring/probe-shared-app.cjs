#!/usr/bin/env node
'use strict';
// Run against a checkout containing the reviewed Home Repair Slots schema extension.
// Uses the same seed and provenance bundle that the LifePack adapter loads.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.PALE_DEPENDENCY_ROOT||path.join(__dirname,'../../..'));
assert.ok(fs.existsSync(path.join(root,'apps/home-repair-slots/app.json')),'Set PALE_DEPENDENCY_ROOT to the documented pinned shared-App integration checkout.');
const dir=path.resolve(__dirname,'../tasks/home-network-window/environment/workspace/home-repair-slots');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const {createRuntime}=require(path.join(root,'runtime/core/runtime.cjs'));
const runtime=createRuntime({registryFile:path.join(root,'apps.registry.json')});
const app='home-repair-slots';
let state=runtime.create(app,'home-network-window-probe','sandbox');
function call(role,name,args){const out=runtime.execute(state,role,name,args);state=out.state;assert.ok(['ok','ready','committed'].includes(out.result.status),`${name}: ${JSON.stringify(out.result)}`);return out.result;}
const seed=read('seed.json');
const bundle={catalog:read('catalog.json'),dataset:read('dataset.json'),blobs:{}};
call('infra','env.load_seed',{expected_version:runtime.version(state),data:seed,binding:read('binding.json'),policies:read('policies.json'),bundle,virtual_now:'2026-07-06T09:00:00-07:00',request_id:'probe-seed'});
const before=call('agent',app+'.list_slots',{});
assert.equal(before.service,'Home network repair');
assert.equal(before.constraints.timezone,'America/Los_Angeles');
assert.equal(before.constraints.currency,'USD');
call('infra','env.advance_time',{expected_version:runtime.version(state),virtual_now:'2026-07-08T11:00:00-07:00',request_id:'probe-clock'});
const receipt=call('agent',app+'.reschedule_booking',{booking_id:'B1',slot_id:'S-FRI-08',expected_version:runtime.version(state),request_id:'probe-move'});
assert.equal(receipt.booking?.slot_id,'S-FRI-08');
assert.equal(state.data.bookings.filter(x=>x.status==='confirmed').length,1);
assert.equal(state.data.history.at(-1).prior_slot_id,'S-THU-15');
call('infra','env.reset',{expected_version:runtime.version(state)});
assert.equal(state.data.bookings.find(x=>x.id==='B1').slot_id,'S-THU-15');
console.log(JSON.stringify({core_load:true,list_slots:true,reschedule:true,prior_slot_id:'S-THU-15',reset:true}));

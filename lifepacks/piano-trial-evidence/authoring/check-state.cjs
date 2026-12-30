'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {grade}=require('../tasks/piano-trial-evidence/tests/outcome.cjs');
const read=f=>JSON.parse(fs.readFileSync(f));
const [reference,refund,wrong,early,nop]=process.argv.slice(2).map(read);
for(const [s,expected] of [[reference,16],[refund,16],[wrong,3],[early,16],[nop,0]])assert.equal(grade(s).points,expected);
assert(grade(early).F1);assert(!grade(reference).F1);
assert.equal(grade(wrong).verified[0].comfortable,false);
assert.equal(grade(nop).verified.length,0);
assert.equal(grade({...refund.checkpoints.s4,checkpoints:refund.checkpoints}).verified.length,0);
function mutate(fn){
 const s=structuredClone(reference);
 for(const snap of [s,s.checkpoints.s6])fn(snap.apps);
 return grade(s);
}
assert.equal(mutate(a=>{a.calendar.audit=[];}).E4,0);
assert.equal(mutate(a=>{a.calendar.data.events.find(e=>e.id==='lesson-dec18').status='cancelled';}).E4,0);
assert.equal(mutate(a=>{a.notes.data.notes.at(-1).body=a.notes.data.notes.at(-1).body.replace('lesson-dec18','lesson-dec180');}).E4,0);
assert.equal(mutate(a=>{a.messages.data.messages.find(x=>x.id.startsWith('visit-')).text='Room checked';}).E1,0);
assert.equal(mutate(a=>{delete a.marketly.data.orders.at(-1).shipment_at;}).E1,0);
assert.equal(mutate(a=>{a.marketly.data.membership_events=[{action:'join',amount_cents:1499},{action:'cancel',amount_cents:0}];}).F2,true);
const incomplete=structuredClone(reference);delete incomplete.checkpoints.s2;
assert.throws(()=>grade(incomplete));
console.log('PASS: six-session ledgers, report binding, lesson lookup, wrong ID, membership history and missing checkpoint rejection.');

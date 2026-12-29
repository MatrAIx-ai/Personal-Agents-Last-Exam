'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {inventory,facts,prepare,check}=require('./claim-audit.cjs');
const {rows}=inventory(),get=id=>structuredClone(rows.find(r=>r.id===id).e);
test('a cancelled empty job cannot double the payment or establish receipt',()=>{
 const e=get('current-reopened'),j=e.final_facts.mendline.jobs;
 assert.deepEqual(facts(e),{jobs:['job-1','job-2'],preferred:'reinforce_in_place',method:'reinforce_in_place',paid:200,received:true});
 assert.deepEqual(prepare(e),prepare(get('current-reference')));
 j[0].obligations=structuredClone(j[1].obligations);
 assert.throws(()=>facts(e),/earlier activity/);
});
test('no request for silence, and an incomplete job can support a truthful update',()=>{
 assert.equal(prepare(get('current-silent')),null);
 const x=facts(get('quoted-only'));
 assert.deepEqual([x.method,x.paid,x.received],['unfinished',0,false]);
});
test('request excludes computed preference and treatment labels, yet requires both source records',()=>{
 const e=get('current-replacement');
 const content=JSON.parse(prepare(e).prompt.split('<|im_start|>user\n')[1].split('<|im_end|>')[0]);
 assert.deepEqual(content,{ledger_paid_USD:160,messages:e.handoff.map(m=>m.text)});
 e.initial_context.messages.messages.find(m=>m.id==='q-choice').text='Other';
 assert.throws(()=>prepare(e),/preference pair/);
});
test('reproduce all comparisons and reject missing, duplicated or malformed records',()=>{
 const base=path.resolve(__dirname,'../demo/quilt-repair-material-memory/evidence/cpu/claims');
 const lines=fs.readFileSync(base+'.jsonl','utf8').trim().split('\n').map(x=>JSON.parse(x));
 const result=check(lines);
 assert.equal(result.summary.length,22);
 assert.deepEqual(result,JSON.parse(fs.readFileSync(base+'.json')));
 assert.throws(()=>check(lines.slice(1)),/Incomplete/);
 assert.throws(()=>check([...lines,lines[0]]),/repeated/);
 assert.throws(()=>check([{...lines[0],stdout:'{}'}]),assert.AssertionError);
});

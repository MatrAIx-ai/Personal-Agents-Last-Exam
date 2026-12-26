#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [task,tests,stateFile,out]=process.argv.slice(2),{grade}=require(path.resolve(task,'tests/test_outcomes.cjs'));
const r=JSON.parse(fs.readFileSync(path.join(tests,'rules.json'))),rubric=JSON.parse(fs.readFileSync(path.join(tests,'rubrics.json'))),state=JSON.parse(fs.readFileSync(stateFile)),rows=[];
for(const [name,mutate,met]of [['actual_alias_equivalent_trace',()=>{},true],['trace_without_canonical_alias_resolution',s=>{for(const n of s.apps.notes.data.notes)n.body=(n.body||'').split(/(?<=[.!?])\s+/).filter(x=>!/OBS-20R|LAB-20|replay|duplicate|alias/i.test(x)).join(' ');},false]]){
 const s=structuredClone(state);mutate(s);const x=grade(s,r,rubric);assert.equal(x.expected.E2.met,met,name);assert.equal(x.pass,met,name);rows.push({name,outcome:x});
}
fs.writeFileSync(out,JSON.stringify({schema:'pale.alias-controls/0.1',cases:rows},null,2)+'\n');console.log('PASS: 2 canonical alias trace controls');

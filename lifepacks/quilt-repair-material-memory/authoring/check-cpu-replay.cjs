'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
const {decode}=require('./evidence-archive.cjs');
const direct=require('./quilt-cpu.cjs'),brief=require('./brief-extraction.cjs'),handoff=require('./handoff-extraction.cjs');
const {material}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const {reportFromSnapshot}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs');
const root=path.resolve(__dirname,'../demo/quilt-repair-material-memory/evidence');
const cpu=path.join(root,'cpu');
const summary=JSON.parse(fs.readFileSync(path.join(root,'prepared-docker-controls-summary.json')));
const bytes=fs.readFileSync(path.join(root,summary.artifact));
assert.equal(direct.sha(bytes),summary.sha256);
const archive=decode(JSON.parse(zlib.gunzipSync(bytes)));
const expanded=material(reportFromSnapshot(archive.files['oracle/state.json'].data));
const historical=material(require('./judge-quality-cases.cjs').cases().find(c=>c.id==='baseline-recorded').report);
assert.notEqual(direct.sha(JSON.stringify(historical)),direct.sha(JSON.stringify(expanded)));
for(const group of ['brief','handoff'])assert.deepEqual(direct.prepare(expanded,group),direct.prepare(historical,group));
for(const mode of [false,true])assert.deepEqual(brief.prepare(expanded,mode),brief.prepare(historical,mode));
assert.deepEqual(handoff.prepare(expanded),handoff.prepare(historical));
const grounded=require('./grounded-claims.cjs');
for(const group of ['brief','handoff'])assert.deepEqual(grounded.prepare(expanded,group),grounded.prepare(historical,group));
const seen=new Set();
for(const [key,args] of [['direct',[]],['extract',['--extract']],['conditional',['--conditional']],['grounded',['--grounded']]]){
 const input=path.join(cpu,key+'.jsonl');
 const text=execFileSync(process.execPath,[path.join(__dirname,'diagnose-cpu.cjs'),'check',input,...args],{encoding:'utf8'});
 assert.equal(text,fs.readFileSync(path.join(cpu,key+'.json'),'utf8'));
 const result=JSON.parse(text);
 assert.equal(result.summary.length,14);
 for(const line of fs.readFileSync(input,'utf8').trim().split('\n'))seen.add(JSON.parse(line).key);
 console.log(key,result.matched_cases,'of 14 complete matches,',result.mismatched_decisions,'criterion differences');
}
const rows=key=>new Map(fs.readFileSync(path.join(cpu,key+'.jsonl'),'utf8').trim().split('\n').map(s=>[JSON.parse(s).key,s]));
const second=rows('extract'),third=rows('conditional');
const index=JSON.parse(fs.readFileSync(path.join(cpu,'extract.json')));
for(const row of index.summary){
 assert.equal(second.get(row.refs.handoff),third.get(row.refs.handoff));
 if(row.refs.brief)assert(!third.has(row.refs.brief));
}
assert.equal(seen.size,58);
console.log('Checked all 58 distinct CPU requests, the identical handoff outputs in the second and third comparisons and the expanded reference projection.');

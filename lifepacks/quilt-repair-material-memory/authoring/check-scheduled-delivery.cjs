'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),ev=root+'/demo/quilt-repair-material-memory/evidence/',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const summary=JSON.parse(fs.readFileSync(ev+'scheduled-delivery-run-summary.json')),bytes=fs.readFileSync(ev+summary.artifact);assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files))assert.equal(hash(Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8')),e.sha256);
const read=p=>{const e=files[p];assert.ok(e,p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const lock=JSON.parse(fs.readFileSync(root+'/demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json'));assert.equal(lock.revision,summary.core_personal_apps_revision);assert.equal(lock.dependencies.find(d=>d.id==='mendline').revision,summary.mendline_revision);
const assembly=read('assembly.json');assert.equal(assembly.mendline_revision,summary.mendline_revision);
const event='context/events/quilt-carrier-deliver.json';assert.equal(read('assembled-task/'+event).payload.require_booked_window,true);assert.equal(hash(fs.readFileSync(root+'/tasks/quilt-repair-material-memory/'+event)),files['assembled-task/'+event].sha256);
for(const [app,h]of Object.entries(summary.input_seed_hashes))assert.equal(files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256,h);
const summarize=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize;
for(const c of summary.cases){const p=c.mode+'/',score=read(p+'verifier/score-summary.json');assert.deepEqual(summarize(read(p+'state.json'),read(p+'verifier/transaction-transitions.json')),score);assert.deepEqual(score,c.score_summary);assert.equal(score.score_range.min,c.mode==='late-return-window'?10:14);assert.equal(score.physical_full_pass_gate,c.mode!=='late-return-window');assert.equal(score.grading_complete,false);}
const p='harbor/'+summary.harbor_trial+'/',trial=read(p+'result.json');assert.equal(trial.exception_info,null);assert.equal(trial.step_results.length,4);for(const s of trial.step_results)assert.equal(s.exception_info,null);
assert.equal(read(p+'steps/s4/verifier/reward.json').state_score,14);assert.equal(read(p+'steps/s4/verifier/reward.json').grading_complete,0);
assert.deepEqual(summarize(read(p+'steps/s4/artifacts/pale-state.json'),read(p+'steps/s4/verifier/transaction-transitions.json')),read(p+'steps/s4/verifier/score-summary.json'));
console.log('PASS: scheduled-window migration: reference/reopen 14, late booking 10 with failed receipt gate; four-session Docker reference, no full-grading claim.');

module.exports={read,files,summary};

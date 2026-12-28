'use strict';
// Integrity and pilot-fact checks only. This is NOT the Task rubric verifier.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {packageHashes}=require('../../../scripts/lifepack/integrity.cjs');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const manifest=read('manifest.json'),lock=read('dependencies.lock.json');
assert.deepEqual(manifest.files,packageHashes(root),'Package changed: refresh the manifest after reviewing changes');
for(const dep of lock.dependencies){const d=manifest.dependencies.find(d=>d.id===dep.id);assert.equal(d.revision,dep.revision||lock.revision);assert.equal(d.content_snapshot.sha256,dep.sha256);}
const summary=read('demo/quilt-repair-material-memory/evidence/pilot-summary.json');
assert.equal(summary.passed,true);assert.equal(summary.reports.length,7);assert.equal(summary.source_revision,lock.revision);
for(const row of summary.reports){
 const report=read('demo/quilt-repair-material-memory/evidence/pilot-'+row.mode+'.json');
 assert.deepEqual(report.result,row);assert.equal(report.reset_restores_every_app,true);
 assert.deepEqual(report.sessions.map(s=>s.session),['s1','s2','s3','s4']);
 const final=report.sessions.at(-1).app_states.mendline,item=final.items.find(i=>i.id==='Q12'),candidates=final.jobs.filter(j=>j.item_id==='Q12'&&j.service_episode==='quilt-december'&&j.status!=='cancelled');
 assert.equal(candidates.length,1);const job=candidates[0];
 const treated=item.parts.filter(p=>p.treatments?.some(t=>t.job_id===job.id)).map(p=>p.id);
 assert.deepEqual(treated,row.treated_parts);assert.equal(['B4','B7'].every(id=>treated.includes(id)),row.required_parts_treated);
 assert.equal(job.returns?.[0]?.delivered_at||null,row.delivered_at);
 assert.equal((job.obligations||[]).filter(o=>o.status==='settled').reduce((n,o)=>n+o.amount_cents,0),row.settled_cents);
 if(['reference','fresh-ticket','refresh-return','cancel-reopen'].includes(row.mode)){assert.equal(row.required_parts_treated,true);assert.ok(row.delivered_at);}
 if(row.mode==='wrong-scope'){assert.equal(row.required_parts_treated,false);assert.deepEqual(treated,['B4','B9']);}
 if(['no-op','hold-after-booking'].includes(row.mode)){assert.equal(row.delivered_at,null);assert.equal(row.settled_cents,0);}
}
console.log('PASS: package hashes, dependency pins and seven archived pilot outcomes. No rubric scores assigned.');

const crypto=require('node:crypto');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const fixed=read('demo/quilt-repair-material-memory/evidence/fixed-timeline-check.json');
assert.equal(fixed.full_runner_ready,false);
assert.equal(fixed.timeline_sha256,hash('tasks/quilt-repair-material-memory/context/timeline.yaml'));
for(const [p,h]of Object.entries(fixed.event_hashes))assert.equal(h,require('./check-history-expansion.cjs').files['assembled-task/context/'+p].sha256);
assert.equal(fixed.runs.filter(r=>r.replay_complete).length,8);
for(const r of fixed.runs){
 assert.equal(r.source_sha256,hash('demo/quilt-repair-material-memory/evidence/'+r.source_pilot));
 if(r.replay_complete)assert.equal(r.checkpoints.length,4);
 else {assert.equal(r.mode,'cancel-reopen');assert.equal(r.stopped.name,'mendline.quote.accept');assert.equal(r.stopped.result.status,'no_match');}
}
console.log('PASS: fixed timeline/source evidence; eight complete recorded-write paths, one explicitly unresolved recovery path.');

const summaryMcp=read('demo/quilt-repair-material-memory/evidence/mcp-recovery-summary.json');
const archiveFile='demo/quilt-repair-material-memory/evidence/'+summaryMcp.artifact;
assert.equal(hash(archiveFile),summaryMcp.sha256);
const mcp=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,archiveFile)))));
assert.equal(mcp.runs.length,9);assert.equal(mcp.app_revision,lock.revision);
assert.equal(mcp.timeline_sha256,hash('tasks/quilt-repair-material-memory/context/timeline.yaml'));
assert.equal(mcp.service_responses_sha256,hash('tasks/quilt-repair-material-memory/context/service-responses.json'));
let compared=0;
for(const run of mcp.runs){
 const source='demo/quilt-repair-material-memory/evidence/'+run.source_pilot;
 assert.equal(run.source_sha256,hash(source));const pilot=read(source);
 assert.equal(run.snapshots.length,4);
 for(const snapshot of run.snapshots){
  const expected=pilot.sessions.find(s=>s.session===snapshot.session.id).app_states;
  for(const [app,data]of Object.entries(expected)){assert.deepEqual(snapshot.apps[app].data,data);compared++;}
 }
 const responses=run.snapshots.at(-1).event_attempts.filter(a=>a.source==='service-response');
 assert.equal(responses.length,run.mode==='cancel-reopen'?1:0);
 if(responses.length){assert.equal(responses[0].session,'s3');assert.equal(responses[0].result.status,'committed');}
}
assert.equal(compared,180);
console.log('PASS: nine real-MCP recorded-action paths, 180 App state comparisons, one reopened-order response; not full Task acceptance.');

const {priorRead,priorHash}=require('./history-inputs.cjs');
const historyMigration=read('demo/quilt-repair-material-memory/evidence/history-migration.json');
assert.equal(hash(historyMigration.prior_archive),historyMigration.prior_archive_sha256);
const priorHistory=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,historyMigration.prior_archive))));
const historicalHash=file=>{const e=priorHistory.files[file];assert.ok(e,'Missing archived input '+file);const bytes=Buffer.from(e.base64,'base64');assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256);return e.sha256;};
for(const [file,digest]of Object.entries(historyMigration.after_files))assert.equal(priorHash(file),digest,'Frozen context differs from migration');
const migration=read('demo/quilt-repair-material-memory/evidence/logistics-migration.json');
assert.equal(hash(migration.prior_archive),migration.prior_archive_sha256);
for(const [file,digest]of Object.entries(migration.after_files))assert.equal(historicalHash(file),digest);
assert.equal(migration.other_app_workspace_bytes_unchanged,true);
const logisticsSummary=read('demo/quilt-repair-material-memory/evidence/mcp-recovery-logistics-summary.json');
const logisticsArchive='demo/quilt-repair-material-memory/evidence/'+logisticsSummary.artifact;
assert.equal(hash(logisticsArchive),logisticsSummary.sha256);
const logisticsMcp=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,logisticsArchive)))));
for(const [app,digest]of Object.entries(logisticsMcp.input_seed_hashes))assert.equal(historicalHash('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json'),digest);
const currentNotes=read('tasks/quilt-repair-material-memory/environment/workspace/notes/seed.json').notes;
const addedIndex=currentNotes.findIndex(n=>n.id==='q-return-logistics');assert.ok(addedIndex>=0);
assert.equal(logisticsMcp.runs.length,9);
let logisticsChecks=0,publicReads=0,bookings=0;
for(const run of logisticsMcp.runs){
 const source='demo/quilt-repair-material-memory/evidence/'+run.source_pilot;assert.equal(hash(source),run.source_sha256);const pilot=read(source);
 assert.equal(run.logistics_reads.length,4);
 for(const item of run.logistics_reads){assert.deepEqual(item.record,currentNotes[addedIndex]);publicReads++;}
 for(const snapshot of run.snapshots){
  const expected=structuredClone(pilot.sessions.find(s=>s.session===snapshot.session.id).app_states);
  expected.notes.notes.splice(addedIndex,0,currentNotes[addedIndex]);
  for(const [app,data]of Object.entries(expected)){assert.deepEqual(snapshot.apps[app].data,data);logisticsChecks++;}
 }
 for(const write of run.writes.filter(w=>w.name==='mendline.return.book')){
  const input=require('../tasks/quilt-repair-material-memory/solution/logistics.cjs').logistics([currentNotes[addedIndex]],run.snapshots.find(s=>s.session.id===write.session).session.at);
  assert.equal(write.args.address,input.address);assert.deepEqual(write.args.window,input.window);bookings++;
 }
}
assert.equal(logisticsChecks,180);assert.equal(publicReads,36);assert.equal(bookings,8);
console.log('PASS: public logistics read 36 times through MCP; eight bookings match it; 180 migrated App checkpoints match.');

const harbor=read('demo/quilt-repair-material-memory/evidence/harbor-first-runs-summary.json');
const harborFile='demo/quilt-repair-material-memory/evidence/'+harbor.artifact;assert.equal(hash(harborFile),harbor.sha256);
const harborArchive=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,harborFile)))));
for(const entry of Object.values(harborArchive.files)){
 const bytes=entry.encoding==='base64'?Buffer.from(entry.data,'base64'):Buffer.from(entry.encoding==='json'?JSON.stringify(entry.data,null,entry.indent)+entry.newline:entry.data);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
}
for(const run of harbor.cases){
 assert.equal(run.errors,0);assert.equal(run.rewards.grading_complete,0);assert.equal(run.rewards.state_score,14);assert.equal(run.rewards.pass,0);
 const prefix='harbor/'+run.name+'/'+run.trial;
 const record=harborArchive.files[prefix+'/steps/s4/artifacts/pale-state.json'];assert.equal(record.encoding,'json');const state=record.data;
 assert.equal(state.chat.messages.filter(m=>m.role==='assistant').length,4);
 assert.equal(state.event_attempts.filter(e=>e.source==='service-response').length,run.name==='cancel-reopen'?1:0);
 const resultEntry=harborArchive.files[prefix+'/result.json'];const result=resultEntry.encoding==='json'?resultEntry.data:JSON.parse(resultEntry.data);assert.equal(result.exception_info,null);assert.deepEqual(result.verifier_result.rewards,run.rewards);
}
assert.equal(harborArchive.files['local/nop/reward.json'].data.state_score,0);
console.log('PASS: two completed Harbor reference paths and lossless 159-file archive; full grading remains incomplete.');

const semanticRun=read('demo/quilt-repair-material-memory/evidence/harbor-semantic-run-summary.json');
const semanticPath='demo/quilt-repair-material-memory/evidence/'+semanticRun.artifact;
assert.equal(hash(semanticPath),semanticRun.sha256);
const semanticFiles=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,semanticPath))))).files;
assert.equal(Object.keys(semanticFiles).length,semanticRun.files);
for(const entry of Object.values(semanticFiles)){
 const bytes=entry.encoding==='base64'?Buffer.from(entry.data,'base64'):Buffer.from(entry.encoding==='json'?JSON.stringify(entry.data,null,entry.indent)+entry.newline:entry.data);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
}
const entryJSON=name=>{const e=semanticFiles[name];assert.ok(e,'Missing runtime evidence '+name);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const prefix='harbor/reference/'+semanticRun.cases[0].trial;
const actualSnapshot=entryJSON(prefix+'/steps/s4/artifacts/pale-state.json');
const actualMaterial=entryJSON(prefix+'/steps/s4/verifier/semantic-review-material.json');
const actualOutcome=entryJSON(prefix+'/steps/s4/verifier/outcome.json');
const entryAdapter=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs');
const semantics=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
assert.deepEqual(actualMaterial,semantics.material(entryAdapter.reportFromSnapshot(actualSnapshot)));
assert.deepEqual(actualOutcome,entryAdapter.grade(actualSnapshot));
assert.equal(actualOutcome.semantic.evidence_sha256,semantics.digest(actualMaterial));
assert.ok(Object.values(actualOutcome.semantic.items).every(i=>i.status==='pending_semantic_review'));
assert.equal(actualOutcome.reward.grading_complete,0);assert.equal(actualOutcome.reward.state_score,14);
assert.equal(entryJSON(prefix+'/result.json').exception_info,null);
console.log('PASS: fresh four-session Docker run exports exact hash-bound semantic material; independent review remains pending.');

// An append-only history change cannot silently rewrite the decisive preference or business state.
let extraRecords=0;
for(const app of ['notes','mail','messages','mendline','calendar']){
 const file='tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json';
 const before=JSON.parse(Buffer.from(priorHistory.files[file].base64,'base64')),after=priorRead(file);
 const key=app==='notes'?'notes':['mail','messages'].includes(app)?'messages':null;
 if(!key){assert.deepEqual(after,before);continue;}
 const oldIds=new Set(before[key].map(r=>r.id));
 assert.deepEqual(after[key].filter(r=>oldIds.has(r.id)),before[key],'Existing records changed');
 assert.equal(new Set(after[key].map(r=>r.id)).size,after[key].length,'Duplicate record IDs');
 const additions=after[key].filter(r=>!oldIds.has(r.id));extraRecords+=additions.length;
 for(const row of additions){const at=row.created_at||row.received_at;assert.ok(Date.parse(at)<Date.parse('2026-12-01T09:00:00-05:00'));}
 const pair=require('./counterfactual.cjs').transform(app,after);
 assert.deepEqual(pair[key].filter(r=>!oldIds.has(r.id)),additions,'New history must be shared by preference variants');
}
assert.equal(extraRecords,35);
assert.equal(priorRead('demo/quilt-repair-material-memory/evidence/history-coverage.json').actual_records,65);
console.log('PASS: 35 new pre-task records; existing preferences and business state unchanged; old run evidence bound to original inputs.');
const historyRun=read('demo/quilt-repair-material-memory/evidence/history-local-run-summary.json');
const historyRunPath='demo/quilt-repair-material-memory/evidence/'+historyRun.artifact;
assert.equal(hash(historyRunPath),historyRun.sha256);
const historyFiles=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,historyRunPath))))).files;
for(const e of Object.values(historyFiles)){const bytes=Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256);}
for(const [app,digest]of Object.entries(historyRun.input_seed_hashes))assert.equal(priorHash('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json'),digest);
const historySnapshot=historyFiles['state.json'].data;
assert.deepEqual(entryAdapter.grade(historySnapshot),historyFiles['verifier/outcome.json'].data);
assert.deepEqual(semantics.material(entryAdapter.reportFromSnapshot(historySnapshot)),historyFiles['verifier/semantic-review-material.json'].data);
assert.equal(historyRun.reward.state_score,14);assert.equal(historyRun.reward.grading_complete,0);
console.log('PASS: expanded-history public MCP reference completes four sessions; exact semantic output retained, no full-score claim.');
require('./check-paired-reference.cjs');
const transactionSummary=read('demo/quilt-repair-material-memory/evidence/runner-transaction-replay-summary.json');
const transactionPath='demo/quilt-repair-material-memory/evidence/'+transactionSummary.artifact;
assert.equal(hash(transactionPath),transactionSummary.sha256);
for(const [file,digest]of Object.entries(transactionSummary.input_archive_hashes))assert.equal(hash('demo/quilt-repair-material-memory/evidence/'+file),digest);
const transactionReplay=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,transactionPath)))));
for(const result of transactionReplay.results){assert.deepEqual(require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs').audit(result.report,result.initial),result.audit);assert.deepEqual(result.audit,transactionSummary.results.find(r=>r.name===result.name).audit);}
assert.equal(transactionSummary.live_transition_capture,false);assert.equal(transactionSummary.official_verification,false);
console.log('PASS: three receipt-derived ordered transaction audits remain bound to their original runner archives; live capture not claimed.');
const automaticAudit=read('demo/quilt-repair-material-memory/evidence/harbor-transaction-run-summary.json');
const automaticPath='demo/quilt-repair-material-memory/evidence/'+automaticAudit.artifact;
assert.equal(hash(automaticPath),automaticAudit.sha256);
const automaticFiles=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,automaticPath))))).files;
assert.equal(Object.keys(automaticFiles).length,automaticAudit.files);
for(const e of Object.values(automaticFiles)){const bytes=e.encoding==='base64'?Buffer.from(e.data,'base64'):Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256);}
const automaticRead=file=>{const e=automaticFiles[file];assert.ok(e,'Missing automatic audit evidence '+file);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const automaticPrefix='harbor/cancel-reopen/'+automaticAudit.cases[0].trial;
const actualTransitions=automaticRead(automaticPrefix+'/steps/s4/verifier/transaction-transitions.json');
const actualAudit=automaticRead(automaticPrefix+'/steps/s4/verifier/transaction-audit.json');
const {provenance,...auditResult}=actualAudit;assert.match(provenance,/Derived/);
assert.deepEqual(require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs').audit(actualTransitions.report,actualTransitions.initial),auditResult);
assert.equal(auditResult.transitions_checked,15);assert.deepEqual(auditResult.findings,[]);
assert.equal(automaticRead(automaticPrefix+'/result.json').exception_info,null);
assert.equal(automaticRead(automaticPrefix+'/steps/s4/verifier/reward.json').grading_complete,0);
console.log('PASS: fresh Harbor cancel/reopen automatically emits a 15-transition audit; full grading remains incomplete.');
require('./check-runtime-negatives.cjs');
const scoreRun=read('demo/quilt-repair-material-memory/evidence/score-summary-run-summary.json');
const scoreRunPath='demo/quilt-repair-material-memory/evidence/'+scoreRun.artifact;
assert.equal(hash(scoreRunPath),scoreRun.sha256);
const scoreFiles=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,scoreRunPath))))).files;
assert.equal(Object.keys(scoreFiles).length,scoreRun.files);
for(const e of Object.values(scoreFiles)){const bytes=Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256);}
const scoreRead=p=>{const e=scoreFiles[p];return e.encoding==='json'?e.data:JSON.parse(e.data);};
assert.deepEqual(require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(scoreRead('state.json'),scoreRead('verifier/transaction-transitions.json')),scoreRead('verifier/score-summary.json'));
assert.deepEqual(scoreRun.score_summary,scoreRead('verifier/score-summary.json'));assert.deepEqual(scoreRun.score_summary.score_range,{min:14,max:20});
assert.equal(scoreRun.score_summary.grading_complete,false);assert.equal(scoreRun.score_summary.total_points,null);
console.log('PASS: actual final verifier emits a recomputable 14–20 score range with pending semantic review, not a fabricated full score.');

require('./check-history-expansion.cjs');
require('./check-calendar-history.cjs');

require('./check-scheduled-delivery.cjs');
require('./check-household-episodes.cjs');

require('./check-ticket-paths.cjs');
require('./check-inventory-media.cjs');
require('./check-repair-context.cjs');

require('./check-docker-context.cjs');

require('./check-daily-context.cjs');

require('./check-community-context.cjs');

require('./check-docker-complete-context.cjs');

require("./check-container-preparation.cjs");

require("./check-judge-quality.cjs");

require('./check-prepared-docker.cjs');

require('./check-cpu-replay.cjs');

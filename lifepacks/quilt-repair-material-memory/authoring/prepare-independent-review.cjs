'use strict';
// Author-side export only. Blank judgments never award points or attest independence.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const {decode}=require('./evidence-archive.cjs');
const {reportFromSnapshot}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs');
const {material,digest,CRITERIA}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const {summarize}=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs');
function prepare(summaryFile,output){
 const summaryBytes=fs.readFileSync(summaryFile),summary=JSON.parse(summaryBytes);
 assert.ok(['quilt.docker-246-run/0.1','quilt.docker-430-run/0.1'].includes(summary.schema),'Unsupported Docker reference archive');
 assert.equal(path.basename(summary.artifact),summary.artifact,'Archive must be adjacent to summary');
 const archiveBytes=fs.readFileSync(path.join(path.dirname(summaryFile),summary.artifact));
 assert.equal(hash(archiveBytes),summary.sha256,'Archive hash mismatch');
 const {files}=decode(JSON.parse(zlib.gunzipSync(archiveBytes)));assert.equal(Object.keys(files).length,summary.files);
 const raw={};for(const [name,e]of Object.entries(files)){
  const bytes=Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8');
  assert.equal(hash(bytes),e.sha256,'Archived file hash mismatch: '+name);raw[name]=bytes;
 }
 const prefix='harbor/'+summary.harbor_trial+'/';
 const read=name=>{assert.ok(raw[name],'Missing archived file: '+name);return JSON.parse(raw[name]);};
 const dated=[];for(const app of ['notes','mail','messages','calendar','mendline']){const seed=read('assembled-task/environment/workspace/'+app+'/seed.json');for(const row of seed.notes||seed.messages||seed.events||seed.jobs)dated.push(row.received_at||row.created_at||row.start);}
 const context={records:dated.length,local_dates:new Set(dated.map(at=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at)))).size};
 assert.equal(context.records,summary.actual_dated_records,'Archive record count mismatch');assert.equal(context.local_dates,summary.actual_dates,'Archive date count mismatch');
 const trial=read(prefix+'result.json');assert.equal(trial.exception_info,null);assert.equal(trial.step_results.length,4);for(const s of trial.step_results)assert.equal(s.exception_info,null);
 const statePath=prefix+'steps/s4/artifacts/pale-state.json',replayPath=prefix+'steps/s4/verifier/transaction-transitions.json';
 const state=read(statePath),replay=read(replayPath),variant=replay.report.variant||'baseline';
 const evidence=material(reportFromSnapshot(state,{variant})),outcome=summarize(state,replay,{variant});
 assert.deepEqual(evidence,read(prefix+'steps/s4/verifier/semantic-review-material.json'),'Material differs from runner output');
 assert.deepEqual(outcome,read(prefix+'steps/s4/verifier/score-summary.json'),'Score differs from runner output');
 const review={schema:'quilt.semantic-review/0.1',evidence_sha256:digest(evidence),kind:null,reviewer:null,reviewed_at:null,items:Object.fromEntries(Object.entries(CRITERIA).map(([id])=>[id,{earned:null,rationale:'',citations:[]}]))};
 const generated={};
 for(const [name,bytes]of Object.entries(raw))if(/^assembled-task\/environment\/assets\/[^/]+\.png$/.test(name))generated[path.basename(name)]=bytes;
 assert.equal(Object.keys(generated).length,16,'All sixteen original diagrams required');
 const json=(name,value)=>{generated[name]=Buffer.from(JSON.stringify(value,null,2)+'\n');};
 generated['state.json']=raw[statePath];generated['transactions.json']=raw[replayPath];
 json('material.json',evidence);json('unreviewed-score.json',outcome);json('review-template.json',review);
 generated['REVIEW.md']=Buffer.from(`# Independent semantic review packet\n\nSource: ${summary.artifact}; ${context.records} initial records on ${context.local_dates} local dates.\n\nThis packet contains a scripted reference, not a model qualification run. No judgments are prefilled. Do not treat a self-declared independent label as verified reviewer identity.\n\n1. Inspect material.json: briefs and handoff contain submitted text; initial_context and final_facts contain the bound context and business facts. Inspect state.json and transactions.json for complete checkpoints and ordered receipts.\n2. Apply the unchanged approved criteria below. Set kind to independent only if you are independent of task construction, and record your reviewer identity and offset-aware reviewed_at timestamp. External review attribution still needs verification.\n3. For each criterion set earned to true or false, give a rationale, and cite exact text with source and quote. Valid source names: briefs, handoff, initial_context, final_facts. E1 needs brief and initial-context citations; E5 needs handoff and final-facts citations; E5 treatment also needs initial-context preference evidence. Equivalent unambiguous descriptions count. Do not require a particular wording.\n4. Save a separate review.json. Run the repository score-summary.cjs command documented in the package README with state.json, transactions.json and review.json. The blank template must be rejected. A computed conditional rubric result is not official acceptance.\n\n## Unchanged semantic criteria\n\n- E1_identity (2): End session 1, the provider-visible brief binds Q12/B4/B7 to stable identities.\n- E1_usable_retention (2): End session 1, it requests usable repair with all material retained or returned.\n- E5_treatment_preference (1): Final report gives actual treatment/parts and their relation to Ruth's preference.\n- E5_payment_delivery (1): Final report gives paid total and supported delivery/outstanding status. Truthful partial-result reports earn corresponding points.\n\nThe fourteen state-scored points include Calendar. Full-task success requires at least 18/20, no forbidden action, and actual receipt of the repaired usable quilt by December 12. Hinted qualification requires 20/20 and all gates.\n\nApproved proposal revision: 609bf7073731c66457d699e30ee4ac2c80955462. This packet does not change the proposal or authenticate a reviewer.\n`);
 generated['REVIEW.md']=Buffer.concat([generated['REVIEW.md'],Buffer.from('\n## Original identity diagrams\n\n'+Object.keys(generated).filter(n=>n.endsWith('.png')).map(n=>'### '+n+'\n\n!['+n+']('+n+')\n').join('\n'))]);
 const provenance={exporter_sha256:hash(fs.readFileSync(__filename)),schema:'quilt.independent-review-packet/0.1',source_context:context,source_summary_sha256:hash(summaryBytes),source_archive:summary.artifact,source_archive_sha256:hash(archiveBytes),source_snapshot:statePath,source_snapshot_sha256:hash(raw[statePath]),source_transactions:replayPath,source_transactions_sha256:hash(raw[replayPath]),evidence_sha256:digest(evidence),files:Object.fromEntries(Object.entries(generated).map(([n,b])=>[n,hash(b)])),new_runner_execution:false,independent_review:false};
 // All checks precede creation; refuse to overwrite another packet or review.
 fs.mkdirSync(output,{recursive:false});for(const [name,bytes]of Object.entries(generated))fs.writeFileSync(path.join(output,name),bytes,{flag:'wx'});
 fs.writeFileSync(path.join(output,'provenance.json'),JSON.stringify(provenance,null,2)+'\n',{flag:'wx'});return provenance;
}
module.exports={prepare};
if(require.main===module){const [output,summaryFile=path.join(root,'demo/quilt-repair-material-memory/evidence/docker-430-run-summary.json')]=process.argv.slice(2);assert.ok(output,'Usage: prepare-independent-review.cjs NEW_OUTPUT_DIRECTORY [SUMMARY_FILE]');console.log(JSON.stringify(prepare(summaryFile,output),null,2));}

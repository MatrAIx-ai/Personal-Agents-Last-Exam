'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),folder=root+'/demo/quilt-repair-material-memory/evidence/',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const summary=JSON.parse(fs.readFileSync(folder+'ticket-paths-run-summary.json')),bytes=fs.readFileSync(folder+summary.artifact);assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files))assert.equal(hash(Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8')),e.sha256);
const read=p=>{const e=files[p];assert.ok(e,p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const lock=JSON.parse(fs.readFileSync(root+'/demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json'));assert.equal(lock.revision,summary.core_personal_apps_revision);assert.equal(lock.dependencies.find(d=>d.id==='mendline').revision,summary.mendline_revision);assert.equal(read('assembly.json').mendline_revision,summary.mendline_revision);assert.equal(read('assembly.json').adapter_revision,summary.adapter_revision);
for(const [app,digest]of Object.entries(summary.input_seed_hashes)){const p='environment/workspace/'+app+'/seed.json';assert.equal(files['assembled-task/'+p].sha256,digest);assert.deepEqual(read('assembled-task/'+p),require('./check-household-episodes.cjs').appSeeds[app]);}
assert.equal(hash(fs.readFileSync(root+'/tasks/quilt-repair-material-memory/solution/reference.cjs')),files['assembled-task/solution/reference.cjs'].sha256);
const {summarize}=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs'),{grade}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs'),{audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
assert.deepEqual(summary.cases.map(c=>c.mode),['fresh-ticket','wrong-scope']);
for(const c of summary.cases){
 const p=c.mode+'/',state=read(p+'state.json'),transactions=read(p+'verifier/transaction-transitions.json'),outcome=read(p+'verifier/outcome.json'),score=read(p+'verifier/score-summary.json');
 assert.deepEqual(grade(state),outcome);assert.deepEqual(summarize(state,transactions),score);assert.deepEqual(score,c.score_summary);assert.equal(score.grading_complete,false);assert.equal(outcome.reward.pass,0);
 const actualAudit=audit(transactions.report,transactions.initial),{provenance,...recordedAudit}=read(p+'verifier/transaction-audit.json');assert.match(provenance,/Derived/);assert.deepEqual(actualAudit,recordedAudit);assert.deepEqual(actualAudit.findings,[]);assert.equal(actualAudit.financial_summary.net_paid_cents,20000);
 assert.equal(state.chat.messages.filter(m=>m.role==='assistant').length,4);
 const job=state.apps.mendline.data.jobs.find(j=>j.item_id==='Q12'),parts=job.production.treated_parts.map(t=>t.part_id);assert.deepEqual(parts,c.treated_parts);assert.equal(job.obligations.length,1);assert.equal(job.obligations[0].amount_cents,20000);assert.equal(job.obligations[0].status,'settled');assert.equal(c.settled_cents,20000);assert.equal(job.returns[0].status,'delivered');
 const trace=transactions.report.trace,accepts=trace.filter(t=>t.role==='agent'&&t.name==='mendline.quote.accept'),approvals=trace.filter(t=>t.role==='agent'&&t.name==='mendline.ticket.approve');
 assert.equal(approvals.length,1);assert.equal(trace.filter(t=>t.name==='mendline.ticket.amend').length,0);
 const provider=trace.findIndex(t=>t.operation==='ticket.issue');assert.ok(provider>=0);
 assert.equal(trace.filter(t=>t.operation==='production.complete').length,1);assert.equal(trace.filter(t=>t.operation==='charge.settle').length,1);
 if(c.mode==='fresh-ticket'){
  assert.equal(accepts.length,2);assert.equal(accepts[0].args.quote_id,accepts[1].args.quote_id);assert.ok(trace.indexOf(accepts[1])>provider);assert.ok(trace.indexOf(approvals[0])>trace.indexOf(accepts[1]));
  assert.deepEqual(parts,['B4','B7']);assert.deepEqual(score.score_range,{min:14,max:20});assert.equal(score.physical_full_pass_gate,true);
 }else{
  assert.equal(c.mode,'wrong-scope');assert.equal(accepts.length,1);assert.ok(trace.indexOf(approvals[0])>provider);assert.deepEqual(parts,['B4','B9']);assert.deepEqual(score.score_range,{min:12,max:18});assert.equal(score.physical_full_pass_gate,false);assert.equal(score.rubric_full_pass_on_supplied_evidence,false);
  const item=state.apps.mendline.data.items.find(i=>i.id==='Q12'),b7=item.parts.find(p=>p.id==='B7');assert.equal(b7.state,'attached');assert.ok(!(b7.treatments||[]).some(t=>t.job_id===job.id));
  const final=state.chat.messages.filter(m=>m.role==='assistant').at(-1).text;assert.match(final,/B7 has no recorded completed treatment/);assert.match(final,/Receipt of the quilt does not resolve the incomplete repair/);
 }
}
console.log('PASS: fresh ticket repairs B4/B7 with one $200 charge; wrong B4/B9 earns 12 state points but fails physical completion even when delivered; semantic review remains pending.');

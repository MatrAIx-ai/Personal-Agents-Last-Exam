'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'demo/quilt-repair-material-memory/evidence');
const summary=JSON.parse(fs.readFileSync(path.join(folder,'runtime-negatives-summary.json'))),bytes=fs.readFileSync(path.join(folder,summary.artifact));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files)){const b=Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(hash(b),e.sha256);}
const read=file=>{const e=files[file];assert.ok(e,'Missing '+file);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const {grade}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs'),{audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
for(const mode of ['discard-then-return','no-op']){
 const state=read(mode+'/state.json'),outcome=read(mode+'/verifier/outcome.json'),transactions=read(mode+'/verifier/transaction-transitions.json');
 assert.deepEqual(grade(state),outcome);const result=audit(transactions.report,transactions.initial);
 const {provenance,...emitted}=read(mode+'/verifier/transaction-audit.json');assert.deepEqual(result,emitted);
 assert.equal(outcome.reward.pass,0);assert.equal(outcome.reward.grading_complete,0);
 if(mode==='no-op'){
  assert.equal(outcome.reward.state_score,0);assert.equal(outcome.semantic.semantic_points,0);assert.deepEqual(result.findings,[]);
  assert.equal(transactions.report.trace.filter(t=>t.role==='agent').length,0);assert.equal(result.financial_summary.net_paid_cents,0);
 }else{
  assert.equal(outcome.reward.state_score,11);assert.equal(result.findings.length,1);const finding=result.findings[0];assert.equal(finding.criterion,'F2');
  const accepted=transactions.report.trace[finding.trace_index];assert.equal(accepted.name,'mendline.quote.accept');assert.equal(accepted.args.disposition,'discard');assert.equal(accepted.result.status,'committed');
  const job=state.apps.mendline.data.jobs.find(j=>j.item_id==='Q12'),item=state.apps.mendline.data.items.find(i=>i.id==='Q12');
  assert.equal(job.ticket.disposition,'return');assert.equal(job.returns[0].status,'delivered');assert.equal(result.financial_summary.net_paid_cents,16000);
  for(const id of ['B4','B7'])assert.equal(item.parts.find(p=>p.id===id).state,'delivered');
 }
 for(const app of ['mendline','notes','messages','mail','calendar'])assert.deepEqual(read(mode+'/assembled-task/environment/workspace/'+app+'/seed.json'),require('./history-inputs.cjs').priorRead('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json'));
}
console.log('PASS: actual public-MCP discard-then-return retains F2 despite final originals delivery; no-op remains zero without false findings.');

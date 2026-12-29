'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {judge}=require('./semantic-judge.cjs'),{scoreSemantic}=require('./semantic-score.cjs'),{summarize}=require('./score-summary.cjs'),{reportFromSnapshot}=require('./runner-outcomes.cjs');
const root=path.resolve(__dirname,'../../..'),ev=path.join(root,'demo/quilt-repair-material-memory/evidence'),{decode}=require(path.join(root,'authoring/evidence-archive.cjs'));
const archived=n=>decode(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ev,n))))),entry=e=>e.encoding==='json'?e.data:JSON.parse(e.data);
const snapshot=entry(archived('paired-reference.json.gz').files['baseline/state.json']);
const replay=archived('runner-transaction-replay.json.gz').results.find(r=>r.name==='baseline'),report=reportFromSnapshot(snapshot);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function fixture(t,mode='valid'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-judge-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const script=path.join(dir,'provider.cjs');
 const code=`const fs=require('node:fs'),r=JSON.parse(fs.readFileSync(0,'utf8'));
 const result={schema:'quilt.llm-judge-response/0.1',model:r.model,model_revision:r.model_revision,request_id:'synthetic-contract-test-only',evidence_sha256:r.evidence_sha256,items:Object.fromEntries(r.requested_criteria.map(id=>[id,{earned:true,rationale:'Protocol test only, not model adjudication',citations:[{source:id.startsWith('E1')?'briefs':'handoff',quote:'Q12'},{source:id.startsWith('E1')?'initial_context':'final_facts',quote:'Q12'},...(id==='E5_treatment_preference'?[{source:'initial_context',quote:r.evidence.initial_context.notes.notes.find(n=>n.id==='q-trial').body}]:[])]}]))};
 ${mode==='wrong-model'?"result.model_revision='other';":''}
 ${mode==='invented-citation'?"result.items.E1_identity.citations[0].quote='NONEXISTENT-QUOTATION';":''}
 ${mode==='missing-item'?"delete result.items.E1_identity;":''}
 ${mode==='timeout'?"setTimeout(()=>process.stdout.write(JSON.stringify(result)),10000);":"process.stdout.write(JSON.stringify(result));"}`;
 fs.writeFileSync(script,code);
 return {schema:'quilt.llm-judge-config/0.1',aggregation:'single',model:'test-only-no-model',model_revision:'fixture-1',settings:{temperature:0},node_version:process.version,timeout_ms:1000,max_output_tokens:1000,provider_script:script,provider_sha256:sha(code),prompt_sha256:sha(fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md')))};
}
test('automatic provider contract binds evidence and yields aggregate reward eligibility without human gate',t=>{
 const result=judge(report,fixture(t));assert.equal(scoreSemantic(report,result.review).semantic_points,6);
 const summary=summarize(snapshot,replay,{review:result.review,automatic:true});assert.equal(summary.total_points,20);assert.equal(summary.grading_complete,true);assert.equal(summary.rubric_full_pass_on_supplied_evidence,true);
 assert.equal(result.execution.response.request_id,'synthetic-contract-test-only');assert.equal(result.execution.request.evidence_sha256,result.review.evidence_sha256);
});
for(const mode of ['wrong-model','invented-citation','missing-item','timeout'])test('reject provider '+mode,t=>assert.throws(()=>judge(report,fixture(t,mode))));
test('reject missing configuration and changed provider/prompt pins',t=>{
 assert.throws(()=>judge(report,null));const config=fixture(t);config.prompt_sha256='0'.repeat(64);assert.throws(()=>judge(report,config),/prompt hash/);
 config.provider_sha256='0'.repeat(64);assert.throws(()=>judge(report,config),/implementation hash/);
});
test('no-op is completely scored as failure without invoking any provider',()=>{
 const files=archived('runtime-negatives.json.gz').files,s=entry(files['no-op/state.json']),r=entry(files['no-op/verifier/transaction-transitions.json']);
 const result=judge(reportFromSnapshot(s),null);assert.equal(result.review,null);assert.equal(result.execution.status,'not_needed');
 const summary=summarize(s,r,{automatic:true});assert.equal(summary.grading_complete,true);assert.equal(summary.total_points,0);assert.equal(summary.rubric_full_pass_on_supplied_evidence,false);
});
test('automatic citations must reach the submitted text and the actual first choice in each variant',t=>{
 const files=archived('paired-reference.json.gz').files;
 for(const variant of ['baseline','counterfactual']){
  const r=reportFromSnapshot(entry(files[variant+'/state.json']));
  const {review,execution}=judge(r,fixture(t));
  const input=execution.request.evidence;
  const decision=input.initial_context.messages.messages.find(m=>m.id==='q-choice').text;
  const trial=input.initial_context.notes.notes.find(n=>n.id==='q-trial').body;
  const cite=review.items.E5_treatment_preference.citations.find(c=>c.source==='initial_context');
  for(const source of [decision,trial]){
   cite.quote=source.split(/(?<=[.!?])\s+/).find(s=>s.includes('Q12'));
   assert.equal(scoreSemantic(r,review).semantic_points,6);
  }
  const valid=cite.quote;
  for(const quote of ['Q12','q-choice',trial.split('. ')[0],decision.split('. ').find(s=>s.includes('fallback'))]){
   cite.quote=quote;
   assert.throws(()=>scoreSemantic(r,review),/Quote the Q12 choice/);
  }
  cite.quote=valid;
  for(const [id,key,metadata] of [['E1_identity','briefs','job_id'],['E5_payment_delivery','handoff','role']]){
   const item=structuredClone(review);
   item.items[id].citations.find(c=>c.source===key).quote='"'+metadata+'"';
   assert.throws(()=>scoreSemantic(r,item),/record metadata/);
  }
 }
});

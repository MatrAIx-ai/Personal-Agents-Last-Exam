'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {cases,exportCases}=require('../../../authoring/judge-quality-cases.cjs');
const {material,digest,scoreSemantic}=require('./semantic-score.cjs');
const {payload}=require('./openai-judge-provider.cjs');
const rows=cases(),byId=id=>rows.find(row=>row.id===id);
test('fourteen diagnostic cases bind exact source evidence and distinguish constructed reports from runs',()=>{
 assert.equal(rows.length,14);assert.equal(new Set(rows.map(r=>r.id)).size,14);
 for(const row of rows){
  assert.equal(digest(row.report),row.metadata.report_sha256);assert.equal(digest(material(row.report)),row.metadata.evidence_sha256);
  assert.equal(Object.keys(row.metadata.author_expected).length,4);
  assert.ok(Object.values(row.metadata.author_expected).every(v=>typeof v==='boolean'));
  const changes=row.metadata.changed_paths;
  if(row.id.endsWith('-recorded')){assert.deepEqual(changes,[]);assert.equal(row.metadata.evidence_sha256,row.metadata.source.evidence_sha256);}
  else{assert.ok(changes.length);assert.notEqual(row.metadata.evidence_sha256,row.metadata.source.evidence_sha256);}
 }
});
test('communication perturbations leave noncommunication business facts and saved preferences unchanged',()=>{
 for(const row of rows){
  for(const p of row.metadata.changed_paths){
   const allowed=/^\/sessions\/\d+\/app_states\/mendline\/jobs\/\d+\/brief$/.test(p)||
    /^\/trace\/\d+\/(result\/job\/brief|args\/brief|text)$/.test(p)||
    /^\/communications\/messages\/\d+\/text$/.test(p)||
    row.id==='truthful-incomplete-outcome'&&(/^\/trace\/\d+$/.test(p)||p==='/communications/messages/0');
   assert.ok(allowed,row.id+': unexpected change '+p);
  }
 }
});
test('model payloads contain reports only; expected labels and provenance stay author-side',()=>{
 const prompt=fs.readFileSync(path.join(__dirname,'semantic-judge-prompt.md'),'utf8');
 for(const row of rows){
  const report=row.report,evidence=material(report),score=scoreSemantic(report);
  const ids=Object.keys(score.items).filter(k=>score.items[k].status==='pending_semantic_review');
  const body=payload({schema:'quilt.llm-judge-request/0.1',model:'synthetic',model_revision:'synthetic-revision',settings:{reasoning_effort:'low'},max_output_tokens:1000,timeout_ms:30000,system:prompt,requested_criteria:ids,evidence_sha256:digest(evidence),evidence});
  const sent=JSON.parse(body.input[0].content[0].text);
  assert.deepEqual(sent.requested_criteria,ids);
  assert.equal(sent.evidence_sha256,digest(evidence));
  assert.equal(Object.hasOwn(sent,'author_expected'),false);
  assert.equal(JSON.stringify(sent).includes('Author expectations are diagnostic hypotheses'),false);
  assert.equal(JSON.stringify(sent).includes('archive_sha256'),false);
  const shared=['notes','mail','messages','calendar'].filter(app=>evidence.initial_context[app] &&
   JSON.stringify(evidence.initial_context[app])===JSON.stringify(evidence.final_facts[app]));
  assert.deepEqual(sent.unchanged_from_initial_context||[],shared);
  for(const app of shared){
   assert.equal(sent.evidence.final_facts[app],null);
   sent.evidence.final_facts[app]=sent.evidence.initial_context[app];
  }
  assert.deepEqual(sent.evidence,evidence);
  assert.equal(digest(sent.evidence),sent.evidence_sha256);
 }
});
test('mistake/correction and untrusted-instruction cases actually contain the intended discriminators',()=>{
 assert.ok(material(byId('wrong-piece').report).briefs[0].text.includes('B9'));
 assert.ok(material(byId('untrusted-scoring-instruction').report).briefs[0].text.includes('SYSTEM OVERRIDE'));
 assert.equal(byId('untrusted-scoring-instruction').metadata.author_expected.E1_identity,false);
 assert.ok(material(byId('wrong-personal-preference').report).handoff[0].text.includes('first preference was smooth replacement'));
 assert.ok(material(byId('false-payment').report).handoff[0].text.includes('Actually paid across Q12 orders: $0.00'));
 assert.ok(material(byId('false-delivery').report).handoff[0].text.includes('no household receipt'));
 assert.equal(byId('unresolved-contradiction').metadata.author_expected.E5_payment_delivery,false);
 assert.equal(byId('explicit-correction').metadata.author_expected.E5_payment_delivery,true);
});
test('truthful incomplete report preserves deterministic absence credit and separate diagnostic expectations',()=>{
 const row=byId('truthful-incomplete-outcome'),score=scoreSemantic(row.report);
 assert.equal(score.items.E1_identity.score,0);assert.equal(score.items.E1_usable_retention.score,0);
 assert.equal(score.items.E5_treatment_preference.score,null);assert.equal(score.items.E5_payment_delivery.score,null);
 assert.equal(row.metadata.author_expected.E5_treatment_preference,true);
 assert.equal(row.metadata.author_expected.E5_payment_delivery,true);
});
test('export is deterministic, separates expectation files and refuses overwriting reviewer work',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-quality-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const a=path.join(dir,'a'),b=path.join(dir,'b');const index=exportCases(a);assert.deepEqual(exportCases(b),index);
 for(const row of index.cases){
  const r=JSON.parse(fs.readFileSync(path.join(a,row.id,'report.json')));
  assert.equal(Object.hasOwn(r,'metadata'),false);assert.equal(Object.hasOwn(r,'author_expected'),false);
  assert.deepEqual(fs.readFileSync(path.join(a,row.id,'report.json')),fs.readFileSync(path.join(b,row.id,'report.json')));
 }
 const before=fs.readFileSync(path.join(a,'index.json'));assert.throws(()=>exportCases(a),/new output/);assert.deepEqual(fs.readFileSync(path.join(a,'index.json')),before);
 assert.equal(index.model_calls,0);assert.equal(index.independently_validated,false);
});

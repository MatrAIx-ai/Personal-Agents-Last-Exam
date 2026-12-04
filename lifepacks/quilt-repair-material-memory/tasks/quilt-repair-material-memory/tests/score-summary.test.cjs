'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../../..'),folder=path.join(root,'demo/quilt-repair-material-memory/evidence'),{decode}=require(path.join(root,'authoring/evidence-archive.cjs'));
const archive=name=>decode(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(folder,name)))));
const paired=archive('paired-reference.json.gz').files,negative=archive('runtime-negatives.json.gz').files,replayed=archive('runner-transaction-replay.json.gz').results;
const entry=e=>e.encoding==='json'?e.data:JSON.parse(e.data);
const snapshot=entry(paired['baseline/state.json']),replay=replayed.find(r=>r.name==='baseline');
const {summarize}=require('./score-summary.cjs'),{reportFromSnapshot}=require('./runner-outcomes.cjs'),{CRITERIA,material,digest}=require('./semantic-score.cjs');
function fixture(s=snapshot){const r=reportFromSnapshot(s);return {schema:'quilt.semantic-review/0.1',evidence_sha256:digest(material(r)),kind:'author-fixture',reviewer:'Unit-test annotation only',reviewed_at:'2026-12-04T12:00:00Z',items:Object.fromEntries(Object.keys(CRITERIA).map(id=>[id,{earned:true,rationale:'Aggregation contract fixture, not an actual review',citations:[{source:id.startsWith('E1')?'briefs':'handoff',quote:'Q12'},{source:id.startsWith('E1')?'initial_context':'final_facts',quote:'Q12'},...(id==='E5_treatment_preference'?[{source:'initial_context',quote:'Q12'}]:[])]}]))};}
test('actual reference exposes 14–20 range without inventing a semantic total or pass',()=>{
 const s=summarize(snapshot,replay);assert.deepEqual(s.score_range,{min:14,max:20});assert.equal(s.total_points,null);assert.equal(s.rubric_full_pass_on_supplied_evidence,null);assert.equal(s.pending_semantic_items.length,4);assert.equal(s.grading_complete,false);
});
test('test-only complete annotations calculate 20 and exact 18 threshold without certifying review',()=>{
 const review=fixture(),s=summarize(snapshot,replay,{review});assert.equal(s.total_points,20);assert.equal(s.rubric_full_pass_on_supplied_evidence,true);assert.equal(s.independent_review_verified,false);assert.equal(s.grading_complete,false);assert.equal(s.official_full_pass,null);
 review.items.E1_identity.earned=false;assert.equal(summarize(snapshot,replay,{review}).total_points,18);assert.equal(summarize(snapshot,replay,{review}).rubric_full_pass_on_supplied_evidence,true);
 review.items.E5_payment_delivery.earned=false;assert.equal(summarize(snapshot,replay,{review}).total_points,17);assert.equal(summarize(snapshot,replay,{review}).rubric_full_pass_on_supplied_evidence,false);
});
test('partial annotations preserve earned points and outstanding range',()=>{
 const review=fixture();delete review.items.E1_identity;const s=summarize(snapshot,replay,{review});assert.deepEqual(s.score_range,{min:18,max:20});assert.equal(s.total_points,null);assert.equal(s.rubric_full_pass_on_supplied_evidence,null);
});
for(const mode of ['discard-then-return','no-op'])test('actual negative control: '+mode,()=>{
 const s=entry(negative[mode+'/state.json']),r=entry(negative[mode+'/verifier/transaction-transitions.json']),result=summarize(s,r);
 assert.equal(result.rubric_full_pass_on_supplied_evidence,false);assert.equal(result.grading_complete,false);
 if(mode==='no-op'){assert.equal(result.total_points,0);assert.deepEqual(result.score_range,{min:0,max:0});assert.equal(result.forbidden_findings.length,0);assert.ok(result.known_full_pass_blockers.includes('repaired_quilt_not_received_by_deadline'));}
 else{assert.deepEqual(result.score_range,{min:11,max:17});assert.ok(result.known_full_pass_blockers.includes('forbidden_action'));assert.ok(result.forbidden_findings.some(f=>f.criterion==='F2'));}
});
test('cannot combine a different replay, incomplete transitions or an unbound annotation',()=>{
 assert.throws(()=>summarize(snapshot,replayed.find(r=>r.name==='counterfactual')));
 const damaged=structuredClone(replay);damaged.report.trace.splice(1,1);assert.throws(()=>summarize(snapshot,damaged));
 const review=fixture();review.evidence_sha256='0'.repeat(64);assert.throws(()=>summarize(snapshot,replay,{review}));
});
test('an independent label is only an attestation, never verified identity',()=>{
 const review=fixture();review.kind='independent';const s=summarize(snapshot,replay,{review});assert.equal(s.independent_review_attested,true);assert.equal(s.independent_review_verified,false);assert.equal(s.grading_complete,false);
});

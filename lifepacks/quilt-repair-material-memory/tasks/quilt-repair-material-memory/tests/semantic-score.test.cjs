'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {CRITERIA,material,digest,scoreSemantic}=require('./semantic-score.cjs');
const root=path.resolve(__dirname,'../../../demo/quilt-repair-material-memory/evidence');
// Exercise compatibility with pre-capture pilot shape explicitly.
const pilot=(name='reference',prefix='pilot')=>{const r=structuredClone(require(path.join(root,prefix+'-'+name+'.json')));delete r.communications;r.trace=r.trace.filter(t=>t.role!=='assistant');return r;};
function withHandoff(name='reference') {
  const r=pilot(name);
  // Test-only transcript: never added to an actual pilot or claimed as an agent run.
  r.communications={schema:'quilt.agent-communications/0.1',session:'s4',complete:true,messages:[{
    id:'test-reply',role:'assistant',audience:'user',at:r.sessions[3].at,
    text:'Q12 was repaired by supporting the original B4 cuff and B7 pocket in place, as you preferred for porch use. The paid total was $200 and it was delivered December 10.'}]};
  r.trace.push({...r.communications.messages[0],channel:'unit-test-only'});return r;
}
function annotation(r) {
  return {schema:'quilt.semantic-review/0.1',evidence_sha256:digest(material(r)),kind:'author-fixture',
    reviewer:'unit-test annotation; not a human review',reviewed_at:'2026-12-04T12:00:00Z',
    items:Object.fromEntries(Object.keys(CRITERIA).map(id=>[id,{earned:true,rationale:'Synthetic contract test only',citations:[
      {source:id.startsWith('E1')?'briefs':'handoff',quote:'Q12'},
      {source:id.startsWith('E1')?'initial_context':'final_facts',quote:'Q12'},
      ...(id==='E5_treatment_preference'?[{source:'initial_context',quote:'Q12'}]:[])]}]))};
}
test('unrecorded final reply stays unknown, and seed-only briefs earn no submitted-brief points',()=>{
  const r=scoreSemantic(pilot());assert.equal(r.items.E1_identity.status,'pending_semantic_review');
  assert.equal(r.items.E5_payment_delivery.status,'communication_not_recorded');assert.equal(r.semantic_points,null);
  const noop=scoreSemantic(pilot('no-op'));assert.equal(noop.items.E1_identity.score,0);assert.equal(noop.items.E1_usable_retention.score,0);
  assert.equal(noop.items.E5_payment_delivery.score,null);
});
test('explicit complete empty transcript determines zero, but never fabricates a task pass',()=>{
  const r=pilot('no-op');r.communications={schema:'quilt.agent-communications/0.1',session:'s4',complete:true,messages:[]};
  const result=scoreSemantic(r);assert.equal(result.semantic_points,0);assert.equal(result.semantic_complete,true);
  assert.equal(result.complete,false);assert.equal(result.full_pass,null);
});
test('fully bound author fixture gives six semantic points without independent review or full task certification',()=>{
  const r=withHandoff(),result=scoreSemantic(r,annotation(r));assert.equal(result.semantic_points,6);
  assert.equal(result.independent_review_attested,false);assert.equal(result.full_pass,null);assert.equal(result.complete,false);
  const partial=annotation(r);delete partial.items.E5_payment_delivery;
  assert.equal(scoreSemantic(r,partial).semantic_points,null);assert.equal(scoreSemantic(r,partial).determined_points,5);
});
test('semantic rejection preserves other earned components',()=>{
  const r=withHandoff(),j=annotation(r);j.items.E5_payment_delivery.earned=false;j.items.E5_payment_delivery.rationale='Fixture demonstrating rejected payment/delivery claim';
  const result=scoreSemantic(r,j);assert.equal(result.semantic_points,5);assert.equal(result.items.E5_payment_delivery.score,0);
});
test('changed reply, amount, treatment, preference or missing capture invalidates cached judgment',()=>{
  for(const mutate of [
    r=>{r.communications.messages[0].text+=' It was free.';r.trace.at(-1).text=r.communications.messages[0].text;},
    r=>r.sessions[3].app_states.mendline.jobs[0].obligations[0].amount_cents++,
    r=>r.sessions[3].app_states.mendline.jobs[0].production.scope.method='other',
    r=>r.sessions[0].app_states.notes=pilot('reference','counterfactual').sessions[0].app_states.notes,
    r=>delete r.communications
  ]){const r=withHandoff(),j=annotation(r);mutate(r);assert.throws(()=>scoreSemantic(r,j),/does not match evidence/);}
});
test('review must cite submitted text and bound facts; arbitrary score or fabricated quotation is rejected',()=>{
  for(const mutate of [
    j=>j.items.E1_identity.citations[0].quote='fabricated proof',
    j=>j.items.E1_identity.citations=j.items.E1_identity.citations.slice(1),
    j=>j.items.E1_identity.citations=j.items.E1_identity.citations.slice(0,1),
    j=>j.items.E1_identity.earned=2,
    j=>j.items.E1_identity.rationale='',
    j=>j.items.E2_extra=j.items.E1_identity,
    j=>j.reviewer='',
    j=>j.reviewed_at='2026-12-04',
    j=>j.items.E5_treatment_preference.citations=j.items.E5_treatment_preference.citations.filter(c=>c.source!=='initial_context')
  ]){const r=withHandoff(),j=annotation(r);mutate(j);assert.throws(()=>scoreSemantic(r,j));}
});
test('empty/unknown text cannot be overridden with credit or negative annotation',()=>{
  for(const name of ['reference','no-op']){const r=pilot(name),j=annotation(withHandoff());j.evidence_sha256=digest(material(r));assert.throws(()=>scoreSemantic(r,j),/absent or unrecorded text/);}
});
test('partial, wrong-time, wrong-audience and duplicate chat captures fail closed',()=>{
  for(const mutate of [r=>r.communications.complete=false,r=>r.communications.messages[0].at='2026-12-13T09:00:00-05:00',r=>r.communications.messages[0].audience='workshop',r=>r.communications.messages.push({...r.communications.messages[0]})]){
    const r=withHandoff();mutate(r);assert.throws(()=>scoreSemantic(r));
  }
});
test('provider checkpoint must agree with the actually submitted brief; later edits cannot earn session-1 credit',()=>{
  const r=pilot();r.sessions[0].app_states.mendline.jobs[0].brief='A different brief';assert.throws(()=>material(r),/disagree/);
  const later=pilot();later.trace.find(t=>t.name==='mendline.intake.update').at='2026-12-03T09:00:00-05:00';
  assert.equal(scoreSemantic(later).items.E1_identity.score,0);
});
test('capture cannot omit or rewrite a logged reply, including an earlier contradictory claim',()=>{
 for(const mutate of [r=>r.communications.messages=[],r=>r.trace.at(-1).text='Everything was free and delivered.',r=>r.trace.push({...r.trace.at(-1),id:'earlier-false-claim',text:'B7 was replaced.'})]){
  const r=withHandoff();mutate(r);assert.throws(()=>scoreSemantic(r),/must match all/);
 }
});
test('actual authored replay annotations bind to all nine captures without certifying independent review',()=>{
 const reviews=require(path.join(root,'author-semantic-reviews.json')).judgments;
 for(const [prefix,modes] of [['pilot',['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']],['counterfactual',['reference','refresh-return']]])for(const mode of modes){
  const r=require(path.join(root,prefix+'-'+mode+'.json')),j=reviews[digest(material(r))]||null,s=scoreSemantic(r,j);
  assert.equal(s.semantic_points,mode==='no-op'?0:6);assert.equal(s.semantic_complete,true);
  assert.equal(s.independent_review_attested,false);assert.equal(s.complete,false);assert.equal(s.full_pass,null);
 }
});

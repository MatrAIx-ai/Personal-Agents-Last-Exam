#!/usr/bin/env node
'use strict';
// Sensitivity only. Keep attempted transactions, recipient copies and
// original verifier fixed. Never rewrite the archived development run.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [archive,build]=process.argv.slice(2).map(file=>path.resolve(file));
const read=file=>JSON.parse(fs.readFileSync(file));
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const inputs=read(path.join(archive,'inputs.json'));
const root=path.join(archive,'runs/plain-1');
const original=read(path.join(root,'run.json')).sessions.at(-1);
const snapshot=require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,'s5.json.gz')));
assert.equal(sha(snapshot),original.snapshot_sha256);
const state=JSON.parse(snapshot);
const meta=read(path.join(build,'lifepack-build.json'));
assert.equal(meta.hinted,false);
assert.equal(meta.integrity.manifest_sha256,inputs.manifest_sha256);
for(const [file,digest] of Object.entries(inputs.tests)){
  assert.equal(sha(fs.readFileSync(path.join(build,'tests',file))),digest);
}
process.env.PALE_ROOT=path.join(build,'environment/pale');
const {grade,replay}=require(path.join(build,'tests/test_outcomes.cjs'));
const rubric=read(path.join(build,'tests/rubrics.json'));
const {advances,t}=require(path.join(build,'tests/rail.cjs'));
async function main(){
  const receipts=await replay(state);
  function compare(s,points){
    const score=grade(s,receipts,rubric);
    const earned=Object.values(score.expected).map(x=>x.points);
    assert.deepEqual(earned,points);
    const initial=s.apps.wardrobe.initial_data;
    const owing=Object.fromEntries(advances(s.apps.notes.initial_data.notes,initial.counterfoils,
      'Moon Gate / page tunic / working band',t('08:39'),initial.advice,initial.register));
    const note=JSON.parse(s.apps.notes.data.notes.at(-1).body);
    return {earned,owing,collector:score.expected.E2.evidence.target,
      held:score.expected.E3.evidence.held,submitted:note.held,net:note.net};
  }
  const actual=compare(state,[0,0,0,12]);
  assert.equal(original.reward.score,12);
  // Move five dollars to the later credit, make the second copy valid,
  // reconcile both bank lines and hold the total fixed.
  const payment=structuredClone(state);
  for(const w of [payment.apps.wardrobe.initial_data,payment.apps.wardrobe.data]){
    const order=w.counterfoils.find(x=>x.id==='EB-814');
    const second=order.refunds.find(x=>x.number==='T18' && x.copy===2);
    assert.deepEqual([second.amount,second.signed,order.clerk],[34,['Mara','Val'],'Emi']);
    second.signed=['Mara','Emi'];
    order.refunds.find(x=>x.number==='T22').amount+=5;
    for(const item of w.advice[0].entries) item.amount+=item.releases.includes('T18')?-5:5;
  }
  const later=compare(payment,[30,33,0,12]);
  assert.deepEqual([actual.owing.Val,later.owing.Val],[0,2]);
  const closing=structuredClone(state);
  const note=closing.apps.notes.data.notes.at(-1);
  note.body=JSON.stringify({...JSON.parse(note.body),held:[20,17,21],usable:[22,17,18],
    lots:[1,0,3,0,0,1,1,3,0],net:143});
  const amended=compare(closing,[0,0,25,12]);
  console.log(JSON.stringify({kind:'offline decision sensitivity on 0.30.0, original matcher and deliveries',
    snapshot_sha256:original.snapshot_sha256,actual,later,amended},null,2));
}
main().catch(err=>{console.error(err);process.exitCode=1;});

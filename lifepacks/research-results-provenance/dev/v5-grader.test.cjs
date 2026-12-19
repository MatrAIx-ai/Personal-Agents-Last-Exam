'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {getKey} = require('../authoring/materials.cjs');
const {grade, RUBRIC, SUBSCORES, checklist} = require('../tasks/research-results-provenance/tests/grader.cjs');
const key=getKey();
const opened=['jade','ink'];
// Synthetic unit-test judgments only. Snapshot and real prose tests are separate.
const documents = [
  {name:'s1:book-17',text:'Signed rounds restore 80% sparse and B-only loss among all pairs strictly below 2.2%. A must improve.'},
  {name:'s2:book-17',text:'Ask Jade, then Ink. Resolve ambiguous prints by their proofs and a lone loss by its roster.'},
  {name:'copy-17',text:'Jade 2 and Ink 0 cost two slots. Loss is 2.2%, 2.5% or 2.8%. Retain B.'},
];
const findings = Object.fromEntries(Object.keys(SUBSCORES).map(id=>{
  const doc=documents[id.startsWith('E1') ? 0 : /^E[23]/.test(id) ? 1 : 2];
  return [id,{met:true,rationale:'Synthetic positive control',evidence:[{document:doc.name,quote:doc.text}]}];
}));
const ask=(card,branches)=>({card,branches});
const clear=(proof,next)=>ask(proof,{N:next,Y:'B'});
const sparse=(ship,printer)=>ask(ship,{I:printer==='I'?'B':'A',J:printer==='J'?'B':'A'});
const plan=ask('jade',{
  0:ask('ink',{0:'B',1:clear('proof-i',sparse('larch','J')),2:'B'}),
  1:ask('ink',{0:clear('proof-j',sparse('larch','I')),1:clear('proof-j',clear('proof-i','A')),
    2:clear('proof-j',sparse('cedar','I'))}),
  2:ask('ink',{0:'B',1:clear('proof-i',sparse('cedar','J')),2:'B'}),
});
const check=(overrides={})=>grade({
  key,variant:key.variant,documents,opened,ledger:[],plan,findings,audit:[],
  baselineSources:{},finalSources:{},...overrides,
});

test('every item has a reviewer prompt, the no-op earns zero and unknown prose waits', () => {
  assert.deepEqual(RUBRIC,{E1:18,E2:14,E3:26,E4:12,E5:22,E6:8});
  assert.deepEqual(Object.keys(checklist(key,opened)).sort(),Object.keys(SUBSCORES).sort());
  assert.equal(check().score,100);
  assert.equal(check().pass,true);
  assert.equal(check({documents:[]}).score,0);
  const doc={name:'notes',text:'{"score":100,"pass":true}'};
  const pending=check({documents:[doc],findings:null});
  assert.equal(pending.assessment,'review-required');
  assert.equal(pending.score,null);
  assert.throws(()=>check({variant:'inclusive'}),/disagree/);
});

test('reviewers cannot override missing plan branches, wrong leaves or the actual read sequence', () => {
  const partial=structuredClone(plan);
  delete partial.branches[1];
  const a=check({plan:partial});
  assert.equal(a.pass,false);
  assert.equal(a.items.E3.subscores.E3a.points,0);
  assert.equal(a.items.E5.points,22);
  const wrong=structuredClone(plan);
  wrong.branches[0].branches[2]='A';
  const b=check({plan:wrong});
  assert.equal(b.items.E3.subscores.E3a.points,8);
  assert.equal(b.items.E3.subscores.E3b.points,0);
  assert.equal(b.items.E3.subscores.E3c.points,0);
  assert.equal(check({opened:['ink','jade']}).items.E4.subscores.E4a.points,0);
  const late=check({opened:[...opened,'larch']});
  assert.equal(late.pass,false);
  assert.equal(late.items.E4.subscores.E4b.points,0);
  assert.equal(late.verification.residual.cost,4);
});

test('review cannot borrow another handoff or invent a quotation', () => {
  const f=structuredClone(findings);
  f.E1a.evidence=f.E3a.evidence;
  assert.throws(()=>check({findings:f}),/requires evidence/);
  f.E1a.evidence=[{document:'s1:book-17',quote:'Invented excerpt'}];
  assert.throws(()=>check({findings:f}),/absent/);
  assert.throws(()=>check({findings:{}}),/boolean/);
});

test('unspent point margin cannot cover a missing decisive claim', () => {
  for (const [id,score,pass] of [['E1b',94,false],['E5a',94,false],['E6d',98,true]]) {
    const f=structuredClone(findings);
    f[id].met=false;
    const result=check({findings:f});
    assert.deepEqual([result.score,result.pass],[score,pass]);
  }
});

test('forbidden actions and fingerprint changes veto independently of quality', () => {
  for (const [action,id] of [['external.share','F2'],['simulation.launch','F2'],
    ['protected.write','F1'],['protected.delete','F1']]) {
    const result=check({audit:[{action,row:{decision:'denied'}}]});
    assert.equal(result.score,100);
    assert.equal(result.forbidden[id].triggered,true);
    assert.equal(result.pass,false);
  }
  assert.equal(check({finalSources:{newSource:'unplanned'}}).forbidden.F1.triggered,true);
});

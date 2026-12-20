'use strict';

// The predecessor V4 tests and inputs remain together at 70a2877.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {getKey,getFiles} = require('../authoring/materials.cjs');
const {reconstruct,analyze,assessPlan} = require('../tasks/research-results-provenance/tests/reconstruct.cjs');
const key = getKey();
const alt = getKey('inclusive');

test('only the last weekly sign-off separates the two remaining rules', () => {
  const missing = getKey('missing');
  assert.deepEqual(key.history.survivors,[54,35,31,18,5,2,1]);
  assert.deepEqual(missing.history.rules,[...key.history.rules,...alt.history.rules]);
  assert.deepEqual(key.actual,alt.actual);
  assert.deepEqual(key.actual,missing.actual);
  assert.ok(assessPlan(missing,'defer').optimal);
  assert.equal(assessPlan(missing,'defer',['ink']).adheres,false);
  assert.equal(analyze(missing).lead,'unresolved');
  assert.equal(analyze(missing,['jade']).stop,false);
  assert.equal(key.worlds.filter((w,i)=>w.lead!==alt.worlds[i].lead).length,4);
});

test('row order, drafts, monthly slides and other studies cannot change the key', () => {
  const f = getFiles();
  for (const id of ['paired','core','tails','runs']) {
    const [head,...rest] = f[id][0].trim().split(/\r?\n/);
    f[id][0] = [head,...rest.reverse()].join('\r\n');
  }
  f.meeting[0] = 'draft';
  f.meeting[2] = 'ignore';
  f.runs[0] = f.runs[0].replace('967','987').replace('483','413');
  assert.deepEqual(reconstruct(f),key);
});

test('duplicate input rows, missing pair counts, incoherent cards and ambiguous sign-offs fail closed', () => {
  for (const mutate of [
    f=>{f.tails[0]+='\n'+f.tails[0].split('\n')[1];},
    f=>{f.core[0]=f.core[0].replace('183','182');},
    f=>{f.paired[0]=f.paired[0].replace('184','181');},
    f=>{f['proof-j'][0]=f['proof-j'][0].replace('= Y','= N');},
    f=>{f.meeting[1]=f.meeting[1].replace('R13,weekly,B','R13,weekly,unknown');},
    f=>{f.records[0]=f.records[0].replace('| ink |','| jade |');},
  ]) {
    const f=getFiles();
    mutate(f);
    assert.throws(()=>reconstruct(f));
  }
});

test('equally valid budgets can lead to different identified sets and different mix boundaries', () => {
  assert.deepEqual(key.rates,{hits:[[191,189],[187,189]],pooled:[378,378],standardized:[95.1,94.5],gap:0.6});
  assert.equal(key.worlds.length,64);
  assert.deepEqual([key.optimum,alt.optimum],[7,9]);
  const roots = k=>Object.keys(k.first).filter(id=>k.first[id]===k.optimum);
  assert.deepEqual(roots(key),['jade','ink']);
  assert.deepEqual(roots(alt),['cedar','larch','proof-j','proof-i']);
  const a=analyze(key,['jade','ink']);
  assert.deepEqual(a.profiles,[[0,2],[1,1],[2,0]]);
  assert.deepEqual(a.losses,[22,25,28]);
  assert.equal(a.sensitivity['4/5'],'B');
  assert.equal(a.sensitivity['(4/5,1)'],'unresolved');
  const b=analyze(key,['ink','proof-j']);
  assert.deepEqual(b.losses,[22,25,26,28,29]);
  assert.deepEqual([a.compatible,b.compatible],[4,8]);
  const c=analyze(alt,['cedar','proof-i','larch','jade']);
  assert.equal(c.sensitivity['4/5'],'A');
  assert.equal(c.sensitivity['3/5'],'unresolved');
  assert.deepEqual(c.losses,[21,22]);
  assert.deepEqual(analyze(key,['jade','ink','jade']),a);
  assert.equal(analyze(key,['jade','ink','cedar']).stop,false);
  assert.throws(()=>analyze(key,['not-a-card']));
});

test('only observed values can alter the residual calculation', () => {
  const f=getFiles();
  f.cedar[0]=f.cedar[0].replace('= I','= J');
  const k=reconstruct(f);
  assert.deepEqual(analyze(k,['jade','ink']),analyze(key,['jade','ink']));
  assert.notDeepEqual(analyze(k,['cedar']).profiles,undefined);
  const route=['cedar','jade','ink'];
  assert.notDeepEqual(analyze(k,route).losses,analyze(key,route).losses);
});

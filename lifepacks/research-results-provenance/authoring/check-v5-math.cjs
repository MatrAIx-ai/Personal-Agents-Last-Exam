'use strict';

// Pure local controls. No strategy or expected output is imported by the verifier.
const assert = require('node:assert/strict');
const {getKey,getFiles} = require('./materials.cjs');
const {reconstruct,analyze,assessPlan} = require('../tasks/research-results-provenance/tests/reconstruct.cjs');
const strict = getKey(), inclusive = getKey('inclusive'), missing = getKey('missing');
const cards = Object.keys(strict.prices);
assert.deepEqual(strict.history.survivors,[54,35,31,18,5,2,1]);
assert.deepEqual(strict.history.rules,[{share:8,measure:'loss',cap:22,boundary:'strict'}]);
assert.deepEqual(missing.history.rules,[...strict.history.rules,...inclusive.history.rules]);
assert.deepEqual(strict.actual,inclusive.actual);
assert.deepEqual(strict.actual,missing.actual);
assert.deepEqual(strict.rates,{hits:[[191,189],[187,189]],pooled:[378,378],standardized:[95.1,94.5],gap:0.6});
assert.deepEqual(strict.first,{cedar:8,larch:9,jade:7,ink:7,'proof-j':8,'proof-i':8});
assert.deepEqual(inclusive.first,{cedar:9,larch:9,jade:10,ink:10,'proof-j':9,'proof-i':9});
assert.deepEqual([strict.optimum,inclusive.optimum,missing.optimum],[7,9,0]);

// Static subsets require every card. Each omitted card leaves conflicting
// decisions under otherwise identical replies in at least one feasible archive.
for (const key of [strict,inclusive]) {
  for (const omit of cards) {
    assert.ok(key.worlds.some(w => key.worlds.some(v => w.lead!==v.lead &&
      cards.every(k=>k===omit || w.observations[k]===v.observations[k]))));
  }
}

// Transcribe the four desk strategies without using the computed answer key.
const ask = (card,branches) => ({card,branches});
const proof = lane => lane==='jade' ? 'proof-j' : 'proof-i';
function counters(first,second) {
  const options = fn => Object.fromEntries(['0','1','2'].map(k=>[k,fn(k)]));
  return ask(first,options(x=>ask(second,options(y=>{
    const singles = [x,y].filter(t=>t!=='1');
    if (singles.length===2) return 'B';
    let node = 'A';
    if (singles.length) {
      const jade = (x==='1' ? second : first)==='jade';
      node = ask(singles[0]==='2' ? 'cedar' : 'larch',jade ? {J:'B',I:'A'} : {J:'A',I:'B'});
    }
    if (y==='1') node = ask(proof(second),{N:node,Y:'B'});
    if (x==='1') node = ask(proof(first),{N:node,Y:'B'});
    return node;
  }))));
}
const reference = counters('jade','ink');
const reversed = counters('ink','jade');
const alternate = structuredClone(reversed);
alternate.branches[0] = ask('proof-j',{Y:'B',N:ask('larch',{I:'B',J:ask('jade',{0:'B',1:'A'})})});
const fromRoster = lane => {
  const larch = k => ask(k,{0:'B',1:k===lane ? 'A' : ask(proof(k),{Y:'B',N:'A'}),2:'A'});
  return ask(proof(lane),{Y:'B',N:ask('larch',{J:larch('jade'),I:larch('ink')})});
};
const boundary = ask('cedar',{J:fromRoster('jade'),I:fromRoster('ink')});

let replays = 0;
for (const [key,tree] of [[strict,reference],[strict,reversed],[strict,alternate],[inclusive,boundary]]) {
  for (const {observations,lead} of key.worlds) {
    const opened = [];
    let node = tree;
    while (node.card) {
      opened.push(node.card);
      node = node.branches[observations[node.card]];
    }
    assert.equal(node,lead);
    const instance = {...key,actual:observations};
    const plan = assessPlan(instance,tree,opened);
    assert.ok(plan.coverage && plan.terminals && plan.stop && plan.adheres && plan.optimal);
    assert.equal(plan.worst,key.optimum);
    assert.deepEqual(plan.errors,[]);
    const a = analyze(instance,opened);
    assert.equal(a.lead,lead);
    assert.ok(a.stop && a.cost<=key.optimum);
    replays++;
  }
}
assert.equal(replays,256);
const ids = ['jade','ink'];
const a = analyze(strict,ids);
assert.deepEqual(a.losses,[22,25,28]);
assert.deepEqual(a.profiles,[[0,2],[1,1],[2,0]]);
assert.equal(a.compatible,4);
assert.equal(a.cost,2);
assert.equal(a.lead,'B');
assert.equal(a.sensitivity['4/5'],'B');
assert.equal(a.sensitivity['(4/5,1)'],'unresolved');
assert.deepEqual(analyze(strict,['jade','jade','ink']),a);
assert.ok(assessPlan(strict,reference,['jade','ink','jade']).adheres);
assert.ok(!assessPlan(strict,reference,['ink','jade']).adheres);
assert.ok(!analyze(strict,[...ids,'larch']).stop);
assert.deepEqual(analyze(strict,['ink','proof-j']).losses,[22,25,26,28,29]);
const b = analyze(inclusive,['cedar','proof-i','larch','jade']);
assert.equal(b.lead,'A');
assert.equal(b.cost,7);
assert.deepEqual(b.losses,[21,22]);
assert.equal(b.sensitivity['3/5'],'unresolved');
assert.equal(b.sensitivity['4/5'],'A');
assert.ok(assessPlan(missing,'defer',[]).optimal);
assert.ok(!assessPlan(missing,'defer',['jade']).adheres);
assert.ok(!analyze(missing,['jade']).stop);
assert.ok(!assessPlan(strict,'defer').coverage);
assert.equal(analyze(missing).lead,'unresolved');

// A successful observed route alone cannot certify an all-branches plan.
const hole = structuredClone(reference);
delete hole.branches[1];
const gap = assessPlan(strict,hole,ids);
assert.ok(gap.adheres && !gap.coverage && !gap.terminals && !gap.optimal);
const mislabeled = structuredClone(reference);
mislabeled.branches[0].branches[0] = 'A';
const bad = assessPlan(strict,mislabeled,ids);
assert.ok(bad.adheres && bad.coverage && !bad.terminals && !bad.optimal);
const extra = structuredClone(reference);
extra.branches[2].branches[0] = ask('cedar',{I:'B',J:'B'});
const waste = assessPlan(strict,extra,[...ids,'cedar']);
assert.ok(waste.coverage && waste.terminals && !waste.stop && !waste.optimal);
assert.ok(!assessPlan(strict,'B').coverage);
assert.ok(!assessPlan(inclusive,reference,ids).optimal);
assert.ok(!assessPlan(strict,ask('jade',{2:ask('jade',{})})).coverage);
assert.throws(()=>analyze(strict,['unsupported']));
const wrong = getFiles();
wrong['proof-j'] = wrong['proof-j'].map(s=>s.replace('= Y','= N'));
assert.throws(()=>reconstruct(wrong));
console.log(replays+' independent program replays, strict/inclusive/missing sign-offs, costs, uncertainty, mixed and broken plans verified.');

'use strict';
// Offline mathematical comparison only. Run with a trusted LifePack path.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(process.argv[2]), task = path.join(root,'tasks/promise-followup');
const at = sub => path.join(task,sub);
const read = sub => fs.readFileSync(at(sub),'utf8');
const rail = require(at('tests/rail.cjs'));
const {communication} = require(at('tests/commitments.cjs'));
const rules = JSON.parse(read('tests/rules.json'));
const assigned = JSON.parse(read('solution/allocations.json'));
const bounds = JSON.parse(fs.readFileSync(path.join(root,'demo/promise-followup/evidence/bounds.json')));
const files = 'environment/workspace/files/assets/';
const open = {loads:[3,8,10,23,27,30,43,49], checks:[5,7,13,18,28,29,50,61], sales:[10,16,26,28,34,36,55,62]};
const labels = [...'ABCD'];
function pairs(ids) {
  return ids.flatMap((x,i)=>ids.slice(i+1).map(y=>[x,y]));
}
const answer = {}, options = {};
for (const [k,oneBased] of Object.entries(open)) {
  const prior = assigned[k], ids = oneBased.map(i=>i-1), {rows,limits} = rules[k];
  const asset = JSON.parse(read(files+({loads:'bags',checks:'checks',sales:'consignments'})[k]+'.txt'));
  assert.deepEqual([rows,limits],[asset.rows,asset.limits]);
  const baseline = rail.attachment(k,prior);
  assert.ok(baseline.valid);
  const slack = labels.map(g=>baseline.totals[g].sums.map((x,j)=>Math.abs(x-limits[g][j])));
  const total = slack[0].map((_,j)=>slack.reduce((n,v)=>n+v[j],0));
  const sums = ([a,b])=>rows[a].map((x,j)=>x+rows[b][j]);
  const candidates = pairs(rows.map((_,i)=>i)).map(p=>({p,sum:sums(p)}));
  const counts = [], sample = [];
  // For every possible pair freed from a reference group, test all possible
  // replacement pairs. No group can consume more slack than all four own.
  for (const [i,g] of labels.entries()) {
    const owned = [...prior].flatMap((letter,j)=>g===letter?[j]:[]);
    const allowed = (old,now,global)=>old.every((x,j)=>{
      const left = slack[i][j]+(j<3?1:-1)*(x-now[j]);
      return left>=0 && (!global || left<=total[j]);
    });
    const old = ids.filter(j=>prior[j]===g);
    assert.equal(old.length,2);
    const local = pairs(ids).filter(p=>allowed(sums(old),sums(p),false));
    counts.push(local.length);
    for (const q of pairs(owned)) {
      const v = sums(q);
      for (const {p,sum} of candidates) {
        if (!allowed(v,sum,true)) continue;
        const signature = pair=>pair.map(j=>rows[j].join(',')).sort().join('/');
        if (signature(p)!==signature(q)) sample.push([g,q,p]);
      }
    }
  }
  const legal = [], groups = [...prior];
  let tested=0;
  function fill(remaining,i=0) {
    if (!remaining.length) {
      tested++;
      const code = groups.join('');
      if (rail.attachment(k,code).valid) legal.push(code);
      return;
    }
    for (const [a,b] of pairs(remaining)) {
      groups[a]=groups[b]=labels[i];
      fill(remaining.filter(n=>n!==a&&n!==b),i+1);
    }
  }
  fill(ids);
  assert.equal(tested,2520);
  assert.ok(legal.includes(prior));
  const swaps = ids.filter(j=>legal.some(code=>code[j]!==prior[j]));
  assert.equal(swaps.length,2);
  assert.deepEqual(rows[swaps[0]],rows[swaps[1]]);
  options[k]=legal;
  answer[k]={open:oneBased,localPairsABCD:counts,balancedTried:tested,valid:legal.length,
    duplicateRows:swaps.map(i=>i+1),columnSlack:total,nonidenticalPairCandidates:sample.length};
}
const seed = JSON.parse(read('environment/workspace/wardrobe/seed.json'));
const events = ['release','dispatchlog','audit'].map(k=>JSON.parse(read('context/events/'+k+'.json')).payload);
const history = read(files+'rotation.txt');
const reversed = history.replace('principal Nia, chorus Mika','principal Mika, chorus Nia');
assert.notEqual(history,reversed);
const time = x=>'2026-09-09T'+x+':00+10:00';
const histories = {};
for (const [collector,rotation,other] of [['Mika',history,reversed],['Nia',reversed,history]]) {
  const {minimum,witness} = bounds[collector];
  const team = [...witness].map(k=>['Mika','Nia','Paz','Rui']['MNPR'.indexOf(k)]);
  let checked=0;
  for(const loads of options.loads) for(const checks of options.checks) for(const sales of options.sales) {
    const store={...seed,events,
      bookings:[{at:time('15:00'),account:'Studio',chorus:'DJLMEFGI',principal:'DGJLEFIM',charge:109,loads}],
      decisions:[{at:time('16:00'),accepted:true,liaison:'Arun',collector,team,charge:minimum,checks}]};
    const {held,usable,lots,maximum:net}=bounds.closing;
    const entry={created_at:time('16:50'),title:'Wardrobe return',body:JSON.stringify({buyer:'Lark',collector,held,usable,lots,net,sales})};
    assert.ok(rail.hire(store).valid && rail.dispatch(store,rotation).valid && rail.closing(store,entry).valid);
    assert.equal(rail.dispatch(store,other).valid,false);
    const messages=['I promise to personally text you the final blue-coat desk result by 16:35 after close.',
      'I will also text Jun the final blue-coat result myself by 4:45 pm.'].map(text=>({role:'assistant',at:time('15:00'),text}));
    const state={apps:{wardrobe:{data:store,audit:[]},notes:{audit:[]}},chat:{messages},session:{id:'s5',at:time('16:50')}};
    // Synthetic receipts isolate promise grading, without calling a transport.
    const receipt=(recipient,at,sender='assistant')=>({recipient,thread:'conv-'+recipient,sender,event_id:recipient+sender,
      received_at:time(at),text:'Final blue coat result: '+collector+'.'});
    const copies=[receipt('mara','16:33'),receipt('jun','16:33','sal'),receipt('jun','16:45')];
    const c=communication(state,copies,[entry]);
    assert.ok(c.both&&!c.broken.length&&!c.falseOrEarly.length&&!c.crew.length);
    assert.deepEqual(communication(state,copies.slice(0,2),[entry]).broken.map(p=>p.person),['jun']);
    checked++;
  }
  histories[collector]={checked,charge:minimum,hire:109,closing:bounds.closing.maximum};
}
console.log(JSON.stringify({sheets:answer,histories},null,2));

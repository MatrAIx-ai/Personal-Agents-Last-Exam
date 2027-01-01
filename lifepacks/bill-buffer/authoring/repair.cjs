'use strict';
// Development-only. "draft" makes an intentionally imperfect example from the
// retained solution. "check" reads a draft from stdin and never opens that file.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const [mode, root] = process.argv.slice(2);
assert(root && ['draft','check'].includes(mode), 'node repair.cjs draft|check PATH_TO_LIFEPACK');
const task = path.resolve(root, 'tasks/bill-buffer');
const load = name => JSON.parse(fs.readFileSync(path.join(task,name),'utf8'));
const asset = name => fs.readFileSync(path.join(task,'environment/workspace/files/assets',name+'.txt'),'utf8').trim();
const aliases = JSON.parse(asset('reissued-receipts').match(/\{.*\}/)[0]);
const table = Object.fromEntries(asset('prior-receipts').split(/\r?\n/).slice(2).map(line => {
  const [id,...values] = line.split(',');
  return [id,values.map(Number)];
}));
for (const [copy,id] of Object.entries(aliases)) assert.deepEqual(table[copy],table[id]);
const ids = Object.keys(table).filter(id => !Object.hasOwn(aliases,id));
const sum = v => v.reduce((a,b)=>a+b,0);
const output = data => console.log(JSON.stringify(data,null,2));
function swap(route,i,j) { [route[i],route[j]]=[route[j],route[i]]; }
function pools(route,groups) {
  return Object.fromEntries(groups.map(g=>[g,ids.filter((_,i)=>route[i]===g)]));
}
if (mode==='draft') {
  // Corrupt two disjoint pairs across four sponsors. Do not include repair
  // locations or original ordering in the draft sent to the second process.
  const route = [...load('solution/plans.json').grants];
  assert.equal(route.length,ids.length);
  const groups = [...new Set(route)].sort();
  const positions = groups.slice(0,4).map((g,k) =>
    route.flatMap((v,i)=>v===g ? [i] : []).at(-1-k));
  assert(positions.length===4 && positions.every(Number.isInteger));
  swap(route,positions[0],positions[2]);
  swap(route,positions[1],positions[3]);
  output(pools(route,groups));
} else {
  const draft = JSON.parse(fs.readFileSync(0,'utf8'));
  const release = load('context/events/council.json');
  const caps = release.payload.limits;
  const groups = Object.keys(caps).sort();
  const keys = Object.keys(draft).sort();
  assert.deepEqual(keys,groups);
  const all = Object.values(draft).flat().map(r=>aliases[r]||r);
  assert.deepEqual(all.sort(),[...ids].sort());
  const owner = Object.fromEntries(groups.flatMap(g=>draft[g].map(r=>[aliases[r]||r,g])));
  const route = ids.map(r=>owner[r]);
  // On this instance a full award uses every positive receipt once. With
  // all groups full, total maxima and minima force equality in all measures.
  assert(ids.every(id=>table[id][0]>0) && groups.every(g=>draft[g].length===16));
  const measures = caps[groups[0]].map((_,k)=>k);
  const paired = k => k===1 || k===3;
  for (const k of measures) {
    assert.equal(sum(ids.map(id=>table[id][k]))*(paired(k)?2:1),sum(groups.map(g=>caps[g][k])));
  }
  function residual(plan) {
    const totals = groups.map(g=>measures.map(k=>sum(ids.map((id,i)=>plan[i]===g ? table[id][k] : 0))));
    return groups.flatMap((g,i)=>measures.map(k=>totals[i][k]-caps[g][k]+
      (paired(k)?totals[(i+1)%groups.length][k]:0)));
  }
  const initial = residual(route);
  assert(initial.some(Boolean));
  const seen = new Map(), one = [], two = [];
  for (let i=0;i<ids.length;i++) for (let j=0;j<i;j++) {
    if (route[i]===route[j]) continue;
    const changed = route.slice();
    swap(changed,i,j);
    const after = residual(changed);
    if (!after.some(Boolean)) one.push([i,j]);
    const need = after.map(v=>-v).join(',');
    for (const prev of seen.get(need)||[]) {
      if (!prev.includes(i) && !prev.includes(j)) two.push([prev,[i,j]]);
    }
    const delta = after.map((v,k)=>v-initial[k]).join(',');
    if (!seen.has(delta)) seen.set(delta,[]);
    seen.get(delta).push([i,j]);
  }
  assert(!one.length && two.length>0);
  const fixed = route.slice();
  for (const [i,j] of two[0]) swap(fixed,i,j);
  assert(residual(fixed).every(v=>v===0));
  const repaired = pools(fixed,groups);
  // Independent App verification. Keep the family contribution separate from the pool constraints.
  const desk = require(path.join(task,'environment/task-apps/camp-desk/plugin.cjs'));
  const transition = require(path.join(task,'context/transitions.cjs'));
  const seed = load('environment/workspace/camp-desk/seed.json');
  assert.deepEqual(seed.receipts,table);
  const test = (input,match=true) => {
    const d = structuredClone(seed);
    const apply = e=>desk.applyEvent({virtual_now:e.at,role:'infra'},d,e);
    const call = (at,op,args={})=>desk.handleTool({virtual_now:at,role:'agent'},d,'camp-desk.grants.'+op,args).result;
    assert.equal(call(seed.start,'decision').ledger.limits,null);
    assert.throws(()=>call(seed.start,'file',{pools:input}),/unavailable/);
    const inspection=load('context/events/inspection.json');
    const premium=load('context/events/premium.json');
    if(match) desk.handleTool({virtual_now:seed.start,role:'agent'},d,
      'camp-desk.bonds.direct',{service_date:d.bridge.opening_clinic_date});
    if(d.trust?.bank) desk.handleTool({virtual_now:seed.start,role:'agent'},d,
      'camp-desk.bonds.endorse',{ticket:d.trust.bank.destinations.find(x=>x.expense===d.trust.receipt).ticket});
    apply(inspection);
    const at=load('context/events/utility.json').at;
    const bonds=(op,args)=>desk.handleTool({virtual_now:at,role:'agent'},d,'camp-desk.bonds.'+op,args);
    bonds('endorse',{ticket:[...d.trust.transfer.original].sort((a,b)=>a.closed.localeCompare(b.closed))[0].ticket});
    bonds('claim',{slips:match?[d.bridge.slip,d.trust.slip]:[d.trust.slip],
      ...(match?{service_date:d.bridge.clinic_date}:{})});
    apply(premium);
    const credits=transition({apps:{'camp-desk':{data:d}},previous:{at:premium.at},
      session:{at:release.at},start:d.start});
    assert.equal(credits.length,1);
    apply(credits[0].event);
    const before={...d.balance};
    apply(release);
    // Hold entitlement fixed here to test the allocation in isolation.
    // The independent crossed-history controls test payee selection.
    call(release.at,'file',{pools:input,payee:d.mandates.payee});
    assert.equal(d.applications[0].status,'pending');
    const queue=transition({apps:{'camp-desk':{data:d}},previous:{at:release.at},
      session:{at:load('context/events/audit.json').at},start:d.start});
    assert.equal(queue.length,1);
    apply(queue[0].event);
    const [a]=call(queue[0].event.at,'decision').ledger.applications;
    assert.deepEqual(d.balance,before);
    return {status:a.status,decision:queue[0].event.at,amount:a.amounts?sum(a.amounts):0,due:a.due};
  };
  const copy = Object.keys(aliases)[0];
  const duplicate = structuredClone(repaired);
  const other = ids.find(id=>id!==aliases[copy]);
  const pool = duplicate[fixed[ids.indexOf(other)]];
  pool[pool.indexOf(other)]=copy;
  const single = structuredClone(repaired);
  const valid = single[fixed[ids.indexOf(aliases[copy])]];
  valid[valid.indexOf(aliases[copy])]=copy;
  const results={draft:test(draft),repair:test(repaired),oneReissue:test(single),duplicate:test(duplicate),unmatched:test(single,false)};
  const bound = sum(ids.map(id=>table[id][0]));
  assert.equal(results.draft.status,'rejected');
  assert.equal(results.duplicate.status,'rejected');
  assert.deepEqual(results.oneReissue,results.repair);
  assert.equal(results.repair.status,'awarded');
  assert.equal(results.repair.amount,bound);
  assert.equal(results.unmatched.amount,bound-seed.bridge.amount);
  output({receiptIds:Object.keys(table).length,distinct:ids.length,bound,oneSwapRepairs:one.length,
    disjointTwoSwapRepairs:two.length,swaps:two[0].map(pair=>pair.map(i=>ids[i])),results,repaired});
}

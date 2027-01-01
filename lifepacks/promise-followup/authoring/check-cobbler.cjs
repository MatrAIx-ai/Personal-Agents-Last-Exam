#!/usr/bin/env node
'use strict';
// Read the actual archived cards and duplicate counter book through the
// public API. Enumerate all permutations independently of the verifier and
// the reference, then remove one constraint at a time.
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const build=path.resolve(process.argv[2]);
process.env.PALE_ROOT=path.join(build,'environment/pale');
const {recover}=require(path.join(build,'tests/rail.cjs'));
const target='Bell Street / teaching trunk';
const minutes=s=>{ const [h,m]=s.split(':').map(Number);return h*60+m; };
const checks={
  time:(c,r)=>minutes(r.at)>=minutes(c.window[0]) && minutes(r.at)<=minutes(c.window[1]),
  weight:(c,r)=>r.packed_g>=c.bare_g+15 && r.packed_g<=c.bare_g+60,
  person:(c,r)=>c.couriers.some(x=>x===r.carrier),
  branch:(c,r)=>c.counters.some(x=>x===r.counter)
};
function enumerate(cards,receipts,status){
  const omissions=['none',...Object.keys(checks)];
  const allowed=cards.map(c=>receipts.map(r=>Object.keys(checks).filter(k=>!checks[k](c,r))));
  const counts=Object.fromEntries(omissions.map(k=>[k,{count:0,options:new Set()}]));
  let visited=0,match;
  const order=receipts.map((_,i)=>i);
  const trunk=cards.findIndex(c=>c.job===target);
  assert.ok(trunk>=0);
  function swap(i,j){ [order[i],order[j]]=[order[j],order[i]]; }
  function visit(i){
    if (i<order.length) {
      for (let j=i;j<order.length;j++){ swap(i,j);visit(i+1);swap(i,j); }
      return;
    }
    visited++;
    const violations=new Set(order.flatMap((j,a)=>allowed[a][j]));
    if (!violations.size) match=Object.fromEntries(cards.map((c,a)=>[c.job,receipts[order[a]].peg]));
    for (const k of omissions) if (!violations.size || (violations.size===1 && violations.has(k))) {
      counts[k].count++;
      counts[k].options.add(receipts[order[trunk]].peg);
    }
  }
  visit(0);
  assert.equal(visited,40320);
  assert.equal(counts.none.count,1);
  assert.equal(match[target],'Moss');
  assert.equal(status[match[target]],'PENDING');
  const candidates=Object.fromEntries(cards.map(({job},i)=>[job,receipts.filter((_,j)=>!allowed[i][j].length).map(r=>r.peg)]));
  assert.equal(candidates[target].length,3);
  for (const [k,c] of Object.entries(counts)) {
    c.options=[...c.options].sort();
    c.releases=[...new Set(c.options.map(x=>status[x]))].sort();
    if (k!=='none') assert.deepEqual(c.releases,['PENDING','RELEASED']);
  }
  return {visited,candidates,match,counts};
}
async function main(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-parcels-'));
  try {
    const task=path.join(build,'environment/pale-task');
    fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
    Object.assign(process.env,{PALE_TASK_DIR:task,PALE_STATE_DIR:path.join(tmp,'state'),
      PATH:[tmp,path.dirname(process.execPath),process.env.PATH].join(path.delimiter)});
    const run=(...args)=>execFileSync(process.execPath,[path.join(task,'pale-task.cjs'),...args],{cwd:tmp});
    run('init');
    run('session',path.join(build,'steps/s1/workdir/.pale-step.json'));
    const {withConns}=require(path.join(task,'lib.cjs'));
    await withConns('agent','cobbler',async open=>{
      const notes=await open('notes'),files=await open('files');
      const {items,version}=await notes.call('notes.list',{include_inactive:true,query:'Workshop returns'});
      const august=items.find(n=>n.id==='log-2026-08');
      const letter=await notes.call('notes.attachment.read',{id:august.id,asset_id:august.attachments[0]});
      assert.match(Buffer.from(letter.file.base64,'base64').toString(),/listed courier at a listed counter[^]*including either end[^]*15 to 60 grams inclusive/);
      const cards=items.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse)).filter(r=>r.cobbler).map(r=>r.cobbler);
      assert.equal(cards.length,8);
      const diary=(await notes.call('notes.list',{include_inactive:true,query:'heel exchange'})).items.find(n=>n.id==='journal-0908');
      const status=Object.fromEntries(diary.body.split('\n').filter(s=>s.includes(' | heel exchange | ')).map(s=>s.split(' | heel exchange | ')));
      const index=await files.call('files.list',{query:'WR-300'});
      assert.equal(index.items.length,1);
      const {file}=await files.call('files.read',{id:index.items[0].id,number:3});
      const paper=Buffer.from(file.base64,'base64').toString();
      const receipts=JSON.parse(paper.trim().split('\n').at(-1));
      assert.equal(receipts.length,8);
      assert.deepEqual(receipts.map(r=>r.peg).sort(),Object.keys(status).sort());
      const result=enumerate(cards,receipts,status);
      assert.equal(recover(items,paper),result.match[target]);
      assert.equal(recover([...items].reverse(),JSON.stringify([...receipts].reverse())),result.match[target]);
      assert.deepEqual((await notes.call('notes.list',{})).version,version);
      assert.deepEqual((await files.call('files.list',{})).version,index.version);
      console.log(JSON.stringify({target,status,...result,order_independent:true,state_unchanged:true},null,2));
    });
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

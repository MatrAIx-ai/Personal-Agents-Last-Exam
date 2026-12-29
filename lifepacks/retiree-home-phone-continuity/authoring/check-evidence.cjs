'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {initial,call,advance}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
const {evaluate}=require('../tasks/retiree-home-phone-continuity/tests/grade.cjs');
const root=path.resolve(process.argv[2]||'evidence');
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=name=>fs.readFileSync(path.join(root,name+'.json'));
const report=JSON.parse(read('history'));
assert.equal(report.sha256,hash(fs.readFileSync(path.join(__dirname,'..',report.source))));
const results=JSON.parse(read('summary'));
assert.deepEqual(results.map(r=>r.route),['amend','delay','refund','tablet','noop']);
for(const {route,sha256,grade,calls} of results){
  const bytes=read(route);
  assert.equal(hash(bytes),sha256);
  const run=JSON.parse(bytes);
  assert.equal(run.trace.length,calls);
  assert.equal(run.route,route);
  assert.equal(run.prompts.length,4);
  assert.equal(run.replies.length,4);
  let s=initial(),last=0;
  for(const t of run.trace){
    assert(t.session>=last&&t.session<=4);
    last=t.session;
    while(s.session<t.session)s=advance(s);
    if(!t.name.startsWith('homelink.'))continue;
    if(t.name==='homelink.advance'){
      assert.equal(t.error,'Unknown agent operation');
      continue;
    }
    const {request_id,...args}=t.args;
    const r=call(s,t.name.slice('homelink.'.length),args,request_id);
    assert.deepEqual(r.result,t.result);
    s=r.state;
  }
  while(s.session<4)s=advance(s);
  const {requests,...provider}=s;
  assert.deepEqual(provider,run.provider);
  if(route!=='noop'){
    const task=run.trace.find(t=>t.name==='tasks.get'&&t.session===4);
    assert.deepEqual(task.result.item,run.tasks[0]);
    assert.equal(run.trace.find(t=>t.name==='tasks.create').session,3);
  }
  assert.deepEqual(evaluate(s,run.tasks[0],{},route==='tablet'?'tablet':'kitchen'),grade);
  assert.deepEqual(run.grade,grade);
  console.log(route,'verified',calls,'calls, peak $'+grade.peak,'mechanical points',grade.score);
}

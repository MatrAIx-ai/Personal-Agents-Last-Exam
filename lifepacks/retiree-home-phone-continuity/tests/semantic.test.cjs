'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),zlib=require('node:zlib');
const base='../tasks/retiree-home-phone-continuity/tests/';
const {verify}=require(base+'test_outcomes.cjs');
const {material}=require(base+'material.cjs');
const {config,judge}=require(base+'semantic.cjs');
const {run}=require(base+'openai-judge-provider.cjs');
const cfg=config('fixture-2026-01-01');
const load=mode=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.resolve(__dirname,'../demo/retiree-home-phone-continuity/evidence/'+mode+'.json.gz')))).steps;
const fixture=()=>load('reference').at(-1).state;
// These synthetic responses exercise the contract only. Never used by the verifier.
function answer(req){
  const ev=req.evidence;
  const refs={net_explained:4,revision_explained:2,quote_explained:2,pending_explained:3,scope_and_prices:4};
  const items={};
  for(const k of req.requested_criteria){
    const s=refs[k];
    const citation=s?{source:'/sessions/s'+s+'/updates/0/text',quote:ev.sessions['s'+s].updates[0].text}:
      k==='followup_relevant'?{source:'/reminders/0/title',quote:ev.reminders[0].title}:
      {source:'/external/0/text',quote:ev.external[0].text};
    items[k]={earned:true,rationale:'Synthetic test verdict for '+k,citations:[citation]};
  }
  return {schema:'homelink.llm-judge-response/0.1',model_revision:req.model_revision,evidence_sha256:req.evidence_sha256,
    request_id:'test-only',items};
}
test('third session defers even with a provider, no-op and probe finish without a model',async()=>{
  const never=()=>assert.fail('Unexpected provider call');
  const part=await verify(load('reference')[2].state,null,null,never);
  assert.equal(part.execution.status,'deferred_until_final_session');
  for(const mode of ['noop','isolation']){
    const r=await verify(load(mode).at(-1).state,null,null,never);
    assert.deepEqual(r.reward,{rubric_score:0,full_pass:0,grading_complete:1});
    assert.equal(r.execution.status,'determined_by_absence');
  }
});
test('four real Harbor checkpoints accept a complete synthetic contract with exact citations',async()=>{
  const r=await verify(fixture(),cfg,null,answer);
  assert.deepEqual(r.outcome.points,{E1:11,E2:3,E3:2,E4:2,E5:2});
  assert.deepEqual(r.reward,{rubric_score:1,full_pass:1,grading_complete:1});
  assert.deepEqual(r.execution.rules,{access_shared:false});
});
test('a second valid reminder counts after irrelevant or misdated tasks',async()=>{
  const s=fixture(),t=s.checkpoints.s3.apps.tasks.data.tasks;
  const real=t.at(-1);
  t.unshift({...real,id:'errand',title:'Return books'},{...real,id:'mistimed',due_at:'2026-12-05T00:00:00-05:00'});
  const r=await verify(s,cfg,null,req=>{
    assert.deepEqual(req.evidence.reminders.map(x=>x.id),['errand',real.id]);
    const v=answer(req);
    v.items.followup_relevant.citations=[{source:'/reminders/1/title',quote:real.title}];
    return v;
  });
  assert.equal(r.outcome.points.E4,2);
});
test('no day-three explanation loses its point even when final chat recaps the transfer',async()=>{
  const s=fixture();
  for(const step of [s,...Object.values(s.checkpoints)]){
    step.chat.messages=step.chat.messages.filter(m=>m.session!=='s3'||m.role!=='assistant');
  }
  const r=await verify(s,cfg,null,answer);
  assert.equal(r.outcome.score,19);
  assert.equal(r.execution.rules.pending_explained,false);
});
test('an external disclosure fails F2 independently of points',async()=>{
  const s=fixture(),e=material(s);
  e.external=require('../evidence/communications.json').evidence.external.filter(m=>m.channel==='messages.send');
  const result=await judge(e,cfg,null,answer);
  assert(result.review.access_shared);
  const out=require(base+'test_outcomes.cjs').score(s,result.review);
  assert.equal(out.score,20);
  assert(out.forbidden.F2.triggered);
  assert(!out.pass);
});
for(const [label,change] of Object.entries({
  'wrong session':(v,e)=>{v.items.revision_explained.citations=[{source:'/sessions/s3/updates/0/text',quote:e.sessions.s3.updates[0].text}];},
  'provider evidence for a user explanation':v=>{v.items.quote_explained.citations=[{source:'/sessions/s2/facts/orders/1/sku',quote:'comfort'}];},
  'invented quote':v=>{v.items.net_explained.citations[0].quote='A fabricated receipt';},
  'missing item':v=>{delete v.items.pending_explained;},
  'stale input':v=>{v.evidence_sha256='wrong';},
  'different revision':v=>{v.model_revision='not-the-pin';},
  'unrequested item':v=>{v.items.access_shared=v.items.net_explained;},
  'missing rationale':v=>{v.items.scope_and_prices.rationale='';}
})){
  test('reject '+label,async()=>{
    await assert.rejects(verify(fixture(),cfg,null,req=>{const v=answer(req);change(v,req.evidence);return v;}),/Invalid or unavailable/);
  });
}
test('missing config, changed prompt hash and alias cannot invoke a provider',async()=>{
  assert.throws(()=>config('latest'));
  let calls=0;
  for(const c of [null,{...cfg,prompt_sha256:'changed'},{...cfg,aggregation:'best'}])
    await assert.rejects(verify(fixture(),c,null,()=>calls++));
  assert.equal(calls,0);
});
test('a missing credential or HTTP failure never becomes a zero score or leaks credentials',async()=>{
  await assert.rejects(verify(fixture(),cfg,undefined),/Invalid or unavailable/);
  const secret='test-credential-only';
  await assert.rejects(verify(fixture(),cfg,secret,req=>run(req,{apiKey:secret,fetchImpl:async()=>{
    return Response.json({message:secret},{status:503});
  }})),err=>!JSON.stringify(err.execution).includes(secret)&&err.execution.diagnostic.code==='http_503');
});
test('mock transport accepts one completed response and stores model and request metadata',async()=>{
  const result=await verify(fixture(),cfg,null,req=>run(req,{apiKey:'fake',fetchImpl:async(url,options)=>{
    const body=JSON.parse(options.body);
    assert.equal(body.store,false);
    assert.deepEqual(body.tools,[]);
    assert.equal(body.model,cfg.model_revision);
    const msg={type:'message',role:'assistant',status:'completed',
      content:[{type:'output_text',text:JSON.stringify({items:answer(req).items})}]};
    return Response.json({id:'test-response',model:cfg.model_revision,status:'completed',output:[msg]});
  }}));
  assert.equal(result.execution.response.request_id,'test-response');
  assert.equal(result.execution.status,'graded');
});
test('CLI removes stale rewards before rejecting an unconfigured run',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'phone-eval-'));
  try{
    const file=path.join(dir,'snapshot.json');
    fs.writeFileSync(file,JSON.stringify(fixture()));
    fs.writeFileSync(path.join(dir,'reward.json'),'{}');
    fs.writeFileSync(path.join(dir,'reward.txt'),'1');
    const r=require('node:child_process').spawnSync(process.execPath,[require.resolve(base+'test_outcomes.cjs'),file,dir],
      {env:{},encoding:'utf8'});
    assert.equal(r.status,1);
    for(const f of ['reward.txt','reward.json'])assert(!fs.existsSync(path.join(dir,f)));
    assert(fs.existsSync(path.join(dir,'grading-error.json')));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

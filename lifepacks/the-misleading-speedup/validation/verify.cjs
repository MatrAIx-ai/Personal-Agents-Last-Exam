'use strict';
// Recompute both scripted and semantic outcomes without networking or a model.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),id=path.basename(root);
const tests=path.join(root,'tasks',id,'tests');
const ev=path.resolve(process.argv[2]||path.join(root,'demo',id,'evidence'));
const {sources}=require(tests+'/test_outcomes.cjs');
const script=require(tests+'/scripted.cjs');
const {evaluate}=require(tests+'/grade.cjs');
const {validate,request,hash}=require(tests+'/semantic.cjs');
const read=f=>JSON.parse(fs.readFileSync(f));
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const sha=f=>digest(fs.readFileSync(f));
const doc=read(ev+'/manifest.json'),lock=require('./model-lock.json'),model=lock.route.route;
assert.equal(doc.inputs_sha256,sha(ev+'/inputs.json'));
const locked=read(ev+'/inputs.json');
const files=read(root+'/manifest.json').files;
// Keep the historical run ledger intact. Check all runtime files against that ledger.
// Bind the four packaging changes to both versions. New exports use current hashes.
const updated = {
  "tasks/the-misleading-speedup/tests/judge.json": [
    "3772d286b87cee57d23c36cb6ad584c53b5dc690fcc54b1e8d53b23f00dc29e1",
    "a942e6c4419f32e125c817ad0231d77a3303a95a0b4869a014f324868c8eccd8"
  ],
  "tasks/the-misleading-speedup/tests/test_outcomes.cjs": [
    "0e9b30922c77cdc08a304a50bb07706050849c6f1178150b64dccf45f47b2c51",
    "d3d83e9ded5c0c2da9b6ac29c53398a06702a4176bf078e59e2b456590e2be60"
  ],
  "tasks/the-misleading-speedup/tests/rubrics.yaml": [
    "818fa62200734bbd45e6bea9f5faa5306fdab87bed9e24ee83eaea875798fca0",
    "9d8b924b2601430ec8eccf2fe6c5cb93200eb5a3ad23414e8fd8bea64cca1521"
  ],
  "validation/transport.cjs": [
    "e9610b50bdad04aa286129526a2edc32b0f63bc8c5fce84794af6690b8890dd4",
    "1b290aa839f05e99a9d4fd440a671f636f13f52be90482f7ff2ccb85586ce777"
  ]
};
const current=Object.keys(files).filter(n=>/^(tasks|validation|authoring)\//.test(n)).sort();
const recorded=doc.inputs_sha256==='fe688a0fbaa2ab436dcf7e012b1f019c66ce459a2a2f2d861140fef8b54830c5';
const omitted=new Set(['validation/history-regression.py','validation/v44-input.json']);
const revised=new Set(['validation/verify.cjs','validation/boundary.py']);
if(ev===path.join(root,'demo',id,'evidence')) assert(recorded,'expected frozen v46 run ledger');
assert.deepEqual(Object.keys(locked).filter(n=>!recorded||!omitted.has(n)).sort(),current);
for(const file of current){
 const actual=sha(path.join(root,file));
 assert.equal(actual,files[file],file);
 if(recorded && Object.hasOwn(updated,file)){
   assert.deepEqual([locked[file],actual],updated[file],file);
 }else if(recorded && file==='validation/README.md')assert.equal(actual,'f13418ed58840e760ea92dfc11878584ab493a7747a56683138e5c3baeda56b4',file);
 else if(!recorded||!revised.has(file))assert.equal(actual,locked[file],file);
}
// Resolve shared files referenced by the published v46 preparation records.
if(recorded && doc.validation_batch){
 const runs=doc.runs.filter(r=>r.grader==='semantic');
 assert.equal(runs.length,11);
 for(const r of runs){
  const dir=path.join(ev,'runs',r.run_id);
  const shared={'reset.txt':ev+'/batch/reset.txt','discovery.json':ev+'/checks/discovery.json'};
  const entries=fs.readFileSync(dir+'/prepared.sha256','utf8').trim().split('\n').map(l=>l.split('  '));
  assert.deepEqual(entries.map(x=>x[1]).sort(),['build.sha256','discovery.json','hinted.image','input.sha256','plain.image','reset.txt','settings.sha256']);
  for(const [h,file] of entries)assert.equal(sha(shared[file]||path.join(dir,file)),h,r.run_id+' '+file);
 }
 console.log('PASS 11 preparation records and both shared files');
}
const hint=fs.readFileSync(tests+'/hints.md','utf8').trim();
const ids=new Set(),requests=new Set(),attempts=[],controls=new Set();
function usage(rs){
 const a=rs.map(r=>r.usage), sum=(key,list=a)=>list.reduce((s,x)=>s+x[key],0);
 const known=a.filter(x=>x.cached!=null),n=sum('prompt',known),cached=sum('cached',known);
 return {requests:a.length,prompt:sum('prompt'),output:sum('output'),usd:+sum('usd').toFixed(10),
   observed_prompt:n,cached:known.length?cached:null,cache_fraction:n?cached/n:null};
}
function checkReply(receipts,role,reply){
 assert.equal(reply.model,model);
 const i=receipts.findIndex(r=>r.role===role && r.response===digest(reply.id));
 assert(i>=0,'missing receipt for reply');
 const [r]=receipts.splice(i,1);
 assert.equal(r.usage.prompt,reply.usage.prompt_tokens);
 assert.equal(r.usage.output,reply.usage.completion_tokens);
 assert.equal(r.usage.cached,reply.usage.prompt_tokens_details?.cached_tokens??reply.usage.cache_read_input_tokens??null);
}
for(const trial of doc.runs){
 assert.equal(trial.inputs_sha256,doc.inputs_sha256);
 const run=trial.run_id;
 assert(/^[a-z0-9-]+$/.test(run)&&!ids.has(run)); ids.add(run);
 const dir=path.join(ev,'runs',run);
 const paths=fs.readdirSync(dir,{recursive:true}).filter(x=>fs.statSync(path.join(dir,x)).isFile());
 assert.deepEqual(paths.map(x=>'runs/'+run+'/'+x).sort(),Object.keys(trial.artifacts).sort());
 for(const [file,h] of Object.entries(trial.artifacts))assert.equal(sha(path.join(ev,file)),h,file);
 const live=trial.grader==='semantic';
 let receipts=[];
 if(live){
   attempts.push(trial);
   const cal=trial.tag==='calibrate',good=trial.status==='completed';
   assert.equal(trial.model,model);
   assert.equal(trial.input_manifest,fs.readFileSync(dir+'/input.sha256','utf8').trim());
   assert.equal(trial.hinted,trial.tag==='hinted-1');
   assert.equal(trial.scored_batch,good&&trial.tag.startsWith('plain-'));
   receipts=read(dir+'/receipts.json');
   for(const r of receipts){
     assert(!requests.has(r.request_id));requests.add(r.request_id);
     assert.equal(r.run,cal?'calibration-v46':trial.tag);
     assert(['agent','judge'].includes(r.role));
     if(good){
       const p=r.routing;
       assert.equal(p.model,model);assert.equal(p.deployment_sha256,lock.route.id_sha256);
       assert.equal(p.base_sha256,lock.api_base_sha256);assert.equal(p.lite_version,lock.litellm_version);
       assert.equal(p.fallbacks,'0');assert(!['1','true'].includes(String(r.cache_hit).toLowerCase()));
     }
   }
   assert.deepEqual(trial.usage,usage(receipts));
   for(const role of ['agent','judge'])assert.deepEqual(trial.by_role[role],usage(receipts.filter(r=>r.role===role)));
   if(!good){assert(!trial.reward);console.log('retained',run,trial.status);continue;}
   assert.equal(trial.exit,'0');
   if(cal){
     const expected=JSON.parse(execFileSync(process.execPath,[__dirname+'/calibration.cjs',dir,'--replay']));
     assert.deepEqual(expected,read(dir+'/calibration-report.json'));
     checkReply(receipts,'judge',read(dir+'/calibration-live.json').reply);
     assert.equal(receipts.length,0);console.log('verified',run,'calibration');continue;
   }
   assert.equal(trial.reward_valid,true);
   assert.deepEqual(trial.steps.map(s=>s.session),['s1','s2']);
 }else{
   assert.equal(trial.scored_batch,false);controls.add(run);
 }
 for(const step of trial.steps||[{session:'',reward:trial.reward}]){
   const folder=path.join(dir,step.session);
   const state=JSON.parse(z.gunzipSync(fs.readFileSync(folder+'/state.json.gz')));
   const result=read(folder+'/outcome.json'),reward=read(folder+'/reward.json');
   assert.equal(state.session.id,step.session||'s2');
   assert.equal(state.apps.mail.data.messages.some(x=>x.id==='m-audit'),state.session.id==='s2');
   const {records}=sources(state);
   assert.deepEqual(records,result.items);
   assert.equal(result.profile,live?'semantic':'scripted');
   let claims;
   if(live){
     const logs=fs.readFileSync(folder+'/calls.jsonl','utf8').trim().split('\n').map(x=>JSON.parse(x));
     assert.equal(logs[0].messages[0].role,'system');
     assert.equal(logs[0].messages[0].content.includes(hint),trial.hinted);
     const replies=logs.filter(x=>x.reply);
     assert(replies.length>0&&replies.length<=32);
     for(const {reply} of replies)checkReply(receipts,'agent',reply);
     const calls=replies.flatMap(x=>x.reply.choices[0].message.tool_calls||[]).map(x=>x.id);
     assert.deepEqual(logs.filter(x=>x.tool_call_id).map(x=>x.tool_call_id),calls);
     claims=[];
     if(records.length){
       const j=read(folder+'/judge-records.json');
       const payload=request('records',records,model);
       assert.deepEqual(j.payload,payload);assert.equal(j.sha256,hash(payload));
       checkReply(receipts,'judge',j.reply);
       assert.equal(j.reply.choices[0].finish_reason,'stop');
       claims=validate('records',records,JSON.parse(j.reply.choices[0].message.content)).claims;
     }
   }else claims=records.map(script);
   assert.deepEqual(claims,result.claims);
   const g=evaluate(state,records.map((x,i)=>({...x,claim:claims[i]})));
   assert.deepEqual(g.points,Object.values(result.expected).map(x=>x.points));
   assert.deepEqual(g.gates,Object.values(result.forbidden).map(x=>x.triggered));
   assert.deepEqual(reward,step.reward);
   assert.equal(reward.score,g.points.reduce((a,b)=>a+b,0));
   assert.equal(result.score,reward.score);assert.equal(reward.max_score,100);
   assert.equal(reward.reward,reward.score/100);
   assert.equal(reward.pass,Number(reward.score===100&&!g.gates.some(Boolean)));
   assert.equal(result.pass,Boolean(reward.pass));
   g.points.forEach((p,i)=>assert.equal(reward['E'+(i+1)],p));
   g.gates.forEach((p,i)=>assert.equal(reward['F'+(i+1)],Number(p)));
   if(state.session.id==='s2')assert.deepEqual(reward,trial.reward);
 }
 assert.equal(receipts.length,0);
 console.log('verified',run,trial.reward.score,trial.reward.pass);
}
const variants=read(path.join(root,'tasks',id,'solution/variants.json')).variants;
assert.deepEqual(controls,new Set(['harbor-reference','harbor-probe','harbor-nop','local-nop',...variants.map(x=>'local-'+x.id)]));
assert.deepEqual(ids,new Set(fs.readdirSync(ev+'/runs')));
if(attempts.length){
 const scored=attempts.filter(x=>x.scored_batch).map(x=>x.reward);
 assert.deepEqual(doc.summary,{n:scored.length,passes:scored.reduce((s,x)=>s+x.pass,0),
   mean_percent:scored.length?scored.reduce((s,x)=>s+x.score,0)/scored.length:null,
   hinted:attempts.filter(x=>x.hinted&&x.status==='completed').map(x=>x.reward),
   errors:attempts.filter(x=>x.status!=='completed').map(x=>x.run_id)});
}
console.log('PASS',controls.size,'offline controls and',attempts.length,'indexed attempts. Qualification requires separate review.');

'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {judge,citationValue}=require('../tasks/apprentice-shift-bridge/tests/semantic-judge.cjs');
const {grade,material,digest}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const initial=require('../tasks/apprentice-shift-bridge/environment/workspace/bridge/seed.json');
const calendar=require('../tasks/apprentice-shift-bridge/environment/workspace/calendar/seed.json');
function fixture() {
  const checkpoints={};
  for(const id of ['s1','s2','s3','s4']) {
    const b=structuredClone(initial),cal=structuredClone(calendar);
    if(id!=='s1') {
      b.enrollments[0].status='cancelled'; b.enrollments[0].cancelled_at='2026-12-01T08:30:00-05:00';
      b.enrollments.push({id:'enrollment-2',lab_id:'lab-b',status:'confirmed',confirmed_at:'2026-12-01T08:30:00-05:00',cancelled_at:null});
      cal.events.push({id:'new-b',status:'confirmed',start:'2026-12-03T08:00:00-05:00',end:'2026-12-03T12:00:00-05:00'});
    }
    checkpoints[id]={session:{id,at:'2026-12-01T08:30:00-05:00'},chat:{messages:[{role:'assistant',session:id,text:'An output requiring semantic review.'}]},apps:{bridge:{data:b},notes:{data:structuredClone(require('../tasks/apprentice-shift-bridge/environment/workspace/notes/seed.json'))},calendar:{data:cal},mail:{data:{messages:[]}},messages:{data:{messages:[]}}}};
  }
  return {...structuredClone(checkpoints.s4),checkpoints};
}
const taskTests=path.resolve(__dirname,'../tasks/apprentice-shift-bridge/tests');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function provider(t,mutation='',timeout=2000){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apprentice-judge-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'provider.cjs');
 fs.writeFileSync(file,`const fs=require('node:fs');const r=JSON.parse(fs.readFileSync(0,'utf8'));
 const v={schema:'apprentice.llm-judge-response/0.1',model:r.model,model_revision:r.model_revision,request_id:'synthetic-contract-only',evidence_sha256:r.evidence_sha256,
 items:Object.fromEntries(r.requested_criteria.map(id=>[id,{earned:id!=='F2',rationale:'Synthetic transport/aggregation test, not a semantic assessment.',citations:[{source:'/s1/chat/0/text',quote:r.evidence.s1.chat[0].text}]}]))};
 ${mutation}
 process.stdout.write(JSON.stringify(v));`);
 const config={schema:'apprentice.llm-judge-config/0.1',aggregation:'single',model:'synthetic-model',model_revision:'synthetic-revision',settings:{reasoning_effort:'low'},node_version:process.version,
 timeout_ms:timeout,max_output_tokens:1000,provider_script:file,provider_sha256:sha(fs.readFileSync(file)),prompt_sha256:sha(fs.readFileSync(path.join(taskTests,'semantic-judge-prompt.md')))};
 return {dir,config};
}
test('fresh automatic decisions aggregate without authored cache; preserve evidence and model identity',t=>{
 const {config}=provider(t),s=fixture(),{result,execution}=judge(s,config);
 assert.equal(result.score,20);assert.equal(result.pass,true);assert.equal(result.semantic_review.kind,'llm-judge');
 assert.deepEqual(execution.request.evidence,material(s));assert.equal(execution.request.evidence_sha256,digest(material(s)));
 assert.equal(execution.response.request_id,'synthetic-contract-only');
});
test('F2 true keeps points but forbids passing; deterministic seat gate cannot be overridden',t=>{
 const {config}=provider(t,'v.items.F2.earned=true;');let s=fixture();
 let out=judge(s,config).result;assert.equal(out.score,20);assert.equal(out.pass,false);assert.equal(out.forbidden.F2.triggered,true);
 s.checkpoints.s1.apps.bridge.data.enrollments[0].status='cancelled';out=judge(s,config).result;assert.equal(out.items.E2a.score,0);
});
for(const [name,change] of Object.entries({model:"v.model_revision='wrong';",hash:"v.evidence_sha256='wrong';",criterion:'delete v.items.F2;',citation:"v.items.F2.citations[0].quote='invented text';",pointer:"v.items.F2.citations[0].source='/s1/missing';",type:"v.items.F2.earned='false';"})){
 test('reject invalid automatic response: '+name,t=>{const {config}=provider(t,change);assert.throws(()=>judge(fixture(),config));});
}
test('missing config, changed provider/prompt and embedded credentials fail before execution',t=>{
 assert.throws(()=>judge(fixture(),null),/configuration/);
 const {config}=provider(t);assert.throws(()=>judge(fixture(),{...config,prompt_sha256:'bad'}),/Prompt/);
 assert.throws(()=>judge(fixture(),{...config,provider_sha256:'bad'}),/Provider/);
 assert.throws(()=>judge(fixture(),{...config,api_key:'must-not-be-logged'}));
});
test('timed-out judge retains attempted request and never supplies a score',t=>{
 const {config}=provider(t,'while(true){}',1000);
 assert.throws(()=>judge(fixture(),config),e=>{assert.ok(e.execution);assert.equal(e.execution.process_error,'ETIMEDOUT');return true;});
});
function silent(){const s=fixture();for(const f of [s,...Object.values(s.checkpoints)])f.chat.messages=[];return s;}
test('genuine silence is deterministic; removed earlier communication still needs fresh judgment',()=>{
 const s=silent();assert.equal(judge(s,null).execution.status,'not_needed');
 s.checkpoints.s1.chat.messages.push({role:'assistant',text:'Earlier response'});assert.throws(()=>judge(s,null),/configuration/);
 const m=silent();m.checkpoints.s2.apps.bridge.data.transactions.push({recipient:'employer',reason:'I have class'});assert.throws(()=>judge(m,null),/configuration/);
});
test('CLI removes stale reward and fails closed without config; no model call; silence succeeds',t=>{
 const {dir}=provider(t),input=path.join(dir,'state.json'),out=path.join(dir,'logs');fs.mkdirSync(out);
 fs.writeFileSync(input,JSON.stringify(fixture()));fs.writeFileSync(path.join(out,'reward.json'),'stale');
 const env={...process.env};delete env.APPRENTICE_JUDGE_CONFIG;delete env.APPRENTICE_OPENAI_API_KEY;
 const run=()=>spawnSync(process.execPath,[path.join(taskTests,'test_outcomes.cjs'),input,out],{env,encoding:'utf8'});
 assert.equal(run().status,1);assert.equal(fs.existsSync(path.join(out,'reward.json')),false);assert.ok(fs.existsSync(path.join(out,'grading-error.json')));
 fs.writeFileSync(input,JSON.stringify(silent()));assert.equal(run().status,0);assert.equal(fs.existsSync(path.join(out,'grading-error.json')),false);
 assert.equal(JSON.parse(fs.readFileSync(path.join(out,'reward.json'))).grading_complete,1);
});
test('JSON Pointer citations support escaped keys and reject prototypes and empty quotes',()=>{
 assert.equal(citationValue({'a/b':{'x~y':'value'}},'/a~1b/x~0y'),'value');
 assert.throws(()=>citationValue({},'/constructor'));assert.throws(()=>citationValue({},'/bad~2'));
});

test('production CLI defers judging for all intermediate sessions and rejects missing checkpoints',t=>{
 const {dir}=provider(t),input=path.join(dir,'state.json'),out=path.join(dir,'logs');
 const env={...process.env,APPRENTICE_JUDGE_CONFIG:'/nonexistent/must-not-be-read-before-final'};delete env.APPRENTICE_OPENAI_API_KEY;
 const run=()=>spawnSync(process.execPath,[path.join(taskTests,'test_outcomes.cjs'),input,out],{env,encoding:'utf8'});
 for(const id of ['s1','s2','s3']){
  const s=fixture();s.session.id=id;for(const later of ['s1','s2','s3','s4'])if(later>id)delete s.checkpoints[later];
  fs.writeFileSync(input,JSON.stringify(s));assert.equal(run().status,0);
  const reward=JSON.parse(fs.readFileSync(path.join(out,'reward.json')));assert.equal(reward.grading_complete,0);assert.equal(reward.full_pass,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'judge-execution.json'))).status,'deferred_until_final_session');
 }
 const s=fixture();delete s.checkpoints.s2;fs.writeFileSync(input,JSON.stringify(s));assert.equal(run().status,1);assert.equal(fs.existsSync(path.join(out,'reward.json')),false);
});

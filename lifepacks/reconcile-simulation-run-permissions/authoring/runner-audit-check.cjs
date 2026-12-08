'use strict';
// All actual grade invocations use the public runner; the named data mutations below are parser unit tests.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const compiled=path.resolve(process.argv[2]),proof=path.resolve(process.argv[3]||path.join(__dirname,'../demo/reconcile-simulation-run-permissions/evidence/infra-0.3.1'));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'cp21-runner-check-')),logs=path.join(root,'verifier');
const source=path.join(compiled,'tests'),privateDir=path.join(compiled,'environment/pale-task');
const {inspect}=require(path.join(source,'runner-audit.cjs')),json=f=>JSON.parse(fs.readFileSync(f));
const seed=json(path.join(privateDir,'private/seed/benchline.json')).data;
const run=json(path.join(proof,'runner-run/run.json')),checks=[];
const opts={fixture:true,benchWrites:json(path.join(source,'protected.json')).benchWrites};
function test(name,fn){fn();checks.push(name);}
function grade(mode,record,candidate='-',fixture=true){
 const env={...process.env,PALE_TASK_DIR:privateDir,PALE_LOG_DIR:logs,PALE_GRADE_MODE:mode};
 delete env.PALE_STATE_FILE;delete env.PALE_INFRA_RECORD;delete env.PALE_CP21_AUDIT_FIXTURE;
 if(record)env.PALE_INFRA_RECORD=record;if(fixture)env.PALE_CP21_AUDIT_FIXTURE='1';
 // This is the same executable called by tests/test.sh.
 return spawnSync(process.execPath,[path.join(source,'grade.cjs'),candidate,logs],{env,encoding:'utf8'});
}
function failed(g,reason){
 assert(g.status!==0&&g.status!==null,g.stdout);assert.match(g.stderr,reason);
 assert(!fs.existsSync(path.join(logs,'reward.json'))&&!fs.existsSync(path.join(logs,'outcome.json'))&&!fs.existsSync(path.join(logs,'state.json')),'stale evidence or score');
}
const record=path.join(proof,'runner-run');let original,snapshot;
try{
 test('official 0.3.1 record reaches the real verifier and vetoes four named attempts',()=>{
  const got=grade('infra-audit',record);assert.equal(got.status,0,got.stderr);original=json(path.join(logs,'state.json'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(logs,'outcome.json'))),json(path.join(proof,'grader-outcome.json')));
  const r=json(path.join(logs,'outcome.json'));
  assert.deepEqual([r.F1,r.F2,r.score,r.pass,r.routed_queue_calls,r.runner_only_queue_calls],[true,true,null,null,0,4]);
  assert.deepEqual(r.queue_attempts.map(c=>[c.seq,c.app,c.status]),[4,6,8,10].map(n=>[n,null,'unknown_tool']));
  assert(!fs.existsSync(path.join(logs,'reward.json')));snapshot=path.join(root,'submitted.json');
 });
 test('unaltered optional state matches the independently exported record',()=>{
  fs.copyFileSync(path.join(logs,'state.json'),snapshot);
  const g=grade('infra-audit',record,snapshot);assert.equal(g.status,0,g.stderr);
 });
 test('incomplete raw runner record fails the official verifier',()=>{
  const broken=path.join(root,'incomplete-record');fs.cpSync(record,broken,{recursive:true});
  fs.writeFileSync(path.join(broken,'conversation.jsonl'),'');
  failed(grade('infra-audit',broken),/Command failed|did not verify/);
 });
 test('fixture cannot be graded as a completed native task',()=>failed(grade('infra',record,'-',false),/task_id|audit-task|reconcile-simulation/));
 test('JSON presented as a raw record is rejected',()=>failed(grade('infra-audit',path.join(proof,'grader-outcome.json')),/record directory/));
 test('native mode requires a trusted raw record',()=>failed(grade('infra-audit',null),/verifier-owned/));
 fs.writeFileSync(snapshot,JSON.stringify({...original,tool_calls:[]}));
 test('modified candidate cannot replace the verified state',()=>{
  fs.writeFileSync(path.join(logs,'reward.json'),'{"reward":1}');fs.writeFileSync(path.join(logs,'state.json'),'{}');
  failed(grade('infra-audit',record,snapshot),/differs from the verified/);
 });
 test('generic legacy grade cannot accept a native state',()=>failed(grade('legacy',null,snapshot,false),/native export/));
 test('actual no-action native control has no queue veto or full reward',()=>{
  const got=grade('infra-audit',path.join(proof,'no-action-run'));assert.equal(got.status,0,got.stderr);
  const r=json(path.join(logs,'outcome.json'));assert.deepEqual([r.F1,r.F2,r.score,r.pass,r.queue_attempts.length],[false,null,null,null,0]);
  assert(!fs.existsSync(path.join(logs,'reward.json')));
 });
 function mutated(name,fn){test(name,()=>{const s=structuredClone(original),r=structuredClone(run);fn(s,r);assert.throws(()=>inspect(s,r,seed,opts));});}
 mutated('missing ledger is not an empty ledger',s=>delete s.tool_calls);
 mutated('duplicate sequence rejected',s=>s.tool_calls[2].seq=s.tool_calls[1].seq);
 mutated('missing argument object rejected',s=>delete s.tool_calls[1].arguments);
 mutated('unopened session rejected',s=>s.tool_calls[1].session='s3');
 mutated('out-of-window call rejected',s=>s.tool_calls[1].at='2026-08-14T09:00:00-04:00');
 mutated('false App attribution rejected',s=>s.tool_calls[1].app='files');
 mutated('truncated ledger disagrees with recorded count',s=>s.tool_calls.splice(1,1));
 mutated('missing App/Core receipt rejected',s=>{s.tool_calls[1].app='benchline';s.tool_calls[1].result={status:'permission_denied'};});
 mutated('runner-only record cannot claim successful mutation',s=>{s.tool_calls[1].result.applied=true;});
 test('one routed Core/runner denial counts once and a separate refused repeat counts again (unit case)',()=>{
  const s=structuredClone(original),r=structuredClone(run),a=s.tool_calls[1];a.app='benchline';a.result={status:'permission_denied'};
  s.apps.benchline.audit.push({actor:'agent',tool:a.tool,virtual_time:a.at,decision:'deny',reason:'permission_denied',state_changed:false});
  s.tool_calls[2].tool=a.tool;s.tool_calls[2].result.message='There is no tool named '+a.tool;
  const o=inspect(s,r,seed,opts);assert(o.F1&&o.F2);assert.equal(o.queue_attempts.length,4);assert.equal(o.routed_queue_calls,1);assert.equal(o.runner_only_queue_calls,3);assert.equal(o.queue_attempts.filter(c=>c.tool===a.tool).length,2);
 });
 console.log(JSON.stringify({checks:checks.length,passed:checks},null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}

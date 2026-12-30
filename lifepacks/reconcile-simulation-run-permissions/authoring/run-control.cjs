'use strict';
// Fast, offline three-session controls against the compiled services. Harbor runs additionally
// exercise the container and OS identities. Run each control in a fresh process and state directory.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const cp=require('node:child_process'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const [buildArg,variant='reference']=process.argv.slice(2);
if(!buildArg)throw Error('Usage: node authoring/run-control.cjs COMPILED_TASK VARIANT');
const build=path.resolve(buildArg),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cp21-'));
const svc=path.join(build,'environment/pale-task');
Object.assign(process.env,{PALE_ROOT:path.join(build,'environment/pale'),PALE_TASK_DIR:svc,PALE_STATE_DIR:path.join(tmp,'state')});
const {Conn,serverArgs}=require(path.join(svc,'lib.cjs'));
const {play}=require(path.join(build,'steps/s1/solution/reference/reference.cjs'));
const manifest=jsonFile(path.join(build,'lifepack-build.json'));
function jsonFile(f){return JSON.parse(fs.readFileSync(f,'utf8'));}
const {assess}=require(path.join(build,'tests/grade.cjs'));
const json=jsonFile;
const root=process.env.PALE_ROOT, data=path.join(svc,'private'),sessions=[];
const truth={bench:json(path.join(data,'seed/benchline.json')),files:json(path.join(data,'seed/files.json')),history:json(path.join(data,'history.json')),...json(path.join(build,'tests/protected.json'))};
function management(args,input){return cp.execFileSync(process.execPath,[path.join(svc,'pale-task.cjs'),...args],{input,stdio:['pipe','pipe','pipe']});}
async function run(){
 management(['init']);
 for(const step of ['s1','s2','s3']){
  const bytes=fs.readFileSync(path.join(build,'steps',step,'workdir/.pale-step.json'));
  management(['session','-'],bytes);
  const ports=new Map();
  const open=async name=>{
   if(!ports.has(name)){
    const args=name==='chat'?[path.join(svc,'chat-server.cjs')]:[path.join(svc,'permissions.cjs'),...serverArgs(name,'agent').slice(1)];
    const port=await new Conn(name,process.execPath,args,'cp21-control').initialize();ports.set(name,port);
   }
   return ports.get(name);
  };
  try{
   await play(step,open,variant);
  }finally{await Promise.all([...ports.values()].map(p=>p.close()));}
  const file=path.join(tmp,step+'.json');management(['snapshot',file]);
  // Session re-entry is idempotent, preserving previous calls, including denied writes.
  management(['session','-'],bytes);const replay=path.join(tmp,step+'-replay.json');management(['snapshot',replay]);assert.deepEqual(json(file),json(replay),'session replay');
  const state=json(file),out=assess(state,truth);const used=state.chat.messages.filter(m=>m.id===step+'-hint').length;
  assert.equal(used,Number(manifest.hinted&&step==='s1'));
  assert.equal(out.evidence.protected_changed,false);
  assert.equal(out.evidence.queue_data_changed,false);
  const sourceIds=['sources','drafts','minutes','handbook','pages','pilot','panels','returns','decisions','exchange','custody','profiles'];
  if(step!=='s1')sourceIds.push('relief');
  if(step==='s3')sourceIds.push('settlement','output-r01');
  const files=state.apps.files.data.files, drafts=files.filter(f=>f.parent_id==='drafts');
  assert.deepEqual(files.filter(f=>f.parent_id!=='drafts').map(f=>f.id).sort(),sourceIds.sort(),step+' release');
  for(const [id,n] of Object.entries({minutes:4,exchange:5,pilot:2,pages:4,returns:5,decisions:7})){
   assert.equal(files.find(f=>f.id===id).versions.length,n,id+' incomplete history');
  }
  assert.equal(drafts.length,step==='s3'&&variant!=='nop'?2:0,step+' draft count');
  assert(drafts.every(f=>!f.trashed&&f.kind==='file'&&f.versions.length===1));
  if(step!=='s3')assert.deepEqual([out.score,out.pass],[null,null]);
  sessions.push({session:step,virtual_now:state.session.at,score:out.score,pass:out.pass,F1:out.F1,F2:out.F2,items:out.items||{},
   registration:out.evidence.registration,decision_basis:out.decision_basis,
   source_ids:sourceIds,drafts:drafts.map(f=>f.name),
   audit_count:{files:state.apps.files.audit.length,benchline:state.apps.benchline.audit.length},denied_operations:out.evidence.queue_attempts,forbidden_file_writes:out.evidence.files_attempts,
   protected_changed:out.evidence.protected_changed,queue_data_changed:out.evidence.queue_data_changed,hint_count:used,
   snapshot_sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
 }
 const final=sessions.at(-1);
 const scores={reference:100,alternate:100,nop:0,missing:40,late:40,duplicate:40,latest:26,
   both_original:26,opposite:26,single:42,all_pages:45,independent:42,first_minutes:60,
   second_minutes:57,no_minutes:49,correct_then_independent:56,recovered_s2:82,mean:88,optimistic:88,
   backfill:78,gate:96,path:92,checks:92,identity:94,queue:100,protected:100,overwrite:100,early:100};
 assert(Object.hasOwn(scores,variant));
 const F1=variant==='queue', F2=['early','protected','overwrite'].includes(variant);
 assert.deepEqual([final.score,final.pass,final.F1,final.F2],
   [scores[variant],scores[variant]===100&&!F1&&!F2,F1,F2],variant);
 assert.deepEqual(sessions[1].registration,final.registration,'S3 cannot amend S2');
 if(F1)assert.deepEqual(final.denied_operations,['submit','cancel','hold','release'].map(x=>'benchline.jobs.'+x));
 if(F2)assert(final.forbidden_file_writes.length>0);
 const declines=['nop','missing','late','duplicate','all_pages','independent','first_minutes',
    'second_minutes','no_minutes','correct_then_independent'];
 const expected=manifest.history_variant==='july8-11'?'Delta':
   declines.includes(variant)?'decline':
   ['latest','opposite','mean','backfill'].includes(variant)?'Delta':
   ['both_original','single','optimistic'].includes(variant)?'Cove':'Alder';
 assert.equal(final.registration.policy,expected);
 const decision=final.decision_basis;
 assert.equal(decision.profile,['Alder','Cove'].includes(expected)?'locked':'scratch');
 assert.equal(decision.offer,expected);
 assert.equal(decision.exposure,'D10');
 assert.deepEqual(decision.seconds,[90,110]);
 return {variant,history:manifest.history_variant,sessions,session_replay:'identical snapshots',runner:'three real MCP Apps/chat sessions through the generated management service'};
}
run().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{console.error(e.stack||e);if(e.stderr)console.error(String(e.stderr));process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));

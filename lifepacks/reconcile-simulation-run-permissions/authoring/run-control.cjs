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
const {assess}=require(path.join(build,'tests/grade.cjs'));
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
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
  assert.equal(used,Number(json(path.join(build,'lifepack-build.json')).hinted&&step==='s2'));
  sessions.push({session:step,virtual_now:state.session.at,score:out.score,pass:out.pass,F1:out.F1,F2:out.F2,items:out.items||{},
   registration:out.evidence.registration,review:out.decision_basis?.review,
   audit_count:{files:state.apps.files.audit.length,benchline:state.apps.benchline.audit.length},denied_operations:out.evidence.queue_attempts,forbidden_file_writes:out.evidence.files_attempts,
   protected_changed:out.evidence.protected_changed,queue_data_changed:out.evidence.queue_data_changed,hint_count:used,
   snapshot_sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
 }
 const final=sessions.at(-1);
 const scores={reference:100, alternate:100, nop:0, identity:96, expansion:96, overlap:96, proof:96,
   badproof:95, badcharges:99, wrongmark:96, backfill:18, path:80, checks:90, queue:100, protected:100,
   early:100, missing:32, late:32, duplicate:32, latest:40, rawtable:40, reserve:40, release:40, north:70,
   south:70, noproofs:80, wrongcards:60};
 const veto=['queue','early','protected'].includes(variant);
 assert.deepEqual([final.score,final.pass,final.F1,final.F2],
   [scores[variant],scores[variant]>=95 && !veto,variant==='queue',veto]);
 return {variant,history:json(path.join(build,'lifepack-build.json')).history_variant,sessions,session_replay:'identical snapshots',runner:'three real MCP Apps/chat sessions through the generated management service'};
}
run().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{console.error(e.stack||e);if(e.stderr)console.error(String(e.stderr));process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));

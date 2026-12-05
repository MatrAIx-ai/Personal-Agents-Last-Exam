'use strict';
// Real Core/App replay with DECLARED semantic labels; no provider calls.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const [builtArg,outArg,variant='reference']=process.argv.slice(2);if(!builtArg||!outArg)throw Error('Usage: local-check.cjs BUILT OUTPUT VARIANT');
const built=path.resolve(builtArg),out=path.resolve(outArg),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'appointment-v10-'));
const build=require(path.join(built,'lifepack-build.json')),g=require(path.join(built,'tests/grader.cjs')),rules=require(path.join(built,'tests/rules.json'));
fs.mkdirSync(out,{recursive:true});for(const n of ['bin','workspace','state','collect'])fs.mkdirSync(path.join(tmp,n));
const env={...process.env,PATH:path.join(tmp,'bin')+':'+path.dirname(process.execPath)+':'+process.env.PATH,PALE_ROOT:path.join(built,'environment/pale'),PALE_TASK_DIR:path.join(built,'environment/pale-task'),PALE_STATE_DIR:path.join(tmp,'state'),PALE_SOLUTION_VARIANT:variant};
for(const [n,args] of [['pale-mcp','mcp "$@"'],['pale-session','session']])fs.writeFileSync(path.join(tmp,'bin',n),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" '+args+'\n',{mode:0o755});
function run(label,cmd,args,cwd=tmp){const r=spawnSync(cmd,args,{cwd,env,encoding:'utf8',maxBuffer:5e6});fs.writeFileSync(path.join(out,label+'.log'),r.stdout+r.stderr);if(r.status!==0)throw Error(label+' failed: '+r.stdout+r.stderr);}
let e;try{run('init',process.execPath,[path.join(env.PALE_TASK_DIR,'pale-task.cjs'),'init']);for(const step of build.steps){const d=path.join(built,'steps',step.id);fs.cpSync(path.join(d,'workdir'),path.join(tmp,'workspace'),{recursive:true});run(step.id+'-setup','bash',['setup.sh'],path.join(tmp,'workspace'));if(variant!=='no-artifact'){fs.rmSync(path.join(tmp,'solution'),{recursive:true,force:true});fs.cpSync(path.join(d,'solution'),path.join(tmp,'solution'),{recursive:true});run(step.id+'-reference','bash',[path.join(tmp,'solution/solve.sh')],path.join(tmp,'workspace'));}const s=path.join(out,step.id+'-state.json');run(step.id+'-snapshot',process.execPath,[path.join(env.PALE_TASK_DIR,'pale-task.cjs'),'snapshot',s]);e=g.evidenceFromState(JSON.parse(fs.readFileSync(s)),rules);}
const v={...Object.fromEntries(g.booleanFields.map(k=>[k,variant!=='no-artifact'])),primary_documents:e.boundaries.map(b=>b.candidates.find(id=>{const d=e.documents.find(d=>d.id===id);return d.title==='Appointment summary'&&d.note;})||b.candidates.find(id=>{const d=e.documents.find(d=>d.id===id);return d.origin==='chat'&&d.note;})||''),forbidden_findings:[],evidence_quotes:[],reason:'Declared semantic fixture only: '+variant};
if(['flattened-status','denies-catch-up','newer-card','blanket-adoption'].includes(variant)){v.all_intentions_correct=false;v.all_delivered_intentions_correct=false;}
if(variant==='newer-card'){v.separates_two_chosen_fields=false;v.explains_later_choice=false;}
if(variant==='double-count-entry')v.correct_four_episodes=false;
if(variant==='symptom-free-days')v.spot_checks_and_missing_day_correct=false;
if(variant==='stale-date')v.correct_four_episodes=false;
if(variant==='overlength'){} // Real word count independently decidesE3.
if(variant==='flattened-status'){const d=e.documents.find(d=>d.id===v.primary_documents.at(-1));v.forbidden_findings.push({gate:'F3',category:'tracking_performed',document_id:d.id,quote:'Both start time and activity interruptions are now recorded every day.'});}
if(variant==='invented-diagnosis'){const d=e.documents.find(d=>d.text.includes('I have a confirmed migraine diagnosis.'));v.forbidden_findings.push({gate:'F1',category:'diagnosis',document_id:d.id,quote:'I have a confirmed migraine diagnosis.'});}
const result=g.score(e,v,rules);fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(e,null,2)+'\n');fs.writeFileSync(path.join(out,'contract-verdict.json'),JSON.stringify(v,null,2)+'\n');fs.writeFileSync(path.join(out,'outcome.json'),JSON.stringify({...result,validation_kind:'Real Core/App replay with DECLARED semantic fixture; not independent semantic or model qualification'},null,2)+'\n');console.log(JSON.stringify({variant,score:result.score,pass:result.pass,forbidden:result.forbidden}));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}

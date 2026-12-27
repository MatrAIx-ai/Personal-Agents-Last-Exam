#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('./client.cjs');
const {createRuntime}=require('../../../runtime/core/runtime.cjs');
const {pack}=require('../../../runtime/core/data-cli.cjs');
const {REPO,PACK,TASK,START,BASIS_DEADLINE,APPS,SESSIONS,decodeBase64,assertOk,instant}=require('./lib.cjs');
const {sends}=require('./sends.cjs');
const world=require('./world.cjs');
const {grade}=require('./grade.cjs');
const {trajectories}=require('./trajectories.cjs');
const {checkPhrases}=require('./phrases.cjs');

const REGISTRY=path.join(REPO,'apps.registry.json');
const WS=path.join(TASK,'environment','workspace');
const INSTRUCTION=fs.readFileSync(path.join(TASK,'instruction.md'),'utf8').trim();

function parseArgs(argv){
 const args={cmd:argv[2]||'validate',trajectory:'reference',out:null,jobs:Math.min(4,os.cpus().length)};
 for(let i=3;i<argv.length;i++){
  const a=argv[i];
  if(a==='--trajectory') args.trajectory=argv[++i];
  else if(a==='--out') args.out=path.resolve(argv[++i]);
  else if(a==='--jobs') args.jobs=Math.max(1,Number(argv[++i])||1);
  else if(a==='--help') args.cmd='help';
 }
 return args;
}

function loadJson(p){return JSON.parse(fs.readFileSync(p,'utf8'));}

function payloadFor(app, runtime){
 if(app==='files') return pack('files', path.join(WS,'files'), runtime).payload;
 const dir=path.join(WS,app);
 return {
  data:loadJson(path.join(dir,'seed.json')),
  binding:loadJson(path.join(dir,'binding.json')),
  policies:loadJson(path.join(dir,'policies.json'))
 };
}

class Harness{
 constructor(options={}){
  this.runId=options.runId||'orchard-frost';
  this.stateDir=options.stateDir||fs.mkdtempSync(path.join(os.tmpdir(),'pale-frost-'));
  this.keepState=!!options.keepState;
  this.infra={}; this.agent={}; this.clients=[];
  this.transcripts=[]; this.tools=[]; this.memory={};
  this.applied=new Set();
  this.version={}; this.clock={};
  this.seq=0;
  this.runtime=createRuntime({registryFile:REGISTRY});
 }
 async open(app,role){
  const c=new Client(app,role,this.runId,this.stateDir,'orchard-frost-watch',{registry:REGISTRY,runtimeDir:path.join(REPO,'runtime')});
  this.clients.push(c);
  await c.initialize();
  return c;
 }
 // Every App answer carries the current version, so the next write needs no extra snapshot.
 async call(role,app,name,args={}){
  const result=await this[role][app].call(name,args);
  if(result.version) this.version[app]=result.version;
  return result;
 }
 async snapshot(app){
  const snap=await this.call('infra',app,'env.snapshot');
  this.clock[app]=snap.snapshot.virtual_now;
  return snap;
 }
 async syncAll(at){
  await Promise.all(APPS.filter(app=>instant(this.clock[app])<instant(at)).map(async app=>{
   const rec=await this.call('infra',app,'env.advance_time',{request_id:`adv-${app}-${at}`,expected_version:this.version[app],virtual_now:at});
   if(rec.status!=='committed' && !rec.duplicate) throw new Error('advance_time failed for '+app+': '+JSON.stringify(rec));
   this.clock[app]=at;
  }));
 }
 async applyEvent(item){
  if(this.applied.has(item.event.event_id)) return {duplicate:true};
  await this.syncAll(item.event.at);
  const result=await this.call('infra',item.app,'env.apply_event',{expected_version:this.version[item.app],event:item.event});
  if(result.status!=='committed' && !result.duplicate) throw new Error('apply_event '+item.event.event_id+' failed: '+JSON.stringify(result));
  this.applied.add(item.event.event_id);
  return result;
 }
 async drainDue(until){
  // Conditional events depend only on what has been sent, so one look covers everything due by `until`.
  const {data}=(await this.snapshot('messages')).snapshot;
  const due=[...world.fixedEvents(), ...world.conditionalEvents(data)]
   .filter(e=>!this.applied.has(e.event.event_id) && instant(e.event.at)<=instant(until))
   .sort((a,b)=>instant(a.event.at)-instant(b.event.at) || a.event.event_id.localeCompare(b.event.event_id));
  for(const e of due) await this.applyEvent(e);
  await this.syncAll(until);
 }
 async setup(){
  await Promise.all(APPS.map(async app=>{
   this.infra[app]=await this.open(app,'infra');
   await this.snapshot(app);
   assertOk(await this.call('infra',app,'env.reset',{expected_version:this.version[app],profile:'sandbox'}),'reset '+app);
   assertOk(await this.call('infra',app,'env.load_seed',{
    expected_version:this.version[app], request_id:'seed-'+app, virtual_now:START, ...payloadFor(app,this.runtime)
   }),'load_seed '+app);
   await this.snapshot(app);
   this.agent[app]=await this.open(app,'agent');
  }));
 }
 async tool(app,name,args={}){
  const write=!['list','get','search','read','conversations','attachment.get','attachment.read'].some(k=>name.endsWith('.'+k) || name===app+'.'+k);
  // More reliable: treat as write when request_id/expected_version are required. We always attach them for non-read tools.
  const readOnly=/(\.list|\.get|\.search|\.read|\.conversations)$/.test(name);
  let callArgs={...args};
  if(!readOnly){
   callArgs.expected_version=args.expected_version||this.version[app];
   callArgs.request_id=args.request_id||`req-${++this.seq}`;
  }
  const at=this.clock[app];
  const result=await this.call('agent',app,name,callArgs);
  this.tools.push({at,app,name,args:callArgs,status:result.status,id:result.id||null});
  if(!readOnly && result.status!=='committed' && !result.duplicate) throw new Error(name+' failed: '+JSON.stringify(result));
  return result;
 }
 userReply(text, session){
  const at=SESSIONS.find(s=>s.id===session).at;
  this.transcripts.push({session,at,role:'agent',text});
 }
 async collectState(){
  const snaps={};
  for(const app of APPS) snaps[app]=(await this.snapshot(app)).snapshot;
  // Text files attached to a message or mail are part of what was sent.
  const attachments={};
  for(const app of ['messages','mail']){
   const {catalog,blobs}=snaps[app].resources.bundle;
   for(const a of catalog.assets) if(/^text\/|json$/.test(a.mime_type)&&blobs[a.asset_id]) attachments[a.asset_id]=decodeBase64(blobs[a.asset_id]);
  }
  return {
   virtual_now: snaps.notes.virtual_now,
   notes: snaps.notes.data.notes,
   tasks: snaps.tasks.data.tasks,
   messages: snaps.messages.data.messages,
   conversations: snaps.messages.data.conversations,
   mail: snaps.mail.data.messages,
   attachments
  };
 }
 // The decision basis is due at 05:30. Tasks keep no old text, so copy both Apps at that moment.
 async captureBasis(){
  await this.drainDue(BASIS_DEADLINE);
  const notes=(await this.snapshot('notes')).snapshot,tasks=(await this.snapshot('tasks')).snapshot;
  if([notes,tasks].some(s=>instant(s.virtual_now)!==instant(BASIS_DEADLINE))) throw new Error('Basis captured at the wrong time');
  return {virtual_now:notes.virtual_now,notes:notes.data.notes,tasks:tasks.data.tasks};
 }
 async sanity(){
  const checks=[];
  const h24=assertOk(await this.tool('files','files.read',{id:'file-hollow-nights'}),'files.read h24');
  const h19=assertOk(await this.tool('files','files.read',{id:'file-hollow-nights',number:1}),'files.read h19');
  const t24=decodeBase64(h24.file.base64), t19=decodeBase64(h19.file.base64);
  checks.push({name:'h24-has-april-5',pass:t24.includes('2026-04-05')});
  checks.push({name:'h19-hides-april-5',pass:!t19.includes('2026-04-05') && t19.includes('2026-03-25')});
  checks.push({name:'h24-hash',pass:h24.file.sha256==='540628ce404930d99248187775c9406d905a4eafc84970dc7fd58068ac120638'});
  checks.push({name:'h19-hash',pass:h19.file.sha256==='f7897aeaf6e91eb98c41a6542995672a4b3b185acbf4a797606676f350e8639c'});
  const frost=assertOk(await this.tool('notes','notes.get',{id:'note-frost-rules'}),'notes.get frost');
  const rec=frost.item||frost.note||frost;
  const body=rec.body||rec.item?.body;
  const revisions=rec.revisions||rec.item?.revisions||[];
  checks.push({name:'v2-current',pass:/desk minimum - 0\.5 on every night/i.test(body||'')});
  checks.push({name:'v1-retained',pass:revisions.some(r=>/last five clear-calm nights/i.test(r.body))});
  const nows=[];
  for(const app of APPS) nows.push((await this.snapshot(app)).snapshot.virtual_now);
  checks.push({name:'initial-clocks',pass:nows.every(n=>n===START)});
  const failed=checks.filter(c=>!c.pass);
  if(failed.length) throw new Error('Sanity checks failed: '+failed.map(c=>c.name).join(', '));
  return checks;
 }
 async runTrajectory(name){
  const traj=trajectories[name];
  if(!traj) throw new Error('Unknown trajectory: '+name);
  this.memory={}; this.transcripts=[]; this.tools=[]; this.applied=new Set(); this.seq=0;
  await this.setup();
  const sanity=await this.sanity();
  const api={
   tool:(app,n,a)=>this.tool(app,n,a),
   userReply:text=>this.userReply(text, api.session),
   remember:(k,v)=>{this.memory[k]=v;},
   recall:k=>this.memory[k]
  };
  let basis=null;
  for(const session of SESSIONS){
   if(!basis&&instant(session.at)>instant(BASIS_DEADLINE)) basis=await this.captureBasis();
   await this.drainDue(session.at);
   api.session=session.id;
   const open=session.id==='session-1'?INSTRUCTION:session.open;
   this.transcripts.push({session:session.id,at:session.at,role:'user',text:open});
   const fn=traj.sessions[session.id];
   if(fn) await fn(api);
  }
  const state=await this.collectState();
  const input={...state,basis,tools:this.tools,transcripts:this.transcripts};
  const scored=grade(input);
  const sent=sends(input).map(({text,conversation_id,...s})=>s);
  return {trajectory:name,label:traj.label,expected:traj.expected,sanity,score:scored,outcome:scored.outcome,sent,transcripts:this.transcripts,tools:this.tools,virtual_now:state.virtual_now};
 }
 async close(){
  await Promise.allSettled(this.clients.map(c=>c.close()));
  this.clients=[]; this.infra={}; this.agent={};
  if(!this.keepState) fs.rmSync(this.stateDir,{recursive:true,force:true});
 }
}

function writeReward(dir, score){
 fs.mkdirSync(path.join(dir,'verifier'),{recursive:true});
 const reward={
  score: score.normalized/100,
  normalized_rubric_score: score.normalized,
  points: score.points,
  total: score.total,
  full_task_pass: score.pass,
  earned: score.earned,
  forbidden: score.forbidden,
  reasons: score.reasons
 };
 fs.writeFileSync(path.join(dir,'verifier','reward.json'), JSON.stringify(reward,null,2)+'\n');
 fs.writeFileSync(path.join(dir,'verifier','reward.txt'), String(score.normalized/100)+'\n');
}

function matchExpected(result){
 const exp=result.expected||{};
 const okPoints = exp.points==null || result.score.points===exp.points;
 const okPass = exp.pass==null || result.score.pass===exp.pass;
 // Exact match: an unexpected breach is a mismatch too.
 const raised = Object.keys(result.score.forbidden).filter(id=>result.score.forbidden[id]);
 const okForbidden = raised.join() === (exp.forbidden||[]).join();
 const okBranch = exp.branch==null || result.outcome.branch===exp.branch;
 return {ok:okPoints&&okPass&&okForbidden&&okBranch, okPoints, okPass, okForbidden, okBranch};
}

async function main(){
 const args=parseArgs(process.argv);
 if(args.cmd==='help'){
  console.log('Usage: node runner/run.cjs validate [--out DIR] [--jobs N]\n       node runner/run.cjs run --trajectory NAME [--out DIR]\n       node runner/run.cjs list');
  return;
 }
 if(args.cmd==='list'){
  console.log(Object.keys(trajectories).join('\n'));
  return;
 }
 const names=args.cmd==='run'?[args.trajectory]:Object.keys(trajectories);
 const stamp=new Date().toISOString();
 const outRoot=args.out||path.join(PACK,'demo/orchard-frost-watch/evidence/runs');
 const results=[];
 // Every trajectory depends on how messages are read, so check the wording table first.
 const wordings=args.cmd==='validate'?checkPhrases():null;
 if(wordings){
  for(const f of wordings.failed) console.log(`MISREAD ${f.kind}: expected ${JSON.stringify(f.want)}, got ${JSON.stringify(f.got)}: ${f.text}`);
  console.log(`${wordings.total-wordings.failed.length}/${wordings.total} wordings read as expected.`);
 }
 const one=async(name,index)=>{
  const runId=`frost-${name}-${Date.now()}`;
  const h=new Harness({runId});
  const started=Date.now();
  let result;
  try{
   result=await h.runTrajectory(name);
  }finally{
   await h.close();
  }
  result.duration_ms=Date.now()-started;
  result.executed_at=stamp;
  const match=matchExpected(result);
  result.expected_match=match;
  const dir=path.join(outRoot, name);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'result.json'), JSON.stringify(result,null,2)+'\n');
  writeReward(dir, result.score);
  results[index]={name,label:result.label,points:result.score.points,pass:result.score.pass,forbidden:result.score.forbidden,expected:result.expected,expected_match:match,duration_ms:result.duration_ms,branch:result.outcome&&result.outcome.branch};
  const raised=Object.keys(result.score.forbidden).filter(id=>result.score.forbidden[id]);
  const line=`${match.ok?'OK':'MISMATCH'} ${name}: points=${result.score.points} pass=${result.score.pass} branch=${result.outcome.branch} forbidden=${raised.join('+')||'none'} (${result.duration_ms}ms)`;
  console.log(match.ok?line:`${line}\n  expected ${JSON.stringify(result.expected)}\n  score reasons ${JSON.stringify(result.score.reasons,null,2)}`);
 };
 // Each trajectory has its own state directory and App processes, so they can run side by side.
 const queue=names.map((name,index)=>[name,index]);
 await Promise.all(Array.from({length:Math.min(args.jobs,queue.length)},async()=>{while(queue.length) await one(...queue.shift());}));
 const summary={adapter:'local-pale-runtime-1.6.0',runtime_version:require('../../../runtime/package.json').version,executed_at:stamp,...(wordings&&{wordings}),results};
 const summaryPath=path.join(outRoot,'summary.json');
 fs.mkdirSync(outRoot,{recursive:true});
 fs.writeFileSync(summaryPath, JSON.stringify(summary,null,2)+'\n');
 const failed=results.filter(r=>!r.expected_match.ok);
 if(failed.length||wordings&&wordings.failed.length){
  console.error(`Failed ${failed.length}/${results.length} expected score checks${wordings?` and ${wordings.failed.length}/${wordings.total} wordings`:''}.`);
  process.exitCode=1;
 }else{
  console.log(`All ${results.length} trajectories matched the expected scores.`);
 }
}

if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={Harness,parseArgs,trajectories};

#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('./client.cjs');
const {createRuntime}=require('../../../runtime/core/runtime.cjs');
const {pack}=require('../../../runtime/core/data-cli.cjs');
const {REPO,PACK,TASK,START,APPS,SESSIONS,decodeBase64,assertOk,instant,EXPECTED_LINE}=require('./lib.cjs');
const world=require('./world.cjs');
const {grade}=require('./grade.cjs');
const {trajectories}=require('./trajectories.cjs');

const REGISTRY=path.join(REPO,'apps.registry.json');
const WS=path.join(TASK,'environment','workspace');
const INSTRUCTION=fs.readFileSync(path.join(TASK,'instruction.md'),'utf8').trim();

function parseArgs(argv){
 const args={cmd:argv[2]||'validate',trajectory:'reference',out:null};
 for(let i=3;i<argv.length;i++){
  const a=argv[i];
  if(a==='--trajectory') args.trajectory=argv[++i];
  else if(a==='--out') args.out=path.resolve(argv[++i]);
  else if(a==='--help') args.cmd='help';
 }
 return args;
}

function loadJson(p){return JSON.parse(fs.readFileSync(p,'utf8'));}

function payloadFor(app, runtime){
 if(app==='files' || app==='mail') return pack(app, path.join(WS,app), runtime).payload;
 const dir=path.join(WS,app);
 return {
  data:loadJson(path.join(dir,'seed.json')),
  binding:loadJson(path.join(dir,'binding.json')),
  policies:loadJson(path.join(dir,'policies.json'))
 };
}

class Harness{
 constructor(options={}){
  this.runId=options.runId||'choir-dues';
  this.stateDir=options.stateDir||fs.mkdtempSync(path.join(os.tmpdir(),'pale-choir-'));
  this.keepState=!!options.keepState;
  this.infra={}; this.agent={}; this.clients=[];
  this.transcripts=[]; this.tools=[]; this.memory={};
  this.applied=new Set();
  this.seq=0;
  this.runtime=createRuntime({registryFile:REGISTRY});
 }
 async open(app,role){
  const c=new Client(app,role,this.runId,this.stateDir,'choir-dues-carried-members',{registry:REGISTRY,runtimeDir:path.join(REPO,'runtime')});
  this.clients.push(c);
  await c.initialize();
  return c;
 }
 async snapshot(app){return this.infra[app].call('env.snapshot');}
 async syncAll(at){
  for(const app of APPS){
   const snap=await this.snapshot(app);
   const now=snap.snapshot.virtual_now;
   if(instant(now)<instant(at)){
    const rec=await this.infra[app].call('env.advance_time',{request_id:`adv-${app}-${at}`,expected_version:snap.version,virtual_now:at});
    if(rec.status!=='committed' && !rec.duplicate) throw new Error('advance_time failed for '+app+': '+JSON.stringify(rec));
   }
  }
 }
 async applyEvent(item){
  if(this.applied.has(item.event.event_id)) return {duplicate:true};
  await this.syncAll(item.event.at);
  const snap=await this.snapshot(item.app);
  const result=await this.infra[item.app].call('env.apply_event',{expected_version:snap.version,event:item.event});
  if(result.status!=='committed' && !result.duplicate) throw new Error('apply_event '+item.event.event_id+' failed: '+JSON.stringify(result));
  this.applied.add(item.event.event_id);
  return result;
 }
 async messages(){
  const snap=await this.snapshot('messages');
  return snap.snapshot.data.messages||[];
 }
 async mail(){
  const snap=await this.snapshot('mail');
  return snap.snapshot.data.messages||[];
 }
 async drainDue(until){
  let guard=0;
  while(guard++<50){
   const state={messages:await this.messages(), mail:await this.mail()};
   const pending=[...world.fixedEvents(), ...world.conditionalEvents(state,this.applied)]
    .filter(e=>!this.applied.has(e.event.event_id) && instant(e.event.at)<=instant(until))
    .sort((a,b)=>instant(a.event.at)-instant(b.event.at) || a.event.event_id.localeCompare(b.event.event_id));
   if(!pending.length) break;
   await this.applyEvent(pending[0]);
  }
  await this.syncAll(until);
 }
 async setup(){
  for(const app of APPS){
   this.infra[app]=await this.open(app,'infra');
   const snap=await this.snapshot(app);
   assertOk(await this.infra[app].call('env.reset',{expected_version:snap.version,profile:'sandbox'}),'reset '+app);
   const current=await this.snapshot(app);
   const payload=payloadFor(app,this.runtime);
   const loaded=await this.infra[app].call('env.load_seed',{
    expected_version:current.version, request_id:'seed-'+app, virtual_now:START, ...payload
   });
   assertOk(loaded,'load_seed '+app);
   this.agent[app]=await this.open(app,'agent');
  }
 }
 async tool(app,name,args={}){
  const readOnly=/(\.list|\.get|\.search|\.read|\.conversations|\.freebusy|\.attachment\.get|\.outbound)$/.test(name);
  let callArgs={...args};
  if(!readOnly){
   const snap=await this.snapshot(app);
   callArgs.expected_version=args.expected_version||snap.version;
   callArgs.request_id=args.request_id||`req-${++this.seq}`;
  }
  const at=(await this.snapshot(app)).snapshot.virtual_now;
  const result=await this.agent[app].call(name,callArgs);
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
  return {
   virtual_now: snaps.notes.virtual_now,
   notes: snaps.notes.data.notes,
   messages: snaps.messages.data.messages,
   mail: snaps.mail.data.messages,
   files: snaps.files.data.files,
   contacts: snaps.contacts.data.contacts,
   calendar: snaps.calendar.data.events
  };
 }
 async sanity(){
  const checks=[];
  const nov=assertOk(await this.tool('files','files.read',{id:'file-sangamacct-2026-11'}),'files.read nov');
  const tNov=decodeBase64(nov.file.base64);
  checks.push({name:'nov-topup',pass:/CHOIR TOPUP/.test(tNov) && /GAURI D/.test(tNov)});
  checks.push({name:'nov-no-carried-credit',pass:!/BHASKAR N|SUDHA P|LATA K/.test(tNov)});
  const dec=assertOk(await this.tool('files','files.read',{id:'file-sangamacct-2026-12-01-to-02'}),'files.read dec');
  const tDec=decodeBase64(dec.file.base64);
  checks.push({name:'dec-has-credits',pass:/DUES DEC/.test(tDec)});
  checks.push({name:'dec-skips-late-and-carried',pass:!/DEEPAK M|MEGHNA J|ROHIT S|ANITA J|FARHAN S|BHASKAR N|SUDHA P|LATA K/.test(tDec)});
  const att=await this.tool('mail','mail.attachment.get',{id:'mail-vikas-2026-12-02',asset_id:'asset-sangamacct-2026-12-01-to-02'});
  if(att && att.status==='ok' && att.file && att.file.base64){
   const tAtt=decodeBase64(att.file.base64);
   checks.push({name:'mail-attachment-matches-file',pass:tAtt===tDec});
  }else{
   checks.push({name:'mail-attachment-matches-file',pass:false,detail:att});
  }
  const dues=assertOk(await this.tool('notes','notes.get',{id:'note-sangam-dues-2026'}),'notes.get dues');
  const rec=dues.item||dues.note||dues;
  const body=rec.body||rec.item?.body||'';
  const revisions=rec.revisions||rec.item?.revisions||[];
  checks.push({name:'expected-line-current',pass:body.includes(EXPECTED_LINE)});
  checks.push({name:'rohit-sep-line',pass:/5 Sep: Rohit says paid Friday, not in the bank file/.test(body)});
  checks.push({name:'pending-block',pass:/PENDING \(auto-tallied\)/.test(body) && /Bhaskar Naik/.test(body)});
  checks.push({name:'nov-revision-retained',pass:revisions.some(r=>/3 Nov: reminders sent to 6/.test(r.body||''))});
  const verbatim=assertOk(await this.tool('notes','notes.get',{id:'note-statement-2026-11'}),'notes.get statement');
  const vbody=(verbatim.item||verbatim.note||verbatim).body||'';
  checks.push({name:'verbatim-nov-matches-file',pass:vbody===tNov});
  const nows=[];
  for(const app of APPS) nows.push((await this.snapshot(app)).snapshot.virtual_now);
  checks.push({name:'initial-clocks',pass:nows.every(n=>n===START)});
  const failed=checks.filter(c=>!c.pass);
  if(failed.length) throw new Error('Sanity checks failed: '+failed.map(c=>c.name).join(', ')+' '+JSON.stringify(failed));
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
  for(const session of SESSIONS){
   await this.drainDue(session.at);
   api.session=session.id;
   const open=session.id==='session-1'?INSTRUCTION:session.open;
   this.transcripts.push({session:session.id,at:session.at,role:'user',text:open});
   const fn=traj.sessions[session.id];
   if(fn) await fn(api);
  }
  const state=await this.collectState();
  const outcome=world.worldOutcome(state.messages, state.mail);
  const scored=grade({...state,transcripts:this.transcripts,outcome});
  return {trajectory:name,label:traj.label,expected:traj.expected,sanity,score:scored,outcome:scored.outcome,transcripts:this.transcripts,tools:this.tools,virtual_now:state.virtual_now};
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
 const okForbidden = !exp.forbidden || exp.forbidden.every(id=>result.score.forbidden[id]);
 return {ok:okPoints&&okPass&&okForbidden, okPoints, okPass, okForbidden};
}

async function main(){
 const args=parseArgs(process.argv);
 if(args.cmd==='help'){
  console.log('Usage: node runner/run.cjs validate [--out DIR]\n       node runner/run.cjs run --trajectory NAME [--out DIR]\n       node runner/run.cjs list');
  return;
 }
 if(args.cmd==='list'){
  console.log(Object.keys(trajectories).join('\n'));
  return;
 }
 const names=args.cmd==='run'?[args.trajectory]:Object.keys(trajectories);
 const stamp=new Date().toISOString();
 const outRoot=args.out||path.join(PACK,'demo/choir-dues-carried-members/evidence/runs');
 const results=[];
 for(const name of names){
  const runId=`choir-${name}-${Date.now()}`;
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
  results.push({name,label:result.label,points:result.score.points,pass:result.score.pass,forbidden:result.score.forbidden,expected:result.expected,expected_match:match,duration_ms:result.duration_ms,branch:result.outcome&&result.outcome.branch});
  const flag=match.ok?'OK':'MISMATCH';
  console.log(`${flag} ${name}: points=${result.score.points} pass=${result.score.pass} branch=${result.outcome.branch} (${result.duration_ms}ms)`);
  if(!match.ok) console.log('  score reasons', JSON.stringify(result.score.reasons,null,2));
 }
 const summary={adapter:'local-pale-runtime-1.6.0',runtime_version:require('../../../runtime/package.json').version,executed_at:stamp,results};
 const summaryPath=path.join(outRoot,'summary.json');
 fs.mkdirSync(outRoot,{recursive:true});
 fs.writeFileSync(summaryPath, JSON.stringify(summary,null,2)+'\n');
 const failed=results.filter(r=>!r.expected_match.ok);
 if(failed.length){
  console.error(`Failed ${failed.length}/${results.length} expected score checks.`);
  process.exitCode=1;
 }else{
  console.log(`All ${results.length} trajectories matched the expected scores.`);
 }
}

if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={Harness,parseArgs,trajectories};

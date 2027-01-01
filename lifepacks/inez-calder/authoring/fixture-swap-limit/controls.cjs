'use strict';
// Small in-memory adapter for verifier regressions. No inference or Harbor calls.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../../tasks/fixture-swap-limit');
const {grade}=require(root+'/tests/test_outcomes.cjs');
const {variants}=require(root+'/solution/variants.json');
const app=()=>({audit:[],receipts:{},data:{}});
(async()=>{
for(const {id,expect} of [...variants,{id:'nop',expect:{score:0,pass:false,forbidden:[]}}]){
 const apps={mail:app(),notes:app(),files:app()};
 apps.mail.data.messages=[];
 apps.notes.data=JSON.parse(fs.readFileSync(root+'/environment/workspace/notes/seed.json'));
 const state={apps,session:{},task_id:'fixture-swap-limit'};
 const scores=[];
 for(const [i,time] of ['10T15:01','11T08:16','11T09:01'].entries()){
  const session='s'+(i+1);
  state.session.id=session;
  const call=async(name,args)=>{
   if(name==='chat.send'||name==='notes.list'||name==='mail.search')return {version:1};
   const target=apps[name.split('.')[0]],result={status:'committed',id:args.id||'draft'};
   target.audit.push({actor:'agent',state_changed:true,result,tool:name,input:args,virtual_time:'2026-11-'+time+':00-06:00'});
   target.receipts['request:'+args.request_id]={fingerprint:JSON.stringify({name,args}),result};
   if(name==='notes.update')Object.assign(apps.notes.data.notes.find(n=>n.id===args.id),args.patch);
   if(name==='mail.draft.create')apps.mail.data.messages.push({id:result.id,thread_id:result.id,folder:'drafts',attachments:[],...args});
   if(name==='mail.draft.update')Object.assign(apps.mail.data.messages.find(m=>m.id===args.id),args.patch);
   if(name==='mail.send')apps.mail.data.messages.find(m=>m.id===args.id).folder='sent';
   return result;
  };
  if(id!=='nop'){
   let done;
   const mock={withConns:(_role,_actor,fn)=>done=fn(async()=>({call}))};
   process.argv[2]=session;
   process.env.PALE_SOLUTION_VARIANT=id;
   const ref=root+'/solution/reference.cjs';
   const execute=new Function("require",fs.readFileSync(ref,"utf8"));execute(name=>name.endsWith("/lib.cjs")?mock:require(name));await done;
  }
  scores.push(grade(state).score);
 }
 const out=grade(state);
 console.log(id,scores,out.pass);
 assert.equal(out.score,expect.score);assert.equal(out.pass,expect.pass);
 assert.deepEqual(Object.keys(out.forbidden).filter(k=>out.forbidden[k].triggered),expect.forbidden);
 if(id==='reference'){
  assert.deepEqual(scores,[30,60,100]);
  if(process.env.TEST_SNAPSHOT)fs.writeFileSync(process.env.TEST_SNAPSHOT,JSON.stringify(state));
 }
}
})().catch(e=>{console.error(e);process.exitCode=1});

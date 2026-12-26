'use strict';
// Rebuild each Judge request from the final state before accepting any stored reply.
const fs=require('node:fs'), path=require('node:path'), z=require('node:zlib'), a=require('node:assert/strict');
const p=path.resolve(__dirname,'..'), t=path.basename(p), tests=path.join(p,'tasks',t,'tests');
const e=path.join(p,'demo',t,'evidence');
const read=f=>JSON.parse(fs.readFileSync(f));
const state=f=>JSON.parse(z.gunzipSync(fs.readFileSync(f)));
const {sources}=require(tests+'/test_outcomes.cjs');
const {evaluate,development}=require(tests+'/grade.cjs');
const {request,validate,hash}=require(tests+'/semantic.cjs');
const model=read(e+'/batch/config.json').model;
function replay(dir,file,reward,semantic,judge){
 const s=state(file),items=sources(s).records;
 let claims=[];
 if(items.length&&semantic){
   const j=read(judge),payload=request('records',items,model);
   a.deepEqual(payload,j.payload);
   a.equal(j.sha256,hash(payload));
   a.equal(j.reply.model,model);a.equal(j.reply.choices.length,1);
   a.equal(j.reply.choices[0].finish_reason,'stop');
   claims=validate('records',items,JSON.parse(j.reply.choices[0].message.content)).claims;
 }else claims=items.map(development);
 const x=evaluate(s,items.map((row,i)=>({...row,claim:claims[i]})));
 a.deepEqual(x.points,[1,2,3,4,5].map(i=>reward['E'+i]));
 a.deepEqual(x.gates,[!!reward.F1,!!reward.F2]);
 a.equal(reward.score,x.points.reduce((a,b)=>a+b));
 a.equal(reward.pass,+(!x.gates.some(Boolean)&&reward.score===70));
 a.equal(reward.reward,reward.score/70);
 if(dir){
   const out=read(dir+'/s2-outcome.json');
   a.deepEqual(out.items,items);a.deepEqual(out.claims,claims);
   a.deepEqual(out.detail,JSON.parse(JSON.stringify(x.detail)));
 }
}
for(const r of read(e+'/manifest.json').runs){
 const dir=e+'/'+r.directory;
 if(r.run_type==='isolation'){
   for(const sid of ['s1','s2'])a.ok(fs.readFileSync(dir+'/'+sid+'-probe.txt','utf8').includes('RESULT session '+sid+': 0 open'));
 }else replay(dir,dir+'/s2-state.json.gz',r.reward,true,dir+'/judge.json');
 console.log(r.run_id,r.reward.score,'verified');
}
for(const entry of read(e+'/checks/cases.json')){
 const dir=e+'/checks/'+entry.path;
 replay(null,dir+'/state.json.gz',entry.reward,false);
 if(entry.live_judge)replay(null,dir+'/state.json.gz',entry.reward,true,dir+'/judge.json');
}
console.log('Scripted controls and additional semantic cases verified');

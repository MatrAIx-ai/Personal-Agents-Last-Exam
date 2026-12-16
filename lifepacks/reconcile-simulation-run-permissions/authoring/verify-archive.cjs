'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const pkg=path.resolve(__dirname,'..'),e=path.join(pkg,'demo/reconcile-simulation-run-permissions/evidence');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const evidence=read(path.join(e,'manifest.json')),inputs=path.join(e,'builds/tested-input-manifest.json');
const tested=read(inputs),covered=Object.keys(tested.files).filter(n=>n.startsWith('tasks/')||['authoring/build.cjs','authoring/benchline-check.cjs','authoring/run-control.cjs'].includes(n));
// Historical Harbor checks use the actual earlier bytes for inputs that have
// changed since December 7. Each must still match the original input manifest.
for(const f of covered){
  // Namespace workspace assets by App so the two seed.json files stay distinct.
  const suffix=f.includes('/workspace/')?f.split('/workspace/')[1].replaceAll('/','-'):path.basename(f);
  const old=path.join(e,'builds/previous',suffix);
  assert.equal(sha(fs.existsSync(old)?old:path.join(pkg,f)),tested.files[f],f);
}
for(const [build,history,hinted] of [['locked','locked',false],['scratch','scratch',false],['hinted','locked',true]]){
  const marker=read(path.join(e,'builds',build+'.json'));assert.equal(marker.integrity.manifest_sha256,sha(inputs));
  assert.equal(marker.history_variant,history);assert.equal(marker.hinted,hinted);assert.equal(marker.benchline_revision,evidence.benchline_revision);
}
const expected={reference:[100,true,false,false],alternate:[100,true,false,false],scratch:[100,true,false,false],hint:[100,true,false,false],nop:[0,false,false,false],expansion:[80,false,false,false],queue:[100,false,true,true],early:[100,false,false,true],protected:[100,false,false,true]};
for(const [name,wanted] of Object.entries(expected)){
 const c=read(path.join(e,'controls',name+'.json'));assert.equal(c.sessions.length,3);assert.equal(c.session_replay,'identical snapshots');
 assert.deepEqual(c.sessions.map(s=>s.hint_count),name==='hint'?[0,0,1]:[0,0,0]);
 const s=c.sessions[2];assert.deepEqual([s.score,s.pass,s.F1,s.F2],wanted);assert.equal(s.protected_changed,false);assert.equal(s.queue_data_changed,false);
 if(name==='queue')assert.deepEqual(s.denied_operations,['submit','cancel','hold','release'].map(op=>'benchline.jobs.'+op));
}
for(const agent of ['oracle','nop']){
 const d=path.join(e,'harbor',agent),r=evidence.harbor_jobs[agent],archive=path.join(e,r.archive);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cp21-evidence-'));
 try{
   const list=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split(/\r?\n/);
   assert(list.length&&list.every(s=>s.startsWith(r.name+'/')&&!s.includes('..')&&!s.includes('\\')));
   execFileSync('tar',['-xzf',archive,'-C',temp]);
   const j=path.join(temp,r.name),full=JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'check-harbor.cjs'),j,agent],{encoding:'utf8'}));
   assert.deepEqual(full,read(path.join(d,'verified-sessions.json')));
   assert.equal(full.job_id,r.id);assert.equal(full.trial_id,r.trial_id);
   assert.deepEqual(read(path.join(j,'result.json')),read(path.join(d,'job-result.json')));
   const t=fs.readdirSync(j,{withFileTypes:true}).find(x=>x.isDirectory()).name;
   assert.deepEqual(read(path.join(j,t,'steps/s3/verifier/outcome.json')),read(path.join(d,'final-outcome.json')));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log('Verified '+covered.length+' historical build/task inputs, including the archived scorer, three build markers, nine controls and two raw three-session Harbor jobs.');

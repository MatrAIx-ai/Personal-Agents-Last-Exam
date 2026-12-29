'use strict';
// Pack or inspect the actual trial exports, independent of the author judgment cache.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),z=require('node:zlib');
const {execFileSync}=require('node:child_process');
const {variants}=require('../../tasks/apprentice-shift-bridge/solution/variants.json');
const digest=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const folder=path.resolve(__dirname,'../../demo/apprentice-shift-bridge/evidence');
const args=process.argv.slice(2);
const revised=args[0]==='--revised';
if(revised)args.shift();
const file=path.join(folder,revised?'cpu-revised-controls.json':'cpu-controls.json');
const read=f=>JSON.parse(fs.readFileSync(f));
assert(args.length<=1);
const [source]=args;
const preflight=require('./preflight.cjs');
const installation=revised?read(path.join(folder,'cpu-preflight.json')):null;
if(revised)preflight.check(installation);
const prior=revised?read(path.join(folder,'cpu-controls.json')).summary:null;
const archive=source?z.gzipSync(JSON.stringify(Object.fromEntries(variants.map(v=>[v.id,read(path.join(source,v.id+'.json'))]))),{level:9}):fs.readFileSync(file+'.gz');
const records=JSON.parse(z.gunzipSync(archive));
const summary=source?read(path.join(source,'summary.json')):read(file).summary;
const expected=[...variants,{id:'nop',expect:{score:0,pass:false,forbidden:[]}}];
assert.deepEqual(Object.keys(records),variants.map(v=>v.id));
assert.deepEqual(summary.map(x=>x.id),expected.map(v=>v.id));
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cpu-report-'));
const durations=[];
try{
 for(const [i,{id,expect}] of expected.entries()){
  const row=summary[i];
  assert.deepEqual(row.expected,expect);assert.deepEqual(row.actual,expect);
  assert.equal(row.matches,true);
  if(revised)assert.deepEqual(row,prior[i],'Same scripted actions and business evidence required: '+id);
  if(id==='nop'){
   const {grade,digest,material}=require('../../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
   const silent=require('../probe-focused.cjs').load('corrected-nop');
   assert.equal(digest(material(silent)),row.digest);
   assert.equal(grade(silent).forbidden.F2.status,'no_communication');
   assert.equal(grade(silent).score,0);
   continue;
  }
  const report=records[id],result=report.outcome;
  assert.equal(report.run,'check-'+id);
  if(revised)preflight.match(report,installation);
  else assert.equal(report.sources['cpu-judge.cjs'],digest(fs.readFileSync(path.join(__dirname,'cpu-judge.cjs'))));
  assert.equal(report.execution.evidence_sha256,row.digest);
  assert.equal(result.score,expect.score);
  require('./control-items.cjs').checkItems(id,result);
  assert.equal(result.pass,expect.pass);
  assert.deepEqual(Object.keys(result.forbidden).filter(k=>result.forbidden[k].triggered),expect.forbidden);
  const p=path.join(tmp,id+'.json');
  fs.writeFileSync(p,JSON.stringify(report));
  execFileSync(process.execPath,[path.join(__dirname,'verify.cjs'),p],{stdio:'inherit'});
  durations.push(report.execution.duration_ms);
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
const info={scope:'Fresh CPU judgments on ten scripted variants. Silent baseline retained as a summary only. No evaluated agent.',archive_sha256:digest(archive),
 min_judge_ms:Math.min(...durations),max_judge_ms:Math.max(...durations),summary};
if(source){
 fs.writeFileSync(file+'.gz',archive,{flag:'wx'});
 fs.writeFileSync(file,JSON.stringify(info,null,2)+'\n',{flag:'wx'});
}else assert.deepEqual(read(file),info);
console.log('Verified ten readings and baseline summary.',info.min_judge_ms,info.max_judge_ms);

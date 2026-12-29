'use strict';
const engine=require('./quilt-cpu.cjs');
const direct=process.argv.includes('--grounded')?{...engine,...require('./grounded-claims.cjs')}:engine,extraction=require('./brief-extraction.cjs');
const {run,config,sha,groups}=direct;
const handoff=require('./handoff-extraction.cjs');
const conditional=process.argv.includes('--conditional');
const extract=conditional||process.argv.includes('--extract');
if(extract&&process.argv.includes('--grounded'))throw Error('Choose one diagnostic method');
const prepare=(e,group)=>extract?(group==='brief'?extraction:handoff).prepare(e,conditional):direct.prepare(e,group);
const parse=(req,out)=>req.schema.properties.first_piece?extraction.parse(req,out):req.schema.properties.paid_dollars?handoff.parse(req,out):direct.parse(req,out);
const {material}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const {cases}=require('./judge-quality-cases.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const materials=new Map(),queue=new Map(),references=[];
const [mode,a,b]=process.argv.slice(2);
for(const c of cases()){
 const e=material(c.report),refs={};materials.set(c.id,e);
 for(const group of Object.keys(groups)){
  const req=prepare(e,group);
  if(!req)continue;
  const key=sha(JSON.stringify(req));
  queue.set(key,req);refs[group]=key;
 }
 references.push({id:c.id,refs,expected:c.metadata.author_expected,evidence:c.metadata.evidence_sha256});
}
if(mode==='list')console.log(queue.size);
else if(mode==='run'){
 assert(Number.isSafeInteger(+a)&&Number.isSafeInteger(+b)&&+a>=0&&+a<+b);
 direct.verifyRuntime('/opt/homelink-judge');
 let index=0;
 for(const [key,req] of queue){
  if(process.argv.includes('--briefs-only')&&!req.schema.properties.first_piece)continue;
  if(process.argv.includes('--handoffs-only')&&!req.schema.properties.receipt)continue;
  if(index++%Number(b)!==Number(a))continue;
  const execution=run(req,'/opt/homelink-judge');
  console.log(JSON.stringify({key,...execution}));
  parse(req,execution.stdout);
 }
}else if(mode==='check'){
 const executions=fs.readFileSync(a,'utf8').trim().split('\n').map(l=>JSON.parse(l));
 const results=new Map(executions.map(x=>[x.key,parse(queue.get(x.key),x.stdout)]));
 assert.equal(executions.length,queue.size);assert.equal(results.size,queue.size);
 const summary=references.map(({id,refs,expected,evidence})=>{
  const decisions={},differences=[];
  for(const [group,items] of Object.entries(groups))for(const k of Object.keys(items)){
   const raw=results.get(refs[group]);
   decisions[k]=!raw?false:extract&&group==='handoff'?handoff.compare(materials.get(id),raw)[k].earned:raw[k].earned;
   if(expected[k]!==decisions[k])differences.push(k);
  }
  return {id,refs,evidence,expected,decisions,differences};
 });
 const failures=summary.filter(s=>s.differences.length);
 console.log(JSON.stringify({config,requests:queue.size,matched_cases:summary.length-failures.length,
  mismatched_decisions:failures.reduce((sum,s)=>sum+s.differences.length,0),summary},null,2));
}else throw Error('Expected list, run or check');

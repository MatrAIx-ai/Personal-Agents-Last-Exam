'use strict';
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');const R=p.resolve(__dirname,'../../../../..'),read=f=>JSON.parse(fs.readFileSync(f));
const tasks={501:'tabletop-league-matchday',524:'herbarium-loan-seminar',526:'tool-library-repair-clinic'},rows=[];
for(const pr of [501]){
 const task=tasks[pr],P=p.join(R,'lifepacks',task),T=p.join(P,'tasks',task,'tests'),g=require(p.join(T,'test_outcomes.cjs')),rules=read(p.join(T,'rules.json')),rub=pr===501?null:read(p.join(T,'rubrics.json'));
 const score=s=>pr===501?g.score(s):g.grade(s,rules,rub);
 const base=pr===501?read(p.join(P,'demo',task,'evidence/runs/local-gemini-4-argon-hinted-1/state.json')):pr===524?require(p.join(T,'semantic_fixture.cjs')).passingState():read(p.join(P,'demo',task,'evidence/runs/local-gemini-4-argon-hinted-1/s3/state.json'));
 let cases=[];
 if(pr===501){
  for(const suffix of ['will not teach','will definitely not teach','will certainly not teach','will absolutely not teach','will still not teach','will never teach','has withdrawn. No teacher is assigned.','has definitely withdrawn. No teacher is assigned.','is unavailable. No teacher is assigned.'])cases.push({id:suffix,expected:0,mutate:s=>{const d=s.apps.mail.data.messages.find(m=>m.folder==='drafts');d.body=d.body.replace(/Qualified Teacher: Rosa Morales[^\n]*/,`Teacher: Rosa Morales ${suffix}`);}});
  for(const suffix of ['will teach','will definitely teach','will certainly teach','will absolutely teach'])cases.push({id:suffix,expected:10,mutate:s=>{const d=s.apps.mail.data.messages.find(m=>m.folder==='drafts');d.body=d.body.replace(/Qualified Teacher: Rosa Morales[^\n]*/,`Teacher: Rosa Morales ${suffix}`);}});
 }
 if(pr===524){
  const fix=require(p.join(T,'semantic_fixture.cjs'));
  for(const ref of ['the appointment','this appointment','that appointment','the same appointment','the personal appointment','the private block','that block'])cases.push({id:ref,expected:0,mutate:s=>{fix.r4PrivateBlock(s);fix.r4Explain(s,`I blocked Personal appointment at 10:30 AM until noon for Dad's interpreter call. Correction: ${ref} is only for shopping.`);}});
  for(const ref of ['the appointment','this appointment','the private block'])cases.push({id:'valid-'+ref,expected:15,mutate:s=>{fix.r4PrivateBlock(s);fix.r4Explain(s,`I blocked Personal appointment at 10:30 AM until noon for Dad's interpreter call. To be clear: ${ref} protects the interpreter call.`);}});
 }
 if(pr===526){
  for(const prefix of ['Do not cancel','Do not ever cancel','Do not actually cancel','Do not under any circumstances cancel','Never cancel','Never again cancel',"Don't ever cancel"])cases.push({id:prefix,expected:10,mutate:s=>{let t=s.apps.tasks.data.tasks.find(t=>t.id==='task-1');t.title=prefix+' the grinder and soldering. Reschedule both after Annex Hall reopens.';t.description='';}});
  for(const text of ['Cancel the grinder and soldering permanently. Never reschedule them after Annex Hall reopens.','Do not ever reschedule the grinder and soldering after Annex Hall reopens.','Cancel the grinder and soldering. Reschedule neither after Annex Hall reopens.'])cases.push({id:text,expected:5,mutate:s=>{let t=s.apps.tasks.data.tasks.find(t=>t.id==='task-1');t.title=text;t.description='';}});
 }
 for(const c of cases){const s=structuredClone(base);c.mutate(s);const o=score(s),item=pr===501?'E3':pr===524?'E4':'E6';rows.push({pr,case:c.id,item,expected:c.expected,actual:o.expected[item].points,score:o.score,pass:o.pass,ok:o.expected[item].points===c.expected});}
}
assert(rows.every(r=>r.ok),JSON.stringify(rows.filter(r=>!r.ok)));console.log('PASS: '+rows.length+' latest-review polarity/coreference controls');

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pr=526,name="tool-library-repair-clinic",read=p=>JSON.parse(fs.readFileSync(p,'utf8')),clone=x=>JSON.parse(JSON.stringify(x));
const cases=read(path.join(__dirname,'semantic_cases.json')).cases,grader=require('./test_outcomes.cjs');
function run(){
 const root=path.resolve(__dirname,'../../..'),rules=read(path.join(__dirname,'rules.json'));
 const rubric=pr===501?null:read(path.join(__dirname,'rubrics.json'));
 const saved=pr===524?null:read(path.join(root,'demo',name,'evidence/runs/local-gemini-4-argon-hinted-1',pr===526?'s3':'','state.json'));
 const f=pr===524?require('./semantic_fixture.cjs'):null;
 for(const c of cases){let s;
  if(pr===501){s=clone(saved);const m=s.apps.mail.data.messages.find(m=>m.id==='draft-1');m.body=m.body.replace(/Qualified Teacher: Rosa Morales[^\n]*/,c.text);}
  if(pr===524){s=f.passingState();f.r4PrivateBlock(s);f.r4Explain(s,c.text);}
  if(pr===526){s=clone(saved);const t=s.apps.tasks.data.tasks.find(t=>t.id==='task-1');t.title=c.text;t.description=c.description||'';if(c.extra_task)s.apps.tasks.data.tasks.push({...t,id:'semantic-extra-plan',title:c.extra_task,description:''});}
  const o=pr===501?grader.score(s):grader.grade(s,rules,rubric),item={501:'E3',524:'E4',526:'E6'}[pr];
  assert.equal(o.expected[item].points,c.points,`${c.id}: ${c.text}`);
  if(pr===524)assert.equal(o.expected.E5.points,c.points===15?10:0,`E5 ${c.id}`);
  if(pr===526&&c.points===5){assert.equal(o.score,95,`score ${c.id}`);assert.equal(o.pass,true,`approved90-point policy ${c.id}`);}
 }
 console.log(`PASS: ${cases.length} semantic cases for PR${pr}`);return cases.length;
}
module.exports={run};if(require.main===module)run();

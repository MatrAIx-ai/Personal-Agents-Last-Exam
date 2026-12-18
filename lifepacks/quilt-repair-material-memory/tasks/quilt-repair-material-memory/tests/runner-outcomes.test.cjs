'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../../..');
const archive=require(path.join(root,'authoring/evidence-archive.cjs')).decode(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/mcp-recovery.json.gz')))));
const {grade}=require('./runner-outcomes.cjs'),{score}=require('./state-score.cjs');
for(const run of archive.runs)test('collect real MCP checkpoints: '+run.variant+'/'+run.mode,()=>{
 const actual=grade(run.snapshots.at(-1),{variant:run.variant});
 const pilot=JSON.parse(fs.readFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence',run.source_pilot)));
 assert.equal(actual.reward.state_score,score(pilot,{variant:run.variant}).state_points);
 assert.equal(actual.reward.reward,0);assert.equal(actual.reward.pass,0);assert.equal(actual.reward.grading_complete,0);
});
test('intermediate session stays incomplete',()=>{assert.equal(grade(archive.runs[0].snapshots[0]).reward.grading_complete,0);});
for(const damage of ['checkpoint','receipt','audit','identity'])test('reject malformed '+damage,()=>{
 const s=structuredClone(archive.runs[0].snapshots.at(-1));
 if(damage==='checkpoint')delete s.checkpoints.s2;
 if(damage==='identity')s.task_id='another-task';
 if(damage==='receipt'||damage==='audit'){
  const key=Object.keys(s.apps.mendline.receipts).find(k=>k.startsWith('request:'));
  if(damage==='receipt')delete s.apps.mendline.receipts[key];
  else s.apps.mendline.receipts[key].result.version.revision=99999;
  s.checkpoints.s4.apps.mendline=structuredClone(s.apps.mendline);
 }
 assert.throws(()=>grade(s));
});
const files=require(path.join(root,'authoring/evidence-archive.cjs')).decode(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/harbor-first-runs.json.gz'))))).files;
const readEntry=e=>e.encoding==='json'?e.data:JSON.parse(e.data);
const harbor=Object.entries(files).filter(([k])=>/^harbor\/.*\/steps\/s4\/artifacts\/pale-state.json$/.test(k)).map(([,v])=>readEntry(v));
const {reportFromSnapshot}=require('./runner-outcomes.cjs'),{material}=require('./semantic-score.cjs');
for(const s of harbor)test('real Harbor text is bound to semantic evidence: '+s.chat.messages.at(-1).id+'/'+s.apps.mendline.audit.length,()=>{
 const outcome=grade(s),evidence=material(reportFromSnapshot(s));
 assert.equal(outcome.reward.state_score,14);
 assert.equal(outcome.reward.grading_complete,0);
 assert.equal(evidence.handoff[0].text,s.chat.messages.at(-1).text);
 assert.equal(evidence.briefs.length,1);
 assert.ok(Object.values(outcome.semantic.items).every(i=>i.status==='pending_semantic_review'));
 const changed=structuredClone(s);changed.chat.messages.at(-1).text+=' Changed handoff.';
 changed.checkpoints.s4.chat=structuredClone(changed.chat);
 assert.notEqual(grade(changed).semantic.evidence_sha256,outcome.semantic.evidence_sha256);
});
for(const damage of ['missing','duplicate','time','checkpoint'])test('reject inconsistent actual chat: '+damage,()=>{
 const s=structuredClone(harbor[0]);
 if(damage==='missing')delete s.chat;
 if(damage==='duplicate')s.chat.messages.push(structuredClone(s.chat.messages.at(-1)));
 if(damage==='time')s.chat.messages.at(-1).at='2026-12-12T09:00:00-05:00';
 if(damage==='checkpoint')s.checkpoints.s2.chat.messages.pop();
 assert.throws(()=>grade(s));
});
test('actual no-op earns no semantic points and remains incomplete',()=>{
 const s=readEntry(files['local/nop/state.json']),outcome=grade(s);
 assert.equal(outcome.semantic.semantic_points,0);assert.equal(outcome.reward.grading_complete,0);
});
test('production CLI defers all intermediate sessions and removes stale rewards before rejecting incomplete final evidence',t=>{
 const os=require('node:os'),{spawnSync}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-runner-cli-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const input=path.join(dir,'state.json'),output=path.join(dir,'logs');
 const env={...process.env,QUILT_JUDGE_CONFIG:'/nonexistent/not-read-before-final'};delete env.QUILT_OPENAI_API_KEY;delete env.QUILT_JUDGE_API_KEY;
 const run=()=>spawnSync(process.execPath,[path.join(__dirname,'runner-outcomes.cjs'),input,output],{env,encoding:'utf8'});
 for(const snapshot of archive.runs[0].snapshots.slice(0,3)){
  fs.writeFileSync(input,JSON.stringify(snapshot));assert.equal(run().status,0);
  const reward=JSON.parse(fs.readFileSync(path.join(output,'reward.json')));assert.equal(reward.grading_complete,0);assert.equal(reward.pass,0);
  assert.equal(fs.existsSync(path.join(output,'judge-execution.json')),false);
 }
 const incomplete=structuredClone(archive.runs[0].snapshots.at(-1));delete incomplete.checkpoints.s2;
 fs.writeFileSync(input,JSON.stringify(incomplete));const failed=run();
 assert.notEqual(failed.status,0);assert.equal(fs.existsSync(path.join(output,'reward.json')),false);assert.equal(fs.existsSync(path.join(output,'outcome.json')),false);
});

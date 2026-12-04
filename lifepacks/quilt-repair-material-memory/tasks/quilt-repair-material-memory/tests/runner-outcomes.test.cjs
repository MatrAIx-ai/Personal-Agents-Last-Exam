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

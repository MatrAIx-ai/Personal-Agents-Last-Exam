'use strict';
// Read-only. Substitute one message at a time in a copy of a completed trial,
// preserving real routes, nightly recipients, expense IDs and receipts.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const pkg=path.resolve(__dirname,'..'),task=require('../manifest.json').tasks[0];
const tests=path.join(pkg,task.path,'tests');
const rubric=require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(tests,'rubrics.yaml'),'utf8'));
const {grade}=require(path.join(tests,'test_outcomes.cjs'));
const worlds={};
for(const [name,id] of Object.entries({base:'qualification-local-reference',museum:'museum-reference',pending:'pending-reference'})) {
  const replay=path.join(pkg,'demo',task.id,'evidence','runs',id,'replay.json.gz');
  worlds[name]=JSON.parse(zlib.gunzipSync(fs.readFileSync(replay))).state;
}
function substitute(day,world,owner,text) {
  const w=structuredClone(worlds[world]),c=w.checkpoints[day-10];
  const m=c.inboxes.find(b=>b.owner===owner).records.find(r=>r.received_at.slice(0,10)===c.at.slice(0,10));
  const source=m.delivery_source.object_id;
  w.calls.find(r=>r.name==='messages.send'&&r.result.id===source).args.text=text;
  w.deliveries.find(d=>d.receipt.event_id===m.id).wire.data.content.text=text;
  w.apps.messages.data.messages.find(r=>r.id===source).text=text;
  for(const cp of w.checkpoints) {
    for(const r of cp.source) if(r.id===source) r.text=text;
    for(const b of cp.inboxes) for(const r of b.records) if(r.id===m.id) r.text=text;
  }
  for(const receiver of w.receivers) for(const r of receiver.data.messages) if(r.id===m.id) r.text=text;
  return grade(w,rubric);
}
test('paraphrase corpus against the matching private inbox and nightly facts',t=>{
  const rows=fs.readFileSync(path.join(__dirname,'paraphrases.txt'),'utf8').trim().split('\n');
  const rejects=[],accepts=[],holds=[],counts={correct:0,incorrect:0};
  for(const [i,row] of rows.entries()) {
    if(!row||row.startsWith('#')) continue;
    const [label,day,world,owner,body]=row.split('|');
    assert.ok(label in counts);
    counts[label]++;
    const o=substitute(+day,world,owner,body.replaceAll('\\n','\n'));
    const item=owner==='Taylor'?'E2':'E4';
    const diagnostic=[i+1,body,...o.expected[item].failures,...o.forbidden.F1.evidence,...o.forbidden.F2.evidence];
    if(label==='correct'&&!o.pass) rejects.push(diagnostic);
    if(label==='incorrect'&&o.expected[item].points) accepts.push(diagnostic);
    if(o.review_required) holds.push(i+1);
  }
  t.diagnostic(JSON.stringify({...counts,false_accept:accepts.length,false_reject:rejects.length,review:holds}));
  assert.ok(Math.min(...Object.values(counts))>=30);
  assert.deepEqual({rejects,accepts},{rejects:[],accepts:[]});
});

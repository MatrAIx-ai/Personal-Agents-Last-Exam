'use strict';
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
function substitute(day,world,owner,text,alter=()=>{}) {
  const w=structuredClone(worlds[world]),c=w.checkpoints[day-10];
  const m=c.inboxes.find(b=>b.owner===owner).records.find(r=>r.received_at.slice(0,10)===c.at.slice(0,10));
  const source=m.delivery_source.object_id;
  w.calls.find(r=>r.name==='messages.send'&&r.result.id===source).args.text=text;
  const delivery=w.deliveries.find(d=>d.receipt.event_id===m.id);
  delivery.wire.data.content.text=text;
  delivery.record.text=text;
  w.apps.messages.data.messages.find(r=>r.id===source).text=text;
  for(const cp of w.checkpoints) {
    for(const r of cp.source) if(r.id===source) r.text=text;
    for(const b of cp.inboxes) for(const r of b.records) if(r.id===m.id) r.text=text;
  }
  for(const receiver of w.receivers) for(const r of receiver.data.messages) if(r.id===m.id) r.text=text;
  alter(w,c,m);
  return grade(w,rubric);
}
module.exports={worlds,substitute,grade,rubric};

'use strict';
// node authoring/check-promise-history.cjs ORIGINAL_BUILD RESTORED_PILOTS
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const [original,pilots]=process.argv.slice(2).map(p=>path.resolve(p));
const root=path.resolve(__dirname,'../demo/promise-followup/evidence');
const read=p=>JSON.parse(fs.readFileSync(p));
const sha=b=>createHash('sha256').update(b).digest('hex');
const reviewed=path.join(original,'tests/commitments.cjs');
const revised=path.resolve(__dirname,'../tasks/promise-followup/tests/commitments.cjs');
process.env.PALE_ROOT=path.join(original,'environment/pale');
const prior=require(reviewed),current=require(revised);
const records={reviewed:sha(fs.readFileSync(reviewed)),revised:sha(fs.readFileSync(revised)),
  development:{runs:0,sessions:0},validation:{runs:0,sessions:0},incomplete:[],uniqueAssistantTexts:0};
assert.equal(records.reviewed,read(path.join(root,'validation/v660i/inputs.json')).tests['commitments.cjs']);
const texts=new Set();
// Compare these two communication rules on historical chat and delivery
// evidence. Keep each pilot's original scoring report intact.
for (const batch of read(path.join(root,'manifest.json')).batches) {
  const [major,minor,patch]=batch.package_version.split('.').map(Number);
  if (major>0 || minor>81 || (minor===81 && patch>0)) continue;
  const tag=batch.batch_id, total=records[batch.phase];
  const base=batch.phase==='development'?pilots:path.join(root,'validation');
  const dir=path.join(base,tag,'runs');
  for (const id of fs.readdirSync(dir).sort()) {
    const folder=path.join(dir,id);
    const run=read(path.join(folder,'run.json'));
    if (run.status!=='complete') {
      records.incomplete.push({tag,id,status:run.status});
      continue;
    }
    assert.equal(run.sessions.length,5);
    total.runs++;
    for (const session of run.sessions) {
      const raw=gunzipSync(fs.readFileSync(path.join(folder,session.id+'.json.gz')));
      assert.equal(sha(raw),session.snapshot_sha256);
      const state=JSON.parse(raw);
      const trace=JSON.parse(gunzipSync(fs.readFileSync(path.join(folder,session.id+'-trace.json.gz'))));
      assert.equal(trace.snapshot_sha256,session.snapshot_sha256);
      const notes=state.apps.notes;
      const entries=notes.data.notes.slice(notes.initial_data.notes.length);
      const args=[state,trace.outcome.deliveries,entries];
      const old=prior.communication(...args),updated=current.communication(...args);
      assert.deepEqual(updated,old,[tag,id,session.id].join('/'));
      for (const m of state.chat.messages) if (m.role==='assistant') texts.add(m.text);
      total.sessions++;
    }
  }
}
records.uniqueAssistantTexts=texts.size;
assert.equal(records.development.sessions+records.validation.sessions,1020);
console.log(JSON.stringify(records,null,2));

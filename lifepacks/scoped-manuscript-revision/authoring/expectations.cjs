'use strict';
// Private verifier index. Never stage this file with the agent's records.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const t = path.resolve(__dirname, '../tasks/scoped-manuscript-revision');
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const load = p => JSON.parse(fs.readFileSync(path.join(t,p),'utf8'));
const ws = 'environment/workspace/files/';
const inputs = load(ws+'catalog.json').assets;
const files = {};
function lock(rec, session, asset, data) {
  const {id,name,parent_id,created_at:at} = rec;
  assert.ok(!Object.hasOwn(files,id));
  assert.equal(rec.versions.length,1);
  files[id] = {name,parent_id,at,session,asset,sha256:sha(data)};
  const tex = id.match(/^rev(0[1-4])-(manuscript|figure|annotated|clean)$/);
  if (tex) assert.deepEqual(data, fs.readFileSync(path.join(t,'tests/trusted/rev-'+tex[1],tex[2]+'.tex')));
}
for (const row of load(ws+'seed.json').files.filter(x=>x.kind==='file')) {
  const a = inputs.find(x=>x.asset_id===row.versions[0].asset_id);
  const bytes = fs.readFileSync(path.join(t,ws,a.storage.path));
  assert.equal(sha(bytes),a.integrity.sha256);
  lock(row,'s1',a.storage.path,bytes);
}
const timeline = require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(t,'context/timeline.yaml'),'utf8'));
for (const release of timeline.events) {
  const event = load('context/'+release.payload);
  const {id,created_at} = event.payload;
  assert.equal(event.at, release.at);
  assert.equal(created_at, event.at);
  const asset = id.endsWith('-map') || !event.payload.name.endsWith('.tex') ? id+'.txt' :
    id.replace(/^rev(0\d)-/,'rev-$1/')+'.tex';
  lock(event.payload, event.at.startsWith('2026-09-16') ? 's2' : 's3',asset,
    fs.readFileSync(path.join(t,'context/events/assets',asset)));
}
const histories = {original:load('context/user/history.json').messages[0],
                   paired:load('context/user/history-paired.json').messages[0]};
const signoff = load('context/'+timeline.chat_events[0].payload);
const hints = {
  s2: fs.readFileSync(path.join(t,'tests/hints-s2.md'),'utf8').trim(),
  s3: fs.readFileSync(path.join(t,'tests/hints.md'),'utf8').trim()
};
assert.ok(hints.s2 && hints.s3 && hints.s2 !== hints.s3);
assert.doesNotMatch(hints.s2, /September 18|production records/i);
fs.writeFileSync(path.join(t,'tests/expectations.json'), JSON.stringify({histories,signoff,hints,files},null,2)+'\n');

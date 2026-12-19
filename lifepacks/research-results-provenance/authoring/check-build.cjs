'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {makeHistory, getFiles} = require('./materials.cjs');
const task = path.resolve(__dirname, '../tasks/research-results-provenance');
const source = p => fs.readFileSync(path.join(task,p),'utf8');
const {reconstruct} = require(path.join(task,'tests/reconstruct.cjs'));
const {fileDigest} = require(path.join(task,'tests/snapshot.cjs'));
const events = JSON.parse(source('tests/event-fingerprints.json'));
const prior = makeHistory();
const script = JSON.parse(source('context/user/script.json'));
const hint = source('tests/hints.md').trim();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(prior.messages.length,3);
assert.equal(hint,'The April 14 edition of Desk minutes and the May 25 edition of Meeting register are in Files.');
assert.equal(events.length,11);

function check(dir) {
  const read = p => fs.readFileSync(path.join(dir,p),'utf8');
  const build = JSON.parse(read('lifepack-build.json'));
  assert.equal(build.task_extension.version,'0.5.0');
  assert.equal(typeof build.hinted,'boolean');
  const variant = build.task_extension.history;
  assert.match(variant,/^(strict|inclusive|missing)$/);
  assert.deepEqual(JSON.parse(read('environment/pale-task/private/history.json')), {...prior,audit:[]});

  const seed = JSON.parse(read('environment/pale-task/private/seed/files.json'));
  const {data,bundle} = seed;
  assert.deepEqual(data, JSON.parse(source('environment/workspace/files/seed.json')));
  const files = data.files.filter(f => f.kind==='file');
  assert.equal(files.length,7);
  assert.equal(Object.keys(bundle.blobs).length,10);
  const actual = {};
  for (const {id, versions} of files) {
    actual[id] = versions.map(({number,at,asset_id},index) => {
      assert.equal(number,index+1);
      const bytes = Buffer.from(bundle.blobs[asset_id],'base64');
      const descriptor = bundle.catalog.assets.find(a=>a.asset_id===asset_id);
      assert.deepEqual(descriptor.integrity, {bytes:bytes.length,sha256:digest(bytes)});
      assert.ok(at<build.steps[0].at);
      const text = bytes.toString('utf8');
      assert.ok(text.endsWith('\n') && !text.includes('\r'));
      return text;
    });
  }
  // The locator mentions only editions already available at the opening.
  for (const [id,version,title,day] of [['meeting',2,'Meeting register','2026-05-25'],['minutes',1,'Desk minutes','2026-04-14']]) {
    const record = files.find(f=>f.id===id);
    assert.equal(path.parse(record.name).name,title);
    assert.equal(record.versions[version-1].at.slice(0,10),day);
  }
  const steps = [];
  const receipts = [];
  assert.equal(build.steps.length,3);
  for (const [i,day] of ['01','04','08'].entries()) {
    const id='s'+(i+1), at='2026-06-'+day+'T09:00:00-04:00';
    const opening = i ? script.messages[i].text : source('instruction.md').trim();
    const base='steps/'+id;
    const raw=read(base+'/workdir/.pale-step.json');
    receipts.push(String(i).padStart(2,'0')+'-'+digest(raw));
    const {nonce,hint:actualHint,...step} = JSON.parse(raw);
    assert.match(nonce,/^[0-9a-f]{32}$/);
    assert.deepEqual([step.id,step.at,step.opening],[id,at,opening]);
    const due = events.filter(e=>e.at<=at && (!i || e.at>build.steps[i-1].at));
    assert.equal(due.length,[0,3,8][i]);
    assert.equal(step.events.length,due.length);
    assert.deepEqual(build.steps[i].events,due.map(e=>'release-'+e.id));
    for (const [j,entry] of due.entries()) {
      const eventId='release-'+entry.id;
      const event=JSON.parse(source('context/events/'+eventId+'.json'));
      assert.deepEqual([event.at,event.payload.id],[entry.at,entry.id]);
      const content=source('context/events/assets/'+event.payload.name);
      assert.deepEqual(step.events[j],{id:eventId,app:'files',event,content});
      assert.ok(!Object.hasOwn(actual,entry.id));
      actual[entry.id]=[step.events[j].content];
      const blob = {[entry.id+'-v1']:Buffer.from(content).toString('base64')};
      assert.equal(fileDigest(event.payload,blob),entry.sha256);
    }
    const show=build.hinted && i===0;
    assert.equal(actualHint,show ? hint : undefined);
    const instruction=read(base+'/instruction.md');
    assert.ok(instruction.includes(opening));
    assert.equal(instruction.split(hint).length-1,show ? 1 : 0);
    if (show) assert.ok(instruction.indexOf(hint)>instruction.indexOf(opening));
    steps.push({step,instruction:(show ? instruction.replace(hint,'') : instruction).trimEnd()});
  }
  assert.deepEqual(fs.readdirSync(path.join(dir,'environment/pale-task/private/steps')).sort(),receipts);
  assert.deepEqual(actual,getFiles(variant));
  const key=JSON.parse(read('tests/key.json'));
  assert.deepEqual(key,reconstruct(actual));
  assert.equal(key.variant,variant);
  assert.equal(key.worlds.length,64);
  assert.equal(key.optimum,{strict:7,inclusive:9,missing:0}[variant]);
  assert.equal(read('tests/desk.cjs'),source('solution/desk.cjs'));
  assert.ok(!fs.existsSync(path.join(dir,'environment/pale-task/private/key.json')));
  assert.ok(!fs.existsSync(path.join(dir,'tests/hints.md')));
  console.log('Three messages, ten editions, 0/3/8 timed releases, receipt fingerprints, hint timing and 64 archives verified ('+
              variant+', '+(build.hinted ? 'hinted' : 'unhinted')+').');
  // Normalize only the issued signature after checking its exact bytes.
  delete bundle.blobs['meeting-v2'];
  delete bundle.catalog.assets.find(a=>a.asset_id==='meeting-v2').integrity;
  return {variant,hinted:build.hinted,seed,steps};
}

if (!process.argv[2]) throw new Error('Expected a compiled Harbor task directory.');
const primary=check(process.argv[2]);
for (const peerDir of process.argv.slice(3)) {
  const peer=check(peerDir);
  assert.ok(primary.variant!==peer.variant || primary.hinted!==peer.hinted,'Expected a different arm');
  assert.deepEqual(primary.seed,peer.seed);
  assert.deepEqual(primary.steps,peer.steps);
  console.log('Paired inputs agree after controlling the issued R13 line, fixed locator and build nonce.');
}

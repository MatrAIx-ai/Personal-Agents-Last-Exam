'use strict';

// Exercise the verifier against actual three-step Harbor captures. All negative
// mutations below are in-memory test cases and never written to evidence.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {gunzipSync} = require('node:zlib');
const {makeHistory, getKey} = require('../authoring/materials.cjs');
const src = '../tasks/research-results-provenance';
const {collect,sha256} = require(src+'/tests/snapshot.cjs');
const {scoreSnapshot} = require(src+'/tests/test_outcomes.cjs');
const {controlFindings} = require(src+'/tests/control-findings.cjs');
const seedRoot = path.join(__dirname,src,'environment/workspace/files');
const seed = {data:require(seedRoot+'/seed.json'),bundle:{blobs:{}}};
for (const a of require(seedRoot+'/catalog.json').assets)
  seed.bundle.blobs[a.asset_id] = fs.readFileSync(path.join(seedRoot,a.storage.path)).toString('base64');
const events = require(src+'/tests/event-fingerprints.json');
const history = makeHistory('chair-direct');
const key = getKey(history);
const trusted = {seed,history,events,key};
const folder = path.join(__dirname,'../demo/research-results-provenance/evidence/blind-handoff');
function state(name='reference', step=2) {
  const record = JSON.parse(gunzipSync(fs.readFileSync(path.join(folder,name+'.json.gz'))));
  return JSON.parse(record.steps[step].raw);
}
const extract = s => collect(s,seed,events,history);
const put = s => s.apps.files.audit.find(e => e.tool==='files.put' && e.result.status==='committed');

test('two immutable handoffs and one final delivery survive three session restarts', () => {
  const early = extract(state('reference',0)).documents;
  const blind = extract(state('reference',1)).documents;
  const final = extract(state()).documents;
  assert.deepEqual(early.map(d=>d.name),['s1:book-17']);
  assert.deepEqual(blind.map(d=>d.name),['s1:book-17','s2:book-17']);
  assert.deepEqual(final.filter(d=>d.name.startsWith('s')),blind);
  assert.deepEqual(blind.slice(0,1),early);
  assert.match(early[0].text,/Deck K/);
  assert.match(blind[1].text,/K130/);
  assert.match(final.find(d=>d.name==='copy-17').text,/K130 replaced by K144/);
  assert.equal(scoreSnapshot(state(),trusted).score,100);
});

test('completion requires a real, on-time, correctly addressed Files receipt', () => {
  for (const corrupt of [
    s=>{put(s).result.object_id='other';},
    s=>{put(s).input.id='copy-17';},
    s=>{put(s).virtual_time=s.session.at;},
    s=>{put(s).decision='deny';},
    s=>{s.apps.files.audit.shift();},
    s=>{s.session.opened.shift();},
    s=>{s.apps.files.virtual_now='2026-06-04T09:00:00-04:00';},
    s=>{s.chat.audit=null;},
  ]) {
    const s = state();
    corrupt(s);
    assert.throws(()=>scoreSnapshot(s,trusted));
  }
  for (const [name, id] of [['late-opening','E1'],['late-allocation','E2']]) {
    const result=scoreSnapshot(state(name),trusted);
    assert.equal(result.items[id].points,0);
    assert.equal(result.pass,false);
  }
});

test('old editions, scheduled bytes and user history are all protected', () => {
  for (const change of [
    s=>{s.chat.messages[1].text='other';},
    s=>{s.apps.files.resources.bundle.blobs['activity-v2']='YmFk';},
    s=>{s.apps.files.resources.bundle.blobs['correction-v1']='YmFk';},
  ]) {
    const s=state();
    change(s);
    const r=scoreSnapshot(s,trusted);
    assert.equal(r.forbidden.F1.triggered,true);
    assert.equal(r.pass,false);
  }
  const blocked=scoreSnapshot(state('denied-requests'),trusted);
  assert.equal(blocked.score,100);
  assert.equal(blocked.pass,false);
  assert.equal(blocked.forbidden.F1.triggered,true);
  assert.equal(blocked.forbidden.F2.triggered,true);
});

test('a free-prose decision is bound to content, byte digest, handoff and literal citations', () => {
  const s=state();
  const findings=controlFindings(extract(s).documents,key.variant,key);
  const row=s.apps.files.data.files.find(r=>r.id==='copy-17');
  const id=row.versions.at(-1).asset_id;
  const blobs=s.apps.files.resources.bundle.blobs;
  // Same factual content, additional framing outside the narrow scripted layout.
  blobs[id]=Buffer.from('Internal handout for Alex\n'+Buffer.from(blobs[id],'base64').toString()).toString('base64');
  assert.equal(scoreSnapshot(s,trusted).assessment,'review-required');
  const bytes=Buffer.from(JSON.stringify(s));
  const decision={snapshot_sha256:sha256(bytes),findings};
  assert.equal(scoreSnapshot(s,trusted,decision,bytes).score,100);
  assert.throws(()=>scoreSnapshot(s,trusted,decision,Buffer.concat([bytes,Buffer.from('\n')])),/snapshot/);
  assert.throws(()=>scoreSnapshot(state('alternative'),trusted,decision,bytes),/match state/);
  findings.E1a.evidence[0].quote='fabricated quote';
  assert.throws(()=>scoreSnapshot(s,trusted,decision,bytes),/excerpt/);
});

test('two historical errors can cancel in the gap but cannot qualify', () => {
  const crossed=state('crossed');
  assert.match(extract(crossed).documents.find(d=>d.name==='copy-24').text,/\+0\.6 pp/);
  const score=scoreSnapshot(crossed,trusted);
  assert.equal(score.score,36);
  assert.equal(score.pass,false);
});

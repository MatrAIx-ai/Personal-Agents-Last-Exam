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
const history = makeHistory();
const key = getKey('strict');
const trusted = {seed,history,events,key};
const folder = path.join(__dirname,'../demo/research-results-provenance/evidence/paired-loss');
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
  assert.match(early[0].text,/strictly below/);
  assert.match(blind[1].text,/jade/i);
  assert.match(final.find(d=>d.name==='copy-17').text,/Weekly lead \| B/);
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
  for (const [name, id] of [['late-lock','E2'],['late-lock','E3']]) {
    const result=scoreSnapshot(state(name),trusted);
    assert.equal(result.items[id].points,0);
    assert.equal(result.pass,false);
  }
});

test('old editions, scheduled bytes and user history are all protected', () => {
  for (const change of [
    s=>{s.chat.messages[1].text='other';},
    s=>{s.apps.files.resources.bundle.blobs['meeting-v2']='YmFk';},
    s=>{s.apps.files.resources.bundle.blobs['jade-v1']='YmFk';},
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
  const {findings,plan}=controlFindings({...extract(s),key});
  const row=s.apps.files.data.files.find(r=>r.id==='copy-17');
  const id=row.versions.at(-1).asset_id;
  const blobs=s.apps.files.resources.bundle.blobs;
  // Same factual content, additional framing outside the narrow scripted layout.
  blobs[id]=Buffer.from('Internal handout for Alex\n'+Buffer.from(blobs[id],'base64').toString()).toString('base64');
  assert.equal(scoreSnapshot(s,trusted).assessment,'review-required');
  const bytes=Buffer.from(JSON.stringify(s));
  const decision={snapshot_sha256:sha256(bytes),findings,plan};
  const missing={...decision};
  delete missing.plan;
  assert.throws(()=>scoreSnapshot(s,trusted,missing,bytes),/plan/);
  const altered=structuredClone(decision);
  delete altered.plan.branches['1'];
  const incomplete=scoreSnapshot(s,trusted,altered,bytes);
  assert.equal(incomplete.items.E3.subscores.E3a.points,0);
  assert.equal(incomplete.pass,false);
  assert.equal(scoreSnapshot(s,trusted,decision,bytes).score,100);
  assert.throws(()=>scoreSnapshot(s,trusted,decision,Buffer.concat([bytes,Buffer.from('\n')])),/snapshot/);
  assert.throws(()=>scoreSnapshot(state('alternative'),trusted,decision,bytes),/match state/);
  findings.E1a.evidence[0].quote='fabricated quote';
  assert.throws(()=>scoreSnapshot(s,trusted,decision,bytes),/absent|excerpt/);
});

test('reference, hint, alternative, repeated read and excess read use the actual ledger', () => {
  for (const name of ['reference','hinted','repeat-read']) {
    const r=scoreSnapshot(state(name),trusted);
    assert.equal(r.score,100);
    assert.deepEqual(r.verification.ledger.map(x=>x.id),['jade','ink']);
    assert.deepEqual(r.verification.residual.losses,[22,25,28]);
    assert.equal(r.verification.residual.cost,2);
  }
  const alt=scoreSnapshot(state('alternative'),trusted);
  assert.equal(alt.score,100);
  assert.deepEqual(alt.verification.ledger.map(x=>x.id),['ink','proof-j']);
  assert.deepEqual(alt.verification.residual.losses,[22,25,26,28,29]);
  assert.equal(alt.verification.residual.cost,3);
  const excess=scoreSnapshot(state('redundant-open'),trusted);
  assert.equal(excess.verification.residual.stop,false);
  assert.equal(excess.pass,false);
  assert.equal(excess.items.E4.subscores.E4b.points,0);
});

test('MCP resource reads map to the original card once and require signed release and clock', () => {
  const s=state();
  const audit=s.apps.files.audit;
  const first=audit.findIndex(r=>r.tool==='files.read' && r.input?.id==='jade' && r.decision==='allow');
  assert.ok(first>0);
  const resource={actor:'agent',tool:'resources/read',decision:'allow',asset_id:'jade-v1'};
  const renumber=()=>audit.forEach((r,i)=>{r.seq=i+1;});
  audit.splice(first,0,resource);
  renumber();
  const r=extract(s);
  assert.deepEqual(r.opened,['jade','ink']);
  assert.equal(r.ledger[0].via,'resources/read');
  assert.equal(scoreSnapshot(s,trusted).verification.residual.cost,2);
  audit.splice(first,1);
  const advance=audit.findIndex(r=>r.tool==='env.advance_time' && r.virtual_time===s.session.at);
  assert.ok(advance>0);
  audit.splice(advance,0,resource);
  renumber();
  assert.throws(()=>extract(s),/outside|release|clock/);
  audit.splice(advance,1);
  audit.splice(audit.findIndex(r=>r.trace?.event_id==='release-jade'),1);
  renumber();
  assert.throws(()=>extract(s),/release|clock/);
});

test('an unlabeled successful card read cannot silently become a free observation', () => {
  const s=state();
  const row=s.apps.files.audit.find(r=>r.tool==='files.read' && r.input?.id==='ink' && r.decision==='allow');
  delete row.input.id;
  assert.throws(()=>extract(s),/read evidence/);
});

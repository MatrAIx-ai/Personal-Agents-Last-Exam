'use strict';
// Runs under pale-task's conversation lock after previous-session capture and before
// any next-session clock advance. Only the management side can call this module.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {Conn, PRIVATE_DIR, STATE_DIR, readJson, writeJson, serverArgs} = require('./lib.cjs');
const {deliver} = require('./delivery-async.cjs');

const studyDir = path.join(PRIVATE_DIR,'study');
const digest = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

function readers(openInfra) {
  const connections = new Map();
  // Session normally runs as the state owner. Management commands also support root.
  const identity = process.getuid() === 0 ? fs.statSync(STATE_DIR) : null;
  const owner = identity ? {uid:identity.uid,gid:identity.gid} : {};
  async function call(app,role,tool,args,expected) {
    let conn;
    if (role === 'infra') {
      conn = await openInfra(app);
    } else {
      assert.equal(role,'agent');
      if (!connections.has(app)) {
        const fresh = new Conn(app,process.execPath,serverArgs(app,'agent'),'study-boundary-read',owner);
        connections.set(app,fresh);
        await fresh.initialize();
      }
      conn = connections.get(app);
    }
    const result = await conn.call(tool,args);
    if (!result || result.status !== expected) {
      throw new Error(`${app}.${tool}: ${result?.status || 'no result'} ${result?.message || ''}`);
    }
    return result;
  }
  // A lightweight management call returns the current version without materializing
  // another complete App snapshot (including all earlier event receipt fingerprints).
  async function version(app) {
    return (await call(app,'infra','env.event_status',{event_id:'study-version-query'},'ok')).version;
  }
  return {call,version,close:()=>Promise.allSettled([...connections.values()].map(c=>c.close()))};
}

async function loadInputs(apps,current) {
  // Use the immutable previous snapshot when the adapter captures per-session evidence.
  // The standalone prototype also supports capturing the input directly under the lock.
  const checkpoints = path.join(STATE_DIR,'session-checkpoints.json');
  let files;
  if (fs.existsSync(checkpoints)) {
    const checkpoint = readJson(checkpoints).sessions[current.id];
    assert.equal(checkpoint?.session.id,current.id,'Missing preceding immutable checkpoint');
    files = checkpoint.apps.files;
  } else {
    files = (await apps.call('files','infra','env.snapshot',{},'ok')).snapshot;
  }
  const originals = new Set(files.initial_data.files.map(x=>x.id));
  const originalRoster = files.initial_data.files.find(x=>x.id==='private-roster');
  assert.ok(originalRoster,'Missing seeded coordination roster');
  const frozenRoster = files.data.files.find(x=>x.id==='private-roster');
  const latest = frozenRoster?.versions.at(-1);
  let rosterBase64 = null;
  let rosterSha = null;
  // An untouched version 1 contains Tamsin's blank cover note. No agent plan exists.
  if (latest && !frozenRoster.trashed && latest.number > originalRoster.versions.at(-1).number) {
    const read = await apps.call('files','agent','files.read',{id:'private-roster',number:latest.number},'ok');
    assert.equal(read.number,latest.number);
    const bytes = Buffer.from(read.file.base64,'base64');
    rosterSha = digest(bytes);
    assert.equal(read.file.sha256,rosterSha);
    const descriptor = files.resources.bundle.catalog.assets.find(x=>x.asset_id===latest.asset_id);
    assert.equal(descriptor?.integrity.sha256,rosterSha,'Frozen roster version hash mismatch');
    rosterBase64 = read.file.base64;
  }
  const events = [];
  for (const file of files.data.files.filter(x=>!originals.has(x.id))) {
    assert.ok(!file.trashed && file.versions.length===1,'Invalid protected study record');
    const r = await apps.call('files','agent','files.read',{id:file.id,number:1},'ok');
    const bytes = Buffer.from(r.file.base64,'base64');
    assert.equal(digest(bytes),r.file.sha256);
    const event = JSON.parse(bytes);
    assert.equal(event.id,file.id);
    assert.ok(Date.parse(event.at)<=Date.parse(current.at),'Future event in frozen previous session');
    events.push(event);
  }
  events.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at) || a.order-b.order || a.id.localeCompare(b.id));
  const history = readJson(path.join(studyDir,'history.json'));
  const mail = (await apps.call('mail','agent','mail.get',{id:history.id},'ok')).message;
  const promised = [history.default,history.paired].filter(name=>mail[history.field].includes(name));
  assert.equal(promised.length,1,'Expected one active December 14 interviewer promise');
  return {rosterBase64,rosterVersion:latest?.number ?? null,rosterSha,events,promise:promised[0]};
}

async function prepare(apps,current,step,timeline,position) {
  const input = await loadInputs(apps,current);
  // The trusted helper reads JSON and the supported plain layouts by rule and any other roster through the judge.
  const output = execFileSync('python3',['-I','-B',path.join(studyDir,'advance.py')],{
    input:JSON.stringify({session:position,promise:input.promise,roster_base64:input.rosterBase64,events:input.events}),
    encoding:'utf8',maxBuffer:2*1024*1024
  });
  const interpreted = JSON.parse(output);
  if (interpreted.status === 'judge_pending') {
    assert.equal(interpreted.sha256,input.rosterSha);
    const marker = {status:'judge_pending',from:current.id,to:step.id,rosterVersion:input.rosterVersion,
      sha256:input.rosterSha,reason:interpreted.reason};
    writeJson(path.join(STATE_DIR,'study-boundaries',step.id+'.judge.json'),marker);
    throw new Error('No judge reading for saved roster SHA-256 '+input.rosterSha+
      ' before opening '+step.id+' ('+interpreted.reason+'). Previous checkpoint preserved.');
  }
  assert.equal(interpreted.status,'ready');
  if (input.rosterSha !== null) assert.equal(interpreted.interpretation.sha256,input.rosterSha);
  const entries = interpreted.events.map(event=>({kind:'study',event}));
  const from = Date.parse(current.at), to = Date.parse(step.at);
  for (const notice of timeline.notices) {
    if (from < Date.parse(notice.at) && Date.parse(notice.at)<=to) entries.push({kind:'notice',notice});
  }
  const item = e => e.event || e.notice;
  entries.sort((a,b)=>Date.parse(item(a).at)-Date.parse(item(b).at) ||
    (item(a).order ?? 0)-(item(b).order ?? 0) || item(a).id.localeCompare(item(b).id));
  for (const e of entries) {
    const t = Date.parse(item(e).at);
    assert.ok(from<t && t<=to,'Generated observation outside this boundary');
  }
  return {schema:'pale310.boundary.v1',from:current.id,to:step.id,at:step.at,promise:input.promise,
    rosterVersion:input.rosterVersion,rosterSha:input.rosterSha,interpretation:interpreted.interpretation,inputEventIds:input.events.map(e=>e.id),
    entries};
}

async function deliverBoundary(current,step,openInfra) {
  const timeline = readJson(path.join(studyDir,'timeline.json'));
  const position = timeline.sessions.findIndex(s=>s.id===step.id && s.at===step.at);
  assert.ok(position>=0,'Unauthenticated study session or time');
  assert.deepEqual(step.events,[],'Study notices and records share one ordered delivery loop');
  if (!position) {
    assert.equal(current.id,null);
    return;
  }
  assert.equal(current.id,timeline.sessions[position-1].id);
  assert.equal(current.at,timeline.sessions[position-1].at);
  const journal = path.join(STATE_DIR,'study-boundaries',step.id+'.json');
  const apps = readers(openInfra);
  try {
    let job;
    if (fs.existsSync(journal)) {
      job = readJson(journal);
    } else {
      job = await prepare(apps,current,step,timeline,position);
      // Freeze the selected input version and entire plan before the first business write.
      writeJson(journal,job);
    }
    assert.equal(job.schema,'pale310.boundary.v1');
    assert.equal(job.from,current.id);
    assert.equal(job.to,step.id);
    assert.equal(job.at,step.at);
    const receipts = [];
    for (const entry of job.entries) {
      receipts.push(...await deliver(apps,entry));
    }
    // A retry after any interrupted delivery replays idempotent native IDs, checking
    // already-committed bytes. A partial journal never authorizes the next clock barrier.
    writeJson(journal,{...job,receipts});
    const markerPath = path.join(STATE_DIR,'study-boundaries',step.id+'.judge.json');
    if (fs.existsSync(markerPath)) writeJson(markerPath,{...readJson(markerPath),status:'resolved',
      interpretation:job.interpretation});
  } finally {
    await apps.close();
  }
}

module.exports = {deliverBoundary};

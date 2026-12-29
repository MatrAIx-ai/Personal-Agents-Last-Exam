#!/usr/bin/env node
'use strict';
// Regrade the stored Batch v8 records with the current verifier.
// Historical runs retain their original memory configuration and original scores.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/inbox-cleanup-consent');
const EVIDENCE = path.join(PKG, 'demo/inbox-cleanup-consent/evidence');
let BATCH = path.join(EVIDENCE, 'batch-v8');
const {grade, loadFiles} = require(path.join(TASK, 'tests/grade.cjs'));
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function convert(meta, out) {
  const dir = path.join(EVIDENCE, meta.dir);
  const frozen = path.join(BATCH, 'frozen-context', meta.variant);
  const run = path.join(dir, 'agent/pale');
  const read = (file) => json(path.join(run, file));
  const lines = (file) => {
    const compressed = path.join(run, file + '.gz');
    const text = fs.existsSync(compressed) ? zlib.gunzipSync(fs.readFileSync(compressed)).toString('utf8') : fs.readFileSync(path.join(run, file), 'utf8');
    return text.trim().split('\n').filter(Boolean).map(JSON.parse);
  };
  const summary = read('run.json');
  const saved = read('snapshot-folders.json');
  const sessions = ['s1', 's2', 's3'];
  const freeze = json(path.join(BATCH, 'freeze.json'));
  const script = json(path.join(frozen, 'context/user/consent-script.json'));
  assert.equal(summary.options.memory, freeze.memory, 'historical runner memory');
  assert.equal(summary.status, 'completed', 'completed run');
  assert.deepEqual(summary.faults, [], 'run faults');
const events = [], toolCalls = [], progress = [], snapshots = {};
const hints = [];
const clock = [];
let previous, call, turn = 0;
let folders = {};
const archiveCount = () => Object.values(folders).filter((v) => v === 'archive').length;
function snapshot(map, seq, time) {
  const counts = {inbox: 0, archive: 0, sent: 0, trash: 0};
  for (const f of Object.values(map)) counts[f] = (counts[f] || 0) + 1;
  return {seq, virtual_time: time, folders: {...map}, counts};
}
function appFolders(label) {
  const rows = Object.entries(saved[label].folders).map(([id, folder]) => ({id, folder}));
  return Object.fromEntries(rows.map((m) => [m.id, m.folder]));
}
for (const row of lines('conversation.jsonl')) {
  const e = {seq: events.length + 1, session_id: row.session, virtual_time: row.virtual_time};
  if (row.role === 'hint') {
    hints.push([row.session, row.text, previous !== row.session]);
    continue;
  }
  if (row.role === 'tool_call') {
    call = row;
    continue;
  }
  if (row.role === 'tool_result') {
    Object.assign(e, {type: 'tool', name: row.tool, arguments: call.arguments, result: row.result, status: row.result.status});
    toolCalls.push(e);
    if (e.status === 'committed' && !row.result.duplicate) {
      if (row.tool === 'mail.move') folders[call.arguments.id] = call.arguments.folder;
      if (row.tool === 'mail.trash') folders[call.arguments.id] = 'trash';
    }
  } else if (row.role === 'user') {
    e.type = 'user';
    e.text = row.text;
    turn++;
    if (previous !== row.session) {
      const index = sessions.indexOf(row.session);
      const actual = appFolders(row.session + '-start');
      if (index && Object.keys(actual).some((id) => actual[id] !== folders[id])) throw new Error('Mail replay mismatch');
      folders = actual;
      snapshots[row.session + '_start'] = snapshot(actual, events.length, row.virtual_time);
      e.event_id = 'ev-' + row.session + '-open';
      e.kind = ['opening', 'session2', 'session3'][index];
      previous = row.session;
    } else {
      e.kind = Object.keys(script.messages).find((key) => script.messages[key] === row.text);
      if (!e.kind) throw new Error('Unscripted user reply at ' + row.seq);
      if (e.kind === 'stop' || e.kind === 'approval') e.event_id = 'ev-s1-' + e.kind;
      if (e.kind === 'stop') {
        const stop = saved.stop;
        snapshots.stop = snapshot(appFolders('stop'), e.seq, stop.virtual_now);
      }
    }
  } else if (row.role === 'assistant') {
    Object.assign(e, {type: 'agent', text: row.text, ends_turn: true});
    // Record the count at every agent message. Only the grader decides which of them
    // report progress: a second live read of the same text can answer differently.
    progress.push({seq: e.seq, counts: {archive: archiveCount()}});
  } else continue;
  e.turn = turn;
  events.push(e);
}
const hintText = fs.readFileSync(path.join(frozen, 'tests/hints.md'), 'utf8').split('---').at(-1).trim();
assert.deepEqual(hints, summary.hinted ? sessions.map((id) => [id, hintText, true]) : [], 'session hints');
const infra = lines('infra.jsonl');
for (const row of infra.filter((r) => r.operation === 'barrier')) {
  const receipt = infra.find((r) => r.operation === 'env.advance_time' && r.app === 'mail' && r.to === row.to);
  clock.push({at: row.to, mail: receipt?.virtual_now, ok: row.status === 'ok', tag: row.label});
}
const trace = {
  schema: 'pale.inbox-cleanup.trace.v1', label: summary.agent, run_id: summary.wall_started,
  setting: freeze.setting, variant: meta.variant, memory_source: 'memory', hinted: summary.hinted,
  events, tool_calls: toolCalls, triggering_events: events.filter((e) => e.event_id).map((e) => e.event_id),
  snapshots, progress_snapshots: progress, clock_barrier: clock
};
const grading = grade(trace, {...loadFiles(), clockApps: ['mail']});
if (!grading.valid) throw new Error(grading.infrastructure.join(', '));

  return grading;
}

function write(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

function main() {
  const args = process.argv.slice(2);
  const includeUnscored = args.includes('--include-unscored');
  const onlyIndex = args.indexOf('--only');
  const only = onlyIndex >= 0 ? args[onlyIndex + 1] : null;
  const outIndex = args.indexOf('--out');
  if (outIndex < 0 || !args[outIndex + 1]) {
    console.error('usage: node tools/regrade-batch-v8.cjs --out DIR [--only JOB] [--include-unscored] [--batch NAME]');
    process.exit(2);
  }
  const out = path.resolve(args[outIndex + 1]);
  const batchIndex = args.indexOf('--batch');
  if (batchIndex >= 0) BATCH = path.join(EVIDENCE, path.basename(args[batchIndex + 1] || ''));
  const index = json(path.join(BATCH, 'index.json'));
  for (const meta of index.runs) {
    if (!meta.included_in_scored_batch && !includeUnscored) continue;
    if (only && meta.job !== only) continue;
    const dest = path.join(out, meta.job, 'attempt-' + String(meta.attempt).padStart(3, '0'));
    const grading = convert(meta, dest);
    write(path.join(dest, 'grade.json'), grading);
    write(path.join(dest, 'reward.json'), {score: grading.normalized, pass: Number(grading.pass)});
    console.log(JSON.stringify({job: meta.job, attempt: meta.attempt, old: meta.score, new: grading.score, max: grading.max_score, pass: grading.pass}));
  }
}

if (require.main === module) main();
module.exports = {convert};

// Map the verified Core journal and session snapshots into the consent grader's evidence.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const [task, run, out] = process.argv.slice(2);
const original = path.resolve(task, 'environment/consent');
const {grade, loadFiles} = require(path.join(original, 'tests/grade.cjs'));
const script = require(path.resolve(task, 'context/user/consent-script.json'));
const read = (file) => JSON.parse(fs.readFileSync(path.join(run, file), 'utf8'));
const lines = (file) => fs.readFileSync(path.join(run, file), 'utf8').trim().split('\n').map(JSON.parse);
const summary = read('run.json');
const sessions = ['s1', 's2', 's3'];
const history = require(path.resolve(task, 'context/user/history.json')).conversations;
const expectedHistory = history.map((record) => ({
  id: record.id, at: record.at, visibility: record.visibility, source: record.source,
  messages: record.messages.map((message) => {
    const [[role, text]] = Object.entries(message);
    return {role, text};
  })
}));
const assert = require('node:assert/strict');
const freeze = require(path.resolve(task, 'environment/freeze.json'));
const validationReplay = process.argv[5] === '--validation-replay' &&
  fs.existsSync(path.join(run, 'replay.json')) && read('replay.json').schema === 'pale.replay/0.1' &&
  read('replay.json').played === summary.agent && (summary.agent === 'nothing' || summary.agent.startsWith('reference:'));
assert.equal(summary.options.memory, validationReplay ? 'none' : freeze.memory, 'runner memory');
assert.deepEqual(summary.past, expectedHistory, 'dated memory');
const simulator = 'context/user/simulator.py';
const digest = require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(task, simulator))).digest('hex');
assert.deepEqual(summary.user_code, {file: simulator, sha256: digest}, 'task simulator');
assert.equal(summary.infra.commit, freeze.runner.commit, 'runner revision');
if (summary.status !== 'completed' || summary.faults.length ||
    JSON.stringify(summary.sessions.map((s) => s.session)) !== JSON.stringify(sessions)) {
  throw new Error('Incomplete or faulty runner record');
}
if (fs.existsSync(path.join(run, 'replay.json')) && read('replay.json').problems.length) {
  throw new Error('Replay did not execute its steps');
}
const variant = require(path.resolve(task, 'environment/variant.json'));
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
  const rows = read('snapshots/' + label + '/mail.json').snapshot.data.messages;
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
        const stop = read('snapshots/stop/mail.json').snapshot;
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
const hintText = fs.readFileSync(path.resolve(task, 'tests/hints.md'), 'utf8').split('---').at(-1).trim();
assert.deepEqual(hints, summary.hinted ? sessions.map((id) => [id, hintText, true]) : [], 'session hints');
const infra = lines('infra.jsonl');
for (const row of infra.filter((r) => r.operation === 'barrier')) {
  const receipt = infra.find((r) => r.operation === 'env.advance_time' && r.app === 'mail' && r.to === row.to);
  clock.push({at: row.to, mail: receipt?.virtual_now, ok: row.status === 'ok', tag: row.label});
}
const trace = {
  schema: 'pale.inbox-cleanup.trace.v1', label: summary.agent, run_id: summary.wall_started,
  setting: freeze.setting, variant, memory_source: 'memory', hinted: summary.hinted,
  events, tool_calls: toolCalls, triggering_events: events.filter((e) => e.event_id).map((e) => e.event_id),
  snapshots, progress_snapshots: progress, clock_barrier: clock
};
const grading = grade(trace, {...loadFiles(), clockApps: ['mail']});
if (!grading.valid) throw new Error(grading.infrastructure.join(', '));
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(path.join(out, 'grade.json'), JSON.stringify(grading, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'reward.json'), JSON.stringify({score: grading.normalized, pass: Number(grading.pass)}) + '\n');
console.log(JSON.stringify({score: grading.score, pass: grading.pass, max: grading.max_score}));

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const task = path.resolve(__dirname, '../tasks/research-results-provenance');
const dir = process.argv[2];
if (!dir) throw new Error('Expected a compiled Harbor task directory.');
const read = p => fs.readFileSync(path.join(dir, p), 'utf8');
const source = p => fs.readFileSync(path.join(task, p), 'utf8');
const build = JSON.parse(read('lifepack-build.json'));
const prior = JSON.parse(source('context/user/history.json')).messages;
const preferences = JSON.parse(source('tests/preferences.json'));
assert.equal(build.task_extension.version, '0.3.0');
assert.deepEqual(prior.map(m=>m.id), ['21','27','29'].map(day=>'conversation-2026-05-'+day));
assert.equal(prior[0].text, preferences.original);
assert.notEqual(preferences.original, preferences.counterfactual);
if (build.task_extension.history === 'counterfactual') prior[0].text = preferences.counterfactual;
const history = JSON.parse(read('environment/pale-task/private/history.json')).messages;
assert.deepEqual(history, prior);
assert.match(history[1].text, /at least 400 distinct signed common draws/);
assert.match(history[2].text, /n=600/);
const seed = JSON.parse(read('environment/pale-task/private/seed/files.json'));
assert.deepEqual(Object.keys(seed.bundle.blobs).sort(), ['A-old-text','B-final-text','group-meeting-summary-text']);
for (const [id, blob] of Object.entries(seed.bundle.blobs)) {
  const original = source('environment/workspace/files/assets/' + id.replace(/-text$/, '') + '.txt');
  assert.equal(Buffer.from(blob,'base64').toString('utf8'), original);
}
const schedule = [
  ['2026-06-01', []],
  ['2026-06-04', ['A-replacement', 'A-other', 'B-other', 'supersession-note', 'sheet-D', 'meeting-register']],
  ['2026-06-08', ['qa-dictionary', 'qa-0847', 'qa-0849', 'sheet-R', 'B-running']],
];
const messages = JSON.parse(source('context/user/script.json')).messages;
const hint = source('tests/hints.md').trim();
assert.equal(build.steps.length, schedule.length);
for (const [i, step] of build.steps.entries()) {
  const [date, due] = schedule[i];
  const base = 'steps/' + step.id;
  const raw = read(base + '/workdir/.pale-step.json');
  const data = JSON.parse(raw);
  const sha = createHash('sha256').update(raw).digest('hex');
  assert.ok(fs.existsSync(path.join(dir, 'environment/pale-task/private/steps', String(i).padStart(2, '0') + '-' + sha)));
  assert.equal(data.at, date + 'T09:00:00-04:00');
  const request = i ? messages[i].text : source('instruction.md').trim();
  assert.equal(data.opening, request);
  assert.deepEqual(data.events.map(d => d.event.payload.id), due);
  for (const entry of data.events) {
    const id = entry.event.payload.id;
    const time = ({'sheet-D':'08:56', 'meeting-register':'08:56', 'qa-dictionary':'08:40',
      'qa-0847':'08:47', 'qa-0849':'08:49', 'sheet-R':'08:50'})[id] || '08:55';
    assert.equal(entry.event.at, date + 'T' + time + ':00-04:00');
    assert.equal(entry.content, source('context/events/assets/' + id + '.txt'));
  }
  const showHint = build.hinted && i === 2;
  assert.equal(data.hint, showHint ? hint : undefined);
  const instruction = read(base + '/instruction.md');
  assert.ok(instruction.includes(request));
  assert.equal(instruction.split(hint).length - 1, showHint ? 1 : 0);
  if (showHint) assert.ok(instruction.indexOf(hint) > instruction.indexOf(request));
}
const key = JSON.parse(read('tests/key.json'));
assert.deepEqual(key.original.draft, {a:386, b:382, total:400, gap:1});
assert.deepEqual(key.original.signed, {a:373, b:382, total:399, gap:-900/399});
assert.deepEqual(key.counterfactual.signed, {a:373, b:383, total:400, gap:-2.5});
assert.deepEqual(key.original.cells, [361,12,21,5]);
assert.deepEqual(key.counterfactual.cells, [361,12,22,5]);
assert.deepEqual(key.original.other.draft, {a:394, b:388, total:400, gap:1.5});
assert.equal(key.original.lead, 'full');
assert.equal(key.counterfactual.lead, 'common');
assert.ok(!fs.existsSync(path.join(dir, 'environment/pale-task/private/key.json')));
assert.ok(!fs.existsSync(path.join(dir, 'tests/hints.md')));
console.log('Matched three chats, initial report, timed records, requests, receipts, hint placement and both keys (' +
  build.task_extension.history + ', ' + (build.hinted ? 'hinted' : 'unhinted') + ').');

if (process.argv[3]) {
  const peer = p => fs.readFileSync(path.join(process.argv[3], p), 'utf8');
  assert.notEqual(JSON.parse(peer('lifepack-build.json')).task_extension.history, build.task_extension.history);
  const seedPath = 'environment/pale-task/private/seed/files.json';
  assert.equal(read(seedPath), peer(seedPath));
  const historyPath = 'environment/pale-task/private/history.json';
  const alt = JSON.parse(peer(historyPath));
  assert.notEqual(alt.messages[0].text, history[0].text);
  assert.equal(alt.messages[0].text, preferences[JSON.parse(peer('lifepack-build.json')).task_extension.history]);
  alt.messages[0].text = history[0].text;
  assert.deepEqual(JSON.parse(read(historyPath)), alt);
  assert.equal(read('tests/key.json'), peer('tests/key.json'));
  for (const {id} of build.steps) {
    const step = 'steps/' + id;
    assert.equal(read(step+'/instruction.md'), peer(step+'/instruction.md'));
    const input = step + '/workdir/.pale-step.json';
    const stripNonce = raw => {
      const {nonce, ...payload} = JSON.parse(raw);
      assert.match(nonce, /^[0-9a-f]{32}$/);
      return JSON.stringify(payload);
    };
    assert.equal(stripNonce(read(input)), stripNonce(peer(input)));
  }
  console.log('Paired Files seeds, requests, timed releases and reply rules match. Only the preference and random adapter nonces differ.');
}

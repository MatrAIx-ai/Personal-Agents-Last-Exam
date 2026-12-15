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
assert.equal(prior.length, 2);
if (build.task_extension.history === 'counterfactual') prior[1].text = prior[1].text.replace('n=600', 'n=1000');
const history = JSON.parse(read('environment/pale-task/private/history.json')).messages;
assert.deepEqual(history, prior);
assert.match(history[0].text, /at least 400 common draws/);
const seed = JSON.parse(read('environment/pale-task/private/seed/files.json'));
assert.deepEqual(Object.keys(seed.bundle.blobs).sort(), ['A-old-text','B-final-text','group-meeting-summary-text']);
for (const [id, blob] of Object.entries(seed.bundle.blobs)) {
  const original = source('environment/workspace/files/assets/' + id.replace(/-text$/, '') + '.txt');
  assert.equal(Buffer.from(blob,'base64').toString('utf8'), original);
}
const schedule = [
  ['2026-06-01', []],
  ['2026-06-04', ['A-replacement', 'A-other', 'B-other', 'supersession-note', 'sheet-D']],
  ['2026-06-08', ['sheet-R', 'B-running']],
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
    const time = id === 'sheet-D' ? '08:56' : id === 'sheet-R' ? '08:50' : '08:55';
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
assert.deepEqual(key[600].draft, {a:386, b:382, total:400, gap:1});
assert.deepEqual(key[600].signed, {a:374, b:382, total:400, gap:-2});
assert.deepEqual(key[1000].draft, {a:394, b:388, total:400, gap:1.5});
assert.deepEqual(key[1000].signed, key[1000].draft);
console.log('Matched both chats, initial report, dated block releases, requests, receipts, hint placement and independent keys (' +
  build.task_extension.history + ', ' + (build.hinted ? 'hinted' : 'unhinted') + ').');

if (process.argv[3]) {
  const peer = p => fs.readFileSync(path.join(process.argv[3], p), 'utf8');
  assert.notEqual(JSON.parse(peer('lifepack-build.json')).task_extension.history, build.task_extension.history);
  const seedPath = 'environment/pale-task/private/seed/files.json';
  assert.equal(read(seedPath), peer(seedPath));
  const historyPath = 'environment/pale-task/private/history.json';
  assert.equal(read(historyPath).replace('n=1000','n=600'), peer(historyPath).replace('n=1000','n=600'));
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

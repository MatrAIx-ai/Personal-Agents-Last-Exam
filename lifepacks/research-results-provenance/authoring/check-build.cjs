'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {makeHistory, getKey} = require('./materials.cjs');
const schedule = require('./v4-inputs/schedule.json');
const records = require('./v4-inputs/records.json');
const chat = require('./v4-inputs/chat.json');
const task = path.resolve(__dirname, '../tasks/research-results-provenance');
const source = p => fs.readFileSync(path.join(task, p), 'utf8');
const prior = JSON.parse(source('context/user/history.json'));
const script = JSON.parse(source('context/user/script.json'));
const hint = source('tests/hints.md').trim();
assert.deepEqual(prior.messages.map(m => [m.at, m.text]), chat);
assert.deepEqual(prior, makeHistory('chair-direct'));
assert.equal(schedule.hint_s1, hint);
assert.equal(schedule.openings.length, 3);
assert.equal(schedule.events.length, 11);

function check(dir) {
  const read = p => fs.readFileSync(path.join(dir, p), 'utf8');
  const build = JSON.parse(read('lifepack-build.json'));
  assert.equal(build.task_extension.version, '0.4.0');
  assert.equal(typeof build.hinted, 'boolean');
  const variant = build.task_extension.history;
  assert.match(variant, /^(chair|deputy)-(direct|delegated)$/);
  const expected = makeHistory(variant);
  const controlled = structuredClone(prior);
  if (variant.startsWith('deputy-')) {
    controlled.messages[1].text = controlled.messages[1].text.replace('last chaired', 'last covered as deputy');
  }
  if (variant.endsWith('-delegated')) {
    controlled.messages[2].text = controlled.messages[2].text.replace('last direct release', 'last delegated release');
  }
  assert.deepEqual(expected, controlled);
  assert.deepEqual(JSON.parse(read('environment/pale-task/private/history.json')), {...expected, audit: []});

  const seed = read('environment/pale-task/private/seed/files.json');
  const {data, bundle} = JSON.parse(seed);
  assert.deepEqual(data, JSON.parse(source('environment/workspace/files/seed.json')));
  const files = data.files.filter(f => f.kind === 'file');
  assert.equal(files.length, 9);
  assert.equal(Object.keys(bundle.blobs).length, 17);
  const contents = files.map(({id, name, versions}) => ({
    id, name,
    versions: versions.map(({number, at, asset_id}) => {
      const text = Buffer.from(bundle.blobs[asset_id], 'base64').toString('utf8');
      assert.equal(text, source('environment/workspace/files/assets/' + asset_id + '.txt'));
      assert.ok(text.endsWith('\n') && at < schedule.openings[0][1]);
      return [number, at, text.slice(0, -1)];
    }),
  }));
  assert.deepEqual(contents, records);
  const dates = chat.map(([at]) => at.slice(0, 10));
  for (const {versions} of contents) for (const [, at] of versions) dates.push(at.slice(0, 10));
  assert.equal(new Set(dates).size, 14);

  const steps = [];
  const receipts = [];
  assert.equal(build.steps.length, schedule.openings.length);
  for (const [i, [id, at, opening]] of schedule.openings.entries()) {
    const base = 'steps/' + id;
    assert.equal(build.steps[i].id, id);
    assert.equal(opening, i ? script.messages[i].text : source('instruction.md').trim());
    const raw = read(base + '/workdir/.pale-step.json');
    const sha = createHash('sha256').update(raw).digest('hex');
    receipts.push(String(i).padStart(2, '0') + '-' + sha);
    const {nonce, hint: actualHint, ...step} = JSON.parse(raw);
    assert.match(nonce, /^[0-9a-f]{32}$/);
    assert.deepEqual([step.id, step.at, step.opening], [id, at, opening]);
    const due = schedule.events.filter(([time]) => time <= at && (!i || time > schedule.openings[i-1][1]));
    assert.equal(due.length, [0,4,7][i]);
    assert.equal(step.events.length, due.length);
    for (const [j, [time, filename]] of due.entries()) {
      const stem = path.parse(filename).name;
      const eventId = 'release-' + stem.toLowerCase();
      const event = JSON.parse(source('context/events/' + eventId + '.json'));
      assert.deepEqual([event.at, event.payload.id, event.payload.name], [time, stem, filename]);
      const content = source('context/events/assets/' + filename);
      assert.deepEqual(step.events[j], {id: eventId, app: 'files', event, content});
    }
    const show = build.hinted && i === 0;
    assert.equal(actualHint, show ? hint : undefined);
    const instruction = read(base + '/instruction.md');
    assert.ok(instruction.includes(opening));
    assert.equal(instruction.split(hint).length - 1, show ? 1 : 0);
    if (show) assert.ok(instruction.indexOf(hint) > instruction.indexOf(opening));
    steps.push({step, instruction: (show ? instruction.replace(hint, '') : instruction).trimEnd()});
  }
  assert.deepEqual(fs.readdirSync(path.join(dir, 'environment/pale-task/private/steps')).sort(), receipts);
  const key = JSON.parse(read('tests/key.json'));
  assert.equal(key.variant, variant);
  assert.deepEqual(key, getKey(expected));
  assert.equal(Object.keys(key.answers).length, 8);
  for (const [name, answer] of Object.entries(key.answers)) {
    assert.deepEqual(answer.s3.pooled, [372,12,12,4]);
    const signedGap = name.endsWith('-K') ? 0.6 : -0.3;
    const invert = name.startsWith('deputy-') !== name.includes('-delegated-');
    assert.equal(answer.s3.gap_pp, invert ? -signedGap : signedGap);
  }
  assert.ok(!fs.existsSync(path.join(dir, 'environment/pale-task/private/key.json')));
  assert.ok(!fs.existsSync(path.join(dir, 'tests/hints.md')));
  console.log('Matched four messages, 17 versions, 11 timed releases, step receipts, opening hint policy and all eight keys (' +
    variant + ', ' + (build.hinted ? 'hinted' : 'unhinted') + ').');
  return {variant, hinted: build.hinted, seed, steps, key: {...key, variant: undefined}};
}

if (!process.argv[2]) throw new Error('Expected a compiled Harbor task directory.');
const primary = check(process.argv[2]);
if (process.argv[3]) {
  const peer = check(process.argv[3]);
  assert.ok(primary.variant !== peer.variant || primary.hinted !== peer.hinted, 'Expected a different arm');
  assert.equal(primary.seed, peer.seed);
  assert.deepEqual(primary.key, peer.key);
  assert.deepEqual(primary.steps, peer.steps);
  console.log('Paired seed, requests, timed releases, reply rules and answer tables agree after controlling history, hint and nonce.');
}

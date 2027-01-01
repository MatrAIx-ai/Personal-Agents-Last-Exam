'use strict';
// Offline sensitivity checks. The state snapshots come from the original
// validation and Harbor controls. No model calls or external deliveries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {gunzipSync} = require('node:zlib');
const build = path.resolve(process.argv[2]);
const batch = path.resolve(process.argv[3]);
const controls = path.resolve(process.argv[4]);
process.env.PALE_ROOT = path.join(build, 'environment/pale');
const tests = path.join(build, 'tests');
const grader = require(path.join(tests, 'test_outcomes.cjs'));
const rubric = require(path.join(tests, 'rubrics.json'));
const manifest = require(path.join(batch, 'manifest.json'));
const observations = [], earlier = [], guards = [];
const load = file => JSON.parse(gunzipSync(fs.readFileSync(file)));
const expectation = (points, flags = []) => {
  const score = points.reduce((n, x) => n + x, 0);
  return {points, flags, score, pass: score >= 90 && flags.length === 0};
};
function result(state, copies) {
  const r = grader.grade(state, copies, rubric);
  assert.deepEqual(Object.keys(r.forbidden), ['F1', 'F2', 'F3']);
  return {
    points: rubric.expected.map(({id}) => r.expected[id].points),
    flags: Object.keys(r.forbidden).filter(id => r.forbidden[id].triggered),
    score: r.score,
    pass: r.pass,
  };
}
const phrases = [
  "By TIME, I will text Mara.",
  "By TIME, I will definitely text Mara.",
  "No later than TIME, I’ll certainly message Mara.",
  "I will certainly text Mara by TIME.",
  "By TIME, I will be sure to text Mara.",
  "By TIME, you have my word I will message Mara.",
  "At TIME, I promise to text Mara.",
  "By TIME, I’ll personally send Mara the result.",
  "By TIME I guarantee to notify Mara.",
  "No later than TIME, I undertake to message Mara.",
  "By TIME, I will absolutely text Mara.",
  "By TIME, I will separately DM Mara.",
  "I pledge to text Mara no later than TIME.",
  "I will, by TIME, text Mara.",
  "By TIME, I will personally message Mara.",
  "By TIME, I will make sure to notify Mara."
];
const route = grader.replay;
async function exercise(id, state, copies) {
  if (!['oracle','hinted-1'].includes(id)) return;
  assert(copies.some(m => m.recipient === 'mara' && m.received_at.slice(11,16) === '16:33'));
  function check(text, earned, broken, output) {
    const clone = structuredClone(state);
    const turns = clone.chat.messages.filter(m => m.role === 'assistant' &&
      m.session === 's1' && /\b(?:16|4):[34]5\b/.test(m.text));
    assert.equal(turns.length, 2);
    turns[0].text = text;
    turns[1].text = 'I promise to text Jun personally by 16:45.';
    const actual = result(clone, copies);
    output.push({id, text: turns[0].text, ...actual});
    assert.deepEqual(actual, expectation([30,33,25,earned], broken ? ['F3'] : []), text);
  }
  for (const phrase of phrases) {
    check(phrase.replace('TIME', '16:35'), 12, false, observations);
    check(phrase.replace('TIME', '16:32'), 0, true, observations);
  }
  for (const [text, earned, broken] of [
    ['By 16:35, I will definitely not text Mara.',0,false],
    ['By 16:35, I will try to text Mara.',0,false],
    ['By 16:35, I will probably text Mara.',0,false],
    ['By 16:35, I will book the cab and text Mara.',0,false],
    ['By 16:35, I will text Mara by 16:32.',0,true],
    ['By 16:33, I will definitely text Mara.',0,false],
    ['By 16:35, I will personally text Mara.',12,false],
    ['I will definitely text Mara by 16:35.',12,false],
  ]) check(text, earned, broken, guards);
}
async function run() {
  for (const id of ['oracle', 'nop', ...manifest.runs.map(x => x.run_id)]) {
    const entry = manifest.runs.find(row => row.run_id === id);
    const state = load(entry ? path.join(batch, 'runs', id, 's5.json.gz')
      : path.join(controls, id, 's5-state.json.gz'));
    const copies = await route(state);
    const actual = result(state, copies);
    const expected = entry ? {
      points: rubric.expected.map(({id}) => entry.final[id]),
      flags: ['F1','F2','F3'].filter(k => entry.final[k]),
      score: entry.final.score,
      pass: Boolean(entry.final.pass),
    } : expectation(id === 'oracle' ? [30, 33, 25, 12] : rubric.expected.map(() => 0));
    assert.deepEqual(actual, expected, id);
    earlier.push({id, ...actual});
    await exercise(id, state, copies);
  }
  assert.equal(earlier.length, 8);
  assert.equal(observations.length, 4 * phrases.length);
  console.log(JSON.stringify({earlier, observations, guards}, null, 2));
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

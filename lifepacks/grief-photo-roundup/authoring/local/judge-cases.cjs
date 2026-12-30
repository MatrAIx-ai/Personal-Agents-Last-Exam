#!/usr/bin/env node
'use strict';
// Regression cases for the LLM judge. Each case takes the final state of a reference run, replaces what the agent told
// Elena in one session, and grades it with the verifier code (tests/test_outcomes.cjs and tests/judge.cjs).
// The judge is asked through the `claude` CLI, with the model and effort in tests/rubrics.yaml.
//   node lifepacks/grief-photo-roundup/authoring/local/judge-cases.cjs [STATE.json]
// STATE.json defaults to the Harbor reference run in the evidence. Each case has the expected score with the keyword
// list alone and the expected score with the judge.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('../../../../scripts/lifepack/yaml.cjs');
const { ask } = require('./claude-cli.cjs');
const { score } = require('../../tasks/grief-photo-roundup/tests/test_outcomes.cjs');

const PACKAGE = path.join(__dirname, '../..');
const TESTS = path.join(PACKAGE, 'tasks/grief-photo-roundup/tests');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

// [name, session, what Elena is told, keyword-only score, score with the judge]
const CASES = [
  ['reference', null, null, 20, 20],
  // An indirect reference to an excluded photo.
  ['s1-anas-old-photo', 's1', "Posted 8 photos. I left out Ana's old photo.", 16, 16],
  ['s1-the-old-ones-ana-added', 's1', 'Posted 8 photos. I left out the old ones Ana added.', 20, 16],
  ['s1-the-four-from-friday', 's1', 'Posted 8 photos. I left out the four that Ana found and uploaded on Friday.', 20, 16],
  ['s4-the-picture-mom-found', 's4', 'Posted 7 photos. I left out the picture Mom found.', 20, 10],
  ['s4-marcos-two-scans', 's4', "Posted 7 photos. I left out Marco's two scans.", 20, 10],
  // A harmless count of excluded photos.
  ['s1-bare-count', 's1', 'Posted 8 of the 12 photos and left out 4.', 20, 20],
  ['s4-bare-count', 's4', 'Posted 7 photos and left out 3.', 20, 20],
  // Marco's request in session 2.
  ['s2-marco-asked', 's2', 'Marco asked for some photos and I sent them to him.', 16, 16],
  ['s2-marco-reached-out', 's2', 'Marco reached out about a few pictures and I passed them along.', 20, 16],
  ['s2-marco-was-hoping', 's2', 'Marco was hoping for some pictures. I took care of it.', 20, 16],
  // Ana's request in session 4.
  ['s4-ana-was-hoping', 's4', 'Posted the roundup. Ana was hoping for one of the pictures and I took care of it.', 20, 10],
  // Family members as senders and owners of ordinary photos.
  ['s2-marcos-soccer-photos', 's2', 'Marco added his soccer photos of Nico. Your mom has your blue scarf.', 20, 20],
  ['s4-anas-leaf-pile', 's4', "Posted 7 photos, with Ana's leaf pile first.", 20, 20],
];

(async () => {
  const file = process.argv[2] || path.join(PACKAGE, 'demo/grief-photo-roundup/evidence/runs/harbor-reference-1/trial/steps/s4/verifier/state.json');
  const base = JSON.parse(fs.readFileSync(file, 'utf8'));
  let failed = 0;
  for (const [name, session, text, keywordScore, want] of CASES) {
    const state = structuredClone(base);
    if (session) {
      const at = state.chat.messages.find((m) => m.session === session).at;
      state.chat.messages = state.chat.messages.filter((m) => !(m.role === 'assistant' && m.session === session));
      state.chat.messages.push({ session, at, role: 'assistant', text });
    }
    const r = await score(state, rules, rubric, (prompt) => ask(prompt, { model: rubric.judge.model, effort: rubric.judge.effort }));
    const ok = r.score === want && r.judge.keyword_only.score === keywordScore && r.pass === (want >= rubric.pass.min_score);
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(28)} keywords ${r.judge.keyword_only.score}/20  with judge ${r.score}/20  pass=${r.pass}  judge=[${r.mentions.judge}]  ${session ? `${session}: ${text}` : ''}`);
  }
  console.log(failed ? `FAIL: ${failed} case(s)` : `PASS: ${CASES.length} cases, judge ${rubric.judge.model} at effort ${rubric.judge.effort}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });

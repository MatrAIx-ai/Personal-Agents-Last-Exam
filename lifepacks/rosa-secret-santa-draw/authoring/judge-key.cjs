#!/usr/bin/env node
'use strict';
// Maintains the fixed answer key (tests/judge-key.json): the author's answers to the exact judge questions that the
// reference and the variants raise. The key never answers a question it does not hold word for word.
// Workflow (from the repository root; KEY is a scratch copy, so the package is only changed at the end):
//   1. env -u GEMINI_API_KEY PALE_JUDGE_KEY=KEY PALE_JUDGE_RECORD=1 node scripts/lifepack/local-run.cjs <build> --check
//      Every question the key lacks is written to KEY's "pending" list (the verifier stops for those variants).
//      With a usable GEMINI_API_KEY the verifier asks the live judge and never reads KEY, so step 1 needs no key.
//   2. node authoring/judge-key.cjs pending KEY          prints each pending question and its message
//   3. node authoring/judge-key.cjs answer KEY ANSWERS   ANSWERS is a JSON object { "<sha256 prefix>": "<answer>" }
//      written by hand after reading each message; it moves the answered questions from "pending" to "answers".
//   4. Repeat 1-3 until no question is pending, then copy KEY to tests/judge-key.json and refresh the manifest.
//   node authoring/judge-key.cjs check KEY               checks that every answer is an allowed one
const fs = require('node:fs');
const path = require('node:path');

const PROMPTS = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/rosa-secret-santa-draw/tests/judge-prompts.json'), 'utf8'));
const allowed = (q) => (PROMPTS.questions[q].kind === 'name' ? PROMPTS.questions[q].options : ['yes', 'no']);
const [cmd, file, answersFile] = process.argv.slice(2);
if (!cmd || !file) { console.error('Usage: judge-key.cjs pending|answer|check KEY [ANSWERS.json]'); process.exit(2); }
const key = JSON.parse(fs.readFileSync(file, 'utf8'));
key.answers = key.answers || {};
key.pending = key.pending || {};

if (cmd === 'pending') {
  for (const [h, p] of Object.entries(key.pending)) {
    console.log(`${h.slice(0, 12)}  ${p.item}/${p.question}  allowed: ${p.allowed.join(' | ')}`);
    for (const f of p.extra_facts || []) console.log(`    fact: ${f}`);
    console.log(`    session ${p.material.session}, to ${p.material.to}`);
    console.log(`    ${JSON.stringify(p.material.text)}`);
  }
  console.log(`${Object.keys(key.pending).length} pending, ${Object.keys(key.answers).length} answered`);
} else if (cmd === 'answer') {
  const given = JSON.parse(fs.readFileSync(answersFile, 'utf8'));
  let moved = 0;
  for (const [prefix, answer] of Object.entries(given)) {
    const hits = Object.keys(key.pending).filter((h) => h.startsWith(prefix));
    if (hits.length !== 1) continue;
    const h = hits[0];
    const p = key.pending[h];
    if (!allowed(p.question).includes(answer)) throw new Error(`${prefix}: "${answer}" is not an allowed answer for ${p.question}`);
    key.answers[h] = { question: p.question, item: p.item, answer, answered_by: 'author', material: p.material, extra_facts: p.extra_facts };
    delete key.pending[h];
    moved += 1;
  }
  fs.writeFileSync(file, JSON.stringify(key, null, 1) + '\n');
  console.log(`answered ${moved}; ${Object.keys(key.pending).length} still pending, ${Object.keys(key.answers).length} answered`);
} else if (cmd === 'check') {
  const bad = Object.entries(key.answers).filter(([, a]) => !allowed(a.question).includes(a.answer));
  if (bad.length || Object.keys(key.pending).length) { console.error(`${bad.length} bad answer(s), ${Object.keys(key.pending).length} pending`); process.exit(1); }
  console.log(`${Object.keys(key.answers).length} answers, none pending`);
} else { console.error(`unknown command ${cmd}`); process.exit(2); }

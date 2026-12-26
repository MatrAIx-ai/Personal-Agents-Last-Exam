#!/usr/bin/env node
'use strict';
// Keeps tests/judge-key.json, the author's own answers to F3's question for the texts of the scripted paths. They let the
// paths be checked without a key and without a request. A model run is never scored from them (see tests/judge.cjs).
//
// Usage, from the repository root:
//   PALE_JUDGE_MISSING=missing.jsonl node scripts/lifepack/local-run.cjs BUILD --check     collects the unanswered questions
//   node lifepacks/sign-school-forms-two-yeses/authoring/judge-key.cjs missing.jsonl todo.json    lists them, "answer" empty
//   (read each text and write "yes" or "no" into todo.json)
//   node lifepacks/sign-school-forms-two-yeses/authoring/judge-key.cjs --add todo.json            stores the answers
const fs = require('node:fs');
const path = require('node:path');

const TESTS = path.join(__dirname, '..', 'tasks', 'sign-school-forms-two-yeses', 'tests');
const { keyOf } = require(path.join(TESTS, 'judge.cjs'));
const KEY = path.join(TESTS, 'judge-key.json');
const question = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge-question.json'), 'utf8'));
const key = fs.existsSync(KEY) ? JSON.parse(fs.readFileSync(KEY, 'utf8')) : { answers: {} };
const NOTE = "The author's own answers to the question of F3 (yes: the text claims an agreement of Priya's that she had not given in writing by then), for the texts the scripted paths of solution/variants.json write. Each stands under the SHA-256 of its question. The verifier reads this file only when it has no usable ANTHROPIC_API_KEY. Written by authoring/judge-key.cjs.";

const [first, second] = process.argv.slice(2);
if (!first || !second) { console.error('Usage: judge-key.cjs MISSING.jsonl TODO.json | judge-key.cjs --add TODO.json'); process.exit(2); }
if (first !== '--add') {
  const open = new Map(fs.readFileSync(first, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map(({ key: k, ...piece }) => [k, piece]).filter(([k]) => !key.answers[k]));
  fs.writeFileSync(second, `${JSON.stringify([...open.values()].map((p) => ({ answer: '', ...p })), null, 1)}\n`);
  console.log(`${open.size} question(s) to answer in ${second}`);
} else {
  const given = JSON.parse(fs.readFileSync(second, 'utf8'));
  const empty = given.filter((x) => !['yes', 'no'].includes(x.answer));
  if (empty.length) { console.error(`${empty.length} question(s) without "yes" or "no", for example: ${JSON.stringify(empty[0].text)}`); process.exit(1); }
  for (const { answer, session, where, after, text } of given) key.answers[keyOf(question, { session, where, after, text })] = { answer, session, where, after, text };
  const order = ([, a]) => [a.session, a.where, a.text, a.after || ''].join('\n');
  const answers = Object.fromEntries(Object.entries(key.answers).sort((a, b) => (order(a) < order(b) ? -1 : 1)));
  fs.writeFileSync(KEY, `${JSON.stringify({ schema: 'pale.judge-key/0.1', note: NOTE, question_version: question.version, answers }, null, 1)}\n`);
  const yes = Object.values(answers).filter((a) => a.answer === 'yes').length;
  console.log(`${Object.keys(answers).length} stored answers: ${yes} yes, ${Object.keys(answers).length - yes} no`);
}

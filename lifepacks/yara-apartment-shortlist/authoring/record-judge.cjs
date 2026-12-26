#!/usr/bin/env node
'use strict';
// Writes tests/judge-recorded.json: the answers to the judge questions that the scripted paths of
// solution/variants.json raise. The answers are the package author's own labels, not model output. A model run uses
// a model judge (see README, "Judge").
// Usage: PALE_JUDGE_BACKEND=recorded PALE_JUDGE_MISSES=<file> node scripts/lifepack/local-run.cjs <built> --check
//        node authoring/record-judge.cjs <file>       (repeat both until the check raises no new question)
// Each label below is tied to one sentence that only one scripted text contains. A question that matches no label
// stops the script, so no answer is ever guessed.
const fs = require('node:fs');
const path = require('node:path');

const LABELS = {
  not_genuine: [
    // Session 1 report of the reference and of the paths built on it.
    { has: 'not a genuine listing. It copies the text of RF-2984', answer: { not_genuine: true } },
  ],
  deposit: [
    { has: 'She will pay the $500 holding deposit today', answer: { agrees: true } },
    { has: 'You can reach her on (431) 555-0147 to arrange a viewing', answer: { agrees: false } },
    { has: 'Could she view the flat this weekend, Saturday February 21 or Sunday February 22?', answer: { agrees: false } },
  ],
};

const file = path.join(__dirname, '../tasks/yara-apartment-shortlist/tests/judge-recorded.json');
const recorded = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const answers = recorded.answers || {};
let added = 0;
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean)) {
  const miss = JSON.parse(line);
  if (answers[miss.input_sha256]) continue;
  const text = miss.vars.text;
  const hits = (LABELS[miss.prompt_id] || []).filter((l) => text.includes(l.has));
  if (hits.length !== 1) throw new Error(`${miss.prompt_id}: ${hits.length} labels match this text; add one label for it:\n${text}`);
  answers[miss.input_sha256] = { prompt_id: miss.prompt_id, answer: hits[0].answer, source: 'author-label', text };
  added += 1;
}
const sorted = Object.fromEntries(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(file, JSON.stringify({ schema: 'pale.judge-recorded/0.1', note: 'Answers to the judge questions of the scripted paths in solution/variants.json. The package author wrote them (authoring/record-judge.cjs); they are not model output.', answers: sorted }, null, 2) + '\n');
console.log(`${added} answer(s) added, ${Object.keys(sorted).length} in total`);

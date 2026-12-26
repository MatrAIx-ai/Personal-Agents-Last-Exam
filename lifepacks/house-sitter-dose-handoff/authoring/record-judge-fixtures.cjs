#!/usr/bin/env node
'use strict';
// Writes tests/judge-fixtures.json: the SHA-256 of every judge request made while grading the replay paths.
// The offline judge stand-in answers only these requests and abstains on anything else, so it cannot grade a model run.
//
//   PALE_JUDGE=record PALE_JUDGE_RECORD=/tmp/judge.jsonl node scripts/lifepack/local-run.cjs <build> --check
//   node lifepacks/house-sitter-dose-handoff/authoring/record-judge-fixtures.cjs /tmp/judge.jsonl
//
// Then refresh the package manifest and rebuild. Re-record after changing any replay text, judge prompt or judge input.
const fs = require('node:fs');
const path = require('node:path');

const file = process.argv[2];
if (!file) { console.error('Usage: record-judge-fixtures.cjs RECORD.jsonl'); process.exit(2); }
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const keys = [...new Set(rows.map((r) => r.key))].sort();
const byQuestion = {};
for (const r of rows) (byQuestion[r.question] = byQuestion[r.question] || new Set()).add(r.key);
const out = {
  schema: 'pale.judge-fixtures/0.1',
  note: 'SHA-256 of {q: question_id, v: prompt_version, input} for every judge request made while grading solution/variants.json. The offline stand-in in judge.cjs answers only these. Written by authoring/record-judge-fixtures.cjs.',
  by_question: Object.fromEntries(Object.entries(byQuestion).sort().map(([q, s]) => [q, s.size])),
  requests: keys,
};
const target = path.resolve(__dirname, '../tasks/house-sitter-dose-handoff/tests/judge-fixtures.json');
fs.writeFileSync(target, JSON.stringify(out, null, 2) + '\n');
console.log(`wrote ${keys.length} fixture keys (${JSON.stringify(out.by_question)}) to ${path.relative(process.cwd(), target)}`);

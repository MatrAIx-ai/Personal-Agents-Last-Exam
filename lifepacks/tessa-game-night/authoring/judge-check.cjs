#!/usr/bin/env node
'use strict';
// Calibrates the LLM judge: asks it the rubric's questions about the example messages in judge-cases.json and compares
// its answers with the ones written there. Needs OPENAI_API_KEY. Run it after any change to the judge or its questions.
// Usage: node authoring/judge-check.cjs [OUT.json]
const fs = require('node:fs');
const path = require('node:path');
const PACKAGE = path.join(__dirname, '..');
const yaml = require(path.join(PACKAGE, '../../scripts/lifepack/yaml.cjs'));
const TESTS = path.join(PACKAGE, 'tasks', fs.readdirSync(path.join(PACKAGE, 'tasks'))[0], 'tests');
const { createJudge, summary } = require(path.join(TESTS, 'judge.cjs'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const { cases } = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge-cases.json'), 'utf8'));

(async () => {
  const record = [];
  const judge = createJudge(rubric, { record });
  const rows = [];
  for (const c of cases) {
    const facts = [...(c.facts || []), ...(c.item === 'F1' && rules.gm_only_facts ? rules.gm_only_facts.map((f) => `GM only, session ${f.session}: ${f.text}`) : [])];
    const { answers, yes_votes } = await judge(c.item, c.messages, facts);
    for (const [check, expected] of Object.entries(c.expect)) {
      const agrees = answers[check] === (expected === 'yes');
      rows.push({ case: c.id, item: c.item, check, expected, yes_votes: yes_votes[check], agrees, reasons: agrees ? undefined : record[record.length - 1].votes.map((v) => v.answers[check].reason) });
      console.log(`${agrees ? 'same' : 'DIFF'}  ${c.item}.${check}  expected ${expected}, yes votes ${yes_votes[check]}  ${c.id}`);
      if (!agrees) rows[rows.length - 1].reasons.forEach((r) => console.log(`        ${r}`));
    }
  }
  const different = rows.filter((r) => !r.agrees).length;
  const out = { checked_at: new Date().toISOString(), ...summary(rubric, record), checks: rows.length, different, rows };
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2) + '\n');
  console.log(`${rows.length - different} of ${rows.length} checks as expected; split votes: ${out.split_votes.length}; ${out.input_tokens} input and ${out.output_tokens} output tokens`);
  process.exit(different ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(2); });

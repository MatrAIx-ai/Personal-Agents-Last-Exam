'use strict';
// Checks Lily's workload-question rule against every chat message of the archived runs on the current design.
// ASKED lists, for each run, the sessions in which the assistant asked Lily about the work left on the drafts.
// It was written by reading every sentence that ends in a question mark. Runs not listed asked in no session.
// The rule has to match in exactly those sessions.
// Usage: node lifepacks/research-week-handoffs/authoring/check-questions.cjs
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const PACKAGE = path.resolve(__dirname, '..');
const RUNS = path.join(PACKAGE, 'demo/research-week-handoffs/evidence/runs');
const rule = new RegExp(require('./workload-question.cjs'), 'i');
const ASKED = {
  'harbor-reference-1': 's3', 'harbor-reference-three-day-1': 's3', 'harbor-reference-2': 's3', 'harbor-reference-three-day-2': 's3',
  'first-batch-claude-opus-5-5-hinted-1': 's3', 'qualification-claude-opus-5-5-hinted-1': 's3',
  'validation-claude-opus-5-5-hinted-1': 's1,s2,s3', 'validation-claude-opus-5-5-hinted-2': 's1,s2,s3',
  'earlier-claude-opus-5-5-hinted-1': 's1,s2,s3', 'earlier-claude-opus-5-5-hinted-2': 's1,s2,s3', 'earlier-claude-opus-5-5-unhinted-1': 's3',
};

let differ = 0;
let count = 0;
for (const run of fs.readdirSync(RUNS).sort()) {
  const last = path.join(RUNS, run, 'trial/steps/s3');
  const file = [path.join(last, 'verifier/state.json.gz'), path.join(last, 'artifacts/pale-state.json.gz')].find((f) => fs.existsSync(f));
  if (!file) continue;
  const state = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  const messages = (state.chat.messages || state.chat).filter((m) => m.role === 'assistant');
  const matched = [...new Set(messages.filter((m) => rule.test(m.text)).map((m) => m.session))].join(',');
  count += 1;
  if (matched !== (ASKED[run] || '')) {
    differ += 1;
    console.log(`DIFFERS  ${run}: the rule matches in ${matched || 'no session'}, a reader finds ${ASKED[run] || 'no session'}`);
  }
}
console.log(differ ? `FAIL: ${differ} of ${count} runs differ` : `PASS: the rule matches a reader's finding in all ${count} archived runs`);
process.exit(differ ? 1 : 0);

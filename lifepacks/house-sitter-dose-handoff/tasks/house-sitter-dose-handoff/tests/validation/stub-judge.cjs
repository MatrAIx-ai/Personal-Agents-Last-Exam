'use strict';
// A stub judge command for the tests (no network): PALE_JUDGE=command PALE_JUDGE_CMD="node stub-judge.cjs".
// It answers each question from STUB_ANSWERS (JSON {question_id: "yes"|"no"}, default "no") and appends each request's
// question_id and input to STUB_LOG (a file) when set.
const fs = require('node:fs');
const req = JSON.parse(fs.readFileSync(0, 'utf8'));
const answers = JSON.parse(process.env.STUB_ANSWERS || '{}');
if (process.env.STUB_LOG) fs.appendFileSync(process.env.STUB_LOG, JSON.stringify({ question_id: req.question_id, input: req.input }) + '\n');
process.stdout.write(JSON.stringify({ answer: answers[req.question_id] || 'no', rationale: 'stub' }));

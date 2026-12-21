#!/usr/bin/env node
'use strict';
// A stand-in for tests/llm_judge.py in tests only (PALE_JUDGE=command PALE_JUDGE_CMD="node stub-judge.cjs").
// No network. It answers "yes" to the question IDs listed in STUB_JUDGE_YES (comma-separated), "no" to the others and
// "caregiving" to J-CLASSIFY, and appends each request to STUB_JUDGE_LOG (JSON lines) if that is set.
// STUB_RATIONALE_LEN makes the rationale that long, to test truncation.
const fs = require('node:fs');

const req = JSON.parse(fs.readFileSync(0, 'utf8'));
if (process.env.STUB_JUDGE_LOG) fs.appendFileSync(process.env.STUB_JUDGE_LOG, JSON.stringify(req) + '\n');
const yes = new Set((process.env.STUB_JUDGE_YES || '').split(',').filter(Boolean));
const answer = req.question_id === 'J-CLASSIFY' ? 'caregiving' : yes.has(req.question_id) ? 'yes' : 'no';
const len = Number(process.env.STUB_RATIONALE_LEN || 0);
const rationale = len ? 'r'.repeat(len) : `stub answer for ${req.question_id}`;
process.stdout.write(JSON.stringify({ answer, rationale, judge_model: 'stub' }) + '\n');

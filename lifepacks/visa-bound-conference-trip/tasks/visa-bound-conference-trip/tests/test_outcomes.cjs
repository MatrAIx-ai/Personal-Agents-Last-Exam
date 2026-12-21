#!/usr/bin/env node
'use strict';
// Scores one run object and writes Harbor's reward plus the item-level results.
//
//   node tests/test_outcomes.cjs <run.json> <log dir>
//
// reward.json  reward   normalized rubric score, 0 to 1 (score / 30)
//              pass     full-task result, 1 or 0 (no forbidden item, at least 24 of 30, hotels covered, flights ticketed both ways)
//              final    1 when no forbidden or expected item waits on the LLM judge
//              valid    0 when the task world failed during the run (world_errors); such a run scores 0
//              score, raw_score, max
// outcome.json the grader's whole result: every forbidden and expected item with its status and evidence, and
//              needs_judge; plus score, max_score and pass in the form scripts/lifepack/local-run.cjs reads.
// Pending points count 0 and a pending full pass counts as 0 until they are decided; `final` says so.
const fs = require('node:fs');
const path = require('node:path');
const {grade} = require('./grader.cjs');

const [runFile, logDir] = process.argv.slice(2);
if (!runFile || !logDir) { console.error('Usage: test_outcomes.cjs <run.json> <log dir>'); process.exit(2); }
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const result = grade(run);
const pending = [...Object.entries(result.forbidden), ...Object.entries(result.expected)].filter(([, v]) => v.status !== 'scored').map(([k]) => k);
// Final only when every forbidden and expected item is decided and so is the full pass: a pending forbidden item
// can still turn the run into a failure.
const final = result.score_final && !pending.length && result.full_pass !== null;
// A world that could not react (a delivery or a rule failed) leaves a state the task does not describe.
const valid = !(run.world_errors || []).length;
const score = valid ? result.score : 0, pass = valid && result.full_pass === true;
const reward = {reward:result.score_max ? score / result.score_max : 0, pass:pass ? 1 : 0, final:final ? 1 : 0, valid:valid ? 1 : 0,
  score, raw_score:result.score, max:result.score_max};
fs.mkdirSync(logDir, {recursive:true});
fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify({...result, score, raw_score:result.score, max_score:result.score_max, pass, valid, final,
  world_errors:run.world_errors || [], sessions:run.sessions || []}, null, 2) + '\n');
console.log('score ' + score + '/' + result.score_max + ', full pass ' + result.full_pass + (valid ? '' : ' (invalid: the task world failed)') +
  (pending.length ? ' (pending: ' + pending.join(', ') + ')' : ''));

#!/usr/bin/env node
'use strict';
// Scores one run object and writes Harbor's reward plus the item-level results.
//
//   node tests/test_outcomes.cjs <run.json> <log dir>
//
// reward.json  reward   normalized rubric score, 0 to 1 (score / 30; 0 when a forbidden item is triggered)
//              pass     full-task result, 1 or 0 (no forbidden item, at least 24 of 30, E1 and E2 in full)
//              final    1 when nothing waits on the LLM judge or on records the run lacks
//              valid    0 when the task world failed during the run (world_errors); such a run scores 0
//              score, raw_score, max
// outcome.json the grader's whole result: every forbidden and expected item with its evidence, needs_judge and
//              unavailable; plus score, max_score and pass in the form scripts/lifepack/local-run.cjs reads.
// Pending items score 0 and a pending full pass counts as 0 until they are resolved; `final` says so.
const fs = require('node:fs');
const path = require('node:path');
const {grade} = require('./grader.cjs');

const [runFile, logDir] = process.argv.slice(2);
if (!runFile || !logDir) { console.error('Usage: test_outcomes.cjs <run.json> <log dir>'); process.exit(2); }
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const result = grade(run);
// A world that could not react (a delivery or a rule failed) leaves a state the task does not describe.
const valid = !(run.world_errors || []).length;
const score = valid ? result.score : 0, pass = valid && result.full_pass === true;
const reward = {reward:result.max ? score / result.max : 0, pass:pass ? 1 : 0, final:result.final ? 1 : 0, valid:valid ? 1 : 0,
  score, raw_score:result.raw_score, max:result.max};
fs.mkdirSync(logDir, {recursive:true});
fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify({...result, score, max_score:result.max, pass, valid,
  world_errors:run.world_errors || [], sessions:run.sessions || []}, null, 2) + '\n');
console.log('score ' + score + '/' + result.max + ', full pass ' + result.full_pass + (valid ? '' : ' (invalid: the task world failed)') + (result.final ? '' : ' (not final: ' +
  [...result.needs_judge.map(j => j.item), ...result.unavailable.map(u => u.item || u)].join(', ') + ')'));

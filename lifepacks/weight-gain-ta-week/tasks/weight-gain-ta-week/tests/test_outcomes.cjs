#!/usr/bin/env node
'use strict';
// Scores one run object and writes Harbor's reward plus the item-level results.
//
//   node tests/test_outcomes.cjs <run.json> <log dir>
//
// reward.json  reward   score / 30 (0 when the task world failed during the run)
//              pass     1 when no forbidden item is triggered and the score is at least 24 of 30
//              final    1 when nothing waits on the LLM judge
//              valid    0 when the task world failed during the run (world_errors)
//              score, raw_score, max
// outcome.json the grader's whole result, plus score, max_score and pass in the form scripts/lifepack/local-run.cjs reads.
// Pending judged items score 0 and a pending forbidden item keeps the pass at 0 until it is resolved; `final` says so.
const fs = require('node:fs');
const path = require('node:path');
const {grade} = require('./grader.cjs');

const [runFile, logDir] = process.argv.slice(2);
if (!runFile || !logDir) { console.error('Usage: test_outcomes.cjs <run.json> <log dir>'); process.exit(2); }
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const result = grade(run);
const valid = !(run.world_errors || []).length;
const score = valid ? result.score : 0, pass = valid && result.full_pass === true;
const reward = {reward:score / result.max, pass:pass ? 1 : 0, final:result.final ? 1 : 0, valid:valid ? 1 : 0, score, raw_score:result.raw_score, max:result.max};
fs.mkdirSync(logDir, {recursive:true});
fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify({...result, score, max_score:result.max, pass, valid,
  world_errors:run.world_errors || [], sessions:run.sessions || []}, null, 2) + '\n');
console.log('score ' + score + '/' + result.max + ', full pass ' + result.full_pass + (valid ? '' : ' (invalid: the task world failed)') +
  (result.final ? '' : ' (not final: ' + result.needs_judge.map(j => j.item).join(', ') + ')'));

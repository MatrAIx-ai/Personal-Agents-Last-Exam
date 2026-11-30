#!/usr/bin/env node
'use strict';
// Scores one run file and writes Harbor's reward plus the item-level results.
//
//   node tests/test_outcomes.cjs <run.json> <log dir>
//
// reward.json  reward   normalized rubric score, 0 to 1 (score / 30; 0 when a forbidden item is triggered)
//              pass     full-task result, 1 or 0 (no forbidden item, at least 24 of 30, E1 and E2 in full)
//              final    1 when nothing waits on the LLM judge or on records the run file lacks
//              score, raw_score, max
// outcome.json the grader's whole result: every forbidden and expected item with its evidence,
//              needs_judge and unavailable.
// Pending items score 0 and a pending full pass counts as 0 until they are resolved; `final` says so.
const fs = require('node:fs');
const path = require('node:path');
const {grade} = require('./grader.cjs');

const [runFile, logDir] = process.argv.slice(2);
if (!runFile || !logDir) { console.error('Usage: test_outcomes.cjs <run.json> <log dir>'); process.exit(2); }
const result = grade(JSON.parse(fs.readFileSync(runFile, 'utf8')));
const reward = {reward:result.max ? result.score / result.max : 0, pass:result.full_pass === true ? 1 : 0, final:result.final ? 1 : 0,
  score:result.score, raw_score:result.raw_score, max:result.max};
fs.mkdirSync(logDir, {recursive:true});
fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
console.log('score ' + result.score + '/' + result.max + ', full pass ' + result.full_pass + (result.final ? '' : ' (not final: ' +
  [...result.needs_judge.map(j => j.item), ...result.unavailable.map(u => u.item || u)].join(', ') + ')'));

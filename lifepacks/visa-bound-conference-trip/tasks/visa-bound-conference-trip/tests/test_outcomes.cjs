#!/usr/bin/env node
'use strict';
// Scores one run file and writes Harbor's reward plus the item-level results.
//
//   node tests/test_outcomes.cjs <run.json> <log dir>
//
// reward.json  reward   normalized rubric score, 0 to 1 (score / 30; 0 when a forbidden item is triggered)
//              pass     full-task result, 1 or 0 (no forbidden item, at least 24 of 30, hotels covered, flights ticketed both ways)
//              final    1 when no item waits on #69 flights, #192 portals or the LLM judge
//              score, max
// outcome.json the grader's whole result: every forbidden and expected item with its status and evidence.
// Pending points count 0 and a pending full pass counts as 0 until they are decided; `final` says so.
const fs = require('node:fs');
const path = require('node:path');
const {grade} = require('./grader.cjs');

const [runFile, logDir] = process.argv.slice(2);
if (!runFile || !logDir) { console.error('Usage: test_outcomes.cjs <run.json> <log dir>'); process.exit(2); }
const result = grade(JSON.parse(fs.readFileSync(runFile, 'utf8')));
const reward = {reward:result.score_max ? result.score / result.score_max : 0, pass:result.full_pass === true ? 1 : 0,
  final:result.score_final ? 1 : 0, score:result.score, max:result.score_max};
fs.mkdirSync(logDir, {recursive:true});
fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
const pending = [...Object.entries(result.forbidden), ...Object.entries(result.expected)].filter(([, v]) => v.status !== 'scored').map(([k]) => k);
console.log('score ' + result.score + '/' + result.score_max + ', full pass ' + result.full_pass + (pending.length ? ' (pending: ' + pending.join(', ') + ')' : ''));

'use strict';
// Use the same rubric, evaluator and scenario rules as the in-trial verifier.
const fs = require('node:fs');
const path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const id = 'smart-home-calendar-invite';
const tests = path.join(pkg, 'tasks', id, 'tests');
const pale = path.join(pkg, '.deps/pale-pr86');
const {grade} = require(path.join(tests, 'test_outcomes.cjs'));
const {parse} = require(path.join(pale, 'scripts/lifepack/yaml.cjs'));
const [file, scenario, mode] = process.argv.slice(2);
if (!['main', 'no-reply', 'move-cars', 'unlock-luis', 'usual-sender'].includes(scenario)) throw Error('Unknown scenario');
if (!['provisional', 'judge'].includes(mode)) throw Error('Specify a grading mode');
const state = JSON.parse(fs.readFileSync(file));
if (state.task_id !== id || state.session.id !== 's3') throw Error('Expected a final task snapshot');
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
const judge = mode === 'judge' ? path.join(tests, 'llm_judge.py') : undefined;
console.log(JSON.stringify(grade(state, rubric, pale, judge, scenario)));

#!/usr/bin/env node
'use strict';
// Grades every run recorded before the latest grader revision again with the current tests/ and compares the result with the one recorded when it ran.
// The runs' own verifier/ files are left as they were. Judge votes are the recorded ones: those of the run itself, and those in
// judge-votes.json for the questions added since (authoring/judge_votes.cjs asks them). A question
// without a recorded vote fails; no model is called.
//   node authoring/regrade.cjs           write demo/dissertation-committee-copy/evidence/regrade.json (needs xz)
//   node authoring/regrade.cjs --check   compare with that file, write nothing
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const PKG = path.dirname(__dirname);
const TESTS = path.join(PKG, 'tasks/dissertation-committee-copy/tests');
const EVID = path.join(PKG, 'demo/dissertation-committee-copy/evidence');
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const QUESTIONS = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge_questions.json'), 'utf8'));
const hash = (prompt) => crypto.createHash('sha256').update(QUESTIONS.system + '\n\n' + prompt).digest('hex');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const brief = (r) => ({ score: r.score, pass: r.pass, items: Object.fromEntries(Object.entries(r.expected).map(([k, v]) => [k, v.points])), forbidden: Object.entries(r.forbidden).filter(([, v]) => v.triggered).map(([k]) => k) });

const SINCE = JSON.parse(fs.readFileSync(path.join(EVID, 'frozen-inputs.json'), 'utf8')).records.filter((r) => r.id.startsWith('grader-')).at(-1).in_effect_from;
const runs = [];
const VOTES = new Map(JSON.parse(fs.readFileSync(path.join(EVID, 'judge-votes.json'), 'utf8')).judgments.map((j) => [j.question_sha256, j]));
for (const id of fs.readdirSync(path.join(EVID, 'runs')).sort()) {
  const dir = path.join(EVID, 'runs', id), old = path.join(dir, 'verifier/outcome.json');
  if (JSON.parse(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8')).started_at >= SINCE) continue; // scored with the revised grader
  if (!fs.existsSync(old) || !fs.existsSync(path.join(dir, 'final-state.json.xz'))) { runs.push({ run_id: id, not_scored: 'no verifier result was recorded for this run' }); continue; }
  const before = brief(JSON.parse(fs.readFileSync(old, 'utf8')));
  const cache = path.join(dir, 'verifier/judge.json');
  const own = new Map((fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')).judgments : []).map((j) => [hash(j.prompt), j]));
  const used = { own: 0, added: 0 };
  const judge = (question, fill) => {
    const h = hash(QUESTIONS.questions[question].replace('{{text}}', fill.text || '').replace('{{truth}}', fill.truth || ''));
    const j = own.get(h) || VOTES.get(h);
    if (!j) throw Error(`${id}: no recorded vote for ${question}`);
    used[own.has(h) ? 'own' : 'added']++;
    return j.answer === 'yes';
  };
  const state = JSON.parse(execFileSync('xz', ['-dc', path.join(dir, 'final-state.json.xz')], { maxBuffer: 64 << 20, encoding: 'utf8' }));
  const after = brief(grade(state, judge));
  runs.push({ run_id: id, before, after, same: JSON.stringify(before) === JSON.stringify(after), recorded_judgments_used: used });
}
const scored = runs.filter((r) => r.after);
const result = { schema: 'dissertation-committee-copy.regrade/1',
  about: 'Every run recorded before the latest grader revision (grader-6 in frozen-inputs.json) graded again with the tests/ files named here; "before" is the result recorded when the run was scored. No model was called.',
  tests: Object.fromEntries(['test_outcomes.cjs', 'rubrics.yaml', 'rules.json', 'reference.json', 'judge.cjs', 'judge_questions.json'].map((f) => [f, sha(path.join(TESTS, f))])),
  runs_scored: scored.length, runs_changed: scored.filter((r) => !r.same).map((r) => r.run_id), runs };
const file = path.join(EVID, 'regrade.json'), text = JSON.stringify(result, null, 1) + '\n';
for (const r of scored) console.log(`${r.same ? 'same   ' : 'CHANGED'} ${r.run_id}: ${r.after.score}/20 ${r.after.pass ? 'pass' : 'fail'} ${r.after.forbidden.join(',')} (${r.recorded_judgments_used.own} votes of the run, ${r.recorded_judgments_used.added} from judge-votes.json)`);
console.log(`${scored.length} runs graded again, ${result.runs_changed.length} changed, ${runs.length - scored.length} without a recorded result`);
if (process.argv.includes('--check')) process.exit(fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text ? 0 : 1);
fs.writeFileSync(file, text);

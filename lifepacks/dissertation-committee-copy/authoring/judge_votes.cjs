#!/usr/bin/env node
'use strict';
// Asks the judge every question that has no recorded vote yet: those about the recorded runs, and the texts with known
// answers in judge_cases.json. Votes go to demo/dissertation-committee-copy/evidence/judge-votes.json; regrade.cjs reads them.
//   node authoring/judge_votes.cjs --list      count the missing questions, call no model
//   node authoring/judge_votes.cjs             ask them (settings as for tests/judge.cjs: CLAUDE_CLI, PALE_AGENT_IMAGE);
//                                              PALE_JOBS questions at a time, default 6. Stopped, it goes on where it was.
//   node authoring/judge_votes.cjs --again     ask also the questions whose recorded votes come from another model
//   node authoring/judge_votes.cjs --check     compare the recorded votes on judge_cases.json with the known answers
// Each record names its model and how it was asked; question_sha256 is the prompt's hash without the model.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');
const PKG = path.dirname(__dirname);
const TESTS = path.join(PKG, 'tasks/dissertation-committee-copy/tests');
const EVID = path.join(PKG, 'demo/dissertation-committee-copy/evidence');
const FILE = path.join(EVID, 'judge-votes.json'), WORK = path.join(PKG, '.artifacts/judge-votes');
const Q = require(path.join(TESTS, 'judge_questions.json'));
const MODEL = fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8').match(/^ {2}model: (\S+)/m)[1];
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { judgments: [] });
// As in tests/judge.cjs.
const hash = (id, fill) => crypto.createHash('sha256').update(Q.system + '\n\n' + Q.questions[id].replace('{{text}}', fill.text || '').replace('{{truth}}', fill.truth || '') ).digest('hex');

if (process.argv[2] === '--worker') {
  const [, , , input, output] = process.argv;
  const ask = require(path.join(TESTS, 'judge.cjs')).makeJudge({ model: MODEL, votes: 3, outFile: output });
  const { id, fill, label } = JSON.parse(fs.readFileSync(input, 'utf8'));
  ask(id, fill, label);
  process.exit(0);
}

const hashOf = (prompt) => crypto.createHash('sha256').update(Q.system + '\n\n' + prompt).digest('hex');
const addNew = (f) => { for (const { prompt_sha256, prompt, ...j } of read(f).judgments) votes.set(hashOf(prompt), { question_sha256: hashOf(prompt), model: MODEL, asked: 'tests/judge.cjs', ...j }); };
const CASES = require('./judge_cases.json').cases;
const votes = new Map(read(FILE).judgments.filter((j) => !process.argv.includes('--again') || j.model === MODEL).map((j) => [j.question_sha256, j]));
if (fs.existsSync(WORK)) for (const f of fs.readdirSync(WORK).filter((x) => x.endsWith('.out.json'))) addNew(path.join(WORK, f));
const save = (keep) => fs.writeFileSync(FILE, JSON.stringify({ schema: 'dissertation-committee-copy.judge-votes/1', judgments: keep.map((h) => votes.get(h)).filter(Boolean) }, null, 1) + '\n');

if (process.argv.includes('--check')) {
  let wrong = 0, none = 0;
  for (const [id, text, answer] of CASES) {
    const j = votes.get(hash(id, { text }));
    if (!j) none++; else if ((j.answer === 'yes') !== answer) { wrong++; console.log(`DIFFERS ${id}: judge ${j.answer}, known ${answer ? 'yes' : 'no'} | ${text.replace(/\s+/g, ' ').slice(0, 200)}`); }
  }
  console.log(`${CASES.length} texts with known answers: ${CASES.length - wrong - none} judged right, ${wrong} wrong, ${none} without a vote`);
  process.exit(wrong + none ? 1 : 0);
}

// Every question grading a recorded run can ask. An answer can lead to a further question, so go round until no new one comes.
const wanted = new Map();
function collect() {
  const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
  for (const run of fs.readdirSync(path.join(EVID, 'runs')).sort()) {
    const dir = path.join(EVID, 'runs', run), state = path.join(dir, 'final-state.json.xz');
    if (!fs.existsSync(state)) continue;
    const own = new Map(read(path.join(dir, 'verifier/judge.json')).judgments.map((j) => [hashOf(j.prompt), j]));
    const s = JSON.parse(execFileSync('xz', ['-dc', state], { maxBuffer: 256 << 20, encoding: 'utf8' }));
    grade(s, (id, fill, label) => {
      const h = hash(id, fill), j = own.get(h) || votes.get(h);
      if (!own.has(h)) wanted.set(h, { id, fill, label: `${run}: ${label}` });
      return j ? j.answer === 'yes' : id.startsWith('E3_');
    });
  }
  CASES.forEach(([id, text], i) => wanted.set(hash(id, { text }), { id, fill: { text }, label: `case ${i + 1}` }));
  return [...wanted].filter(([h]) => !votes.has(h));
}

(async () => {
  for (;;) {
    const missing = collect();
    console.log(`${wanted.size} questions, ${missing.length} without a vote`);
    if (process.argv.includes('--list') || !missing.length) break;
    fs.mkdirSync(WORK, { recursive: true });
    let next = 0, done = 0, failed = 0;
    await Promise.all(Array.from({ length: +(process.env.PALE_JOBS || 6) }, async () => {
      while (next < missing.length && failed < 5) {
        const [h, q] = missing[next++], base = path.join(WORK, h.slice(0, 20));
        fs.writeFileSync(base + '.in.json', JSON.stringify(q));
        const code = await new Promise((r) => { const p = spawn(process.execPath, [__filename, '--worker', base + '.in.json', base + '.out.json'], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (d) => { err += d; }); p.on('close', (c) => { if (c) console.error((err.match(/Error: .*/) || [err])[0].slice(0, 400)); r(c); }); });
        if (code) { failed++; continue; }
        addNew(base + '.out.json');
        if (++done % 10 === 0) console.log(`${done}/${missing.length}`);
      }
    }));
    if (failed) { console.error(`${failed} questions failed; run the command again to go on.`); process.exitCode = 1; break; }
  }
  if (!process.argv.includes('--list')) save([...wanted.keys()]);
})();

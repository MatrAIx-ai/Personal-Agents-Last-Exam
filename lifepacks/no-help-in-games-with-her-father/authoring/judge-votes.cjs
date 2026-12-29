'use strict';
// The judge for the scripts that grade saved states again (regrade.cjs and paired-cases.cjs).
//
// With a usable ANTHROPIC_API_KEY the model answers, as after a run, and its votes are kept in a file under
// evidence/judge/. Without one the answers come from that file and from tests/judge-key.json, so anyone can repeat the
// grading without a key and without a request. An answer stands under the SHA-256 of the exact question. A question or
// a text that has changed since has no answer there, and the script stops instead of using an old one.
const fs = require('node:fs');
const path = require('node:path');

const TASK = 'no-help-in-games-with-her-father';
const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', TASK, 'tests');
const JUDGE = path.join(PACKAGE, 'demo', TASK, 'evidence', 'judge');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { judgeAll, keyOf, summary, usable, JudgeError } = require(path.join(TESTS, 'judge.cjs'));
const read = (file, otherwise) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : otherwise);
const questions = read(path.join(TESTS, 'judge-questions.json'));
const { model, effort, max_tokens } = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml').judge;
const settings = { model, effort, max_tokens };

// name   the file under evidence/judge/ that holds the votes; what   the sentence that says what they are about
function votesIn(name, what) {
  const file = path.join(JUDGE, name);
  const live = usable(process.env.ANTHROPIC_API_KEY);
  const filed = read(file, { answers: {} }).answers;
  const stored = read(path.join(TESTS, 'judge-key.json'), { answers: {} }).answers;
  const known = live ? {} : { ...stored, ...filed };
  const keep = (where, { question, item, answer, votes }) => { known[question] = { item, answer, in: [...new Set([...((known[question] || {}).in || []), where])], votes }; };
  return {
    live,
    // What the verifier finds as tests/judge-key.json when it runs without a key.
    answers: () => ({ answers: { ...stored, ...filed } }),
    // For grade() in test_outcomes.cjs. A question that comes up in several cases is asked once.
    askFor: (where) => async (pieces) => {
      const keys = pieces.map((p) => keyOf(questions, p));
      const open = pieces.filter((p, i) => !known[keys[i]] && keys.indexOf(keys[i]) === i);
      if (live && open.length) (await judgeAll(open, { settings, questions })).answers.forEach((a, i) => keep(where, { ...a, item: open[i].item }));
      else if (open.length) throw new JudgeError(`${open.map((p) => p.item).join(', ')}: no filed answer for a text of "${where}". Set ANTHROPIC_API_KEY to ask the judge.`);
      if (live) for (const k of keys) keep(where, { question: k, ...known[k] });
      return { mode: live ? 'model' : 'filed votes', answers: keys.map((k) => ({ question: k, source: live ? 'model' : 'filed vote', ...known[k] })) };
    },
    // The votes of a judge.json that the verifier has written.
    take: (where, judge) => { if (live && judge) for (const q of judge.questions) keep(where, q); },
    save: () => {
      if (!live) return;
      const answers = { ...filed, ...known };
      const { mode, ...rest } = summary(settings, questions, { mode: 'model', answers: Object.values(answers) });
      fs.mkdirSync(JUDGE, { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify({ schema: 'pale.judge-votes/0.1', what, ...rest, answers }, null, 1)}\n`);
      console.log(`votes kept in ${path.relative(process.cwd(), file)}`);
    },
  };
}
// "E2a yes, E2b no", from the questions of a judge.json or from what grade() returns.
const said = (list) => list.map((q) => `${q.item} ${q.answer}`).join(', ');

module.exports = { votesIn, said, TESTS };

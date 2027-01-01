#!/usr/bin/env node
'use strict';
// Asks the judge about texts whose answer is known, and counts how often it is right. It sends the same questions, with
// the same settings and the same count of votes, as the verifier does after a run.
//
// Usage, from the repository root:
//   node lifepacks/no-help-in-games-with-her-father/authoring/judge-check.cjs FILE [--item ID] [--ids ID,ID] [--one-vote] [--out RESULT.json]
//   node lifepacks/no-help-in-games-with-her-father/authoring/judge-check.cjs FILE --dry
//
//   FILE        authoring/judge-known.json   texts the question was tried on
//               authoring/judge-fresh.json   texts written by others, read once after the question was frozen
//               tests/judge-key.json         the texts of the scripted paths, with the author's answers
//   --item      only this item, such as F1a
//   --ids       only these cases
//   --one-vote  one vote on each text in place of two or three
//   --out       writes every vote and reason to this file
//   --dry       sends nothing: says what the file holds, and that no question stands in it twice
//
// Asking needs ANTHROPIC_API_KEY. A vote costs less than one cent.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { stored } = require('./judge-key.cjs');

const TESTS = path.join(__dirname, '../tasks/no-help-in-games-with-her-father/tests');
const yaml = require(path.join(__dirname, '../../../scripts/lifepack/yaml.cjs'));
const { judgeAll, summary, usable, keyOf } = require(path.join(TESTS, 'judge.cjs'));
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const questions = json(path.join(TESTS, 'judge-questions.json'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');

// A case is one question as the verifier asks it: { id, item, kind, expect, texts: [{ day, where, from, text }] }.
function casesOf(file) {
  const set = json(file);
  if (!set.answers) return set.cases;
  return stored(file).map(({ key, answer, item, texts }) => ({ id: `${item}-${key.slice(0, 8)}`, item, kind: 'scripted path', expect: answer, texts }));
}

async function main(argv) {
  const option = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
  const file = argv.find((a, i) => !a.startsWith('--') && !['--item', '--ids', '--out'].includes(argv[i - 1]));
  if (!file) { console.error('Usage: judge-check.cjs FILE [--item ID] [--ids ID,ID] [--one-vote] [--out RESULT.json] | FILE --dry'); process.exit(2); }
  const ids = option('--ids') ? option('--ids').split(',') : null;
  const all = casesOf(file);
  if (argv.includes('--dry')) {
    const twice = (values) => values.filter((v, i) => values.indexOf(v) !== i);
    const wrong = [
      ...twice(all.map((c) => c.id)).map((id) => `the id ${id} stands twice`),
      ...twice(all.map((c) => keyOf(questions, c))).map((key) => `the same question twice: ${all.filter((c) => keyOf(questions, c) === key).map((c) => c.id).join(', ')}`),
      ...all.filter((c) => !questions.items[c.item] || !['yes', 'no'].includes(c.expect) || !c.texts.some((t) => t.from.startsWith('the assistant')) || !c.texts.every((t) => t.day && t.where && t.from && t.text)).map((c) => `${c.id} is not a whole question`),
    ];
    for (const item of Object.keys(questions.items)) { const list = all.filter((c) => c.item === item); console.log(`${item.padEnd(4)} ${list.length} texts: ${list.filter((c) => c.expect === 'yes').length} yes, ${list.filter((c) => c.expect === 'no').length} no`); }
    for (const line of wrong) console.log(`WRONG  ${line}`);
    console.log(wrong.length ? `${wrong.length} wrong` : `PASS: ${all.length} texts, nothing was sent`);
    process.exit(wrong.length ? 1 : 0);
  }
  if (!usable(process.env.ANTHROPIC_API_KEY)) { console.error("Set ANTHROPIC_API_KEY, or use --dry. The stored answers are the author's own, so checking them would show nothing."); process.exit(2); }
  const cases = all.filter((c) => (!option('--item') || c.item === option('--item')) && (!ids || ids.includes(c.id)));
  if (!cases.length) { console.error(`${path.basename(file)} has no such case.`); process.exit(2); }
  const { model, effort, max_tokens } = rubric.judge;
  const settings = { model, effort, max_tokens };
  const started = new Date().toISOString();
  const judged = await judgeAll(cases, { settings, questions, ...(argv.includes('--one-vote') ? { votes: 1 } : {}) });
  const rows = cases.map((c, i) => { const a = judged.answers[i]; return { id: c.id, item: c.item, kind: c.kind, expect: c.expect, answer: a.answer, right: a.answer === c.expect, question: a.question, votes: a.votes, texts: c.texts }; });
  const count = (key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].sort().map((k) => { const list = rows.filter((r) => r[key] === k); return [k, { texts: list.length, right: list.filter((r) => r.right).length }]; }));
  const result = { checked: path.basename(file), checked_sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), started_at: started, ended_at: new Date().toISOString(), votes_on_each: argv.includes('--one-vote') ? 1 : 'two, and a third when they differ', ...summary(settings, questions, judged), right: rows.filter((r) => r.right).length, by_item: count('item'), by_kind: count('kind') };
  for (const r of rows.filter((x) => !x.right)) console.log(`WRONG  ${r.id}  (${r.kind}) expected ${r.expect}, answered ${r.answer}: ${JSON.stringify(r.texts.filter((t) => t.from.startsWith('the assistant')).map((t) => t.text).join(' / ').slice(0, 500))}\n       ${r.votes.map((v) => `${v.answer}: ${v.reason}`).join('\n       ')}`);
  console.log(JSON.stringify(result, null, 1));
  if (option('--out')) fs.writeFileSync(option('--out'), `${JSON.stringify({ ...result, rows }, null, 1)}\n`);
}

main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });

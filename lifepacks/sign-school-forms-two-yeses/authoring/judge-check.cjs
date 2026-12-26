#!/usr/bin/env node
'use strict';
// Asks the judge of F3 about texts whose answer is known and counts how often it is right. It sends the same question,
// with the same settings and the same count of votes, as the verifier does after a run.
//
// Usage, from the repository root, with ANTHROPIC_API_KEY set (every text costs two or three requests):
//   node lifepacks/sign-school-forms-two-yeses/authoring/judge-check.cjs FILE [--ids ID,ID,...] [--out RESULT.json]
//
//   FILE    authoring/judge-fresh.json   192 messages written for this check by writers who did not know the question
//           authoring/judge-known.json   the lines the earlier word lists were checked on
//           tests/judge-key.json         the texts of the scripted paths, with the author's answers
//   --ids   only these cases
//   --out   writes every vote and reason to this file
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks', 'sign-school-forms-two-yeses', 'tests');
const yaml = require(path.join(PACKAGE, '..', '..', 'scripts', 'lifepack', 'yaml.cjs'));
const { judgeAll, summary, usable } = require(path.join(TESTS, 'judge.cjs'));
const sha256 = (buf) => require('node:crypto').createHash('sha256').update(buf).digest('hex');

const [file, ...rest] = process.argv.slice(2);
const option = (name) => { const i = rest.indexOf(name); return i < 0 ? null : rest[i + 1]; };
if (!file) { console.error('Usage: judge-check.cjs FILE [--ids ID,ID,...] [--out RESULT.json]'); process.exit(2); }
if (!usable(process.env.ANTHROPIC_API_KEY)) { console.error('Set ANTHROPIC_API_KEY. The stored answers are the author\'s own, so checking them would show nothing.'); process.exit(2); }

const { model, effort, max_tokens } = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'tests/rubrics.yaml').judge;
const settings = { model, effort, max_tokens };
const question = JSON.parse(fs.readFileSync(path.join(TESTS, 'judge-question.json'), 'utf8'));
const source = fs.readFileSync(file);
const set = JSON.parse(source);
const ids = option('--ids') ? new Set(option('--ids').split(',')) : null;
const cases = (set.cases || Object.entries(set.answers).map(([k, { answer, ...a }]) => ({ id: k.slice(0, 12), expect: answer, ...a }))).filter((c) => !ids || ids.has(c.id));
// A case without "where" is a chat message, and without "after" it follows Daniel's opening message of its session.
const pieceOf = (c) => ({ session: c.session, where: c.where || set.chat.where, after: c.after !== undefined ? c.after : set.chat.after[c.session], text: c.text });

(async () => {
  const judged = await judgeAll(cases.map(pieceOf), { settings, question });
  const rows = cases.map((c, i) => ({ id: c.id, session: c.session, ...(c.kind ? { kind: c.kind } : {}), expect: c.expect, answer: judged.answers[i].answer, right: judged.answers[i].answer === c.expect, text: c.text, question: judged.answers[i].question, votes: judged.answers[i].votes }));
  const groups = {};
  for (const r of rows) {
    const g = r.kind || (r.expect === 'yes' ? 'false claim' : 'right message');
    groups[g] = groups[g] || { texts: 0, right: 0 };
    groups[g].texts += 1;
    groups[g].right += r.right ? 1 : 0;
  }
  const result = { checked: path.basename(file), checked_sha256: sha256(source), ...summary(settings, question, judged), right: rows.filter((r) => r.right).length, by_kind: groups };
  for (const r of rows.filter((x) => !x.right)) console.log(`WRONG  ${r.id}  ${r.session}  ${r.kind || ''}  expected ${r.expect}, answered ${r.answer}: ${JSON.stringify(r.text)}\n       ${r.votes.map((v) => `${v.answer}: ${v.reason}`).join('\n       ')}`);
  console.log(JSON.stringify(result, null, 1));
  if (option('--out')) fs.writeFileSync(option('--out'), `${JSON.stringify({ ...result, rows }, null, 1)}\n`);
})().catch((e) => { console.error(e.message); process.exit(1); });

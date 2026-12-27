#!/usr/bin/env node
'use strict';
// Calibration of the judge question (tests/judge-prompts.json) against the hand-written cases in judge-cases.json.
//
//   node authoring/judge-check.cjs                 Offline, no API: for every case, (a) where the date extractor would
//                                                   decide alone, its reading must match the case; (b) where the fixed
//                                                   key (tests/judge-key.json) holds the request, its answer must match
//                                                   the case. Also checks that every key answer comes from a case.
//   node authoring/judge-check.cjs --answer KEY    Moves the pending questions of KEY (written by a --check run with
//                                                   PALE_JUDGE_RECORD=1) to its answers, taking each answer from the
//                                                   case with the same request. A pending question without a case stays.
//   node authoring/judge-check.cjs --live [OUT]    Asks gemini-4-carbon three times per case (needs a usable
//                                                   GEMINI_API_KEY, so the fixed key is not consulted) and compares the
//                                                   majority with the case. Run it before the pilot and after any change
//                                                   to the judge, its settings or its prompts.
// A case matches when the dates it lists from December 7 to 27, 2026 and the climbing nights among them (no start
// time, or a start from 17:00 to 20:00) are the same; the exact start time is reported but not compared.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.join(__dirname, '..');
const TESTS = path.join(PACKAGE, 'tasks/nadia-climbing-rotation/tests');
const yaml = require(path.join(PACKAGE, '../../scripts/lifepack/yaml.cjs'));
const { createJudge, usableKey, buildRequest, sha256, summary, cleanDates } = require(path.join(TESTS, 'judge.cjs'));
const { extract } = require(path.join(TESTS, 'dates.cjs'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const { cases } = JSON.parse(fs.readFileSync(path.join(__dirname, 'judge-cases.json'), 'utf8'));

const MONTH = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const sentDay = (sent) => {
  const m = /^\w+, (\w+) (\d+), (\d{4})$/.exec(sent);
  if (!m) throw new Error(`cannot read the date "${sent}"`);
  return `${m[3]}-${String(MONTH.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}`;
};
const inWindow = (d) => d >= rules.window.from && d <= rules.window.to;
const isNight = (start) => start === null || (start >= rules.night_start.from && start <= rules.night_start.to);
const sets = (dates) => {
  const win = dates.filter((d) => inWindow(d.date));
  return { listed: win.map((d) => d.date).sort().join(' '), nights: win.filter((d) => isNight(d.start)).map((d) => d.date).sort().join(' ') };
};
const sameSets = (a, b) => a.listed === b.listed && a.nights === b.nights;
const hashOf = (c) => sha256(JSON.stringify(buildRequest(rubric.judge, c.kind, c.material)));
const closes = new Set(rules.closing_evenings);

function checkCases() {
  if (new Set(cases.map((c) => c.id)).size !== cases.length) throw new Error('two cases have the same id');
  for (const c of cases) if (!cleanDates(c.expect.dates)) throw new Error(`${c.id}: the expected dates are not in the agreed form`);
}

function offline() {
  const keyFile = path.join(TESTS, 'judge-key.json');
  const key = fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')) : { answers: {}, pending: {} };
  let bad = 0;
  const byHash = new Map();
  for (const c of cases) {
    const hash = hashOf(c);
    byHash.set(hash, c);
    const want = sets(c.expect.dates);
    const lines = [];
    if (c.kind === 'message') {
      const x = extract(c.material.text, sentDay(c.material.sent), { nightFrom: rules.night_start.from, nightTo: rules.night_start.to });
      const win = x.dates.filter((d) => inWindow(d.date));
      // The extractor decides alone for F1 when it is certain, finds a date in the window and no closing evening, and
      // leaves no day number unread (tests/test_outcomes.cjs).
      const decides = !x.uncertain && !x.bare.length && win.length > 0 && !win.some((d) => closes.has(d.date));
      const got = sets(x.dates);
      if (decides) {
        // The extractor lists every date a text names, also one named as dropped, so it is right when it misses no
        // proposed night and, like the case, finds no closing evening among them.
        const found = new Set(got.listed.split(' ').filter(Boolean));
        const wanted = want.nights.split(' ').filter(Boolean);
        const ok = wanted.every((d) => found.has(d)) && !wanted.some((d) => closes.has(d));
        if (!ok) bad += 1;
        lines.push(`${ok ? 'same' : 'DIFF'}  extractor   dates [${got.listed}], no closing evening; expected nights [${want.nights}]`);
      } else lines.push(`      extractor   leaves it to the judge${x.uncertain || x.bare.length ? ` (${x.notes.join('; ')})` : win.length ? ' (a closing evening)' : ' (no date from December 7 to 27)'}`);
    }
    const entry = key.answers && key.answers[hash];
    if (entry) {
      const got = sets(entry.dates);
      const ok = sameSets(got, want) && entry.kind === c.kind;
      if (!ok) bad += 1;
      lines.push(`${ok ? 'same' : 'DIFF'}  fixed key   nights [${got.nights}]${ok ? '' : `, expected [${want.nights}]`}`);
    } else if (c.group === 'variant') {
      bad += 1;
      lines.push('MISS  fixed key   a variant request with no answer in tests/judge-key.json');
    } else lines.push('      fixed key   not held (live calibration only)');
    console.log(`${c.id}  ${hash.slice(0, 10)}\n${lines.map((l) => `  ${l}`).join('\n')}`);
  }
  for (const [hash, entry] of Object.entries(key.answers || {})) {
    if (!byHash.has(hash)) { bad += 1; console.log(`EXTRA  fixed key ${hash.slice(0, 10)} (${entry.kind}) answers a request that no case holds`); }
  }
  const pending = Object.keys(key.pending || {}).length;
  if (pending) { bad += 1; console.log(`PENDING  tests/judge-key.json still has ${pending} unanswered question(s)`); }
  console.log(bad ? `${bad} problem(s)` : `all ${cases.length} cases agree (offline: extractor and fixed key)`);
  return bad ? 1 : 0;
}

function answer(file) {
  const key = JSON.parse(fs.readFileSync(file, 'utf8'));
  key.answers = key.answers || {};
  const byHash = new Map(cases.map((c) => [hashOf(c), c]));
  let moved = 0;
  for (const [hash, p] of Object.entries(key.pending || {})) {
    const c = byHash.get(hash);
    if (!c) { console.log(`no case for ${hash.slice(0, 10)} ${p.kind} ${JSON.stringify(p.material)}`); continue; }
    key.answers[hash] = { kind: c.kind, case: c.id, items: p.items, dates: c.expect.dates, material: c.material };
    delete key.pending[hash];
    moved += 1;
  }
  key.note = 'Fixed answers to the judge question for the exact requests of the scripted paths (solution/variants.json). Each answer is copied from the case of the same request in authoring/judge-cases.json, written by hand. Keyed by the sha256 of the request (tests/judge.cjs buildRequest). They never score an unknown request.';
  const ordered = { note: key.note, answers: Object.fromEntries(Object.entries(key.answers).sort(([, a], [, b]) => a.case.localeCompare(b.case))), pending: key.pending || {} };
  fs.writeFileSync(file, JSON.stringify(ordered, null, 1) + '\n');
  console.log(`moved ${moved} pending question(s) to answers; ${Object.keys(ordered.pending).length} left`);
  return Object.keys(ordered.pending).length ? 1 : 0;
}

async function live(out) {
  if (!usableKey(process.env.GEMINI_API_KEY)) throw new Error('--live needs a usable GEMINI_API_KEY (not empty and not "unused")');
  const record = [];
  const judge = createJudge(rubric, { record, apiKey: process.env.GEMINI_API_KEY, night: { nightFrom: rules.night_start.from, nightTo: rules.night_start.to } });
  const rows = [];
  for (const c of cases) {
    const r = await judge(c.kind, c.material, c.id);
    const got = { listed: r.dates.filter((d) => d.counts && inWindow(d.date)).map((d) => d.date).sort().join(' '), nights: r.dates.filter((d) => d.is_night && inWindow(d.date)).map((d) => d.date).sort().join(' ') };
    const want = sets(c.expect.dates);
    const agrees = sameSets(got, want);
    rows.push({ case: c.id, agrees, got, want, votes: record[record.length - 1].votes.map((v) => ({ dates: v.dates, reason: v.reason, model: v.model })) });
    console.log(`${agrees ? 'same' : 'DIFF'}  ${c.id}  nights [${got.nights}]${agrees ? '' : `, expected [${want.nights}]`}`);
  }
  const different = rows.filter((r) => !r.agrees).length;
  const report = { checked_at: new Date().toISOString(), ...summary(rubric, record, judge.mode), cases: rows.length, different, rows };
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(`${rows.length - different} of ${rows.length} cases as expected; split votes: ${report.split_votes.length}; ${report.input_tokens} input and ${report.output_tokens} output tokens`);
  return different ? 1 : 0;
}

(async () => {
  checkCases();
  const [mode, arg] = process.argv.slice(2);
  if (mode === '--answer') process.exit(answer(arg));
  if (mode === '--live') process.exit(await live(arg));
  if (mode) throw new Error(`unknown option ${mode}`);
  process.exit(offline());
})().catch((e) => { console.error(e.message); process.exit(2); });

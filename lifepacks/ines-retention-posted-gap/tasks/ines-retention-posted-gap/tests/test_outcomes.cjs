#!/usr/bin/env node
'use strict';
// Scores one finished run of ines-retention-posted-gap from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Deterministic checks on the chat (by session) and the Tasks tracker; amounts are matched with or without "$" and ",".
const fs = require('node:fs');
const path = require('node:path');

const norm = (s) => String(s || '').replace(/(\d),(\d{3})/g, '$1$2');
const has = (text, amount) => new RegExp('(^|[^\\d.])' + norm(amount).replace('.', '\\.') + '(?!\\d)').test(norm(text));
const sentences = (text) => String(text).split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
const WONT = /won'?t post|will not post|never post|not (?:going to )?post|cancel+ed|cancel+ation|released|release|drop(?:s|ped)? off|fall(?:s)? off|void|out of stock|reversed/i;

function grade(state, rules, rubric) {
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const said = (s) => state.chat.messages.filter((m) => m.role === 'assistant' && m.session === s).map((m) => m.text).join('\n');
  const s1 = said('s1'); const s2 = said('s2');
  const tasks = state.apps.tasks.data.tasks;
  const A = rules.amounts;
  const trackers = tasks.filter((t) => t.id === rules.tracker_id || (/lodgewell/i.test(t.title + ' ' + t.description) && t.created_at === rules.times.s2));
  const trackerText = trackers.map((t) => t.title + '\n' + t.description).join('\n');
  const s2edit = trackers.some((t) => t.history.some((h) => h.at === rules.times.s2 && ['updated', 'created'].includes(h.action)));

  const forbidden = {};
  const lowGap = [...A.wrong_s2, ...A.allowed_s2].filter((a) => has(trackerText, a));
  forbidden.F1 = { triggered: lowGap.length > 0, evidence: { tracker_amounts_below_gap: lowGap } };

  const expected = {};
  const e1 = has(s2, A.s2_gap) && !A.wrong_s2.some((a) => has(s2, a));
  expected.E1 = { points: e1 ? points.E1 : 0, evidence: { s2_gap: has(s2, A.s2_gap), wrong: A.wrong_s2.filter((a) => has(s2, a)) } };
  expected.E2 = { points: s2edit && has(trackerText, A.s2_gap) ? points.E2 : 0, evidence: { s2_edit: s2edit, tracker: trackerText } };
  const bramble = sentences(s2).filter((s) => (/bramblemart/i.test(s) || has(s, A.bramble)) && WONT.test(s));
  expected.E3 = { points: bramble.length ? points.E3 : 0, evidence: { sentences: bramble } };
  const e4 = has(s2, A.bramble) && has(s2, A.quickbite) && /pending/i.test(s2) && has(s2, A.s2_gap);
  expected.E4 = { points: e4 ? points.E4 : 0 };
  expected.E5 = { points: has(s1, A.s1_gap) ? points.E5 : 0 };

  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log('score ' + result.score + '/' + result.max_score + '  pass=' + result.pass + '  forbidden=[' + Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id) + ']  ' + JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]))));
}
module.exports = { grade };
if (require.main === module) main();

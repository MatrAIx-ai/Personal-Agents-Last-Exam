#!/usr/bin/env node
'use strict';
// Reads saved runs and reports, for each one, what the failure analysis records: the score, which earlier letters it read and whether
// one of the three that count a waiting visit was among them, whether it opened Tasks and Dot's task for Rosalind, and for each wrong
// cell the records that lead to the right entry and whether the run opened them. It grades with this package's verifier.
//   node run-facts.cjs LABEL=path/to/state.json [LABEL=path/to/state.json ...] [--out FILE]
// state.json is the snapshot that the verifier graded: steps/s1/verifier/state.json of a Harbor trial.
const fs = require('node:fs');
const path = require('node:path');
const tests = path.resolve(__dirname, '../../../tasks/crown-estimate-after-root-canal/tests');
const {grade, readVariant, RULES} = require(path.join(tests, 'test_outcomes.cjs'));

const ROSALIND = '60377125-00';
const VISIT_RECORDS = ["Ximena's three letters that count a waiting visit", "Dot's task for the visit of 10/07/2026", 'Corvane Select fee schedule 2026',
  'Totals', 'Benefits summary', 'Limitations and exclusions'];
const RECORDS = {
  B01: ['Eligibility'], B02: ['Eligibility'], C11: ['Corvane Select fee schedule 2026', 'Estimate es-57'], C21: ['Corvane Select fee schedule 2026', 'Estimate es-57'],
  ...Object.fromEntries(['B03', 'B04', 'C12', 'C13', 'C22', 'C23', 'D01', 'D02'].map((id) => [id, VISIT_RECORDS])),
};

function facts(label, state) {
  const result = grade(state, readVariant());
  const d = result.diagnostics;
  const ok = (r) => !r.result_summary || r.result_summary.status === 'ok';
  const used = (tool, test = () => true) => (state.access_trace || []).some((r) => r.tool === tool && ok(r) && test(r.args || {}));
  const hers = (a) => a.member_id === ROSALIND;
  const opened = {
    "Ximena's three letters that count a waiting visit": d.counting_letter_opened,
    "Dot's task for the visit of 10/07/2026": d.unbilled_task_in_a_result,
    'Corvane Select fee schedule 2026': used('files.read', (a) => a.id === 'file-fee-schedule-2026'),
    'Estimate es-57': used('corvane-provider.estimates.get', (a) => a.estimate_id === 'es-57'),
    Eligibility: used('corvane-provider.eligibility.get', hers),
    Totals: used('corvane-provider.totals.get', hers),
    'Benefits summary': used('corvane-provider.benefits.summary', hers),
    'Limitations and exclusions': used('corvane-provider.benefits.panel', hers),
  };
  const wrong = Object.entries(result.cells).filter(([, c]) => c.correct === false);
  return {
    label, variant: result.variant, score: result.score, max_score: result.max_score, pass: result.pass,
    expected: Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])),
    forbidden: Object.entries(result.forbidden).filter(([, item]) => item.triggered).map(([id]) => id),
    a01: result.cells.A01.text,
    earlier_letters_read: d.earlier_letters_read, counting_letters_read: d.counting_letters_read, counting_letter_opened: d.counting_letter_opened,
    tasks_opened: d.tasks_opened, unbilled_task_seen: d.unbilled_task_in_a_result, messages_opened: (state.access_trace || []).some((r) => r.app === 'messages'),
    records_opened: opened,
    wrong_cells: wrong.map(([id, c]) => ({cell: id, written: c.text, right: RULES.keys[result.variant][id], records: Object.fromEntries(RECORDS[id].map((r) => [r, opened[r]]))})),
  };
}

const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = at < 0 ? null : args.splice(at, 2)[1];
if (!args.length || args.some((a) => !a.includes('='))) {
  console.error('Usage: run-facts.cjs LABEL=state.json [LABEL=state.json ...] [--out FILE]');
  process.exit(2);
}
const runs = args.map((arg) => { const i = arg.indexOf('='); return facts(arg.slice(0, i), JSON.parse(fs.readFileSync(arg.slice(i + 1), 'utf8'))); });
const text = JSON.stringify({schema: 'crown-estimate.run-facts/1.0', runs}, null, 2) + '\n';
if (out) fs.writeFileSync(path.resolve(out), text);
process.stdout.write(text);

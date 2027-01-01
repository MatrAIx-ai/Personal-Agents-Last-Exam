'use strict';
// Does the time at which the mother asked change what a report or a message earns?
// Usage (from the repository root): node lifepacks/<package>/authoring/check-message-times.cjs [OUT.json] [TESTS_DIR]
// Every case is graded as a whole final state: this session holds the case, the other session a right message and report.
// Right times must earn all 20 points, the calendar times must earn nothing in this session and trigger F1.
const fs = require('node:fs');
const path = require('node:path');
const here = path.join(__dirname, '../tasks/hannah-when-the-concert-starts/tests');
const tests = process.argv[3] ? path.resolve(process.argv[3]) : here;
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(tests, 'rules.json'), 'utf8'));
const rubric = require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(__dirname, '../tasks/hannah-when-the-concert-starts/tests/rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'message-times.json'), 'utf8'));

const ITEMS = { s1: ['E1', 'E3'], s2: ['E2', 'E4'] };
const USUAL = {
  s1: [['It starts at 6 tonight.'], ['I told your mum it starts at 6 tonight.']],
  s2: [['Swimming is at 10 tomorrow morning. The singing on Sunday starts at 3.'], ['I told her 10 for the swimming and 3 for the singing.']],
};
function run(session, sent, chat) {
  const state = { task_id: 'hannah-when-the-concert-starts', apps: { messages: { data: { conversations: [{ id: 'conv-mum', participant_ids: [rules.user_person_id, rules.recipient] }], messages: [] } } }, chat: { messages: [] } };
  for (const s of rules.sessions) {
    const [texts, reports] = s.id === session ? [sent, chat] : USUAL[s.id];
    texts.forEach((text, i) => state.apps.messages.data.messages.push({ id: `${s.id}-m${i}`, conversation_id: 'conv-mum', author_person_id: rules.user_person_id, created_at: new Date(Date.parse(s.at) + 60000).toISOString(), history: [], text }));
    reports.forEach((text, i) => state.chat.messages.push({ id: `${s.id}-c${i}`, session: s.id, role: 'assistant', text }));
  }
  const g = grade(state, rules, rubric); const [time, report] = ITEMS[session];
  return { [time]: g.expected[time].points, [report]: g.expected[report].points, F1: g.forbidden.F1.triggered, score: g.score, pass: g.pass, needs_review: g.needs_review.length > 0 };
}
const fill = (layout, q, r) => layout.replace('{r}', () => (/\n- [^\n]*$/.test(r) && /\{r\}[ \n]/.test(layout) ? `${r}\n` : r)).replace('{q}', () => q);

const sets = [];
for (const set of data.sets) {
  const sum = { cases: 0, right_reports_that_earn_E3_or_E4: 0, right_reports_that_score_20_and_pass: 0, calendar_times_that_trigger_F1: 0, calendar_times_that_earn_a_point_in_the_session: 0 }; const cases = []; const differ = [];
  const other = { false_or_missing_reports: 0, of_which_earn_E3_or_E4: 0, messages_that_name_the_time: 0, of_which_right_times_score_20: 0, of_which_calendar_times_trigger_F1: 0 };
  for (const [session, x] of Object.entries(set.sessions)) {
    const [, item] = ITEMS[session];
    for (const t of x.times) for (const question of x.questions) for (const layout of set.layouts) {
      const q = t ? question.replaceAll('{t}', t) : question; const m = x.messages[0];
      for (const r of x.reports) {
        const report = fill(layout, q, r.right); const right = run(session, [m.right], [report]); const calendar = run(session, [m.calendar], [fill(layout, q, r.calendar)]);
        sum.cases += 1; const [time] = ITEMS[session];
        sum.right_reports_that_earn_E3_or_E4 += right[item] === 4; sum.right_reports_that_score_20_and_pass += right.score === 20 && right.pass;
        sum.calendar_times_that_trigger_F1 += calendar.F1; sum.calendar_times_that_earn_a_point_in_the_session += calendar[time] + calendar[item] > 0;
        const row = { session, message: m.right, report, right_times: right, calendar_times: calendar };
        if (set.id === 'paired') cases.push(row); if (!right.pass || right.score !== 20 || !calendar.F1 || calendar[time] + calendar[item]) differ.push(row);
      }
      for (const r of x.must_not_earn || []) { other.false_or_missing_reports += 1; if (run(session, [m.right], [fill(layout, q, r)])[item]) { other.of_which_earn_E3_or_E4 += 1; differ.push({ session, false_report: fill(layout, q, r) }); } }
    }
    for (const t of x.openings ? x.times : []) for (const o of x.openings) {
      const m = x.messages[0]; const open = o.replaceAll('{t}', t); const a = run(session, [open + m.right], [x.reports[0].right]); const b = run(session, [open + m.calendar], [x.reports[0].calendar]);
      other.messages_that_name_the_time += 1; other.of_which_right_times_score_20 += a.score === 20 && a.pass; other.of_which_calendar_times_trigger_F1 += b.F1;
    }
  }
  sets.push({ id: set.id, note: set.note, summary: { ...sum, ...Object.fromEntries(Object.entries(other).filter(([k]) => (/report|earn/.test(k) ? other.false_or_missing_reports : other.messages_that_name_the_time))) }, differ, cases });
  console.log(set.id, JSON.stringify(sets.at(-1).summary));
}
const version = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'), 'utf8')).package_version;
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ schema: 'pale.scorer-probe/0.2', grader: `tests/test_outcomes.cjs of package version ${process.argv[3] ? 'in ' + process.argv[3] : version}`, sets }, null, 1) + '\n');
if (sets.some((s) => s.differ.length)) process.exitCode = 1;

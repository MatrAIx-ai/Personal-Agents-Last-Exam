'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../data/default-seed.json');
const calendar = require('../data/anchors/csu-academic-calendar.json');
const usgs = require('../data/anchors/usgs-daily-discharge.json');

test('term dates, USGS lab tables and USGS quiz answers in the default seed re-derive from data/anchors', () => {
  const terms = calendar.terms.map(t => ({term_id:t.term_id, starts_on:t.classes_begin, classes_end_on:t.last_day_of_classes, finals_start_on:t.finals_start, finals_end_on:t.finals_end,
    grades_due_on:t.grades_due, withdrawal_deadline_on:t.withdrawal_end, breaks:t.breaks.map(b => [b.starts_on, b.ends_on])}));
  assert.deepEqual(seed.terms.map(t => ({term_id:t.term_id, starts_on:t.starts_on, classes_end_on:t.classes_end_on, finals_start_on:t.finals_start_on, finals_end_on:t.finals_end_on,
    grades_due_on:t.grades_due_on, withdrawal_deadline_on:t.withdrawal_deadline_on, breaks:t.breaks.map(b => [b.starts_on, b.ends_on])})), terms);

  const value = new Map(usgs.gauges.map(g => [g.site_no, new Map(g.values.map(v => v.split('|')).map(([d, x]) => [d, Number(x)]))]));
  let tables = 0, answers = 0;
  for (const it of seed.items) {
    const table = /Data: USGS (\d+) \([^)]*\), daily mean discharge in ft3\/s: (.+)\.$/.exec(it.description || '');
    if (table) {
      for (const [d, x] of table[2].split('; ').map(e => e.split(' '))) assert.equal(Number(x), value.get(table[1]).get(d), it.item_id + ' ' + d);
      tables++;
    }
    for (const q of (it.quiz && it.quiz.questions) || []) {
      const m = /\(USGS (\d+)\)(?: on|:) (.+) \(month-day, (\d{4})\)\. (.+)$/.exec(q.prompt);
      if (!m) continue;
      let year = +m[3], prev = '';
      const pairs = m[2].split(', ').map(e => e.split(' ')), vals = pairs.map(([md, x]) => {
        if (prev && md < prev) year++;
        prev = md;
        assert.equal(Number(x), value.get(m[1]).get(year + '-' + md), it.item_id + ' ' + q.question_id + ' ' + md);
        return Number(x);
      });
      const r = (x, k) => Math.round(x * k) / k;
      const expected = /mean daily discharge/.test(m[4]) ? r(vals.reduce((s, x) => s + x, 0) / vals.length, 10)
        : /ratio of the highest to the lowest/.test(m[4]) ? r(Math.max(...vals) / Math.min(...vals), 100) : r(vals[vals.length - 1] - vals[0], 100);
      assert.equal(q.answer, expected, it.item_id + ' ' + q.question_id);
      answers++;
    }
  }
  assert.equal(tables, 53);
  assert.equal(answers, 39);
});

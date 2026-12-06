#!/usr/bin/env node
'use strict';
// Measures generator patterns in a Bellnote fixture: exact-minute timestamps, clock times repeated
// across a record family, fixed intervals (whole days at the same time of day), arithmetic runs of
// times, reused free texts and round or few-valued amounts. Node built-ins only, deterministic.
//   node scripts/pattern-audit.cjs [FIXTURE]          print the measurements as JSON
//   node scripts/pattern-audit.cjs --check [FIXTURE]  also fail when a measurement passes its limit
// Deadlines (a form's due time) and the clock are left out: a school sets them on the hour on purpose.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/;
const DEADLINES = new Set(['due_at']);
const FAMILIES = ['pickup_people', 'restrictions', 'dismissal_changes', 'attendance', 'absence_reports', 'forms', 'form_responses', 'lunch_transactions', 'payments', 'notifications'];
// Batch jobs the district runs at a set time (the year-end rollover and opening balance) are kept apart.
const batch = (family, r) => family === 'lunch_transactions' && r.kind === 'adjustment';
// Free-text fields a person writes, and the family/field they belong to.
const TEXTS = [['absence_reports', 'reason'], ['absence_reports', 'review_note'], ['dismissal_changes', 'note'], ['lunch_transactions', 'note']];
const LIMITS = {zero_second_share: 0.05, top_clock_share: 0.35, same_time_day_gap_share: 0.10, arithmetic_runs: 0};

const round = x => Math.round(x * 1000) / 1000;
// Every event time of a record: its own timestamp fields and the times in its history that no field repeats.
function eventTimes(family, r) {
  const out = [];
  for (const [k, v] of Object.entries(r)) if (typeof v === 'string' && ISO.test(v) && !DEADLINES.has(k)) out.push([k, v]);
  const own = new Set(out.map(x => x[1]));
  for (const e of r.history || []) if (e.at && ISO.test(e.at) && !own.has(e.at)) { out.push(['history.' + e.action, e.at]); own.add(e.at); }
  return out;
}
function audit(data, clockIso) {
  const clock = Date.parse(clockIso), all = [], byField = new Map();
  for (const family of FAMILIES) for (const r of data[family] || []) {
    if (batch(family, r)) continue;
    for (const [field, at] of eventTimes(family, r)) {
      if (Date.parse(at) > clock) continue; // scheduled items after the clock
      all.push(at);
      const key = family + '.' + (field.startsWith('history.') ? 'history' : field);
      if (!byField.has(key)) byField.set(key, []);
      byField.get(key).push({at, child: r.child_id || r.id});
    }
  }
  const zero = all.filter(x => x.slice(17, 19) === '00').length;
  // Clock time (HH:MM, local) most used within one family and field.
  const clocks = [...byField].filter(([, xs]) => xs.length >= 10).map(([key, xs]) => {
    const n = new Map(); for (const x of xs) n.set(x.at.slice(11, 16), (n.get(x.at.slice(11, 16)) || 0) + 1);
    const [top, count] = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    return {field: key, records: xs.length, distinct_clock_times: n.size, top_clock_time: top, top_share: round(count / xs.length)};
  }).sort((a, b) => b.top_share - a.top_share || a.field.localeCompare(b.field));
  // Gaps between consecutive times of one child in one family and field.
  let gaps = 0, sameTime = 0, runs = 0;
  const runExamples = [];
  for (const [key, xs] of byField) {
    const perChild = new Map(); for (const x of xs) { if (!perChild.has(x.child)) perChild.set(x.child, []); perChild.get(x.child).push(x.at); }
    for (const list of perChild.values()) {
      const t = [...new Set(list)].sort((a, b) => Date.parse(a) - Date.parse(b));
      const d = t.slice(1).map((x, i) => (Date.parse(x) - Date.parse(t[i])) / 1000);
      gaps += d.length;
      sameTime += t.slice(1).filter((x, i) => x.slice(11, 19) === t[i].slice(11, 19)).length;
      for (let i = 0; i + 1 < d.length; i++) if (d[i] > 0 && d[i] === d[i + 1] && d[i] % 86400 !== 0) { runs++; if (runExamples.length < 5) runExamples.push(key + ': ' + t.slice(i, i + 3).join(' → ')); }
    }
  }
  const texts = TEXTS.map(([family, field]) => {
    const vals = (data[family] || []).map(r => r[field]).filter(v => typeof v === 'string' && v);
    const n = new Map(); for (const v of vals) n.set(v, (n.get(v) || 0) + 1);
    const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    return {field: family + '.' + field, values: vals.length, distinct: n.size, reused_4_or_more: [...n.values()].filter(c => c >= 4).length, top: top ? top[0] + ' (' + top[1] + ')' : null};
  });
  const topups = (data.lunch_transactions || []).filter(t => t.kind === 'topup').map(t => t.amount_cents);
  const amounts = {topups: topups.length, distinct_topup_amounts: new Set(topups).size, topups_multiple_of_5_dollars: round(topups.filter(c => c % 500 === 0).length / (topups.length || 1))};
  return {event_times: all.length, zero_second_share: round(zero / (all.length || 1)), top_clock_share: clocks[0]?.top_share || 0, clock_times: clocks,
    consecutive_gaps: gaps, same_time_day_gap_share: round(sameTime / (gaps || 1)), arithmetic_runs: runs, arithmetic_run_examples: runExamples, texts, amounts,
    excluded: 'form due times (deadlines), the clock, scheduled items after it, and the district\'s year-end and opening balance adjustments (batch jobs)'};
}
function failures(m) {
  return Object.entries(LIMITS).filter(([k, lim]) => m[k] > lim).map(([k, lim]) => k + ' ' + m[k] + ' > ' + lim);
}
if (require.main === module) {
  const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) || 'fixtures/reference.json';
  const data = JSON.parse(fs.readFileSync(path.resolve(root, file), 'utf8'));
  const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8')).initial_time;
  const m = audit(data, clock), bad = failures(m);
  console.log(JSON.stringify({fixture: file, limits: LIMITS, ...m, failures: bad}, null, 2));
  if (args.includes('--check') && bad.length) { console.error('pattern audit failed: ' + bad.join('; ')); process.exitCode = 1; }
}
module.exports = {audit, failures, LIMITS};

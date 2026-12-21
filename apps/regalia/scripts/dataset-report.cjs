#!/usr/bin/env node
'use strict';
// Coverage report of the evaluation dataset, computed from the seed files on disk (not from the generator):
// a monthly breakdown by record kind and by seed, totals, distinct dates, the earliest and latest dates, months
// below the minimum, and any record outside the window. Writes datasets/evaluation/coverage.json and coverage.md.
// Run from anywhere: node scripts/dataset-report.cjs [--write | --check]
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./dataset-lib.cjs');
const rules = require('../src/rules.cjs');

function report() {
  const manifest = lib.manifest(), months = lib.months();
  const all = [], seeds = [], problems = [];
  for (const entry of manifest.seeds) {
    const seed = lib.loadSeed(entry.slug), records = lib.datedRecords(seed.data);
    for (const r of records) {
      if (!lib.inWindow(r.date)) problems.push(entry.slug + ': ' + r.kind + ' ' + r.id + ' dated ' + r.at + ' is outside the window');
      all.push({...r, seed: entry.slug});
    }
    const byKind = Object.fromEntries(lib.KINDS.map(k => [k, records.filter(r => r.kind === k).length]));
    const statuses = {
      proposals: seed.data.proposals.map(p => p.status), defenses: seed.data.defenses.map(d => d.status + (d.result ? ':' + d.result : '')),
      format: seed.data.submissions.filter(s => s.kind === 'format').map(s => s.status), delays: seed.data.delays.map(d => d.status),
      deposit: seed.data.deposits.map(d => d.version_id + ', embargo ' + d.embargo_months)
    };
    seeds.push({slug: entry.slug, student: seed.data.student.name, program: seed.data.student.program, term: seed.data.term.name,
      deposit_deadline: seed.data.term.deposit_deadline, closure_days: seed.data.term.closure_days.length,
      defenses: seed.data.defenses.map(d => ({id: d.id, date: d.date, status: d.status, result: d.result, requested: d.created_at})),
      total: records.length, by_kind: byKind, statuses, assets: seed.bundle.catalog.assets.length,
      asset_bytes: seed.bundle.catalog.assets.reduce((n, a) => n + a.integrity.bytes, 0),
      earliest: records.map(r => r.date).sort()[0], latest: records.map(r => r.date).sort().at(-1)});
  }
  const monthOf = date => date.slice(0, 7);
  const monthly = months.map(month => {
    const rows = all.filter(r => monthOf(r.date) === month);
    return {month, total: rows.length, by_kind: Object.fromEntries(lib.KINDS.map(k => [k, rows.filter(r => r.kind === k).length])),
      by_seed: Object.fromEntries(seeds.map(s => [s.slug, rows.filter(r => r.seed === s.slug).length]))};
  });
  // Statuses: every stored status of each object kind, as a current status or as a step in an object's history
  // (an approved delay is voided once the defense result is recorded, so 'approved' survives only in history).
  const objects = {proposal: s => s.proposals, defense: s => s.defenses, committee_copy: s => s.submissions.filter(x => x.kind === 'committee_copy'),
    format: s => s.submissions.filter(x => x.kind === 'format'), delay: s => s.delays, deposit: s => s.deposits};
  const statusCoverage = {};
  for (const [kind, pick] of Object.entries(objects)) {
    const current = new Set(), reached = new Set();
    for (const entry of manifest.seeds) for (const o of pick(lib.loadSeed(entry.slug).data)) {
      current.add(o.status); reached.add(o.status);
      for (const h of o.history || []) if (rules.STORED[kind].includes(h.action)) reached.add(h.action);
    }
    const missing = rules.STORED[kind].filter(x => !reached.has(x));
    statusCoverage[kind] = {current: rules.STORED[kind].filter(x => current.has(x)), history_only: rules.STORED[kind].filter(x => reached.has(x) && !current.has(x)), missing};
    if (missing.length) problems.push('Status never reached: ' + kind + ' ' + missing.join(', '));
  }
  const results = new Set(seeds.flatMap(s => s.defenses.map(d => d.result).filter(Boolean)));
  const missingResults = rules.RESULTS.filter(x => !results.has(x));
  if (missingResults.length) problems.push('Defense result never recorded: ' + missingResults.join(', '));
  const dates = [...new Set(all.map(r => r.date))].sort();
  const below = monthly.filter(m => m.total < lib.MIN_PER_MONTH).map(m => m.month);
  if (below.length) problems.push('Months below ' + lib.MIN_PER_MONTH + ' records: ' + below.join(', '));
  const least = Math.min(...monthly.map(m => m.total));
  const fewest = {total: least, month: monthly.filter(m => m.total === least).map(m => m.month).join(', ')};
  // Terms in calendar order (Spring, Summer, Fall of each year); a defense without a result shows its status.
  const termOf = d => [d.date.slice(0, 4), d.date.slice(5) < '05-16' ? 0 : d.date.slice(5) < '08-16' ? 1 : 2];
  const TERM = ['Spring', 'Summer', 'Fall'];
  const rows = seeds.flatMap(s => s.defenses.map(d => ({s, d, t: termOf(d)}))).sort((a, b) => a.t[0].localeCompare(b.t[0]) || a.t[1] - b.t[1] || a.d.date.localeCompare(b.d.date));
  const defenseTerms = {};
  for (const {s, d, t} of rows) (defenseTerms[TERM[t[1]] + ' ' + t[0]] ||= []).push(s.slug + ' ' + d.date + ' ' + (d.result || d.status));
  return {dataset: manifest.dataset, window: lib.WINDOW, counting_zone: lib.COUNTING_ZONE, counting_rule: 'Each record is counted once, on the local date of its creation instant in ' + lib.COUNTING_ZONE + '.',
    date_fields: Object.fromEntries(lib.KINDS.map(k => [k, lib.DATE_FIELD[k][0]])),
    not_counted: 'The term record of each seed (its deposit deadline and closure days) has no creation instant; it is listed per seed and not counted in a month.',
    total_records: all.length, by_kind: Object.fromEntries(lib.KINDS.map(k => [k, all.filter(r => r.kind === k).length])),
    distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1), minimum_per_month: lib.MIN_PER_MONTH,
    gaps: {months_below_minimum: below, fewest_in_a_month: fewest.total + ' (' + fewest.month + ')'},
    defenses_by_term: defenseTerms, status_coverage: statusCoverage, defense_results: rules.RESULTS.filter(x => results.has(x)), seeds, months: monthly, problems};
}

function markdown(r) {
  const kinds = lib.KINDS, lines = [];
  lines.push('# Regalia evaluation dataset: coverage', '', 'Generated by `scripts/dataset-report.cjs` from the seed files. ' + r.counting_rule + ' ' + r.not_counted, '');
  lines.push('- Records: **' + r.total_records + '** in ' + r.seeds.length + ' seeds; distinct dates: ' + r.distinct_dates + '; earliest ' + r.earliest + ', latest ' + r.latest + '.');
  lines.push('- Minimum per month: ' + r.minimum_per_month + '; fewest: ' + r.gaps.fewest_in_a_month + '; months below the minimum: ' + (r.gaps.months_below_minimum.join(', ') || 'none') + '.');
  lines.push('- Problems: ' + (r.problems.length ? r.problems.join('; ') : 'none') + '.', '');
  lines.push('## Defenses by term', '', '| Term | Defenses |', '| :--- | :--- |');
  for (const [term, list] of Object.entries(r.defenses_by_term)) lines.push('| ' + term + ' | ' + list.join('; ') + ' |');
  lines.push('', '## Statuses', '', 'Current: the status of at least one object at the end of its history. History only: reached and then left, as recorded in the object history.', '',
    '| Object | Current | History only | Never reached |', '| :--- | :--- | :--- | :--- |');
  for (const [kind, c] of Object.entries(r.status_coverage)) lines.push('| ' + kind + ' | ' + (c.current.join(', ') || 'none') + ' | ' + (c.history_only.join(', ') || 'none') + ' | ' + (c.missing.join(', ') || 'none') + ' |');
  lines.push('', 'Defense results recorded: ' + r.defense_results.join(', ') + '.');
  lines.push('', '## Seeds', '', '| Seed | Student | Term | Records | Assets (bytes) | Committee | Defenses | Format reviews | Delays | Deposit |', '| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- | :--- |');
  for (const s of r.seeds) {
    lines.push('| ' + [s.slug, s.student + ', ' + s.program, s.term, s.total, s.assets + ' (' + s.asset_bytes + ')', s.statuses.proposals.join(', '),
      s.statuses.defenses.join(', '), s.statuses.format.join(', '), s.statuses.delays.join(', ') || 'none', s.statuses.deposit.join(', ') || 'none'].join(' | ') + ' |');
  }
  lines.push('', '## Records by kind', '', '| Kind | Date field | Records |', '| :--- | :--- | ---: |');
  for (const k of kinds) lines.push('| ' + k + ' | `' + r.date_fields[k] + '` | ' + r.by_kind[k] + ' |');
  lines.push('', '## Months by kind', '', '| Month | Total | ' + kinds.join(' | ') + ' |', '| :--- | ---: | ' + kinds.map(() => '---:').join(' | ') + ' |');
  for (const m of r.months) lines.push('| ' + m.month + ' | ' + m.total + ' | ' + kinds.map(k => m.by_kind[k]).join(' | ') + ' |');
  const slugs = r.seeds.map(s => s.slug);
  lines.push('', '## Months by seed', '', '| Month | ' + slugs.join(' | ') + ' |', '| :--- | ' + slugs.map(() => '---:').join(' | ') + ' |');
  for (const m of r.months) lines.push('| ' + m.month + ' | ' + slugs.map(s => m.by_seed[s]).join(' | ') + ' |');
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  const r = report(), files = {'coverage.json': JSON.stringify(r, null, 2) + '\n', 'coverage.md': markdown(r)};
  if (process.argv.includes('--check')) {
    for (const [name, content] of Object.entries(files)) {
      const target = path.join(lib.DATASET_DIR, name);
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) { console.error('Coverage report differs: ' + name); process.exitCode = 1; }
    }
    if (!process.exitCode) console.log('Coverage report matches the seed files.');
  } else if (process.argv.includes('--write')) {
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(lib.DATASET_DIR, name), content);
    console.log('Wrote coverage.json and coverage.md: ' + r.total_records + ' records, fewest in a month ' + r.gaps.fewest_in_a_month + ', problems: ' + r.problems.length);
  } else process.stdout.write(markdown(r));
}
module.exports = {report};

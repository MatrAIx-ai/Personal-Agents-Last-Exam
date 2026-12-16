#!/usr/bin/env node
'use strict';
// Coverage report of the evaluation dataset, computed from the delivered seed files themselves
// (datasets/evaluation/<account>/seed.json), not from the generator.
//
// Counting rule: each record is counted once, on the calendar date of its creation instant in America/New_York.
// The creation instant per kind is listed in the report ("Date fields"). Writers carry no timestamp and are
// reported as undated. Records outside 2025-01-01 .. 2026-12-31 or with an unreadable date would be listed
// under "Problems" and are not counted.
//
// A notice never stands alone: request, upload and delivery notices are created together with a counted request,
// letter or delivery, and a decline notice belongs to a request already counted. Every total is therefore also
// given without notices.
//
//   node scripts/dataset-report.cjs            print the Markdown report
//   node scripts/dataset-report.cjs --json     print the JSON report
//   node scripts/dataset-report.cjs --write    write datasets/evaluation/coverage.json and coverage.md
//   node scripts/dataset-report.cjs --check    recompute and compare with those two files
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./dataset-lib.cjs');

const DAY = 86400000;

function compute() {
  const manifest = lib.manifest(), months = lib.months(), problems = [], records = [], seeds = [], deliveries = [];
  for (const entry of manifest.seeds) {
    const dir = path.join(lib.DATASET_DIR, entry.slug), bytes = fs.readFileSync(path.join(dir, 'seed.json')), seed = JSON.parse(bytes);
    const hash = lib.sha(bytes);
    if (hash !== entry.sha256['seed.json']) problems.push(entry.slug + '/seed.json does not match the hash in manifest.json');
    const dated = lib.datedRecords(seed).map(record => ({...record, seed: entry.slug}));
    deliveries.push(...seed.deliveries);
    for (const record of dated) {
      if (record.date === null) problems.push(entry.slug + ' ' + record.id + ': unreadable date ' + JSON.stringify(record.at));
      else if (!lib.inWindow(record.date)) problems.push(entry.slug + ' ' + record.id + ': ' + record.date + ' is outside the window');
      else records.push(record);
    }
    seeds.push({slug: entry.slug, account_id: seed.account_id, applicant: seed.applicant.name, applicant_time_zone: seed.applicant.time_zone,
      file: 'datasets/evaluation/' + entry.slug + '/seed.json', sha256: hash, provenance: 'synthetic',
      dated_records: dated.length, undated_writers: seed.writers.length, assets: entry.assets, asset_bytes: entry.asset_bytes});
  }
  const tally = (list, key, keys) => Object.fromEntries(keys.map(k => [k, list.filter(r => r[key] === k).length]));
  const slugs = seeds.map(s => s.slug), dates = [...new Set(records.map(r => r.date))].sort();
  for (const seed of seeds) {
    const own = records.filter(r => r.seed === seed.slug);
    seed.by_kind = tally(own, 'kind', lib.KINDS);
    seed.distinct_dates = new Set(own.map(r => r.date)).size;
    seed.earliest = own.map(r => r.date).sort()[0];
    seed.latest = own.map(r => r.date).sort().at(-1);
  }
  const perMonth = months.map(month => {
    const own = records.filter(r => r.date.startsWith(month));
    return {month, total: own.length, total_without_notices: own.filter(r => r.kind !== 'notice').length, distinct_dates: new Set(own.map(r => r.date)).size, by_kind: tally(own, 'kind', lib.KINDS), by_seed: tally(own, 'seed', slugs)};
  });
  // Longest run of calendar days in the window without any record.
  const day = date => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / DAY, text = n => new Date(n * DAY).toISOString().slice(0, 10);
  let longest = {days: 0, from: null, to: null};
  const marks = [day(lib.WINDOW.from) - 1, ...dates.map(day), day(lib.WINDOW.to) + 1];
  for (let i = 1; i < marks.length; i++) {
    const empty = marks[i] - marks[i - 1] - 1;
    if (empty > longest.days) longest = {days: empty, from: text(marks[i - 1] + 1), to: text(marks[i] - 1)};
  }
  const fewest = key => { const m = perMonth.reduce((a, b) => (b[key] < a[key] ? b : a)); return m.month + ': ' + m[key]; };
  const count = (list, keyOf) => { const out = {}; for (const key of list.flatMap(keyOf).sort()) out[key] = (out[key] || 0) + 1; return out; };
  const statusPath = d => d.status_history.map(h => h.status).join(' > ') || '(no program status)';
  return {
    scope: 'Vouchfile Environment evaluation dataset (all six seeds); not a Task history report',
    dataset_id: manifest.dataset_id, version: manifest.version, generator: manifest.generator,
    window: lib.WINDOW, counting_zone: lib.COUNTING_ZONE,
    counting_rule: 'Each record is counted once, on the calendar date of its creation instant in ' + lib.COUNTING_ZONE + '.',
    date_fields: Object.fromEntries(lib.KINDS.map(kind => [kind, lib.DATE_FIELD[kind][0] + '[].' + lib.DATE_FIELD[kind][1]])),
    exclusions: ['writers: ' + seeds.reduce((n, s) => n + s.undated_writers, 0) + ' records carry no timestamp and are not counted',
      'later document versions, replaced letter versions, reminders and status-history entries belong to a record already counted'],
    provenance: {synthetic: records.length, real: 0, mixed: 0},
    total_records: records.length,
    total_without_notices: records.filter(r => r.kind !== 'notice').length,
    by_kind: tally(records, 'kind', lib.KINDS),
    by_seed: tally(records, 'seed', slugs),
    distinct_dates: dates.length,
    earliest: dates[0], latest: dates.at(-1),
    months: perMonth,
    gaps: {
      minimum_per_month: lib.MIN_PER_MONTH,
      minimum_per_month_source: 'the author\'s own target for the date-window rule of docs/submission-evidence.md; not a number recorded as agreed with a maintainer',
      fewest_in_a_month: fewest('total'),
      fewest_in_a_month_without_notices: fewest('total_without_notices'),
      months_below_minimum: perMonth.filter(m => m.total < lib.MIN_PER_MONTH).map(m => m.month),
      months_without_records: perMonth.filter(m => m.total === 0).map(m => m.month),
      months_without_a_kind: Object.fromEntries(lib.KINDS.map(kind => [kind, perMonth.filter(m => m.by_kind[kind] === 0).map(m => m.month)])),
      days_in_window: day(lib.WINDOW.to) - day(lib.WINDOW.from) + 1,
      days_without_records: day(lib.WINDOW.to) - day(lib.WINDOW.from) + 1 - dates.length,
      longest_run_without_records: longest
    },
    deliveries: {
      total: deliveries.length,
      complete: deliveries.filter(d => d.complete).length,
      incomplete: deliveries.filter(d => !d.complete).length,
      updates: deliveries.filter(d => d.sequence > 1).length,
      by_gap_code: count(deliveries, d => [...new Set(d.gaps.map(g => g.code))]),
      waiver_required_program_with_letter_not_waived: deliveries.filter(d => d.gaps.some(g => g.code === 'waiver_required')).length,
      by_program_status_history: count(deliveries, d => [statusPath(d)]),
      sent_from_2026_12_15_still_only_received: deliveries.filter(d => lib.localDate(d.sent_at) >= '2026-12-15' && statusPath(d) === 'received').length
    },
    problems,
    seeds
  };
}

function markdown(report) {
  const slugs = report.seeds.map(s => s.slug), kinds = lib.KINDS, row = cells => '| ' + cells.join(' | ') + ' |';
  const table = (head, rows) => [row(head), row(head.map((_, i) => (i ? '---:' : '---'))), ...rows.map(row)].join('\n');
  // Representative content: one record of each kind, each from a different seed (the middle record of that kind),
  // then the first notice of each of the four types, again from different seeds. Letters show metadata only.
  const seedData = Object.fromEntries(slugs.map(slug => [slug, JSON.parse(fs.readFileSync(path.join(lib.DATASET_DIR, slug, 'seed.json'), 'utf8'))]));
  const cell = text => String(text).replace(/\|/g, '/').replace(/\s+/g, ' ');
  const describe = {
    document: (seed, r) => r.title + ' (' + r.kind + '); ' + r.versions.length + ' version(s), latest file ' + r.versions.at(-1).filename + ', ' + r.versions.at(-1).bytes + ' bytes' + (r.archived ? '; archived' : ''),
    letter_request: (seed, r) => 'To ' + seed.writers.find(w => w.id === r.writer_id).name + '; status ' + r.status + '; ' + (r.waived ? 'waived' : 'not waived') + '; ' + r.reminders.length + ' reminder(s); message: ' + r.message,
    letter: (seed, r) => 'From ' + seed.writers.find(w => w.id === seed.requests.find(q => q.id === r.request_id).writer_id).name + ' for ' + r.request_id + '; ' + r.versions.length + ' version(s), ' + r.versions.at(-1).pages + ' page(s). Content is never shown',
    program: (seed, r) => r.name + ', ' + r.organization + ' (' + r.kind + '); deadline ' + r.deadline + ' ' + r.time_zone + '; ' + r.requirements.letters_required + ' letter(s)' + (r.requirements.waiver_required ? ', waived' : '') + '; documents: ' + r.requirements.documents.join(', ') + '; ' + (r.accepts_updates ? 'accepts updates' : 'no updates'),
    delivery: (seed, r) => 'To ' + r.program_name + ', delivery ' + r.sequence + '; ' + r.documents.length + ' document(s), ' + r.letters.length + ' letter(s); ' + (r.complete ? 'complete' : 'incomplete: ' + r.gaps.map(g => g.code).join(', ')) + '; program status: ' + (r.status_history.map(h => h.status).join(' > ') || 'none'),
    notice: (seed, r) => r.title + '. ' + r.text
  };
  const sample = kinds.map((kind, i) => {
    const slug = slugs[i % slugs.length], seed = seedData[slug], list = seed[lib.DATE_FIELD[kind][0]], record = list[Math.floor(list.length / 2)];
    return [kind, slug, '`' + record.id + '`', lib.DATE_FIELD[kind][2](record), cell(describe[kind](seed, record))];
  });
  const noticeTypes = [...new Set(slugs.flatMap(slug => seedData[slug].notices.map(n => n.type)))].sort();
  const noticeSample = noticeTypes.map((type, i) => {
    const slug = slugs[(i + 2) % slugs.length], notice = seedData[slug].notices.find(n => n.type === type);
    return [type, slug, notice.at, cell(notice.title), cell(notice.text)];
  });
  const left = text => text.replace(/^\|( ---:? \|)+$/m, line => line.replace(/---:/g, '---'));
  const D = report.deliveries;
  return [
    '# Vouchfile evaluation dataset: coverage report',
    '',
    'Generated by `node scripts/dataset-report.cjs --write` from the seed files in this directory. Do not edit by hand; `npm run dataset:report:check` recomputes it.',
    '',
    '- Scope: ' + report.scope + '.',
    '- Dataset `' + report.dataset_id + '` ' + report.version + ', written by `' + report.generator.tool + '` ' + report.generator.tool_version + ' with seed ' + report.generator.seed + '.',
    '- Window: ' + report.window.from + ' through ' + report.window.to + ', inclusive.',
    '- Counting rule: ' + report.counting_rule,
    '- Provenance: ' + report.provenance.synthetic + ' synthetic records, ' + report.provenance.real + ' real, ' + report.provenance.mixed + ' mixed. Nothing was collected.',
    '- Not counted: ' + report.exclusions.join('; ') + '.',
    '',
    '## Totals',
    '',
    '- Records counted: **' + report.total_records + '**',
    '- Without notices: **' + report.total_without_notices + '**. A notice never stands alone: request, upload and delivery notices are created together with a counted request, letter or delivery, and a decline notice belongs to a request already counted. The count without notices is the number of independent records.',
    '- Distinct calendar dates: **' + report.distinct_dates + '** of ' + report.gaps.days_in_window + ' days in the window',
    '- Earliest date: ' + report.earliest + '; latest date: ' + report.latest,
    '',
    table(['Kind', 'Records', 'Date field'], kinds.map(kind => [kind, report.by_kind[kind], '`' + report.date_fields[kind] + '`'])),
    '',
    '## Seeds',
    '',
    table(['Seed', 'Applicant (time zone)', 'Records', ...kinds, 'Distinct dates', 'Earliest', 'Latest', 'Undated writers', 'Assets', 'Asset bytes'],
      report.seeds.map(s => [s.slug, s.applicant + ' (' + s.applicant_time_zone + ')', s.dated_records, ...kinds.map(k => s.by_kind[k]), s.distinct_dates, s.earliest, s.latest, s.undated_writers, s.assets, s.asset_bytes])),
    '',
    table(['Seed file', 'SHA-256'], report.seeds.map(s => ['`' + s.file + '`', '`' + s.sha256 + '`'])),
    '',
    '## Records per month, by kind',
    '',
    table(['Month', 'Total', 'Without notices', ...kinds, 'Distinct dates'], report.months.map(m => [m.month, m.total, m.total_without_notices, ...kinds.map(k => m.by_kind[k]), m.distinct_dates])),
    '',
    '## Records per month, by seed',
    '',
    table(['Month', 'Total', ...slugs], report.months.map(m => [m.month, m.total, ...slugs.map(s => m.by_seed[s])])),
    '',
    '## Gaps',
    '',
    '- Fewest records in a month: ' + report.gaps.fewest_in_a_month + '; without notices: ' + report.gaps.fewest_in_a_month_without_notices + '.',
    '- Target: at least ' + report.gaps.minimum_per_month + ' records in every month, notices included. Source: ' + report.gaps.minimum_per_month_source + '.',
    '- Months below the minimum: ' + (report.gaps.months_below_minimum.join(', ') || 'none') + '.',
    '- Months without records: ' + (report.gaps.months_without_records.join(', ') || 'none') + '.',
    ...kinds.map(kind => '- Months without a new ' + kind + ': ' + (report.gaps.months_without_a_kind[kind].join(', ') || 'none') + '.'),
    '- Days without records: ' + report.gaps.days_without_records + ' of ' + report.gaps.days_in_window + '. Longest run: ' + report.gaps.longest_run_without_records.days + ' days (' +
      report.gaps.longest_run_without_records.from + ' to ' + report.gaps.longest_run_without_records.to + ').',
    '- Single accounts are seasonal: each seed has months without records (see the table by seed). Coverage of every month holds for the six seeds together.',
    '',
    '## Deliveries: requirement gaps and program status',
    '',
    D.total + ' deliveries: ' + D.complete + ' complete, ' + D.incomplete + ' sent incomplete; ' + D.updates + ' are updates to a program that already held a delivery.',
    '',
    table(['Requirement gap in the packet', 'Deliveries'], Object.entries(D.by_gap_code).map(([code, n]) => ['`' + code + '`', n])),
    '',
    '`waiver_required` means a letter that is not waived was sent to a program that requires waived letters (' + D.waiver_required_program_with_letter_not_waived + ' deliveries).',
    '',
    table(['Program status history after the delivery', 'Deliveries'], Object.entries(D.by_program_status_history)),
    '',
    'Deliveries sent on or after 2026-12-15 whose only program status is `received`: ' + D.sent_from_2026_12_15_still_only_received + '.',
    '',
    '## Problems',
    '',
    report.problems.length ? report.problems.map(p => '- ' + p).join('\n') : 'None: every dated record has a readable date inside the window, and every seed file matches its hash in `manifest.json`.',
    '',
    '## Representative content',
    '',
    'One record of each kind, each from a different seed (the middle record of that kind in the seed). Letter content is never part of a report.',
    '',
    left(table(['Kind', 'Seed', 'ID', 'Dated', 'Content'], sample)),
    '',
    'The first notice of each type, as stored:',
    '',
    left(table(['Notice type', 'Seed', 'At', 'Title', 'Text'], noticeSample)),
    ''
  ].join('\n');
}

const report = compute(), json = JSON.stringify(report, null, 2) + '\n', md = markdown(report);
const targets = [[path.join(lib.DATASET_DIR, 'coverage.json'), json], [path.join(lib.DATASET_DIR, 'coverage.md'), md]];
if (process.argv.includes('--write')) {
  for (const [file, content] of targets) fs.writeFileSync(file, content);
  console.log('Wrote datasets/evaluation/coverage.json and coverage.md: ' + report.total_records + ' records, ' + report.distinct_dates + ' distinct dates, fewest in a month ' + report.gaps.fewest_in_a_month + '.');
} else if (process.argv.includes('--check')) {
  const stale = targets.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content).map(([file]) => path.basename(file));
  if (stale.length) { console.error('Coverage report is stale: ' + stale.join(', ') + '. Run npm run dataset:report.'); process.exitCode = 1; }
  else console.log('Coverage report matches the seed files: ' + report.total_records + ' records, ' + report.distinct_dates + ' distinct dates, fewest in a month ' + report.gaps.fewest_in_a_month + '.');
} else process.stdout.write(process.argv.includes('--json') ? json : md);
if (report.problems.length || report.gaps.months_below_minimum.length) process.exitCode = 1;

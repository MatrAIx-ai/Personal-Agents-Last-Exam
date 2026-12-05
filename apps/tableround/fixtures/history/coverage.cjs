'use strict';

// Environment coverage report over the delivered records (docs/submission-evidence.md §3).
//   node fixtures/history/coverage.cjs [--out evidence/history]
//
// Reads the partitions themselves (not only the manifest): every record that
// tableround.history.list can return is re-derived here from the partition
// data, checked against the manifest row with the same ID, and counted by its
// represented date in America/Los_Angeles. Generation, scrape and export times
// are never counted. Date-only public facts count on their event date.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const U = require('../../src/util.cjs');

const ROOT = path.join(__dirname, '..', '..');
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, '0')}`);

function derive(data, partition) {
  // Authoritative date field per record type.
  const rows = [];
  const add = (record_id, kind, source_id, status, ts, dateOnly) => rows.push({record_id, kind, source_id, status, partition,
    date_field: ts ? 'timestamp' : 'event_date', raw: ts || dateOnly, date: ts ? (Number.isFinite(Date.parse(ts)) ? U.localDate(ts) : null) : (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? dateOnly : null)});
  for (const ed of data.editions) {
    const e = ed.edition_id, src = ed.provenance.source_id, st = ed.provenance.status;
    add(`${e}/edition`, 'edition_published', src, st, ed.published_at);
    for (const s of ed.schedule_history.slice(1)) add(`${e}/schedule/${s.revision}`, 'schedule_revised', src, st, s.published_at);
    if (ed.field) add(`${e}/field`, 'field_locked', src, st, ed.field.locked_at);
    if (ed.field && ed.field.status === 'locked') for (const r of ed.rounds) add(`${e}/round/${r.round_id}`, 'round_played', src, st, r.start);
    for (const m of ed.matches) if (m.result) add(`${e}/result/${m.match_id}`, 'match_result', src, st, m.result.finalized_at);
    for (const x of ed.receipts) add(`${e}/receipt/${x.receipt_id}`, 'receipt', src, st, x.recorded_at);
    for (const o of ed.offers) add(`${e}/offer/${o.offer_id}`, 'offer', src, st, o.offered_at);
    for (const i of ed.invitations) if (i.reply) add(`${e}/reply/${i.invitation_id}`, 'invitation_reply', src, st, i.reply.at);
    for (const a of ed.attendance) add(`${e}/arrival/${a.attendance_id}`, 'arrival', src, st, a.arrived_at);
    for (const n of ed.notices) add(`${e}/notice/${n.notice_id}`, 'notice', src, st, n.effective_at);
  }
  for (const p of data.public_events) add(`public/${p.record_id}`, 'public_event', p.source_id, p.provenance, null, p.event_date);
  return rows;
}

function report() {
  const manifestFile = path.join(__dirname, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const byId = new Map(manifest.rows.map(r => [r.record_id, r]));
  const inputs = [{file: 'fixtures/history/manifest.json', sha256: crypto.createHash('sha256').update(fs.readFileSync(manifestFile)).digest('hex')}];
  const rows = [], problems = [], exclusions = [];
  for (const part of manifest.partitions) {
    const bytes = fs.readFileSync(path.join(ROOT, part.file));
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    inputs.push({file: part.file, sha256: hash});
    if (hash !== part.sha256) problems.push(`${part.file}: sha256 differs from manifest`);
    rows.push(...derive(JSON.parse(bytes).data, part.partition_id));
  }
  const seen = new Set(), duplicates = [];
  for (const r of rows) {
    if (seen.has(r.record_id)) duplicates.push(r.record_id);
    seen.add(r.record_id);
    const m = byId.get(r.record_id);
    if (!m) problems.push(`${r.record_id}: not in manifest`);
    else if (m.occurred_on !== r.date || m.status !== r.status || m.source_id !== r.source_id || m.kind !== r.kind) problems.push(`${r.record_id}: manifest row differs`);
  }
  for (const id of byId.keys()) if (!seen.has(id)) problems.push(`${id}: manifest row has no delivered record`);
  const counted = [];
  for (const r of rows) {
    if (!r.date) { exclusions.push({record_id: r.record_id, reason: 'missing or invalid date', raw: r.raw}); continue; }
    if (r.date < WINDOW.from || r.date > WINDOW.to) { exclusions.push({record_id: r.record_id, reason: 'outside 2025-01-01..2026-12-31', date: r.date}); continue; }
    counted.push(r);
  }
  const monthly = Object.fromEntries(MONTHS.map(m => [m, {records: 0, by_status: {}, by_source: {}, distinct_dates: new Set()}]));
  const bySource = {}, byStatus = {}, byKind = {}, global = new Set();
  for (const r of counted) {
    const mo = monthly[r.date.slice(0, 7)];
    mo.records++; mo.by_status[r.status] = (mo.by_status[r.status] || 0) + 1; mo.by_source[r.source_id] = (mo.by_source[r.source_id] || 0) + 1; mo.distinct_dates.add(r.date);
    (bySource[r.source_id] = bySource[r.source_id] || {records: 0, status: r.status, dates: new Set()}).records++;
    bySource[r.source_id].dates.add(r.date);
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byKind[r.kind] = (byKind[r.kind] || 0) + 1;
    global.add(r.date);
  }
  const dates = [...global].sort();
  const uncovered = MONTHS.filter(m => monthly[m].records === 0);
  const meaningful = MONTHS.filter(m => !rows.some(r => r.date && r.date.startsWith(m) && ['match_result', 'round_played'].includes(r.kind)));
  return {
    schema: 'tableround.coverage-report.v1', scope: 'Environment dataset coverage (all delivered history partitions), not a Task history selection',
    time_zone: 'America/Los_Angeles', window: WINDOW,
    method: 'Every record served by tableround.history.list is re-derived from the partition data. Represented date = LA calendar date of the record\'s own business time ' +
      '(round start for played rounds, virtual occurrence time for transactions, notices and decisions, event date for date-only public facts). Generation, scrape and export times are not counted.',
    date_fields: {edition_published: 'published_at', schedule_revised: 'schedule revision published_at (event time)', field_locked: 'field.locked_at', round_played: 'round start',
      match_result: 'result.finalized_at', receipt: 'recorded_at', offer: 'offered_at', invitation_reply: 'reply.at', arrival: 'arrived_at', notice: 'effective_at', public_event: 'event_date (date only)'},
    inputs, total_records: rows.length, counted_records: counted.length, exclusions, duplicate_ids: duplicates, problems,
    by_status: byStatus, by_kind: byKind,
    by_source: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, {records: v.records, status: v.status, distinct_dates: v.dates.size,
      earliest: [...v.dates].sort()[0], latest: [...v.dates].sort().pop()}])),
    distinct_dates_global: dates.length, earliest: dates[0], latest: dates[dates.length - 1],
    monthly: Object.fromEntries(Object.entries(monthly).map(([k, v]) => [k, {records: v.records, by_status: v.by_status, by_source: v.by_source, distinct_dates: v.distinct_dates.size}])),
    uncovered_months: uncovered, months_without_played_rounds: meaningful,
    gaps: [
      'The dataset is fully synthetic by author decision: no real or mixed records. Every Lantern Table person, consent, date and score is generated.',
      'December 2026 records post-date the 2026-12-04 collection and are synthetic by construction.'
    ],
    passed: !Object.keys(byStatus).some(s => s !== 'synthetic') && !problems.length && !duplicates.length && !exclusions.length && !uncovered.length && !meaningful.length
  };
}

function markdown(r) {
  const lines = ['# TableRound Environment data coverage', '',
    `Generated by \`node apps/tableround/fixtures/history/coverage.cjs\`. Scope: ${r.scope}. Zone: ${r.time_zone}. Window: ${r.window.from} to ${r.window.to}.`, '',
    `**Result: ${r.passed ? 'passed' : 'FAILED'}.** ${r.total_records} records, ${r.counted_records} counted, ${r.exclusions.length} excluded, ${r.duplicate_ids.length} duplicate IDs, ${r.problems.length} manifest problems, ${r.uncovered_months.length} uncovered months. ` +
    `${r.distinct_dates_global} distinct dates (global, deduplicated), earliest ${r.earliest}, latest ${r.latest}.`, '',
    `Method: ${r.method}`, '', '## Inputs', '', '| File | sha256 |', '| --- | --- |', ...r.inputs.map(i => `| \`${i.file}\` | \`${i.sha256}\` |`), '',
    '## By source', '', '| Source | Status | Records | Distinct dates | Earliest | Latest |', '| --- | --- | ---: | ---: | --- | --- |',
    ...Object.entries(r.by_source).map(([k, v]) => `| ${k} | ${v.status} | ${v.records} | ${v.distinct_dates} | ${v.earliest} | ${v.latest} |`), '',
    `By status: ${Object.entries(r.by_status).map(([k, v]) => `${k} ${v}`).join(', ')}. By kind: ${Object.entries(r.by_kind).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '',
    '## Monthly coverage', '', '| Month | Records | Synthetic | Real | Mixed | Distinct dates |', '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...Object.entries(r.monthly).map(([k, v]) => `| ${k} | ${v.records} | ${v.by_status.synthetic || 0} | ${v.by_status.real || 0} | ${v.by_status.mixed || 0} | ${v.distinct_dates} |`), '',
    '## Gaps and exclusions', '', ...r.gaps.map(g => '- ' + g),
    `- Excluded records: ${r.exclusions.length ? r.exclusions.map(e => e.record_id + ' (' + e.reason + ')').join('; ') : 'none'}.`,
    `- Months without loaded records: ${r.uncovered_months.length ? r.uncovered_months.join(', ') : 'none'}; months without a played round: ${r.months_without_played_rounds.length ? r.months_without_played_rounds.join(', ') : 'none'}.`, ''];
  return lines.join('\n');
}

function main() {
  const i = process.argv.indexOf('--out');
  const out = path.resolve(i >= 0 ? process.argv[i + 1] : path.join(ROOT, 'evidence', 'history'));
  const r = report();
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(out, 'coverage.json'), JSON.stringify(r, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'coverage.md'), markdown(r));
  console.log(`Coverage ${r.passed ? 'passed' : 'FAILED'}: ${r.counted_records} records, ${r.distinct_dates_global} distinct dates, ${24 - r.uncovered_months.length}/24 months, ` +
    `status ${JSON.stringify(r.by_status)}.`);
  if (!r.passed) { console.error(JSON.stringify({problems: r.problems.slice(0, 10), duplicates: r.duplicate_ids.slice(0, 10), exclusions: r.exclusions.slice(0, 10)}, null, 1)); process.exitCode = 1; }
}

module.exports = {report, derive};
if (require.main === module) main();

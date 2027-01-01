'use strict';
// Coverage of the delivered dataset over 2025-01-01..2026-12-31, counted from the
// records in data/evaluation/seed.json. Zone: America/Los_Angeles; each source has
// one authoritative date field. `--check` rebuilds coverage.json byte for byte.
// Usage: node dev/coverage.cjs [--check] [seed.json] [coverage.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const t = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2).filter(a => a !== '--check');
const seedFile = path.resolve(args[0] || path.join(root, 'data/evaluation/seed.json'));
const outFile = path.resolve(args[1] || path.join(root, 'data/evaluation/coverage.json'));
const FROM = '2025-01-01', TO = '2026-12-31';
const day = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : t.localDate(v);
function sources(seed) {
  const editions = new Map(seed.editions.map(e => [e.edition, e.in_force_from]));
  const entries = seed.cards.flatMap(c => c.entries.map(e => ({id: e.entry_id, date: e.date, label: 'synthetic'})));
  return {
    stocking: {field: 'released_on', rows: seed.stocking.map(s => ({id: s.plant_id, date: s.released_on, label: 'real'}))},
    creel: {field: 'survey_date', rows: seed.creel.map(s => ({id: s.survey_id, date: s.survey_date, label: 'real'}))},
    emergency_rules: {field: 'effective_from', rows: seed.emergency_rules.map(r => ({id: r.rule_id, date: day(r.effective_from), label: r.label}))},
    pamphlet_rules: {field: 'edition in_force_from', rows: seed.pamphlet_rules.map(r => ({id: r.rule_id, date: editions.get(r.edition), label: 'real'}))},
    licenses: {field: 'valid_from', rows: seed.privileges.map(h => ({id: h.privilege_id, date: day(h.valid_from), label: 'synthetic'}))},
    cards: {field: 'valid_from', rows: seed.cards.map(c => ({id: c.card_id, date: day(c.valid_from), label: 'synthetic'}))},
    catch_entries: {field: 'date', rows: entries},
    trips: {field: 'created_at', rows: seed.trips.map(x => ({id: x.trip_id, date: day(x.created_at), label: 'synthetic'}))},
    notifications: {field: 'created_at', rows: seed.notifications.map(n => ({id: n.notification_id, date: day(n.created_at), label: 'synthetic'}))}
  };
}
function months() { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; }
function build(seed, bytes) {
  const src = sources(seed), all = new Set(), report = {schema: 'creelpass.coverage.v1', zone: 'America/Los_Angeles', window: {from: FROM, to: TO},
    seed: {file: 'data/evaluation/seed.json', sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length}, sources: {}, months: {}, global: {}};
  const M = months();
  for (const m of M) report.months[m] = {records: 0, real: 0, synthetic: 0, sources: {}};
  for (const [name, s] of Object.entries(src)) {
    const inWin = s.rows.filter(r => r.date && r.date >= FROM && r.date <= TO), out = s.rows.length - inWin.length;
    const dates = new Set(inWin.map(r => r.date)), monthly = Object.fromEntries(M.map(m => [m, 0]));
    for (const r of inWin) {
      const m = r.date.slice(0, 7); monthly[m]++; all.add(r.date);
      report.months[m].records++; report.months[m][r.label === 'synthetic' ? 'synthetic' : 'real']++;
      report.months[m].sources[name] = (report.months[m].sources[name] || 0) + 1;
    }
    const labels = {}; for (const r of inWin) labels[r.label] = (labels[r.label] || 0) + 1;
    const sorted = [...dates].sort();
    report.sources[name] = {date_field: s.field, records: s.rows.length, in_window: inWin.length, outside_window: out, distinct_dates: dates.size,
      earliest: sorted[0] || null, latest: sorted[sorted.length - 1] || null, labels, gaps: M.filter(m => !monthly[m]), monthly};
  }
  const sorted = [...all].sort();
  report.global = {records_in_window: Object.values(report.sources).reduce((n, s) => n + s.in_window, 0), distinct_dates: all.size, earliest: sorted[0], latest: sorted[sorted.length - 1],
    months_with_records: M.filter(m => report.months[m].records).length, months_without_records: M.filter(m => !report.months[m].records),
    real_share: Number((M.reduce((n, m) => n + report.months[m].real, 0) / Math.max(1, M.reduce((n, m) => n + report.months[m].records, 0))).toFixed(3))};
  return JSON.stringify(report, null, 1) + '\n';
}
if (require.main === module) {
  const bytes = fs.readFileSync(seedFile), body = build(JSON.parse(bytes), bytes);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(outFile) || fs.readFileSync(outFile, 'utf8') !== body) { console.error('coverage.json does not match the seed; run node dev/coverage.cjs'); process.exit(1); }
    console.log('coverage.json matches ' + path.relative(root, seedFile));
  } else { fs.writeFileSync(outFile, body); const r = JSON.parse(body); console.log(JSON.stringify(r.global)); for (const [k, v] of Object.entries(r.sources)) console.log(k, v.in_window, 'dates', v.distinct_dates, 'gaps', v.gaps.join(' ') || '-'); }
}
module.exports = {build, sources};

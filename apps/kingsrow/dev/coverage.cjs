#!/usr/bin/env node
'use strict';
// Coverage report of the delivery dataset, rebuilt from the committed files alone:
// data/evaluation/seed.json and every partition, deduplicated by record ID. Months are
// counted in America/Chicago; date-only values (daily_date) are already local dates.
//
//   node dev/coverage.cjs          rewrite data/evaluation/coverage.json
//   node dev/coverage.cjs --check  rebuild it and fail unless it matches byte for byte
const fs = require('node:fs'), path = require('node:path');

const ZONE = 'America/Chicago', WINDOW = ['2025-01', '2026-12'];
const LABELS = ['real', 'mixed', 'filled', 'synthetic'];
const monthOf = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit'});
const dayOf = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const local = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? [value.slice(0, 7), value] : [monthOf.format(new Date(value)), dayOf.format(new Date(value))];

function windowMonths() {
  const out = [];
  for (let [y, m] = WINDOW[0].split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= WINDOW[1]; m === 12 ? (y++, m = 1) : m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  return out;
}

function files(dir) {
  const parts = fs.readdirSync(path.join(dir, 'partitions')).filter(f => f.endsWith('.json')).sort().map(f => 'partitions/' + f);
  return ['seed.json', ...parts];
}

// Every record once, by collection and ID. A copy with its moves is kept over an archived one.
function records(dir) {
  const seen = {};
  for (const f of files(dir)) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const key of ['games', 'swiss', 'puzzles', 'puzzle_attempts', 'challenges', 'studies', 'notifications', 'teams']) {
      const into = seen[key] ||= new Map();
      for (const r of data[key] || []) if (!into.has(r.id) || (into.get(r.id).archived && !r.archived)) into.set(r.id, r);
    }
    const follows = seen.follows ||= new Map();
    for (const r of data.follows || []) follows.set(r.follower_id + '>' + r.followed_id, r);
  }
  return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v.values()]]));
}

function build(dir) {
  const r = records(dir), months = windowMonths();
  const rows = {}, allDays = new Set(), invalid = {};
  let inWindow = 0;
  const add = (kind, when, label, source) => {
    if (typeof when !== 'string' || Number.isNaN(Date.parse(when))) { invalid[kind] = (invalid[kind] || 0) + 1; return; }
    const [month, day] = local(when);
    const k = rows[kind] ||= {total: 0, months: {}, outside_window: {}, sources: {}};
    k.total++;
    const s = k.sources[source] ||= {records: 0, dates: new Set()};
    s.records++; s.dates.add(day);
    if (month < WINDOW[0] || month > WINDOW[1]) { k.outside_window[month] = (k.outside_window[month] || 0) + 1; return; }
    inWindow++; allDays.add(day);
    if (!k.first || day < k.first) k.first = day;
    if (!k.last || day > k.last) k.last = day;
    const row = k.months[month] ||= {real: 0, mixed: 0, filled: 0, synthetic: 0, sources: {}};
    row[label]++; row.sources[source] = (row.sources[source] || 0) + 1;
  };
  const prov = x => x.provenance || {label: 'synthetic', source_id: 'kingsrow-synthetic'};
  for (const g of r.games) {
    const p = prov(g);
    if (g.kind === 'correspondence') {
      add('correspondence_games', g.started_at, p.label, p.source_id);
      for (const t of g.move_times || []) add('correspondence_moves', t, p.label, p.source_id);
    } else add('swiss_games', g.started_at, p.label, p.source_id);
  }
  for (const s of r.swiss) add('swiss_events', s.starts_at, prov(s).label, prov(s).source_id);
  for (const p of r.puzzles) {
    if (p.daily_date) add('daily_puzzles', p.daily_date, prov(p).label, prov(p).source_id);
    else (rows.pool_puzzles ||= {total: 0, undated: true, sources: {}}).total++, (rows.pool_puzzles.sources[prov(p).source_id] ||= {records: 0}).records++;
  }
  for (const a of r.puzzle_attempts) add('puzzle_attempts', a.at, 'synthetic', 'kingsrow-synthetic');
  for (const c of r.challenges) add('challenges', c.created_at, 'synthetic', 'kingsrow-synthetic');
  for (const f of r.follows) add('follows', f.created_at, 'synthetic', 'kingsrow-synthetic');
  for (const t of r.teams) for (const m of t.members) add('team_memberships', m.since, 'synthetic', 'kingsrow-synthetic');
  for (const s of r.studies) {
    add('studies', s.created_at, 'synthetic', 'kingsrow-synthetic');
    for (const c of s.chapters) add('study_chapters', c.created_at, c.source_game_id ? 'mixed' : 'synthetic', c.source_game_id ? 'kingsrow-from-games' : 'kingsrow-synthetic');
  }
  for (const n of r.notifications) add('notifications', n.at, 'synthetic', 'kingsrow-synthetic');

  const kinds = {};
  for (const [kind, k] of Object.entries(rows).sort(([a], [b]) => a.localeCompare(b))) {
    const sources = Object.fromEntries(Object.entries(k.sources).sort(([a], [b]) => a.localeCompare(b))
      .map(([id, s]) => [id, s.dates ? {records: s.records, distinct_dates: s.dates.size} : {records: s.records}]));
    if (k.undated) { kinds[kind] = {deduplicated: k.total, date_field: null, sources}; continue; }
    const byMonth = Object.fromEntries(months.map(m => [m, k.months[m] || {real: 0, mixed: 0, filled: 0, synthetic: 0, sources: {}}]));
    const share = {};
    for (const label of LABELS) share[label] = Object.values(byMonth).reduce((n, row) => n + row[label], 0);
    kinds[kind] = {deduplicated: k.total, in_window: Object.values(share).reduce((a, b) => a + b, 0), earliest: k.first, latest: k.last, labels: share,
      gaps: months.filter(m => !LABELS.some(l => byMonth[m][l])), outside_window: k.outside_window, sources, months: byMonth};
  }
  const days = [...allDays].sort();
  const summary = {records_deduplicated: Object.values(rows).reduce((n, k) => n + k.total, 0), dated_in_window: inWindow, distinct_dates_in_window: days.length,
    earliest: days[0], latest: days[days.length - 1], invalid_dates: invalid,
    note: 'Counted per record kind; correspondence_moves counts each move of a correspondence game. pool_puzzles have no date and are not in the dated counts.'};
  return {schema: 'kingsrow.coverage.v1', counting_zone: ZONE, window: [WINDOW[0] + '-01', WINDOW[1] + '-31'], files: files(dir), summary,
    date_fields: {correspondence_games: 'started_at', correspondence_moves: 'move_times[]', swiss_events: 'starts_at', swiss_games: 'started_at', daily_puzzles: 'daily_date',
      puzzle_attempts: 'at', challenges: 'created_at', follows: 'created_at', team_memberships: 'members[].since', studies: 'created_at', study_chapters: 'created_at', notifications: 'at'},
    kinds};
}

if (require.main === module) {
  const dir = path.join(__dirname, '../data/evaluation'), file = path.join(dir, 'coverage.json');
  const text = JSON.stringify(build(dir)) + '\n';
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
    console.log(same ? 'coverage.json matches the committed seed and partitions.' : 'coverage.json differs from a rebuild: run node dev/coverage.cjs');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(file, text);
  const c = JSON.parse(text);
  console.log(JSON.stringify(c.summary));
  for (const [k, v] of Object.entries(c.kinds)) console.log(k.padEnd(22), String(v.deduplicated).padStart(6), v.gaps ? 'gaps: ' + (v.gaps.join(' ') || 'none') : 'undated');
}

module.exports = {build};

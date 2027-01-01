#!/usr/bin/env node
'use strict';
// Local only: writes RAW/parsed.jsonl, the input of the env-real-data skill's collect_stats.py.
// One line per record as read from the raw extracts, before anonymisation:
//   games   every game in corr-*.pgn and swiss-*.pgn
//   swiss   every Swiss event those games belong to
//   puzzles the puzzles the build kept (daily puzzles of the window and the stratified pool)
// The identifying fields (usernames, game, event and puzzle IDs, links) are what
// collect_stats.py searches the seed for. IDs and links are recorded for every collected
// record; usernames for the players of the games the dataset uses, the only names that could
// reach it (other usernames include chess moves, which match study notation).
// RAW holds real usernames: it is never committed.
//
//   node dev/data/real_data_local.cjs [RAW]     (default .artifacts/kingsrow-raw)
const fs = require('node:fs'), path = require('node:path');

const APP = path.join(__dirname, '../..');
const RAW = path.resolve(process.argv[2] || path.join(APP, '../../.artifacts/kingsrow-raw'));
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/manifest.json'), 'utf8'));
const sources = new Map(manifest.sources.map(s => [s.source_id, s]));
const ID = /lichess\.org\/(?:game\/)?([A-Za-z0-9]{8})/, EVENT = /lichess\.org\/swiss\/([A-Za-z0-9]{8})/;

function category(tc) {
  if (!tc || tc === '-') return 'correspondence';
  const [l, i] = tc.split('+').map(Number), est = l + 40 * i;
  return est < 180 ? 'bullet' : est < 480 ? 'blitz' : est < 1500 ? 'rapid' : 'classical';
}

function* headers(file) {
  let h = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\[(\w+) "(.*)"\]$/);
    if (m) { if (m[1] === 'Event' && h) { yield h; h = null; } (h ||= {})[m[1]] = m[2]; }
  }
  if (h) yield h;
}

const used = new Set(JSON.parse(fs.readFileSync(path.join(RAW, 'provenance-map.json'), 'utf8')).filter(m => m.source_game && !m.source_puzzle).map(m => m.source_game));
const out = [], events = new Map();
let games = 0;
for (const name of fs.readdirSync(RAW).filter(f => /^(corr|swiss)-\d{4}-\d{2}\.pgn$/.test(f)).sort()) {
  const month = name.match(/\d{4}-\d{2}/)[0], source = sources.get('lichess-db-' + month);
  if (!source) throw new Error('no source for ' + name);
  for (const h of headers(path.join(RAW, name))) {
    const date = h.UTCDate.replace(/\./g, '-') + 'T' + h.UTCTime + 'Z', ev = (h.Event.match(EVENT) || [])[1] || null;
    out.push({kind: 'games', source_id: source.source_id, collected_at: source.collected_at, page: name, date,
      fields: {white: used.has(h.Site) ? h.White : null, black: used.has(h.Site) ? h.Black : null, game_id: (h.Site.match(ID) || [])[1] || null, event_id: ev, link: h.Site, perf: category(h.TimeControl), result: h.Result}});
    games++;
    if (ev && (!events.has(ev) || date < events.get(ev).date)) {
      events.set(ev, {kind: 'swiss', source_id: source.source_id, collected_at: source.collected_at, page: name, date,
        fields: {event_id: ev, link: 'https://lichess.org/swiss/' + ev, perf: h.Event.split(' ')[0].toLowerCase()}});
    }
  }
}
out.push(...events.values());

// Puzzles: the provenance map names each kept puzzle; its daily date comes from the dataset.
const daily = new Map();
for (const f of ['seed.json', ...fs.readdirSync(path.join(APP, 'data/evaluation/partitions')).map(x => 'partitions/' + x)]) {
  for (const p of JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation', f), 'utf8')).puzzles || []) daily.set(p.id, p.provenance.label === 'real' ? p.daily_date : null);
}
const puzzles = sources.get('lichess-puzzles');
let kept = 0;
for (const m of JSON.parse(fs.readFileSync(path.join(RAW, 'provenance-map.json'), 'utf8'))) {
  if (!m.source_puzzle) continue;
  out.push({kind: 'puzzles', source_id: 'lichess-puzzles', collected_at: puzzles.collected_at, page: 'lichess_db_puzzle.csv.zst', date: daily.get(m.kingsrow_id) || null,
    fields: {puzzle_id: m.source_puzzle, game_id: m.source_game ? (m.source_game.match(ID) || [])[1] || null : null, link: m.source_game}});
  kept++;
}
fs.writeFileSync(path.join(RAW, 'parsed.jsonl'), out.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(`parsed.jsonl: ${games} games (${used.size} used by the dataset), ${events.size} Swiss events, ${kept} puzzles`);

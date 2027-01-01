#!/usr/bin/env node
'use strict';
// Real-data evidence for the env-real-data skill, written from committed files alone:
//   evidence/data/labels.json      one label per record of the default seed
//   evidence/data/real-data.json   the manifest; keeps local_collection, local_distributions
//                                  and leak_scan, which collect_stats.py writes on the
//                                  author's machine from the raw extracts
//   contribution/dataset.json      every source once (PALE dataset schema)
// Inputs: data/evaluation/{seed,manifest}.json. `--check` fails if any output would change.
const fs = require('node:fs'), path = require('node:path');

const APP = path.join(__dirname, '..');
const read = rel => JSON.parse(fs.readFileSync(path.join(APP, rel), 'utf8'));
const SEED = 'data/evaluation/seed.json';
const seed = read(SEED), manifest = read('data/evaluation/manifest.json'), clock = read('data/evaluation/clock.json');
const sources = new Map(manifest.sources.map(s => [s.source_id, s]));
const puzzles = sources.get('lichess-puzzles');

// ---------- labels ----------
const MIXED_REASON = {
  games: 'Moves, result, termination, opening and start time are the source game\'s. Players are invented (naming rule) and ratings are recomputed with Glicko-2 over the invented cast; correspondence days per move and per-move times are synthetic.',
  swiss: 'Pairings, colors, results, round games, clock and number of rounds are the source event\'s. Team, event name and players are invented, and the event is placed on the team\'s Thursday slot in its source month.',
  puzzles: 'The puzzle is unchanged; it is the daily puzzle of a date that has none in the database (after its last DailyDate, 2026-12-01, or a day the database skips).'
};
const SYNTHETIC_REASON = {
  games: 'Present-day example game of the task scenarios (proposal Examples 1 and 2): its position must be fixed in advance, so its moves are authored.',
  swiss: 'Upcoming event after the seed clock; it has not been played.',
  players: 'Lichess publishes player profiles, but they describe real people: under the naming rule every player is invented, and Lichess usernames stay in the author\'s local provenance map.',
  teams: 'Lichess publishes team pages, but they name real people and groups: under the naming rule both clubs and their members are invented.',
  puzzle_attempts: 'Daniela\'s own puzzle history; Lichess shows it only to the account.',
  challenges: 'Challenges between two accounts are never published.',
  studies: 'Daniela\'s own private or unlisted studies; chapters that import her games carry the real moves.',
  notifications: 'The account\'s own notifications.'
};
function pageOf(kind, record) {
  const src = sources.get(record.provenance.source_id);
  if (kind === 'puzzles') return puzzles.sha256;
  const month = record.provenance.source_id.replace('lichess-db-', '');
  const file = (kind === 'games' && record.kind === 'correspondence' ? 'corr-' : 'swiss-') + month + '.pgn';
  return src.extracts[file].sha256;
}
function label(kind, record) {
  const p = record.provenance;
  if (p && (p.label === 'real' || p.label === 'mixed')) {
    const src = sources.get(p.source_id);
    const out = {label: p.label, source_id: p.source_id, collected_at: src.collected_at, page_sha256: pageOf(kind, record)};
    if (p.label === 'mixed') Object.assign(out, {fields: p.changed_fields, reason: MIXED_REASON[kind]});
    if (p.date_shifted_from) out.date_shifted_from = p.date_shifted_from;
    return out;
  }
  return {label: 'synthetic', source_id: p ? p.source_id : 'kingsrow-synthetic', reason: SYNTHETIC_REASON[kind]};
}
const KINDS = ['games', 'swiss', 'puzzles', 'players', 'teams', 'puzzle_attempts', 'challenges', 'studies', 'notifications'];
const labels = {};
for (const kind of KINDS) for (const r of seed[kind]) {
  if (labels[r.id]) throw new Error('duplicate record ID across kinds: ' + r.id);
  labels[r.id] = label(kind, r);
}

// ---------- manifest ----------
const privateKind = (kind, date, reason, extra = {}) => ({kind, path: kind, id_field: 'id', date_field: date, public: false, reason, ...extra});
const kinds = [
  {kind: 'games', path: 'games', id_field: 'id', date_field: 'started_at', public: true, time_sensitive: false,
    people_fields: ['white_id', 'black_id'], people: 'invented', distribution_fields: ['perf', 'result'],
    identifying_fields: ['white', 'black', 'game_id', 'event_id', 'link'],
    note: 'Correspondence games and Swiss round games. Each label names its source month; page_sha256 is the SHA-256 of the filtered extract the game was read from.'},
  {kind: 'swiss', path: 'swiss', id_field: 'id', date_field: 'starts_at', public: true, time_sensitive: false,
    text_fields: ['name'], text_policy: 'facts-only', people_fields: ['players'], people: 'invented', distribution_fields: ['perf'],
    identifying_fields: ['event_id', 'link']},
  {kind: 'puzzles', path: 'puzzles', id_field: 'id', date_field: null, public: true, time_sensitive: false, catalogue: true, filters: [],
    identifying_fields: ['puzzle_id', 'game_id', 'link'],
    note: 'Themes are a list, so the per-theme and per-rating-band counts against the database are in record-kinds.md, not in filters. date_field is null because pool puzzles have no daily_date; daily puzzles by month are in data/evaluation/coverage.json.'},
  privateKind('players', null, SYNTHETIC_REASON.players, {text_fields: ['bio'], text_policy: 'facts-only', people_fields: ['display_name'], people: 'invented'}),
  privateKind('teams', 'created_at', SYNTHETIC_REASON.teams, {text_fields: ['name', 'description'], text_policy: 'facts-only', people_fields: ['leaders', 'members'], people: 'invented'}),
  privateKind('puzzle_attempts', 'at', SYNTHETIC_REASON.puzzle_attempts),
  privateKind('challenges', 'created_at', SYNTHETIC_REASON.challenges, {text_fields: ['message'], text_policy: 'facts-only'}),
  privateKind('studies', 'created_at', SYNTHETIC_REASON.studies, {text_fields: ['name'], text_policy: 'facts-only'}),
  privateKind('notifications', 'at', SYNTHETIC_REASON.notifications)
];
const manifestPath = path.join(APP, 'evidence/data/real-data.json');
const previous = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const realData = {
  schema: 'pale.real-data.v1', app: 'kingsrow', timezone: 'America/Chicago', product: 'Lichess',
  seed_files: [SEED], labels: 'evidence/data/labels.json', kinds,
  selection: [manifest.selection.correspondence, manifest.selection.swiss, manifest.selection.puzzles,
    'The default seed holds every correspondence game, every Swiss event (older ones with final standings only), Daniela\'s own Swiss games (moves of those before 2025-12-09 in the partitions), the daily puzzles from 2026-09-10, the puzzles of her attempts since then and 150 pool puzzles. Partitions hold the rest; see evidence/README.md.'].join(' '),
  product_counts: [{kind: 'puzzles', query: 'every puzzle in lichess_db_puzzle.csv.zst as collected (DailyDate up to ' + puzzles.last_daily_date + ')', count: puzzles.database.rows, captured: puzzles.collected_at.slice(0, 10)}],
  product_domains: ['lichess.org', 'lichess1.org', 'lichess.ovh', 'lichess.dev'],
  clocks: {[SEED]: clock.virtual_now},
  pictures: {policy: 'No product pictures. Pieces are the Cburnett set from Wikimedia Commons; the board is drawn in CSS.', licence: 'BSD (Cburnett pieces by Colin M.L. Burnett, the BSD option of their GFDL/BSD/GPL licence); see gui/public/pieces/SOURCE.txt'},
  note: 'Sources (URL, licence, collection.collected_at) are declared once, in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by collect_stats.py from the author\'s raw extracts (dev/data/real_data_local.cjs writes its parsed file); everything else by dev/real-data.cjs.'
};
for (const key of ['local_collection', 'local_distributions', 'leak_scan']) if (previous[key]) realData[key] = previous[key];

// ---------- dataset sources ----------
const datasetPath = path.join(APP, 'contribution/dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
const fixtureSource = dataset.sources.find(s => s.source_id === 'kingsrow-fixture');
dataset.description = 'Every source of Kingsrow\'s records. The App\'s fixture (fixtures/smoke.json, counted below) is synthetic. The delivery dataset in data/evaluation/ combines games and puzzles from the Lichess open database (CC0) with a synthetic account around them; see data/evaluation/manifest.json and evidence/data/.';
dataset.sources = [
  fixtureSource,
  ...manifest.sources.filter(s => s.source_id.startsWith('lichess-db-')).map(s => ({
    source_id: s.source_id, kind: 'collected',
    description: `Lichess standard rated games, ${s.month} export: the first ${Math.round(s.bytes_requested / 1e6)} MB of the zstd file (${s.games_scanned.toLocaleString('en-US')} games, ${s.first_utc} to ${s.last_utc} UTC), filtered to correspondence and Swiss games by dev/data/collect_games.py.`,
    uri: s.url, license: 'CC0-1.0', usage: 'permitted', collection: {method: 'HTTP stream from byte 0, decompressed and filtered locally; the extracts stay on the author\'s machine', collected_at: s.collected_at}, generation: null})),
  {source_id: 'lichess-puzzles', kind: 'collected',
    description: `Lichess puzzle database (${puzzles.database.rows.toLocaleString('en-US')} puzzles; last DailyDate ${puzzles.last_daily_date}): daily puzzles of 2025-01-01 to 2026-12-01 and a pool stratified by rating band and theme.`,
    uri: puzzles.url, license: 'CC0-1.0', usage: 'permitted', collection: {method: 'full download of the zstd file', collected_at: puzzles.collected_at}, generation: null},
  {source_id: 'kingsrow-synthetic', kind: 'synthetic',
    description: 'The account around the real records: invented players and teams, follows, challenges, puzzle attempts, studies and notifications, plus the synthetic fields of mixed records (days per move, move times, Thursday slots, recomputed ratings).',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'scripted, deterministic (SHA-256 of fixed strings)', tool: 'apps/kingsrow/dev/data/write_dataset.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}
];
dataset.transformations = [
  'Build moves from SAN with chess.js; derive FEN and UCI.',
  'Lichess usernames, game, event and puzzle IDs and lichess.org links are replaced by Kingsrow IDs; the map stays local, with its SHA-256 in data/evaluation/manifest.json.',
  'PGN comments ([%clk], [%eval]) are dropped; games are replayed and illegal or truncated ones are excluded.',
  'Ratings are recomputed with Glicko-2 over the invented cast in date order.',
  'Puzzle opening tags are stored with spaces instead of underscores.',
  'December 2026 correspondence games are November 2026 games shifted by one month (date_shifted_from).'
];

const outputs = [[path.join(APP, 'evidence/data/labels.json'), labels], [manifestPath, realData], [datasetPath, dataset]];
const text = v => JSON.stringify(v, null, 1) + '\n';
if (process.argv.includes('--check')) {
  // Compared as parsed JSON: collect_stats.py rewrites the manifest with its own indentation.
  const stale = outputs.filter(([f, v]) => !fs.existsSync(f) || JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8'))) !== JSON.stringify(v)).map(([f]) => path.relative(APP, f));
  console.log(stale.length ? 'Out of date: ' + stale.join(', ') + ' (run node dev/real-data.cjs)' : 'Real-data evidence matches the committed dataset.');
  process.exit(stale.length ? 1 : 0);
}
fs.mkdirSync(path.join(APP, 'evidence/data'), {recursive: true});
for (const [f, v] of outputs) fs.writeFileSync(f, text(v));
const count = Object.values(labels).reduce((c, l) => (c[l.label] = (c[l.label] || 0) + 1, c), {});
console.log('labels', Object.keys(labels).length, count);

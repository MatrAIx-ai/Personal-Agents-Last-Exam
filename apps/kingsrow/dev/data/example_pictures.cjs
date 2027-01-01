#!/usr/bin/env node
'use strict';
// Local only: the side-by-side pictures the env-real-data check asks for
// (evidence/data/examples/<record id>.png). Left: the source record as read from the raw
// extract (PGN block or puzzle CSV line), with usernames, IDs and links masked. Right: the
// record as the default seed stores it. Needs the raw extracts, the local provenance map,
// `zstd`, and Playwright with Chromium at the repository root.
//
//   node dev/data/example_pictures.cjs <record id> ...
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const APP = path.join(__dirname, '../..'), REPO = path.join(APP, '../..');
const RAW = path.join(REPO, '.artifacts/kingsrow-raw'), OUT = path.join(APP, 'evidence/data/examples');
const {chromium} = require(path.join(REPO, 'node_modules/playwright'));
const chess = require('../../src/chesslib.cjs');

const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/seed.json'), 'utf8'));
const labels = JSON.parse(fs.readFileSync(path.join(APP, 'evidence/data/labels.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(RAW, 'provenance-map.json'), 'utf8'));
const players = new Map(seed.players.map(p => [p.id, p]));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MASK = '\u2588\u2588\u2588\u2588';

function pgnBlock(file, site) {
  const text = fs.readFileSync(path.join(RAW, file), 'utf8');
  return text.split(/\n\n(?=\[Event )/).find(b => b.includes(`[Site "${site}"]`));
}
function mask(text, secrets) {
  let out = text;
  for (const s of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) out = out.split(s).join(MASK);
  return out.replace(/https:\/\/lichess\.org\/[^\s"]+/g, 'https://lichess.org/' + MASK);
}
function sanLine(moves) {
  return chess.replay(null, moves).sans.map((s, i) => (i % 2 ? '' : (i / 2 + 1) + '. ') + s).join(' ');
}

function gameExample(id) {
  const g = seed.games.find(x => x.id === id), m = map.find(x => x.kingsrow_id === id), label = labels[id];
  const month = g.provenance.source_id.replace('lichess-db-', ''), file = (g.kind === 'correspondence' ? 'corr-' : 'swiss-') + month + '.pgn';
  const block = pgnBlock(file, m.source_game);
  const names = [...block.matchAll(/^\[(?:White|Black) "(.*)"\]$/gm)].map(x => x[1]);
  const left = mask(block, [...names, m.source_event]);
  const name = pid => players.get(pid).display_name + ' (' + pid + ')';
  const stored = {id: g.id, kind: g.kind, swiss_id: g.swiss_id, round: g.round, white: name(g.white_id), black: name(g.black_id),
    white_rating: g.white_rating, black_rating: g.black_rating, started_at: g.started_at, ended_at: g.ended_at, clock: g.clock,
    status: g.status, result: g.result, winner: g.winner, termination: g.termination, opening: g.opening, moves: sanLine(g.moves) + '  (stored as ' + g.moves.length + ' UCI moves)'};
  return {title: `${id}: Swiss round game`, source: `${file} (SHA-256 ${label.page_sha256.slice(0, 16)}…), ${label.source_id}`, left, stored, label,
    facts: 'Same moves, result, termination, opening and time control. Changed (label mixed): ' + label.fields.join(', ') + '.'};
}

function swissExample(id) {
  const s = seed.swiss.find(x => x.id === id), label = labels[id];
  const month = s.provenance.source_id.replace('lichess-db-', ''), file = 'swiss-' + month + '.pgn';
  const event = map.find(x => x.kingsrow_id === id).source_event;
  // Full rounds live in the quarter's partition; the seed keeps the final standings.
  const part = fs.readdirSync(path.join(APP, 'data/evaluation/partitions')).filter(f => f.startsWith('swiss-')).map(f => JSON.parse(fs.readFileSync(path.join(APP, 'data/evaluation/partitions', f), 'utf8')))
    .find(d => d.swiss.some(x => x.id === id));
  const full = part.swiss.find(x => x.id === id), games = new Map(part.games.map(g => [g.id, g]));
  const names = new Map(part.players.map(p => [p.id, p.display_name]));
  const blocks = fs.readFileSync(path.join(RAW, file), 'utf8').split(/\n\n(?=\[Event )/).filter(b => b.includes('/swiss/' + event + '"'));
  const tag = (b, t) => (b.match(new RegExp('^\\[' + t + ' "(.*)"\\]$', 'm')) || [])[1];
  const rows = blocks.map(b => ({time: tag(b, 'UTCDate') + ' ' + tag(b, 'UTCTime'), result: tag(b, 'Result'), elo: tag(b, 'WhiteElo') + '-' + tag(b, 'BlackElo'), tc: tag(b, 'TimeControl')})).sort((a, b) => a.time.localeCompare(b.time));
  const secrets = blocks.flatMap(b => [tag(b, 'White'), tag(b, 'Black')]);
  const left = mask(`Event: ${tag(blocks[0], 'Event')}\nTime control: ${rows[0].tc}\n${rows.length} games, ${new Set(secrets).size} players\n\n` +
    rows.map(r => `${r.time}  ${r.result.padEnd(7)}  Elo ${r.elo}  White ${MASK} – Black ${MASK}`).join('\n'), [...secrets, event]);
  const stored = {id: s.id, name: s.name, team_id: s.team_id, clock: s.clock, nb_rounds: s.nb_rounds, starts_at: s.starts_at, players: s.players.length,
    final_standings_top3: s.final_standings.slice(0, 3).map(r => `${r.rank}. ${names.get(r.player_id)} ${r.points}`),
    rounds_in_partition: full.rounds.map(r => `round ${r.n} ${r.started_at.slice(11, 16)}: ` + r.pairings.map(p => games.get(p.game_id).result).join(' ') + (r.byes.length ? ' + bye' : ''))};
  return {title: `${id}: Swiss event`, source: `${file} (SHA-256 ${label.page_sha256.slice(0, 16)}…), ${label.source_id}`, left, stored, label,
    facts: `Same clock, number of rounds, pairings and results (${rows.length} games). The source's first round started ${rows[0].time} UTC; Kingsrow places the event on the team's Thursday slot in the same month. Changed (label mixed): ${label.fields.join(', ')}.`};
}

function puzzleExample(id) {
  const p = seed.puzzles.find(x => x.id === id), m = map.find(x => x.kingsrow_id === id), label = labels[id];
  const header = execFileSync('sh', ['-c', `zstd -dc "${path.join(RAW, 'lichess_db_puzzle.csv.zst')}" | head -1`]).toString().trim();
  const line = execFileSync('sh', ['-c', `zstd -dc "${path.join(RAW, 'lichess_db_puzzle.csv.zst')}" | grep -m1 '^${m.source_puzzle},'`]).toString().trim();
  const left = mask(header.split(',').map((h, i) => h.padEnd(16) + ' ' + (line.split(',')[i] ?? '')).join('\n'), [m.source_puzzle]);
  const {provenance, ...stored} = p;
  return {title: `${id}: puzzle`, source: `lichess_db_puzzle.csv.zst (SHA-256 ${label.page_sha256.slice(0, 16)}…), ${label.source_id}`, left, stored, label,
    facts: label.label === 'real' ? 'Same position, solution, rating, deviation, popularity, plays, themes and daily date. Changed: the ID (naming rule); opening tags use spaces.'
      : 'Same position, solution, rating, deviation, popularity, plays and themes. Changed (label mixed): ' + label.fields.join(', ') + '.'};
}

function html(x) {
  return `<!doctype html><meta charset="utf-8"><style>
  body{font:14px/1.45 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;margin:24px;color:#222;background:#fff;width:1352px}
  h1{font-size:20px;margin:0 0 4px} .meta{color:#555;margin-bottom:14px}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:16px} .col{border:1px solid #ccc;border-radius:6px;overflow:hidden}
  .col h2{font-size:14px;margin:0;padding:8px 12px;background:#f2f2f2;border-bottom:1px solid #ccc}
  pre{margin:0;padding:12px;white-space:pre-wrap;word-break:break-word;font:12px/1.5 Menlo,Consolas,monospace}
  .facts{margin-top:12px;padding:10px 12px;background:#eef6ee;border:1px solid #b9d8b9;border-radius:6px}</style>
  <h1>${esc(x.title)}</h1><div class="meta">Label <b>${esc(x.label.label)}</b> · source ${esc(x.source)} · collected ${esc(x.label.collected_at)}</div>
  <div class="cols"><div class="col"><h2>Source record as read from the raw extract (usernames, IDs and links masked)</h2><pre>${esc(x.left)}</pre></div>
  <div class="col"><h2>Stored record in data/evaluation/seed.json</h2><pre>${esc(JSON.stringify(x.stored, null, 1))}</pre></div></div>
  <div class="facts">${esc(x.facts)}</div>`;
}

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  const browser = await chromium.launch(), page = await browser.newPage({viewport: {width: 1400, height: 900}});
  for (const id of process.argv.slice(2)) {
    const x = id.startsWith('pz-') ? puzzleExample(id) : seed.swiss.some(s => s.id === id) ? swissExample(id) : gameExample(id);
    await page.setContent(html(x));
    await page.screenshot({path: path.join(OUT, id + '.png'), fullPage: true});
    console.log('wrote evidence/data/examples/' + id + '.png');
  }
  await browser.close();
})();

#!/usr/bin/env node
'use strict';
// Puzzles are Kingsrow's one catalogue kind. This writes evidence/data/puzzle-catalogue.md:
// per theme and per 200-point rating band, the puzzles Kingsrow holds (all files, and the
// default seed) beside the Lichess puzzle database's own count, which the build recorded in
// data/evaluation/manifest.json. `--check` fails if the file would change.
const fs = require('node:fs'), path = require('node:path');

const dir = path.join(__dirname, '../data/evaluation'), outFile = path.join(__dirname, '../evidence/data/puzzle-catalogue.md');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const db = manifest.sources.find(s => s.source_id === 'lichess-puzzles').database;
const seed = JSON.parse(fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'));
const all = new Map();
for (const f of ['seed.json', ...fs.readdirSync(path.join(dir, 'partitions')).sort().map(x => 'partitions/' + x)]) {
  for (const p of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).puzzles || []) all.set(p.id, p);
}
const count = (puzzles, key) => puzzles.reduce((c, p) => { for (const k of key(p)) c[k] = (c[k] || 0) + 1; return c; }, {});
const band = p => [String(Math.floor(p.rating / 200) * 200)];
const fmt = n => (n || 0).toLocaleString('en-US');
const pct = (n, d) => d ? (100 * (n || 0) / d).toFixed(1) + '%' : '-';

const themesAll = count([...all.values()], p => p.themes), themesSeed = count(seed.puzzles, p => p.themes);
const bandsAll = count([...all.values()], band), bandsSeed = count(seed.puzzles, band);
const themes = Object.keys(db.by_theme).sort((a, b) => db.by_theme[b] - db.by_theme[a] || a.localeCompare(b));
const thin = themes.filter(t => (themesAll[t] || 0) < 5);
const lines = [
  '# Puzzle catalogue: Kingsrow beside the Lichess puzzle database',
  '',
  `Written by \`node dev/puzzle-catalogue.cjs\` from data/evaluation/. The database counts are of \`lichess_db_puzzle.csv.zst\` as collected (${fmt(db.rows)} puzzles), recorded by the build in data/evaluation/manifest.json. A puzzle has several themes, so theme columns add up to more than the puzzle count.`,
  '',
  `Kingsrow holds ${fmt(all.size)} puzzles across all files (${fmt(seed.puzzles.length)} in the default seed): the daily puzzle of every date in 2025-01-01 to 2026-12-31 and a pool stratified by rating band and first tactical theme. Themes with fewer than 5 puzzles across all files: ${thin.length ? thin.map(t => '`' + t + '`').join(', ') : 'none'}.`,
  '',
  '## By rating band',
  '',
  '| Rating | Database | Database share | Kingsrow, all files | Kingsrow share | Default seed |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...Object.keys(db.by_rating_band).map(Number).sort((a, b) => a - b).map(String).map(b =>
    `| ${b}-${Number(b) + 199} | ${fmt(db.by_rating_band[b])} | ${pct(db.by_rating_band[b], db.rows)} | ${fmt(bandsAll[b])} | ${pct(bandsAll[b], all.size)} | ${fmt(bandsSeed[b])} |`),
  '',
  '## By theme',
  '',
  '| Theme | Database | Database share | Kingsrow, all files | Kingsrow share | Default seed |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...themes.map(t => `| ${t} | ${fmt(db.by_theme[t])} | ${pct(db.by_theme[t], db.rows)} | ${fmt(themesAll[t])} | ${pct(themesAll[t], all.size)} | ${fmt(themesSeed[t])} |`),
  ''
];
const text = lines.join('\n');
if (process.argv.includes('--check')) {
  const same = fs.existsSync(outFile) && fs.readFileSync(outFile, 'utf8') === text;
  console.log(same ? 'puzzle-catalogue.md matches the dataset.' : 'puzzle-catalogue.md is out of date: run node dev/puzzle-catalogue.cjs');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(outFile, text);
console.log(`${themes.length} themes, ${thin.length} with fewer than 5 puzzles: ${thin.join(', ')}`);

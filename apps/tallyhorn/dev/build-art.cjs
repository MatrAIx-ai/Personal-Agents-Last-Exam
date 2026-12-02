'use strict';
// Maintainer script (not run by the verifier; tests/business.test.cjs runs it with --check). Writes the web page's
// pictures, original artwork made for Tallyhorn, as SVG files under gui/public/img/ (served by the Web Host from the
// page's public folder, gui/public):
// - teams/<team>.svg: each club's crest (dev/art/crests.cjs);
// - players/<player>.svg: each player's headshot in his club's jersey (dev/art/portraits.cjs);
// - people/<person>.svg: the account holders' and fantasy managers' portraits (dev/art/portraits.cjs).
// Every team, player and person of the package's seeds (both evaluation accounts, the example task data and the
// fixtures) has its picture. The drawing is deterministic (seeded by the record; no host clock or randomness), so it
// rebuilds byte-identically; --check compares the files with a fresh build and changes nothing.
// Usage, from the package directory: node dev/build-art.cjs [--check] [--out DIR]
const fs = require('node:fs'), path = require('node:path');
const {crest} = require('./art/crests.cjs');
const {headshots, portrait} = require('./art/portraits.cjs');

const pkg = path.resolve(__dirname, '..');
const args = process.argv.slice(2), check = args.includes('--check'), outAt = args.indexOf('--out');
const out = outAt >= 0 ? path.resolve(args[outAt + 1]) : path.join(pkg, 'gui/public/img');
const DIRS = ['data/evaluation', 'data/evaluation/noa', 'examples/task-data', 'fixtures'];
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

function build() {
  const teams = new Map(), players = new Map(), people = new Map();
  for (const dir of DIRS) {
    const seed = read(dir + '/' + (dir === 'fixtures' ? 'minimal.json' : 'seed.json')), binding = read(dir + '/binding.json');
    for (const t of seed.teams) if (!teams.has(t.team_id)) teams.set(t.team_id, t);
    for (const p of seed.players) if (!players.has(p.player_id)) players.set(p.player_id, p);
    for (const p of binding.people) if (!people.has(p.person_id)) people.set(p.person_id, p);
    for (const t of seed.fantasy?.teams || []) if (t.person_id && !people.has(t.person_id)) people.set(t.person_id, {person_id: t.person_id, name: t.manager_name});
  }
  const files = new Map(), byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  for (const id of [...teams.keys()].sort(byId)) files.set('teams/' + id + '.svg', crest(teams.get(id)));
  for (const [id, svg] of headshots([...players.keys()].sort(byId).map(id => players.get(id)))) files.set('players/' + id + '.svg', svg);
  for (const id of [...people.keys()].sort(byId)) files.set('people/' + id + '.svg', portrait(people.get(id)));
  return files;
}

const files = build();
const existing = dir => (fs.existsSync(dir) ? fs.readdirSync(dir, {recursive: true}).filter(f => f.endsWith('.svg')).map(f => f.split(path.sep).join('/')) : []);
if (check) {
  const differ = [...files].filter(([f, text]) => !fs.existsSync(path.join(out, f)) || fs.readFileSync(path.join(out, f), 'utf8') !== text).map(([f]) => f);
  const extra = existing(out).filter(f => !files.has(f));
  if (differ.length || extra.length) {
    console.error('Pictures differ from a fresh build: ' + [...differ, ...extra.map(f => f + ' (not built)')].slice(0, 10).join(', '));
    process.exitCode = 1;
  } else console.log('Pictures match a fresh build: ' + files.size + ' files.');
} else {
  for (const f of existing(out)) if (!files.has(f)) fs.rmSync(path.join(out, f));
  for (const [f, text] of files) { fs.mkdirSync(path.dirname(path.join(out, f)), {recursive: true}); fs.writeFileSync(path.join(out, f), text); }
  const bytes = [...files.values()].reduce((s, t) => s + Buffer.byteLength(t), 0);
  console.log('Wrote ' + files.size + ' pictures (' + bytes + ' bytes) to ' + path.relative(pkg, out) + '.');
}

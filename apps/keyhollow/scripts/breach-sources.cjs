#!/usr/bin/env node
'use strict';
// Real breach facts for the evaluation datasets, from Have I Been Pwned's
// public list of breaches (CC BY 4.0). The list, the saved breach pages and
// the parsed records name real sites, so they stay in the author's raw folder;
// the repository keeps only dates and data types.
//   node scripts/breach-sources.cjs candidates --raw <folder>
//     reads <folder>/hibp-list/breaches.json and writes scripts/breach-candidates.json,
//     plus the key-to-name map <folder>/candidate-names.json
//   node scripts/breach-sources.cjs evidence --raw <folder>
//     after the datasets are generated, lists in <folder>/pages-to-save.md any chosen
//     breach page not yet saved in <folder>/hibp-pages/ (any file name); once all are saved,
//     writes evidence/data/labels.json and <folder>/parsed.jsonl for collect_stats.py
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const time = require('../src/time.cjs'), rules = require('../src/rules.cjs');

const SOURCE_ID = 'hibp-breaches', ZONE = 'America/New_York', FROM = '2025-01-01', CLOCK = '2026-12-31T18:00:00-05:00';
const ROOT = path.join(__dirname, '..'), CANDIDATES = path.join(__dirname, 'breach-candidates.json');
const LIST = 'hibp-list/breaches.json', PAGES = 'hibp-pages';
// Entries that are not breaches of a site's own users, or that the list does not show publicly.
const EXCLUDED = ['IsFabricated', 'IsSpamList', 'IsMalware', 'IsStealerLog', 'IsSensitive', 'IsRetired'];

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const pageUrl = name => 'https://haveibeenpwned.com/Breach/' + name;
// Chrome names a saved page after its title, so each page is found by the address in its MHTML header.
function savedPages(raw) {
  const dir = path.join(raw, PAGES), found = new Map();
  if (!fs.existsSync(dir)) return found;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mhtml')).sort()) {
    const head = fs.readFileSync(path.join(dir, f)).subarray(0, 4096).toString('latin1');
    const m = head.match(/^Snapshot-Content-Location:\s*https:\/\/haveibeenpwned\.com\/Breach\/([^\s?#]+)/mi);
    if (m && !found.has(m[1])) found.set(m[1], PAGES + '/' + f);
  }
  return found;
}
const word = s => s && s.length >= 3 ? s : null;
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

function candidates(raw) {
  const bytes = fs.readFileSync(path.join(raw, LIST));
  const list = JSON.parse(bytes), collectedAt = fs.readFileSync(path.join(raw, 'hibp-list/collected_at.txt'), 'utf8').trim();
  const chosen = list.filter(b => !EXCLUDED.some(f => b[f]) && b.BreachDate >= FROM &&
    time.localDate(b.AddedDate, ZONE) >= FROM && Date.parse(b.AddedDate) <= Date.parse(CLOCK) &&
    // The App refuses a breach date after the report's local date.
    b.BreachDate <= time.localDate(b.AddedDate, ZONE))
    .sort((a, b) => a.AddedDate.localeCompare(b.AddedDate) || a.Name.localeCompare(b.Name));
  const names = {}, out = chosen.map((b, i) => {
    const key = 'c' + String(i + 1).padStart(3, '0');
    names[key] = b.Name;
    // "Family members' names" is stored as family_members_names; the first wording of each key is kept beside it.
    const types = new Map();
    for (const s of b.DataClasses) if (!types.has(rules.dataTypeKey(s))) types.set(rules.dataTypeKey(s), s);
    return {key, breach_date:b.BreachDate, added_at:b.AddedDate, exposed:[...types.keys()], exposed_as_published:[...types.values()]};
  });
  fs.writeFileSync(CANDIDATES, JSON.stringify({source_id:SOURCE_ID, list_collected_at:collectedAt, list_sha256:sha256(bytes),
    rule:`Breaches that occurred on or after ${FROM} and were added to the list between ${FROM} and ${CLOCK} (local dates in ${ZONE}), ` +
      `with a breach date no later than the local date they were added. Entries marked ${EXCLUDED.join(', ')} are left out. ` +
      'Only dates and data types are kept; site names, titles and descriptions are not.',
    candidates:out}, null, 1) + '\n');
  fs.writeFileSync(path.join(raw, 'candidate-names.json'), JSON.stringify(names, null, 1) + '\n');
  console.log(`${list.length} breaches in the list, ${out.length} candidates written to ${path.relative(ROOT, CANDIDATES)}`);
}

function evidence(raw) {
  const list = JSON.parse(fs.readFileSync(path.join(raw, LIST))), names = JSON.parse(fs.readFileSync(path.join(raw, 'candidate-names.json')));
  const listAt = fs.readFileSync(path.join(raw, 'hibp-list/collected_at.txt'), 'utf8').trim();
  const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/evaluation/index.json')));
  const used = new Map(), labels = {}, missing = [], pages = savedPages(raw);
  for (const d of index.datasets) for (const [id, key] of Object.entries(d.real_breaches)) used.set(names[key], id);
  for (const [name, id] of [...used].sort((a, b) => a[1].localeCompare(b[1]))) {
    if (!pages.has(name)) { missing.push(name); continue; }
    const file = path.join(raw, pages.get(name));
    labels[id] = {label:'real', source_id:SOURCE_ID, collected_at:fs.statSync(file).mtime.toISOString().replace(/\.\d+Z$/, 'Z'),
      page_sha256:sha256(fs.readFileSync(file))};
  }
  if (missing.length) {
    fs.mkdirSync(path.join(raw, PAGES), {recursive:true});
    fs.writeFileSync(path.join(raw, 'pages-to-save.md'), `Open each page in your browser and save it with Save Page As, format "Webpage, Single File", in ${path.join(raw, PAGES)}. Any file name will do.\n\n` +
      missing.map(name => '- ' + pageUrl(name)).join('\n') + '\n');
    console.error(`${missing.length} chosen pages are not saved yet; see ${path.join(raw, 'pages-to-save.md')}`);
    process.exit(1);
  }
  fs.mkdirSync(path.join(ROOT, 'evidence/data'), {recursive:true});
  fs.writeFileSync(path.join(ROOT, 'evidence/data/labels.json'), JSON.stringify(labels, null, 2) + '\n');
  // Every record read from the list, before anonymisation; a chosen breach is read from its own saved page.
  const lines = list.map(b => JSON.stringify({kind:'breaches', source_id:SOURCE_ID,
    collected_at:used.has(b.Name) ? labels[used.get(b.Name)].collected_at : listAt, page:used.has(b.Name) ? pages.get(b.Name) : LIST,
    // A one- or two-letter name matches stray tokens in random passwords, so only its domain is scanned.
    date:b.AddedDate, fields:{name:word(b.Name), title:word(b.Title), domain:b.Domain, breach_date:b.BreachDate}}));
  fs.writeFileSync(path.join(raw, 'parsed.jsonl'), lines.join('\n') + '\n');
  console.log(`${Object.keys(labels).length} labels written; ${lines.length} parsed records in ${path.join(raw, 'parsed.jsonl')}`);
}

const raw = arg('--raw');
if (!raw) { console.error('Usage: breach-sources.cjs candidates|evidence --raw <folder>'); process.exit(2); }
const command = {candidates, evidence}[process.argv[2]];
if (!command) { console.error('Unknown command ' + process.argv[2]); process.exit(2); }
command(raw);

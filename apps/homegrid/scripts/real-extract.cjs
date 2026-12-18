'use strict';
// Real outage records for Homegrid, read from the raw files on the contributor's machine and written as one
// anonymised pool: data/real/outages.json. Raw files stay local (docs/gui-standard.md); the pool keeps only facts
// (start, restoration, estimate revisions, customers affected, cause) and the SHA-256 of the raw file each came from.
// No circuit, county, outage number or coordinate is copied.
//
//   node scripts/real-extract.cjs --raw <raw folder>      writes data/real/outages.json
//
// Sources (record kinds and labels: evidence/data/record-kinds.md):
//   psps   the utility's post-event data tables for each public safety power shutoff, one row per circuit (2025-2026)
//   county ORNL EAGLE-I county outage counts (15-minute readings, 2025): an episode is a run of readings with at least
//          1,000 customers out in one county the utility serves; its start and end are the run's, customers its peak
//   live   the utility's public outage map feed, nine snapshots, every 10 minutes from 01:45 to 03:05 UTC on 2026-12-18: an outage's
//          start, customers, cause and every restoration-estimate revision as published; restored at the first
//          snapshot without it (an upper bound, at most 10 minutes late)
// Times are kept as the local wall-clock time where they happened (Pacific time), "YYYY-MM-DDTHH:MM".
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const RAW = arg('--raw') || '/lustre/orion/csc662/scratch/xinru/homegrid-raw';
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const lines = file => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));

// Pacific wall-clock time of an instant.
const fmt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const wall = ms => { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };

// Cause as a customer reads it. The feed's codes and the tables' wording are mapped to plain words; a code that
// names no cause (crews still patrolling, or none given) stays null and the App says no cause is known yet.
const CAUSES = {
  'THRD PARTY': 'damage by a third party', 'DAMGE UG CABLE': 'damaged underground cable', 'BRKN UG EQUIPMNT': 'broken underground equipment',
  'TREE CONTACT': 'a tree in the lines', 'REPLCE SRVC': 'service line replacement', 'CAR POLE': 'a vehicle hit a pole',
  'REPAIR WIRE DWN': 'a wire down', 'PLNND SHUTDOWN': 'planned maintenance', 'BRKN POLE EQUIPMNT': 'broken equipment on a pole',
  'EMERG REPAIRS': 'emergency repairs', 'BRKN OH EQUIPMNT': 'broken overhead equipment', 'ANIMAL': 'an animal in the equipment',
  'WEATHER': 'weather', 'FIRE': 'a fire near the lines', 'FUSE': 'a blown fuse', 'TRANSFORMER': 'a failed transformer',
  'PATROLLING': null, 'INVESTIGATING': null
};
const liveCause = c => (c == null ? null : Object.prototype.hasOwnProperty.call(CAUSES, c) ? CAUSES[c] : c.toLowerCase());

function psps() {
  const out = [];
  for (const r of lines(path.join(RAW, 'history/outages-history.jsonl')).filter(x => x.source === 'pge-psps-post-event-tables')) {
    out.push({basis: 'psps', source_id: 'psps-tables', start: wall(Date.parse(r.start)), restored: wall(Date.parse(r.restored)),
      all_clear: r.all_clear ? wall(Date.parse(r.all_clear)) : null, etrs: [], customers: r.customers,
      cause: 'a public safety power shutoff for wildfire risk', page_sha256: r.raw_sha256, collected_at: r.collected_at.slice(0, 10)});
  }
  return out;
}
function county() {
  return lines(path.join(RAW, 'history/outages-history-eaglei-derived.jsonl')).map(r => ({basis: 'county', source_id: 'eaglei-2025',
    start: wall(Date.parse(r.start)), restored: wall(Date.parse(r.restored)), etrs: [], customers: r.customers, cause: null,
    page_sha256: r.raw_sha256, collected_at: r.collected_at.slice(0, 10)}));
}
function live() {
  const dir = path.join(RAW, 'pge-outages'), files = fs.readdirSync(dir).filter(f => /^l4-\d{8}T\d{6}Z\.json$/.test(f)).sort();
  const seen = new Map(), snaps = [];
  for (const f of files) {
    const t = Date.parse(f.slice(3, 7) + '-' + f.slice(7, 9) + '-' + f.slice(9, 11) + 'T' + f.slice(12, 14) + ':' + f.slice(14, 16) + ':' + f.slice(16, 18) + 'Z');
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    if (!Array.isArray(d.features)) continue;
    const ids = new Set(), file = path.join(dir, f);
    snaps.push({t, ids});
    for (const {attributes: a} of d.features) {
      ids.add(a.OUTAGE_ID);
      let o = seen.get(a.OUTAGE_ID);
      if (!o) { o = {first_seen: t, start: a.OUTAGE_START, customers: 0, cause: null, etrs: [], file, sha: null}; seen.set(a.OUTAGE_ID, o); }
      o.customers = Math.max(o.customers, a.EST_CUSTOMERS || 0);
      if (a.OUTAGE_CAUSE) o.cause = a.OUTAGE_CAUSE;
      if (a.CURRENT_ETOR && (!o.etrs.length || o.etrs.at(-1)[1] !== a.CURRENT_ETOR)) o.etrs.push([Math.max(a.LAST_UPDATE || t, a.OUTAGE_START), a.CURRENT_ETOR]);
      o.last_seen = t;
    }
  }
  const out = [];
  for (const [id, o] of seen) {
    const gone = snaps.find(s => s.t > o.last_seen && !s.ids.has(id));
    if (!gone) continue; // still out at the last snapshot: no observed restoration
    // Only outages that started while we watched have a known first estimate; earlier ones keep their revisions too.
    out.push({basis: 'live', source_id: 'outage-map-feed', start: wall(o.start), restored: wall(gone.t),
      etrs: o.etrs.map(([at, etr]) => [wall(at), wall(etr)]), customers: o.customers, cause: liveCause(o.cause),
      page_sha256: sha(o.file), collected_at: new Date(o.first_seen).toISOString().slice(0, 10), key: crypto.createHash('sha256').update('live:' + id).digest('hex').slice(0, 12)});
  }
  return out;
}

// Boil water advisories: a state health department's press releases, one when an advisory is issued and one when it
// is rescinded, from its boil-water RSS feed (live, 2026-12-18) and every archived copy of that feed and of its
// all-news feed (Wayback, 2025-03 to 2026-04). An issue and the next rescission for the same water system make one
// advisory; times are the releases' publication times (Central time). System and county names are not kept.
function advisories() {
  const dir = path.join(RAW, 'advisories/kdhe-rss'), items = new Map();
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.xml')).sort()) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8'), file = path.join(dir, f);
    for (const [, it] of text.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const g = t => ((it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || '').replace(/&amp;/g, '&').trim();
      const title = g('title'), m = /^Boil Water Advisory (Issued|Rescinded) for (.+)$/i.exec(title);
      if (!m || items.has(g('link'))) continue;
      items.set(g('link'), {kind: m[1].toLowerCase(), system: m[2].replace(/^(a portion of |the )+/i, '').replace(/\bthe\b /i, '').toLowerCase(), at: Date.parse(g('pubDate')), file});
    }
  }
  const list = [...items.values()].sort((a, b) => a.at - b.at), out = [];
  const ct = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const cwall = ms => { const p = Object.fromEntries(ct.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  for (const i of list.filter(x => x.kind === 'issued')) {
    const r = list.find(x => x.kind === 'rescinded' && x.system === i.system && x.at > i.at && x.at - i.at < 30 * 864e5);
    if (!r) continue;
    out.push({basis: 'press', source_id: 'boil-water-releases', issued: cwall(i.at), lifted: cwall(r.at), page_sha256: sha(i.file), lift_page_sha256: sha(r.file), collected_at: '2026-12-18'});
  }
  out.forEach((a, k) => { a.id = 'b' + String(k + 1).padStart(3, '0'); });
  fs.writeFileSync(path.join(root, 'data/real/advisories.json'), JSON.stringify({note: 'Real boil water advisories (issue and rescission releases), anonymised. Times are Central wall-clock times.', records: out}, null, 1) + '\n');
  return out.length;
}
const advisoryCount = advisories();

// Rate schedule revisions: which saved tariff sheet each catalog revision copies (src/catalog.cjs).
const RATE_PAGES = [
  ['el-2025-01-01', 'electricity', '2025-01-01', 'tariffs/e1-archive/E-1-20250111042304.pdf', 'https://www.pge.com/tariffs/assets/pdf/tariffbook/ELEC_SCHEDS_E-1.pdf (Wayback 2025-01-11)'],
  ['el-2025-03-01', 'electricity', '2025-03-01', 'tariffs/e1-archive/E-1-20250504135643.pdf', 'same sheet (Wayback 2025-05-04)'],
  ['el-2025-09-01', 'electricity', '2025-09-01', 'tariffs/e1-archive/E-1-20250927011439.pdf', 'same sheet (Wayback 2025-09-27)'],
  ['el-2026-01-01', 'electricity', '2026-01-01', 'tariffs/e1-archive/E-1-20260214161734.pdf', 'same sheet (Wayback 2026-02-14)'],
  ['el-2026-03-01', 'electricity', '2026-03-01', 'tariffs/e1-archive/E-1-20260323015510.pdf', 'same sheet (Wayback 2026-03-23)'],
  ['el-climate-credits', 'electricity', '2025-01-01', 'tariffs/e1-archive/E-1-20261217-live.pdf', 'same sheet: 2025 and April 2026 credits from the 2025-01-11 and 2026-03-23 captures, the August and September 2026 cycles from the live sheet of 2026-12-17'],
  ['el-baseline', 'electricity', '2025-01-01', 'tariffs/e1-archive/E-1-20261217-live.pdf', 'same sheet, live 2026-12-17 (baseline quantities, unchanged since 2025-01-11)'],
  ['wa-2024-07-01', 'water', '2024-07-01', 'water/Schedule_A_FY25.pdf', 'water district Schedule A FY25 (Wayback 2024-11-12)'],
  ['wa-2025-07-01', 'water', '2025-07-01', 'water/Schedule_A_FY26.pdf', 'water district Schedule A FY26 (Wayback 2025-08-07)'],
  ['wa-2026-07-01', 'water', '2026-07-01', 'water/Schedule_A_FY27.pdf', 'water district Schedule A FY27, live 2026-12-17']
];
const rates = RATE_PAGES.map(([rate_id, service, effective_from, file, page]) => ({rate_id, service, effective_from, source_id: service === 'electricity' ? 'electric-tariff-sheets' : 'water-rate-schedules',
  page, page_sha256: sha(path.join(RAW, file)), raw_file: file, collected_at: '2026-12-17'}));
fs.writeFileSync(path.join(root, 'data/real/rates.json'), JSON.stringify({note: 'Which saved rate sheet each catalog revision (src/catalog.cjs) copies.', rates}, null, 1) + '\n');

const all = [...psps(), ...county(), ...live()].filter(r => r.restored > r.start)
  .sort((a, b) => a.start.localeCompare(b.start) || a.basis.localeCompare(b.basis) || b.customers - a.customers || a.restored.localeCompare(b.restored));
all.forEach((r, i) => { r.id = 'r' + String(i + 1).padStart(4, '0'); delete r.key; });
const counts = {};
for (const r of all) { const k = `${r.basis} ${r.start.slice(0, 7)}`; counts[k] = (counts[k] || 0) + 1; }
// parsed.jsonl (stays in the raw folder): every collected record as read, before anonymisation, for the skill's
// collect_stats.py (local statistics and the leak scan of real names against the seeds).
{
  const P = [], rel = f => path.relative(RAW, f), day = iso => iso.slice(0, 10);
  for (const r of lines(path.join(RAW, 'history/outages-history.jsonl')).filter(x => x.source === 'pge-psps-post-event-tables'))
    P.push({kind: 'outages', source_id: 'psps-tables', collected_at: '2026-12-18', page: rel(r.raw_file), date: day(r.start), fields: {circuit: r.circuit, county: r.area, event: r.event}});
  for (const r of lines(path.join(RAW, 'history/outages-history-eaglei-derived.jsonl')))
    P.push({kind: 'outages', source_id: 'eaglei-2025', collected_at: '2026-12-18', page: rel(r.raw_file), date: day(r.start), fields: {county: r.area.replace(/ County, California$/, '')}});
  const dir = path.join(RAW, 'pge-outages'), seenIds = new Set();
  for (const f of fs.readdirSync(dir).filter(x => /^l4-.*\.json$/.test(x)).sort()) {
    let d; try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    for (const {attributes: a} of d.features || []) {
      if (seenIds.has(a.OUTAGE_ID)) continue; seenIds.add(a.OUTAGE_ID);
      P.push({kind: 'outages', source_id: 'outage-map-feed', collected_at: '2026-12-18', page: rel(path.join(dir, f)), date: wall(a.OUTAGE_START).slice(0, 10), fields: {outage_number: String(a.OUTAGE_ID), service_point: a.SPID || null}});
    }
  }
  for (const f of fs.readdirSync(path.join(RAW, 'advisories/kdhe-rss')).filter(x => x.endsWith('.xml')).sort()) {
    const text = fs.readFileSync(path.join(RAW, 'advisories/kdhe-rss', f), 'utf8');
    for (const [, it] of text.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const t = ((it.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').replace(/&amp;/g, '&'), m = /^Boil Water Advisory (?:Issued|Rescinded) for (.+), (.+ County)$/i.exec(t);
      if (!m) continue;
      P.push({kind: 'advisories', source_id: 'boil-water-releases', collected_at: '2026-12-18', page: 'advisories/kdhe-rss/' + f, date: new Date(Date.parse((it.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1])).toISOString().slice(0, 10),
        fields: {water_system: m[1].replace(/^(a portion of |the )+/i, ''), county: m[2]}});
    }
  }
  // Rates: each published value read from a saved sheet is one record (name and number as printed). Each seed
  // carries the same revisions built from these values, so the seeds' rate rows repeat per seed.
  const {execFileSync} = require('node:child_process'), seen = new Set();
  for (const r of rates) {
    const text = execFileSync('pdftotext', ['-layout', path.join(RAW, r.raw_file), '-'], {encoding: 'utf8'});
    const push = (name, value) => { const k = r.raw_file + ':' + name + '=' + value; if (seen.has(k)) return; seen.add(k);
      P.push({kind: 'rates', source_id: r.source_id, collected_at: r.collected_at, page: r.raw_file, date: r.effective_from,
        fields: {utility: r.service === 'electricity' ? 'Pacific Gas and Electric' : 'East Bay Municipal Utility District', name, value}}); };
    if (r.service === 'electricity') {
      for (const [, n, v] of text.matchAll(/(Tier 1 Usage \(0% - 100% of Baseline\)|Tier 2 Usage \(101% - 400% of Baseline\)|Delivery Minimum Bill Amount \(\$ per meter per day\)|Income Tier [123])\s+\$(\d\.\d{5})/g)) push(n, v);
      for (const [, v] of text.matchAll(/bill cycles\)\s+\(\$(\d+\.\d{2})\)/g)) push('California Climate Credit', v);
      for (const [, t, a, b, c, d] of text.matchAll(/^\s+([PQRSTVWXYZ])\s+(\d+\.\d)\s+\(\w\)\s+(\d+\.\d)\s+\(\w\)\s+(\d+\.\d)\s+\(\w\)\s+(\d+\.\d)/gm))
        [['basic summer', a], ['basic winter', b], ['all-electric summer', c], ['all-electric winter', d]].forEach(([n, v]) => push(`baseline ${t} ${n}`, v));
    } else {
      for (const [, size, v] of text.matchAll(/^\s+(5\/8 and 3\/4 inch|1-1\/2 inch|\d+ inch)\s+\$?([\d,]+\.\d{2})/gm)) push('service charge ' + size, v);
      for (const [, n, v] of text.matchAll(/(For the first 7 units\/month|For the first 172 gpd|in excess of 7|in excess of 172 gpd,|excess of 16 units\/month\*\*|excess of 393 gpd)[^\d$]*\$?(\d+\.\d{2})/g)) push('flow ' + n, v);
    }
  }
  fs.writeFileSync(path.join(RAW, 'parsed.jsonl'), P.map(x => JSON.stringify(x)).join('\n') + '\n');
}
fs.writeFileSync(path.join(root, 'data/real/outages.json'), JSON.stringify({
  note: 'Real outage records, anonymised (see scripts/real-extract.cjs). Times are Pacific wall-clock times.',
  sources: {
    'psps-tables': 'Utility public safety power shutoff post-event data tables, one workbook per event (2025-01 to 2026-10)',
    'eaglei-2025': 'ORNL EAGLE-I county outage counts, 2025 (figshare), episodes with at least 1,000 customers out',
    'outage-map-feed': 'Utility public outage map feed (ArcGIS layer of current outages), snapshots every 10 minutes'
  },
  records: all}, null, 1) + '\n');
console.log(JSON.stringify({advisories: advisoryCount, records: all.length, by: Object.entries(all.reduce((m, r) => (m[r.basis] = (m[r.basis] || 0) + 1, m), {}))}));

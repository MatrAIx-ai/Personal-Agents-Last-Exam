'use strict';
// env-real-data evidence for the three evaluation packs (skills/env/skills/env-real-data):
//   node scripts/real-evidence.cjs              writes evidence/data/labels.json, real-data.json (keeping the local
//                                               statistics collect_stats.py wrote) and record-kinds.md
//   GUSTLINE_RAW=... node scripts/real-evidence.cjs --examples <id> ...
//                                               draws evidence/data/examples/<id>.png: the saved source file's
//                                               lines for the record beside the record as the seed stores it
// Labels follow each record's provenance from scripts/real-packs.cjs; the packs are rebuilt here, not re-read.
const fs = require('node:fs'), path = require('node:path');
const realPacks = require('./real-packs.cjs');
const root = path.resolve(__dirname, '..'), dir = path.join(root, 'evidence', 'data');
const COLLECTED = '2026-12-14';
const PACKS = ['desert-storm', 'smoke-week', 'commuter-week'];
const SEEDS = PACKS.map(p => `examples/packs/${p}/seed.json`);

const sourceOf = file => (file.startsWith('asos/') ? 'nws-asos' : file.startsWith('airnow-hourly/') ? 'epa-airnow-hourly' : file.startsWith('airnow-daily/') ? 'epa-airnow-daily'
  : /^mos\/[^-]+-GFS-/.test(file) ? 'nws-mos-gfs' : /^mos\/[^-]+-NBS-/.test(file) ? 'nws-nbm' : file.startsWith('mos/') ? 'nws-mos-nam' : file.startsWith('vtec/') ? 'nws-vtec' : file.startsWith('aqa/') ? 'nws-aqa' : file.startsWith('afd/') ? 'nws-afd' : null);
const PRIVATE = {saved_places: 'the person\'s own saved places and labels; the product never publishes them',
  rules: 'the person\'s own alert rules', notifications: 'notices Gustline made for this account by replaying the real records through its own handlers'};
const MIXED = {
  issuances: [['hourly', 'daily', 'products'], 'MOS guidance is 3-hourly: hours are interpolated, and humidity, feels-like, gusts and a clear-sky UV index are derived from it; the period words are written from the numbers; the Regional Weather Office discussion is the office\'s own text (nws-afd), the model\'s is written from its numbers.'],
  alerts: [['headline', 'issuer', 'areas'], 'The official headline is put in sentence case and the issuer named generically; the areas are the invented zone that stands for the real one. Times, event, action chain and precautionary text are as issued.']};

function labelsFor(built) {
  const labels = {};
  for (const [name, p] of built) {
    const sha = p.sources;
    const put = (id, label) => { labels[id] = label; };
    for (const pl of p.seed.places) put(pl.place_id, {label: 'synthetic', reason: 'Invented places: the approved scope keeps place, zone, station and monitor names Gustline\'s own; each stands near the real area whose records it carries.'});
    for (const [kind, reason] of Object.entries(PRIVATE)) {
      for (const r of p.seed[kind]) put(kind === 'saved_places' ? r.saved_place_id : kind === 'rules' ? r.rule_id : r.notification_id, {label: 'synthetic', reason});
    }
    for (const [id, pv] of p.provenance) {
      const source_id = sourceOf(pv.src), base = {source_id, collected_at: COLLECTED, page_sha256: sha[pv.src]};
      if (pv.kind === 'air_issuances') put(id, {label: 'filled', based_on: `${source_id} ${pv.src}: the real 24-hour PM2.5 and 8-hour ozone of the forecast days (no archive of the agency forecasts)`});
      else if (MIXED[pv.kind]) put(id, {label: 'mixed', ...base, fields: MIXED[pv.kind][0], reason: MIXED[pv.kind][1] + (pv.afd ? ` Discussion: ${pv.afd} (${sha[pv.afd]}).` : '')});
      else put(id, {label: 'real', ...base});
    }
  }
  return labels;
}

function manifest(built, previous) {
  const kinds = [
    {kind: 'observations', path: 'observations', id_field: 'observation_id', date_field: 'observed_at', public: true, identifying_fields: ['station']},
    {kind: 'air_observations', path: 'air_observations', id_field: 'observation_id', date_field: 'observed_at', public: true, identifying_fields: ['aqsid']},
    {kind: 'issuances', path: 'issuances', id_field: 'issuance_id', date_field: 'issued_at', public: true, text_fields: ['products', 'daily'], text_policy: 'licensed', identifying_fields: ['station']},
    {kind: 'air_issuances', path: 'air_issuances', id_field: 'issuance_id', date_field: 'issued_at', public: true, identifying_fields: ['aqsid']},
    {kind: 'alerts', path: 'alerts', id_field: 'alert_id', date_field: null, public: true, text_fields: ['versions'], text_policy: 'licensed', identifying_fields: ['office']},
    {kind: 'saved_places', path: 'saved_places', id_field: 'saved_place_id', date_field: 'created_at', public: false, reason: PRIVATE.saved_places},
    {kind: 'rules', path: 'rules', id_field: 'rule_id', date_field: 'created_at', public: false, reason: PRIVATE.rules},
    {kind: 'notifications', path: 'notifications', id_field: 'notification_id', date_field: 'created_at', public: false, reason: PRIVATE.notifications}];
  return {schema: 'pale.real-data.v1', app: 'gustline', timezone: 'America/Chicago', product: 'weather.gov (National Weather Service), with EPA AirNow readings',
    seed_files: SEEDS, labels: 'evidence/data/labels.json', kinds,
    ...(previous.local_collection ? {local_collection: previous.local_collection} : {}),
    ...(previous.local_distributions ? {local_distributions: previous.local_distributions} : {}),
    selection: 'Per pack and per real area: the routine ASOS report nearest 3 pm local each day from 2025-01-01, every routine report of the four days before the clock; the AirNow reading at 21 UTC each day and every hour of the four days before the clock; every VTEC event for the area\'s zone and every Air Quality Alert message naming it; the 12 UTC GFS and NAM MOS runs of the 30 days before the clock and the 00 and 12 UTC runs of the last three days, replayed through Gustline; the seed keeps the runs of the last 36 hours and the first 36 hours of each run a past notice was made from. The scenario week carries the same kinds as events.',
    product_counts: [],
    ...(previous.leak_scan ? {leak_scan: previous.leak_scan} : {}),
    note: 'Sources (URL, licence, collection.collected_at) are declared once, in contribution/dataset.json and examples/packs/dataset.json; this file refers to them by source_id. local_collection and leak_scan are written by collect_stats.py from the raw folder (kept on the contributor\'s machine).',
    clocks: Object.fromEntries(built.map(([name, p]) => [`examples/packs/${name}/seed.json`, p.now])),
    product_domains: ['weather.gov', 'airnow.gov']};
}

function recordKinds(built, labels) {
  const count = (kind, path) => built.reduce((a, [, p]) => a + p.seed[path].length, 0);
  const tally = (path, idf) => {
    const c = {real: 0, mixed: 0, filled: 0, synthetic: 0};
    for (const [, p] of built) for (const r of p.seed[path]) { const l = labels[r[idf]]; if (l) c[l.label]++; }
    return `${c.real} / ${c.mixed} / ${c.filled} / ${c.synthetic}`;
  };
  const rows = [
    ['observations', 'yes', 'no', 'nws-asos (IEM ASOS archive)', 'observations', 'observation_id', ''],
    ['air_observations', 'yes', 'no', 'epa-airnow-hourly', 'air_observations', 'observation_id', ''],
    ['issuances (forecasts)', 'yes', 'no', 'nws-mos-gfs, nws-mos-nam (to 2026-11-03), nws-nbm (after); discussions nws-afd', 'issuances', 'issuance_id', ''],
    ['air_issuances (air forecasts)', 'yes', 'no', 'filled from epa-airnow-daily', 'air_issuances', 'issuance_id', 'filled: no archive of the agencies\' forecasts'],
    ['alerts', 'yes', 'no', 'nws-vtec, nws-aqa', 'alerts', 'alert_id', ''],
    ['places', 'yes', 'no', '', 'places', 'place_id', 'invented names (approved scope)'],
    ['saved_places', 'no', 'no', '', 'saved_places', 'saved_place_id', 'the account\'s own records'],
    ['rules', 'no', 'no', '', 'rules', 'rule_id', 'the account\'s own records'],
    ['notifications', 'no', 'no', '', 'notifications', 'notification_id', 'made by replaying the real records']];
  const L = ['# Record kinds: Gustline, mirroring weather.gov', '',
    `Collected: ${COLLECTED} (raw files on the contributor's machine). Seed: ${SEEDS.map(s => '`' + s + '`').join(', ')}.`,
    'Window: 2025-01-01 to 2026-12-13. Counting timezone: America/Chicago.', '',
    '| Record kind | Public? | Time-sensitive? | Source IDs | In the seed | Real / mixed / filled / synthetic | Reason if not real |', '| --- | --- | --- | --- | ---: | --- | --- |',
    ...rows.map(([name, pub, ts, src, p, idf, why]) => `| ${name} | ${pub} | ${ts} | ${src} | ${count(name, p)} | ${tally(p, idf)} | ${why} |`), '',
    'Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `collect_stats.py`.', '',
    'Real areas behind the invented zones (data only; names stay Gustline\'s own):', '',
    '| Pack | Zone | Real area | ASOS station | MOS | Forecast office | Alert zone | AirNow monitor |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  const {AREAS} = require('./real-extract.cjs');
  for (const name of PACKS) for (const z of realPacks.PACKS[name].zones) {
    const a = AREAS[z.area], mon = realPacks.PACKS[name].monitors.find(m => m.area === z.area);
    L.push(`| ${name} | ${z.name} | ${z.area} | ${a.asos} | ${a.mos} (GFS, NAM) | ${a.afd} | ${[].concat(a.ugc).join(', ')}${a.aqa ? ' + ' + a.aqa : ''} | ${mon ? a.monitor : '-'} |`);
  }
  L.push('', 'Pack weeks are real weeks: desert-storm 2026-09-20 to 09-25 (the EPZ Flood Watch issued on 20 September and extended), smoke-week 2026-07-13 to 07-20 (wildfire smoke on the Lake Michigan shore, daily Air Quality Alerts), commuter-week 2026-12-06 to 12-13 (dense fog most mornings).', '',
    'Places are not in `real-data.json`: Gustline\'s places, zones, stations and monitors are invented by the approved scope (no real place is named), so they have no collected source to check; each stands for the real area in the table above.', '',
    'Advisory notes: air forecasts are filled (the agencies publish no forecast archive), so air_issuances stay below 80% real or mixed in December 2026, the month of collection; places are invented by the approved scope. The full-window coverage and loading evidence is in `evidence/coverage.md`.', '');
  return L.join('\n');
}

// ---- Example pictures: the saved source lines beside the stored record ----
async function examples(ids) {
  const RAW = process.env.GUSTLINE_RAW || path.join(process.env.HOME || '', 'PALE-raw/gustline');
  const built = PACKS.map(n => [n, realPacks.build(realPacks.PACKS[n])]);
  let rootDir = root; while (!fs.existsSync(path.join(rootDir, 'runtime'))) rootDir = path.dirname(rootDir);
  const {chromium} = require(require.resolve('playwright', {paths: [rootDir]}));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']}), page = await browser.newPage({viewport: {width: 1400, height: 900}});
  fs.mkdirSync(path.join(dir, 'examples'), {recursive: true});
  const esc = s => String(s).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
  for (const id of ids) {
    const [name, p] = built.find(([, b]) => b.provenance.has(id)) || [];
    if (!p) { console.log('not found', id); continue; }
    const pv = p.provenance.get(id), kind = pv.kind, record = p.seed[kind].find(r => (r.observation_id || r.issuance_id || r.alert_id) === id);
    const raw = fs.readFileSync(path.join(RAW, pv.src), pv.src.endsWith('.json') ? 'utf8' : 'latin1');
    let excerpt;
    if (kind === 'observations') {
      const t = new Date(Date.parse(record.observed_at)).toISOString().slice(0, 16).replace('T', ' '), lines = raw.split('\n');
      excerpt = [lines[0], ...lines.filter(l => l.includes(',' + t + ','))].join('\n');
    } else if (kind === 'air_observations') {
      const aqsid = require('./real-extract.cjs').AREAS[realPacks.PACKS[name].monitors.find(m => m.monitor_id === record.monitor_id).area].monitor;
      excerpt = raw.split('\n').filter(l => l.includes('|' + aqsid + '|')).join('\n');
    } else if (kind === 'issuances') {
      const [, d8, hh] = id.match(/-(\d{8})-(\d{2})z/), run = `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)} ${hh}:00`, lines = raw.split('\n');
      excerpt = [lines[0], ...lines.filter(l => l.startsWith(run)).slice(0, 26)].join('\n');
    } else if (kind === 'alerts') {
      const ev = pv.src.endsWith('.json') ? JSON.parse(raw) : null;
      excerpt = ev ? [ev.report, ...(ev.svs || [])].map(x => x.text).join('\n\n----\n\n').slice(0, 5000) : raw.slice(0, 5000);
    } else excerpt = raw.slice(0, 4000);
    const html = `<!doctype html><meta charset="utf-8"><style>body{font:13px/1.35 Arial;margin:16px}h1{font-size:16px}.g{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;word-break:break-word;background:#f6f6f6;border:1px solid #ccc;padding:10px;font:11px/1.3 monospace;margin:0}h2{font-size:14px;margin:0 0 6px}</style>
<h1>${esc(id)} (${esc(kind)}, ${esc(name)})</h1><div class="g"><div><h2>Saved source: ${esc(pv.src)}</h2><p>SHA-256 ${esc(p.sources[pv.src])}, collected ${COLLECTED}. No business or person is named in the source.</p><pre>${esc(excerpt)}</pre></div>
<div><h2>Stored record (seed ${esc(name)})</h2><pre>${esc(JSON.stringify(record, null, 1).slice(0, 6000))}</pre></div></div>`;
    await page.setContent(html);
    await page.screenshot({path: path.join(dir, 'examples', id + '.png'), fullPage: true});
    console.log('wrote', id);
  }
  await browser.close();
}

if (require.main === module) {
  if (process.argv[2] === '--examples') examples(process.argv.slice(3)).catch(e => { console.error(e); process.exit(1); });
  else {
    const built = PACKS.map(n => [n, realPacks.build(realPacks.PACKS[n])]);
    fs.mkdirSync(dir, {recursive: true});
    const labels = labelsFor(built), mpath = path.join(dir, 'real-data.json');
    const previous = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : {};
    fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify(labels) + '\n');
    fs.writeFileSync(mpath, JSON.stringify(manifest(built, previous), null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'record-kinds.md'), recordKinds(built, labels));
    console.log(`labels ${Object.keys(labels).length}`);
  }
}
module.exports = {labelsFor};

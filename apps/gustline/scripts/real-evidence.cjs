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
const COLLECTED = '2026-12-16';
const PACKS = ['default', 'desert-storm', 'smoke-week', 'commuter-week'];
const seedFile = name => (name === 'default' ? 'fixtures/default.json' : `examples/packs/${name}/seed.json`);
// The scenario weeks' records (event payloads), gathered per kind so they are labelled and checked like seed records.
const SCENARIO = 'evidence/data/scenario-records.json';
const SEEDS = [...PACKS.map(seedFile), SCENARIO];

const sourceOf = file => (/^(asos2?|metar)\//.test(file) ? 'nws-asos' : file.startsWith('airnow-hourly/') ? 'epa-airnow-hourly' : file.startsWith('airnow-daily/') ? 'epa-airnow-daily'
  : file.startsWith('mos/') ? 'nws-mos-gfs' : file.startsWith('pfm/') ? 'nws-pfm' : file.startsWith('zfp/') ? 'nws-zfp' : file.startsWith('vtec/') ? 'nws-vtec' : file.startsWith('aqa/') ? 'nws-aqa'
  : file.startsWith('afd/') ? 'nws-afd' : null);
const PRIVATE = {saved_places: 'the person\'s own saved places and labels; the product never publishes them',
  rules: 'the person\'s own alert rules', notifications: 'notices Gustline made for this account by replaying the real records through its own handlers'};
const MIXED = {
  office: [['hourly.cloud_pct', 'hourly.precip_prob_pct'], 'The office\'s own forecast as issued: PFM values at their printed times, its Max/Min, the ZFP words, the ZFP and AFD texts. Two values are set from categories: cloud cover at the middle of the printed category\'s NWS range, and each PoP 12hr on the columns of its 12 hours.'],
  model: [['hourly.cloud_pct', 'hourly.visibility_km', 'daily'], 'GFS MOS values as printed at their 3-hourly times; cloud and visibility categories are set at the middle of their range, and the daily high, low and chance of precipitation are taken from those 3-hourly values.'],
  alerts: [['urgency', 'certainty', 'areas'], 'Every product of the event with its headline, description, precautionary text, issuing office and times as issued. Urgency and certainty are not in the text products and follow the VTEC significance; the areas name the invented zone that stands for the real one.']};
const TRIMMED = {issuances: ' Trimmed in the seed: an older forecast keeps its first 36 hours of values and its daily highs and lows, without words or text products.',
  alerts: ' Trimmed in the seed: products older than 30 days keep their headline and times, without the description and precautionary text.'};
const mainFile = src => String(src).split('+')[0];

function labelsFor(built) {
  const labels = {};
  for (const [name, p] of built) {
    const sha = p.sources;
    const put = (id, label) => { labels[id] = label; };
    for (const pl of p.seed.places) put(pl.place_id, {label: 'synthetic', reason: 'The person\'s own places: zone and place names are invented (approved scope). Each place is linked to the real station and monitor of its area, with their real names.'});
    for (const [kind, reason] of Object.entries(PRIVATE)) {
      for (const r of p.seed[kind]) put(kind === 'saved_places' ? r.saved_place_id : kind === 'rules' ? r.rule_id : r.notification_id, {label: 'synthetic', reason});
    }
    for (const [id, pv] of p.provenance) {
      const file = mainFile(pv.src), source_id = sourceOf(file), base = {source_id, collected_at: COLLECTED, page_sha256: sha[file]};
      const also = [...String(pv.src).split('+').slice(1), ...(pv.extra || [])].filter(f => sha[f]).map(f => `${f} (${sourceOf(f)}, sha256 ${sha[f]})`);
      const more = also.length ? ` Also from ${also.join('; ')}.` : '';
      if (pv.kind === 'air_issuances') put(id, {label: 'filled', based_on: `${source_id} ${file}: the real 24-hour PM2.5 and 8-hour ozone of the forecast days (no archive of the agency forecasts); the record's basis field says so`});
      else if (pv.kind === 'issuances') { const m = MIXED[pv.office ? 'office' : 'model']; put(id, {label: 'mixed', ...base, fields: m[0], reason: m[1] + (pv.trimmed ? TRIMMED.issuances : '') + more}); }
      else if (pv.kind === 'alerts') put(id, {label: 'mixed', ...base, fields: pv.trimmed ? [...MIXED.alerts[0], 'versions.description', 'versions.instruction'] : MIXED.alerts[0], reason: MIXED.alerts[1] + (pv.trimmed ? TRIMMED.alerts : '')});
      else put(id, {label: 'real', ...base, ...(more ? {note: more.trim()} : {})});
    }
  }
  return labels;
}
// The scenario weeks' records, as events carry them: observations, readings and forecasts as records, alert versions per alert.
function scenarioRecords(built) {
  const out = {observations: [], air_observations: [], issuances: [], air_issuances: [], alerts: []}, alerts = new Map();
  const KIND = {'weather.observation_recorded': 'observations', 'air.observation_recorded': 'air_observations', 'weather.forecast_issued': 'issuances', 'air.forecast_issued': 'air_issuances'};
  for (const [, p] of built) for (const e of p.events) {
    if (e.operation === 'alert.published') { const {alert_id, ...v} = e.payload; if (!alerts.has(alert_id)) alerts.set(alert_id, {alert_id, versions: []}); alerts.get(alert_id).versions.push(v); }
    else if (KIND[e.operation]) out[KIND[e.operation]].push(e.payload);
  }
  out.alerts = [...alerts.values()];
  // Events carry no account records: the scenario weeks' saved places, rules and notifications live in the seeds.
  return {...out, saved_places: [], rules: [], notifications: []};
}

function manifest(built, previous) {
  const kinds = [
    {kind: 'observations', path: 'observations', id_field: 'observation_id', date_field: 'observed_at', public: true},
    {kind: 'air_observations', path: 'air_observations', id_field: 'observation_id', date_field: 'observed_at', public: true},
    {kind: 'issuances', path: 'issuances', id_field: 'issuance_id', date_field: 'issued_at', public: true, text_fields: ['products', 'daily'], text_policy: 'licensed'},
    {kind: 'air_issuances', path: 'air_issuances', id_field: 'issuance_id', date_field: 'issued_at', public: true},
    {kind: 'alerts', path: 'alerts', id_field: 'alert_id', date_field: null, public: true, text_fields: ['versions'], text_policy: 'licensed'},
    {kind: 'saved_places', path: 'saved_places', id_field: 'saved_place_id', date_field: 'created_at', public: false, reason: PRIVATE.saved_places},
    {kind: 'rules', path: 'rules', id_field: 'rule_id', date_field: 'created_at', public: false, reason: PRIVATE.rules},
    {kind: 'notifications', path: 'notifications', id_field: 'notification_id', date_field: 'created_at', public: false, reason: PRIVATE.notifications}];
  return {schema: 'pale.real-data.v1', app: 'gustline', timezone: 'America/Chicago', product: 'weather.gov (National Weather Service), with EPA AirNow readings',
    seed_files: SEEDS, labels: 'evidence/data/labels.json', kinds,
    ...(previous.local_collection ? {local_collection: previous.local_collection} : {}),
    ...(previous.local_distributions ? {local_distributions: previous.local_distributions} : {}),
    selection: 'Per seed and per real area: the ASOS report nearest 3 pm local each day from 2025-01-01 (2026-01-01 for the default seed), every report of the four days before the clock; the AirNow reading at 21 UTC each day and every hour from four days before the clock; every VTEC event for the area\'s zone and every Air Quality Alert message naming it; the office forecast (PFM, ZFP, AFD) of one afternoon a day and the 12 UTC GFS MOS run of the 30 days before the clock, and every issuance of the last three days, replayed through Gustline. The seed keeps whole the forecasts of the last 36 hours and the alert products of the last 30 days (older ones trimmed, labelled so). The scenario weeks carry the same kinds as events; their records are gathered in evidence/data/scenario-records.json.',
    product_counts: [],
    ...(previous.leak_scan ? {leak_scan: previous.leak_scan} : {}),
    public_names: 'Stations, AirNow monitors, air agencies and NWS offices keep their real public names and codes, as the review of 2026-12-17 asked (item 5): they are government facilities, not businesses or people, so their codes are not identifying_fields and the leak scan does not search for them. Zones and places, the account-level names, stay invented.',
    note: 'Sources (URL, licence, collection.collected_at) are declared once, in contribution/dataset.json and examples/packs/dataset.json; this file refers to them by source_id. local_collection and leak_scan are written by collect_stats.py from the raw folder (kept on the contributor\'s machine).',
    clocks: {...Object.fromEntries(built.map(([name, p]) => [seedFile(name), p.now])), [SCENARIO]: built.map(([, p]) => p.events.at(-1)?.at).filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1)},
    product_domains: ['weather.gov', 'airnow.gov']};
}

function recordKinds(built, labels, scenario) {
  const seeds = [...built.map(([, p]) => p.seed), scenario];
  const count = path => seeds.reduce((a, x) => a + (x[path] || []).length, 0);
  const tally = (path, idf) => {
    const c = {real: 0, mixed: 0, filled: 0, synthetic: 0};
    for (const x of seeds) for (const r of x[path] || []) { const l = labels[r[idf]]; if (l) c[l.label]++; }
    return `${c.real} / ${c.mixed} / ${c.filled} / ${c.synthetic}`;
  };
  const rows = [
    ['observations', 'yes', 'no', 'nws-asos (IEM ASOS archive and the raw METAR); station names nws-station-names', 'observations', 'observation_id', ''],
    ['air_observations', 'yes', 'no', 'epa-airnow-hourly; monitor names epa-airnow-sites', 'air_observations', 'observation_id', ''],
    ['issuances (forecasts)', 'yes', 'no', 'Regional Weather Office: nws-pfm, nws-zfp, nws-afd; Gustline model: nws-mos-gfs', 'issuances', 'issuance_id', 'mixed: categories set at the middle of their range'],
    ['air_issuances (air forecasts)', 'yes', 'no', 'filled from epa-airnow-daily', 'air_issuances', 'issuance_id', 'filled: no archive of the agencies\' forecasts'],
    ['alerts', 'yes', 'no', 'nws-vtec, nws-aqa', 'alerts', 'alert_id', 'mixed: urgency and certainty follow the VTEC significance; areas name the invented zone'],
    ['places', 'yes', 'no', '', 'places', 'place_id', 'invented names (approved scope)'],
    ['saved_places', 'no', 'no', '', 'saved_places', 'saved_place_id', 'the account\'s own records'],
    ['rules', 'no', 'no', '', 'rules', 'rule_id', 'the account\'s own records'],
    ['notifications', 'no', 'no', '', 'notifications', 'notification_id', 'made by replaying the real records']];
  const L = ['# Record kinds: Gustline, mirroring weather.gov', '',
    `Collected: ${COLLECTED} (raw files on the contributor's machine). Seeds: ${SEEDS.map(s => '`' + s + '`').join(', ')} (the last gathers the scenario weeks' event records).`,
    'Window: 2025-01-01 to 2026-12-13. Counting timezone: America/Chicago.', '',
    '| Record kind | Public? | Time-sensitive? | Source IDs | Records | Real / mixed / filled / synthetic | Reason if not real |', '| --- | --- | --- | --- | ---: | --- | --- |',
    ...rows.map(([name, pub, ts, src, p, idf, why]) => `| ${name} | ${pub} | ${ts} | ${src} | ${count(p)} | ${tally(p, idf)} | ${why} |`), '',
    'Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `collect_stats.py`.', '',
    'The real area behind each invented zone (station, office and monitor names are the sources\' own):', '',
    '| Seed | Zone | ASOS station | Forecast office (PFM point) | Alert zone | AirNow monitor (agency) |', '| --- | --- | --- | --- | --- | --- |'];
  const {AREAS} = require('./real-extract.cjs');
  for (const name of PACKS) for (const z of realPacks.PACKS[name].zones) {
    const a = AREAS[z.area];
    L.push(`| ${name} | ${z.name} | ${a.mos} ${a.station_name} | ${a.office_name}${a.pfm ? ` (${a.pfm})` : ' (no PFM point: model only)'} | ${[].concat(a.ugc).join(', ')}${a.aqa ? ' + ' + a.aqa : ''} | ${a.monitor ? `${a.monitor} ${a.monitor_name} (${a.air_agency})` : '-'} |`);
  }
  L.push('', 'The default seed is Ana Reyes\'s account at the shared initial time 2026-11-18 09:00 PST (heavy rain and a Wind Advisory in the Sacramento Valley). Pack weeks are real weeks: desert-storm 2026-09-20 to 09-25 (the EPZ Flood Watch issued on 20 September and extended), smoke-week 2026-07-13 to 07-20 (wildfire smoke on the Lake Michigan shore, daily Air Quality Alerts), commuter-week 2026-12-06 to 12-13 (dense fog most mornings).', '',
    'Places are not in `real-data.json`: their names are invented by the approved scope, so they have no collected source to check; each is linked to the real station and monitor of its area.', '',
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
    const pv = p.provenance.get(id), kind = pv.kind, record = [...p.seed[kind], ...p.events.map(e => e.payload)].find(r => (r.observation_id || r.issuance_id || r.alert_id) === id);
    const file = mainFile(pv.src), raw = fs.readFileSync(path.join(RAW, file), file.endsWith('.json') ? 'utf8' : 'latin1');
    let excerpt;
    if (kind === 'observations') {
      const t = new Date(Date.parse(record.observed_at)).toISOString().slice(0, 16).replace('T', ' '), lines = raw.split('\n');
      excerpt = [lines[0], ...lines.filter(l => l.includes(',' + t + ','))].join('\n');
      const metar = String(pv.src).split('+')[1];
      if (metar) excerpt += '\n\n' + metar + ':\n' + fs.readFileSync(path.join(RAW, metar), 'latin1').split('\n').filter(l => l.includes(',' + t + ',')).join('\n');
    } else if (kind === 'air_observations') {
      const aqsid = record.monitor_id.replace(/^mon-/, '');
      excerpt = raw.split('\n').filter(l => l.includes('|' + aqsid + '|')).join('\n');
    } else if (kind === 'issuances' && /-pfm-/.test(id)) {
      // The office's PFM product of that issue time, cut to the point's matrix.
      const {issuedOf} = require('./real-office.cjs'), {AREAS} = require('./real-extract.cjs');
      const [, stampUtc] = id.match(/-pfm-(\d{12})-/), t = Date.UTC(+stampUtc.slice(0, 4), +stampUtc.slice(4, 6) - 1, +stampUtc.slice(6, 8), +stampUtc.slice(8, 10), +stampUtc.slice(10, 12));
      const zone = realPacks.PACKS[name].zones.find(z => z.zone_id === record.zone_id), point = AREAS[zone.area].pfm;
      const product = raw.split('\x01').map(x => x.replace(/\r/g, '')).find(x => x.includes('\n' + point) && issuedOf(x) === t) || '';
      const at = product.indexOf('\n' + point);
      excerpt = product.slice(0, product.indexOf('\n\n', product.indexOf('Point Forecast Matrices') + 10)) + '\n...\n' + product.slice(at, product.indexOf('$$', at) + 2);
    } else if (kind === 'issuances') {
      const [, d8, hh] = id.match(/-(\d{8})-(\d{2})z/), run = `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)} ${hh}:00`, lines = raw.split('\n');
      excerpt = [lines[0], ...lines.filter(l => l.startsWith(run)).slice(0, 26)].join('\n');
    } else if (kind === 'alerts') {
      const ev = file.endsWith('.json') ? JSON.parse(raw) : null;
      excerpt = ev ? [ev.report, ...(ev.svs || [])].map(x => x.text).join('\n\n----\n\n').slice(0, 5000) : raw.slice(0, 5000);
    } else excerpt = raw.slice(0, 4000);
    const html = `<!doctype html><meta charset="utf-8"><style>body{font:13px/1.35 Arial;margin:16px}h1{font-size:16px}.g{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;word-break:break-word;background:#f6f6f6;border:1px solid #ccc;padding:10px;font:11px/1.3 monospace;margin:0}h2{font-size:14px;margin:0 0 6px}</style>
<h1>${esc(id)} (${esc(kind)}, ${esc(name)})</h1><div class="g"><div><h2>Saved source: ${esc(pv.src)}</h2><p>SHA-256 ${esc(p.sources[file])}, collected ${COLLECTED}. No business or person is named in the source.</p><pre>${esc(excerpt)}</pre></div>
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
    const labels = labelsFor(built), mpath = path.join(dir, 'real-data.json'), scenario = scenarioRecords(built);
    const previous = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : {};
    fs.writeFileSync(path.join(root, SCENARIO), '{\n' + Object.entries(scenario).map(([k, v]) => `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]`).join(',\n') + '\n}\n');
    fs.writeFileSync(path.join(dir, 'labels.json'), JSON.stringify(labels) + '\n');
    fs.writeFileSync(mpath, JSON.stringify(manifest(built, previous), null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'record-kinds.md'), recordKinds(built, labels, scenario));
    console.log(`labels ${Object.keys(labels).length}`);
  }
}
module.exports = {labelsFor};

'use strict';
// Builds the delivery dataset from the raw public extracts plus the synthetic
// household. Usage:
//   node dev/build-seed.cjs <raw-dir> [--as-of <instant>] [--region puget-sound]
// Writes data/evaluation/{seed,clock,manifest}.json and evidence/data/places.json.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const S = require('./sources.cjs');
const ref = require('./reference.cjs');
const fx = require('./build-fixtures.cjs');
const t = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const LAKE_COUNT = 85;
const MUST = ['L1467', 'L3273', 'L3327'];
// Marine areas 5-13 with the GNIS feature used as each area's point.
const MARINE = [
  ['5', 'Marine Area 5 (Sekiu and Pillar Point)', 'Clallam Bay', ['Sekiu', 'Area 5']],
  ['6', 'Marine Area 6 (East Juan de Fuca Strait)', 'Port Angeles Harbor', ['Port Angeles', 'Area 6']],
  ['7', 'Marine Area 7 (San Juan Islands)', 'San Juan Channel', ['San Juan Islands', 'Area 7']],
  ['8-1', 'Marine Area 8-1 (Deception Pass, Hope Island and Skagit Bay)', 'Skagit Bay', ['Skagit Bay', 'Area 8-1']],
  ['8-2', 'Marine Area 8-2 (Port Susan and Port Gardner)', 'Port Susan', ['Port Susan', 'Port Gardner', 'Area 8-2']],
  ['9', 'Marine Area 9 (Admiralty Inlet)', 'Admiralty Inlet', ['Admiralty Inlet', 'Area 9']],
  ['10', 'Marine Area 10 (Seattle-Bremerton)', 'Elliott Bay', ['Seattle-Bremerton', 'Area 10']],
  ['11', 'Marine Area 11 (Tacoma-Vashon)', 'Commencement Bay', ['Tacoma-Vashon', 'Area 11']],
  ['12', 'Marine Area 12 (Hood Canal)', 'Hood Canal', ['Hood Canal', 'Area 12']],
  ['13', 'Marine Area 13 (South Puget Sound)', 'Carr Inlet', ['South Puget Sound', 'Area 13']]
];
// Rivers with Puget Sound creel surveys, by catch record card code.
const RIVERS = [
  ['802', 'Carbon River', 'Pierce'], ['804', 'Puyallup River', 'Pierce'], ['746', 'Green River', 'King', 'Green/Duwamish River'],
  ['844', 'Skykomish River', 'Snohomish'], ['850', 'Snohomish River', 'Snohomish'], ['852', 'Snoqualmie River', 'King'],
  ['876', 'Stillaguamish River', 'Snohomish'], ['872', 'North Fork Stillaguamish River', 'Snohomish', 'Stillaguamish River, North Fork'],
  ['874', 'South Fork Stillaguamish River', 'Snohomish', 'Stillaguamish River, South Fork']
];
const CRC_LAKES = {'Lake Washington|King': '762', 'Lake Sammamish|King': '763'};
const pick = (idx, name, county, classes) => (idx.byName.get(name) || []).find(x => (!county || x.county === county) && (!classes || classes.includes(x.cls))) || null;
function waters(raw) {
  const idx = S.gnisIndex(raw), plants = S.plants(raw), report = [], out = [];
  const loc = (g, how) => ({lat: Math.round(g.lat * 1e5) / 1e5, lon: Math.round(g.lon * 1e5) / 1e5, source: 'gnis', source_id: g.gnis_id, name: g.name + (how ? '' : '')});
  for (const [code, name, feature, aliases] of MARINE) {
    const g = pick(idx, feature, null, ['Bay', 'Channel', 'Sea']);
    out.push({water_id: 'ma-' + code, kind: 'marine_area', name, county: null, wdfw_code: code, crc_area: code, region_id: 'puget-sound', parent_id: null,
      location: {...loc(g), name: feature + ' (GNIS point used for the area)'}, acres: null, map: null, photo: null, aliases, species_focus: ['coho', 'chinook', 'pink', 'dungeness_crab'], label: 'real'});
    report.push({water_id: 'ma-' + code, wdfw: name, gnis_name: g.name, gnis_id: g.gnis_id, gnis_class: g.cls, how: 'namesake feature'});
  }
  for (const [code, name, county, alias] of RIVERS) {
    const g = pick(idx, name, county, ['Stream']) || pick(idx, name, null, ['Stream']);
    const id = 'w-' + S.slug(name);
    out.push({water_id: id, kind: 'river', name, county, wdfw_code: null, crc_area: code, region_id: 'puget-sound', parent_id: null, location: loc(g), acres: null,
      map: null, photo: null, aliases: alias ? [alias] : [], species_focus: ['coho', 'chinook', 'pink', 'steelhead'], label: 'real'});
    report.push({water_id: id, wdfw: name + ' (CRC ' + code + ')', gnis_name: g.name, gnis_id: g.gnis_id, gnis_class: g.cls, how: 'GNIS stream (mouth point)'});
  }
  // Lakes: ranked by legal-size trout plants in the four counties, 2025-2026.
  const groups = new Map();
  for (const p of plants) {
    if (!S.COUNTIES.includes(p.county) || !p.geo_code?.startsWith('L') || p.species_type !== 'Trout/Kokanee') continue;
    if (!groups.has(p.geo_code)) groups.set(p.geo_code, {geo_code: p.geo_code, county: p.county, names: new Map(), legals: 0, total: 0});
    const gr = groups.get(p.geo_code);
    gr.names.set(p.location, (gr.names.get(p.location) || 0) + 1); gr.total++; if (p.lifestage === 'Legals') gr.legals++;
  }
  const ranked = [...groups.values()].sort((a, b) => (MUST.includes(b.geo_code) - MUST.includes(a.geo_code)) || b.legals - a.legals || b.total - a.total || a.geo_code.localeCompare(b.geo_code));
  const lakes = [];
  for (const gr of ranked) {
    if (lakes.length >= LAKE_COUNT) break;
    const location = [...gr.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const m = S.matchLake(idx, location, gr.county);
    if (!m.match) { report.push({water_id: null, wdfw: location, wdfw_code: gr.geo_code, county: gr.county, how: 'not placed: ' + m.how}); continue; }
    lakes.push({gr, location, g: m.match, how: m.how});
  }
  const names = new Map();
  for (const l of lakes) names.set(l.g.name, (names.get(l.g.name) || 0) + 1);
  for (const l of [...lakes, ...Object.keys(CRC_LAKES).map(k => ({crc: k}))]) {
    if (l.crc) {
      const [name, county] = l.crc.split('|'), g = pick(idx, name, county, ['Lake']);
      if (lakes.some(x => x.g.name === name && x.gr.county === county)) continue;
      out.push({water_id: 'w-' + S.slug(name), kind: 'lake', name, county, wdfw_code: null, crc_area: CRC_LAKES[l.crc], region_id: 'puget-sound', parent_id: null,
        location: loc(g), acres: null, map: null, photo: null, aliases: [], species_focus: ['coho', 'sockeye', 'cutthroat_trout', 'smallmouth_bass'], label: 'real'});
      report.push({water_id: 'w-' + S.slug(name), wdfw: name + ' (CRC ' + CRC_LAKES[l.crc] + ')', gnis_name: g.name, gnis_id: g.gnis_id, gnis_class: g.cls, how: 'GNIS lake'});
      continue;
    }
    const id = 'w-' + S.slug(l.g.name) + (names.get(l.g.name) > 1 ? '-' + S.slug(l.gr.county) : '');
    const crc = CRC_LAKES[l.g.name + '|' + l.gr.county] || null;
    out.push({water_id: id, kind: 'lake', name: l.g.name, county: l.gr.county, wdfw_code: l.gr.geo_code, crc_area: crc, region_id: 'puget-sound', parent_id: null,
      location: loc(l.g), acres: null, map: null, photo: null, aliases: [...l.gr.names.keys()], species_focus: ['rainbow_trout'], label: 'real'});
    report.push({water_id: id, wdfw: l.location, wdfw_code: l.gr.geo_code, county: l.gr.county, gnis_name: l.g.name, gnis_id: l.g.gnis_id, gnis_class: l.g.cls, how: l.how,
      legal_plants: l.gr.legals});
  }
  return {waters: out, report, plants};
}
function stocking(plants, ws) {
  const byCode = new Map(ws.filter(w => w.wdfw_code && w.kind === 'lake').map(w => [w.wdfw_code, w]));
  const rows = [], seen = new Map();
  for (const p of plants) {
    const w = byCode.get(p.geo_code);
    if (!w || !p.species || !p.released_on) continue;
    const base = 'fp-' + p.released_on + '-' + p.geo_code.toLowerCase() + '-' + p.species.replace(/_/g, '');
    const n = (seen.get(base) || 0) + 1; seen.set(base, n);
    rows.push({plant_id: base + (n > 1 ? '-' + n : ''), water_id: w.water_id, species: p.species, count: p.count, fish_per_lb: p.fish_per_lb, released_on: p.released_on,
      facility: p.facility, lifestage: p.lifestage});
  }
  return rows;
}
function creel(raw, ws) {
  const byArea = new Map(ws.filter(w => w.crc_area && w.kind !== 'marine_area').map(w => [w.crc_area, w]));
  const rows = [], seen = new Map();
  for (const s of S.creel(raw)) {
    const w = byArea.get(s.crc_area);
    if (!w || !s.survey_date || s.survey_date < '2025-01-01' || s.survey_date > '2026-12-31') continue;
    const base = 'cs-' + s.survey_date + '-' + s.crc_area + '-' + S.slug(s.fishery || 'survey').slice(0, 40);
    const n = (seen.get(base) || 0) + 1; seen.set(base, n);
    rows.push({survey_id: base + (n > 1 ? '-' + n : ''), water_id: w.water_id, crc_area: s.crc_area, site: s.water_body || null, fishery: s.fishery || null,
      survey_date: s.survey_date, anglers: s.anglers, catch: s.catch});
  }
  return rows;
}
function dealers(raw) {
  return S.dealers(raw, S.COUNTIES).map((d, i) => ({dealer_id: 'dl-' + String(i + 1).padStart(3, '0'), name: d.name, city: d.city.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()), county: d.county}));
}
// Pamphlet rows for the evaluation seed: statewide rules for every edition, Lake
// Geneva and Marine Area 9 salmon (the same encoders as the smoke fixture).
// Pamphlet rows: statewide lake and marine defaults and Marine Area 9 salmon (the
// smoke-fixture encoders), statewide river defaults, and each scoped lake's
// special rules parsed from the three editions (dev/pamphlet.cjs).
function pamphletRules(raw, ws) {
  const P = require('./pamphlet.cjs');
  const base = fx.base().pamphlet_rules.filter(r => !r.rule_id.startsWith('geneva-'));
  const river = [];
  for (const ed of ['2024-25', '2025-26', '2026-27']) {
    const season = P.periods('Sat. before Memorial Day-Oct. 31', ed);
    const R = (id, target, x) => ({rule_id: id + '-' + ed, edition: ed, water_id: null, default_for: 'river', target, open_periods: x.periods || season,
      season_text: x.season_text || 'Sat. before Memorial Day-Oct. 31', daily_limit: x.daily_limit ?? null, min_size_in: x.min_size_in ?? null, marked_only: !!x.marked_only,
      retain: x.retain !== false, gear: null, notes: x.notes || null, page: '23', limits_from_statewide: false});
    river.push(R('sw-river-trout', 'trout', {daily_limit: 2, min_size_in: 8, notes: 'Rivers and streams: trout min. size 8 in., daily limit 2.'}),
      R('sw-river-gamefish', 'game_fish', {}), R('sw-river-steelhead', 'steelhead', {daily_limit: 2, min_size_in: 20, marked_only: true, notes: 'Release all wild steelhead. Min. size 20 in.'}),
      R('sw-river-salmon', 'salmon', {periods: [], season_text: 'Closed unless listed in Special Rules or opened by emergency rule', retain: false}));
  }
  const lakes = ws.filter(w => w.kind === 'lake'), report = [];
  const parsed = [['2024-25', 'p24-layout.txt'], ['2025-26', 'p25-layout.txt'], ['2026-27', 'p26-layout.txt']].flatMap(([ed, f]) => {
    const r = P.parse(path.join(raw, 'pamphlet', f), ed, lakes); report.push(...r.report); return r.rules;
  });
  // River special rules (by reach) are not encoded yet; until they are, river rules
  // read as "unknown" except where an emergency rule applies, instead of the
  // statewide defaults, which the special rules override for every scoped river.
  void river;
  return {rules: [...base, ...parsed], report};
}
function ruleEvents(raw, ws) {
  const wsr = require('./wsr.cjs').parseAll(raw, ws);
  const events = [];
  for (const r of wsr.rules) {
    const {rescinded, label, recorded_at, ...rest} = r;
    const payload = {...rest, reason: rest.reason || undefined, citation: rest.citation};
    if (!payload.reason) delete payload.reason;
    if (payload.effective_until === null) delete payload.effective_until;
    events.push({event_id: 'wsr-pub-' + r.rule_id, at: r.published_at, operation: 'creelpass.rule.published', payload});
    if (rescinded) events.push({event_id: 'wsr-resc-' + r.rule_id, at: rescinded.published_at, operation: 'creelpass.rule.rescinded',
      payload: {rule_id: r.rule_id, effective_at: rescinded.effective_at, summary: rescinded.summary}});
  }
  events.sort((a, b) => t.ms(a.at) - t.ms(b.at) || (a.operation === 'creelpass.rule.published' ? -1 : 1));
  return {events, wsr};
}
function assemble(raw, {asOf = '2026-12-31T23:59:00-08:00'} = {}) {
  const w = waters(raw), idx = S.gnisIndex(raw), pam = pamphletRules(raw, w.waters);
  const home = pick(idx, 'Auburn', 'King', ['Populated Place', 'Civil']);
  const fixture = fx.base();
  const data = {...fixture,
    account: {label: 'Halvorsen household', home: {name: 'Auburn', county: 'King', state: 'WA', lat: home.lat, lon: home.lon, source: 'gnis', source_id: home.gnis_id},
      time_zone: 'America/Los_Angeles', dataset: 'creelpass-evaluation puget-sound'},
    members: fixture.members, waters: w.waters, pamphlet_rules: pam.rules, emergency_rules: [],
    stocking: stocking(w.plants, w.waters).filter(p => p.released_on <= t.localDate(asOf)),
    creel: creel(raw, w.waters).filter(c => c.survey_date <= t.localDate(asOf)), dealers: dealers(raw)};
  const {driver} = require('./driver.cjs');
  const d = driver(data, fx.binding, {schema: false});
  const {events, wsr} = ruleEvents(raw, w.waters);
  const log = require('./household.cjs').simulate(d, {dealers: data.dealers, ruleEvents: events, asOf});
  const seed = d.data;
  // The generation run's activity rows are not task history; a run records its own.
  seed.quotes = []; seed.previews = []; seed.cart = {items: [], updated_at: null}; seed.activity = [];
  // Map images exported from USGS Topo (dev/collect.cjs maps), served from gui/public.
  for (const x of seed.waters) if (fs.existsSync(path.join(root, 'gui/public/maps', x.water_id + '.jpg'))) x.map = 'maps/' + x.water_id + '.jpg';
  return {seed, log, report: w.report, wsr, events, pamphlet: pam.report};
}
module.exports = {waters, stocking, creel, dealers, MARINE, RIVERS, assemble};
if (require.main === module) {
  const raw = path.resolve(process.argv[2] || '');
  const asOf = process.argv.includes('--as-of') ? process.argv[process.argv.indexOf('--as-of') + 1] : '2026-12-31T23:59:00-08:00';
  const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : path.join(root, 'data/evaluation');
  const started = Date.now();
  const r = assemble(raw, {asOf});
  const {compile} = require('../tests/schema-validator.cjs');
  const valid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  if (!valid(r.seed)) throw Error('Evaluation seed fails the seed schema');
  require('../plugin.cjs').validateSeed({app_id: 'creelpass', binding: fx.binding, virtual_now: asOf}, r.seed);
  const body = JSON.stringify(r.seed) + '\n';
  if (Buffer.byteLength(body) > 1.8 * 1024 * 1024) throw Error('Seed exceeds 1.8 MiB: ' + Buffer.byteLength(body));
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(out, 'seed.json'), body);
  fs.writeFileSync(path.join(out, 'clock.json'), JSON.stringify({virtual_now: asOf}, null, 2) + '\n');
  const ev = path.join(root, 'evidence/data'); fs.mkdirSync(ev, {recursive: true});
  fs.writeFileSync(path.join(ev, 'places.json'), JSON.stringify(r.report, null, 2) + '\n');
  fs.writeFileSync(path.join(ev, 'wsr-parse.json'), JSON.stringify({filings: r.wsr.filings.filter(f => f.sections.length).map(f => ({wsr: f.wsr, order: f.order_no, filed: f.filed, sections: f.sections.map(x => x.id),
    rules: r.wsr.rules.filter(x => x.citation.wsr_number === f.wsr).map(x => x.rule_id)})), items: r.wsr.report}, null, 1) + '\n');
  fs.writeFileSync(path.join(ev, 'household-log.json'), JSON.stringify(r.log, null, 2) + '\n');
  fs.writeFileSync(path.join(ev, 'pamphlet-parse.json'), JSON.stringify(r.pamphlet, null, 1) + '\n');
  const counts = Object.fromEntries(['waters', 'pamphlet_rules', 'emergency_rules', 'stocking', 'creel', 'dealers', 'purchases', 'privileges', 'cards', 'trips', 'notifications'].map(k => [k, r.seed[k].length]));
  console.log(JSON.stringify({bytes: Buffer.byteLength(body), counts, entries: r.seed.cards.reduce((n, c) => n + c.entries.length, 0), log: {entries: r.log.entries, breaches: r.log.breaches, skipped: r.log.skipped.length, failed: r.log.failed}, seconds: (Date.now() - started) / 1000}, null, 1));
}

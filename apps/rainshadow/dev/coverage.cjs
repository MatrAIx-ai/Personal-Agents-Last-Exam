#!/usr/bin/env node
'use strict';
// What was collected and what the seeds carry, by city, source and month.
//   node dev/coverage.cjs --raw DIR   count the raw pages kept under DIR into datasets/full-window/sources/collected.json
//                                     (--parsed FILE: and write a JSON line for every record counted, for the real-data check)
//   node dev/coverage.cjs             write datasets/full-window/coverage.{json,md}
//   node dev/coverage.cjs --check     exit 1 if the committed reports differ from a fresh count
//
// The raw pages stay on the machine they were collected with; collected.json holds their counts only. The counts of what is
// carried are read from the seeds (datasets/full-window/seeds), each up to its own clock, and from the labels
// (evidence/data/labels.json): a record that several seeds hold counts once. A record counts on the local date of its place:
// a forecast on the date it was issued, a station report on the date it was made, an alert on the date of its first message,
// a text product on the date in its header (UTC). The hours a forecast covers and the window a watch looks at are not
// history and are not counted. Nothing here is filled in: a date without a record has no count.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { ms, localDate, addDays } = require('../src/util.cjs');
const { PEOPLE } = require('./accounts.cjs');

const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'datasets/full-window'), COLLECTED = path.join(DIR, 'sources/collected.json');
const START = '2025-01-01', END = '2026-12-31';
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8')), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const CITIES = Object.entries(PEOPLE).filter(([, p]) => p.office).map(([slug, p]) => ({ slug, name: p.city, state: p.state, office: p.office, main: p.main }));
const SOURCES = { forecasts: 'point forecast matrices (weather.gov products, archived by the Iowa Environmental Mesonet)', guidance: 'GFS MOS guidance (Iowa Environmental Mesonet)', grid: 'National Digital Forecast Database (noaa-ndfd-pds)', reports: 'station reports, METAR (Iowa Environmental Mesonet)', alerts: 'watches, warnings and advisories, by VTEC event (Iowa Environmental Mesonet)', messages: 'VTEC events with their texts (Iowa Environmental Mesonet)', products: 'text products (Iowa Environmental Mesonet)', gauges: 'river gauges (Iowa Environmental Mesonet)' };

// A tally by office and month, and the dates seen.
const tally = () => { const by = {}, dates = {}; return { by, dates, add(office, date, n = 1) { const m = date.slice(0, 7); ((by[office] ??= {})[m] ??= 0); by[office][m] += n; (dates[office] ??= new Set()).add(date); } }; };
const total = o => Object.values(o ?? {}).reduce((a, b) => a + b, 0);

// ---- the raw pages ---------------------------------------------------------------------------------------------------------
function collect(raw, line = () => {}) {
  const N = require('./noaa.cjs'), IEM = 'noaa-nws-iem', T = require('./nws-text.cjs'), zlib = require('node:zlib'), at = p => path.join(raw, p), dirs = l => l.map(at).filter(d => fs.existsSync(d));
  const national = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'sources/national-records.json.gz'))).toString('utf8')), noaa = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'sources/noaa-records.json.gz'))).toString('utf8'));
  const places = national.world.places, placeOf = new Map(places.map(p => [p.id, p])), out = { forecasts: tally(), guidance: tally(), grid: tally(), reports: tally(), alerts: tally(), messages: tally(), products: tally(), gauges: tally() }, perPoint = {};
  const inside = d => d >= START && d <= END, point = (id, what, date) => { const p = (perPoint[id] ??= { forecasts: 0, reports: 0, report_dates: new Set(), forecast_dates: new Set() }); p[what]++; p[what === 'forecasts' ? 'forecast_dates' : 'report_dates'].add(date); };
  // Forecast matrices: every point of the ten offices in the mornings' files, and the forecasts converted from the first collection.
  const seen = new Set(), forecast = (p, t, page) => { const key = p.id + '|' + t, date = localDate(t, p.timezone); if (seen.has(key) || !inside(date)) return; seen.add(key); out.forecasts.add(p.office_id, date); point(p.id, 'forecasts', date); line('issuances', IEM, page, date, { place_id: p.id, source_id: 'nws' }); };
  for (const dir of fs.readdirSync(at('r9/daily'))) {
    const mine = places.filter(p => p.office_id === dir.slice(0, 3));
    for (const f of fs.readdirSync(at('r9/daily/' + dir))) {
      const text = fs.readFileSync(at('r9/daily/' + dir + '/' + f), 'utf8'); let h; try { h = T.header(text); } catch { continue; }
      for (const m of text.matchAll(/^\s*(\d+\.\d+)N\s+(\d+\.\d+)W\s+Elev/gm)) { const p = mine.filter(x => Math.abs(x.lat - +m[1]) < 0.09 && Math.abs(x.lon + +m[2]) < 0.09).sort((a, b) => Math.hypot(a.lat - m[1], a.lon + +m[2]) - Math.hypot(b.lat - m[1], b.lon + +m[2]))[0]; if (p) forecast(p, h.at, 'r9/daily/' + dir + '/' + f); }
    }
  }
  for (const [pages, list] of [[noaa.pages, noaa.issuances], ...Object.values(national.clocks).map(c => [national.pages, c.issuances])]) for (const i of list) {
    const p = placeOf.get(i.place_id), k = i.pages?.[0] ?? i.page; if (!p) continue;
    if (i.source_id === 'nws') forecast(p, ms(i.issued_at), pages[k]?.page);
  }
  // GFS MOS: a run of the guidance for a station.
  const stationOf = new Map(places.map(p => [p.station.id, p])), runs = new Set();
  for (const d of dirs(['mos', 'r9/maya/mos'])) for (const f of fs.readdirSync(d)) { const m = /^(K[A-Z0-9]{3})-(\d{4}-\d\d-\d\d)T(\d\d)(\d\d)Z/.exec(f), p = m && stationOf.get(m[1]); if (!p || runs.has(f)) continue; runs.add(f); const date = localDate(Date.parse(m[2] + 'T' + m[3] + ':' + m[4] + ':00Z'), p.timezone); if (inside(date)) { out.guidance.add(p.office_id, date); line('issuances', IEM, path.relative(raw, path.join(d, f)), date, { place_id: p.id, source_id: 'gfs-mos' }); } }
  // The digital forecast: one read of a point at a clock, whatever number of hours and elements.
  let gridFiles = 0, gridBytes = 0, gridValues = 0;
  for (const f of fs.readdirSync(at('r9/ndfd'))) {
    const g = readJson(at('r9/ndfd/' + f)), t = ms(g.clock);
    g.points.forEach(id => { const p = placeOf.get(id); if (!p) return; out.grid.add(p.office_id, localDate(t, p.timezone)); line('issuances', 'noaa-ndfd', 'r9/ndfd/' + f, localDate(t, p.timezone), { place_id: p.id, source_id: 'ndfd' }); });
    for (const e of Object.values(g.files)) { gridFiles++; gridBytes += e.size; gridValues += e.rows.reduce((n, r) => n + r.v.length, 0); }
  }
  // Station reports: every line of the station files, a station and a minute once.
  const station = new Map(places.map(p => [p.station.id.slice(1), p])), cache = new Map(), heard = new Set();
  const local = (p, stamp) => { const k = p.timezone + stamp.slice(0, 13); if (!cache.has(k)) cache.set(k, localDate(Date.parse(stamp.slice(0, 13).replace(' ', 'T') + ':00:00Z'), p.timezone)); return cache.get(k); };
  const csv = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? csv(path.join(d, e.name)) : e.name.endsWith('.csv') ? [path.join(d, e.name)] : []));
  let otherReports = 0; const days = new Set();
  for (const f of dirs(['asos', 'r7/asos-clock', 'r9/asos-clock', 'r9/history', 'r9/maya/asos']).flatMap(csv)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^K?([A-Z0-9]{3,4}),(\d{4}-\d\d-\d\d \d\d:\d\d),/.exec(l); if (!m) continue;
    const key = m[1] + m[2]; if (heard.has(key)) continue; heard.add(key);
    const p = station.get(m[1]); if (!p) { otherReports++; continue; }
    const date = local(p, m[2]); if (!inside(date)) continue;
    out.reports.add(p.office_id, date); point(p.id, 'reports', date);
    if (!days.has(p.id + date)) { days.add(p.id + date); line('station_logs', IEM, path.relative(raw, f), date, { place_id: p.id }); }
  }
  // Alerts: one event of an office, whatever number of messages and zones.
  const events = new Set(), offices = new Set(places.map(p => p.office_id)), zones = new Map(national.world.offices.map(o => [o.id, o.timezone]));
  for (const d of dirs(['r9/vtec/events', 'r7/vtec/events', 'vtec/events', 'r9/maya/vtec/events'])) for (const f of fs.readdirSync(d)) {
    const m = /^([A-Z]{3})\.([A-Z]{2})\.([A-Z])\.(\d+)\.(\d{4})\.json$/.exec(f); if (!m || events.has(f)) continue;
    const e = readJson(path.join(d, f)), t = Date.parse(e.report?.valid ?? e.ugcs?.[0]?.utc_issue ?? ''); if (Number.isNaN(t)) continue;
    events.add(f); const date = localDate(t, zones.get(m[1]) ?? 'UTC'), office = offices.has(m[1]) ? m[1] : 'other'; if (inside(date)) { out.alerts.add(office, date); line('alerts', IEM, path.relative(raw, path.join(d, f)), date, { category: N.CATEGORY[m[2]] ?? 'other' }); }
    // Its messages: each text the office sent about it, on the UTC date of the text's header.
    for (const id of new Map([e.report, ...(e.svs ?? [])].filter(x => x?.product_id).map(x => [x.product_id.slice(0, 12), { at: x.product_id, type: x.product_id.split('-')[3]?.slice(0, 3) ?? '' }])).values()) { const day = id.at.slice(0, 4) + '-' + id.at.slice(4, 6) + '-' + id.at.slice(6, 8); if (inside(day)) { out.messages.add(office, day); if (office === 'other') line('products', IEM, path.relative(raw, path.join(d, f)), day, { type: id.type }); } }
  }
  // Text products, by the header's time; an office's by its identifier.
  const files = new Set(), mine = new Map([...offices].map(o => ['K' + o, o]));
  for (const d of dirs(['products', 'r7/products', 'r8/products', 'r9/products', 'r9/maya/products', 'r7/national', 'r9/national/products'])) for (const f of fs.readdirSync(d)) { const m = /^(\d{4})(\d\d)(\d\d)\d{4}-([A-Z]{4})-/.exec(f); if (!m || files.has(f)) continue; files.add(f); const date = m[1] + '-' + m[2] + '-' + m[3]; if (inside(date)) { out.products.add(mine.get(m[4]) ?? 'national', date); line('products', IEM, path.relative(raw, path.join(d, f)), date, { type: f.split('-')[3]?.replace(/\.txt$/, '').slice(0, 3) ?? '' }); } }
  // River gauges: a gauge's newest levels at a clock.
  const clocks = Object.entries(national.clocks), gauges = clocks.flatMap(([, c]) => c.gauges ?? []); let gaugeRows = 0;
  for (const g of gauges) { const date = g.latest.at.slice(0, 10); out.gauges.add(g.office_id, date); line('gauges', IEM, national.pages[g.pages[0]], date, { office_id: g.office_id }); }
  for (const f of csv(at('r9/gauges'))) gaugeRows += Math.max(0, fs.readFileSync(f, 'utf8').trim().split('\n').length - 1);
  const site = new Set(fs.readdirSync(at('r9/site')).filter(f => /^pages(-\d+)?\.json$/.test(f)).flatMap(f => Object.keys(readJson(at('r9/site/' + f)).pages))), pictures = fs.readdirSync(at('r9/site/pictures')).length;
  const drawn = readJson(at('r9/fetch-log-9.json'));
  let bytes = 0, count = 0; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else { count++; bytes += fs.statSync(f).size; } } }; walk(raw);
  const text = {
    schema: 'rainshadow.collected.v1',
    description: 'How many records the raw pages hold, by forecast office and month (dev/coverage.cjs --raw). The pages themselves are not in the repository: ' + count + ' files, ' + Math.round(bytes / 1e6) + ' MB, and ' + (gridBytes / 1e9).toFixed(1) + ' GB of forecast grids that were read in the browser and kept as the values at the forecast points; ' + Math.round(drawn.files.reduce((n, f) => n + f.bytes, 0) / 1e6) + ' MB more were drawn there as the ' + drawn.maps.length + ' maps of the forecast.',
    offices: Object.fromEntries(national.world.offices.map(o => [o.id, o.name])),
    families: Object.fromEntries(Object.entries(out).map(([k, t]) => [k, Object.fromEntries(Object.entries(t.by).sort(([a], [b]) => (a < b ? -1 : 1)).map(([o, m]) => [o, { months: Object.fromEntries(months.filter(x => m[x]).map(x => [x, m[x]])), dates: t.dates[o].size }]))])),
    points: Object.fromEntries(places.map(p => { const x = perPoint[p.id] ?? {}; return [p.id, { office_id: p.office_id, station: p.station.id, forecasts: x.forecasts ?? 0, forecast_dates: x.forecast_dates?.size ?? 0, reports: x.reports ?? 0, report_dates: x.report_dates?.size ?? 0 }]; })),
    grid: { files: gridFiles, bytes: gridBytes, values: gridValues, clocks: clocks.length }, map_grids: { files: drawn.files.length, bytes: drawn.files.reduce((n, f) => n + f.bytes, 0), maps: drawn.maps.length, points: drawn.points.length }, gauge_rows: gaugeRows, reports_of_other_stations: otherReports, weather_gov: { pages: site.size, pictures },
    raw: { files: count, bytes },
  };
  return JSON.stringify(text, null, 1) + '\n';
}

// ---- the seeds ---------------------------------------------------------------------------------------------------------------
function count() {
  const clocks = readJson(path.join(DIR, 'clocks.json')), labels = readJson(path.join(ROOT, 'evidence/data/labels.json')), collected = readJson(COLLECTED), dataset = readJson(path.join(ROOT, 'contribution/dataset.json'));
  const fam = {}, places = new Map(), seenAll = new Map(), invalid = [], seeds = {}, accounts = {}, stationDates = {}, pointForecasts = {};
  const FAMILIES = {
    forecasts: ['Forecasts of the offices for their points', 'issuances[].issued_at (source nws)', 'rainshadow.forecast.issuances, forecast.daily, forecast.hourly'],
    guidance: ['GFS MOS guidance', 'issuances[].issued_at (source gfs-mos)', 'rainshadow.forecast.issuances'],
    grid: ['Digital forecast at a point: 72 hours, 11 elements', 'issuances[].issued_at (source ndfd)', 'rainshadow.forecast.hourly'],
    reports: ['Station reports (METAR)', 'station_logs[].date and the report\'s own time', 'rainshadow.conditions.get'],
    alerts: ['Watches, warnings and advisories, by event', 'alerts[].messages[0].sent_at', 'rainshadow.alerts.list, alerts.get'],
    messages: ['Their messages: the texts the offices sent about them', 'alerts[].messages[].sent_at, and products[].issued_at of the alerts outside this App\'s zones', 'rainshadow.alerts.get, products.get'],
    products: ['Other text products of the offices and the national centers', 'products[].issued_at', 'rainshadow.products.list, products.get'],
    gauges: ['River gauges: a gauge\'s newest levels at a clock', 'gauges[].latest.at', 'rainshadow.gauges.list, gauges.get'],
    maps: ['National hazard maps', 'hazard_maps[].valid_at', 'rainshadow.hazards.get'],
    pictures: ['Radar and satellite pictures, maps of the forecast and of air quality', 'pictures[].valid_at', 'rainshadow.pictures.list'],
    saved_places: ['Places saved', 'saved_places[].saved_at', 'rainshadow.places.list'],
    watches: ['Weather watches of the accounts', 'watches[].created_at', 'rainshadow.watches.list, watches.get'],
    acknowledgements: ['Alerts acknowledged', 'acknowledgements[].acknowledged_at', 'rainshadow.alerts.get'],
    notices: ['Notices written to the accounts', 'notices[].created_at', 'rainshadow.notices.list'],
    activity: ['Actions: every account write and every event with its effects', 'activity[].at', 'env.snapshot'],
  };
  for (const [id, [label, field, tool]] of Object.entries(FAMILIES)) { fam[id] = { label, date_field: field, read_through: tool, real: 0, mixed: 0, synthetic: 0, records: 0, dates: new Set(), months: {}, offices: {} }; seenAll.set(id, new Set()); }
  const put = (id, key, date, label, office = null, n = 1) => {
    if (seenAll.get(id).has(key)) return; seenAll.get(id).add(key);
    if (!/^\d{4}-\d\d-\d\d$/.test(date ?? '')) { invalid.push(id + ' ' + key); return; }
    if (date < START || date > END) return;
    const f = fam[id]; f.records += n; f[label] += n; f.dates.add(date); const m = date.slice(0, 7); f.months[m] = (f.months[m] ?? 0) + n;
    if (office) { const o = (f.offices[office] ??= { months: {}, dates: new Set() }); o.months[m] = (o.months[m] ?? 0) + n; o.dates.add(date); }
  };
  const labelOf = id => labels[id]?.label ?? 'synthetic';
  for (const [file, clock] of Object.entries(clocks.clocks)) {
    const bytes = fs.readFileSync(path.join(DIR, file)), s = JSON.parse(bytes), who = s.account_id, now = ms(clock), past = t => ms(t) <= now;
    seeds[file] = { clock, account: who, bytes: bytes.length, sha256: sha(bytes) };
    const own = (accounts[who] ??= { seeds: 0, dates: new Set(), saved_places: new Set(), watches: new Set(), notices: new Set(), acknowledgements: new Set(), activity: new Set() }); own.seeds++;
    for (const p of s.places) places.set(p.id, p);
    const office = id => places.get(id)?.office_id ?? null;
    for (const i of s.issuances) if (past(i.issued_at)) { const kind = i.source_id === 'nws' ? 'forecasts' : i.source_id === 'ndfd' ? 'grid' : 'guidance', date = i.issued_at.slice(0, 10); put(kind, i.id, date, labelOf(i.id), office(i.place_id)); if (kind === 'forecasts') (pointForecasts[i.place_id] ??= new Set()).add(i.id); }
    for (const l of s.station_logs ?? []) for (const r of l.reports.split('\n')) { const t = /\b(\d{6})Z\b/.exec(r)?.[1]; put('reports', l.place_id + l.date + t, l.date, labelOf(l.id), office(l.place_id)); ((stationDates[l.place_id] ??= { reports: new Set(), dates: new Set() }).reports.add(l.date + t)); stationDates[l.place_id].dates.add(l.date); }
    for (const o of s.observations) if (past(o.observed_at)) put('reports', o.id, o.observed_at.slice(0, 10), labelOf(o.id), office(o.place_id));
    for (const a of s.alerts) if (past(a.messages[0].sent_at)) { const m = /^al-(\d{4})-([a-z]{3})-([a-z]{2})-([a-z])-(\d+)/.exec(a.id); put('alerts', m ? m.slice(1).join('.') : a.id, a.messages[0].sent_at.slice(0, 10), labelOf(a.id), m ? m[2].toUpperCase() : null); }
    for (const a of s.alerts) { const m = /^al-(\d{4})-([a-z]{3})-([a-z]{2})-([a-z])-(\d+)/.exec(a.id), event = m ? [m[2], m[3], m[4], +m[5], m[1]].join('.').toUpperCase() : a.id; for (const x of a.messages) if (past(x.sent_at)) { const at = new Date(ms(x.sent_at)).toISOString(); put('messages', event + ' ' + at.slice(0, 16), at.slice(0, 10), labelOf(a.id), m ? m[2].toUpperCase() : null); } }
    // A text that was collected with its event counts among the messages of the alerts.
    const events = new Map((s.products ?? []).map(p => [p.id, /vtec\/events\/(.+)\.json$/.exec(labels[p.id]?.page ?? '')?.[1]]).filter(([, e]) => e));
    for (const p of s.products ?? []) if (events.has(p.id)) put('messages', events.get(p.id) + ' ' + p.id.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*$/, '$1-$2-$3T$4:$5'), p.id.replace(/^(\d{4})(\d\d)(\d\d).*$/, '$1-$2-$3'), labelOf(p.id), places.size && [...places.values()].some(x => x.office_id === events.get(p.id).slice(0, 3)) ? events.get(p.id).slice(0, 3) : 'other');
    for (const p of s.products ?? []) if (!events.has(p.id)) put('products', p.id, /^\d{8}/.test(p.id) ? p.id.slice(0, 4) + '-' + p.id.slice(4, 6) + '-' + p.id.slice(6, 8) : p.issued_at.slice(0, 10), labelOf(p.id), p.office_id ?? 'national');
    for (const g of s.gauges ?? []) put('gauges', g.id, g.latest.at.slice(0, 10), labelOf(g.id), g.office_id);
    for (const h of s.hazard_maps ?? []) put('maps', h.id, h.valid_at.slice(0, 10), labelOf(h.id));
    for (const p of s.pictures ?? []) put('pictures', p.id, p.valid_at.slice(0, 10), labelOf(p.id));
    const mine = (id, key, at) => { if (!past(at)) return; put(id, who + key, at.slice(0, 10), 'synthetic'); own[id].add(key); own.dates.add(at.slice(0, 10)); };
    for (const x of s.saved_places) mine('saved_places', x.place_id, x.saved_at);
    for (const x of s.watches) mine('watches', x.id, x.created_at);
    for (const x of s.acknowledgements) mine('acknowledgements', x.message_id, x.acknowledged_at);
    for (const x of s.notices) mine('notices', x.id, x.created_at);
    for (const x of s.activity) mine('activity', String(x.seq), x.at);
  }
  const real = new Set(); for (const id of ['forecasts', 'guidance', 'grid', 'reports', 'alerts', 'messages', 'products', 'gauges', 'maps', 'pictures']) for (const d of fam[id].dates) real.add(d);
  const days = []; for (let d = START; d <= END; d = addDays(d, 1)) days.push(d);
  const span = set => { const l = [...set].sort(); return { distinct_dates: l.length, earliest: l[0] ?? null, latest: l.at(-1) ?? null }; };
  const families = Object.fromEntries(Object.entries(fam).map(([id, f]) => { const c = collected.families[id]; return [id, { label: f.label, date_field: f.date_field, read_through: f.read_through, ...(c ? { source: SOURCES[id], collected: Object.values(c).reduce((n, o) => n + total(o.months), 0) } : {}), carried: f.records, real: f.real, mixed: f.mixed, synthetic: f.synthetic, ...span(f.dates) }]; }));
  const pair = (id, office, m) => [collected.families[id]?.[office]?.months[m] ?? 0, fam[id].offices[office]?.months[m] ?? 0];
  const sum = (id, office) => ({ collected: total(collected.families[id]?.[office]?.months), carried: total(fam[id].offices[office]?.months), ...(collected.families[id]?.[office] ? { collected_dates: collected.families[id][office].dates } : {}), carried_dates: fam[id].offices[office]?.dates.size ?? 0 });
  const BY = ['forecasts', 'grid', 'reports', 'alerts', 'messages', 'products', 'gauges'];
  const area = office => ({ office, name: collected.offices[office], points: [...places.values()].filter(p => p.office_id === office).map(p => ({ id: p.id, name: p.name, station: p.station?.id ?? collected.points[p.id]?.station, forecasts: { collected: collected.points[p.id]?.forecasts ?? 0, carried: pointForecasts[p.id]?.size ?? 0 }, reports: { collected: collected.points[p.id]?.reports ?? 0, collected_dates: collected.points[p.id]?.report_dates ?? 0, carried: stationDates[p.id]?.reports.size ?? 0, carried_dates: stationDates[p.id]?.dates.size ?? 0 } })).sort((a, b) => (a.id < b.id ? -1 : 1)), totals: Object.fromEntries(BY.map(id => [id, sum(id, office)])), months: Object.fromEntries(months.map(m => [m, Object.fromEntries(BY.map(id => [id, pair(id, office, m)]))])) });
  const cities = Object.fromEntries(CITIES.map(c => { const who = 'rainshadow-' + c.slug, acc = Object.entries(clocks.accounts).find(([f]) => f.startsWith('seeds/' + c.slug + '-'))?.[1]; void who; return [c.slug, { city: c.name + ', ' + c.state, main_point: c.main, account: acc, seeds: Object.keys(clocks.clocks).filter(f => f.startsWith('seeds/' + c.slug + '-')).length, ...area(c.office) }]; }));
  const others = Object.keys(collected.offices).filter(o => !CITIES.some(c => c.office === o));
  const json = {
    schema: 'rainshadow.coverage.v2',
    scope: 'What was collected and what the seeds of the full-window dataset carry, by city, source and month (dev/coverage.cjs). Pairs are [collected, carried].',
    dataset: { dataset_id: dataset.dataset_id, version: dataset.version, seeds: Object.keys(seeds).length, default_seed: clocks.default, records_until: '2026-12-31T03:00:00Z', labels_sha256: sha(fs.readFileSync(path.join(ROOT, 'evidence/data/labels.json'))), files: seeds },
    window: { start: START, end: END, days: days.length }, time_zone: 'each record on the local date of its place; alert messages and text products on the UTC date of their header',
    real_dates: { ...span(real), missing: days.filter(d => !real.has(d)) },
    families, cities, other_offices: Object.fromEntries(others.map(o => [o, area(o)])),
    national_products: { months: Object.fromEntries(months.map(m => [m, pair('products', 'national', m)])), ...sum('products', 'national') },
    alerts_of_other_offices: { collected: total(collected.families.alerts.other?.months), messages: { collected: total(collected.families.messages.other?.months), carried: total(fam.messages.offices.other?.months) }, note: 'collected for the text of every kind of alert on the national map' },
    collected_only: { grid: collected.grid, map_grids: collected.map_grids, gauge_rows: collected.gauge_rows, weather_gov: collected.weather_gov, raw: collected.raw },
    accounts: Object.fromEntries(Object.entries(accounts).map(([id, a]) => [id, { seeds: a.seeds, saved_places: a.saved_places.size, watches: a.watches.size, notices: a.notices.size, acknowledgements: a.acknowledgements.size, actions: a.activity.size, ...span(a.dates) }])),
    invalid_or_missing_dates: invalid,
  };
  return { json, md: markdown(json) };
}

// ---- the report ----------------------------------------------------------------------------------------------------------------
const n = v => Number(v).toLocaleString('en-US'), row = l => '| ' + l.join(' | ') + ' |', table = (head, rows) => [row(head), row(head.map((h, i) => (i ? '---:' : '---'))), ...rows.map(row)].join('\n');
function markdown(j) {
  const F = j.families, out = [];
  out.push('# Coverage: collected and carried', '',
    'Written by `node dev/coverage.cjs` from the ' + j.dataset.seeds + ' seeds and `sources/collected.json`; `--check` counts again. **Collected** is what the raw pages hold (' + n(j.collected_only.raw.files) + ' files, ' + n(Math.round(j.collected_only.raw.bytes / 1e6)) + ' MB, and ' + (j.collected_only.grid.bytes / 1e9).toFixed(1) + ' GB of forecast grids read at the forecast points); they are not in the repository. **Carried** is what the seeds hold and `env.load_seed` loads, a record of several seeds once. A seed may not be larger than 2 MiB, which is why the two differ.', '',
    'Real records of the weather service stand on **' + j.real_dates.distinct_dates + ' distinct dates**, ' + j.real_dates.earliest + ' to ' + j.real_dates.latest + (j.real_dates.missing.length ? ' (without: ' + j.real_dates.missing.join(', ') + ')' : ', every day of the window') + '. No record is filled in or moved in time.', '',
    '## By kind of record', '',
    table(['Kind', 'Collected', 'Carried', 'Real', 'Mixed', 'Synthetic', 'Distinct dates', 'First', 'Last'], Object.values(F).map(f => [f.label, f.collected === undefined ? '—' : n(f.collected), n(f.carried), n(f.real), n(f.mixed), n(f.synthetic), n(f.distinct_dates), f.earliest ?? '—', f.latest ?? '—'])), '',
    'Real: as the source published it. Mixed: real with a part this dataset set: an alert\'s severity, urgency and certainty, which the archive does not keep, or a long text product kept in part, which says so. Synthetic: the accounts and what they did. `evidence/data/labels.json` names the source page of every real and mixed record.', '',
    '## The ten cities', '',
    table(['City', 'Office', 'Forecast points', 'Forecasts', 'Dates with a forecast', 'Digital forecasts', 'Station reports', 'Alert events', 'Their messages', 'Other text products', 'Seeds'], Object.values(j.cities).map(c => [c.city, c.office, c.points.length, ...['forecasts'].map(k => n(c.totals[k].collected) + ' / ' + n(c.totals[k].carried)), c.totals.forecasts.collected_dates + ' / ' + c.totals.forecasts.carried_dates, ...['grid', 'reports', 'alerts', 'messages', 'products'].map(k => n(c.totals[k].collected) + ' / ' + n(c.totals[k].carried)), c.seeds])), '',
    'Each pair is collected / carried. The places of each city that the search finds are counted in `evidence/data/places.md`.', '',
    '## The point with the full history in each city', '',
    table(['City', 'Point', 'Station', 'Forecasts', 'Station reports', 'Dates with reports'], Object.values(j.cities).map(c => { const p = c.points.find(x => x.id === c.main_point); return [c.city, p.name, p.station, n(p.forecasts.collected) + ' / ' + n(p.forecasts.carried), n(p.reports.collected) + ' / ' + n(p.reports.carried), n(p.reports.collected_dates) + ' / ' + n(p.reports.carried_dates)]; })), '',
    'A report every hour is carried; a station\'s special reports between the hours were collected as well. Between the seeds the months are split: a city\'s two years stand in its own seeds, the last days of every month at all 76 points in the national ones.', '');
  for (const c of Object.values(j.cities)) out.push('### ' + c.city + ' (' + c.office + ', ' + c.name + ')', '', table(['Month', 'Forecasts', 'Digital forecasts', 'Station reports', 'Alert events', 'Their messages', 'Other text products', 'River gauges'], Object.entries(c.months).map(([m, x]) => [m, ...['forecasts', 'grid', 'reports', 'alerts', 'messages', 'products', 'gauges'].map(k => n(x[k][0]) + ' / ' + n(x[k][1]))])), '');
  out.push('## The other offices', '', table(['Office', 'Points', 'Forecasts', 'Digital forecasts', 'Station reports', 'Alert events', 'Their messages', 'Other text products'], Object.values(j.other_offices).map(o => [o.name + ' (' + o.office + ')', o.points.length, ...['forecasts', 'grid', 'reports', 'alerts', 'messages', 'products'].map(k => n(o.totals[k].collected) + ' / ' + n(o.totals[k].carried))])), '',
    'The national centers\' products: ' + n(j.national_products.collected) + ' collected, ' + n(j.national_products.carried) + ' carried. Alert events of other offices, collected so that every kind of alert on the national map has a text: ' + n(j.alerts_of_other_offices.collected) + ', with ' + n(j.alerts_of_other_offices.messages.collected) + ' messages, of which ' + n(j.alerts_of_other_offices.messages.carried) + ' are carried.', '',
    '## The accounts', '', table(['Account', 'Seeds', 'Saved places', 'Watches', 'Notices', 'Acknowledged', 'Actions', 'Dates', 'First', 'Last'], Object.entries(j.accounts).map(([id, a]) => [id, a.seeds, a.saved_places, a.watches, a.notices, a.acknowledgements, n(a.actions), a.distinct_dates, a.earliest, a.latest])), '',
    'Eleven invented people, written by `dev/dataset.cjs`; their notices follow from the real forecasts and alerts by the App\'s own rules.', '',
    '## Seeds', '', table(['Seed', 'Clock', 'Account', 'KB'], Object.entries(j.dataset.files).map(([f, s]) => [f.replace('seeds/', ''), s.clock, s.account.replace('rainshadow-', ''), n(Math.round(s.bytes / 1024))])), '');
  return out.join('\n');
}

module.exports = { count, collect };

if (require.main === module) {
  const i = process.argv.indexOf('--raw');
  if (i > 0) {
    const raw = path.resolve(process.argv[i + 1]), out = process.argv.indexOf('--parsed'), N = require('./noaa.cjs'), lines = [];
    if (out > 0) N.open(raw);
    const text = collect(raw, out > 0 ? (kind, source_id, from, date, fields) => { const page = from?.page ?? from; lines.push(JSON.stringify({ kind, source_id, collected_at: from?.collected_at ?? N.fetched(page), page, date, fields })); } : undefined);
    if (out > 0) {
      // The points, the offices, the national map and the pictures stand in many seeds, and the check counts a record once
      // for every seed that holds it: so do these lines. A picture that the browser drew from a grid or cut from a larger one
      // was kept as the picture alone.
      const labels = readJson(path.join(ROOT, 'evidence/data/labels.json')), OF = { places: x => [null, { office_id: x.office_id }], offices: () => [null, {}], hazard_maps: x => [x.valid_at, {}], pictures: x => [x.valid_at, { kind: x.kind }] };
      for (const file of Object.keys(readJson(path.join(DIR, 'clocks.json')).clocks)) {
        const seed = readJson(path.join(DIR, file));
        for (const [kind, of] of Object.entries(OF)) for (const x of seed[kind] ?? []) {
          const l = labels[x.id], page = fs.existsSync(path.join(raw, l.page)) ? l.page : x.kind === 'air_quality' ? x.file.replace('/img', 'r9') : l.page.replace(/\.png$/, '.webp'), [date, fields] = of(x);
          lines.push(JSON.stringify({ kind, source_id: l.source_id, collected_at: l.collected_at, page, date, fields }));
        }
      }
      fs.writeFileSync(process.argv[out + 1], lines.join('\n') + '\n'); console.log('Wrote ' + lines.length + ' lines to ' + process.argv[out + 1]);
    }
    if (process.argv.includes('--check')) { if (fs.readFileSync(COLLECTED, 'utf8') !== text) { console.error('sources/collected.json differs from a fresh count of the raw pages'); process.exit(1); } console.log('sources/collected.json matches the raw pages.'); } else { fs.writeFileSync(COLLECTED, text); console.log('Wrote ' + path.relative(ROOT, COLLECTED) + ' (' + text.length + ' characters)'); } }
  else {
    const { json, md } = count(), files = [['coverage.json', JSON.stringify(json, null, 1) + '\n'], ['coverage.md', md]];
    if (process.argv.includes('--check')) { const bad = files.filter(([f, t]) => fs.readFileSync(path.join(DIR, f), 'utf8') !== t).map(([f]) => f); if (bad.length) { console.error('differs from a fresh count: ' + bad.join(', ')); process.exit(1); } console.log('coverage.json and coverage.md match a fresh count.'); }
    else { for (const [f, t] of files) fs.writeFileSync(path.join(DIR, f), t); console.log(JSON.stringify(Object.fromEntries(Object.entries(json.families).map(([k, f]) => [k, [f.collected ?? null, f.carried, f.distinct_dates]])))); console.log(json.real_dates.distinct_dates + ' dates, missing ' + json.real_dates.missing.length); }
  }
}

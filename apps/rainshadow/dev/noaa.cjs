#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/noaa.cjs --raw DIR                   convert the raw folder into datasets/full-window/sources/noaa-records.json.gz
//   node dev/noaa.cjs --raw DIR --check           exit 1 if the committed records differ from a fresh conversion
//   node dev/noaa.cjs --raw DIR --parsed FILE     also write every record read from the raw pages, one JSON line each
//                                                 (the input of the env-real-data skill's collect_stats.py)
//
// The raw folder holds the pages the account owner's browser fetched on 17 December 2026 (kept outside the
// repository): NWS text products (Point Forecast Matrices, Zone Forecast Products, watches, warnings and advisories)
// and ASOS reports from the Iowa Environmental Mesonet's archive, GFS MOS guidance, AirNow's reportingarea.dat files,
// and the station, point, zone and county records of api.weather.gov. This script reads them into the App's records
// as published: the names, units and words of the source, forecast rows only at the hours the source gives,
// a gust only when one is forecast, a 12-hour chance of precipitation marked as covering 12 hours. What it cannot read
// from a page it leaves out. Two things are not as published and are marked in the records' provenance: alert
// messages' CAP severity, urgency and certainty (the archive keeps the text products, not their CAP messages, so
// they are set from the event's type) and web addresses in the alert texts, written without "https://" or "www.".
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto');
const { isoAt, localDate, localMinutes, addDays, localToInstant } = require('../src/util.cjs');
const { headlineOf } = require('../src/rows.cjs');
const T = require('./nws-text.cjs'), METAR = require('../src/metar.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window/sources/noaa-records.json.gz');
const IEM = 'https://mesonet.agron.iastate.edu', NWS_API = 'https://api.weather.gov';
const DENVER = 'America/Denver', LA = 'America/Los_Angeles';
const HOUR = 3600000;
// The real records reach the dataset clock, Thursday 17 December 2026 at 20:00 in Denver; the collection ran that
// night (the first page at 23:40 MST). Records issued in between are left out.
const REAL_END = Date.parse('2026-12-18T03:00:00Z'), START = Date.parse('2025-01-01T07:00:00Z');

// ---- the places: six forecast points of the two offices' Point Forecast Matrices ---------------------------------
const POINTS = [
  { id: 'pl-granby', pfm: 'Granby', wfo: 'BOU', station: 'KGNB', area: 'Rocky Mountain National Park' },
  { id: 'pl-rocky-mountain-airport', pfm: 'Rocky Mountain Airport', wfo: 'BOU', station: 'KBJC', area: 'Denver-Boulder' },
  { id: 'pl-copper-mountain', pfm: 'Copper Mountain, Red Cliff Pass', wfo: 'BOU', station: 'KCCU', area: 'Denver-Boulder' },
  { id: 'pl-san-francisco-airport', pfm: 'San Francisco Airport', wfo: 'MTR', station: 'KSFO', area: 'San Francisco' },
  { id: 'pl-oakland-airport', pfm: 'Oakland Airport', wfo: 'MTR', station: 'KOAK', area: 'Oakland' },
  { id: 'pl-livermore-airport', pfm: 'Livermore Airport', wfo: 'MTR', station: 'KLVK', area: 'Livermore' },
];
// The alert zones: the eight public zones of the earlier dataset (whose events the review counted) and the fire
// weather zones of the three Colorado points (in California the fire zones are the public ones).
const PUBLIC_ZONES = ['COZ032', 'COZ033', 'COZ034', 'COZ039', 'CAZ508', 'CAZ509', 'CAZ510', 'CAZ515'], FIRE_ZONES = ['COZ212', 'COZ213', 'COZ239'];
const SOURCES = [
  { id: 'nws', name: 'National Weather Service', kind: 'weather' },
  { id: 'gfs-mos', name: 'GFS MOS guidance', kind: 'weather' },
  { id: 'airnow', name: 'AirNow', kind: 'air_quality' },
];

// ---- reading the raw folder -----------------------------------------------------------------------------------------
let RAW = null;
const read = rel => fs.readFileSync(path.join(RAW, rel), 'utf8');
const json = rel => JSON.parse(read(rel));
const exists = rel => fs.existsSync(path.join(RAW, rel));
const sha256 = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(RAW, rel))).digest('hex');
const list = dir => (exists(dir) ? fs.readdirSync(path.join(RAW, dir)).sort() : []);
let FETCHED = null;   // raw path -> { url, fetched_at }
function fetchLog() {
  const out = {};
  for (const f of ['fetch-log.json', 'fetch-log-2.json']) if (exists(f)) for (const x of json(f).index) out[x.path] = { url: x.url, fetched_at: x.fetched_at };
  // The collections of 27 December 2026 (dev/national.cjs reads them) are the folders r7 and r8 of the same raw folder.
  if (exists('r7/fetch-log-3.json')) for (const x of json('r7/fetch-log-3.json').index) out['r7/' + x.path] = { url: x.url, fetched_at: x.fetched_at };
  if (exists('r8/fetch-log-4.json')) for (const x of json('r8/fetch-log-4.json').index) out['r8/' + x.path] = { url: x.url, fetched_at: x.fetched_at };
  return out;
}
function open(dir) { RAW = path.resolve(dir); FETCHED = fetchLog(); Object.assign(EVENT_NAMES, EVENT_TYPES); }
const page = rel => ({ page: rel, sha256: sha256(rel), url: FETCHED[rel]?.url ?? null, collected_at: FETCHED[rel]?.fetched_at ?? null });

// ---- small helpers ---------------------------------------------------------------------------------------------------
const tzOf = wfo => (wfo === 'BOU' ? DENVER : LA);
const num = s => (s === undefined || s === null || s === '' || isNaN(+s) ? null : +s);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const SKY_OF = { CL: 'clear', FW: 'mostly_clear', SC: 'partly_cloudy', B1: 'mostly_cloudy', B2: 'mostly_cloudy', BK: 'mostly_cloudy', OV: 'cloudy' };
const COMPASS = new Set(['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']);
// The PFM rows of weather types, by the key the App stores them under.
const WX_ROWS = { rain: ['rain'], rain_showers: ['rain shwrs'], snow: ['snow'], snow_showers: ['snowshwrs', 'snow shwrs'], tstms: ['tstms'], drizzle: ['drizzle'],
  freezing_rain: ['frz rain', 'frzg rain'], freezing_drizzle: ['frz drzl'], sleet: ['sleet'], obvis: ['obvis'] };
const CODE = /^[A-Z+]{1,3}$/;

// ---- products --------------------------------------------------------------------------------------------------------
function readProducts() {
  const out = [];
  for (const f of list('products')) {
    if (!f.endsWith('.txt')) continue;
    const text = read('products/' + f), h = T.header(text), id = f.slice(0, -4);
    if (!h.at) continue;
    out.push({ id, file: 'products/' + f, text, ...h, pil: id.split('-')[3] });
  }
  return out.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
}

// The periods of a ZFP, each placed on its local date and half (day or night) by its name and the issue time.
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const weekdayOf = date => new Date(date + 'T12:00:00Z').getUTCDay();
const nextHalf = h => (h[1] === 'day' ? [h[0], 'night'] : [addDays(h[0], 1), 'day']);
function placePeriods(periods, issued, tz) {
  const d0 = localDate(issued, tz), h0 = localMinutes(issued, tz) / 60, out = [];
  let cursor = null;
  const byName = (name, after) => {
    if (/^(TODAY|THIS MORNING|THIS AFTERNOON|REST OF TODAY|LATE THIS MORNING|LATE THIS AFTERNOON)$/.test(name)) return [d0, 'day'];
    if (/^(TONIGHT|THIS EVENING)$/.test(name)) return [d0, 'night'];
    // The rest of the current night: before noon it began the evening before.
    if (/^(REST OF TONIGHT|LATE TONIGHT|OVERNIGHT|EARLY THIS MORNING|THIS EVENING AND OVERNIGHT)$/.test(name)) return [h0 < 12 ? addDays(d0, -1) : d0, 'night'];
    const night = /\bNIGHT$/.test(name), w = WEEKDAYS.indexOf(name.replace(/\s+NIGHT$/, ''));
    if (w < 0) return null;
    let d = after ? (after[1] === 'night' && !night ? addDays(after[0], 1) : after[0]) : d0;
    for (let k = 0; k < 8 && weekdayOf(d) !== w; k++) d = addDays(d, 1);
    return [d, night ? 'night' : 'day'];
  };
  for (const p of periods) {
    const parts = p.name.split(/\s+(AND|THROUGH)\s+/), halves = [];
    for (let k = 0; k < parts.length; k += 2) {
      const prev = halves.length ? halves[halves.length - 1] : cursor;
      // A holiday's name (CHRISTMAS DAY) is the half after the one before.
      let h = byName(parts[k], prev) ?? (prev ? nextHalf(prev) : [d0, h0 >= 18 ? 'night' : 'day']);
      if (parts[k - 1] === 'THROUGH' && halves.length) { let c = nextHalf(halves[halves.length - 1]); while ((c[0] < h[0] || (c[0] === h[0] && c[1] === 'day' && h[1] === 'night')) && halves.length < 20) { halves.push(c); c = nextHalf(c); } }
      halves.push(h);
    }
    for (const h of halves) out.push({ date: h[0], half: h[1], name: p.name, text: p.text });
    cursor = halves[halves.length - 1];
  }
  return out;
}

// ---- Point Forecast Matrices + Zone Forecast Product -> forecast office issuances -----------------------------------------
function pfoIssuances(products, world) {
  const out = [], zfps = products.filter(p => p.pil.startsWith('ZFP'));
  for (const prod of products.filter(p => p.pil.startsWith('PFM'))) {
    const wfo = prod.pil.slice(3), tz = tzOf(wfo);
    // The office's zone forecast of the same cycle: the nearest issued from an hour before to 90 minutes after.
    const zfp = zfps.filter(z => z.pil === 'ZFP' + wfo && z.at >= prod.at - HOUR && z.at <= prod.at + 90 * 60000).sort((a, b) => Math.abs(a.at - prod.at) - Math.abs(b.at - prod.at))[0] ?? null;
    const zSegs = zfp ? T.segments(zfp.text) : [];
    for (const seg of T.segments(prod.text)) {
      const m = T.pfm(seg, prod.at);
      const point = m && POINTS.find(p => p.pfm === m.name && p.wfo === wfo);
      if (!point) continue;
      const place = world.places.find(p => p.id === point.id), zone = seg.zones[0];
      const zs = zSegs.find(s => s.zones.includes(zone));
      const periods = zs ? placePeriods(T.zfpPeriods(zs), zfp.at, tz) : [];
      const issued = Math.max(prod.at, zs ? zfp.at : 0);
      if (issued > REAL_END || issued < START) continue;
      const { hourly, elements } = pfmRows(m, tz), daily = pfmDays(m, periods, tz);
      if (!hourly.length) continue;
      out.push({
        place_id: point.id, source_id: 'nws', issued_at: isoAt(issued, tz), elements,
        products: [{ id: prod.id, title: prod.title, issued_at: isoAt(prod.at, tz), issuer: prod.office }, ...(zs ? [{ id: zfp.id, title: zfp.title, issued_at: isoAt(zfp.at, tz), issuer: zfp.office }] : [])],
        hourly, daily, pages: [page(prod.file), ...(zs ? [page(zfp.file)] : [])], place_name: place.name,
      });
    }
  }
  return out;
}
function pfmRows(m, tz) {
  const cols = [], elements = new Set(['temp', 'dewpoint', 'humidity', 'wind', 'gust', 'pop', 'precip', 'sky']);
  const twelve = { pop: [], qpf: [] };
  for (const b of m.blocks) {
    const row = name => b.rows[name]?.vals;
    for (const [k, t] of b.times.entries()) {
      const pop = num(row('pop 12hr')?.[k]), qpf = num(row('qpf 12hr')?.[k]);
      if (pop !== null) twelve.pop.push({ t, v: pop });
      if (qpf !== null) twelve.qpf.push({ t, v: qpf });
    }
    for (const [k, t] of b.times.entries()) {
      const temp = num(row('temp')?.[k]);
      if (temp === null) continue;
      const clouds = (row('clouds') ?? row('avg clouds'))?.[k] || null;
      const r = { t, temp_f: temp };
      const dew = num(row('dewpt')?.[k]); if (dew !== null) r.dewpoint_f = dew;
      const rh = num(row('rh')?.[k]); if (rh !== null) r.humidity = rh;
      const dir = (row('wind dir') ?? row('pwind dir'))?.[k]; if (dir && COMPASS.has(dir)) r.wind_from = dir;
      const spd = num(row('wind spd')?.[k]); if (spd !== null) r.wind_mph = spd;
      const ch = row('wind char')?.[k]; if (ch) r.wind_char = ch;
      const gust = num(row('wind gust')?.[k]); if (gust !== null) r.gust_mph = gust;
      const chill = num(row('wind chill')?.[k]); if (chill !== null) { r.wind_chill_f = chill; elements.add('wind_chill'); }
      const heat = num(row('heat index')?.[k]); if (heat !== null) { r.heat_index_f = heat; elements.add('heat_index'); }
      if (clouds && SKY_OF[clouds]) { r.clouds = clouds; r.sky = SKY_OF[clouds]; } else r.sky = null;
      const wx = {};
      for (const [key, names] of Object.entries(WX_ROWS)) for (const n of names) { const v = row(n)?.[k]; if (v && CODE.test(v)) wx[key] = v; }
      if (Object.keys(wx).length) r.wx = wx;
      cols.push(r);
    }
  }
  // The 12-hour values belong to the hours of the period they close: t in (end - 12 h, end].
  const periodOf = (list, t) => list.find(e => t > e.t - 12 * HOUR && t <= e.t) ?? null;
  const hourly = [];
  for (const c of cols.sort((a, b) => a.t - b.t)) {
    if (!c.sky) continue;
    const { t, ...rest } = c, out = { start: isoAt(t, tz), ...rest };
    const p = periodOf(twelve.pop, t), q = periodOf(twelve.qpf, t);
    if (p) { out.pop = p.v; out.pop_hours = 12; }
    if (q) { out.precip_in = q.v; out.precip_hours = 12; }
    if (hourly.length && hourly[hourly.length - 1].start === out.start) continue;
    hourly.push(order(out));
  }
  return { hourly, elements: [...elements] };
}
// A stable key order for the rows, so that a reader sees them as the schema lists them.
const KEYS = ['start', 'sky', 'temp_f', 'dewpoint_f', 'humidity', 'wind_chill_f', 'heat_index_f', 'wind_from', 'wind_dir', 'wind_mph', 'wind_kt', 'wind_char', 'gust_mph', 'gust_kt', 'pop', 'pop_hours', 'precip_in', 'precip_hours', 'thunder_prob', 'thunder_hours', 'clouds', 'wx'];
const order = r => Object.fromEntries(KEYS.filter(k => r[k] !== undefined).map(k => [k, r[k]]));

// The days: the ZFP's words for each day and night, and the PFM's high, low and 12-hour chances.
function pfmDays(m, periods, tz) {
  const maxmin = [], pop = [];
  for (const b of m.blocks) for (const [k, t] of b.times.entries()) {
    const v = num((b.rows['max/min'] ?? b.rows['min/max'])?.vals[k]), p = num(b.rows['pop 12hr']?.vals[k]);
    if (v !== null) maxmin.push({ t, v });
    if (p !== null) pop.push({ t, v: p });
  }
  // A value at a local afternoon closes that date's day; one in the morning closes the night before.
  const dayOf = e => { const d = localDate(e.t, tz), h = localMinutes(e.t, tz) / 60; return h >= 12 ? [d, 'day'] : [addDays(d, -1), 'night']; };
  const rows = new Map(), get = date => { if (!rows.has(date)) rows.set(date, { date }); return rows.get(date); };
  for (const e of maxmin) { const [d, half] = dayOf(e); get(d)[half === 'day' ? 'high_f' : 'low_f'] = e.v; }
  for (const e of pop) { const [d, half] = dayOf(e); get(d)[half === 'day' ? 'pop_day' : 'pop_night'] = e.v; }
  for (const p of periods) {
    const r = get(p.date), first = headlineOf(p.text), words = clip(p.text, 1200);
    if (p.half === 'day' && !r.summary) Object.assign(r, { day_name: p.name, headline: first, summary: words });
    if (p.half === 'night' && !r.night_summary) Object.assign(r, { night_name: p.name, night_headline: first, night_summary: words });
  }
  const KEYS_D = ['date', 'day_name', 'headline', 'summary', 'night_name', 'night_headline', 'night_summary', 'high_f', 'low_f', 'pop_day', 'pop_night'];
  return [...rows.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map(r => Object.fromEntries(KEYS_D.filter(k => r[k] !== undefined).map(k => [k, r[k]])))
    .filter(r => Object.keys(r).length > 1);
}

// ---- GFS MOS guidance -> its issuances -----------------------------------------------------------------------------
function mosIssuances() {
  const out = [];
  for (const f of list('mos')) {
    const rows = json('mos/' + f).data || [];
    if (!rows.length) continue;
    const station = rows[0].station, point = POINTS.find(p => p.station === station);
    if (!point) continue;
    const tz = tzOf(point.wfo), run = Date.parse(rows[0].runtime_utc + 'Z');
    if (run > REAL_END || run < START) continue;
    const at = r => Date.parse(r.ftime_utc + 'Z');
    const six = rows.filter(r => r.p06 !== null).map(r => ({ t: at(r), v: r.p06 })), thunder = rows.filter(r => r.t06_1 !== null).map(r => ({ t: at(r), v: r.t06_1 }));
    const periodOf = (list, t) => list.find(e => t > e.t - 6 * HOUR && t <= e.t) ?? null;
    const hourly = [];
    for (const r of rows) {
      if (r.tmp === null) continue;
      const t = at(r), cld = (r.cld || '').trim(), row = { start: isoAt(t, tz), sky: SKY_OF[cld] ?? null, temp_f: r.tmp };
      if (!row.sky) continue;
      if (r.dpt !== null) row.dewpoint_f = r.dpt;
      if (r.wdr !== null && r.wsp > 0) row.wind_dir = r.wdr;
      if (r.wsp !== null) row.wind_kt = r.wsp;
      const p = periodOf(six, t), th = periodOf(thunder, t);
      if (p) { row.pop = p.v; row.pop_hours = 6; }
      if (th) { row.thunder_prob = th.v; row.thunder_hours = 6; }
      row.clouds = cld;
      const wx = {}, typ = (r.typ || '').trim(), obv = (r.obv || '').trim();
      if (typ && CODE.test(typ)) wx.precip_type = typ;
      if (obv && obv !== 'N' && CODE.test(obv)) wx.obvis = obv;
      if (Object.keys(wx).length) row.wx = wx;
      hourly.push(order(row));
    }
    const rowsByDate = new Map(), get = d => { if (!rowsByDate.has(d)) rowsByDate.set(d, { date: d }); return rowsByDate.get(d); };
    for (const r of rows) {
      const t = at(r), d = localDate(t, tz), h = localMinutes(t, tz) / 60, [date, half] = h >= 12 ? [d, 'day'] : [addDays(d, -1), 'night'];
      if (r.n_x !== null) get(date)[half === 'day' ? 'high_f' : 'low_f'] = r.n_x;
      if (r.p12 !== null) get(date)[half === 'day' ? 'pop_day' : 'pop_night'] = r.p12;
    }
    const daily = [...rowsByDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map(r => Object.fromEntries(['date', 'high_f', 'low_f', 'pop_day', 'pop_night'].filter(k => r[k] !== undefined).map(k => [k, r[k]])));
    out.push({
      place_id: point.id, source_id: 'gfs-mos', issued_at: isoAt(run, tz), elements: ['temp', 'dewpoint', 'wind', 'pop', 'thunder', 'sky'],
      products: [{ id: station + ' GFS MOS ' + new Date(run).toISOString().slice(0, 13).replace('T', ' ') + 'Z', title: 'GFS MOS guidance (MAV)', issued_at: isoAt(run, tz), issuer: 'National Weather Service, Meteorological Development Laboratory' }],
      hourly, daily, pages: [page('mos/' + f)],
    });
  }
  return out;
}

// ---- AirNow -> air-quality forecasts --------------------------------------------------------------------------------
const POLLUTANT = { 'PM2.5': 'pm25', PM10: 'pm10', OZONE: 'ozone', NO2: 'no2', SO2: 'so2', CO: 'co' };
function airForecasts() {
  const out = [];
  for (const f of list('airnow')) {
    const lines = read('airnow/' + f).split(/\r?\n/).filter(Boolean).map(l => l.split('|').map(x => x.trim()));
    const area = lines[0]?.[7];
    if (!area) continue;
    const mdy = s => '20' + s.slice(6, 8) + '-' + s.slice(0, 2) + '-' + s.slice(3, 5);
    const issueDate = mdy(lines[0][0]), byDate = new Map();
    for (const l of lines) {
      if (l[5] !== 'F' || l[6] !== 'Y') continue;
      const date = mdy(l[1]), aqi = num(l[12]);
      byDate.set(date, { date, aqi, category: l[13], pollutant: POLLUTANT[l[11]] ?? null, agency: l[16] });
    }
    for (const point of POINTS.filter(p => p.area === area)) {
      const tz = tzOf(point.wfo), days = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
      out.push({
        place_id: point.id, area, issue_date: issueDate, agency: days[0]?.agency ?? null,
        rows: days.filter(d => d.aqi !== null).map(d => ({ date: d.date, aqi: d.aqi, ...(d.pollutant ? { pollutant: d.pollutant } : {}) })),
        category_only: days.filter(d => d.aqi === null).map(d => ({ date: d.date, category: d.category })), pages: [page('airnow/' + f)], tz,
      });
    }
  }
  return out;
}

// ---- ASOS reports -> observations -----------------------------------------------------------------------------------
function stationReports(station) {
  const out = [];
  for (const f of list('asos/' + station)) {
    const rel = 'asos/' + station + '/' + f, lines = read(rel).split(/\r?\n/), head = lines[0].split(',');
    const iv = head.indexOf('valid'), im = head.indexOf('metar');
    for (const l of lines.slice(1)) {
      if (!l.trim()) continue;
      const cells = l.split(','), metar = cells.slice(im).join(',').trim(), t = Date.parse(cells[iv].replace(' ', 'T') + ':00Z');
      if (!metar || isNaN(t)) continue;
      out.push({ t, metar, page: rel });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
function observationOf(point, r) {
  const v = METAR.parse(r.metar), tz = tzOf(point.wfo);
  if (v.temp_c === undefined) return null;
  const hourUtc = new Date(r.t + 20 * 60000).getUTCHours();
  if (v._precip_36 !== undefined) { if (hourUtc % 6 === 0) v.precip_6h_in = v._precip_36; else if (hourUtc % 3 === 0) v.precip_3h_in = v._precip_36; }
  delete v._precip_36;
  const { station, report_type, ...values } = v;
  const KEYS_O = ['temp_c', 'dewpoint_c', 'wind_dir', 'wind_variable', 'wind_kt', 'gust_kt', 'visibility_mi', 'weather', 'sky', 'altimeter_inhg', 'pressure_mb', 'max_6h_c', 'min_6h_c', 'precip_in', 'precip_3h_in', 'precip_6h_in'];
  return {
    place_id: point.id, source_id: 'nws', observed_at: isoAt(r.t, tz), conditions: METAR.conditions(v),
    ...Object.fromEntries(KEYS_O.filter(k => values[k] !== undefined).map(k => [k, values[k]])), station: point.station, metar: r.metar,
  };
}

// ---- watches, warnings and advisories -------------------------------------------------------------------------------
const CATEGORY = { CF: 'flood', FA: 'flood', FL: 'flood', FF: 'flood', HY: 'flood', LS: 'flood', WS: 'winter', WW: 'winter', BZ: 'winter', IS: 'winter', LE: 'winter', ZR: 'winter',
  WI: 'wind', HW: 'wind', EW: 'wind', LW: 'wind', DU: 'wind', DS: 'wind', HT: 'temperature', EH: 'temperature', XH: 'temperature', FR: 'temperature', FZ: 'temperature', HZ: 'temperature',
  CW: 'temperature', EC: 'temperature', WC: 'temperature', FW: 'fire', SV: 'storm', TO: 'storm', SQ: 'storm', AQ: 'air_quality', AS: 'air_quality', SM: 'air_quality' };
// CAP's severity, urgency and certainty: the text products do not carry them, so they are set from the event type.
function capOf(phen, sig) {
  if (sig === 'W') return { severity: ['EC', 'BZ', 'EH', 'XH', 'EW', 'TO'].includes(phen) ? 'extreme' : 'severe', urgency: 'expected', certainty: 'likely' };
  if (sig === 'A') return { severity: 'severe', urgency: 'future', certainty: 'possible' };
  if (sig === 'Y') return { severity: ['FG', 'FR', 'CF', 'SU', 'CW'].includes(phen) ? 'minor' : 'moderate', urgency: 'expected', certainty: 'likely' };
  return { severity: 'minor', urgency: 'expected', certainty: 'likely' };
}
// Web addresses without "https://", "http://" or "www.": the real-data check admits no links in the seed.
function unlink(text) {
  let changed = false;
  const out = text.replace(/\b(?:https?:\/\/)?www\.|\bhttps?:\/\//gi, () => { changed = true; return ''; });
  return { text: out, changed };
}
const titleCase = s => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
// The threads of one event for a set of zones: one per group of zones that always share a segment. idOf names a thread
// from the event's base ID, whether the event is split, and the group's zones.
const baseId = e => 'al-' + String(e.year) + '-' + e.wfo.toLowerCase() + '-' + (e.phenomena + '-' + e.significance).toLowerCase() + '-' + String(e.etn).padStart(4, '0');
function threadsOf(e, ours, tz, { idOf, until = REAL_END, page: pageRel = null }) {
  const ev = { wfo: e.wfo, phenomena: e.phenomena, significance: e.significance, eventid: e.etn };
  const name = (e.report?.text && titleCase(T.header(e.report.text).title || '')) || null;
  const products = [e.report, ...(e.svs || [])].filter(p => p && p.text).map(p => ({ id: p.product_id, text: p.text, h: T.header(p.text) })).filter(p => p.h.at).sort((a, b) => a.h.at - b.h.at);
  const zones = e.ugcs.map(u => u.ugc).filter(z => ours.has(z));
  if (!zones.length) return [];
  const eventName = EVENT_NAMES[e.phenomena + '.' + e.significance] || (e.ph_name ? e.ph_name + ' ' + e.sig_name : name);
  // The messages each of the zones received: for every product, the segment that names the zone.
  const perZone = new Map();
  for (const z of zones) {
    const msgs = [];
    for (const p of products) {
      const seg = T.segments(p.text).find(s => s.zones.includes(z));
      const f = seg && T.vtecSegment(seg, ev);
      if (!f) continue;
      msgs.push({ p, f, zonesInSegment: seg.zones.filter(x => ours.has(x)).sort() });
    }
    perZone.set(z, msgs);
  }
  // Zones that always share a segment share a thread.
  const groups = new Map();
  for (const [z, msgs] of perZone) {
    if (!msgs.length) continue;
    const key = msgs.map(m => m.p.id + ':' + m.zonesInSegment.join(',')).join('|');
    if (!groups.has(key)) groups.set(key, { zones: [], msgs });
    groups.get(key).zones.push(z);
  }
  return [...groups.values()].map(g => { const id = idOf(baseId(e), groups.size > 1, g.zones); return { id, thread: toThread(id, e, eventName, g, tz, until, pageRel) }; });
}
function alertThreads() {
  const ours = new Set([...PUBLIC_ZONES, ...FIRE_ZONES]), out = [], skipped = [];
  for (const f of list('vtec/events')) {
    const e = json('vtec/events/' + f);
    for (const { id, thread } of threadsOf(e, ours, tzOf(e.wfo), { idOf: (base, split, zones) => base + (split ? '-' + zones.slice().sort()[0].toLowerCase() : '') })) if (thread) out.push(thread); else skipped.push(id);
  }
  return { threads: out.sort((a, b) => Date.parse(a.messages[0].sent_at) - Date.parse(b.messages[0].sent_at) || (a.id < b.id ? -1 : 1)), skipped };
}
const EVENT_NAMES = {};
function toThread(id, e, eventName, g, tz, until = REAL_END, pageOf = null) {
  const cap = capOf(e.phenomena, e.significance), messages = [], pages = [], changed = new Set();
  const expire = Math.max(...e.ugcs.filter(u => g.zones.includes(u.ugc)).map(u => Date.parse(u.utc_expire) || 0));
  let onset = null, ends = null;
  for (const { p, f } of g.msgs) {
    const sent = p.h.at;
    if (sent > until) break;
    const last = messages[messages.length - 1];
    if (last && last.type === 'cancel') break;
    const type = !messages.length ? 'alert' : f.action === 'CAN' ? 'cancel' : 'update';
    if (!messages.length && ['CAN', 'EXP', 'UPG'].includes(f.action)) return null;
    onset = f.begin ?? onset ?? sent;
    ends = f.action === 'UPG' ? sent : f.end ?? (Number.isFinite(expire) && expire > 0 ? expire : ends ?? onset + 24 * HOUR);
    if (ends <= onset) ends = onset + HOUR;
    const want = eventName.toUpperCase();
    const headline = f.headlines.find(h => h.includes(want)) ?? f.headlines[0] ?? (eventName + (type === 'cancel' ? ' cancelled' : ''));
    const d = unlink(f.description || headline), ins = unlink(f.instruction || '');
    if (d.changed) changed.add('messages.description');
    if (ins.changed) changed.add('messages.instruction');
    const message = {
      message_id: id + '-' + new Date(sent).toISOString().slice(0, 16).replace(/[-:T]/g, ''), type, sent_at: isoAt(sent, tz),
      ...(type === 'cancel' ? {} : { event: eventName, ...cap, onset: isoAt(onset, tz), ends: isoAt(ends, tz) }),
      headline: clip(headline, 300), description: clip(d.text, 8000), ...(ins.text ? { instruction: clip(ins.text, 4000) } : {}),
      product_id: p.id, action: f.action, vtec: f.vtec, title: clip(p.h.title || '', 160) || undefined, office: p.h.office || undefined, issued: f.issued || p.h.issued || undefined,
      ugc: clip(f.ugc, 600), codes: clip(f.codes, 800) || undefined, areas: f.areas ? clip(f.areas, 2000) : undefined,
    };
    for (const k of Object.keys(message)) if (message[k] === undefined) delete message[k];
    // One message per minute: a later product of the same minute (a correction) stands for both.
    if (last && last.sent_at === message.sent_at) { messages[messages.length - 1] = { ...message, type: last.type === 'alert' ? 'alert' : message.type }; pages[pages.length - 1] = p.id; continue; }
    messages.push(message); pages.push(p.id);
  }
  if (!messages.length) return null;
  return {
    id, source_id: 'nws', category: CATEGORY[e.phenomena] ?? 'other', zone_ids: g.zones.slice().sort(), messages,
    vtec: [e.wfo, e.phenomena, e.significance, String(e.etn).padStart(4, '0'), e.year].join('.'), changed: [...changed], products: pages,
    page: pageOf ?? 'vtec/events/' + [e.wfo, e.phenomena, e.significance, e.etn, e.year].join('.') + '.json',
  };
}

// ---- the world: places, zones and sources as the weather service names them -----------------------------------------
function world(products) {
  const latest = {};
  for (const prod of products.filter(p => p.pil.startsWith('PFM') && p.at <= REAL_END)) for (const seg of T.segments(prod.text)) {
    const m = T.pfm(seg, prod.at); if (!m) continue;
    const point = POINTS.find(p => p.pfm === m.name && p.wfo === prod.pil.slice(3));
    if (point) latest[point.id] = { m, seg, prod };
  }
  const zoneRec = id => json('nws/zones/' + id + '.json').properties;
  const zones = [...PUBLIC_ZONES, ...FIRE_ZONES].map(id => { const z = zoneRec(id); return { id, name: z.name, type: FIRE_ZONES.includes(id) ? 'fire' : 'public', office: (z.cwa || [])[0], ...((z.timeZone || [])[0] ? { timezone: z.timeZone[0] } : {}), pages: ['nws/zones/' + id + '.json'] }; });
  const places = POINTS.map(p => {
    const { m, seg, prod } = latest[p.id], pts = list('nws/points').map(f => json('nws/points/' + f)).find(x => Math.abs(x.properties.relativeLocation.geometry.coordinates[1] - m.lat) < 0.2 && Math.abs(x.properties.relativeLocation.geometry.coordinates[0] - m.lon) < 0.2 && x.properties.gridId === p.wfo);
    const ptsFile = list('nws/points').find(f => json('nws/points/' + f).id === pts.id);
    const props = pts.properties, county = json('nws/counties/' + props.county.split('/').pop() + '.json').properties;
    const st = json('nws/stations/' + p.station + '.json');
    const fire = props.fireWeatherZone.split('/').pop(), zoneIds = [seg.zones[0], ...(fire !== seg.zones[0] && FIRE_ZONES.includes(fire) ? [fire] : [])];
    return {
      id: p.id, name: m.name, region: county.name + ' County, ' + county.state, timezone: props.timeZone, zone_ids: zoneIds,
      lat: m.lat, lon: m.lon, elevation_ft: m.elevation_ft, office: prod.office,
      station: { id: p.station, name: st.properties.name, lat: st.geometry.coordinates[1], lon: st.geometry.coordinates[0], elevation_m: st.properties.elevation.value },
      pages: [prod.file, ...(ptsFile ? ['nws/points/' + ptsFile] : []), 'nws/counties/' + props.county.split('/').pop() + '.json', 'nws/stations/' + p.station + '.json'],
    };
  });
  return { zones, places, sources: SOURCES };
}

// ---- conversion -----------------------------------------------------------------------------------------------------
function convert(rawDir, { parsedOut = null } = {}) {
  RAW = path.resolve(rawDir); FETCHED = fetchLog();
  for (const [code, words] of Object.entries(EVENT_TYPES)) EVENT_NAMES[code] = words;
  const products = readProducts(), w = world(products);
  const pfo = pfoIssuances(products, w), mos = mosIssuances(), air = airForecasts(), { threads, skipped } = alertThreads(w);
  const reports = {};
  for (const p of POINTS) reports[p.id] = stationReports(p.station).filter(r => r.t <= REAL_END && r.t >= START);
  const parsed = [];
  const line = (kind, source_id, rel, date, fields) => parsed.push({ kind, source_id, collected_at: FETCHED[rel]?.fetched_at ?? null, page: rel, date, fields });
  if (parsedOut) {
    for (const i of [...pfo, ...mos]) line('issuances', 'noaa-nws-iem', i.pages[0].page, i.issued_at, { place_id: i.place_id, source_id: i.source_id, products: i.products.map(x => x.id).join(' ') });
    for (const a of air) line('issuances', 'epa-airnow', a.pages[0].page, a.issue_date, { place_id: a.place_id, source_id: 'airnow', days: a.rows.length });
    for (const [placeId, rs] of Object.entries(reports)) for (const r of rs) line('observations', 'noaa-nws-iem', r.page, isoAt(r.t, 'UTC'), { place_id: placeId, metar: r.metar.slice(0, 12) });
    // One line per alert message (a product's segment for the thread): the seed's alert threads are made of them.
    for (const t of threads) for (const m of t.messages) line('alerts', 'noaa-nws-iem', t.page, m.sent_at, { thread: t.id, event: m.event, action: m.action, product_id: m.product_id, zone_ids: t.zone_ids.join(' ') });
  }
  return { world: w, pfo, mos, air, threads, skipped, reports, parsed };
}
// The event names of VTEC codes as NWS writes them.
const EVENT_TYPES = {
  'WS.W': 'Winter Storm Warning', 'WS.A': 'Winter Storm Watch', 'WW.Y': 'Winter Weather Advisory', 'BZ.W': 'Blizzard Warning', 'BZ.A': 'Blizzard Watch', 'IS.W': 'Ice Storm Warning',
  'HW.W': 'High Wind Warning', 'HW.A': 'High Wind Watch', 'WI.Y': 'Wind Advisory', 'EW.W': 'Extreme Wind Warning', 'LW.Y': 'Lake Wind Advisory', 'DU.Y': 'Blowing Dust Advisory', 'DS.W': 'Dust Storm Warning',
  'FW.W': 'Red Flag Warning', 'FW.A': 'Fire Weather Watch', 'FG.Y': 'Dense Fog Advisory', 'SM.Y': 'Dense Smoke Advisory', 'FZ.W': 'Freeze Warning', 'FZ.A': 'Freeze Watch', 'FR.Y': 'Frost Advisory',
  'HZ.W': 'Hard Freeze Warning', 'HZ.A': 'Hard Freeze Watch', 'CW.Y': 'Cold Weather Advisory', 'EC.W': 'Extreme Cold Warning', 'EC.A': 'Extreme Cold Watch', 'WC.Y': 'Wind Chill Advisory', 'WC.W': 'Wind Chill Warning', 'WC.A': 'Wind Chill Watch',
  'HT.Y': 'Heat Advisory', 'EH.W': 'Excessive Heat Warning', 'EH.A': 'Excessive Heat Watch', 'XH.W': 'Extreme Heat Warning', 'XH.A': 'Extreme Heat Watch',
  'CF.Y': 'Coastal Flood Advisory', 'CF.W': 'Coastal Flood Warning', 'CF.A': 'Coastal Flood Watch', 'CF.S': 'Coastal Flood Statement', 'FA.Y': 'Flood Advisory', 'FA.W': 'Flood Warning', 'FA.A': 'Flood Watch', 'FF.W': 'Flash Flood Warning', 'FF.A': 'Flash Flood Watch',
  'FL.W': 'Flood Warning', 'FL.Y': 'Flood Advisory', 'FL.A': 'Flood Watch', 'SU.Y': 'High Surf Advisory', 'SU.W': 'High Surf Warning', 'BH.S': 'Beach Hazards Statement', 'RP.S': 'Rip Current Statement',
  'SV.W': 'Severe Thunderstorm Warning', 'SV.A': 'Severe Thunderstorm Watch', 'TO.W': 'Tornado Warning', 'TO.A': 'Tornado Watch', 'AQ.Y': 'Air Quality Alert', 'AS.Y': 'Air Stagnation Advisory', 'LS.Y': 'Lakeshore Flood Advisory',
};

// ---- which observations the dataset keeps -------------------------------------------------------------------------
// Of the stations' reports: the one nearest local noon on every day; every report of the last three days before the
// clock (15 to 17 December 2026, the three days of history a station page shows); one report an hour (the routine
// one nearest :55) in the rest of that week (11 to 14 December) and in the week of 14 to 20 November 2026, the
// scripted history's last detailed days; and every report from an hour before to an hour after each window the
// account watched at that place (fixtures/minimal.json and the continuation).
const LAST_DAYS = ['2026-12-15', '2026-12-17'], HOURLY = [['2026-11-14', '2026-11-20'], ['2026-12-11', '2026-12-14']];
const OLD_PLACE = { 'pl-wren-lake': 'pl-granby', 'pl-quillmere': 'pl-rocky-mountain-airport', 'pl-cinderhorn-pass': 'pl-copper-mountain', 'pl-port-brindle': 'pl-san-francisco-airport', 'pl-marrowby': 'pl-oakland-airport', 'pl-tamsin-heights': 'pl-livermore-airport' };
const MORE_WINDOWS = [['pl-oakland-airport', '2026-11-26T10:00:00-08:00', '2026-11-26T12:00:00-08:00'], ['pl-copper-mountain', '2026-12-04T15:00:00-07:00', '2026-12-04T20:00:00-07:00']];
function watchWindows() {
  const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/minimal.json'), 'utf8'));
  return [...fx.watches.map(w => [OLD_PLACE[w.place_id], w.start, w.end]), ...MORE_WINDOWS].map(([p, a, b]) => ({ place_id: p, from: Date.parse(a) - HOUR, to: Date.parse(b) + HOUR }));
}
function selectObservations(reports, world) {
  const windows = watchWindows(), out = [];
  for (const place of world.places) {
    const tz = place.timezone, rs = reports[place.id], point = POINTS.find(p => p.id === place.id), keep = new Set();
    const byDate = new Map();
    for (const [k, r] of rs.entries()) { const d = localDate(r.t, tz); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(k); }
    for (const [date, ks] of byDate) {
      const noon = localToInstant(date, '12:00', tz);
      keep.add(ks.reduce((best, k) => (Math.abs(rs[k].t - noon) < Math.abs(rs[best].t - noon) ? k : best), ks[0]));
      if (date >= LAST_DAYS[0] && date <= LAST_DAYS[1]) for (const k of ks) keep.add(k);
      if (HOURLY.some(([a, b]) => date >= a && date <= b)) {
        const hours = new Map();
        for (const k of ks) { const h = Math.floor(localMinutes(rs[k].t, tz) / 60), off = Math.abs(localMinutes(rs[k].t, tz) % 60 - 55); if (!hours.has(h) || off < hours.get(h)[1]) hours.set(h, [k, off]); }
        for (const [k] of hours.values()) keep.add(k);
      }
    }
    for (const w of windows.filter(x => x.place_id === place.id)) for (const [k, r] of rs.entries()) if (r.t >= w.from && r.t <= w.to) keep.add(k);
    for (const k of [...keep].sort((a, b) => rs[a].t - rs[b].t)) {
      const o = observationOf(point, rs[k]);
      if (o) out.push({ ...o, page: rs[k].page });
    }
  }
  return out;
}

// ---- the records file -----------------------------------------------------------------------------------------------
function records(out) {
  const pages = [], at = new Map();
  const ref = p => { const key = typeof p === 'string' ? p : p.page; if (!at.has(key)) { at.set(key, pages.length); pages.push(typeof p === 'string' ? page(p) : p); } return at.get(key); };
  const strip = ({ pages: ps, page: pg, place_name, tz, ...rest }) => rest;
  const issuances = [...out.pfo, ...out.mos].map(i => ({ ...strip(i), pages: i.pages.map(ref) }));
  const air = out.air.map(a => ({ ...strip(a), pages: a.pages.map(ref) }));
  const threads = out.threads.map(t => ({ ...strip(t), page: ref(t.page) }));
  const observations = selectObservations(out.reports, out.world).map(o => ({ ...strip(o), page: ref(o.page) }));
  const files = Object.entries(FETCHED).filter(([rel]) => !/^r[78]\//.test(rel));
  return {
    schema: 'rainshadow.noaa-records.v2',
    description: 'The real records of the full-window dataset as dev/noaa.cjs reads them from the raw pages (kept outside the repository). pages lists each raw page a record was read from with its SHA-256; records name them by index.',
    real_end: new Date(REAL_END).toISOString(),
    collection: {
      first_page_at: files.map(([, v]) => v.fetched_at).filter(Boolean).sort()[0], last_page_at: files.map(([, v]) => v.fetched_at).filter(Boolean).sort().at(-1), pages: files.length,
      stations_reports: Object.fromEntries(Object.entries(out.reports).map(([k, v]) => [k, v.length])), alert_events: new Set(out.threads.map(t => t.vtec)).size,
    },
    world: { ...out.world, zones: out.world.zones.map(z => ({ ...z, pages: z.pages.map(ref) })), places: out.world.places.map(x => ({ ...x, pages: x.pages.map(ref) })) },
    issuances, air, threads, observations, skipped_threads: out.skipped, pages,
  };
}

module.exports = { open, page, json, read, exists, list, threadsOf, placePeriods, unlink, EVENT_TYPES, HOUR,
  convert, records, POINTS, PUBLIC_ZONES, FIRE_ZONES, SOURCES, REAL_END, START, OUT, observationOf, pfmRows, pfmDays };

if (require.main === module) {
  const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const raw = arg('--raw');
  if (!raw) { console.error('usage: node dev/noaa.cjs --raw DIR [--check] [--parsed FILE]'); process.exit(2); }
  const parsedOut = arg('--parsed'), out = convert(raw, { parsedOut }), rec = records(out);
  const text = JSON.stringify(rec), gz = zlib.gzipSync(Buffer.from(text), { level: 9 });
  if (parsedOut) { fs.writeFileSync(parsedOut, out.parsed.map(x => JSON.stringify(x)).join('\n') + '\n'); console.log('Wrote ' + out.parsed.length + ' parsed records to ' + parsedOut); }
  if (process.argv.includes('--check')) {
    const old = fs.existsSync(OUT) ? zlib.gunzipSync(fs.readFileSync(OUT)).toString('utf8') : '';
    if (old !== text) { console.error('datasets/full-window/sources/noaa-records.json.gz differs from a fresh conversion'); process.exit(1); }
    console.log('noaa-records.json.gz matches the raw folder.');
  } else {
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, gz);
    console.log('Wrote ' + path.relative(ROOT, OUT) + ' (' + gz.length + ' bytes; ' + text.length + ' bytes of JSON): ' + JSON.stringify({ issuances: rec.issuances.length, air: rec.air.length, threads: rec.threads.length, messages: rec.threads.reduce((n, t) => n + t.messages.length, 0), observations: rec.observations.length, pages: rec.pages.length }));
  }
}

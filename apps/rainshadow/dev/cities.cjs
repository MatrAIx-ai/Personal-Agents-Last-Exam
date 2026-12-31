#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/cities.cjs --raw DIR           convert the city collection into datasets/full-window/sources/cities/*.json.gz
//   node dev/cities.cjs --raw DIR --check   exit 1 if a committed file differs from a fresh conversion
//
// The history of the ten standard cities, 1 January 2025 to 30 December 2026, from the pages collected on 30 December 2026
// (the folder r9 of the raw folder): for a city's own forecast point and the points its account follows, the forecast
// matrices the office issued early every morning; every hour's routine report of the city's station; and every watch,
// warning and advisory for the zones of the office's forecast points, with all its products (a storm-based warning when its
// polygon holds one of the points). It is read with dev/noaa.cjs's readers into the same records.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const N = require('./noaa.cjs'), T = require('./nws-text.cjs');
const { PEOPLE } = require('./accounts.cjs');
const { isoAt, localDate, addDays, ms } = require('../src/util.cjs');
const { toTable } = require('../src/rows.cjs');
const { sharesZone } = require('../src/model.cjs');
const { reported } = require('../src/metar.cjs');
const { instantOf } = require('../src/logs.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window/sources/cities'), NATIONAL = path.join(ROOT, 'datasets/full-window/sources/national-records.json.gz');
const R9 = 'r9/', HOUR = 3600000, FROM = '2025-01-01', TO = '2026-12-30', END = Date.parse('2026-12-31T03:00:00Z');
const compact = t => new Date(t).toISOString().slice(0, 16).replace(/[-:T]/g, '');
const pointName = name => name.replace(/^San Antonio Intl-Bexar$/, 'San Antonio Intl');

function open(rawDir) { N.open(rawDir); return JSON.parse(zlib.gunzipSync(fs.readFileSync(NATIONAL)).toString('utf8')); }

// ---- the forecast matrices of every morning ----------------------------------------------------------------------------
function issuances(city, places, page, left) {
  const out = [];
  for (let date = FROM; date <= TO; date = addDays(date, 1)) {
    const want = new Set([city.main, ...city.follows]);
    for (const dir of [city.office, city.office + '2']) {
      const rel = R9 + 'daily/' + dir + '/' + date + '.txt';
      if (!N.exists(rel)) continue;
      const text = N.read(rel), h = T.header(text), id = productId(h);
      if (!id) { left.push({ date, office: city.office, what: 'forecast', reason: 'the archive\'s matrices of the morning are an older issue sent again' }); want.clear(); continue; }
      for (const seg of T.segments(text)) {
        const m = T.pfm(seg, h.at), place = m && places.find(p => p.pfm === pointName(m.name) && Math.abs(p.lat - m.lat) < 0.1);
        if (!place || !want.has(place.id)) continue;
        want.delete(place.id);
        const { hourly, elements } = N.pfmRows(m, place.timezone);
        if (!hourly.length) { left.push({ date, place: place.id, what: 'forecast', reason: 'the matrices have no hours for the point' }); continue; }
        out.push({
          id: 'iss-nws-' + place.short + '-' + compact(h.at), source_id: 'nws', place_id: place.id, issued_at: isoAt(h.at, place.timezone),
          products: [{ id, title: h.title, issued_at: isoAt(h.at, place.timezone), issuer: h.office }],
          elements, hours: toTable(hourly), daily: N.pfmDays(m, [], place.timezone), page: page(rel),
        });
      }
    }
    for (const id of want) left.push({ date, place: id, what: 'forecast', reason: 'the archive has no matrices of the office for the morning, or none for the point' });
  }
  return out.sort((a, b) => ms(a.issued_at) - ms(b.issued_at) || (a.place_id < b.place_id ? -1 : 1));
}
// The archive's name of a product: the time of its WMO header, the office, the header and the AWIPS ID
// (202506150710-KOKX-FOUS51-PFMOKX).
function productId(h) {
  const [ttaaii, cccc, time] = h.wmo.split(/\s+/);
  for (const off of [0, 1, -1]) { const d = new Date(h.at + off * 24 * HOUR); if (d.getUTCDate() === +time.slice(0, 2)) return d.toISOString().slice(0, 10).replace(/-/g, '') + time.slice(2, 6) + '-' + cccc + '-' + ttaaii + '-' + h.awips; }
  return null; // its words are of another day than its header
}

// ---- the station's reports, a log a local day --------------------------------------------------------------------------
function logs(city, place, page) {
  const byHour = new Map();
  for (const f of N.list(R9 + 'history').filter(f => f.startsWith(place.station.id.slice(1) + '-'))) {
    const rel = R9 + 'history/' + f;
    for (const l of N.read(rel).split(/\r?\n/).slice(1)) {
      const m = /^([A-Z0-9]+),(\d{4}-\d\d-\d\d) (\d\d:\d\d),(.*)$/.exec(l);
      if (!m) continue;
      const t = Date.parse(m[2] + 'T' + m[3] + ':00Z'), metar = m[4].replace(/"/g, '').trim(), date = localDate(t, place.timezone);
      if (date < FROM || t > END || metar.length > 400 || instantOf(metar, date) !== t || reported({ observed_at: isoAt(t, 'UTC'), metar }).temp_c === undefined) continue;
      const hour = Math.floor(t / HOUR), off = Math.abs((t / 60000) % 60 - 55), old = byHour.get(hour);
      if (!old || off < old.off) byHour.set(hour, { t, off, metar, date, rel });
    }
  }
  const days = new Map();
  for (const r of [...byHour.values()].sort((a, b) => a.t - b.t)) { if (!days.has(r.date)) days.set(r.date, []); days.get(r.date).push(r); }
  return [...days].map(([date, rows]) => ({ id: 'log-' + place.short + '-' + date.replace(/-/g, ''), place_id: place.id, source_id: 'nws', date, reports: rows.map(r => r.metar).join('\n'), page: page(rows[0].rel) }));
}

// ---- watches, warnings and advisories ------------------------------------------------------------------------------------
function threads(city, places, zones, page) {
  const ours = new Set(zones.map(z => z.id)), files = new Map();
  for (const zone of ours) {
    const rel = R9 + 'vtec/byugc/' + zone + '.json';
    if (!N.exists(rel)) continue;
    for (const e of N.json(rel).events) {
      const year = /[?&]year=(\d{4})/.exec(e.url ?? '')?.[1] ?? e.issue.slice(0, 4), wfo = (/wfo=K?([A-Z]{3})\b/.exec(e.url ?? '')?.[1]) ?? e.wfo;
      files.set([wfo, e.phenomena, e.significance, e.eventid, year].join('.'), e);
    }
  }
  const out = [], none = [];
  for (const key of [...files.keys()].sort()) {
    const rel = [R9, 'r7/', ''].map(d => d + 'vtec/events/' + key + '.json').find(N.exists);
    if (!rel) { none.push(key); continue; }
    const e = N.json(rel), polygons = [R9, 'r7/'].map(d => d + 'vtec/polygons/' + key + '.json').find(N.exists);
    if (!e.ugcs?.length || !(e.report?.text || e.svs?.length)) { none.push(key); continue; }
    let polygon = null;
    if (polygons) { const g = N.json(polygons).features.at(-1)?.geometry; if (g) polygon = (g.type === 'MultiPolygon' ? g.coordinates[0] : g.coordinates)[0].map(([x, y]) => [x, y]); }
    if (polygon && !places.some(p => sharesZone(p, { zone_ids: e.ugcs.map(u => u.ugc), polygon }))) continue;
    for (const { thread } of N.threadsOf(e, ours, city.tz, { idOf: (base, split, zs) => base + '-' + zs.slice().sort()[0].toLowerCase(), until: END, page: rel })) {
      if (!thread || ms(thread.messages.at(-1).sent_at) < Date.parse('2024-12-31T00:00:00Z')) continue;
      if (polygon) thread.polygon = polygon.slice(0, 60);
      out.push({ ...thread, page: page(rel) });
    }
  }
  return { list: out.sort((a, b) => ms(a.messages[0].sent_at) - ms(b.messages[0].sent_at) || (a.id < b.id ? -1 : 1)), none: none.length };
}

function convertCity(slug, person, national) {
  const places = national.world.places.filter(p => p.office_id === person.office), zones = national.world.zones.filter(z => places.some(p => p.zone_ids.includes(z.id))), left = [];
  const main = places.find(p => p.id === person.main), city = { slug, tz: main.timezone, office: person.office, main: person.main, follows: person.saved.map(s => s[0]).filter(id => id !== person.main) };
  for (const id of [city.main, ...city.follows]) if (!places.some(p => p.id === id)) throw Error(slug + ': ' + id + ' is not a point of ' + person.office);
  const pages = [], seen = new Map(), page = rel => { if (!seen.has(rel)) { seen.set(rel, pages.length); pages.push(N.page(rel)); } return seen.get(rel); };
  const iss = issuances(city, places, page, left), log = logs(city, main, page), alerts = threads(city, places, zones, page);
  return {
    schema: 'rainshadow.city-records.v1', city: { slug, name: person.city, state: person.state, office_id: person.office, main: city.main, follows: city.follows, station: main.station.id, timezone: city.tz },
    description: 'The history of one city as dev/cities.cjs reads it from the raw pages (kept outside the repository): the forecast matrices of every morning for the city\'s point and the points its account follows, the hourly reports of its station as daily logs, and the watches, warnings and advisories for the zones of the office\'s points. pages lists each raw page with its SHA-256; records name them by index.',
    issuances: iss, logs: log, threads: alerts.list, left_out: left, events_without_a_page: alerts.none, pages,
  };
}

module.exports = { OUT, FROM, TO };

if (require.main === module) {
  const at = process.argv.indexOf('--raw'), raw = at > 0 ? process.argv[at + 1] : null, only = process.argv.includes('--city') ? process.argv[process.argv.indexOf('--city') + 1] : null;
  if (!raw) { console.error('usage: node dev/cities.cjs --raw DIR [--check]'); process.exit(2); }
  const national = open(raw);
  let bad = 0;
  fs.mkdirSync(OUT, { recursive: true });
  for (const [slug, person] of Object.entries(PEOPLE)) {
    if (!person.office || (only && only !== slug)) continue;
    const rec = convertCity(slug, person, national), text = JSON.stringify(rec), file = path.join(OUT, slug + '.json.gz');
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(file) || zlib.gunzipSync(fs.readFileSync(file)).toString('utf8') !== text) { console.error(slug + ': the committed records differ from a fresh conversion'); bad++; } else console.log(slug + ' matches');
    } else {
      const gz = zlib.gzipSync(Buffer.from(text), { level: 9 });
      fs.writeFileSync(file, gz);
      console.log(slug + ': ' + rec.issuances.length + ' forecasts (' + rec.issuances.filter(i => i.place_id === rec.city.main).length + ' of the city\'s point), ' + rec.logs.length + ' daily logs, ' + rec.threads.length + ' alert threads, ' + rec.left_out.length + ' left out, ' + Math.round(text.length / 1e5) / 10 + ' MB, ' + Math.round(gz.length / 1e5) / 10 + ' MB compressed');
    }
  }
  if (bad) process.exit(1);
}

#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/national.cjs --raw DIR           convert the second collection into datasets/full-window/sources/national-records.json.gz
//   node dev/national.cjs --raw DIR --check   exit 1 if the committed records differ from a fresh conversion
//   node dev/national.cjs --raw DIR --parsed FILE   also write every record read from the raw pages, one JSON line each
//
// The second collection (27 December 2026, the folder r7 of the raw folder) widens the dataset from six forecast points
// of two offices to 52 points of ten, at the evening each monthly seed is loaded at (its clock): each point's forecast
// (Point Forecast Matrices with the Zone Forecast Product), its station's reports of the day before, and the products in
// effect for its forecast zone, fire weather zone and county; the offices' text products and the national centers'; the
// nation's watches, warnings and advisories; and a radar and a satellite picture. It is read with dev/noaa.cjs's readers
// into the same records. Nothing issued after a clock is in the records of that clock.
//
// The third collection (the evening of the same day, the folder r8) adds, at the same clocks, the newest of the national
// centers' and the offices' other text products and the U.S. Drought Monitor's class at the 52 points.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const N = require('./noaa.cjs'), T = require('./nws-text.cjs');
const { isoAt, ms } = require('../src/util.cjs');
const { toTable } = require('../src/rows.cjs');
const { sharesZone } = require('../src/model.cjs');
const { reported } = require('../src/metar.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window/sources/national-records.json.gz');
const { HOUR } = N, DAY = 24 * HOUR;
const R7 = 'r7/', R8 = 'r8/';
const OFFICES = ['MTR', 'BOU', 'SEW', 'LOX', 'PSR', 'FWD', 'LOT', 'OKX', 'LWX', 'MFL'];
const NATIONAL = ['PMDSPD', 'PMDMRD', 'PMD30D', 'SWODY1', 'FWDDY1', 'TWOAT', 'TWOEP', 'DAYPRE'];
// The third collection's products in the order the seeds take them: dev/dataset.cjs adds them one by one while a seed
// stays under the size of one request. An office's type is the first three letters of a product's AWIPS ID.
const FURTHER = ['SWODY2', 'SWODY3', 'SWOD48', 'FWDDY2', 'FWDD38', 'PMDEPD', 'QPFERD', 'QPFHSD', 'UVICAC', 'TSUWCA', 'CODSUS', 'CODSRP', 'SIGE', 'SIGC', 'SIGW',
  'MAN', 'OMR', 'NSH', 'REC', 'RVS', 'DGT', 'CWF', 'SRF', 'RVA', 'HYD', 'ESF', 'OFFPZ6', 'OFFPZ5', 'OFFNT1', 'OFFNT2', 'HSFEP1', 'HSFAT1', 'PMD90D', 'FWF', 'LSR'];
const CENTER = /^(SWO|FWD|PMD|QPF|UVI|TSU|COD|SIG|OFF|HSF)/;
// The waters beside each office's forecast points, by the zones of its coastal waters forecast (the first is the synopsis).
const WATERS = { SEW: ['PZZ100', 'PZZ131', 'PZZ133', 'PZZ135'], LOX: ['PZZ600', 'PZZ650', 'PZZ655'], OKX: ['ANZ300', 'ANZ335', 'ANZ338', 'ANZ355'], LWX: ['ANZ500', 'ANZ535', 'ANZ538'], MFL: ['AMZ600', 'GMZ606', 'AMZ630', 'AMZ650', 'AMZ651', 'GMZ656'] };
const slug = name => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idTime = id => Date.UTC(+id.slice(0, 4), +id.slice(4, 6) - 1, +id.slice(6, 8), +id.slice(8, 10), +id.slice(10, 12));
const compact = t => new Date(t).toISOString().slice(0, 16).replace(/[-:T]/g, '');

// ---- the world: offices, places and zones ----------------------------------------------------------------------------
function world(log) {
  const lists = Object.fromEntries(['public', 'fire', 'county'].map(k => [k, new Map(N.json(R7 + 'nws/zone-lists/' + k + '.json').features.map(f => [f.properties.id, f.properties]))]));
  const gazetteer = N.json(R7 + 'gazetteer.json').points, known = new Map(N.POINTS.map(p => [p.wfo + '|' + p.pfm, p]));
  const zones = new Map(), places = [], issuer = {};
  // An office's name is the one at the head of its forecast matrices.
  for (const dir of ['products', R7 + 'products']) for (const f of N.list(dir)) if (f.includes('-PFM')) issuer[f.split('-')[3].slice(3, 6)] = T.header(N.read(dir + '/' + f)).office;
  const addZone = (type, id) => {
    if (zones.has(id)) return;
    const z = lists[type].get(id);
    if (!z) throw Error('No ' + type + ' zone record for ' + id);
    zones.set(id, { id, name: z.name, type, office: z.cwa[0], timezone: z.timeZone[0], pages: [R7 + 'nws/zone-lists/' + type + '.json'] });
  };
  for (const p of log.points) {
    const old = known.get(p.w + '|' + p.name), pointFile = N.list(R7 + 'nws/points').find(f => f.startsWith(p.lat.toFixed(4) + ',')) ?? N.list(R7 + 'nws/points').find(f => Math.abs(parseFloat(f) - p.lat) < 0.03 && Math.abs(parseFloat(f.split(',')[1]) - p.lon) < 0.03);
    const props = N.json(R7 + 'nws/points/' + pointFile).properties, county = lists.county.get(p.county), st = N.json(R7 + 'nws/stations/' + p.station + '.json'), key = p.w + '|' + p.name;
    addZone('public', p.zone); if (p.fire !== p.zone) addZone('fire', p.fire); addZone('county', p.county);
    const borough = /^(.*) \((.*)\)$/.exec(county.name);
    places.push({
      id: old ? old.id : 'pl-' + slug(p.name), short: old ? null : p.station.slice(1).toLowerCase(), known: !!old, wfo: p.w, pfm: p.name,
      name: p.name, region: (borough ? borough[1] + ' County (' + borough[2] + ')' : county.name + ' County') + ', ' + county.state, timezone: props.timeZone,
      zone_ids: [p.zone, ...(p.fire !== p.zone ? [p.fire] : []), p.county], lat: p.lat, lon: p.lon, elevation_ft: p.elev, office: issuer[p.w], office_id: p.w,
      station: { id: p.station, name: st.properties.name, lat: st.geometry.coordinates[1], lon: st.geometry.coordinates[0], elevation_m: st.properties.elevation.value },
      zip_codes: gazetteer[key].zips.map(z => z[0]).sort(), towns: gazetteer[key].towns.map(t => t[0]),
      pages: [R7 + 'nws/points/' + pointFile, R7 + 'nws/zone-lists/county.json', R7 + 'nws/stations/' + p.station + '.json'],
    });
  }
  const offices = OFFICES.map(id => {
    const o = N.json(R7 + 'nws/offices/' + id + '.json'), a = o.address;
    return { id, name: o.name, issuer: issuer[id], timezone: places.find(p => p.office_id === id).timezone, address: [a.streetAddress.replace(/\s*\n\s*/g, ', '), a.addressLocality, a.addressRegion + ' ' + a.postalCode].join(', '),
      phone: o.telephone.replace(/\s+/g, ' ').trim(), website: o.sameAs.replace(/^https?:\/\/(www\.)?/, ''), pages: [R7 + 'nws/offices/' + id + '.json'] };
  });
  return { offices, places, zones: [...zones.values()] };
}

// ---- forecasts at a clock ----------------------------------------------------------------------------------------------
// The office's newest matrices issued by the clock, and its newest zone forecast; the original offices' (Denver/Boulder
// and San Francisco Bay Area) come from the first collection's products, by the rule dev/noaa.cjs pairs them with.
function officeProducts(log, first, wfo, clock, chosen) {
  const one = id => { const rel = R7 + 'products/' + id + '.txt', text = N.read(rel); return { id, file: rel, text, ...T.header(text) }; };
  const pfm = chosen['PFM' + wfo]?.[0], zfp = chosen['ZFP' + wfo]?.[0];
  if (pfm) return { pfm: one(pfm), zfp: zfp ? one(zfp) : null };
  const mine = first.filter(p => p.pil === 'PFM' + wfo && p.at <= clock).at(-1), z = first.filter(p => p.pil === 'ZFP' + wfo && p.at <= clock && p.at >= mine.at - HOUR && p.at <= mine.at + 90 * 60000).sort((a, b) => Math.abs(a.at - mine.at) - Math.abs(b.at - mine.at))[0] ?? null;
  return { pfm: mine, zfp: z };
}
const PERIOD_NAMES = new Map();
function issuances(w, log, first, clock, chosen, left) {
  const out = [];
  for (const wfo of OFFICES) {
    const { pfm, zfp } = officeProducts(log, first, wfo, clock, chosen), mine = w.places.filter(p => p.wfo === wfo && !p.known);
    const zSegs = zfp ? T.segments(zfp.text) : [], pSegs = T.segments(pfm.text).map(seg => ({ seg, m: T.pfm(seg, pfm.at) })).filter(x => x.m);
    for (const place of mine) {
      const hit = pSegs.find(x => x.m.name === place.pfm && Math.abs(x.m.lat - place.lat) < 0.1);
      if (!hit) { left.push({ clock: isoAt(clock, 'UTC'), place: place.id, what: 'forecast', reason: 'the matrices have no segment for the point' }); continue; }
      const zs = zSegs.find(s => s.zones.includes(hit.seg.zones[0])), raw = zs ? T.zfpPeriods(zs) : [];
      for (const p of raw) PERIOD_NAMES.set(p.name, (PERIOD_NAMES.get(p.name) ?? 0) + 1);
      const tz = place.timezone, periods = zs ? N.placePeriods(raw, zfp.at, tz) : [], { hourly, elements } = N.pfmRows(hit.m, tz), daily = N.pfmDays(hit.m, periods, tz);
      if (!hourly.length) { left.push({ clock: isoAt(clock, 'UTC'), place: place.id, what: 'forecast', reason: 'the matrices have no hours for the point' }); continue; }
      const issued = Math.max(pfm.at, zs ? zfp.at : 0);
      if (issued > clock) throw Error('A forecast after its clock: ' + pfm.id);
      out.push({
        id: 'iss-nws-' + place.short + '-' + compact(issued), source_id: 'nws', place_id: place.id, issued_at: isoAt(issued, tz),
        products: [{ id: pfm.id, title: pfm.title, issued_at: isoAt(pfm.at, tz), issuer: pfm.office }, ...(zs ? [{ id: zfp.id, title: zfp.title, issued_at: isoAt(zfp.at, tz), issuer: zfp.office }] : [])],
        elements, hours: toTable(hourly), daily, pages: [pfm.file, ...(zs ? [zfp.file] : [])],
      });
    }
  }
  return out;
}

// ---- station reports of the day before a clock -----------------------------------------------------------------------------
// One report an hour, the routine one (nearest five minutes to the hour), and always the newest before the clock.
function observations(w, name, clock, hours) {
  const byStation = new Map();
  for (const f of N.list(R7 + 'asos-clock').filter(f => f.startsWith(name + '.') || f.startsWith(name + '-'))) {
    const rel = R7 + 'asos-clock/' + f;
    for (const l of N.read(rel).split(/\r?\n/).slice(1)) {
      const m = /^([A-Z0-9]+),(\d{4}-\d\d-\d\d) (\d\d:\d\d),(.*)$/.exec(l);
      if (!m) continue;
      const t = Date.parse(m[2] + 'T' + m[3] + ':00Z');
      if (t > clock || t <= clock - hours * HOUR) continue;
      if (!byStation.has(m[1])) byStation.set(m[1], new Map());
      byStation.get(m[1]).set(t, { t, metar: m[4].replace(/"/g, '').trim(), page: rel });
    }
  }
  const out = [];
  for (const place of w.places) {
    const mine = [...(byStation.get(place.station.id.slice(1)) ?? new Map()).values()].sort((a, b) => a.t - b.t)
      .map(r => ({ id: null, place_id: place.id, source_id: 'nws', observed_at: isoAt(r.t, place.timezone), metar: r.metar.slice(0, 400), t: r.t, page: r.page })).filter(o => reported(o).temp_c !== undefined);
    const hourly = new Map(), off = t => Math.abs((t / 60000) % 60 - 55);
    for (const o of mine) { const h = Math.floor(o.t / HOUR); if (!hourly.has(h) || off(o.t) < off(hourly.get(h).t)) hourly.set(h, o); }
    const keep = new Set([...hourly.values(), ...mine.slice(-1)]);
    out.push(...mine.filter(o => keep.has(o)));
  }
  return out;
}

// ---- the products in effect for the places' zones at a clock ---------------------------------------------------------------
// The events in effect or announced at the clock for a zone the first collection does not hold in full, as threads of
// the products issued by then. A storm-based product (one with a polygon) is kept when its polygon holds a place.
function threads(w, name, clock) {
  const rows = N.json(R7 + 'national/' + name + '.zones.json').data, first = new Set([...N.PUBLIC_ZONES, ...N.FIRE_ZONES]);
  const ours = new Set(w.zones.map(z => z.id).filter(z => !first.has(z))), events = new Map();
  for (const x of rows) if (ours.has(x.ugc)) events.set([x.wfo, x.phenomena, x.significance, x.eventid, x.utc_product_issue.slice(0, 4)].join('.'), x);
  const out = [];
  for (const key of [...events.keys()].sort()) {
    const rel = [R7 + 'vtec/events/' + key + '.json', 'vtec/events/' + key + '.json'].find(N.exists);
    if (!rel) throw Error('No event file for ' + key + ' at ' + name);
    const e = N.json(rel), zone = w.zones.find(z => e.ugcs.some(u => u.ugc === z.id)), polygons = R7 + 'vtec/polygons/' + key + '.json';
    let polygon = null;
    if (N.exists(polygons)) {
      const g = N.json(polygons).features.at(-1)?.geometry;
      if (g) polygon = (g.type === 'MultiPolygon' ? g.coordinates[0] : g.coordinates)[0].map(([x, y]) => [x, y]);
    }
    const zonesOf = new Set(e.ugcs.map(u => u.ugc));
    if (polygon && !w.places.some(p => sharesZone(p, { zone_ids: [...zonesOf], polygon }))) continue;
    for (const { thread } of N.threadsOf(e, ours, zone.timezone, { idOf: (base, split, zones) => base + '-' + zones.slice().sort()[0].toLowerCase(), until: clock, page: rel })) {
      if (!thread) continue;
      if (polygon) thread.polygon = polygon;
      out.push(thread);
    }
  }
  return out;
}

// The fire weather forecasts are the longest products (76 KB and 37 KB, a segment per fire weather zone): their opening
// discussion, the segments of the office's own forecast points and the closing outlook are kept, and the record says so. As
// in the alert messages, a web address in a text that is not whole is written without its scheme and "www.".
function shorten(text, zones, which) {
  const parts = text.split(/^\$\$[ \t]*\n/m), isSegment = p => /^\s*[A-Z]{2}Z\d{3}/.test(p), first = parts[0], at = first.search(/^[A-Z]{2}Z\d{3}[->]/m);
  const list = [first.slice(at), ...parts.slice(1)], segments = list.filter(isSegment), mine = segments.filter(p => T.ugcZones(/^\s*(\S+)/.exec(p)[1]).some(z => zones.has(z)));
  const kept = (first.slice(0, at) + [...mine, ...list.filter(p => !isSegment(p) && p.trim())].join('$$\n')).trimEnd();
  return { text: N.unlink(/\$\$$/.test(kept) ? kept : kept + '\n\n$$').text, kept: mine.length, note: mine.length + ' of the product\'s ' + segments.length + ' zone segments: ' + (which ?? 'those of the office\'s forecast points here.') };
}
// The products whose header names no title or office, and what stands at their head instead.
const TITLE = { CF6: 'Preliminary Local Climatological Data', TAF: 'Terminal Aerodrome Forecast', DAYPRE: '3-day Space Weather Predictions', MAN: 'Upper Air Observation, Mandatory Levels', RVS: 'Hydrologic Statement', ESF: 'Hydrologic Outlook', RVA: 'Hydrologic Summary', DGT: 'Drought Information Statement',
  SIGE: 'Convective SIGMET, Eastern United States', SIGC: 'Convective SIGMET, Central United States', SIGW: 'Convective SIGMET, Western United States' };
const ISSUER = { DAYPRE: 'NOAA Space Weather Prediction Center', SIGE: 'NWS Aviation Weather Center Kansas City MO', SIGC: 'NWS Aviation Weather Center Kansas City MO', SIGW: 'NWS Aviation Weather Center Kansas City MO' };
// The head of a product that starts with its zones' codes or has no local time: its first line of words is the title, the
// line of the office below it the issuer.
function headOf(text) {
  const lines = text.split('\n').slice(1).map(l => l.trim()).filter(Boolean), from = lines.findIndex(l => /^[A-Z0-9]{6,8}$/.test(l)) + 1;
  const words = lines.slice(from).filter(l => !/^[A-Z]{2}[CZ]\d{3}[->\d]/.test(l) && !/^[A-Z\d>-]+-$/.test(l)), at = words.findIndex(l => /^(national weather service|nws)\b/i.test(l));
  return at > 0 && at < 4 ? { title: words[at - 1], office: words[at] } : {};
}
// ---- text products, the national hazard map and the pictures at a clock ------------------------------------------------------
function products(w, chosen, further, clock) {
  const out = [], first = new Set(Object.values(chosen).flat());
  for (const type of FURTHER) for (const [kind, ids] of Object.entries(further)) {
    const national = CENTER.test(kind) && !/^FWF/.test(kind);
    if ((national ? kind : kind.slice(0, 3)) !== type || kind === 'OMRDAR') continue; // OMRDAR: a list for one desk
    for (const id of ids) {
      if (first.has(id)) continue;
      const cccc = id.split('-')[1].slice(1), rel = R8 + 'products/' + id + '.txt', whole = N.read(rel).replace(/[\x00-\x08\x0b-\x1f]/g, '').trimEnd(), h = T.header(whole), g = h.title && h.office ? {} : headOf(whole);
      const at = h.at && h.at <= clock ? h.at : idTime(id), office = w.offices.find(o => o.id === cccc), waters = type === 'CWF' && WATERS[cccc], fire = type === 'FWF' && new Set(w.zones.map(z => z.id));
      if (at > clock) throw Error(id + ' is after its clock');
      const cut = waters ? shorten(whole, new Set(waters), 'the synopsis and the waters beside the office\'s forecast points here.') : fire ? shorten(whole, fire) : { text: whole };
      if (cut.kept !== undefined && cut.kept < 2) throw Error(id + ': ' + cut.note);
      const title = h.title ?? g.title ?? TITLE[type], issuer = ISSUER[type] ?? h.office ?? g.office ?? office?.issuer;
      if (!title || !issuer) throw Error(id + ' has no title or issuer');
      out.push({ id, type, ...(national ? {} : { office_id: cccc }), ...(type === 'MAN' ? { station: kind.slice(3) } : {}), title: title.replace(/^SPC AC \d+\s+/, '').slice(0, 160), issuer,
        issued_at: isoAt(at, national ? 'UTC' : office.timezone), ...(cut.note ? { note: cut.note } : {}), text: cut.text, further: true, page: rel });
    }
  }
  for (const [kind, ids] of Object.entries(chosen)) {
    if (/^(PFM|ZFP)/.test(kind)) continue;
    for (const id of ids) {
      const rel = R7 + 'products/' + id + '.txt', whole = N.read(rel).replace(/[\x00-\x08\x0b-\x1f]/g, '').trimEnd(), h = T.header(whole), at = h.at && h.at <= clock ? h.at : idTime(id), national = NATIONAL.includes(kind);
      if (at > clock) throw Error(id + ' is after its clock');
      const { text, note } = kind.startsWith('FWF') ? shorten(whole, new Set(w.zones.map(z => z.id))) : { text: whole };
      const cccc = id.split('-')[1].slice(1), station = /^(TAF|CLI|CF6)/.test(kind) ? kind.slice(3) : null;
      out.push({ id, type: national ? kind : kind.slice(0, 3), ...(national ? {} : { office_id: cccc }), ...(station ? { station } : {}),
        title: (h.title ?? TITLE[national ? kind : kind.slice(0, 3)]).replace(/^SPC AC \d+\s+/, '').slice(0, 160), issuer: h.office ?? ISSUER[kind] ?? w.offices.find(o => o.id === cccc).issuer,
        issued_at: isoAt(at, national ? 'UTC' : w.offices.find(o => o.id === cccc).timezone), ...(note ? { note } : {}), text, page: rel });
    }
  }
  return out;
}
// The class of the U.S. Drought Monitor at each point on the newest map published by a clock: a map is valid on a Tuesday
// morning and comes out on the Thursday, at half past eight in Washington.
function drought(w, clock) {
  const maps = new Map(w.places.map(p => [p.id, N.json(R8 + 'usdm/' + p.id + '.json').data])), out = [];
  const latest = [...maps.values()][0].map(x => x.valid).filter(d => Date.parse(d + 'T13:30:00Z') + 2 * DAY <= clock).at(-1);
  for (const p of w.places) { const x = maps.get(p.id).find(x => x.valid === latest); out.push({ place_id: p.id, valid_on: latest, class: x.category === null ? null : 'D' + x.category, page: R8 + 'usdm/' + p.id + '.json' }); }
  return out;
}
// Zones in the products' own notation: "CAZ508>510-513-COZ039".
function zoneLine(zones) {
  const out = [];
  let prefix = null, from = null, to = null;
  const flush = () => { if (from !== null) out.push((prefix.shown ? '' : prefix.text) + String(from).padStart(3, '0') + (to > from ? '>' + String(to).padStart(3, '0') : '')); if (prefix) prefix.shown = true; };
  for (const z of [...new Set(zones)].sort()) {
    const text = z.slice(0, 3), n = +z.slice(3);
    if (prefix?.text === text && n === to + 1) { to = n; continue; }
    flush();
    if (prefix?.text !== text) prefix = { text, shown: false };
    from = to = n;
  }
  flush();
  return out.join('-');
}
// The weather service's own name and map colour (weather.gov/help-map) where the archive labels an event otherwise.
const ON_MAP = { 'RP.S': ['Rip Current Statement'], 'BH.S': ['Beach Hazards Statement'], 'DS.Y': ['Dust Advisory'], 'MA.W': ['Special Marine Warning'], 'MF.Y': ['Dense Fog Advisory'],
  'UP.W': ['Heavy Freezing Spray Warning', '#00bfff'], 'UP.Y': ['Freezing Spray Advisory', '#00bfff'] };
function hazardMap(name, clock) {
  const rel = R7 + 'national/' + name + '.zones.json', by = new Map();
  for (const x of N.json(rel).data) {
    if (!/^[A-Z]{2}[CZ]\d{3}$/.test(x.ugc) || Date.parse(x.utc_product_issue) > clock) continue;
    const code = x.phenomena + '.' + x.significance, [own, colour] = ON_MAP[code] ?? [], event = own ?? N.EVENT_TYPES[code] ?? x.event_label;
    if (!by.has(event)) by.set(event, { event, color: colour ?? x.nws_color.toLowerCase(), zones: [] });
    by.get(event).zones.push(x.ugc);
  }
  return { id: 'hazards-' + compact(clock), valid_at: isoAt(clock, 'UTC'), hazards: [...by.values()].sort((a, b) => (a.event < b.event ? -1 : 1)).map(h => ({ ...h, zones: zoneLine(h.zones) })), page: rel };
}
function pictures(log, name, clock) {
  const entry = rel => log.index.find(x => x.path === rel), sat = entry('satellite/' + name + '.jpg'), out = [];
  out.push({ id: 'radar-' + compact(clock), kind: 'radar', valid_at: isoAt(clock, 'UTC'), title: 'National radar mosaic, base reflectivity', file: '/img/radar/' + name + '.webp', width: 1830, height: 810,
    credit: 'NWS NEXRAD network; mosaic by the Iowa Environmental Mesonet', page: R7 + 'radar/' + name + '.png' });
  if (sat) out.push({ id: 'satellite-' + compact(Date.parse(sat.valid_at)), kind: 'satellite', valid_at: isoAt(Date.parse(sat.valid_at), 'UTC'), title: 'GOES infrared satellite picture', file: '/img/satellite/' + name + '.jpg', width: 1167, height: 500,
    credit: 'NOAA GOES satellites; composite by the Iowa Environmental Mesonet', page: R7 + 'satellite/' + name + '.jpg' });
  return out;
}

function convert(rawDir) {
  N.open(rawDir);
  const log = N.json(R7 + 'fetch-log-3.json'), later = N.json(R8 + 'fetch-log-4.json'), w = world(log), left = [], clocks = [];
  const first = N.list('products').filter(f => /-(PFM|ZFP)/.test(f)).map(f => { const text = N.read('products/' + f), id = f.slice(0, -4); return { id, file: 'products/' + f, text, ...T.header(text), pil: id.split('-')[3] }; }).filter(p => p.at).sort((a, b) => a.at - b.at);
  for (const [name, at] of log.clocks) {
    const clock = Date.parse(at), chosen = log.chosen[name];
    clocks.push({
      name, clock: at, issuances: issuances(w, log, first, clock, chosen, left), observations: observations(w, name, clock, 24), threads: threads(w, name, clock),
      products: products(w, chosen, later.chosen[name], clock), drought: drought(w, clock), hazard_map: hazardMap(name, clock), pictures: pictures(log, name, clock),
    });
  }
  // A page's address and hash; the radar pictures were fetched as PNG and are kept as WebP, the hash is the fetched file's.
  const pages = [], seen = new Map();
  const index = new Map([...log.index.map(x => [R7 + x.path, x]), ...later.index.map(x => [R8 + x.path, x])]);
  const ref = rel => {
    if (!seen.has(rel)) {
      const x = index.get(rel), kept = N.exists(rel);
      seen.set(rel, pages.length);
      pages.push(kept ? { ...N.page(rel), ...(x?.source_sha256 ? { sha256: x.source_sha256 } : {}) } : { page: rel, sha256: x.sha256, url: x.url, collected_at: x.fetched_at });
    }
    return seen.get(rel);
  };
  const strip = ({ page: p, pages: ps, ...x }) => ({ ...x, ...(p ? { page: ref(p) } : {}), ...(ps ? { pages: ps.map(ref) } : {}) });
  const times = [...log.index, ...later.index].map(x => x.fetched_at).filter(Boolean).sort();
  return {
    schema: 'rainshadow.national-records.v1',
    description: 'The records of the second collection as dev/national.cjs reads them from the raw pages (kept outside the repository): the ten offices, their 52 forecast points and zones, and for every seed\'s clock the points\' forecasts, the station reports of the 24 hours before, the products in effect for their zones, the text products, the national hazard map and the pictures. pages lists each raw page with its SHA-256; records name them by index.',
    collection: { first_page_at: times[0], last_page_at: times.at(-1), pages: log.index.length + later.index.length },
    world: { offices: w.offices.map(strip), places: w.places.map(strip), zones: w.zones.map(strip) },
    clocks: clocks.map(c => ({ ...c, issuances: c.issuances.map(strip), observations: c.observations.map(({ t, id, ...o }) => strip(o)), threads: c.threads.map(strip), products: c.products.map(strip), drought: c.drought.map(strip), hazard_map: strip(c.hazard_map), pictures: c.pictures.map(strip) })),
    left_out: left, pages,
  };
}

// Every record the raw pages of this collection hold, one line each, for the env-real-data skill's collect_stats.py: a
// page that belongs to several records (a point forecast and its zone forecast) counts under the first. The skill's check
// counts a record once for every seed that holds it, so what several seeds repeat is counted as often here: the offices and
// the points, which every seed has, and the products, the map and the pictures of 17 December 2026, which two have.
function parsedLines(rec) {
  const seeds = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/full-window/clocks.json'), 'utf8')).clocks), times = (n, f) => { for (let i = 0; i < n; i++) f(); };
  const out = [], page = i => rec.pages[i], file = p => (/^r7\/radar\/.*\.png$/.test(p.page) ? p.page.replace(/png$/, 'webp') : p.page);
  const line = (kind, source_id, i, date, fields) => out.push({ kind, source_id, collected_at: page(i).collected_at, page: file(page(i)), date, fields });
  times(seeds.length, () => {
    for (const o of rec.world.offices) line('offices', 'nws-api', o.pages[0], null, { name: o.name });
    for (const p of rec.world.places) line('places', 'nws-api', p.pages[0], null, { name: p.name, office_id: p.office_id });
  });
  const station = new Map(rec.world.places.map(p => [p.station.id.slice(1), p.id])), told = new Set(); // an event in effect at two clocks counts once
  for (const f of N.list(R7 + 'asos-clock')) {
    const i = rec.pages.findIndex(p => p.page === R7 + 'asos-clock/' + f);
    if (i < 0) continue;
    for (const l of N.read(R7 + 'asos-clock/' + f).split(/\r?\n/).slice(1)) { const m = /^([A-Z0-9]+),(\d{4}-\d\d-\d\d) (\d\d:\d\d),(.*)$/.exec(l); if (m && station.has(m[1])) line('observations', 'noaa-nws-iem', i, m[2] + 'T' + m[3] + ':00+00:00', { place_id: station.get(m[1]), metar: m[4].replace(/"/g, '').slice(0, 12) }); }
  }
  for (const c of rec.clocks) {
    for (const x of c.issuances) line('issuances', 'noaa-nws-iem', x.pages ? x.pages[0] : x.page, x.issued_at, { place_id: x.place_id, source_id: x.source_id, products: x.products.map(p => p.id).join(' ') });
    for (const x of c.threads) for (const m of x.messages) if (!told.has(m.message_id) && told.add(m.message_id)) line('alerts', 'noaa-nws-iem', x.page, m.sent_at, { category: x.category, thread: x.id, event: m.event });
    times(seeds.filter(f => f.startsWith('seeds/' + c.name)).length, () => {
      for (const x of c.products) line('products', 'noaa-nws-iem', x.page, x.issued_at, { type: x.type, office_id: x.office_id ?? 'national' });
      line('hazard_maps', 'noaa-nws-iem', c.hazard_map.page, c.hazard_map.valid_at, { events: c.hazard_map.hazards.length });
      for (const x of c.pictures) line('pictures', 'noaa-nws-iem', x.page, x.valid_at, { kind: x.kind });
    });
  }
  return out;
}

module.exports = { convert, OUT, OFFICES, NATIONAL, zoneLine, PERIOD_NAMES, slug };

if (require.main === module) {
  const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const raw = arg('--raw');
  if (!raw) { console.error('usage: node dev/national.cjs --raw DIR [--check] [--parsed FILE]'); process.exit(2); }
  const rec = convert(raw), text = JSON.stringify(rec), parsed = arg('--parsed');
  if (parsed) { const lines = parsedLines(rec); fs.writeFileSync(parsed, lines.map(x => JSON.stringify(x)).join('\n') + '\n'); console.log('Wrote ' + lines.length + ' parsed records to ' + parsed); }
  if (process.argv.includes('--check')) {
    const old = fs.existsSync(OUT) ? zlib.gunzipSync(fs.readFileSync(OUT)).toString('utf8') : '';
    if (old !== text) { console.error('datasets/full-window/sources/national-records.json.gz differs from a fresh conversion'); process.exit(1); }
    console.log('national-records.json.gz matches the raw folder.');
  } else {
    fs.writeFileSync(OUT, zlib.gzipSync(Buffer.from(text), { level: 9 }));
    const n = k => rec.clocks.reduce((s, c) => s + c[k].length, 0);
    console.log('Wrote ' + path.relative(ROOT, OUT) + ' (' + fs.statSync(OUT).size + ' bytes; ' + text.length + ' of JSON): ' + JSON.stringify({ clocks: rec.clocks.length, places: rec.world.places.length, zones: rec.world.zones.length, issuances: n('issuances'), observations: n('observations'), threads: n('threads'), products: n('products'), left_out: rec.left_out.length, pages: rec.pages.length }));
  }
}

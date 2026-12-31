#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/national.cjs --raw DIR           convert the later collections into datasets/full-window/sources/national-records.json.gz
//   node dev/national.cjs --raw DIR --check   exit 1 if the committed records differ from a fresh conversion
//
// What every monthly seed holds at its evening clock, for all forecast points and the nation: each point's forecast (Point
// Forecast Matrices with the Zone Forecast Product, and the hours of the National Digital Forecast Database), its
// station's reports of the three days before, and the products in effect for its forecast zone, fire weather zone and county; the
// offices' text products and the national centers'; the nation's watches, warnings and advisories with a product in effect
// for every kind; river gauges; and a radar and a satellite picture, and the maps of the forecast and of the air quality guidance. It is read with
// dev/noaa.cjs's readers into the same records. Nothing issued after a clock is in the records of that clock.
//
// The pages were collected on 27 December 2026 (the folders r7 and r8 of the raw folder: 52 points of ten offices at 24
// clocks) and on 30 December (r9: 24 points of four more offices at those clocks, everything at the clock of that
// evening, and for all clocks the digital forecast grid, the products behind the national map, the gauges, the offices'
// radar pictures and the air quality guidance).
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const N = require('./noaa.cjs'), T = require('./nws-text.cjs'), D = require('./ndfd.cjs');
const { isoAt, ms } = require('../src/util.cjs');
const { toTable, valueLine, distanceLine } = require('../src/rows.cjs');
const { sharesZone } = require('../src/model.cjs');
const { reported } = require('../src/metar.cjs');

const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window/sources/national-records.json.gz');
const { HOUR } = N, DAY = 24 * HOUR;
const R7 = 'r7/', R8 = 'r8/', R9 = 'r9/', LATE = '2026-12-late';
const OFFICES = ['MTR', 'BOU', 'SEW', 'LOX', 'PSR', 'FWD', 'LOT', 'OKX', 'LWX', 'MFL', 'HGX', 'PHI', 'EWX', 'SGX'];
// The products every seed holds, by the first letters of their AWIPS ID (the centers' by the whole of it).
const NATIONAL = ['PMDSPD', 'PMDMRD', 'PMD30D', 'SWODY1', 'FWDDY1', 'TWOAT', 'TWOEP', 'DAYPRE'], FIRST = /^(AFD|HWO|TAF|CLI)/;
// The third collection's products in the order the seeds take them: dev/dataset.cjs adds them one by one while a seed
// stays under the size of one request. An office's type is the first three letters of a product's AWIPS ID.
const FURTHER = ['SWODY2', 'SWODY3', 'SWOD48', 'FWDDY2', 'FWDD38', 'PMDEPD', 'QPFERD', 'QPFHSD', 'UVICAC', 'TSUWCA', 'CODSUS', 'CODSRP', 'SIGE', 'SIGC', 'SIGW',
  'CF6', 'MAN', 'OMR', 'NSH', 'REC', 'RVS', 'DGT', 'CWF', 'SRF', 'RVA', 'HYD', 'ESF', 'OFFPZ6', 'OFFPZ5', 'OFFNT1', 'OFFNT2', 'HSFEP1', 'HSFAT1', 'PMD90D', 'FWF', 'LSR'];
const CENTER = /^(SWO|FWD|PMD|QPF|UVI|TSU|COD|SIG|OFF|HSF)/;
// The waters beside each office's forecast points, by the zones of its coastal waters forecast (the first is the synopsis).
const WATERS = { HGX: ['GMZ300', 'GMZ335', 'GMZ355', 'GMZ375'], PHI: ['ANZ400', 'ANZ430', 'ANZ431', 'ANZ452', 'ANZ453'], SGX: ['PZZ700', 'PZZ740', 'PZZ745', 'PZZ750', 'PZZ775'], SEW: ['PZZ100', 'PZZ131', 'PZZ133', 'PZZ135'], LOX: ['PZZ600', 'PZZ650', 'PZZ655'], OKX: ['ANZ300', 'ANZ335', 'ANZ338', 'ANZ355'], LWX: ['ANZ500', 'ANZ535', 'ANZ538'], MFL: ['AMZ600', 'GMZ606', 'AMZ630', 'AMZ650', 'AMZ651', 'GMZ656'] };
const slug = name => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idTime = id => Date.UTC(+id.slice(0, 4), +id.slice(4, 6) - 1, +id.slice(6, 8), +id.slice(8, 10), +id.slice(10, 12));
const compact = t => new Date(t).toISOString().slice(0, 16).replace(/[-:T]/g, '');

// The short name of a point in the records' IDs: its station's code, but for the six points of the first collection.
const SHORT = { 'pl-granby': 'granby', 'pl-rocky-mountain-airport': 'bjc', 'pl-copper-mountain': 'copper', 'pl-san-francisco-airport': 'sfo', 'pl-oakland-airport': 'oak', 'pl-livermore-airport': 'lvk' };
// Three points of the Houston office stand in its Area Forecast Matrices, which give a forecast zone the same columns: its
// Point Forecast Matrices print three points only. The elevation is the airport's.
const BY_ZONE = new Set(['pl-houston-hobby', 'pl-sugar-land', 'pl-conroe']);
// Philadelphia's airport lies on the line to Delaware County, where the API puts it; its matrices name the city.
const AS_PRINTED = { 'pl-philadelphia': { zone: 'PAZ071', fire: 'PAZ071', county: 'PAC101' } };

// ---- the world: offices, places and zones ----------------------------------------------------------------------------
function world(log, late) {
  const lists = Object.fromEntries(['public', 'fire', 'county'].map(k => [k, new Map([R7 + 'nws/zone-lists/' + k + '.json', R9 + 'nws/zone-lists/' + k + '.json', R9 + 'nws/zone-lists/' + k + '-2.json'].flatMap(rel => N.json(rel).features.map(f => [f.properties.id, { ...f.properties, page: rel }])))]));
  const known = new Map(N.POINTS.map(p => [p.wfo + '|' + p.pfm, p]));
  const zones = new Map(), places = [], issuer = {}, printed = {};
  // An office's name is the one at the head of its forecast matrices; a point's elevation the one they print.
  for (const dir of ['products', R7 + 'products', R9 + 'products']) for (const f of N.list(dir)) if (f.includes('-PFM')) {
    const text = N.read(dir + '/' + f), h = T.header(text), wfo = f.split('-')[3].slice(3, 6);
    issuer[wfo] = h.office;
    if (dir === R9 + 'products') for (const seg of T.segments(text)) { const m = T.pfm(seg, h.at); if (m) printed[wfo + '|' + pointName(m.name)] = m; }
  }
  const addZone = (type, id) => {
    if (zones.has(id)) return;
    const z = lists[type].get(id);
    if (!z) throw Error('No ' + type + ' zone record for ' + id);
    zones.set(id, { id, name: z.name, type, office: z.cwa[0], timezone: z.timeZone[0], pages: [z.page] });
  };
  const add = (p, dir) => {
    const old = known.get(p.w + '|' + p.name), pointFile = N.list(dir + 'nws/points').find(f => f.startsWith(p.lat.toFixed(4) + ',' + p.lon.toFixed(4))) ?? N.list(dir + 'nws/points').find(f => f.startsWith(p.lat.toFixed(4) + ',')) ?? N.list(dir + 'nws/points').find(f => Math.abs(parseFloat(f) - p.lat) < 0.03 && Math.abs(parseFloat(f.split(',')[1]) - p.lon) < 0.03);
    const id = old ? old.id : p.id ?? 'pl-' + slug(p.name), { zone, fire, county: countyId } = { ...p, ...AS_PRINTED[id] };
    const props = N.json(dir + 'nws/points/' + pointFile).properties, county = lists.county.get(countyId), st = N.json(dir + 'nws/stations/' + p.station + '.json');
    addZone('public', zone); if (fire !== zone) addZone('fire', fire); addZone('county', countyId);
    const borough = /^(.*) \((.*)\)$/.exec(county.name), m = printed[p.w + '|' + p.name];
    places.push({
      id, short: SHORT[id] ?? p.station.slice(1).toLowerCase(), known: !!old, wfo: p.w, pfm: p.name, ...(BY_ZONE.has(id) ? { by_zone: zone } : {}),
      name: p.name, region: (borough ? borough[1] + ' County (' + borough[2] + ')' : county.name + ' County') + ', ' + county.state, timezone: props.timeZone,
      zone_ids: [zone, ...(fire !== zone ? [fire] : []), countyId], lat: p.lat, lon: p.lon, elevation_ft: p.elev ?? m?.elevation_ft ?? Math.round(st.properties.elevation.value / 0.3048), office: issuer[p.w], office_id: p.w,
      station: { id: p.station, name: st.properties.name, lat: st.geometry.coordinates[1], lon: st.geometry.coordinates[0], elevation_m: st.properties.elevation.value },
      pages: [dir + 'nws/points/' + pointFile, county.page, dir + 'nws/stations/' + p.station + '.json'],
    });
  };
  for (const p of log.points) add(p, R7);
  for (const p of late.newPoints) add(p, R9);
  const offices = OFFICES.map(id => {
    const rel = [R7, R9].map(d => d + 'nws/offices/' + id + '.json').find(N.exists), o = N.json(rel), a = o.address;
    return { id, name: o.name, issuer: issuer[id], timezone: places.find(p => p.office_id === id).timezone, address: [a.streetAddress.replace(/\s*\n\s*/g, ', '), a.addressLocality, a.addressRegion + ' ' + a.postalCode].join(', '),
      phone: o.telephone.replace(/\s+/g, ' ').trim(), website: o.sameAs.replace(/^https?:\/\/(www\.)?/, ''), pages: [rel] };
  });
  return { offices, places, zones: [...zones.values()] };
}
// "San Antonio Intl-Bexar" is printed with its county twice.
const pointName = name => name.replace(/^San Antonio Intl-Bexar$/, 'San Antonio Intl');

// ---- forecasts at a clock ----------------------------------------------------------------------------------------------
// The office's newest matrices issued by the clock, and its newest zone forecast; at the clocks of the second collection
// the original offices' (Denver/Boulder and San Francisco Bay Area) come from the first collection's products, by the rule
// dev/noaa.cjs pairs them with.
function officeProducts(first, wfo, clock, chosen) {
  const one = x => { const text = N.read(x.rel); return { id: x.id, file: x.rel, text, ...T.header(text) }; };
  const pfm = chosen['PFM' + wfo]?.[0], zfp = chosen['ZFP' + wfo]?.[0], afm = chosen['AFM' + wfo]?.[0];
  if (pfm) return { pfm: one(pfm), zfp: zfp ? one(zfp) : null, afm: afm ? one(afm) : null };
  const mine = first.filter(p => p.pil === 'PFM' + wfo && p.at <= clock).at(-1), z = first.filter(p => p.pil === 'ZFP' + wfo && p.at <= clock && p.at >= mine.at - HOUR && p.at <= mine.at + 90 * 60000).sort((a, b) => Math.abs(a.at - mine.at) - Math.abs(b.at - mine.at))[0] ?? null;
  return { pfm: mine, zfp: z, afm: null };
}
const PERIOD_NAMES = new Map();
function issuances(w, first, clock, chosen, left) {
  const out = [];
  for (const wfo of OFFICES) {
    const { pfm, zfp, afm } = officeProducts(first, wfo, clock, chosen), mine = w.places.filter(p => p.wfo === wfo && !p.known);
    const zSegs = zfp ? T.segments(zfp.text) : [], pSegs = T.segments(pfm.text).map(seg => ({ seg, m: T.pfm(seg, pfm.at) })).filter(x => x.m), aSegs = afm ? T.segments(afm.text) : [];
    for (const place of mine) {
      const from = place.by_zone ? afm : pfm, area = place.by_zone && aSegs.find(s => s.zones.includes(place.by_zone));
      const hit = place.by_zone ? area && { seg: area, m: T.pfm(area, afm.at, place) } : pSegs.find(x => pointName(x.m.name) === place.pfm && Math.abs(x.m.lat - place.lat) < 0.1);
      if (!hit?.m) { left.push({ clock: isoAt(clock, 'UTC'), place: place.id, what: 'forecast', reason: 'the matrices have no segment for the point' }); continue; }
      const zone = place.by_zone ?? hit.seg.zones[0], zs = zSegs.find(s => s.zones.includes(zone)), raw = zs ? T.zfpPeriods(zs) : [];
      for (const p of raw) PERIOD_NAMES.set(p.name, (PERIOD_NAMES.get(p.name) ?? 0) + 1);
      const tz = place.timezone, periods = zs ? N.placePeriods(raw, zfp.at, tz) : [], { hourly, elements } = N.pfmRows(hit.m, tz), daily = N.pfmDays(hit.m, periods, tz);
      if (!hourly.length) { left.push({ clock: isoAt(clock, 'UTC'), place: place.id, what: 'forecast', reason: 'the matrices have no hours for the point' }); continue; }
      const issued = Math.max(from.at, zs ? zfp.at : 0);
      if (issued > clock) throw Error('A forecast after its clock: ' + from.id);
      out.push({
        id: 'iss-nws-' + place.short + '-' + compact(issued), source_id: 'nws', place_id: place.id, issued_at: isoAt(issued, tz),
        products: [{ id: from.id, title: from.title, issued_at: isoAt(from.at, tz), issuer: from.office }, ...(zs ? [{ id: zfp.id, title: zfp.title, issued_at: isoAt(zfp.at, tz), issuer: zfp.office }] : [])],
        elements, hours: toTable(hourly), daily, pages: [from.file, ...(zs ? [zfp.file] : [])],
      });
    }
  }
  return out;
}

// ---- station reports of the three days before a clock ----------------------------------------------------------------------
// One report an hour, the routine one (nearest five minutes to the hour), and always the newest before the clock. They were
// collected for the clock, or are in the station's own history by quarter (the points of the ten standard cities).
function observations(w, name, clock, hours) {
  const byStation = new Map(), quarter = t => { const d = new Date(t); return d.getUTCFullYear() + '-' + String(Math.floor(d.getUTCMonth() / 3) * 3 + 1).padStart(2, '0'); };
  const mineOnly = f => f.startsWith(name) && /^(-(\d+|more))?\.csv$/.test(f.slice(name.length));
  const history = [...new Set([clock - hours * HOUR, clock].map(quarter))].flatMap(q => w.places.map(p => R9 + 'history/' + p.station.id.slice(1) + '-' + q + '.csv')).filter(N.exists);
  for (const rel of [...[R7, R9].flatMap(d => N.list(d + 'asos-clock').filter(mineOnly).map(f => d + 'asos-clock/' + f)), ...history]) {
    for (const l of N.read(rel).split(/\r?\n/).slice(1)) {
      const m = /^([A-Z0-9]+),(\d{4}-\d\d-\d\d) (\d\d:\d\d),(.*)$/.exec(l);
      if (!m) continue;
      const t = Date.parse(m[2] + 'T' + m[3] + ':00Z');
      if (t > clock || t <= clock - hours * HOUR) continue;
      if (!byStation.has(m[1])) byStation.set(m[1], new Map());
      if (!byStation.get(m[1]).has(t)) byStation.get(m[1]).set(t, { t, metar: m[4].replace(/"/g, '').trim(), page: rel });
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

// The page of the national map at a clock, and of an event: at the last clock the newer one, with the event's later products.
const mapPage = name => (name === LATE ? R9 : R7) + 'national/' + name + '.zones.json';
const eventPage = (key, name) => (name === LATE ? [R9, 'r9/maya/', R7, ''] : [R7, R9, '', 'r9/maya/']).map(d => d + 'vtec/events/' + key + '.json').find(N.exists);

// ---- the products in effect for the places' zones at a clock ---------------------------------------------------------------
// The events in effect or announced at the clock for a zone the first collection does not hold in full, as threads of
// the products issued by then. A storm-based product (one with a polygon) is kept when its polygon holds a place.
function threads(w, name, clock) {
  const rows = N.json(mapPage(name)).data, first = new Set([...N.PUBLIC_ZONES, ...N.FIRE_ZONES]);
  const ours = new Set(w.zones.map(z => z.id).filter(z => !first.has(z))), events = new Map();
  for (const x of rows) if (ours.has(x.ugc)) events.set([x.wfo, x.phenomena, x.significance, x.eventid, x.utc_product_issue.slice(0, 4)].join('.'), x);
  const out = [];
  for (const key of [...events.keys()].sort()) {
    const rel = eventPage(key, name);
    if (!rel) throw Error('No event file for ' + key + ' at ' + name);
    const e = N.json(rel), zone = w.zones.find(z => e.ugcs.some(u => u.ugc === z.id)), polygons = [R9, R7].map(d => d + 'vtec/polygons/' + key + '.json').find(N.exists);
    let polygon = null;
    if (polygons) {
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
function shorten(text, zones, which, most = Infinity) {
  const parts = text.split(/^\$\$[ \t]*\n/m), isSegment = p => /^\s*[A-Z]{2}[CZ]\d{3}/.test(p), first = parts[0], at = first.search(/^[A-Z]{2}[CZ]\d{3}[->]/m);
  const list = [first.slice(at), ...parts.slice(1)], segments = list.filter(isSegment), mine = segments.filter(p => (typeof zones === 'function' ? zones(p) : T.ugcZones(/^\s*(\S+)/.exec(p)[1]).some(z => zones.has(z)))).slice(0, most);
  if (mine.length === segments.length) return { text }; // nothing to leave out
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
// The products chosen for a clock, by AWIPS ID, each with its page: those of the three collections together.
function chosenAt(name, { log, later, late, charts }) {
  const out = {};
  const put = (kinds, dir) => { for (const [kind, ids] of Object.entries(kinds ?? {})) for (const id of ids) if (!(out[kind] ??= []).some(x => x.id === id)) out[kind].push({ id, rel: dir + 'products/' + id + '.txt' }); };
  if (name !== LATE) { put(log.chosen[name], R7); put(later.chosen[name], R8); }
  put(late.chosen[name], R9); put(charts?.chosen[name], R9);
  return out;
}
function products(w, chosen, clock) {
  const out = [];
  const read = (type, kind, { id, rel }, first) => {
    const national = first ? NATIONAL.includes(kind) : CENTER.test(kind) && !/^FWF/.test(kind);
    const cccc = id.split('-')[1].slice(1), whole = N.read(rel).replace(/[\x00-\x08\x0b-\x1f]/g, '').trimEnd(), h = T.header(whole), g = h.title && h.office ? {} : headOf(whole);
    const at = h.at && h.at <= clock ? h.at : idTime(id), office = w.offices.find(o => o.id === cccc), waters = type === 'CWF' && WATERS[cccc], fire = type === 'FWF' && new Set(w.zones.map(z => z.id));
    if (at > clock) throw Error(id + ' is after its clock');
    const cut = waters ? shorten(whole, new Set(waters), 'the synopsis and the waters beside the office\'s forecast points here.') : fire ? shorten(whole, fire) : { text: whole };
    if (cut.kept !== undefined && cut.kept < 2) throw Error(id + ': ' + cut.note);
    const title = h.title ?? g.title ?? TITLE[type], issuer = ISSUER[type] ?? h.office ?? g.office ?? office?.issuer, station = /^(TAF|CLI|CF6|MAN)/.test(kind) ? kind.slice(3) : null;
    if (!title || !issuer) throw Error(id + ' has no title or issuer');
    out.push({ id, type, ...(national ? {} : { office_id: cccc }), ...(station ? { station } : {}), title: title.replace(/^SPC AC \d+\s+/, '').slice(0, 160), issuer,
      issued_at: isoAt(at, national ? 'UTC' : office.timezone), ...(cut.note ? { note: cut.note } : {}), text: cut.text, ...(first ? {} : { further: true }), page: rel });
  };
  // First those that every seed holds, then the others in the order a seed takes them.
  for (const [kind, list] of Object.entries(chosen)) if (NATIONAL.includes(kind) || FIRST.test(kind)) for (const x of list) read(NATIONAL.includes(kind) ? kind : kind.slice(0, 3), kind, x, true);
  for (const type of FURTHER) for (const [kind, list] of Object.entries(chosen)) {
    if (kind === 'OMRDAR' || FIRST.test(kind) || NATIONAL.includes(kind)) continue; // OMRDAR: a list for one desk
    if ((CENTER.test(kind) && !/^FWF/.test(kind) ? kind : kind.slice(0, 3)) === type) for (const x of list) read(type, kind, x, false);
  }
  return out;
}
// The words behind the national map: for every kind of watch, warning and advisory on it at a clock, products of the events
// in effect, whole, as their offices had issued them by then (the newest one that still had the event in effect).
function alertProducts(w, name, clock) {
  const events = new Map(), out = new Map(), most = name === '2026-12' ? 2 : 1;
  for (const x of N.json(mapPage(name)).data) {
    if (!/^[A-Z]{2}[CZ]\d{3}$/.test(x.ugc) || Date.parse(x.utc_product_issue) > clock) continue;
    const key = [x.wfo, x.phenomena, x.significance, x.eventid, x.utc_product_issue.slice(0, 4)].join('.'), event = eventOf(x);
    if (!events.has(event)) events.set(event, new Map());
    events.get(event).set(key, (events.get(event).get(key) ?? 0) + 1);
  }
  for (const [event, keys] of [...events].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const found = [];
    for (const key of [...keys.keys()].sort()) {
      const rel = eventPage(key, name);
      if (!rel) continue;
      const e = N.json(rel), [wfo, phen, sig, etn] = key.split('.'), code = new RegExp('/O\\.([A-Z]{3})\\.[A-Z]' + wfo + '\\.' + phen + '\\.' + sig + '\\.' + etn.padStart(4, '0') + '\\.', 'g');
      // A part of a product is about the event when its code says so, and still in effect; the coastal waters forecasts of
      // Alaska carry no codes, only the headline: "...STORM WARNING TONIGHT AND FRIDAY...".
      const headline = new RegExp('\\.\\.\\.[^.]*\\b' + event.toUpperCase() + '\\b[^.]*\\.\\.\\.'), about = part => (/\/O\.[A-Z]{3}\./.test(part) ? [...part.matchAll(code)].some(m => !/^(CAN|EXP|UPG)$/.test(m[1])) : headline.test(part.replace(/\s+/g, ' ').toUpperCase()));
      const list = [e.report, ...(e.svs || [])].filter(p => p && p.text).map(p => ({ id: p.product_id, text: p.text.replace(/[\x00-\x08\x0b-\x1f]/g, '').trimEnd() })).map(p => ({ ...p, h: T.header(p.text), at: idTime(p.id) }))
        .filter(p => p.at <= clock && about(p.text)).sort((a, b) => a.at - b.at);
      if (list.length) found.push({ ...list.at(-1), rel, wfo, about });
    }
    // A product of an office here comes first, then the shorter ones.
    found.sort((a, b) => OFFICES.includes(b.wfo) - OFFICES.includes(a.wfo) || a.text.length - b.text.length || (a.id < b.id ? -1 : 1));
    for (const p of found.filter((x, k) => found.findIndex(y => y.id === x.id) === k).slice(0, most)) {
      const g = p.h.title && p.h.office ? {} : headOf(p.text), office = w.offices.find(o => o.id === p.wfo), pil = p.id.split('-')[3];
      if (!out.has(p.id)) out.set(p.id, { id: p.id, type: pil.slice(0, 3), ...(office ? { office_id: office.id } : {}), title: (p.h.title ?? g.title ?? event).replace(/\s+/g, ' ').slice(0, 160), issuer: (p.h.office ?? g.office ?? e4(p.wfo)).replace(/ [A-Z]{2}\d{6}$/, ''),
        issued_at: isoAt(p.h.at && p.h.at <= clock ? p.h.at : p.at, office?.timezone ?? 'UTC'), events: [], text: p.text, page: p.rel, abouts: [] });
      out.get(p.id).events.push(event); out.get(p.id).abouts.push(p.about);
    }
  }
  // A long product is cut to the first two zone segments about each of its kinds.
  const cutText = ({ abouts, ...p }) => {
    if (p.text.length <= 6000) return p;
    const parts = new Set(abouts.flatMap(about => { let n = 0; return p.text.split(/^\$\$[ \t]*\n/m).map((part, k) => (k ? part : part.slice(Math.max(0, part.search(/^[A-Z]{2}[CZ]\d{3}[->]/m))))).filter(part => /^\s*[A-Z]{2}[CZ]\d{3}/.test(part) && about(part) && n++ < 2); }).map(x => x.trim()));
    const cut = shorten(p.text, part => parts.has(part.trim()), 'the first about ' + [...new Set(p.events)].sort().map(e => 'the ' + e).join(' and ') + '.');
    return cut.kept ? { ...p, note: cut.note, text: cut.text } : p;
  };
  return { list: [...out.values()].map(cutText).map(p => ({ ...p, events: [...new Set(p.events)].sort() })), kinds: events.size, without: [...events.keys()].filter(e => ![...out.values()].some(p => p.events.includes(e))) };
}
const e4 = wfo => 'National Weather Service ' + wfo;
// The class of the U.S. Drought Monitor at each point on the newest map published by a clock: a map is valid on a Tuesday
// morning and comes out on the Thursday, at half past eight in Washington.
function drought(w, clock) {
  const pageAt = p => [R8, R9].map(d => d + 'usdm/' + p.id + '.json').find(N.exists), maps = new Map(w.places.map(p => [p.id, N.json(pageAt(p)).data])), out = [];
  const latest = [...maps.values()][0].map(x => x.valid).filter(d => Date.parse(d + 'T13:30:00Z') + 2 * DAY <= clock).at(-1);
  for (const p of w.places) { const x = maps.get(p.id).find(x => x.valid === latest); out.push({ place_id: p.id, valid_on: latest, class: x.category === null ? null : 'D' + x.category, page: pageAt(p) }); }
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
const eventOf = x => (ON_MAP[x.phenomena + '.' + x.significance] ?? [])[0] ?? N.EVENT_TYPES[x.phenomena + '.' + x.significance] ?? x.event_label;
function hazardMap(name, clock) {
  const rel = mapPage(name), by = new Map();
  for (const x of N.json(rel).data) {
    if (!/^[A-Z]{2}[CZ]\d{3}$/.test(x.ugc) || Date.parse(x.utc_product_issue) > clock) continue;
    const event = eventOf(x), colour = (ON_MAP[x.phenomena + '.' + x.significance] ?? [])[1];
    if (!by.has(event)) by.set(event, { event, color: colour ?? x.nws_color.toLowerCase(), zones: [] });
    by.get(event).zones.push(x.ugc);
  }
  return { id: 'hazards-' + compact(clock), valid_at: isoAt(clock, 'UTC'), hazards: [...by.values()].sort((a, b) => (a.event < b.event ? -1 : 1)).map(h => ({ ...h, zones: zoneLine(h.zones) })), page: rel };
}
// The pictures: the national radar mosaic and a satellite picture, the mosaic around each office, and the maps of NOAA's
// air quality guidance (dev/pictures.cjs writes the files).
const AIR = { max_8hr_o3_bc: ['ozone_8h', '8-hour maximum bias-corrected ozone'], max_1hr_o3_bc: ['ozone_1h', '1-hour maximum bias-corrected ozone'], ave_24hr_pm25_bc: ['pm25_day', 'Daily average bias-corrected PM2.5'], max_1hr_pm25_bc: ['pm25_1h', '1-hour daily maximum bias-corrected PM2.5'] };
const GRIDMAP = { high: 'Maximum temperature', low: 'Minimum temperature', pop: '12-hour probability of precipitation' };
function pictures(w, { log, late, air, maps }, name, clock) {
  const entry = rel => (name === LATE ? late : log).index.find(x => x.path === rel), sat = entry('satellite/' + name + '.jpg'), out = [], dir = name === LATE ? R9 : R7;
  out.push({ id: 'radar-' + compact(clock), kind: 'radar', valid_at: isoAt(clock, 'UTC'), title: 'National radar mosaic, base reflectivity', file: '/img/radar/' + name + '.webp', width: 1830, height: 810,
    credit: 'NWS NEXRAD network; mosaic by the Iowa Environmental Mesonet', page: dir + 'radar/' + name + '.png' });
  if (sat) out.push({ id: 'satellite-' + compact(Date.parse(sat.valid_at)), kind: 'satellite', valid_at: isoAt(Date.parse(sat.valid_at), 'UTC'), title: 'GOES infrared satellite picture', file: '/img/satellite/' + name + '.jpg', width: 1167, height: 500,
    credit: 'NOAA GOES satellites; composite by the Iowa Environmental Mesonet', page: dir + 'satellite/' + name + '.jpg' });
  for (const o of w.offices) out.push({ id: 'radar-' + o.id.toLowerCase() + '-' + compact(clock), kind: 'radar', office_id: o.id, valid_at: isoAt(clock, 'UTC'), title: 'Radar mosaic around ' + o.name.replace(/^NWS /, '') + ', base reflectivity', file: '/img/radar/office/' + o.id + '-' + name + '.webp', width: 712, height: 650,
    credit: 'NWS NEXRAD network; mosaic by the Iowa Environmental Mesonet', page: R9 + 'radar-office/' + o.id + '-' + name + '.png' });
  for (const run of air.filter(x => x.clock === name)) run.ends.forEach(([end], k) => { const [element, title] = AIR[run.el];
    out.push({ id: 'air-' + element.replace(/_/g, '-') + '-' + (k + 1) + '-' + compact(clock), kind: 'air_quality', element, day: k + 1, valid_at: isoAt(Date.parse(run.ref), 'UTC'), ends_at: isoAt(Date.parse(end), 'UTC'), title: title + ', day ' + (k + 1), file: '/img/air/' + name + '-' + element + '-' + (k + 1) + '.webp', width: 780, height: 484,
      credit: 'NOAA National Air Quality Forecast Capability', page: R9 + 'air/' + name + '-' + run.el + '.grib2' }); });
  for (const m of maps.filter(x => x.clock === name)) { const issued = m.issued.replace(/(....)(..)(..)(..)(..)/, '$1-$2-$3T$4:$5:00Z');
    out.push({ id: 'forecast-' + m.element + '-' + m.n + '-' + compact(clock), kind: 'forecast_map', element: m.element, period: m.n, valid_at: isoAt(Date.parse(issued), 'UTC'), ends_at: isoAt(Date.parse(m.ends_at), 'UTC'), title: GRIDMAP[m.element] + ', period ' + m.n, file: '/img/ndfd/' + m.file, width: 840, height: 539,
      credit: 'NWS National Digital Forecast Database', page: R9 + 'ndfd-maps/' + m.file }); }
  return out;
}
// ---- river gauges --------------------------------------------------------------------------------------------------------
// The gauges nearest each office's forecast points (twelve at most, those with a river forecast first): the level of
// every hour of the day before the clock with the newest report, and the newest forecast of the river issued by then.
const LEVEL = ['Stage', 'Tide Height', 'Pool', 'Tailwater', 'Water Surface Elevation', 'Elevation'];
function gauges(w, chosenGauges, name, clock) {
  const out = [], rows = rel => (N.exists(rel) ? N.read(rel).split(/\r?\n/).filter(Boolean).map(l => l.split(',')) : []);
  const instant = t => Date.parse(t.replace(' ', 'T') + ':00Z'), line = v => valueLine(v.map(x => (x === null || x === undefined ? '-' : x))), num = x => (x === undefined || x === '' || isNaN(+x) ? null : +x);
  for (const o of w.offices) {
    const rel = R9 + 'gauges/obs/' + name + '/' + o.id + '.csv', [head, ...obs] = rows(rel);
    if (!head) continue;
    const cols = head.map(h => /^(.*)\[(.*)\]$/.exec(h)), level = LEVEL.map(n => cols.findIndex(c => c?.[1] === n)).filter(i => i > 0), flow = cols.findIndex(c => c?.[1] === 'Flow');
    const fcst = ['', '-a', '-b'].flatMap(x => rows(R9 + 'gauges/fcst/' + name + '/' + o.id + x + '.csv').slice(1)), fRel = ['', '-b', '-a'].map(x => R9 + 'gauges/fcst/' + name + '/' + o.id + x + '.csv').find(N.exists);
    for (const [lid, title, lat, lon, , county] of chosenGauges[o.id] ?? []) {
      const mine = obs.filter(r => r[0] === lid && instant(r[1]) <= clock), col = level.find(i => mine.some(r => num(r[i]) !== null));
      if (col === undefined) continue;
      const have = mine.filter(r => num(r[col]) !== null).map(r => ({ t: instant(r[1]), v: num(r[col]), f: flow > 0 ? num(r[flow]) : null })).sort((a, b) => a.t - b.t), newest = have.at(-1), hours = new Map();
      for (const r of have) { const h = Math.round(r.t / HOUR), off = Math.abs(r.t - h * HOUR); if (off <= 10 * 60000 && (!hours.has(h) || off < hours.get(h).off)) hours.set(h, { ...r, off }); }
      const list = [...hours].sort((a, b) => a[0] - b[0]);
      if (!list.length) continue;
      const issued = [...new Set(fcst.filter(r => r[0] === lid && instant(r[1]) <= clock && r[2] === cols[col][1]).map(r => r[1]))].sort().at(-1), ahead = issued ? fcst.filter(r => r[0] === lid && r[1] === issued && num(r[7]) !== null && instant(r[6]) > clock - 6 * HOUR).map(r => ({ t: instant(r[6]), v: num(r[7]), f: num(r[8]) })).sort((a, b) => a.t - b.t) : [];
      const table = (rs, start) => ({ start: isoAt(start, o.timezone), offsets: distanceLine(rs.map(r => Math.round((r.t - start) / HOUR))), level: line(rs.map(r => r.v)), ...(rs.some(r => r.f !== null) ? { flow: line(rs.map(r => r.f)) } : {}) });
      const hourly = list.map(([h, r]) => ({ ...r, t: h * HOUR })), future = byHour(ahead);
      out.push({ id: 'gauge-' + lid.toLowerCase() + '-' + compact(clock), lid, name: title, ...(county ? { county } : {}), office_id: o.id, lat, lon, parameter: cols[col][1], unit: cols[col][2], ...(hourly.some(r => r.f !== null) || newest.f !== null ? { flow_unit: cols[flow][2] } : {}),
        latest: { at: isoAt(newest.t, o.timezone), level: newest.v, ...(newest.f !== null ? { flow: newest.f } : {}) }, observed: table(hourly, hourly[0].t), ...(future.length ? { forecast: { issued_at: isoAt(instant(issued), o.timezone), ...table(future, future[0].t) } } : {}), pages: [rel, ...(future.length ? [fRel] : [])] });
    }
  }
  return out;
}
// A forecast's rows, one an hour (a tide forecast has a row every half hour or less), and three days of an hourly one.
function byHour(rows) {
  const hours = new Map();
  for (const r of rows) { const h = Math.round(r.t / HOUR), off = Math.abs(r.t - h * HOUR); if (off <= 30 * 60000 && (!hours.has(h) || off < hours.get(h).off)) hours.set(h, { ...r, t: h * HOUR, off }); }
  const list = [...hours.values()].sort((a, b) => a.t - b.t);
  return list.length > 80 ? list.filter(r => r.t <= list[0].t + 72 * HOUR) : list;
}
// ---- the hours of the digital forecast grid ------------------------------------------------------------------------------
function gridIssuances(w, name) {
  const rel = R9 + 'ndfd/' + name + '.json';
  if (!N.exists(rel)) return [];
  const raw = N.json(rel);
  return w.places.map(p => { const i = D.issuance(raw, raw.points.indexOf(p.id), p, sent => 'iss-ndfd-' + p.short + '-' + compact(sent)); return i && { ...i, page: rel }; }).filter(Boolean);
}

function convert(rawDir) {
  N.open(rawDir);
  const log = N.json(R7 + 'fetch-log-3.json'), later = N.json(R8 + 'fetch-log-4.json'), late = N.json(R9 + 'fetch-log-5.json'), more = N.json(R9 + 'fetch-log-6.json'), charts = N.json(R9 + 'fetch-log-11.json'), maps = N.json(R9 + 'fetch-log-9.json').maps, air = N.exists(R9 + 'fetch-log-8.json') ? N.json(R9 + 'fetch-log-8.json').runs : [];
  const w = world(log, late), left = [], clocks = [], logs = { log, later, late, air, charts, maps };
  const first = N.list('products').filter(f => /-(PFM|ZFP)/.test(f)).map(f => { const text = N.read('products/' + f), id = f.slice(0, -4); return { id, file: 'products/' + f, text, ...T.header(text), pil: id.split('-')[3] }; }).filter(p => p.at).sort((a, b) => a.at - b.at);
  for (const [name, at] of late.clocks) {
    const clock = Date.parse(at), chosen = chosenAt(name, logs), words = alertProducts(w, name, clock), texts = products(w, Object.fromEntries(Object.entries(chosen).filter(([k]) => !/^(PFM|ZFP|AFM)/.test(k))), clock);
    if (words.without.length) left.push({ clock: at, what: 'alert text', kinds: words.without, reason: 'no product of an event of this kind in the pages' });
    const known = new Map(texts.map(p => [p.id, p]));
    for (const p of words.list) if (known.has(p.id)) Object.assign(known.get(p.id), { events: p.events }); else texts.push(p);
    clocks.push({
      name, clock: at, issuances: issuances(w, first, clock, chosen, left), grid: gridIssuances(w, name), observations: observations(w, name, clock, 72), threads: threads(w, name, clock),
      products: texts, drought: drought(w, clock), hazard_map: hazardMap(name, clock), pictures: pictures(w, logs, name, clock), gauges: gauges(w, more.gauge, name, clock),
    });
  }
  // A page's address and hash; a picture fetched as PNG or drawn from a grid file has the fetched file's hash.
  const pages = [], seen = new Map();
  const index = new Map([...log.index.map(x => [R7 + x.path, x]), ...later.index.map(x => [R8 + x.path, x]), ...late.index.map(x => [R9 + x.path, x]), ...more.index.map(x => [R9 + x.path, x]), ...(N.exists(R9 + 'fetch-log-7.json') ? N.json(R9 + 'fetch-log-7.json').index.map(x => [R9 + x.path, x]) : []), ...charts.index.map(x => [R9 + x.path, x]), ...N.json(R9 + 'fetch-log-9.json').index.map(x => [R9 + x.path, x]), ...air.map(x => [R9 + 'air/' + x.clock + '-' + x.el + '.grib2', { url: x.url, sha256: x.sha256, fetched_at: x.at }])]);
  const ref = rel => {
    if (!seen.has(rel)) {
      const x = index.get(rel), kept = N.exists(rel);
      seen.set(rel, pages.length);
      pages.push(kept ? { ...N.page(rel), ...(x?.source_sha256 ? { sha256: x.source_sha256 } : {}) } : { page: rel, sha256: x.sha256, url: x.url, collected_at: x.fetched_at });
    }
    return seen.get(rel);
  };
  const strip = ({ page: p, pages: ps, ...x }) => ({ ...x, ...(p ? { page: ref(p) } : {}), ...(ps ? { pages: ps.map(ref) } : {}) });
  const own = [...log.index, ...later.index, ...late.index.filter(x => !/^(daily|history|sbw|maya)\//.test(x.path)), ...more.index], times = own.map(x => x.fetched_at).filter(Boolean).sort();
  return {
    schema: 'rainshadow.national-records.v2',
    description: 'The records of every monthly seed\'s clock as dev/national.cjs reads them from the raw pages (kept outside the repository): the ' + w.offices.length + ' offices, their ' + w.places.length + ' forecast points and zones, and for each clock the points\' forecasts (the matrices with the zone forecast, and the digital forecast grid\'s hours), the station reports of the three days before, the products in effect for their zones, the text products, the national hazard map with a product in effect for every kind, the river gauges and the pictures. pages lists each raw page with its SHA-256; records name them by index.',
    collection: { first_page_at: times[0], last_page_at: times.at(-1), pages: own.length },
    world: { offices: w.offices.map(strip), places: w.places.map(strip), zones: w.zones.map(strip) },
    clocks: clocks.map(c => ({ ...c, issuances: c.issuances.map(strip), grid: c.grid.map(strip), observations: c.observations.map(({ t, id, ...o }) => strip(o)), threads: c.threads.map(strip), products: c.products.map(strip), drought: c.drought.map(strip), hazard_map: strip(c.hazard_map), pictures: c.pictures.map(strip), gauges: c.gauges.map(strip) })),
    left_out: left, pages,
  };
}

module.exports = { convert, OUT, OFFICES, NATIONAL, SHORT, LATE, zoneLine, PERIOD_NAMES, slug, compact };

if (require.main === module) {
  const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const raw = arg('--raw');
  if (!raw) { console.error('usage: node dev/national.cjs --raw DIR [--check]'); process.exit(2); }
  const rec = convert(raw), text = JSON.stringify(rec);
  if (process.argv.includes('--check')) {
    const old = fs.existsSync(OUT) ? zlib.gunzipSync(fs.readFileSync(OUT)).toString('utf8') : '';
    if (old !== text) { console.error('datasets/full-window/sources/national-records.json.gz differs from a fresh conversion'); process.exit(1); }
    console.log('national-records.json.gz matches the raw folder.');
  } else {
    fs.writeFileSync(OUT, zlib.gzipSync(Buffer.from(text), { level: 9 }));
    const n = k => rec.clocks.reduce((s, c) => s + c[k].length, 0);
    console.log('Wrote ' + path.relative(ROOT, OUT) + ' (' + fs.statSync(OUT).size + ' bytes; ' + text.length + ' of JSON): ' + JSON.stringify({ clocks: rec.clocks.length, places: rec.world.places.length, zones: rec.world.zones.length, issuances: n('issuances'), grid: n('grid'), observations: n('observations'), threads: n('threads'), products: n('products'), gauges: n('gauges'), pictures: n('pictures'), left_out: rec.left_out.length, pages: rec.pages.length }));
    for (const x of rec.left_out) console.log('left out: ' + JSON.stringify(x));
  }
}

#!/usr/bin/env node
'use strict';
// The country around a city's base map frame, part 1: what tools/build-geo.cjs needs of some 280 large files, in a few small
// ones, so that the large ones need not be kept. No map view ends in blank land: the highways, rivers, bays and lakes of the
// frame go on across county and state lines over the `ring`, which is as far as any first view of a results map reaches.
//
//   node tools/geo-around.cjs --census <raw/census> --from <folder of downloads>    write <raw/census>/around-2026/*
//
// Files written (gzip, one JSON value a line; the SHA-256 of every file read is in the first line):
//   roads.json.gz         numbered highways of the states around the cities: TIGER/Line 2026 primary and secondary roads
//   water-<metro>.json.gz rivers, bays and lakes of the counties the ring touches: TIGER/Line 2026 area water. Pieces that
//                         share an edge (a river cut at a county or state line) are joined into one shape.
//   abroad.json.gz        main roads of Mexico and Canada near the cities: Natural Earth 1:10,000,000
//   people.json.gz        population of places and county subdivisions: American Community Survey 2020-2024, table B01003
// Build time only, no network. tools/build-geo.cjs and tools/build-places.cjs check the SHA-256 of what this writes.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {METROS} = require('./metros.cjs');

// The ring in degrees of latitude on each side of the frame. A results map is a tall narrow panel beside the list: with an
// office at each end of the city it is fitted to the city's width, and so shows far more to the north and south.
const SIDE = 0.6, TALL = {nyc: 1.35, la: 1.3, houston: 1.75}, TALL_ELSE = 1.0;
const ringOf = (id, box) => { const k = Math.cos((box[1] + box[3]) / 2 * Math.PI / 180), t = TALL[id] || TALL_ELSE, r = v => Math.round(v * 1000) / 1000; return [r(box[0] - SIDE / k), r(box[1] - t), r(box[2] + SIDE / k), r(box[3] + t)]; };
// States whose US and state highways are drawn: those within three degrees of a frame.
const STATES = ['04', '05', '06', '09', '10', '11', '17', '18', '19', '22', '24', '25', '26', '32', '33', '34', '35', '36', '39', '40', '42', '44', '48', '49', '50', '51', '54', '55'];
const MIN_WATER = 5e-7, KEEP_WATER = 6e-6, WATER_TOL = 0.0003, ROAD_TOL = 0.0001;       // square degrees; degrees

const r5 = v => Math.round(v * 1e5) / 1e5;

// Shapes that share an edge become one: an edge two shapes have in common runs once each way, and both go. Exact, because
// the files of neighboring counties have the same corners. (A corner's key stays below 2 ** 53 west of 65 degrees west.)
function join(rings) {
  const ids = new Map(), pts = [], id = p => { const k = Math.round((p[0] + 180) * 1e6) * 2 ** 26 + Math.round(p[1] * 1e6); let i = ids.get(k); if (i === undefined) { i = pts.length; ids.set(k, i); pts.push(p); } return i; };
  const lines = rings.map(r => r.map(id)), S = 2 ** 26, edges = new Map();       // an edge and how often it is left
  for (const r of lines) for (let i = 0; i + 1 < r.length; i++) {
    if (r[i] === r[i + 1]) continue;
    const back = r[i + 1] * S + r[i], n = edges.get(back), on = r[i] * S + r[i + 1];
    if (!n) edges.set(on, (edges.get(on) || 0) + 1); else if (n > 1) edges.set(back, n - 1); else edges.delete(back);
  }
  const from = new Map();
  for (const [e, n] of edges) for (let i = 0; i < n; i++) { const a = Math.floor(e / S), b = e % S; if (from.has(a)) from.get(a).push(b); else from.set(a, [b]); }
  const out = [];
  for (const e of edges.keys()) {
    const start = Math.floor(e / S), ring = [start];
    for (let k = start, list; (list = from.get(k)) && list.length;) { k = list.pop(); ring.push(k); if (k === start) break; }
    if (ring.length > 3 && ring[ring.length - 1] === start) out.push(ring.map(i => pts[i]));
  }
  return out;
}

async function extract(census, from) {
  const G = require('./build-geo.cjs'), out = path.join(census, 'around-2026');
  const write = (name, head, rows) => { const b = zlib.gzipSync([head, ...rows].map(r => JSON.stringify(r)).join('\n') + '\n', {level: 9}); fs.writeFileSync(path.join(out, name), b); console.log(name.padEnd(28) + rows.length + ' rows, ' + (b.length / 1024).toFixed(0) + ' KB'); };
  const files = {}, file = (rel, name) => { const a = path.join(census, rel), b = path.join(from, name), f = fs.existsSync(a) ? a : b; files[name] = G.sha256File(f); return f; };
  const listed = names => Object.fromEntries(names.sort().map(n => [n, files[n]]));

  // Highways.
  const roads = [], names = [];
  for (const st of STATES) {
    const name = `tl_2026_${st}_prisecroads.zip`; names.push(name);
    for (const r of await G.loadLayer(file(`tiger2026-prisecroads-${st}/${name}`, name), ['FULLNAME', 'RTTYP', 'MTFCC'], r => r.RTTYP === 'I' || r.RTTYP === 'U' || r.RTTYP === 'S')) {
      const ref = G.routeRef(r.attrs, 'SR-');
      if (ref) roads.push([st, ref.kind, ref.ref, r.attrs.MTFCC === 'S1100' ? 1 : 0, r.parts.map(p => G.roundPts(G.simplifyLine(p, ROAD_TOL)))]);
    }
  }
  roads.sort((a, b) => (a[0] + a[1] + a[2] < b[0] + b[1] + b[2] ? -1 : a[0] + a[1] + a[2] > b[0] + b[1] + b[2] ? 1 : 0));
  write('roads.json.gz', {what: 'numbered highways: [state, kind, route, freeway, lines]', source: 'TIGER/Line 2026 PRISECROADS', files: listed(names)}, roads);

  // Water, county by county.
  const counties = await G.loadLayer(path.join(census, 'tiger2026-county/tl_2026_us_county.zip'), ['GEOID'], () => true);
  for (const m of METROS) {
    const ring = ringOf(m.id, G.frameOf(m.id)), names = [], rings = [];
    for (const c of counties.filter(c => c.parts.some(p => G.clipRings([p], ring).some(q => Math.abs(G.ringArea(q)) > 1e-4))).map(c => c.attrs.GEOID).sort()) {
      const name = `tl_2026_${c}_areawater.zip`; names.push(name);
      for (const w of await G.loadLayer(file(`tiger2026-areawater-${c}/${name}`, name), ['MTFCC'], (r, x0, y0, x1, y1) => (x1 - x0) * (y1 - y0) > MIN_WATER)) rings.push(...w.parts);
    }
    const rows = join(rings).filter(r => Math.abs(G.ringArea(r)) >= KEEP_WATER).map(r => G.simplifyRing(r, WATER_TOL)).filter(Boolean).map(r => G.roundPts(r)).filter(r => r.length > 3 && Math.abs(G.ringArea(r)) >= KEEP_WATER).sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1] || a.length - b.length);
    write('water-' + m.id + '.json.gz', {what: 'rings of water, a hole runs the other way round', source: 'TIGER/Line 2026 AREAWATER', files: listed(names)}, rows);
  }

  // Mexico and Canada.
  const abroad = (await G.loadLayer(file('../natural-earth/ne_10m_roads.zip', 'ne_10m_roads.zip'), ['type', 'name', 'sov_a3', 'scalerank'], (r, x0, y0, x1, y1) => /^(MEX|CAN)$/.test(r.sov_a3) && /^(Major Highway|Beltway|Secondary Highway)$/.test(r.type) && y1 > 24 && y0 < 48.5)).map(r => [r.attrs.sov_a3, r.attrs.type, r.attrs.name || null, r.parts.map(p => p.map(q => q.map(r5)))]);
  write('abroad.json.gz', {what: 'main roads: [country, type, name, lines]', source: 'Natural Earth 1:10m roads', files: listed(['ne_10m_roads.zip'])}, abroad);

  // People.
  const acs = 'acsdt5y2024-b01003.dat', people = fs.readFileSync(file('acs2024/' + acs, acs), 'utf8').split('\n').map(l => /^(1600000|0600000)US(\d+)\|(\d+)\|/.exec(l)).filter(Boolean).map(x => [x[2], Number(x[3])]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  write('people.json.gz', {what: 'population by GEOID: places (7 digits) and county subdivisions (10)', source: 'American Community Survey 2020-2024, table B01003', files: listed([acs])}, people);
}
// The towns of the country: every Census place, and the townships and towns (county subdivisions) of the four states where
// people name those as their town (Cherry Hill, Greenwich), unless a place close by has the name.
// San Francisco's Census point lies at its islands 30 miles out at sea; it has the point the GNIS gives.
const CENTER = {'0667000': {lat: 37.775, lng: -122.41944}};
const TOWNSHIPS = new Set(['CT', 'NJ', 'NY', 'PA']);
function townsOf(places, subdivisions, people) {
  const row = p => ({geoid: p.GEOID, state: p.USPS, lat: r5(Number(p.INTPTLAT)), lng: r5(Number(p.INTPTLONG)), people: people.get(p.GEOID) ?? null, ...CENTER[p.GEOID]});
  const towns = places.map(p => ({name: p.NAME.replace(/ (city|town|CDP|village|borough)$/, ''), cdp: p.LSAD === '57', ...row(p)})), by = new Map();
  for (const t of towns) { const k = t.state + '|' + t.name; if (by.has(k)) by.get(k).push(t); else by.set(k, [t]); }
  for (const s of subdivisions) {
    const m = TOWNSHIPS.has(s.USPS) && /^(.+) (township|town)$/.exec(s.NAME);
    if (!m) continue;
    const t = {name: m[1], cdp: false, township: true, ...row(s)};
    if (!(by.get(t.state + '|' + t.name) || []).some(o => Math.hypot(o.lat - t.lat, (o.lng - t.lng) * 0.76) < 0.12)) towns.push(t);
  }
  return towns;
}
// The rows of a file written here.
const rowsOf = f => zlib.gunzipSync(fs.readFileSync(f)).toString('utf8').trimEnd().split('\n').slice(1).map(l => JSON.parse(l));

module.exports = {ringOf, rowsOf, townsOf, join};
if (require.main === module) {
  const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? path.resolve(args[i + 1]) : null; };
  if (!opt('--census') || !opt('--from')) { process.stderr.write('usage: geo-around.cjs --census <raw/census> --from <folder of downloads>\n'); process.exit(2); }
  extract(opt('--census'), opt('--from')).catch(e => { process.stderr.write(String(e.stack || e) + '\n'); process.exit(1); });
}

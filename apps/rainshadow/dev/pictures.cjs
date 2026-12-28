#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/pictures.cjs --raw DIR           write the pictures and maps of gui/www from the collected files under DIR
//   node dev/pictures.cjs --raw DIR --check   exit 1 if a committed file differs from a fresh build
// DIR is the collection folder of the evaluation dataset (see datasets/full-window/README.md). What is copied:
//   img/nws/{day,night}/NAME.png   the National Weather Service's forecast icons (photographs), byte for byte
//   img/topo/PLACE.jpg             the topographic map around each forecast point: USGS National Map tiles
//   img/radar/CLOCK.webp           the national radar mosaic at each seed's clock (Iowa Environmental Mesonet)
//   img/satellite/CLOCK.jpg        the GOES infrared picture at each seed's clock (Iowa Environmental Mesonet)
// and what is drawn from public outlines, by this script alone:
//   img/map/us-*.svg, map/us.js    the national map: the base, the lines over it and every zone's outline
//   img/map/OFFICE-*.svg, map/OFFICE.js   the same for the area around each of the ten forecast offices
//   img/map/radar-*.svg, img/map/satellite-lines.svg   states and coasts under and over the two pictures
//   img/credits.json               every file with its SHA-256, source, author and licence
// The outlines are the weather service's forecast zones, fire weather zones, counties and marine zones (as the Iowa
// Environmental Mesonet serves them, to 1/500 degree), the Census Bureau's states and counties (us-atlas) and, for the
// neighbouring countries, Natural Earth. The maps are the App's own drawings in the layout of the weather service's.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const WWW = path.resolve(__dirname, '../gui/www');
const argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const check = argv.includes('--check');
const NWS = 'National Weather Service', PD = 'Public domain (a work of the U.S. federal government)';
const COLOUR = { water: '#e1fbff', land: '#ffffff', abroad: '#c9c9c9', county: '#a9a9a9', state: '#4a4a4a', marine: '#63c5c9' };
const MARINE = new Set(['AM', 'GM', 'AN', 'LC', 'LE', 'LH', 'LO', 'SL', 'LM', 'LS', 'PH', 'PK', 'PM', 'PS', 'PZ']);

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const out = new Map(), credits = [];
const put = (rel, data, credit) => { const b = Buffer.isBuffer(data) ? data : Buffer.from(data.trim() + '\n'); out.set(rel, b); if (credit) credits.push({ file: rel, sha256: sha(b), ...credit }); };

// ---- outlines ---------------------------------------------------------------------------------------------------------
// Douglas-Peucker on an open line; a ring is split at the point farthest from its start.
function line(pts, tol) {
  const n = pts.length - 1;
  if (n < 2) return pts;
  const keep = new Uint8Array(pts.length), stack = [[0, n]];
  keep[0] = keep[n] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    let far = -1, best = tol;
    for (let i = a + 1; i < b; i++) { const d = len ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len : Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (d > best) { best = d; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function ring(pts, tol) {
  let mid = 0;
  for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) > Math.hypot(pts[mid][0] - pts[0][0], pts[mid][1] - pts[0][1])) mid = i;
  return mid ? [...line(pts.slice(0, mid + 1), tol), ...line([...pts.slice(mid), pts[0]], tol).slice(1, -1)] : pts;
}
// A path in whole units, relative: "M210 79l6-4 2 9z".
const number = v => String(v);
function pathOf(points, closed) {
  let d = '', px = 0, py = 0, first = true, command = '';
  for (const [x, y] of points) {
    if (first) { d += 'M' + x + ' ' + y; first = false; } else {
      const dx = x - px, dy = y - py;
      if (!dx && !dy) continue;
      const a = number(dx), b = number(dy);
      d += (command === 'l' ? (a[0] === '-' ? '' : ' ') : 'l') + a + (b[0] === '-' ? '' : ' ') + b; command = 'l';
    }
    px = x; py = y;
  }
  return d + (closed ? 'z' : '');
}
const whole = p => [Math.round(p[0]), Math.round(p[1])];
const boxOf = pts => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const meets = (b, v) => b[2] >= v[0] && b[0] <= v[2] && b[3] >= v[1] && b[1] <= v[3];
// Rings of [longitude, latitude] as one path in a view (its projection, its box and a tolerance); tiny islands go, the
// largest ring stays however small.
function shape(rings, view) {
  const parts = [];
  for (const r of rings) {
    const pts = r.map(([lon, lat]) => view.project(lon, lat)), b = boxOf(pts);
    if (!meets(b, view.box)) continue;
    parts.push({ size: Math.max(b[2] - b[0], b[3] - b[1]), d: () => pathOf(ring(pts, view.tol).map(whole), true) });
  }
  if (!parts.length) return '';
  const largest = parts.reduce((a, p) => (p.size > a.size ? p : a));
  return parts.filter(p => p === largest || p.size >= view.least).map(p => p.d()).filter(d => d.includes('l')).join('');
}

// The Census Bureau's counties and states (TopoJSON): every line once, and the states' areas.
function atlas(topology) {
  const { scale: [sx, sy], translate: [tx, ty] } = topology.transform;
  const arcs = topology.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
  const ringOf = list => list.flatMap((i, k) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return k ? a.slice(1) : a; });
  const polygons = g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []);
  const used = object => { const s = new Set(); for (const g of topology.objects[object].geometries) for (const p of polygons(g)) for (const r of p) for (const i of r) s.add(i < 0 ? ~i : i); return s; };
  const states = topology.objects.states.geometries.map(g => ({ id: g.id, rings: polygons(g).flatMap(p => p.map(ringOf)) })), stateArcs = used('states');
  return { states, stateLines: [...stateArcs].map(i => arcs[i]), countyLines: [...used('counties')].filter(i => !stateArcs.has(i)).map(i => arcs[i]) };
}
// Zone shapes: "x,y dx,dy …|…" in 1/500 degree.
const ringsOf = text => text.split('|').map(r => { let x = 0, y = 0; return r.split(' ').map(p => { const [dx, dy] = p.split(',').map(Number); x += dx; y += dy; return [x / 500, y / 500]; }); });

// ---- the views --------------------------------------------------------------------------------------------------------
const RAD = Math.PI / 180;
function conic(parallel, meridian, scale, tx, ty) {
  const n = Math.sin(parallel * RAD), F = Math.cos(parallel * RAD) * Math.tan(Math.PI / 4 + parallel * RAD / 2) ** n / n;
  return (lon, lat) => { const r = F / Math.tan(Math.PI / 4 + lat * RAD / 2) ** n, t = n * ((lon > 100 ? lon - 360 : lon) - meridian) * RAD; return [scale * r * Math.sin(t) + tx, scale * r * Math.cos(t) + ty]; };
}
const plate = f => (lon, lat) => [((lon > 100 ? lon - 360 : lon) - f.w) / (f.e - f.w) * f.width, (f.n - lat) / (f.n - f.s) * f.height];
// The national map: 802 by 502 pixels in units of half a pixel, a conic projection, with Alaska and Hawaii in boxes at the
// bottom left, as the weather service's front page lays it out.
const US = { width: 1604, height: 1004 };
const BOX = { alaska: [0, 770, 264, 1004], hawaii: [274, 770, 496, 1004] };
const VIEWS = {
  main: { project: conic(45, -99.5, 1858.6, 755, -1579.4), box: [0, 0, 1604, 1004], tol: 0.8, least: 3 },
  alaska: { project: conic(63, -152, 470, 158, 647), box: BOX.alaska, tol: 0.7, least: 2 },
  hawaii: { project: (lon, lat) => [274 + (lon + 161.6) / 8 * 222, 1004 - (lat - 16.9) / 8.05 * 234], box: BOX.hawaii, tol: 0.5, least: 2 },
};
const viewOf = ugc => (/^(AK|PK)/.test(ugc) ? 'alaska' : /^(HI|PH)/.test(ugc) ? 'hawaii' : 'main');
const OFFSHORE = /^(GU|AS|PM|PS|FM|MH|MP|PW|PR|VI)/;
// The map on the weather service's own page of the San Francisco Bay Area office, as captured on 4 December 2026
// (evidence/reference): the area it frames, the towns it names that have room beside the App's points, and its buoys, whose positions are read from the picture
// against its twenty towns, to about 0.02 of a degree.
const OWNMAP = {
  MTR: { source: 'https://www.weather.gov/mtr/', frame: { w: -125.16, e: -119.31, n: 39.77, s: 35.56 },
    towns: ['Ukiah, CA', 'Napa, CA', 'Fremont, CA', 'Stockton, CA', 'Merced, CA', 'Fresno, CA', 'Santa Cruz, CA', 'Hollister, CA', 'Salinas, CA', 'King City, CA', 'South Lake Tahoe, CA', 'Reno, NV'],
    buoys: [['46014', 39.24, -123.99], ['46013', 38.24, -123.31], ['46026', 37.75, -122.84], ['46012', 37.35, -122.89], ['46042', 36.79, -122.4], ['46028', 35.8, -121.91]] },
};

// An outline under or over a picture is stretched with it (STRETCH): an office's area is cut from the national picture.
const STRETCH = ' preserveAspectRatio="none"';
function svg(w, h, body, extra = '') {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w / 2 + '" height="' + h / 2 + '"' + extra + '>\n' + body + '\n</svg>';
}
const strokes = (lines, view, colour, width) => {
  const d = [];
  for (const l of lines) { const pts = l.map(([lon, lat]) => view.project(lon, lat)); if (!meets(boxOf(pts), view.box)) continue; const p = pathOf(line(pts, view.tol).map(whole), false); if (p.includes('l')) d.push(p); }
  return '<path fill="none" stroke="' + colour + '" stroke-width="' + width + '" stroke-linejoin="round" d="' + d.join('') + '"/>';
};
const area = (rings, view, colour) => '<path fill="' + colour + '" d="' + shape(rings, view) + '"/>';
const outlines = (zones, view, colour, width) => '<path fill="none" stroke="' + colour + '" stroke-width="' + width + '" stroke-linejoin="round" d="' + zones.map(z => shape(z, view)).join('') + '"/>';
const module_ = (what, value) => '// Generated by dev/pictures.cjs: ' + what + '\nexport default ' + JSON.stringify(value).replace(/"([A-Za-z][A-Za-z0-9]*)":/g, '$1:') + ';';

const ZONES_CREDIT = { source: 'https://mesonet.agron.iastate.edu/api/1/nws/ugcs.geojson', author: NWS + ' (zone and county outlines), served by the Iowa Environmental Mesonet', licence: PD, changes: 'projected, simplified and drawn by dev/pictures.cjs' };
const BASE_CREDIT = { source: 'https://www.census.gov/geographies/mapping-files.html (states and counties, through the npm package us-atlas 3.0.1); https://www.naturalearthdata.com (neighbouring countries)', author: 'U.S. Census Bureau; Natural Earth', licence: 'Public domain', changes: 'projected, simplified and drawn by dev/pictures.cjs with the National Weather Service\'s marine zones' };

function build(raw) {
  const read = rel => fs.readFileSync(path.join(raw, rel)), json = rel => JSON.parse(read(rel));
  const log = json('r7/fetch-log-3.json'), logged = new Map(log.index.map(x => [x.path, x]));
  // ---- copies ----
  for (const time of ['day', 'night']) for (const name of fs.readdirSync(path.join(raw, 'icons', time)).filter(n => n.endsWith('.png')).sort())
    put('img/nws/' + time + '/' + name, read('icons/' + time + '/' + name), { what: 'Forecast icon "' + name.slice(0, -4) + '" (' + time + ')', source: 'https://api.weather.gov/icons/land/' + time + '/' + name.slice(0, -4) + '?size=medium', author: NWS, licence: PD, changes: 'none' });
  const places = require('../datasets/full-window/seeds/2026-12.json').places, topo = json('r7/usgs.json').meta;
  for (const p of log.points) {
    const place = places.find(x => x.name === p.name && x.office_id === p.w), t = topo.find(x => x.key === p.w + '-' + p.name), file = fs.readdirSync(path.join(raw, 'r7/usgs')).find(f => f.replace(/[^A-Za-z]/g, '') === (p.w + p.name + 'jpg').replace(/[^A-Za-z]/g, ''));
    if (!place || !t || !file) throw Error('No topographic map for ' + p.w + ' ' + p.name);
    put('img/topo/' + place.id + '.jpg', read('r7/usgs/' + file), { what: 'Topographic map around ' + place.name + ', ' + place.region + ' (zoom ' + t.z + ', ' + t.tiles.length + ' tiles)', source: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD, changes: 'tiles joined and cropped to ' + t.w + ' by ' + t.h + ' pixels centred on the point' });
  }
  for (const [name, clock] of log.clocks) {
    const r = logged.get('radar/' + name + '.png'), s = logged.get('satellite/' + name + '.jpg');
    put('img/radar/' + name + '.webp', read('r7/radar/' + name + '.webp'), { what: 'National radar mosaic (NEXRAD base reflectivity) of ' + clock, source: r.url, author: NWS + ' (NEXRAD); mosaic by the Iowa Environmental Mesonet', licence: PD, changes: 'scaled from 2440 to 1830 pixels wide' });
    if (s) put('img/satellite/' + name + '.jpg', read('r7/satellite/' + name + '.jpg'), { what: 'GOES infrared picture of ' + s.valid_at, source: s.url, author: 'NOAA (GOES); composite by the Iowa Environmental Mesonet', licence: PD, changes: 'converted from GeoTIFF and scaled from 1750 to 1167 pixels wide' });
  }

  // ---- drawn maps ----
  const us = atlas(json('r7/base/us-counties-10m.json')), abroad = json('r7/base/neighbours.json').countries.flatMap(c => c.g), towns = json('r7/base/towns.json').towns;
  const shapes = json('r7/ugc-shapes.json'), all = new Map(Object.entries(shapes.out).filter(([, v]) => v[2]).map(([k, [wfo, name, r]]) => [k, { wfo, name, rings: ringsOf(r) }]));
  const fire = new Map(Object.entries(shapes.fire).filter(([k, v]) => shapes.out[k]?.[2] !== v[2]).filter(([, v]) => v[2]).map(([k, [wfo, name, r]]) => [k, { wfo, name, rings: ringsOf(r) }]));
  const marine = [...all].filter(([k]) => MARINE.has(k.slice(0, 2))).map(([k, z]) => ({ id: k, rings: z.rings }));
  const landRings = us.states.flatMap(s => s.rings);

  // The nation.
  const inset = (name, body) => { const [x0, y0, x1, y1] = BOX[name]; return '<clipPath id="' + name + '"><path d="M' + x0 + ' ' + y0 + 'H' + x1 + 'V' + y1 + 'H' + x0 + 'z"/></clipPath><g clip-path="url(#' + name + ')">' + body + '</g>'; };
  const frame = b => '<path fill="none" stroke="#8a8a8a" stroke-width="2" d="M' + b[0] + ' ' + b[1] + 'H' + b[2] + 'V' + b[3] + 'H' + b[0] + 'z"/>';
  const base = (v, water = '') => water + area(abroad, v, COLOUR.abroad) + area(landRings, v, COLOUR.land);
  const lines = v => outlines(marine.filter(z => (viewOf(z.id) === 'main' ? 'main' : viewOf(z.id)) === Object.keys(VIEWS).find(k => VIEWS[k] === v)).map(z => z.rings), v, COLOUR.marine, 1.6) + strokes(us.countyLines, v, COLOUR.county, 1) + strokes(us.stateLines, v, COLOUR.state, 2);
  const boxFill = b => '<path fill="' + COLOUR.water + '" d="M' + b[0] + ' ' + b[1] + 'H' + b[2] + 'V' + b[3] + 'H' + b[0] + 'z"/>';
  put('img/map/us-base.svg', svg(US.width, US.height, base(VIEWS.main, '<path fill="' + COLOUR.water + '" d="M0 0H1604V1004H0z"/>') + '\n' + inset('alaska', base(VIEWS.alaska, boxFill(BOX.alaska))) + '\n' + inset('hawaii', base(VIEWS.hawaii, boxFill(BOX.hawaii)))), { what: 'National map: water, land and neighbouring countries', ...BASE_CREDIT });
  put('img/map/us-lines.svg', svg(US.width, US.height, '<clipPath id="main"><path d="M0 0H1604V1004H496V770H0z"/></clipPath><g clip-path="url(#main)">' + lines(VIEWS.main) + '</g>\n' + inset('alaska', lines(VIEWS.alaska)) + '\n' + inset('hawaii', lines(VIEWS.hawaii)) + '\n' + frame(BOX.alaska) + frame(BOX.hawaii)), { what: 'National map: county, state and marine zone lines', ...BASE_CREDIT });
  const offices = [...new Set([...all.values()].map(z => z.wfo))].sort(), national = { width: US.width, height: US.height, offices, zones: {}, fire: {}, names: {} };
  for (const [table, list] of [['zones', all], ['fire', fire]]) for (const [id, z] of [...list].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (table === 'zones') national.names[id] = z.name;
    if (OFFSHORE.test(id)) continue;
    const d = shape(z.rings, VIEWS[viewOf(id)]);
    if (d) national[table][id] = [offices.indexOf(z.wfo), d];
  }
  // Where the App's forecast points stand on the national map.
  national.points = Object.fromEntries(places.filter(p => p.lat != null).map(p => [p.id, VIEWS.main.project(p.lon, p.lat).map(Math.round)]));
  const { names, ...drawn } = national;
  put('map/us.js', module_('every forecast zone, county and marine zone on the national map (its office, its outline in half pixels)', drawn), { what: 'Outlines of the forecast zones, counties and marine zones on the national map', ...ZONES_CREDIT });
  put('map/names.js', module_('the name of every forecast zone, county and marine zone', names), { what: 'Names of the forecast zones, counties and marine zones', ...ZONES_CREDIT, changes: 'none' });

  // The area around each office: 356 by 325 pixels, equirectangular, wide enough for its zones and their neighbours; the
  // weather service's own frame, towns and buoys where a capture of its map is in evidence/reference.
  const W = 712, H = 650;
  for (const wfo of [...new Set(log.points.map(p => p.w))]) {
    const id = wfo.toLowerCase(), land = [...all].filter(([k, z]) => z.wfo === wfo && !MARINE.has(k.slice(0, 2))).flatMap(([, z]) => z.rings.flat()), coastal = [...all].filter(([k, z]) => z.wfo === wfo && MARINE.has(k.slice(0, 2)) && !/^L/.test(k)).length > 0;
    const b = boxOf(land), pad = coastal ? 0.16 : 0.1, seaward = { MTR: [-1.2, 0], SEW: [-1.1, 0], LOX: [-0.6, 0], OKX: [0, 0.4], MFL: [-0.4, 0.4], LWX: [0, 0] }[wfo] ?? [0, 0];
    let w = b[0] - (b[2] - b[0]) * pad + seaward[0], e = b[2] + (b[2] - b[0]) * pad + seaward[1], s = b[1] - (b[3] - b[1]) * pad, n = b[3] + (b[3] - b[1]) * pad;
    const k = Math.cos((n + s) / 2 * RAD), want = W / H, have = (e - w) * k / (n - s);
    if (have < want) { const more = ((n - s) * want / k - (e - w)) / 2; w -= more; e += more; } else { const more = ((e - w) * k / want - (n - s)) / 2; s -= more; n += more; }
    const own = OWNMAP[wfo];
    if (own) ({ w, e, n, s } = own.frame);
    const f = { w: +w.toFixed(3), e: +e.toFixed(3), n: +n.toFixed(3), s: +s.toFixed(3), width: W, height: H }, view = { project: plate(f), box: [0, 0, W, H], tol: 0.7, least: 3 };
    // Towns by population, or those of the weather service's own map, each with room for its name; the App's own points are
    // drawn over the map as links, and keep clear of the names drawn here ("names", in half pixels).
    const buoys = (own?.buoys || []).map(([name, lat, lon]) => ({ name: 'Buoy ' + name, left: true, xy: view.project(lon, lat) })).map(b => ({ name: b.name, left: true, x: Math.round(b.xy[0]), y: Math.round(b.xy[1]) }));
    const first = new Set(own?.towns || []);
    const taken = log.points.filter(p => p.w === wfo).map(p => { const [x, y] = view.project(p.lon, p.lat); return [x - 14, y - 16, x + 14 + 12 * p.name.replace(/ International Airport$| Airport$/, '').slice(0, 16).length, y + 16]; }).concat(buoys.map(b => [b.x - 10 - b.name.length * 11.2, b.y - 13, b.x + 6, b.y + 13])), labels = [];
    for (const [name, state, lat, lon, population] of towns) {
      if (own && !first.has(name + ', ' + state)) continue;
      const [x, y] = view.project(lon, lat);
      if (x < 8 || y < 14 || x > W - 8 || y > H - 14 || labels.length >= 16) continue;
      const width = name.length * 11.2, left = x + 10 + width > W - 4, box = left ? [x - 10 - width, y - 13, x + 6, y + 13] : [x - 6, y - 13, x + 10 + width, y + 13];
      if (box[0] < 4 || taken.some(t => meets(box, t))) continue;
      taken.push(box); labels.push({ name, x: Math.round(x), y: Math.round(y), left });
    }
    const text = [...buoys, ...labels].map(l => '<circle cx="' + l.x + '" cy="' + l.y + '" r="4"/><text x="' + (l.left ? l.x - 9 : l.x + 9) + '" y="' + (l.y + 7) + '"' + (l.left ? ' text-anchor="end"' : '') + '>' + l.name.replace(/&/g, '&amp;') + '</text>').join('');
    put('img/map/' + id + '-base.svg', svg(W, H, '<path fill="' + COLOUR.water + '" d="M0 0H' + W + 'V' + H + 'H0z"/>' + base(view)), { what: 'Map of the area of the forecast office ' + wfo + ': water, land and neighbouring countries', ...BASE_CREDIT });
    put('img/map/' + id + '-lines.svg', svg(W, H, outlines(marine.map(z => z.rings).filter(r => shape(r, view)), view, COLOUR.marine, 1.6) + strokes(us.countyLines, view, COLOUR.county, 1.4) + strokes(us.stateLines, view, '#1c1c1c', 2.6) + '\n<g font-family="Arial,Helvetica,sans-serif" font-size="20" font-weight="bold" fill="#333" stroke="#fff" stroke-width="4" paint-order="stroke">' + text + '</g>'), { what: 'Map of the area of the forecast office ' + wfo + ': county, state and marine zone lines and towns' + (own ? ', with the buoys of the weather service\'s own map' : ''), ...BASE_CREDIT, source: BASE_CREDIT.source + '; GeoNames (towns)' + (own ? '; ' + own.source + ' (buoys)' : ''), author: BASE_CREDIT.author + '; GeoNames' + (own ? '; ' + NWS : ''), licence: 'Public domain; towns CC BY 4.0', licence_url: 'https://creativecommons.org/licenses/by/4.0/' });
    const zones = {}, fires = {};
    for (const [table, list] of [[zones, all], [fires, fire]]) for (const [zid, z] of [...list].sort(([a], [c]) => (a < c ? -1 : 1))) { const d = shape(z.rings, view); if (d) table[zid] = d; }
    put('map/' + id + '.js', module_('the forecast zones, counties and marine zones around the forecast office ' + wfo + ' in half pixels', { ...f, names: [...buoys, ...labels].map(l => { const w = Math.round(l.name.length * 11.2); return l.left ? [l.x - 10 - w, l.y - 9, l.x + 5, l.y + 9] : [l.x - 5, l.y - 9, l.x + 10 + w, l.y + 9]; }), zones, fire: fires }), { what: 'Outlines of the zones around the forecast office ' + wfo, ...ZONES_CREDIT });
  }

  // Under and over the radar and satellite pictures: both are equirectangular.
  const radar = { project: plate({ w: -126, e: -65, n: 50, s: 23, width: 1830, height: 810 }), box: [0, 0, 1830, 810], tol: 0.8, least: 4 }, sat = { project: plate({ w: -130, e: -60, n: 52, s: 22, width: 1167, height: 500 }), box: [0, 0, 1167, 500], tol: 0.6, least: 4 };
  put('img/map/radar-base.svg', svg(1830, 810, '<path fill="#d7ecf5" d="M0 0H1830V810H0z"/>' + area(abroad, radar, '#dcdcdc') + area(landRings, radar, '#f7f6f2') + strokes(us.countyLines, radar, '#e2e0da', 1), STRETCH), { what: 'Map under the radar mosaic', ...BASE_CREDIT });
  put('img/map/radar-lines.svg', svg(1830, 810, strokes(us.stateLines, radar, '#6b6b6b', 1.6), STRETCH), { what: 'State lines over the radar mosaic', ...BASE_CREDIT });
  put('img/map/satellite-lines.svg', svg(1167, 500, strokes(us.stateLines, sat, '#ffe23a', 1), STRETCH), { what: 'State lines over the satellite picture', ...BASE_CREDIT });

  // The emblem, the curve in the banner and the favicon are Rainshadow's own, drawn for the App: no other site's emblem is used.
  for (const rel of ['img/logo.svg', 'img/banner.svg', 'icon.svg']) credits.push({ file: rel, sha256: sha(fs.readFileSync(path.join(WWW, rel))), what: rel === 'img/banner.svg' ? 'Curve in the banner' : 'Rainshadow emblem', source: 'drawn for Rainshadow', author: 'Rainshadow', licence: 'as the App (MIT)', changes: 'none' });
  put('img/credits.json', JSON.stringify({ schema: 'rainshadow.picture-credits.v2', files: credits }, null, 1));
  return out;
}

// The folders this script owns: everything in them is rebuilt.
const OWNED = ['img/nws/day', 'img/nws/night', 'img/topo', 'img/radar', 'img/satellite', 'img/map', 'map'];
if (require.main === module) {
  const raw = arg('--raw');
  if (!raw) { console.error('Usage: node dev/pictures.cjs --raw DIR [--check]'); process.exit(2); }
  const files = build(path.resolve(raw)), have = dir => (fs.existsSync(path.join(WWW, dir)) ? fs.readdirSync(path.join(WWW, dir)) : []);
  if (check) {
    const bad = [...files].filter(([rel, b]) => !fs.existsSync(path.join(WWW, rel)) || !fs.readFileSync(path.join(WWW, rel)).equals(b)).map(([r]) => r);
    for (const dir of OWNED) for (const n of have(dir)) if (!files.has(dir + '/' + n)) bad.push(dir + '/' + n + ' (not built)');
    if (bad.length) { console.error('Pictures differ from a fresh build: ' + bad.join(', ')); process.exit(1); }
    console.log(files.size + ' picture and map files match dev/pictures.cjs.');
  } else {
    for (const dir of OWNED) { fs.mkdirSync(path.join(WWW, dir), { recursive: true }); for (const n of have(dir)) if (!files.has(dir + '/' + n)) fs.unlinkSync(path.join(WWW, dir, n)); }
    for (const [rel, b] of files) fs.writeFileSync(path.join(WWW, rel), b);
    console.log('Wrote ' + files.size + ' files (' + Math.round([...files.values()].reduce((n, b) => n + b.length, 0) / 1024) + ' KB).');
  }
}
module.exports = { build };

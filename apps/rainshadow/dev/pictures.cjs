#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/pictures.cjs --raw DIR           write the pictures and maps of gui/www from the collected files under DIR
//   node dev/pictures.cjs --raw DIR --check   exit 1 if a committed file differs from a fresh build
// DIR is the collection folder of the evaluation dataset (see datasets/full-window/README.md). What is copied:
//   img/nws/{day,night}/NAME.png   the National Weather Service's forecast icons (photographs), byte for byte
//   img/topo/PLACE.jpg             the topographic map around each forecast point: USGS National Map tiles
//   img/aerial/PLACE.jpg           the same area as an aerial picture: USGS National Map tiles
//   img/ndfd/CLOCK-ELEMENT-N.webp  the maps of the National Digital Forecast Database (highest and lowest temperature, chance of
//                                  precipitation), drawn from its public grid files; map/values/CLOCK.js the values on them
//   img/radar/CLOCK.webp           the national radar mosaic at each seed's clock (Iowa Environmental Mesonet)
//   img/radar/office/OFFICE-CLOCK.webp   the mosaic over the area of each forecast office's map, at each clock
//   img/satellite/CLOCK.jpg        the GOES infrared picture at each seed's clock (Iowa Environmental Mesonet)
//   img/air/CLOCK-ELEMENT-DAY.webp  the maps of NOAA's air quality guidance, drawn from its public grid files
// and what is drawn from public outlines, by this script alone:
//   img/map/us-*.svg, map/us.js    the national map: the base, the lines over it and every zone's outline
//   img/map/OFFICE-*.svg, map/OFFICE.js   the same for the area around each of the fourteen forecast offices
//   img/map/radar-*.svg, img/map/OFFICE-radar.svg, img/map/satellite-lines.svg, img/map/air-*, img/map/ndfd-*   states, counties,
//                                  coasts and highways under and over the pictures, and the country from satellites (USGS)
//   img/credits.json               every file with its SHA-256, source, author and licence
// The outlines are the weather service's forecast zones, fire weather zones, counties and marine zones (as the Iowa
// Environmental Mesonet serves them, to 1/500 degree), the Census Bureau's states and counties (us-atlas) and, for the
// neighbouring countries and the highways, Natural Earth. The maps are the App's own drawings in the layout of the weather service's.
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
  // The lines between two counties of different offices, given the office of a county by its code ("06075").
  const between = officeOf => {
    const sides = new Map();
    for (const g of topology.objects.counties.geometries) for (const p of polygons(g)) for (const r of p) for (const i of r) { const k = i < 0 ? ~i : i; if (!sides.has(k)) sides.set(k, []); sides.get(k).push(officeOf(g.id)); }
    return [...sides].filter(([, o]) => o.length === 2 && o[0] && o[1] && o[0] !== o[1]).map(([i]) => arcs[i]);
  };
  return { states, names: topology.objects.states.geometries.map(g => g.properties.name), between, stateLines: [...stateArcs].map(i => arcs[i]), countyLines: [...used('counties')].filter(i => !stateArcs.has(i)).map(i => arcs[i]) };
}
const FIPS = Object.fromEntries('01AL02AK04AZ05AR06CA08CO09CT10DE11DC12FL13GA15HI16ID17IL18IN19IA20KS21KY22LA23ME24MD25MA26MI27MN28MS29MO30MT31NE32NV33NH34NJ35NM36NY37NC38ND39OH40OK41OR42PA44RI45SC46SD47TN48TX49UT50VT51VA53WA54WV55WI56WY'.match(/.{4}/g).map(x => [x.slice(0, 2), x.slice(2)]));
// The middle of a ring, by area.
const middle = r => { let a = 0, x = 0, y = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const c = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += c; x += (r[j][0] + r[i][0]) * c; y += (r[j][1] + r[i][1]) * c; } return { area: Math.abs(a / 2), at: [x / (3 * a), y / (3 * a)] }; };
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
// A line whose width stays the same however far its map is enlarged: "vector-effect" on the pictures that a page zooms.
const FIXED = ' vector-effect="non-scaling-stroke"';
const strokes = (lines, view, colour, width, extra = '') => {
  const d = [];
  for (const l of lines) { const pts = l.map(([lon, lat]) => view.project(lon, lat)); if (!meets(boxOf(pts), view.box)) continue; const p = pathOf(line(pts, view.tol).map(whole), false); if (p.includes('l')) d.push(p); }
  return '<path fill="none" stroke="' + colour + '" stroke-width="' + width + '" stroke-linejoin="round"' + extra + ' d="' + d.join('') + '"/>';
};
const area = (rings, view, colour) => '<path fill="' + colour + '" d="' + shape(rings, view) + '"/>';
const outlines = (zones, view, colour, width) => '<path fill="none" stroke="' + colour + '" stroke-width="' + width + '" stroke-linejoin="round" d="' + zones.map(z => shape(z, view)).join('') + '"/>';
// The names on an office's radar picture: the largest towns that leave room for each other, up to twenty-four.
function radarTowns(towns, view, W, H) {
  const taken = [], out = [];
  for (const [name, , lat, lon] of towns) {
    const [x, y] = view.project(lon, lat), half = name.length * 5, box = [x - half - 8, y - 17, x + half + 8, y + 17];
    if (out.length >= 24 || box[0] < 2 || box[2] > W - 2 || y < 20 || y > H - 12 || taken.some(t => meets(box, t))) continue;
    taken.push(box); out.push({ name, x: Math.round(x), y: Math.round(y + 6) });
  }
  return out;
}
const module_ = (what, value) => '// Generated by dev/pictures.cjs: ' + what + '\nexport default ' + JSON.stringify(value).replace(/"([A-Za-z][A-Za-z0-9]*)":/g, '$1:') + ';';

const ZONES_CREDIT = { source: 'https://mesonet.agron.iastate.edu/api/1/nws/ugcs.geojson', author: NWS + ' (zone and county outlines), served by the Iowa Environmental Mesonet', licence: PD, changes: 'projected, simplified and drawn by dev/pictures.cjs' };
const BASE_CREDIT = { source: 'https://www.census.gov/geographies/mapping-files.html (states and counties, through the npm package us-atlas 3.0.1); https://www.naturalearthdata.com (neighbouring countries)', author: 'U.S. Census Bureau; Natural Earth', licence: 'Public domain', changes: 'projected, simplified and drawn by dev/pictures.cjs with the National Weather Service\'s marine zones' };
const ROADS_CREDIT = { ...BASE_CREDIT, source: BASE_CREDIT.source.replace('(neighbouring countries)', '(neighbouring countries and highways)') };

function build(raw) {
  const read = rel => fs.readFileSync(path.join(raw, rel)), json = rel => JSON.parse(read(rel));
  const log = json('r7/fetch-log-3.json'), logged = new Map(log.index.map(x => [x.path, x]));
  // ---- copies ----
  for (const time of ['day', 'night']) for (const name of fs.readdirSync(path.join(raw, 'icons', time)).filter(n => n.endsWith('.png')).sort())
    put('img/nws/' + time + '/' + name, read('icons/' + time + '/' + name), { what: 'Forecast icon "' + name.slice(0, -4) + '" (' + time + ')', source: 'https://api.weather.gov/icons/land/' + time + '/' + name.slice(0, -4) + '?size=medium', author: NWS, licence: PD, changes: 'none' });
  const late = json('r9/fetch-log-5.json'), places = JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.resolve(__dirname, '../datasets/full-window/sources/national-records.json.gz')))).world.places, topo = json('r7/usgs.json').meta, points = [...log.points, ...late.newPoints];
  for (const x of late.index) logged.set('r9/' + x.path, x);
  const TOPO = { source: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD };
  for (const t of json('r9/usgs.json').meta) {
    const place = places.find(x => x.id === t.key);
    put('img/topo/' + place.id + '.jpg', read('r9/usgs/' + t.key + '.jpg'), { what: 'Topographic map around ' + place.name + ', ' + place.region + ' (zoom ' + t.z + ', ' + t.tiles.length + ' tiles)', ...TOPO, changes: 'tiles joined and cropped to ' + t.w + ' by ' + t.h + ' pixels' });
  }
  for (const p of log.points) {
    const place = places.find(x => x.name === p.name && x.office_id === p.w), t = topo.find(x => x.key === p.w + '-' + p.name), file = fs.readdirSync(path.join(raw, 'r7/usgs')).find(f => f.replace(/[^A-Za-z]/g, '') === (p.w + p.name + 'jpg').replace(/[^A-Za-z]/g, ''));
    if (!place || !t || !file) throw Error('No topographic map for ' + p.w + ' ' + p.name);
    put('img/topo/' + place.id + '.jpg', read('r7/usgs/' + file), { what: 'Topographic map around ' + place.name + ', ' + place.region + ' (zoom ' + t.z + ', ' + t.tiles.length + ' tiles)', source: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD, changes: 'tiles joined and cropped to ' + t.w + ' by ' + t.h + ' pixels centred on the point' });
  }
  for (const t of json('r9/usgs-aerial.json').meta) {
    const place = places.find(x => x.id === t.key);
    put('img/aerial/' + place.id + '.jpg', read('r9/usgs-aerial/' + t.key + '.jpg'), { what: 'Aerial picture around ' + place.name + ', ' + place.region + ' (zoom ' + t.z + ')', source: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD, changes: 'tiles joined and cropped to ' + t.w + ' by ' + t.h + ' pixels' });
  }
  const RADAR = { author: NWS + ' (NEXRAD); mosaic by the Iowa Environmental Mesonet', licence: PD };
  for (const [name, clock] of late.clocks) {
    const dir = name === '2026-12-late' ? 'r9/' : 'r7/', r = logged.get((dir === 'r9/' ? dir : '') + 'radar/' + name + '.png'), s = logged.get((dir === 'r9/' ? dir : '') + 'satellite/' + name + '.jpg');
    for (const wfo of [...new Set(points.map(p => p.w))].sort()) put('img/radar/office/' + wfo + '-' + name + '.webp', read('r9/radar-office/' + wfo + '-' + name + '.webp'), { what: 'Radar mosaic (NEXRAD base reflectivity) over the area of the forecast office ' + wfo + ', ' + clock, source: logged.get('r9/radar-office/' + wfo + '-' + name + '.png').url, ...RADAR, changes: 'converted from PNG' });
    put('img/radar/' + name + '.webp', read(dir + 'radar/' + name + '.webp'), { what: 'National radar mosaic (NEXRAD base reflectivity) of ' + clock, source: r.url, author: NWS + ' (NEXRAD); mosaic by the Iowa Environmental Mesonet', licence: PD, changes: 'scaled from 2440 to 1830 pixels wide' });
    if (s) put('img/satellite/' + name + '.jpg', read(dir + 'satellite/' + name + '.jpg'), { what: 'GOES infrared picture of ' + s.valid_at, source: s.url, author: 'NOAA (GOES); composite by the Iowa Environmental Mesonet', licence: PD, changes: 'converted from GeoTIFF and scaled from 1750 to 1167 pixels wide' });
  }
  const AIR = { max_8hr_o3_bc: ['ozone_8h', '8-hour maximum bias-corrected ozone'], max_1hr_o3_bc: ['ozone_1h', '1-hour maximum bias-corrected ozone'], ave_24hr_pm25_bc: ['pm25_day', 'daily average bias-corrected PM2.5'], max_1hr_pm25_bc: ['pm25_1h', '1-hour daily maximum bias-corrected PM2.5'] };
  for (const run of json('r9/fetch-log-8.json').runs) run.ends.forEach(([end], k) => put('img/air/' + run.clock + '-' + AIR[run.el][0] + '-' + (k + 1) + '.webp', read('r9/air/' + run.clock + '-' + AIR[run.el][0] + '-' + (k + 1) + '.webp'),
    { what: 'NOAA air quality guidance: ' + AIR[run.el][1] + ', hours to ' + end, source: run.url, author: 'NOAA National Air Quality Forecast Capability', licence: PD, changes: 'the grid drawn in the colours of the weather service\'s viewer, cropped to the conterminous states and scaled to 780 by 484 pixels' }));

  // ---- drawn maps ----
  const us = atlas(json('r7/base/us-counties-10m.json')), abroad = json('r7/base/neighbours.json').countries.flatMap(c => c.g), towns = json('r7/base/towns.json').towns, roads = json('r9/base/roads.json'), urban = json('r9/base/urban.json');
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
  for (const wfo of [...new Set(points.map(p => p.w))]) {
    const id = wfo.toLowerCase(), land = [...all].filter(([k, z]) => z.wfo === wfo && !MARINE.has(k.slice(0, 2))).flatMap(([, z]) => z.rings.flat()), coastal = [...all].filter(([k, z]) => z.wfo === wfo && MARINE.has(k.slice(0, 2)) && !/^L/.test(k)).length > 0;
    const b = boxOf(land), pad = coastal ? 0.16 : 0.1, seaward = { MTR: [-1.2, 0], SEW: [-1.1, 0], LOX: [-0.6, 0], OKX: [0, 0.4], MFL: [-0.4, 0.4], LWX: [0, 0], PHI: [0, 0.3], SGX: [-0.5, 0] }[wfo] ?? [0, 0];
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
    const taken = points.filter(p => p.w === wfo).map(p => { const [x, y] = view.project(p.lon, p.lat); return [x - 14, y - 16, x + 14 + 12 * p.name.replace(/ International Airport$| Airport$/, '').slice(0, 16).length, y + 16]; }).concat(buoys.map(b => [b.x - 10 - b.name.length * 11.2, b.y - 13, b.x + 6, b.y + 13])), labels = [];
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
    // The same area over a radar picture: the counties, the states, the freeways and the towns, without the buoys.
    put('img/map/' + id + '-radar.svg', svg(W, H, strokes(us.countyLines, view, '#d0d0d0', 1.2) + strokes([...roads.interstates, ...roads.freeways], view, '#a82222', 2) + strokes(us.stateLines, view, '#1c1c1c', 2.4) + '\n<g font-family="Arial,Helvetica,sans-serif" font-size="19" fill="#111" stroke="#fff" stroke-opacity=".75" stroke-width="3" paint-order="stroke" text-anchor="middle">' + radarTowns(towns, view, W, H).map(l => '<text x="' + l.x + '" y="' + l.y + '">' + l.name.replace(/&/g, '&amp;') + '</text>').join('') + '</g>'), { what: 'Counties, highways and towns over the radar mosaic around the forecast office ' + wfo, ...ROADS_CREDIT });
    const zones = {}, fires = {};
    for (const [table, list] of [[zones, all], [fires, fire]]) for (const [zid, z] of [...list].sort(([a], [c]) => (a < c ? -1 : 1))) { const d = shape(z.rings, view); if (d) table[zid] = d; }
    put('map/' + id + '.js', module_('the forecast zones, counties and marine zones around the forecast office ' + wfo + ' in half pixels', { ...f, names: [...buoys, ...labels].map(l => { const w = Math.round(l.name.length * 11.2); return l.left ? [l.x - 10 - w, l.y - 9, l.x + 5, l.y + 9] : [l.x - 5, l.y - 9, l.x + 10 + w, l.y + 9]; }), zones, fire: fires }), { what: 'Outlines of the zones around the forecast office ' + wfo, ...ZONES_CREDIT });
  }

  // Under and over the radar and satellite pictures: both are equirectangular. The radar's lines are those of the weather
  // service's own radar pictures: counties under the echoes, states in black and the interstate highways in red over them; its
  // map to move and enlarge has a coloured base and overlays of their own: counties, states and the offices' areas.
  const radar = { project: plate({ w: -126, e: -65, n: 50, s: 23, width: 3660, height: 1620 }), box: [0, 0, 3660, 1620], tol: 0.9, least: 6 }, sat = { project: plate({ w: -130, e: -60, n: 52, s: 22, width: 1167, height: 500 }), box: [0, 0, 1167, 500], tol: 0.6, least: 4 };
  const under = (water, other, land) => svg(3660, 1620, '<path fill="' + water + '" d="M0 0H3660V1620H0z"/>' + area(abroad, radar, other) + area(landRings, radar, land), STRETCH), over = (lines, colour, width) => svg(3660, 1620, strokes(lines, radar, colour, width, FIXED), STRETCH);
  put('img/map/radar-base.svg', under('#c5e9ee', '#f4f4f4', '#ffffff'), { what: 'Map under the radar mosaic', ...BASE_CREDIT });
  put('img/map/radar-map.svg', under('#9bd3f4', '#f3f0d2', '#f8f6d9'), { what: 'Map under the radar mosaic in the view to move and enlarge', ...BASE_CREDIT });
  put('img/map/radar-counties.svg', over(us.countyLines, '#bdbdbd', 0.5), { what: 'County lines of the radar maps', ...BASE_CREDIT });
  put('img/map/radar-states.svg', over(us.stateLines, '#1c1c1c', 0.9), { what: 'State lines of the radar maps', ...BASE_CREDIT });
  put('img/map/radar-offices.svg', over(us.between(id => all.get(FIPS[id.slice(0, 2)] + 'C' + id.slice(2))?.wfo), '#7a3db8', 1.1), { what: 'Lines between the areas of the forecast offices, along the counties each is responsible for', ...ZONES_CREDIT });
  put('img/map/radar-lines.svg', svg(3660, 1620, strokes(roads.interstates, radar, '#a82222', 0.8, FIXED) + strokes(us.stateLines, radar, '#1c1c1c', 0.9, FIXED), STRETCH), { what: 'State lines and interstate highways over the radar mosaic', ...ROADS_CREDIT });
  for (const [k, what, service] of [['satellite', 'Satellite picture of the country', 'USGSImageryOnly'], ['topographic', 'Topographic map of the country', 'USGSTopo']]) put('img/map/radar-' + k + '.webp', read('r9/usgs-base/radar-' + k + '.webp'), { what: what + ' under the radar mosaic', source: 'https://basemap.nationalmap.gov/arcgis/rest/services/' + service + '/MapServer/tile/6/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD, changes: 'tiles joined and drawn in the projection of the mosaic' });
  // Every zone and county of the conterminous states in the same frame, for the hazards on the map to move and enlarge.
  const zoned = {}; for (const [id, z] of [...all].sort(([a], [b]) => (a < b ? -1 : 1))) { if (viewOf(id) !== 'main' || OFFSHORE.test(id)) continue; const d = shape(z.rings, { ...radar, tol: 1.4, least: 8 }); if (d) zoned[id] = d; }
  put('map/radar-zones.js', module_('every forecast zone, county and marine zone of the conterminous states on the radar map, in 60ths of a degree from 126 W and 50 N', zoned), { what: 'Outlines of the forecast zones, counties and marine zones on the radar map', ...ZONES_CREDIT });
  put('map/radar.js', module_('the names on the radar map to move and enlarge: the states at their middles and the largest towns, each with its latitude and longitude, and the state of each town', { states: us.states.map((x, i) => [us.names[i], ...middle(x.rings.map(r => [r, middle(r).area]).sort((p, q) => q[1] - p[1])[0][0]).at.reverse().map(v => +v.toFixed(2))]).filter(x => x[1] > 23 && x[1] < 50 && x[2] > -126), towns: towns.filter(t => !['AK', 'HI', 'PR'].includes(t[1])).slice(0, 900).map(t => [t[0].replace(/ City$/, m => (t[0] === 'New York City' ? '' : m)), +t[2].toFixed(2), +t[3].toFixed(2), t[1]]) }), { what: 'Names of the states and of the largest towns on the radar map', source: BASE_CREDIT.source + '; GeoNames, through the npm package all-the-cities 3.1.0', author: 'U.S. Census Bureau; GeoNames', licence: 'Public domain (states); CC BY 4.0 (towns, geonames.org)', changes: 'the 900 largest towns, positions rounded' });
  put('img/map/satellite-lines.svg', svg(1167, 500, strokes(us.stateLines, sat, '#ffe23a', 1), STRETCH), { what: 'State lines over the satellite picture', ...BASE_CREDIT });

  // The maps of the National Digital Forecast Database, drawn from its grid files in the colours of digital.weather.gov, and the
  // values printed on them and on the air quality maps, a module for each clock.
  const grids = json('r9/fetch-log-9.json'), air_ = json('r9/fetch-log-10.json'), NDFD = { high: 'maximum temperature', low: 'minimum temperature', pop: '12-hour probability of precipitation' };
  for (const m of grids.maps) put('img/ndfd/' + m.file, read('r9/ndfd-maps/' + m.file), { what: 'National Digital Forecast Database: ' + NDFD[m.element] + ', period ending ' + m.ends_at, source: m.url, author: NWS, licence: PD, changes: 'the grid drawn in the colours of digital.weather.gov (above 92 °F, where that scale ended on the day it was read, continued to white and violet) and scaled to 840 by 539 pixels' });
  const within = (ring, x, y) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd; } return odd; };
  const stateAt = ([lat, lon]) => { const i = us.states.findIndex(s => s.rings.some(r => within(r, lon, lat))); return i < 0 ? '' : us.names[i]; };
  put('map/points.js', module_('where values are printed on the air quality maps and on the maps of the forecast database: latitude and longitude, and for the first the state', { air: air_.points.map(p => [...p, stateAt(p)]), ndfd: grids.points }), { what: 'Points of the values printed on the maps', source: 'https://github.com/nvkelso/natural-earth-vector and the npm package all-the-cities 3.1.0 (towns); the radar stations and the forecast points of this site', author: 'GeoNames; National Weather Service', licence: 'CC BY 4.0 (towns, geonames.org); public domain (stations)', changes: 'chosen so that they leave room for each other' });
  for (const [clock] of late.clocks) {
    const el = {}; for (const m of grids.maps.filter(x => x.clock === clock)) (el[m.element] ??= [])[m.n - 1] = m.values;
    for (const r of air_.runs.filter(x => x.clock === clock)) el[AIR[r.el][0]] = r.values.map(v => v.map(x => (x === null ? null : x < 10 ? +x.toFixed(1) : Math.round(x))));
    put('map/values/' + clock + '.js', module_('the values printed on the maps of ' + clock + ', in the order of map/points.js', el), { what: 'Values of the air quality guidance and of the National Digital Forecast Database at points, ' + clock, source: 'https://noaa-nws-naqfc-pds.s3.amazonaws.com/ and https://noaa-ndfd-pds.s3.amazonaws.com/ (the files of the maps)', author: 'NOAA', licence: PD, changes: 'read at the points and rounded' });
  }

  // Under and over the air quality maps and the maps of the forecast database: both are Lambert conformal grids true at 25 N along
  // 95 W. The first shows columns 290 to 1330 and rows 130 to 775 of grid 227 (cells of 5.079 km), the second the whole of the
  // database's grid (cells of 2.5 km). Each line is a layer of its own, as the two sites have them.
  const IMAGERY = of => ({ what: 'Satellite picture of the country under the ' + of, source: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/6/{y}/{x}', author: 'U.S. Geological Survey, The National Map', licence: PD, changes: 'tiles joined and drawn in the projection of the maps' });
  const R = 6371200, n1 = Math.sin(25 * RAD), F1 = Math.cos(25 * RAD) * Math.tan(Math.PI / 4 + 12.5 * RAD) ** n1 / n1;
  const plane = (lon, lat) => { const rho = R * F1 / Math.tan(Math.PI / 4 + lat * RAD / 2) ** n1, t = n1 * (lon + 95) * RAD; return [rho * Math.sin(t), -rho * Math.cos(t)]; };
  const lambert = (g, width, height, tol) => { const [x0, y0] = plane(g.lo1, g.la1); return { project: (lon, lat) => { const [x, y] = plane(lon > 100 ? lon - 360 : lon, lat); return [((x - x0) / g.dx - g.i0) * width / g.ni, (g.nj - ((y - y0) / g.dx - g.j0)) * height / g.nj]; }, box: [0, 0, width, height], tol, least: 5, width, height }; };
  const between = us.between(id => all.get(FIPS[id.slice(0, 2)] + 'C' + id.slice(2))?.wfo);
  for (const [name, view] of [['air', lambert({ dx: 5079, la1: 12.19, lo1: 226.541 - 360, i0: 290, j0: 130, ni: 1040, nj: 645 }, 2080, 1290, 0.8)], ['ndfd', lambert({ dx: 2539.703, la1: 20.191999, lo1: 238.445999 - 360, i0: -0.5, j0: -0.5, ni: 2145, nj: 1377 }, 3218, 2066, 1)]]) {
    const draw = body => svg(view.width, view.height, body, STRETCH), layer = (key, lines, colour, width, what, credit) => put('img/map/' + name + '-' + key + '.svg', draw(strokes(lines, view, colour, width, FIXED)), { what: what + ' of the ' + (name === 'air' ? 'air quality maps' : 'forecast maps'), ...credit });
    put('img/map/' + name + '-base.svg', draw('<path fill="#8fbcd4" d="M0 0H' + view.width + 'V' + view.height + 'H0z"/>' + area(abroad, view, '#ccd0b4') + area(landRings, view, '#dcdcc0')), { what: 'Map under the ' + (name === 'air' ? 'air quality maps' : 'forecast maps'), ...BASE_CREDIT });
    layer('states', us.stateLines, '#1c1c1c', 0.9, 'State lines and coast', BASE_CREDIT); layer('counties', us.countyLines, '#7a6a5a', 0.4, 'County lines', BASE_CREDIT); layer('offices', between, '#1c1c1c', 0.8, 'Lines between the areas of the forecast offices', ZONES_CREDIT);
    layer('roads', [...roads.interstates], '#b0a8a0', 0.9, 'Interstate highways', ROADS_CREDIT);
    put('img/map/' + name + '-satellite.webp', read('r9/usgs-base/' + name + '-satellite.webp'), IMAGERY(name === 'air' ? 'air quality maps' : 'forecast maps'));
    if (name === 'air') put('img/map/air-urban.svg', draw(area(urban, view, '#e2571e')), { what: 'Built-up areas of the air quality maps', ...ROADS_CREDIT, source: 'https://www.naturalearthdata.com (urban areas)', author: 'Natural Earth' });
    if (name === 'ndfd') put('img/map/ndfd-coastal.svg', draw('<path fill="none" stroke="#24408e" stroke-width="0.7" stroke-linejoin="round"' + FIXED + ' d="' + marine.filter(z => viewOf(z.id) === 'main' && !OFFSHORE.test(z.id)).map(z => shape(z.rings, view)).join('') + '"/>'), { what: 'Coastal marine zones of the forecast maps', ...ZONES_CREDIT });
    const deg = []; for (let lat = 20; lat <= 60; lat += 5) deg.push(Array.from({ length: 81 }, (_, i) => [-140 + i, lat])); for (let lon = -140; lon <= -55; lon += 5) deg.push(Array.from({ length: 45 }, (_, i) => [lon, 16 + i]));
    if (name === 'ndfd') layer('degrees', deg, '#444444', 0.5, 'Every fifth line of latitude and longitude', BASE_CREDIT);
  }

  // The emblem, the curve in the banner and the favicon are Rainshadow's own, drawn for the App: no other site's emblem is used.
  for (const rel of ['img/logo.svg', 'img/banner.svg', 'img/follow.svg', 'icon.svg']) credits.push({ file: rel, sha256: sha(fs.readFileSync(path.join(WWW, rel))), what: rel === 'img/banner.svg' ? 'Curve in the banner' : rel === 'img/follow.svg' ? 'Mark beside the links to other sites' : 'Rainshadow emblem', source: 'drawn for Rainshadow', author: 'Rainshadow', licence: 'as the App (MIT)', changes: 'none' });
  put('img/credits.json', JSON.stringify({ schema: 'rainshadow.picture-credits.v2', files: credits }, null, 1));
  return out;
}

// The folders this script owns: everything in them is rebuilt.
const OWNED = ['img/nws/day', 'img/nws/night', 'img/topo', 'img/aerial', 'img/ndfd', 'map/values', 'img/radar', 'img/radar/office', 'img/satellite', 'img/air', 'img/map', 'map'];
if (require.main === module) {
  const raw = arg('--raw');
  if (!raw) { console.error('Usage: node dev/pictures.cjs --raw DIR [--check]'); process.exit(2); }
  const files = build(path.resolve(raw)), have = dir => (fs.existsSync(path.join(WWW, dir)) ? fs.readdirSync(path.join(WWW, dir), { withFileTypes: true }).filter(d => d.isFile()).map(d => d.name) : []);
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

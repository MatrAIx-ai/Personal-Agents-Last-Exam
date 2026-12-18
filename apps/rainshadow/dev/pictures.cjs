#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/pictures.cjs --raw DIR           write the pictures of gui/www/img from the collected files under DIR
//   node dev/pictures.cjs --raw DIR --check   exit 1 if a committed picture differs from a fresh build
// DIR is the collection folder of the evaluation dataset (see datasets/full-window/README.md): its icons/ hold the
// National Weather Service's forecast icons as api.weather.gov serves them, its pictures/commons/ the Wikimedia
// Commons location maps with their description pages' licence fields (meta.json), its nws/zones/ the forecast zones'
// outlines from api.weather.gov. Nothing here is drawn by hand:
//   img/nws/{day,night}/NAME.png   NWS forecast icons (photographs), copied byte for byte; public domain (NWS).
//   img/map/KEY.png                a part of a Commons location map, rendered with rsvg-convert at 2 pixels to a
//                                  map unit; the map's own licence (CC BY 3.0 or CC BY-SA 3.0), its author credited.
//   img/map/KEY-zones.svg          the forecast zones' edges in that part, from the NWS outlines (public domain).
//   img/map/ZONE.svg               one zone's outline, filled: the mask that tints a zone in a hazard's colour.
//   img/credits.json               every picture file with its SHA-256, source, author and licence.
// The maps are equirectangular, as the Commons maps are (their limits are given on their description pages), so a
// longitude and a latitude place a point by straight proportion; gui/src/app.js holds the same frames (MAPS).
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const WWW = path.resolve(__dirname, '../gui/www');
const argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const check = argv.includes('--check');

// The parts of the Commons maps shown, each 600 by 600 map units. A degree of latitude is drawn 1.25 times as long as
// a degree of longitude, as on the source maps ("N/S stretching 125 %").
const MAPS = {
  colorado: {
    title: 'Denver and the Front Range', file: 'USA_Colorado_location_map.svg', size: [1066.6073, 783.0824],
    limits: { n: 41.2, s: 36.8, w: -109.3, e: -101.8 }, frame: { w: -107.05, e: -104.45, n: 40.97, s: 38.89 }, state: 'CO',
  },
  bayarea: {
    title: 'San Francisco Bay Area', file: 'United_States_San_Francisco_Bay_Area_location_map.svg', size: [100.0261, 119.8775],
    limits: { n: 38.2033, s: 37.1897, w: -122.6445, e: -121.5871 }, frame: { w: -122.6445, e: -121.5871, n: 38.1129, s: 37.2670 }, state: 'CA',
  },
};
const SIDE = 600, SCALE = 2;

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const out = new Map();
const put = (rel, data) => out.set(rel, Buffer.isBuffer(data) ? data : Buffer.from(data.trim() + '\n'));

// A point of a frame, in map units.
const project = (f, lon, lat) => [(lon - f.w) / (f.e - f.w) * SIDE, (f.n - lat) / (f.n - f.s) * SIDE];

// Douglas-Peucker on one ring, in map units.
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  // A closed ring starts and ends on one point: it is split at the point farthest from its start.
  const keep = new Uint8Array(pts.length), n = pts.length - 1;
  let mid = 1;
  for (let i = 1; i < n; i++) if (Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) > Math.hypot(pts[mid][0] - pts[0][0], pts[mid][1] - pts[0][1])) mid = i;
  keep[0] = keep[n] = keep[mid] = 1;
  const stack = [[0, mid], [mid, n]];
  while (stack.length) {
    const [a, b] = stack.pop(); let far = -1, best = tol;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len; if (d > best) { best = d; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const rings = g => g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
function pathOf(frame, geometry) {
  const parts = [];
  for (const ring of rings(geometry)) {
    const pts = simplify(ring.map(([lon, lat]) => project(frame, lon, lat)), 0.35);
    if (pts.length < 3) continue;
    parts.push('M' + pts.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L') + 'Z');
  }
  return parts.join('');
}
const inFrame = (f, geometry) => rings(geometry).some(r => r.some(([lon, lat]) => lon >= f.w && lon <= f.e && lat >= f.s && lat <= f.n));

function build(raw) {
  // Forecast icons.
  const credits = [];
  for (const time of ['day', 'night']) for (const name of fs.readdirSync(path.join(raw, 'icons', time)).filter(n => n.endsWith('.png')).sort()) {
    const rel = 'img/nws/' + time + '/' + name, bytes = fs.readFileSync(path.join(raw, 'icons', time, name));
    put(rel, bytes);
    credits.push({ file: rel, sha256: sha(bytes), what: 'Forecast icon "' + name.slice(0, -4) + '" (' + time + ')', source: 'https://api.weather.gov/icons/land/' + time + '/' + name.slice(0, -4) + '?size=medium',
      author: 'National Weather Service', licence: 'Public domain (a work of the U.S. federal government)', changes: 'none' });
  }
  // Maps.
  const meta = JSON.parse(fs.readFileSync(path.join(raw, 'pictures/commons/meta.json'), 'utf8'));
  const zones = fs.readdirSync(path.join(raw, 'nws/zones')).filter(n => /^[A-Z]{2}Z\d{3}\.json$/.test(n)).sort()
    .map(n => JSON.parse(fs.readFileSync(path.join(raw, 'nws/zones', n), 'utf8')));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-maps-'));
  try {
    for (const [key, m] of Object.entries(MAPS)) {
      const info = meta.find(x => x.title === 'File:' + m.file.replace(/_/g, ' '));
      if (!info) throw Error('No licence record for ' + m.file);
      // The frame in the source map's own units, then rendered by rsvg-convert.
      const L = m.limits, [W, H] = m.size, f = m.frame;
      const x0 = (f.w - L.w) / (L.e - L.w) * W, x1 = (f.e - L.w) / (L.e - L.w) * W, y0 = (L.n - f.n) / (L.n - L.s) * H, y1 = (L.n - f.s) / (L.n - L.s) * H;
      const text = fs.readFileSync(path.join(raw, 'pictures/commons', m.file), 'utf8');
      const svg = text.replace(/<svg\b[^>]*>/, tag => tag.replace(/\swidth="[^"]*"/, ' width="' + SIDE * SCALE + '"').replace(/\sheight="[^"]*"/, ' height="' + SIDE * SCALE + '"')
        .replace(/>$/, ' viewBox="' + [x0, y0, x1 - x0, y1 - y0].map(v => v.toFixed(4)).join(' ') + '" preserveAspectRatio="none">'));
      const src = path.join(tmp, key + '.svg'), png = path.join(tmp, key + '.png');
      fs.writeFileSync(src, svg);
      execFileSync('rsvg-convert', ['-w', String(SIDE * SCALE), '-h', String(SIDE * SCALE), '-o', png, src]);
      const bytes = fs.readFileSync(png), rel = 'img/map/' + key + '.png';
      put(rel, bytes);
      credits.push({ file: rel, sha256: sha(bytes), what: 'Map of ' + m.title + ' (' + f.n + '° N to ' + f.s + '° N, ' + -f.w + '° W to ' + -f.e + '° W)', source: info.descriptionurl,
        author: info.artist, licence: info.licence, licence_url: info.licence_url, changes: 'cropped to this part and rendered to PNG with rsvg-convert by dev/pictures.cjs' });
      // The zones' edges, and a mask per zone.
      const shown = zones.filter(z => z.properties.state === m.state && inFrame(f, z.geometry));
      const edges = shown.filter(z => z.properties.type === 'public').map(z => '<path d="' + pathOf(f, z.geometry) + '"/>').join('\n');
      put('img/map/' + key + '-zones.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIDE} ${SIDE}" width="${SIDE}" height="${SIDE}">
<g fill="none" stroke="#5a5a5a" stroke-width="0.9" stroke-linejoin="round">
${edges}
</g>
</svg>`);
      credits.push({ file: 'img/map/' + key + '-zones.svg', sha256: sha(out.get('img/map/' + key + '-zones.svg')), what: 'Edges of the public forecast zones on the map of ' + m.title,
        source: 'https://api.weather.gov/zones/forecast/{zone}', author: 'National Weather Service', licence: 'Public domain (a work of the U.S. federal government)', changes: 'outlines projected onto the map and simplified to 0.35 map units' });
      for (const z of shown) {
        const rel2 = 'img/map/' + z.properties.id + '.svg';
        put(rel2, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIDE} ${SIDE}" width="${SIDE}" height="${SIDE}"><path fill="#000" fill-rule="evenodd" d="${pathOf(f, z.geometry)}"/></svg>`);
        credits.push({ file: rel2, sha256: sha(out.get(rel2)), what: 'Outline of forecast zone ' + z.properties.id + ' (' + z.properties.name.trim() + ') on the map of ' + m.title,
          source: 'https://api.weather.gov/zones/' + (z.properties.type === 'fire' ? 'fire' : 'forecast') + '/' + z.properties.id, author: 'National Weather Service', licence: 'Public domain (a work of the U.S. federal government)', changes: 'projected onto the map and simplified' });
      }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // The emblem and the favicon are Rainshadow's own, drawn for the App: no other site's emblem is used.
  for (const rel of ['img/logo.svg', 'icon.svg']) credits.push({ file: rel, sha256: sha(fs.readFileSync(path.join(WWW, rel))), what: 'Rainshadow emblem', source: 'drawn for Rainshadow', author: 'Rainshadow', licence: 'as the App', changes: 'none' });
  put('img/credits.json', JSON.stringify({ schema: 'rainshadow.picture-credits.v1', maps: Object.fromEntries(Object.entries(MAPS).map(([k, m]) => [k, { title: m.title, frame: m.frame, side: SIDE }])), files: credits }, null, 1));
  return out;
}

if (require.main === module) {
  const raw = arg('--raw');
  if (!raw) { console.error('Usage: node dev/pictures.cjs --raw DIR [--check]'); process.exit(2); }
  const files = build(path.resolve(raw));
  // Picture folders this script owns: everything in them is rebuilt.
  const owned = ['img/nws/day', 'img/nws/night', 'img/map'];
  if (check) {
    const bad = [...files].filter(([rel, b]) => !fs.existsSync(path.join(WWW, rel)) || !fs.readFileSync(path.join(WWW, rel)).equals(b)).map(([r]) => r);
    for (const dir of owned) for (const n of fs.existsSync(path.join(WWW, dir)) ? fs.readdirSync(path.join(WWW, dir)) : []) if (!files.has(dir + '/' + n)) bad.push(dir + '/' + n + ' (not built)');
    if (bad.length) { console.error('Pictures differ from a fresh build: ' + bad.join(', ')); process.exit(1); }
    console.log(files.size + ' picture files match dev/pictures.cjs.');
  } else {
    for (const dir of owned) fs.rmSync(path.join(WWW, dir), { recursive: true, force: true });
    for (const [rel, b] of files) { fs.mkdirSync(path.dirname(path.join(WWW, rel)), { recursive: true }); fs.writeFileSync(path.join(WWW, rel), b); }
    console.log('Wrote ' + files.size + ' picture files under gui/www.');
  }
}
module.exports = { MAPS, SIDE, project };

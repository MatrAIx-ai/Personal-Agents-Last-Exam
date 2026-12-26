#!/usr/bin/env node
'use strict';
// Build the Census-derived package data and the GUI base map from U.S. Census Bureau TIGER/Line 2026
// shapefiles, the 2026 Gazetteer files and the 2020 ZCTA relationship files.
//
// Build time only: nothing here runs in the App. Node built-ins only, no network, deterministic (inputs are
// checked against the SHA-256 values recorded below; every list is sorted; no clock, no randomness).
//
//   node tools/build-geo.cjs --census <raw/census>           write data/zcta.json, data/slices.json and
//                                                            gui/src/geo/<slice>.js
//   node tools/build-geo.cjs --census <raw/census> --check   rebuild into a temporary folder and compare with
//                                                            the committed files (exit 1 if any differs)
//   node tools/build-geo.cjs --census <raw/census> --out <dir>  write into <dir> instead of the package
//
// Rules:
//   - A ZCTA is in Los Angeles County when more than half of its land area lies in county 06037 (2020
//     ZCTA-to-county relationship file, AREALAND_PART / AREALAND_ZCTA5_20).
//   - zcta.json: centroid = the Gazetteer internal point; land_sqmi from the Gazetteer; city = the Census place
//     (incorporated city or CDP) holding the largest share of the ZCTA's land (at least 5%), else null;
//     neighborhood = a CDP holding at least 25% of the land when the city is a different, incorporated place,
//     else null. Census has no names for neighbourhoods inside a city, so none are invented.
//   - The slice map: everything inside the slice's bounding box (its ZCTAs plus a margin), clipped to the box
//     and simplified with Douglas-Peucker. Draw order: fill the frame with water, then land (county),
//     then water (TIGER area water: ocean, marina, creeks), ZCTA outlines, roads, places.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const OUT_REL = {zcta: 'data/zcta.json', slices: 'data/slices.json', geoDir: 'gui/src/geo'};
const COUNTY = '06037';
const STATE = '06';
const SIZE_LIMIT = 300 * 1024;

// Every input, with the SHA-256 of the file as downloaded (see data/PROVENANCE.md for URLs and dates).
const INPUTS = {
  relCounty: {file: 'rel2020-zcta520-county20/tab20_zcta520_county20_natl.txt',
    sha256: '3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf'},
  relPlace: {file: 'rel2020-zcta520-place20/tab20_zcta520_place20_natl.txt',
    sha256: '698a5dad71ed419411677d0ffd8ecd9331067f59c472cdd239b92c12f698285d'},
  gazZcta: {file: 'gaz2026-zcta/2026_Gaz_zcta_national.zip', member: '2026_Gaz_zcta_national.txt',
    sha256: 'f1e9046b91f6e60686a99343cb2752834c02b0764939403b331c78c017e2c54c'},
  gazPlace: {file: 'gaz2026-place/2026_Gaz_place_national.zip', member: '2026_Gaz_place_national.txt',
    sha256: 'af678e2d990827c89ee39b98c82de6e90b693c7361ff0e559ae3076670dd2863'},
  zcta: {file: 'tiger2026-zcta520/tl_2026_us_zcta520.zip', base: 'tl_2026_us_zcta520',
    sha256: '563a12245eacd2d2f9bafe58314e918fbf70dedd33750b1fff8a280acb317d12'},
  county: {file: 'tiger2026-county/tl_2026_us_county.zip', base: 'tl_2026_us_county',
    sha256: 'b527c9ba7aeb8f17ef118f026eae5e5a938aa1d00b873bc32342d0dce59321c0'},
  water: {file: 'tiger2026-areawater-06037/tl_2026_06037_areawater.zip', base: 'tl_2026_06037_areawater',
    sha256: '00d7988095695c58ec45df205f2396f3d833d581685c7941b56ec8b6778695d2'},
  roads: {file: 'tiger2026-prisecroads-06/tl_2026_06_prisecroads.zip', base: 'tl_2026_06_prisecroads',
    sha256: 'c57ce6c837b1d28d28ac60c8fe7cf8ea1705e2a08f26b6d61cda05b66d70efe8'}
};

// The metro slices. v1 has one: the Westside around Palms (90034). The ZIP list was chosen with
// tools/build-cms.cjs so that each of the 25 specialties has enough CMS clinicians (see data/PROVENANCE.md).
const SLICES = [{
  id: 'la-westside',
  name: 'Westside, Los Angeles',
  home_zip: '90034',
  // Palms and Mar Vista, Culver City, Rancho Park and Beverlywood, Century City, Beverly Hills, West Los Angeles
  // and Sawtelle, Westwood and UCLA, Mid-City and Mid-Wilshire, Beverly Grove, Santa Monica, Venice, Marina del
  // Rey, Playa Vista, Ladera Heights, Baldwin Hills and West Adams: about 9 miles east to west and 8 north to south.
  zips: ['90008', '90016', '90019', '90024', '90025', '90034', '90035', '90036', '90048', '90056', '90064', '90066',
    '90067', '90073', '90094', '90095', '90210', '90211', '90212', '90230', '90232', '90291', '90292', '90401',
    '90402', '90403', '90404', '90405'],
  margin_deg: 0.035
}];

// Simplification tolerance in degrees (about 11 m at 34 degrees N) per layer.
const TOLERANCE = {land: 0.0001, water: 0.0001, zcta: 0.00008, roads: 0.00008};

// The county base map (v2): all of Los Angeles County, for seeds anywhere in it. Not a slice (data/slices.json and
// tools/build-cms.cjs keep the v1 slice); its frame is the county's mainland plus a margin. Coarser tolerances keep
// it small: about 40 m for land and water and 50 m for roads, under a pixel at the county view. Islands
// (Santa Catalina, San Clemente) lie outside the frame; no seeded office is on them (tools/build-seeds.cjs checks
// that every office is on this map's land).
const COUNTY_MAP = {id: 'la-county', name: 'Los Angeles County', margin_deg: 0.03, mainland_min_lat: 33.65,
  tolerance: {land: 0.0004, water: 0.0004, roads: 0.0005}, min_water_area: 5e-5};
// Water polygons smaller than this (square degrees, about 0.02 km2) are dropped unless named.
const MIN_WATER_AREA = 2e-6;

// ---- zip (plain, non-zip64) ------------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf, prev) {
  if (zlib.crc32) return zlib.crc32(buf, prev || 0);
  let c = (prev || 0) ^ -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function openZip(file) {
  const fd = fs.openSync(file, 'r');
  const size = fs.fstatSync(fd).size;
  const tailLen = Math.min(size, 65557);
  const tail = Buffer.alloc(tailLen);
  fs.readSync(fd, tail, 0, tailLen, size - tailLen);
  let eocd = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(file + ': not a zip archive');
  const count = tail.readUInt16LE(eocd + 10), cdSize = tail.readUInt32LE(eocd + 12), cdOff = tail.readUInt32LE(eocd + 16);
  if (cdOff === 0xffffffff || count === 0xffff) throw new Error(file + ': zip64 archives are not supported');
  const cd = Buffer.alloc(cdSize);
  fs.readSync(fd, cd, 0, cdSize, cdOff);
  const entries = new Map();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error(file + ': bad central directory');
    const e = {method: cd.readUInt16LE(p + 10), crc: cd.readUInt32LE(p + 16), csize: cd.readUInt32LE(p + 20),
      size: cd.readUInt32LE(p + 24), local: cd.readUInt32LE(p + 42)};
    const nlen = cd.readUInt16LE(p + 28), xlen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32);
    if (e.csize === 0xffffffff || e.size === 0xffffffff || e.local === 0xffffffff) throw new Error(file + ': zip64 member');
    entries.set(cd.toString('utf8', p + 46, p + 46 + nlen), e);
    p += 46 + nlen + xlen + clen;
  }
  const dataStart = e => {
    const h = Buffer.alloc(30);
    fs.readSync(fd, h, 0, 30, e.local);
    if (h.readUInt32LE(0) !== 0x04034b50) throw new Error(file + ': bad local header');
    return e.local + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
  };
  return {
    entries,
    // Whole member as a Buffer (CRC and size checked).
    read(name) {
      const e = entries.get(name);
      if (!e) throw new Error(file + ': missing member ' + name);
      const raw = Buffer.alloc(e.csize);
      fs.readSync(fd, raw, 0, e.csize, dataStart(e));
      const out = e.method === 0 ? raw : e.method === 8 ? zlib.inflateRawSync(raw) : null;
      if (!out || out.length !== e.size || crc32(out) !== e.crc) throw new Error(file + ': cannot read ' + name);
      return out;
    },
    // Member as a stream of Buffers; the CRC and size are checked when it ends.
    async *stream(name) {
      const e = entries.get(name);
      if (!e) throw new Error(file + ': missing member ' + name);
      const start = dataStart(e);
      const src = fs.createReadStream(file, {start, end: start + e.csize - 1, highWaterMark: 1 << 20});
      const body = e.method === 0 ? src : e.method === 8 ? src.pipe(zlib.createInflateRaw({chunkSize: 1 << 20})) : null;
      if (!body) throw new Error(file + ': unsupported compression in ' + name);
      let crc = 0, n = 0;
      for await (const chunk of body) { crc = crc32(chunk, crc); n += chunk.length; yield chunk; }
      if (n !== e.size || crc !== e.crc) throw new Error(file + ': CRC or size mismatch in ' + name);
    },
    close() { fs.closeSync(fd); }
  };
}

// ---- dBASE (.dbf) and shapefile (.shp) readers -----------------------------------------------------------

function readDbf(buf, wanted) {
  const n = buf.readUInt32LE(4), headLen = buf.readUInt16LE(8), recLen = buf.readUInt16LE(10);
  const fields = [];
  for (let p = 32, off = 1; p < headLen - 1 && buf[p] !== 0x0d; p += 32) {
    const name = buf.toString('latin1', p, p + 11).replace(/\0.*$/, '');
    const len = buf[p + 16];
    fields.push({name, type: String.fromCharCode(buf[p + 11]), off, len});
    off += len;
  }
  const use = wanted ? fields.filter(f => wanted.includes(f.name)) : fields;
  for (const w of wanted || []) if (!fields.some(f => f.name === w)) throw new Error('dbf: missing field ' + w);
  const rows = new Array(n);
  for (let i = 0; i < n; i++) {
    const base = headLen + i * recLen, o = {};
    for (const f of use) {
      const s = buf.toString('utf8', base + f.off, base + f.off + f.len).trim();
      o[f.name] = f.type === 'N' || f.type === 'F' ? (s === '' ? null : Number(s)) : s;
    }
    rows[i] = o;
  }
  return rows;
}

// Reads the .shp records one by one from a stream; calls onRecord(index, shape) for each record whose bounding box passes
// keep(minX, minY, maxX, maxY, index). shape = {parts: [[[x, y], ...], ...]} or {point: [x, y]}.
async function readShp(chunks, keep, onRecord) {
  let buf = Buffer.alloc(0), pos = 0, header = false, index = 0;
  for await (const chunk of chunks) {
    buf = pos < buf.length ? Buffer.concat([buf.subarray(pos), chunk]) : chunk;
    pos = 0;
    if (!header) { if (buf.length < 100) continue; header = true; pos = 100; }
    while (buf.length - pos >= 8) {
      const len = buf.readInt32BE(pos + 4) * 2;
      if (buf.length - pos < 8 + len) break;
      const c = pos + 8, type = buf.readInt32LE(c);
      if (type === 1) {
        const x = buf.readDoubleLE(c + 4), y = buf.readDoubleLE(c + 12);
        if (keep(x, y, x, y, index)) onRecord(index, {point: [x, y]});
      } else if (type === 3 || type === 5) {
        const minX = buf.readDoubleLE(c + 4), minY = buf.readDoubleLE(c + 12);
        const maxX = buf.readDoubleLE(c + 20), maxY = buf.readDoubleLE(c + 28);
        if (keep(minX, minY, maxX, maxY, index)) {
          const np = buf.readInt32LE(c + 36), npt = buf.readInt32LE(c + 40), starts = [];
          for (let k = 0; k < np; k++) starts.push(buf.readInt32LE(c + 44 + 4 * k));
          starts.push(npt);
          const p0 = c + 44 + 4 * np, parts = [];
          for (let k = 0; k < np; k++) {
            const part = [];
            for (let j = starts[k]; j < starts[k + 1]; j++) part.push([buf.readDoubleLE(p0 + 16 * j), buf.readDoubleLE(p0 + 16 * j + 8)]);
            parts.push(part);
          }
          onRecord(index, {parts});
        }
      } else if (type !== 0) throw new Error('shp: unsupported shape type ' + type);
      index++;
      pos += 8 + len;
    }
  }
}

async function loadLayer(census, input, fields, keep) {
  const z = openZip(path.join(census, input.file));
  try {
    const rows = readDbf(z.read(input.base + '.dbf'), fields);
    const out = [];
    await readShp(z.stream(input.base + '.shp'), (a, b, c, d, i) => keep(rows[i], a, b, c, d),
      (i, shape) => out.push({attrs: rows[i], ...shape}));
    return out;
  } finally { z.close(); }
}

// ---- geometry --------------------------------------------------------------------------------------------

const boxesMeet = (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);

// Douglas-Peucker on an open polyline (iterative, so long lines cannot overflow the stack).
function simplifyLine(pts, tol) {
  if (pts.length <= 2) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]], t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let best = -1, bestD = t2;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d;
      if (len2 === 0) d = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d > bestD) { bestD = d; best = i; }
    }
    if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// A closed ring: split at the point farthest from the first so both halves keep their shape.
function simplifyRing(ring, tol) {
  const pts = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring.slice();
  if (pts.length < 4) return null;
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length; i++) { const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const a = simplifyLine(pts.slice(0, far + 1), tol), b = simplifyLine(pts.slice(far).concat([pts[0]]), tol);
  const out = a.concat(b.slice(1));
  return out.length >= 4 ? out : null; // closed: last point equals the first
}

const ringArea = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return s / 2; };

// Sutherland-Hodgman clip of a ring to an axis-aligned box.
function clipRing(ring, box) {
  let pts = ring;
  const edges = [
    [p => p[0] >= box[0], (p, q) => [box[0], p[1] + (q[1] - p[1]) * (box[0] - p[0]) / (q[0] - p[0])]],
    [p => p[0] <= box[2], (p, q) => [box[2], p[1] + (q[1] - p[1]) * (box[2] - p[0]) / (q[0] - p[0])]],
    [p => p[1] >= box[1], (p, q) => [p[0] + (q[0] - p[0]) * (box[1] - p[1]) / (q[1] - p[1]), box[1]]],
    [p => p[1] <= box[3], (p, q) => [p[0] + (q[0] - p[0]) * (box[3] - p[1]) / (q[1] - p[1]), box[3]]]
  ];
  for (const [inside, cross] of edges) {
    if (!pts.length) break;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const pi = inside(p), qi = inside(q);
      if (pi) out.push(p);
      if (pi !== qi) out.push(cross(p, q));
    }
    pts = out;
  }
  if (pts.length < 3) return null;
  pts.push(pts[0]);
  return pts;
}

// Liang-Barsky clip of a polyline to a box; returns the inside runs.
function clipLine(line, box) {
  const runs = [];
  let cur = null;
  for (let i = 0; i + 1 < line.length; i++) {
    let [x0, y0] = line[i], [x1, y1] = line[i + 1];
    let t0 = 0, t1 = 1;
    const dx = x1 - x0, dy = y1 - y0;
    let ok = true;
    for (const [p, q] of [[-dx, x0 - box[0]], [dx, box[2] - x0], [-dy, y0 - box[1]], [dy, box[3] - y0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; }
      else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; }
    }
    if (!ok) { if (cur) { runs.push(cur); cur = null; } continue; }
    const a = [x0 + t0 * dx, y0 + t0 * dy], b = [x0 + t1 * dx, y0 + t1 * dy];
    if (!cur) cur = [a];
    cur.push(b);
    if (t1 < 1) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  return runs.filter(r => r.length >= 2);
}

const r5 = v => Math.round(v * 1e5) / 1e5;
const roundPts = pts => {
  const out = [];
  for (const [x, y] of pts) {
    const p = [r5(x), r5(y)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
};

function polygonLayer(parts, box, tol, minArea) {
  const rings = [];
  for (const ring of parts) {
    const clipped = clipRing(ring, box);
    if (!clipped) continue;
    const s = simplifyRing(clipped, tol);
    if (!s) continue;
    const r = roundPts(s);
    if (r.length < 4 || Math.abs(ringArea(r)) < (minArea || 0)) continue;
    rings.push(r);
  }
  return rings;
}

// ---- text inputs -----------------------------------------------------------------------------------------

function pipeTable(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim() !== '');
  const head = lines[0].split('|').map(h => h.trim());
  return lines.slice(1).map(l => { const v = l.split('|'); const o = {}; head.forEach((h, i) => { o[h] = (v[i] || '').trim(); }); return o; });
}

function sha256File(file) {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1 << 22);
  let n;
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  fs.closeSync(fd);
  return h.digest('hex');
}

const placeName = namelsad => namelsad.replace(/ (city|town|CDP|village)$/, '');

// ---- build -----------------------------------------------------------------------------------------------

async function build(census, log) {
  for (const [key, input] of Object.entries(INPUTS)) {
    const f = path.join(census, input.file);
    if (!fs.existsSync(f)) throw new Error('missing input ' + f);
    const got = sha256File(f);
    if (got !== input.sha256) throw new Error(`${f}: SHA-256 ${got} differs from the recorded ${input.sha256} (${key})`);
  }
  const read = input => fs.readFileSync(path.join(census, input.file), 'utf8');
  const unzipText = input => { const z = openZip(path.join(census, input.file)); try { return z.read(input.member).toString('utf8'); } finally { z.close(); } };

  // 1. Los Angeles County ZCTAs (majority of land).
  const la = new Map();
  for (const r of pipeTable(read(INPUTS.relCounty))) {
    if (r.GEOID_COUNTY_20 !== COUNTY || !r.GEOID_ZCTA5_20) continue;
    const total = Number(r.AREALAND_ZCTA5_20), part = Number(r.AREALAND_PART);
    if (total > 0 && part / total > 0.5) la.set(r.GEOID_ZCTA5_20, {share: part / total});
  }
  // 2. Gazetteer internal points and land area.
  const gaz = new Map(pipeTable(unzipText(INPUTS.gazZcta)).map(r => [r.GEOID, r]));
  // 3. Places: largest land share per ZCTA.
  const gazPlaces = pipeTable(unzipText(INPUTS.gazPlace)).filter(r => r.USPS === 'CA');
  const placeInfo = new Map(gazPlaces.map(r => [r.GEOID, {name: placeName(r.NAME), lsad: r.LSAD}]));
  const parts = new Map();
  for (const r of pipeTable(read(INPUTS.relPlace))) {
    if (!la.has(r.GEOID_ZCTA5_20) || !r.GEOID_PLACE_20 || !r.GEOID_PLACE_20.startsWith(STATE)) continue;
    const total = Number(r.AREALAND_ZCTA5_20);
    if (!(total > 0)) continue;
    const info = placeInfo.get(r.GEOID_PLACE_20);
    // The 2026 Gazetteer name wins; the 2020 relationship name is the fallback for a place since renamed or gone.
    const name = info ? info.name : placeName(r.NAMELSAD_PLACE_20);
    const cdp = info ? info.lsad === '57' : / CDP$/.test(r.NAMELSAD_PLACE_20);
    if (!parts.has(r.GEOID_ZCTA5_20)) parts.set(r.GEOID_ZCTA5_20, []);
    parts.get(r.GEOID_ZCTA5_20).push({geoid: r.GEOID_PLACE_20, name, cdp, share: Number(r.AREALAND_PART) / total});
  }
  // CDPs count only when their Census internal point lies in the county (a ZCTA on the county line can reach
  // into a neighbouring county's CDP).
  const countyParts = (await loadLayer(census, INPUTS.county, ['GEOID'], r => r.GEOID === COUNTY)).flatMap(c => c.parts);
  const gazPlaceById = new Map(gazPlaces.map(r => [r.GEOID, r]));
  const inCounty = geoid => { const g = gazPlaceById.get(geoid); return !!g && pointInRings([Number(g.INTPTLONG), Number(g.INTPTLAT)], countyParts); };
  for (const list of parts.values()) for (const p of list) p.cdp = p.cdp && inCounty(p.geoid) ? true : p.cdp ? 'outside' : false;
  const zctas = [];
  for (const zip of [...la.keys()].sort()) {
    const g = gaz.get(zip);
    if (!g) throw new Error('ZCTA ' + zip + ' is not in the 2026 Gazetteer');
    const ps = (parts.get(zip) || []).sort((a, b) => b.share - a.share || (a.geoid < b.geoid ? -1 : 1));
    const usable = ps.filter(p => p.cdp !== 'outside');
    const top = usable[0] && usable[0].share >= 0.05 ? usable[0] : null;
    const cdp = !top || top.cdp ? null : usable.find(p => p.cdp === true && p.share >= 0.25);
    zctas.push({zip, lat: r5(Number(g.INTPTLAT)), lng: r5(Number(g.INTPTLONG)), city: top ? top.name : null,
      neighborhood: cdp ? cdp.name : null, land_sqmi: Number(Number(g.ALAND_SQMI).toFixed(3)),
      county_land_share: Number(la.get(zip).share.toFixed(3))});
  }
  log(`Los Angeles County: ${zctas.length} ZCTAs (majority of land in ${COUNTY})`);
  const byZip = new Map(zctas.map(z => [z.zip, z]));

  // 4. Slices.
  const slices = [];
  const geo = {};
  for (const s of SLICES) {
    for (const z of s.zips) if (!byZip.has(z)) throw new Error(`${s.id}: ${z} is not a Los Angeles County ZCTA`);
    if (!s.zips.includes(s.home_zip)) throw new Error(`${s.id}: home ZIP not in the slice`);
    geo[s.id] = {slice: s};
  }

  // ZCTA polygons of the whole county region (the slice boxes come from the slice ZCTAs).
  const region = [-119.2, 32.6, -117.4, 35.0];
  const zpolys = new Map();
  for (const r of await loadLayer(census, INPUTS.zcta, ['ZCTA5CE20'], (a, ...b) => boxesMeet(b, region))) zpolys.set(r.attrs.ZCTA5CE20, r.parts);
  for (const z of zctas) if (!zpolys.has(z.zip)) throw new Error('no TIGER polygon for ZCTA ' + z.zip);

  for (const s of SLICES) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const z of s.zips) for (const ring of zpolys.get(z)) for (const [x, y] of ring) {
      if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
    }
    const box = [r5(b[0] - s.margin_deg), r5(b[1] - s.margin_deg), r5(b[2] + s.margin_deg), r5(b[3] + s.margin_deg)];
    const home = byZip.get(s.home_zip);
    slices.push({id: s.id, name: s.name, time_zone: 'America/Los_Angeles', home_zip: s.home_zip,
      center: {lat: home.lat, lng: home.lng}, bbox: box, zips: s.zips.slice().sort(), geo_module: `gui/src/geo/${s.id}.js`});
    geo[s.id].box = box;
  }
  const boxes = SLICES.map(s => geo[s.id].box);
  const meetsAny = bb => boxes.some(b => boxesMeet(bb, b));

  const counties = await loadLayer(census, INPUTS.county, ['GEOID', 'NAMELSAD'], (r, ...bb) => r.GEOID.startsWith(STATE) && meetsAny(bb));
  const waters = await loadLayer(census, INPUTS.water, ['HYDROID', 'FULLNAME', 'MTFCC'], (r, ...bb) => meetsAny(bb));
  const roads = await loadLayer(census, INPUTS.roads, ['LINEARID', 'FULLNAME', 'RTTYP', 'MTFCC'], (r, ...bb) => meetsAny(bb));
  const places = pipeTable(unzipText(INPUTS.gazPlace)).filter(r => r.USPS === 'CA');

  for (const s of SLICES) {
    const box = geo[s.id].box, inSlice = new Set(s.zips);
    const land = counties.filter(c => bboxOf(c.parts) && boxesMeet(bboxOf(c.parts), box))
      .sort((a, b) => (a.attrs.GEOID < b.attrs.GEOID ? -1 : 1))
      .map(c => ({name: c.attrs.NAMELSAD, rings: polygonLayer(c.parts, box, TOLERANCE.land, 0)}))
      .filter(f => f.rings.length);
    const water = waters.filter(w => boxesMeet(bboxOf(w.parts), box))
      .sort((a, b) => (a.attrs.HYDROID < b.attrs.HYDROID ? -1 : 1))
      .map(w => ({name: w.attrs.FULLNAME || null, kind: waterKind(w.attrs.MTFCC),
        rings: polygonLayer(w.parts, box, TOLERANCE.water, w.attrs.FULLNAME ? 0 : MIN_WATER_AREA)}))
      .filter(f => f.rings.length && (f.name || f.rings.some(r => Math.abs(ringArea(r)) >= MIN_WATER_AREA)));
    const zcta = [...zpolys.keys()].sort().filter(z => boxesMeet(bboxOf(zpolys.get(z)), box))
      .map(z => ({zip: z, in_slice: inSlice.has(z), rings: polygonLayer(zpolys.get(z), box, TOLERANCE.zcta, 0)}))
      .filter(f => f.rings.length);
    const roadLayer = buildRoads(roads.filter(r => boxesMeet(bboxOf(r.parts), box)), box);
    const placeLayer = places.map(p => ({p, lat: Number(p.INTPTLAT), lng: Number(p.INTPTLONG)}))
      .filter(({lat, lng}) => lng >= box[0] && lng <= box[2] && lat >= box[1] && lat <= box[3])
      .map(({p, lat, lng}) => ({name: placeName(p.NAME), kind: p.LSAD === '57' ? 'cdp' : 'city',
        rank: p.LSAD === '57' ? 2 : 1, lat: r5(lat), lng: r5(lng)}))
      .sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : 1));
    geo[s.id].module = {schema: 'visitwise.geo.v1', slice: s.id, source: 'census-tiger-2026', bbox: box, background: 'water',
      layers: {water, land, zcta, roads: roadLayer, places: placeLayer}};
  }
  // The county map: the mainland part of 06037 (rings whose points all lie north of mainland_min_lat), plus margin.
  const mainland = countyParts.filter(r => r.every(([, y]) => y > COUNTY_MAP.mainland_min_lat));
  const cb = bboxOf(mainland), m = COUNTY_MAP.margin_deg;
  const cbox = [r5(cb[0] - m), r5(cb[1] - m), r5(cb[2] + m), r5(cb[3] + m)];
  const T = COUNTY_MAP.tolerance;
  const [cCounties, cWaters, cRoads] = [
    await loadLayer(census, INPUTS.county, ['GEOID', 'NAMELSAD'], (r, ...bb) => r.GEOID.startsWith(STATE) && boxesMeet(bb, cbox)),
    await loadLayer(census, INPUTS.water, ['HYDROID', 'FULLNAME', 'MTFCC'], (r, ...bb) => boxesMeet(bb, cbox)),
    await loadLayer(census, INPUTS.roads, ['LINEARID', 'FULLNAME', 'RTTYP', 'MTFCC'], (r, ...bb) => boxesMeet(bb, cbox))];
  const countyModule = {schema: 'visitwise.geo.v1', slice: COUNTY_MAP.id, source: 'census-tiger-2026', bbox: cbox, background: 'water',
    layers: {
      water: cWaters.sort((a, b) => (a.attrs.HYDROID < b.attrs.HYDROID ? -1 : 1))
        .map(w => ({name: w.attrs.FULLNAME || null, kind: waterKind(w.attrs.MTFCC), rings: polygonLayer(w.parts, cbox, T.water, COUNTY_MAP.min_water_area)}))
        .filter(f => f.rings.length),
      land: cCounties.sort((a, b) => (a.attrs.GEOID < b.attrs.GEOID ? -1 : 1))
        .map(c => ({name: c.attrs.NAMELSAD, rings: polygonLayer(c.parts, cbox, T.land, 0)})).filter(f => f.rings.length),
      // No ZIP outlines at county scale: 295 of them would be most of the file (about 240 KB even at 100 m) and
      // clutter the county view; roads and place names carry the orientation.
      zcta: [],
      roads: buildRoads(cRoads, cbox, T.roads),
      places: places.map(p => ({p, lat: Number(p.INTPTLAT), lng: Number(p.INTPTLONG)}))
        .filter(({lat, lng}) => lng >= cbox[0] && lng <= cbox[2] && lat >= cbox[1] && lat <= cbox[3])
        .map(({p, lat, lng}) => ({name: placeName(p.NAME), kind: p.LSAD === '57' ? 'cdp' : 'city', rank: p.LSAD === '57' ? 2 : 1, lat: r5(lat), lng: r5(lng)}))
        .sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : 1))
    }};
  return {zctas, slices, geo, county: countyModule};
}

// Even-odd point in polygon over all rings (holes included).
function pointInRings([x, y], rings) {
  let inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bboxOf(parts) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of parts) for (const [x, y] of p) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return b;
}

const waterKind = mtfcc => ({H2053: 'ocean', H2051: 'bay', H2030: 'lake', H2040: 'reservoir', H3010: 'stream', H3020: 'canal'}[mtfcc] || 'water');

// Route-numbered roads (TIGER RTTYP I, U, S). TIGER stores a freeway once per name, so the common name of each
// route record (e.g. "San Diego Fwy" for I-405) is the RTTYP M record that shares most of its vertices.
function routeRef(r) {
  const n = r.FULLNAME.replace(/\s+/g, ' ').trim();
  let m;
  if (r.RTTYP === 'I' && (m = /^I- ?(\d+[A-Z]?)\b/.exec(n))) return {kind: 'interstate', ref: 'I-' + m[1]};
  if (r.RTTYP === 'U' && (m = /^US Hwy (\d+[A-Z]?)\b/.exec(n))) return {kind: 'us', ref: 'US-' + m[1]};
  if (r.RTTYP === 'S' && (m = /^State Rte (\d+[A-Z]?)\b/.exec(n))) return {kind: 'state', ref: 'CA-' + m[1]};
  return null;
}

function buildRoads(recs, box, tol = TOLERANCE.roads) {
  const key = ([x, y]) => x + ',' + y;
  const routes = [];
  for (const r of recs) { const ref = routeRef(r.attrs); if (ref) routes.push({r, ...ref, names: new Map()}); }
  const at = new Map();
  routes.forEach((rt, i) => { for (const part of rt.r.parts) for (const p of part) { const k = key(p); if (!at.has(k)) at.set(k, new Set()); at.get(k).add(i); } });
  for (const r of recs) {
    if (r.attrs.RTTYP !== 'M' || !r.attrs.FULLNAME) continue;
    const pts = r.parts.flat();
    if (pts.length < 3) continue;
    const hits = new Map();
    for (const p of pts) for (const i of at.get(key(p)) || []) hits.set(i, (hits.get(i) || 0) + 1);
    const name = r.attrs.FULLNAME.replace(/\s+/g, ' ').replace(/^[NSEW] /, '').trim();
    for (const [i, n] of hits) if (n >= 0.5 * pts.length) routes[i].names.set(name, (routes[i].names.get(name) || 0) + n);
  }
  const groups = new Map();
  for (const rt of routes) {
    const named = [...rt.names].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const name = named.length ? named[0][0] : null;
    const cls = rt.r.attrs.MTFCC === 'S1100' ? 'freeway' : 'highway';
    const k = [rt.kind, rt.ref, name || '', cls].join('|');
    if (!groups.has(k)) groups.set(k, {name, ref: rt.ref, kind: rt.kind, class: cls, lines: []});
    for (const part of rt.r.parts) for (const run of clipLine(part, box)) {
      const s = roundPts(simplifyLine(run, tol));
      if (s.length >= 2) groups.get(k).lines.push(s);
    }
  }
  const order = {interstate: 0, us: 1, state: 2};
  const num = ref => parseInt(ref.replace(/^\D+/, ''), 10);
  return [...groups.values()].filter(g => g.lines.length)
    .map(g => ({...g, lines: g.lines.sort((a, b) => cmpPt(a[0], b[0]) || a.length - b.length)}))
    .sort((a, b) => order[a.kind] - order[b.kind] || num(a.ref) - num(b.ref) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0) ||
      (a.class < b.class ? -1 : a.class > b.class ? 1 : 0) || ((a.name || '') < (b.name || '') ? -1 : 1));
}
const cmpPt = (a, b) => a[0] - b[0] || a[1] - b[1];

// ---- output ----------------------------------------------------------------------------------------------

function geoModuleText(mod) {
  const line = v => JSON.stringify(v);
  const layer = (name, items) => `"${name}":[\n` + items.map(line).join(',\n') + '\n]';
  const L = mod.layers;
  const head = {schema: mod.schema, slice: mod.slice, source: mod.source, bbox: mod.bbox, background: mod.background};
  return '// Generated by tools/build-geo.cjs from U.S. Census Bureau TIGER/Line(R) 2026 shapefiles and the 2026\n' +
    '// Gazetteer. Do not edit. Coordinates are [lng, lat] (NAD83), rounded to 5 decimals and simplified.\n' +
    '// Draw order: fill the frame with water, then land, water, zcta, roads, places. See data/NOTICE-census.md.\n' +
    'export default {' + line(head).slice(1, -1) + ',"layers":{\n' +
    [layer('water', L.water), layer('land', L.land), layer('zcta', L.zcta), layer('roads', L.roads), layer('places', L.places)].join(',\n') +
    '\n}};\n';
}

function outputs(result) {
  const files = {};
  files[OUT_REL.zcta] = JSON.stringify({schema: 'visitwise.zcta.v1', source: 'census-gazetteer-2026',
    county: {geoid: COUNTY, name: 'Los Angeles County', rule: 'more than half of the ZCTA land area in the county (2020 relationship file)'},
    zctas: result.zctas}, null, 2) + '\n';
  files[OUT_REL.slices] = JSON.stringify({schema: 'visitwise.slices.v1', source: 'census-tiger-2026', slices: result.slices}, null, 2) + '\n';
  for (const s of SLICES) files[`${OUT_REL.geoDir}/${s.id}.js`] = geoModuleText(result.geo[s.id].module);
  files[`${OUT_REL.geoDir}/${COUNTY_MAP.id}.js`] = geoModuleText(result.county);
  return files;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const census = opt('--census');
  const check = args.includes('--check');
  const log = m => process.stdout.write(m + '\n');
  if (!census) { process.stderr.write('usage: build-geo.cjs --census <raw/census> [--check] [--out <dir>]\n'); process.exit(2); }
  const result = await build(path.resolve(census), log);
  const files = outputs(result);
  const failures = [];
  for (const [rel, text] of Object.entries(files)) {
    const kb = (Buffer.byteLength(text) / 1024).toFixed(1);
    log(`${rel}: ${kb} KB`);
    if (rel.startsWith(OUT_REL.geoDir) && Buffer.byteLength(text) >= SIZE_LIMIT) failures.push(`${rel} is ${kb} KB (limit 300 KB)`);
  }
  for (const s of SLICES) {
    const L = result.geo[s.id].module.layers;
    log(`${s.id}: water ${L.water.length}, land ${L.land.length}, zcta ${L.zcta.length}, roads ${L.roads.length} (${[...new Set(L.roads.map(r => r.ref))].join(' ')}), places ${L.places.length}`);
  }
  {
    const L = result.county.layers;
    log(`${COUNTY_MAP.id}: water ${L.water.length}, land ${L.land.length}, zcta ${L.zcta.length}, roads ${L.roads.length} (${[...new Set(L.roads.map(r => r.ref))].join(' ')}), places ${L.places.length}`);
  }
  if (check) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-data-geo-check-'));
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(tmp, rel)), {recursive: true});
      fs.writeFileSync(path.join(tmp, rel), text);
      const committed = path.join(APP_DIR, rel);
      if (!fs.existsSync(committed)) failures.push(`${rel}: not committed`);
      else if (!fs.readFileSync(committed).equals(fs.readFileSync(path.join(tmp, rel)))) failures.push(`${rel}: differs from a rebuild (${path.join(tmp, rel)})`);
    }
    if (!failures.length) { fs.rmSync(tmp, {recursive: true}); log('check: rebuild is identical to the committed files'); }
  } else {
    const outDir = opt('--out') ? path.resolve(opt('--out')) : APP_DIR;
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(outDir, rel)), {recursive: true});
      fs.writeFileSync(path.join(outDir, rel), text);
    }
    log('wrote ' + Object.keys(files).map(f => path.join(outDir, f)).join(', '));
  }
  if (failures.length) { process.stderr.write('FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
}

if (require.main === module) main().catch(e => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
module.exports = {openZip, readDbf, readShp, simplifyLine, simplifyRing, clipRing, clipLine, build, SLICES, INPUTS, COUNTY_MAP, pointInRings};

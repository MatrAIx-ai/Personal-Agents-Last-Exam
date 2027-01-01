#!/usr/bin/env node
'use strict';
// Build the ZIP table and the ten base maps from U.S. Census Bureau TIGER/Line 2026 shapefiles, the 2026 Gazetteer
// files, the 2020 ZCTA relationship files and, for the ground outside the city, Natural Earth.
//
// Build time only: nothing here runs in the App. Node built-ins only, no network, deterministic (inputs are checked
// against the SHA-256 values in tools/census-inputs.json; every list is sorted; no clock, no randomness).
//
//   node tools/build-geo.cjs --census <raw/census>             write data/zcta.json and gui/src/geo/<metro>.js
//   node tools/build-geo.cjs --census <raw/census> --check     rebuild in memory and compare with the committed files
//   node tools/build-geo.cjs --census <raw/census> --metros la,phoenix   only these maps (zcta.json is always whole)
//   node tools/build-geo.cjs --census <raw/census> --record    write tools/census-inputs.json from the files read
//
// Rules:
//   - A ZCTA files under a metro (tools/metros.cjs) when more than half of its land is in the metro's core county or
//     counties, or at least 5% of its land is in the city (2020 relationship files).
//   - zcta.json: point = the Gazetteer internal point; land_sqmi from the Gazetteer; city = the Census place
//     (incorporated city or CDP) holding the largest share of the ZCTA's land (at least 5%), else null; neighborhood =
//     a CDP holding at least 25% of the land when the city is a different, incorporated place, else null; in New York
//     City, the borough, which is the county. Census has no names for other neighbourhoods, so none are invented.
//   - A metro's map: everything inside the city's bounding box plus a margin (Los Angeles: the county's mainland,
//     because its catalogue has offices outside the city), clipped to the box (`detail`) and simplified with Douglas-Peucker.
//     Around it, out to `bbox`, lie roads, water, towns and land, coarser with the distance (tools/geo-ground.cjs), so that no
//     view of the map runs out. Draw
//     order: fill the frame with water, then land (counties), then water (TIGER area water), roads, places.
//   - A town's name stands at its point in data/places.json, so tools/build-places.cjs is run first.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const {METROS} = require('./metros.cjs');
const GROUND = require('./geo-ground.cjs');
const AROUND = require('./geo-around.cjs');

const APP_DIR = path.join(__dirname, '..');
const OUT_REL = {zcta: 'data/zcta.json', geoDir: 'gui/src/geo'};
const SIZE_LIMIT = 800 * 1024;
const RECORD = path.join(__dirname, 'census-inputs.json');
const FILES = {
  relCounty: 'rel2020-zcta520-county20/tab20_zcta520_county20_natl.txt',
  relPlace: 'rel2020-zcta520-place20/tab20_zcta520_place20_natl.txt',
  gazZcta: 'gaz2026-zcta/2026_Gaz_zcta_national.zip',
  gazPlace: 'gaz2026-place/2026_Gaz_place_national.zip',
  county: 'tiger2026-county/tl_2026_us_county.zip',
  place: st => `tiger2026-place-${st}/tl_2026_${st}_place.zip`,
  water: c => `tiger2026-areawater-${c}/tl_2026_${c}_areawater.zip`,
  roads: st => `tiger2026-prisecroads-${st}/tl_2026_${st}_prisecroads.zip`,
  // The ground around the frame (tools/geo-ground.cjs). Natural Earth is in the public domain too.
  states: 'cb2025-state/cb_2025_us_state_500k.zip', primary: 'tiger2026-primaryroads/tl_2026_us_primaryroads.zip',
  countries: '../natural-earth/ne_10m_admin_0_countries_lakes.zip', lakes: '../natural-earth/ne_10m_lakes.zip', towns: '../natural-earth/ne_10m_populated_places_simple.zip',
  // Written by tools/geo-around.cjs.
  around: n => `around-2026/${n}.json.gz`, cousubs: 'gaz2026-cousubs/2026_Gaz_cousubs_national.zip'
};
const BOROUGH = {'36005': 'Bronx', '36047': 'Brooklyn', '36061': 'Manhattan', '36081': 'Queens', '36085': 'Staten Island'};
// Simplification in degrees (0.0003 is about 30 m) and the smallest unnamed water kept, in square degrees.
const OPEN_WATER = 1e-3;                                       // square degrees
const DETAIL = {land: 0.0003, water: 0.0003, roads: 0.0003, min_water: 1.5e-5};
// Los Angeles County's mainland is a much larger frame: coarser, and without the islands south of this latitude.
const LA_COUNTY = {geoid: '06037', mainland_min_lat: 33.65, detail: {land: 0.0004, water: 0.0004, roads: 0.0005, min_water: 5e-5}};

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

async function loadLayer(file, fields, keep) {
  const z = openZip(file), input = {base: path.basename(file, '.zip')};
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

// A closed ring, thinned with `thin(points)` in pieces: split at the point farthest from the first, so that both halves keep
// their shape, and at the corners where the ring meets or leaves an edge of the box it was cut to, so that shapes still join there.
function thinRing(ring, thin, box) {
  const pts = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring.slice(), n = pts.length;
  if (n < 4) return null;
  let far = 0, fd = -1;
  for (let i = 1; i < n; i++) { const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const edge = p => (!box ? 0 : (p[0] === box[0] ? 1 : 0) | (p[1] === box[1] ? 2 : 0) | (p[0] === box[2] ? 4 : 0) | (p[1] === box[3] ? 8 : 0)), on = pts.map(edge), out = [pts[0]];
  for (let i = 1, a = 0; i <= n; i++) {
    const k = i % n;
    if (i !== n && i !== far && !(on[k] && (!(on[k] & on[(k + 1) % n]) || !(on[k] & on[k - 1])))) continue;
    out.push(...thin(i === n ? [...pts.slice(a), pts[0]] : pts.slice(a, i + 1)).slice(1));
    a = i;
  }
  return out.length >= 4 ? out : null; // closed: last point equals the first
}
const simplifyRing = (ring, tol, box) => thinRing(ring, pts => simplifyLine(pts, tol), box);

const ringArea = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return s / 2; };

// A shape (closed rings, holes running the other way) cut to an axis-aligned box, as closed rings. One side after the other:
// the rings are cut into chains where they cross the side's line; sorted along the line, the crossings pair up as the ends of the
// stretches inside the shape, and each chain goes on with the one at the other end of its stretch. So nothing runs along the
// line but where the shape really meets it.
function clipRings(rings, box) {
  for (const [axis, at, sign] of [[0, box[0], 1], [0, box[2], -1], [1, box[1], 1], [1, box[3], -1]]) rings = cutRings(rings, axis, at, sign);
  return rings;
}
function cutRings(rings, axis, at, sign) {
  const other = 1 - axis, inside = p => (p[axis] - at) * sign >= 0, out = [], chains = [];
  const cross = (p, q) => { const c = []; c[axis] = at; c[other] = p[other] + (q[other] - p[other]) * (at - p[axis]) / (q[axis] - p[axis]); return c; };
  for (const ring of rings) {
    const n = ring.length - 1, on = ring.map(inside), first = on.indexOf(false);
    if (first < 0) { out.push(ring); continue; }
    for (let k = 0, cur = null; k < n; k++) {
      const i = (first + k) % n, j = (i + 1) % n;
      if (!on[i] && on[j]) cur = [cross(ring[i], ring[j]), ring[j]];
      else if (on[i] && on[j]) cur.push(ring[j]);
      else if (on[i]) { cur.push(cross(ring[i], ring[j])); chains.push(cur); }
    }
  }
  const ends = chains.flatMap((c, i) => [{v: c[0][other], i, out: false}, {v: c[c.length - 1][other], i, out: true}]).sort((a, b) => a.v - b.v), leave = new Map(), used = new Set();
  ends.forEach((e, j) => { if (e.out) leave.set(e.i, ends[j ^ 1]); });
  chains.forEach((_, i) => {
    if (used.has(i)) return;
    const r = [];
    for (let k = i; !used.has(k);) { used.add(k); for (const p of chains[k]) r.push(p); const e = leave.get(k); if (e.out) break; k = e.i; }
    r.push(r[0]);
    if (r.length > 3) out.push(r);
  });
  return out;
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
  for (const clipped of clipRings(parts, box)) {
    const s = simplifyRing(clipped, tol, box);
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

const placeName = namelsad => namelsad.replace(/ (city|town|CDP|village|borough)$/, '');

// ---- build -----------------------------------------------------------------------------------------------

async function build(census, {only, record, log}) {
  // Every input file is checked against its recorded SHA-256 the first time it is used.
  const known = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD, 'utf8')).files : {}, used = {};
  const input = rel => {
    const f = path.join(census, rel);
    if (used[rel]) return f;
    if (!fs.existsSync(f)) throw new Error('missing input ' + f);
    const got = sha256File(f);
    if (!record && known[rel] !== got) throw new Error(`${rel}: SHA-256 ${got} differs from the recorded ${known[rel]}`);
    used[rel] = got;
    return f;
  };
  const unzipText = rel => { const z = openZip(input(rel)); try { return z.read(path.basename(rel, '.zip') + '.txt').toString('utf8'); } finally { z.close(); } };

  // 1. ZCTAs per metro.
  const coreOf = new Map(METROS.flatMap(m => m.core.map(c => [c, m.id]))), placeOf = new Map(METROS.map(m => [m.place, m.id])), of = new Map(), county = new Map();
  for (const r of pipeTable(fs.readFileSync(input(FILES.relCounty), 'utf8'))) {
    const id = coreOf.get(r.GEOID_COUNTY_20), total = Number(r.AREALAND_ZCTA5_20), part = Number(r.AREALAND_PART);
    if (!id || !r.GEOID_ZCTA5_20 || !(total > 0)) continue;
    const have = county.get(r.GEOID_ZCTA5_20);
    if (!have || part > have.part) county.set(r.GEOID_ZCTA5_20, {geoid: r.GEOID_COUNTY_20, part});
    const sum = (of.get(r.GEOID_ZCTA5_20 + id) || 0) + part / total;
    of.set(r.GEOID_ZCTA5_20 + id, sum);
  }
  const metroOf = new Map([...of].filter(([, share]) => share > 0.5).map(([k]) => [k.slice(0, 5), k.slice(5)]));
  const relPlace = pipeTable(fs.readFileSync(input(FILES.relPlace), 'utf8')).filter(r => r.GEOID_ZCTA5_20 && r.GEOID_PLACE_20 && Number(r.AREALAND_ZCTA5_20) > 0);
  for (const r of relPlace) if (placeOf.has(r.GEOID_PLACE_20) && !metroOf.has(r.GEOID_ZCTA5_20) && Number(r.AREALAND_PART) / Number(r.AREALAND_ZCTA5_20) >= 0.05) metroOf.set(r.GEOID_ZCTA5_20, placeOf.get(r.GEOID_PLACE_20));
  // 2. Gazetteer points, and the place with the largest share of each ZCTA.
  const gaz = new Map(pipeTable(unzipText(FILES.gazZcta)).map(r => [r.GEOID, r])), gazPlaces = pipeTable(unzipText(FILES.gazPlace)), place = new Map(gazPlaces.map(r => [r.GEOID, r]));
  const counties = await loadLayer(input(FILES.county), ['GEOID', 'NAMELSAD', 'INTPTLAT', 'INTPTLON'], () => true);
  const core = new Map(METROS.map(m => [m.id, counties.filter(c => m.core.includes(c.attrs.GEOID)).flatMap(c => c.parts)])), parts = new Map();
  for (const r of relPlace) {
    const id = metroOf.get(r.GEOID_ZCTA5_20);
    if (!id) continue;
    const g = place.get(r.GEOID_PLACE_20);
    // The 2026 Gazetteer name wins; the 2020 relationship name is the fallback for a place since renamed or gone. A CDP
    // counts only when its internal point lies in the core counties (a ZCTA on the line can reach into another's CDP).
    const cdp = g ? g.LSAD === '57' : / CDP$/.test(r.NAMELSAD_PLACE_20), inside = !cdp || (g && pointInRings([Number(g.INTPTLONG), Number(g.INTPTLAT)], core.get(id)));
    if (!inside) continue;
    if (!parts.has(r.GEOID_ZCTA5_20)) parts.set(r.GEOID_ZCTA5_20, []);
    parts.get(r.GEOID_ZCTA5_20).push({geoid: r.GEOID_PLACE_20, name: placeName(g ? g.NAME : r.NAMELSAD_PLACE_20), cdp, share: Number(r.AREALAND_PART) / Number(r.AREALAND_ZCTA5_20)});
  }
  const zctas = [];
  for (const zip of [...metroOf.keys()].sort()) {
    const g = gaz.get(zip), id = metroOf.get(zip);
    if (!g) throw new Error('ZCTA ' + zip + ' is not in the 2026 Gazetteer');
    const ps = (parts.get(zip) || []).sort((a, b) => b.share - a.share || (a.geoid < b.geoid ? -1 : 1)), top = ps[0] && ps[0].share >= 0.05 ? ps[0] : null, cdp = !top || top.cdp ? null : ps.find(p => p.cdp && p.share >= 0.25);
    zctas.push({zip, metro_id: id, lat: r5(Number(g.INTPTLAT)), lng: r5(Number(g.INTPTLONG)), city: top ? top.name : null, neighborhood: id === 'nyc' ? BOROUGH[county.get(zip).geoid] : cdp ? cdp.name : null, land_sqmi: Number(Number(g.ALAND_SQMI).toFixed(3))});
  }
  log('ZIPs: ' + METROS.map(m => m.id + ' ' + zctas.filter(z => z.metro_id === m.id).length).join(', '));

  // 3. One base map per metro: the frame in detail, and the ground around it.
  const geo = {}, {ground, dissolve} = GROUND.make({clipRings, clipLine, ringArea, thinRing}), withBox = f => ({...f, bb: bboxOf(f.parts)});
  const around = {states: dissolve(await loadLayer(input(FILES.states), ['STUSPS'], r => !/^(AK|HI|PR|VI|GU|AS|MP)$/.test(r.STUSPS))), countries: await loadLayer(input(FILES.countries), ['ADM0_A3'], r => /^(CAN|MEX)$/.test(r.ADM0_A3)),
    lakes: await loadLayer(input(FILES.lakes), ['name'], (r, x0, y0) => x0 < -50 && y0 > 10), towns: await loadLayer(input(FILES.towns), ['name', 'pop_max', 'adm0_a3'], (r, x, y) => x < -50 && y > 10)};
  const rows = name => AROUND.rowsOf(input(FILES.around(name))), interstates = (await loadLayer(input(FILES.primary), ['FULLNAME', 'RTTYP'], r => r.RTTYP === 'I')).map(r => ({...routeRef(r.attrs, 'SR-'), freeway: 1, state: '', parts: r.parts})).filter(r => r.ref);
  around.roads = [...interstates, ...rows('roads').filter(r => r[1] !== 'interstate').map(([state, kind, ref, freeway, parts]) => ({kind, ref, freeway, state, parts}))].map(withBox);
  around.abroad = rows('abroad').map(([, type, , parts]) => ({major: type !== 'Secondary Highway', parts}));
  around.water = id => rows('water-' + id);
  // A town's name stands at its center, where a search for it looks (data/places.json), not at the middle of its area: Mesa's is six miles away.
  const centers = new Map();
  for (const p of JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'places.json'), 'utf8')).places) if (p.kind === 'city') { const k = p.state + '|' + p.name; centers.set(k, [...(centers.get(k) || []), p]); }
  const near = t => (centers.get(t.state + '|' + t.name) || []).find(p => Math.hypot(p.lat - t.lat, (p.lng - t.lng) * 0.8) < 0.2);
  around.places = AROUND.townsOf(gazPlaces, pipeTable(unzipText(FILES.cousubs)), new Map(rows('people'))).map(t => { const c = near(t); return c ? {...t, lat: c.lat, lng: c.lng} : t; });
  log('ground: ' + around.states.length + ' outlines, ' + around.roads.length + ' roads, ' + around.places.length + ' towns');
  for (const m of METROS) {
    if (only && !only.includes(m.id)) continue;
    const la = m.id === 'la', D = la ? LA_COUNTY.detail : DETAIL, st = m.place.slice(0, 2);
    const city = (await loadLayer(input(FILES.place(st)), ['GEOID'], r => r.GEOID === m.place)).flatMap(c => c.parts);
    const b = bboxOf(la ? core.get('la').filter(r => r.every(([, y]) => y > LA_COUNTY.mainland_min_lat)) : city), box = [r5(b[0] - m.pad), r5(b[1] - m.pad), r5(b[2] + m.pad), r5(b[3] + m.pad)];
    const near = counties.filter(c => boxesMeet(bboxOf(c.parts), box) && polygonLayer(c.parts, box, D.land, 0).length).sort((a, b) => (a.attrs.GEOID < b.attrs.GEOID ? -1 : 1));
    const waters = [], roads = [], land = [], states = [...new Set(near.map(c => c.attrs.GEOID.slice(0, 2)))].sort();
    for (const c of near) {
      const mine = await loadLayer(input(FILES.water(c.attrs.GEOID)), ['HYDROID', 'FULLNAME', 'MTFCC'], (r, ...bb) => boxesMeet(bb, box));
      waters.push(...mine);
      // A county reaches miles out to sea or into a Great Lake; its land ends at the shore.
      const sea = mine.filter(w => w.parts.some(r => Math.abs(ringArea(r)) > OPEN_WATER)).flatMap(w => w.parts.map(r => [...r].reverse()));
      land.push({name: c.attrs.NAMELSAD, rings: polygonLayer(sea.length ? AROUND.join([...c.parts, ...sea]) : c.parts, box, D.land, sea.length ? D.min_water : 0)});
    }
    for (const s of states) roads.push(...await loadLayer(input(FILES.roads(s)), ['LINEARID', 'FULLNAME', 'RTTYP', 'MTFCC'], (r, ...bb) => boxesMeet(bb, box)));
    if (m.id === 'san-diego') land.push({name: null, rings: [southOfBorder(core.get('san-diego'), box)]});
    const inBox = ({lat, lng}) => lng >= box[0] && lng <= box[2] && lat >= box[1] && lat <= box[3];
    const places = around.places.filter(t => inBox(t) && !(m.id === 'nyc' && t.geoid === m.place)).map(t => ({name: t.name, kind: t.cdp ? 'cdp' : 'city', rank: t.cdp || (t.township && t.people < 50000) ? 2 : 1, lat: t.lat, lng: t.lng, people: t.people || 0}));   // New York City is labelled by borough
    if (m.id === 'nyc') for (const [g, name] of Object.entries(BOROUGH)) { const c = counties.find(x => x.attrs.GEOID === g).attrs; places.push({name, kind: 'borough', rank: 1, lat: r5(Number(c.INTPTLAT)), lng: r5(Number(c.INTPTLON)), people: 1e7}); }
    const wide = ground(m.id, box, around), lap = [box[0] - 0.0015, box[1] - 0.0015, box[2] + 0.0015, box[3] + 0.0015];   // water laps over the frame's edge, or a hairline of land shows there
    geo[m.id] = {schema: 'visitwise.geo.v2', slice: m.id, source: 'census-tiger-2026', bbox: wide.bbox, detail: box, background: 'water', layers: {
      water: [...wide.water, ...waters.sort((a, b) => (a.attrs.HYDROID < b.attrs.HYDROID ? -1 : 1)).map(w => ({name: w.attrs.FULLNAME || null, kind: waterKind(w.attrs.MTFCC), rings: polygonLayer(w.parts, lap, D.water, D.min_water)})).filter(f => f.rings.length)],
      land: [...wide.land, ...land], zcta: [], roads: [...buildRoads(roads, box, D.roads, st === '06' ? 'CA-' : 'SR-'), ...wide.roads],
      places: [...places, ...wide.places].sort((a, b) => a.rank - b.rank || b.people - a.people || (a.name < b.name ? -1 : 1)).map(({people, ...p}) => p)}};
  }
  return {zctas, geo, used};
}

// TIGER has no land south of the Mexican border. So that the San Diego map does not show it as sea, the strip between
// the county's southern line and the frame is drawn as unnamed land, from the coast east.
function southOfBorder(parts, box) {
  const ring = parts.flat().filter(([x, y]) => y < 32.72 && x > -117.1255 && x < box[2] + 0.2);
  const low = new Map();
  for (const [x, y] of ring) { const k = Math.round(x * 50); if (!low.has(k) || y < low.get(k)[1]) low.set(k, [x, y]); }
  const line = [...low].sort((a, b) => a[0] - b[0]).map(([, p]) => [r5(Math.min(p[0], box[2])), r5(p[1])]);
  return [...line, [box[2], line[line.length - 1][1]], [box[2], box[1]], [line[0][0], box[1]], line[0]];
}

// The frame of a city as its committed map has it.
const frameOf = id => JSON.parse(/"detail":(\[[^\]]*\])/.exec(fs.readFileSync(path.join(APP_DIR, OUT_REL.geoDir, id + '.js'), 'utf8'))[1]);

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
function routeRef(r, prefix) {
  const n = r.FULLNAME.replace(/\s+/g, ' ').trim();
  let m;
  if (r.RTTYP === 'I' && (m = /^I- ?(\d+[A-Z]?)\b/.exec(n))) return {kind: 'interstate', ref: 'I-' + m[1]};
  if (r.RTTYP === 'U' && (m = /^(?:[NSEW] )?US (?:Hwy|Rte) (\d+[A-Z]?)\b/.exec(n))) return {kind: 'us', ref: 'US-' + m[1]};
  if (r.RTTYP === 'S' && (m = /^(?:[NSEW] )?State (?:Rte|Hwy|Rd|Loop|Spur) (?:M ?)?(\d+[A-Za-z]?)\b/.exec(n))) return {kind: 'state', ref: prefix + m[1].toUpperCase()};
  return null;
}

function buildRoads(recs, box, tol, prefix) {
  const key = ([x, y]) => x + ',' + y;
  const routes = [];
  for (const r of recs) { const ref = routeRef(r.attrs, prefix); if (ref) routes.push({r, ...ref, names: new Map()}); }
  const at = new Map(), named = [];
  routes.forEach((rt, i) => { for (const part of rt.r.parts) for (const p of part) { const k = key(p); if (!at.has(k)) at.set(k, new Set()); at.get(k).add(i); } });
  for (const r of recs) {
    if (r.attrs.RTTYP !== 'M' || !r.attrs.FULLNAME) continue;
    const pts = r.parts.flat();
    if (pts.length < 3) continue;
    const hits = new Map();
    for (const p of pts) for (const i of at.get(key(p)) || []) hits.set(i, (hits.get(i) || 0) + 1);
    const name = r.attrs.FULLNAME.replace(/\s+/g, ' ').replace(/^[NSEW] /, '').trim();
    let numbered = 0;
    for (const [i, n] of hits) if (n >= 0.5 * pts.length) { routes[i].names.set(name, (routes[i].names.get(name) || 0) + n); numbered++; }
    // A toll road, parkway or drive with a name and no number (FDR Dr, Hardy Toll Rd): drawn without a shield.
    if (!numbered && r.attrs.MTFCC === 'S1100') named.push({name, r});
  }
  const groups = new Map();
  for (const rt of routes) {
    const names = [...rt.names].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const name = names.length ? names[0][0] : null;
    const cls = rt.r.attrs.MTFCC === 'S1100' ? 'freeway' : 'highway';
    const k = [rt.kind, rt.ref, name || '', cls].join('|');
    if (!groups.has(k)) groups.set(k, {name, ref: rt.ref, kind: rt.kind, class: cls, lines: []});
    for (const part of rt.r.parts) for (const run of clipLine(part, box)) {
      const s = roundPts(simplifyLine(run, tol));
      if (s.length >= 2) groups.get(k).lines.push(s);
    }
  }
  for (const {name, r} of named) {
    if (!groups.has('road|' + name)) groups.set('road|' + name, {name, ref: null, kind: 'road', class: 'freeway', lines: []});
    for (const part of r.parts) for (const run of clipLine(part, box)) { const s = roundPts(simplifyLine(run, tol)); if (s.length >= 2) groups.get('road|' + name).lines.push(s); }
  }
  const order = {interstate: 0, us: 1, state: 2, road: 3};
  const num = ref => (ref ? parseInt(ref.replace(/^\D+/, ''), 10) : 0);
  return [...groups.values()].filter(g => g.lines.length)
    .map(g => ({...g, lines: dedupeLines(g.lines).sort((a, b) => cmpPt(a[0], b[0]) || a.length - b.length)}))
    .sort((a, b) => order[a.kind] - order[b.kind] || num(a.ref) - num(b.ref) || ((a.ref || '') < (b.ref || '') ? -1 : (a.ref || '') > (b.ref || '') ? 1 : 0) ||
      (a.class < b.class ? -1 : a.class > b.class ? 1 : 0) || ((a.name || '') < (b.name || '') ? -1 : 1));
}
const dedupeLines = lines => { const seen = new Set(); return lines.filter(l => { const k = JSON.stringify(l); return seen.has(k) ? false : (seen.add(k), true); }); };
const cmpPt = (a, b) => a[0] - b[0] || a[1] - b[1];

// ---- output ----------------------------------------------------------------------------------------------

function geoModuleText(mod) {
  const line = v => JSON.stringify(v);
  const layer = (name, items) => `"${name}":[\n` + items.map(line).join(',\n') + '\n]';
  const L = mod.layers;
  const head = {schema: mod.schema, slice: mod.slice, source: mod.source, bbox: mod.bbox, detail: mod.detail, background: mod.background};
  return '// Generated by tools/build-geo.cjs from U.S. Census Bureau TIGER/Line(R) 2026 shapefiles and the 2026\n' +
    '// Gazetteer. Do not edit. Coordinates are [lng, lat] (NAD83), rounded to 5 decimals and simplified.\n' +
    '// `detail` is the city\'s frame; what lies around it, out to `bbox`, is coarser; Mexico, Canada and distant lakes and towns are Natural Earth\'s.\n' +
    '// Draw order: fill the frame with water, then land, water, zcta, roads, places. See data/NOTICE-census.md.\n' +
    'export default {' + line(head).slice(1, -1) + ',"layers":{\n' +
    [layer('water', L.water), layer('land', L.land), layer('zcta', L.zcta), layer('roads', L.roads), layer('places', L.places)].join(',\n') +
    '\n}};\n';
}

function outputs(result) {
  const {zctas, geo} = result, head = {schema: 'visitwise.zcta.v2', source: 'census-gazetteer-2026', rule: 'more than half of the ZCTA\'s land in the metro\'s core counties, or at least 5% of it in the city (2020 relationship files)',
    metros: METROS.map(m => ({id: m.id, core_counties: m.core, place_geoid: m.place}))};
  const files = {[OUT_REL.zcta]: JSON.stringify(head).slice(0, -1) + ',\n"zctas":[\n' + zctas.map(z => JSON.stringify(z)).join(',\n') + '\n]}\n'};
  for (const [id, mod] of Object.entries(geo)) files[`${OUT_REL.geoDir}/${id}.js`] = geoModuleText(mod);
  return files;
}

async function main() {
  const args = process.argv.slice(2), opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }, log = m => process.stdout.write(m + '\n');
  if (!opt('--census')) { process.stderr.write('usage: build-geo.cjs --census <raw/census> [--metros <ids>] [--check | --record]\n'); process.exit(2); }
  const result = await build(path.resolve(opt('--census')), {only: opt('--metros') && opt('--metros').split(','), record: args.includes('--record'), log}), files = outputs(result), failures = [];
  for (const [id, mod] of Object.entries(result.geo)) {
    const L = mod.layers, bytes = Buffer.byteLength(files[`${OUT_REL.geoDir}/${id}.js`]);
    log(`${id.padEnd(13)}${(bytes / 1024).toFixed(0)} KB  water ${L.water.length}, land ${L.land.length}, roads ${L.roads.length}, places ${L.places.length}`);
    if (bytes >= SIZE_LIMIT) failures.push(`${id}.js is ${(bytes / 1024).toFixed(0)} KB (limit ${SIZE_LIMIT / 1024} KB)`);
  }
  if (args.includes('--check')) {
    for (const [rel, text] of Object.entries(files)) if (!fs.existsSync(path.join(APP_DIR, rel)) || fs.readFileSync(path.join(APP_DIR, rel), 'utf8') !== text) failures.push(rel + ' differs from a fresh build');
    if (!failures.length) log('check: ' + Object.keys(files).length + ' files are what a fresh build gives');
  } else if (!failures.length) {
    for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(APP_DIR, rel)), {recursive: true}); fs.writeFileSync(path.join(APP_DIR, rel), text); }
    if (args.includes('--record')) fs.writeFileSync(RECORD, JSON.stringify({note: 'SHA-256 of every file tools/build-geo.cjs reads, relative to <raw>/census (URLs in data/PROVENANCE.md).', files: Object.fromEntries(Object.entries(result.used).sort((a, b) => (a[0] < b[0] ? -1 : 1)))}, null, 1) + '\n');
  }
  if (failures.length) { process.stderr.write('FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
}

if (require.main === module) main().catch(e => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
module.exports = {openZip, readDbf, readShp, loadLayer, pipeTable, sha256File, simplifyLine, simplifyRing, clipRings, clipLine, polygonLayer, roundPts, ringArea, build, pointInRings, routeRef, frameOf};

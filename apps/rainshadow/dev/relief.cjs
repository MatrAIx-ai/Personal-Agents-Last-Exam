'use strict';
// Builds the topographic basemaps of Rainshadow's two fictional regions: an elevation model made up on the shapes
// of dev/geography.cjs (fractal noise for the hills, ridges for the high country, the lake basin, the river valley,
// the pass, the coast), coloured by height and shaded from the north-west, as a topographic map is. The water is
// flat and deepens away from the shore. Roads, rivers and names are not part of the picture: the pages draw them
// over it. Everything is computed here; nothing is taken from a map or from elevation data.
//   require('./relief.cjs').png(key)  a PNG of the region at 900x600 (1.5 pixels to a map unit)
//   require('./relief.cjs').height(key, x, y)  the made-up height at a point of the map, in metres
const zlib = require('node:zlib');
const G = require('./geography.cjs');

const W = 900, H = 600, S = W / 600;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- noise: gradient noise (Perlin's improved noise, in two dimensions) and fractal sums of it ----------------------
const PERMS = new Map();
function perm(seed) {
  if (PERMS.has(seed)) return PERMS.get(seed);
  const p = Array.from({ length: 256 }, (_, i) => i); let r = (seed * 2654435761 + 1013904223) >>> 0;
  for (let i = 255; i > 0; i--) { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; const j = r % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  const t = new Uint8Array(512); for (let i = 0; i < 512; i++) t[i] = p[i & 255];
  PERMS.set(seed, t); return t;
}
const GX = [1, -1, 1, -1, 1, -1, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1, -1];
function noise(x, y, seed) {
  const P = perm(seed), ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, X = ix & 255, Y = iy & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (h, dx, dy) => { h &= 7; const k = h < 4 ? 0.7071 : 1; return (GX[h] * dx + GY[h] * dy) * k; };
  const aa = P[P[X] + Y], ba = P[P[X + 1] + Y], ab = P[P[X] + Y + 1], bb = P[P[X + 1] + Y + 1];
  const x1 = g(aa, fx, fy) + (g(ba, fx - 1, fy) - g(aa, fx, fy)) * u, x2 = g(ab, fx, fy - 1) + (g(bb, fx - 1, fy - 1) - g(ab, fx, fy - 1)) * u;
  return (x1 + (x2 - x1) * v) * 1.5;
}
function fbm(x, y, seed, octaves = 5) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) { sum += amp * noise(x * f + o * 7.31, y * f - o * 3.17, seed + o); norm += amp; amp *= 0.5; f *= 2.01; }
  return sum / norm;
}
// Ridged noise: sharp crests where the noise crosses zero, each octave weighted by the one before, as mountain
// ranges are drawn.
function ridged(x, y, seed, octaves = 6) {
  let sum = 0, amp = 1, norm = 0, f = 1, w = 1;
  for (let o = 0; o < octaves; o++) {
    let r = 1 - Math.abs(noise(x * f + o * 5.1, y * f + o * 2.3, seed + o)); r *= r; r *= w; w = clamp(r * 1.8, 0, 1);
    sum += amp * r; norm += amp; amp *= 0.5; f *= 2.03;
  }
  return sum / norm;
}
// The same, on coordinates bent by another noise, so the crests and valleys wander as real ones do.
const warped = (fn, x, y, seed, k = 0.9, octaves) => fn(x + k * fbm(x + 3.7, y + 1.9, seed + 50, 3), y + k * fbm(x - 2.3, y + 6.1, seed + 60, 3), seed, octaves);

// ---- rasters: polygon masks, line seeds, distance transforms -----------------------------------------------------
function fillMask(d) {
  const m = new Uint8Array(W * H), edges = [];
  for (const line of G.polylines(d)) for (let i = 1; i < line.length; i++) edges.push([line[i - 1][0] * S, line[i - 1][1] * S, line[i][0] * S, line[i][1] * S]);
  for (let py = 0; py < H; py++) {
    const y = py + 0.5, xs = [];
    for (const [x0, y0, x1, y1] of edges) if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let px = Math.max(0, Math.ceil(xs[k] - 0.5)); px < Math.min(W, Math.ceil(xs[k + 1] - 0.5)); px++) m[py * W + px] = 1;
  }
  return m;
}
function lineSeeds(paths) {
  const m = new Uint8Array(W * H);
  for (const d of paths) for (const line of G.polylines(d, 48)) for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * S * 2) + 1;
    for (let k = 0; k <= n; k++) {
      const px = Math.round((x0 + (x1 - x0) * k / n) * S), py = Math.round((y0 + (y1 - y0) * k / n) * S);
      if (px >= 0 && px < W && py >= 0 && py < H) m[py * W + px] = 1;
    }
  }
  return m;
}
// Distance from each pixel to the nearest set pixel, in map units (a two-pass chamfer transform).
function distance(seed) {
  const D = new Float32Array(W * H), R2 = Math.SQRT2, BIG = 1e9;
  for (let i = 0; i < W * H; i++) D[i] = seed[i] ? 0 : BIG;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = D[i];
    if (x > 0) v = Math.min(v, D[i - 1] + 1);
    if (y > 0) { v = Math.min(v, D[i - W] + 1); if (x > 0) v = Math.min(v, D[i - W - 1] + R2); if (x < W - 1) v = Math.min(v, D[i - W + 1] + R2); }
    D[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = D[i];
    if (x < W - 1) v = Math.min(v, D[i + 1] + 1);
    if (y < H - 1) { v = Math.min(v, D[i + W] + 1); if (x < W - 1) v = Math.min(v, D[i + W + 1] + R2); if (x > 0) v = Math.min(v, D[i + W - 1] + R2); }
    D[i] = v;
  }
  for (let i = 0; i < W * H; i++) D[i] /= S;
  return D;
}
const invert = m => m.map(v => v ? 0 : 1);
// Signed distance to a polygon's edge: positive inside, negative outside, in map units.
function signed(mask) { const inside = distance(invert(mask)), outside = distance(mask); return inside.map((v, i) => mask[i] ? v : -outside[i]); }

// ---- the two regions' elevation and colour ------------------------------------------------------------------------
function quillmere() {
  const lake = fillMask(G.WREN_LAKE), dLake = distance(lake), dRiver = distance(lineSeeds([G.QUILL_RIVER])), dPass = distance(lineSeeds([G.ROUTE_9]));
  const z = new Float32Array(W * H), water = new Float32Array(W * H).fill(-1);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, x = (px + 0.5) / S, y = (py + 0.5) / S;
    if (lake[i]) { z[i] = 2350; water[i] = 0; continue; }
    const high = smooth(350, 450, x + 26 * fbm(x / 70, y / 70, 5, 3));
    let e = 2390 + 300 * smooth(170, 390, x) + 700 * high;
    const floor = Math.exp(-((dRiver[i] / 30) ** 2));
    e += (1 - 0.75 * floor) * ((90 + 50 * (1 - high)) * fbm(x / 70, y / 70, 11, 4) + 120 * (1 - high) * warped(ridged, x / 66, y / 66, 17, 0.35, 3));
    e += 1080 * high * warped(ridged, x / 78, y / 78, 23, 0.35, 5);
    for (const [qx, qy] of G.Q_PEAKS) e += 260 * high * Math.exp(-((x - qx) ** 2 + (y - qy) ** 2) / (2 * 14 ** 2));
    e -= 240 * Math.exp(-((dRiver[i] / 26) ** 2)) * (1 - 0.4 * high);
    e -= 640 * high * Math.exp(-((dPass[i] / 26) ** 2));
    // The valley floor rises gently from the lake; nothing on land lies below the lake.
    e = Math.max(e, 2362 + 0.55 * Math.max(0, x - 160) + 8 * fbm(x / 20, y / 20, 13, 3));
    const shore = smooth(0, 16, dLake[i]);
    z[i] = 2350 + 6 + (e - 2356) * shore;
  }
  return { z, water };
}
function saltgrass() {
  const sea = fillMask(G.OCEAN), sd = signed(invert(sea)), heights = signed(fillMask(G.S_ZONES['z-tamsin']));
  const z = new Float32Array(W * H), water = new Float32Array(W * H).fill(-1);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, x = (px + 0.5) / S, y = (py + 0.5) / S, d = sd[i];
    if (d <= 0) { z[i] = 0; water[i] = clamp(0.45 * smooth(0, 30, -d) + 0.55 * smooth(30, 150, -d + 20 * fbm(x / 50, y / 50, 3, 3)), 0, 1); continue; }
    const coast = 1 - Math.exp(-d / 30), inland = smooth(262, 350, x + 30 * fbm(x / 60, y / 60, 9, 3));
    const hm = smooth(-80, 40, heights[i] + 40 * fbm(x / 52, y / 52, 7, 4));
    let e = 330 * coast * (1 - 0.7 * inland) + 70 * inland;
    e += ((150 * (1 - inland) + 60 * inland) * warped(ridged, x / 64, y / 64, 41, 0.35, 3) + 60 * fbm(x / 80, y / 80, 43, 3)) * smooth(0, 16, d) - 30;
    e += 380 * hm + 860 * hm * warped(ridged, x / 62, y / 62, 53, 0.35, 5);
    for (const [qx, qy] of G.S_PEAKS) e += 160 * hm * Math.exp(-((x - qx) ** 2 + (y - qy) ** 2) / (2 * 12 ** 2));
    z[i] = 2 + Math.max(0, e) * smooth(0, 5, d);
  }
  return { z, water };
}

const PALETTE = {
  quillmere: [[2340, [214, 225, 196]], [2550, [221, 228, 200]], [2800, [230, 226, 203]], [3150, [224, 211, 186]], [3500, [210, 198, 178]], [3850, [214, 208, 198]], [4250, [238, 237, 233]]],
  saltgrass: [[0, [232, 236, 218]], [60, [226, 233, 207]], [250, [214, 226, 194]], [520, [221, 222, 196]], [820, [218, 208, 182]], [1150, [208, 197, 176]], [1500, [232, 228, 220]]],
};
const FOREST = { quillmere: [[2450, 0], [2650, 1], [3300, 1], [3450, 0]], saltgrass: [[60, 0], [220, 1], [800, 1], [1000, 0]] };
const ramp = (stops, e) => {
  if (e <= stops[0][0]) return stops[0][1];
  for (let k = 1; k < stops.length; k++) if (e <= stops[k][0]) { const [e0, c0] = stops[k - 1], [e1, c1] = stops[k], t = (e - e0) / (e1 - e0); return Array.isArray(c0) ? c0.map((c, j) => c + (c1[j] - c) * t) : c0 + (c1 - c0) * t; }
  return stops[stops.length - 1][1];
};

// A box blur, twice over, so the shading shows the land's shape and not the pixel steps of the distance fields.
function blur(src, r) {
  let a = Float32Array.from(src), b = new Float32Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < W) { t += a[y * W + xx]; n++; } } b[y * W + x] = t / n; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < H) { t += b[yy * W + x]; n++; } } a[y * W + x] = t / n; }
  }
  return a;
}
const cache = new Map();
function build(key) {
  if (cache.has(key)) return cache.get(key);
  const region = key === 'quillmere' ? quillmere() : saltgrass(), { water } = region, z = blur(region.z, 2);
  // The lake's depth: deeper away from its shore.
  if (key === 'quillmere') { const shore = distance(invert(fillMask(G.WREN_LAKE))); for (let i = 0; i < W * H; i++) if (water[i] >= 0) water[i] = clamp(shore[i] / 40, 0, 1); }
  const towns = Object.values(G.PLACES).filter(([k]) => k === key);
  const rgb = Buffer.alloc(W * H * 3), cell = 1000 / G.KM / S, Z = 2.8;
  const LIGHTS = [[315, 0.62], [270, 0.2], [0, 0.18]].map(([az, w]) => { const a = az * Math.PI / 180, alt = 42 * Math.PI / 180; return [Math.sin(a) * Math.cos(alt), -Math.cos(a) * Math.cos(alt), Math.sin(alt), w]; });
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, x = (px + 0.5) / S, y = (py + 0.5) / S;
    let r, g, b;
    if (water[i] >= 0) {
      const t = water[i], shallow = key === 'quillmere' ? [176, 211, 236] : [182, 214, 238], deep = key === 'quillmere' ? [140, 186, 222] : [150, 192, 228];
      [r, g, b] = shallow.map((c, j) => c + (deep[j] - c) * t);
    } else {
      const zz = (dx, dy) => z[clamp(py + dy, 0, H - 1) * W + clamp(px + dx, 0, W - 1)];
      const dzdx = ((zz(1, -1) + 2 * zz(1, 0) + zz(1, 1)) - (zz(-1, -1) + 2 * zz(-1, 0) + zz(-1, 1))) / (8 * cell);
      const dzdy = ((zz(-1, 1) + 2 * zz(0, 1) + zz(1, 1)) - (zz(-1, -1) + 2 * zz(0, -1) + zz(1, -1))) / (8 * cell);
      const nx = -dzdx * Z, ny = -dzdy * Z, nl = Math.hypot(nx, ny, 1);
      let shade = 0;
      for (const [lx, ly, lz, w] of LIGHTS) shade += w * Math.max(0, (nx * lx + ny * ly + lz) / nl) / lz;
      const e = z[i];
      let c = ramp(PALETTE[key], e);
      const f = ramp(FOREST[key], e) * smooth(0.05, 0.32, fbm(x / 26, y / 26, 97, 4));
      c = c.map((v, j) => v + ([184, 207, 170][j] - v) * 0.62 * f);
      for (const [, , tx, ty] of towns) {
        const u = smooth(13, 6, Math.hypot(x - tx, y - ty) + 5 * fbm(x / 6, y / 6, 131, 2));
        if (u > 0) c = c.map((v, j) => v + ([233, 226, 222][j] - v) * 0.85 * u);
      }
      const k = clamp(0.5 + 0.5 * shade, 0.36, 1.08);
      [r, g, b] = c.map(v => v * k + (k > 1 ? (255 - v) * (k - 1) * 0.5 : 0));
    }
    rgb[i * 3] = clamp(Math.round(r), 0, 255); rgb[i * 3 + 1] = clamp(Math.round(g), 0, 255); rgb[i * 3 + 2] = clamp(Math.round(b), 0, 255);
  }
  const out = { z, rgb };
  cache.set(key, out);
  return out;
}

// ---- PNG -------------------------------------------------------------------------------------------------------------
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const t = Buffer.from(type, 'ascii'), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, crc]); };
function encode(rgb, w, h) {
  const stride = w * 3, raw = Buffer.alloc((stride + 1) * h);
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  for (let y = 0; y < h; y++) {
    const row = rgb.subarray(y * stride, (y + 1) * stride), prev = y ? rgb.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    let best = null, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const line = Buffer.alloc(stride); let sum = 0;
      for (let x = 0; x < stride; x++) {
        const a = x >= 3 ? row[x - 3] : 0, b = prev[x], c = x >= 3 ? prev[x - 3] : 0;
        const v = (row[x] - [0, a, b, (a + b) >> 1, paeth(a, b, c)][f]) & 255;
        line[x] = v; sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) { bestSum = sum; best = [f, line]; }
    }
    raw[y * (stride + 1)] = best[0]; best[1].copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9, memLevel: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const png = key => encode(build(key).rgb, W, H);
const height = (key, x, y) => build(key).z[clamp(Math.round(y * S), 0, H - 1) * W + clamp(Math.round(x * S), 0, W - 1)];
module.exports = { png, height, W, H };

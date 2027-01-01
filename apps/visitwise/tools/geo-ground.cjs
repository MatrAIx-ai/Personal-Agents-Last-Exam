'use strict';
// The ground around a city's base map (tools/build-geo.cjs): land, lakes, highways and large towns for several degrees on
// each side, coarse, so that a map zoomed out or drawn in a tall narrow panel never runs out. The city's own frame keeps
// its detail and is drawn on top.
//
//   - Land: the 48 states of the Census cartographic boundary file (1:500,000, clipped to the shoreline), joined into one
//     outline by dropping every border two states share; Canada and Mexico from Natural Earth (1:10,000,000), pushed out by
//     about a kilometer, because their borders do not fit the Census line exactly.
//   - Lakes: Natural Earth, outside the frame; the Great Lakes are already cut out of the land.
//   - Highways: TIGER/Line primary roads outside the frame: Interstates everywhere, other numbered freeways near the city.
//     The two carriageways become one line. A road is cut into pieces of two degrees, each with its shield.
//   - Towns: Natural Earth populated places.
// The farther from the frame, the coarser: shapes are simplified with a tolerance that grows with the distance.
const HALF = 6;                                                 // degrees of latitude from the frame's middle to the edge; longitude so that it is as wide as high
const CELL = 2, SAME = 0.006;
const GREAT = /^Lake (Superior|Michigan|Huron|Erie|Ontario)$|Saint Clair/;
const cosOf = lat => Math.cos(lat * Math.PI / 180);

function make(G, routeRef) {
  const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  function area(box) { const [x, y] = mid(box), w = HALF / cosOf(y); return [x - w, y - HALF, x + w, y + HALF].map(v => Math.round(v * 1000) / 1000); }
  const away = (box, [x, y]) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]) * cosOf(y), Math.max(box[1] - y, 0, y - box[3]));
  const tolOf = r => Math.min(0.0012 + 0.003 * r, 0.012);
  const snap = (box, p) => { const k = away(box, p) < 1 ? 1e4 : 1e3; return [Math.round(p[0] * k) / k, Math.round(p[1] * k) / k]; };

  // Douglas-Peucker with a tolerance that depends on where the point is.
  function simplify(pts, tol) {
    const keep = new Uint8Array(pts.length), stack = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = 1;
    while (stack.length) {
      const [a, b] = stack.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len2 = dx * dx + dy * dy;
      let best = -1, most = 1;
      for (let i = a + 1; i < b; i++) {
        const px = pts[i][0] - ax, py = pts[i][1] - ay, t = len2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0, d = Math.hypot(px - t * dx, py - t * dy) / tol[i];
        if (d > most) { most = d; best = i; }
      }
      if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  function ringsIn(parts, big, box) {
    const out = [];
    for (const ring of parts) {
      const c = G.clipRing(ring, big);
      if (!c || c.length < 5) continue;
      const open = c.slice(0, -1), far = open.reduce((m, p, i) => { const d = Math.hypot(p[0] - open[0][0], p[1] - open[0][1]); return d > m.d ? {d, i} : m; }, {d: -1, i: 0}).i, tol = open.map(p => tolOf(away(box, p)));
      const s = [...simplify(open.slice(0, far + 1), tol.slice(0, far + 1)), ...simplify([...open.slice(far), open[0]], [...tol.slice(far), tol[0]]).slice(1)].map(p => snap(box, p)).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
      if (s.length >= 4 && Math.abs(G.ringArea(s)) > (5 * Math.min(...tol)) ** 2) out.push(s);
    }
    return out;
  }
  // One outline of all states: an edge two states share runs once each way, and both go.
  function dissolve(states) {
    const key = p => p[0].toFixed(6) + ',' + p[1].toFixed(6), edges = new Map();
    for (const s of states) for (const ring of s.parts) for (let i = 0; i + 1 < ring.length; i++) {
      const a = key(ring[i]), b = key(ring[i + 1]);
      if (a === b) continue;
      if (!edges.delete(b + '|' + a)) edges.set(a + '|' + b, [ring[i], ring[i + 1]]);
    }
    const from = new Map();
    for (const [p, q] of edges.values()) { const k = key(p); if (!from.has(k)) from.set(k, []); from.get(k).push(q); }
    const rings = [];
    for (const [p] of edges.values()) {
      const start = key(p);
      let list = from.get(start);
      if (!list || !list.length) continue;
      const ring = [p];
      for (let k = start; (list = from.get(k)) && list.length;) { const q = list.pop(); ring.push(q); k = key(q); if (k === start) break; }
      if (key(ring[ring.length - 1]) === start && ring.length > 3) rings.push(ring);
    }
    return rings;
  }
  // Each corner moved outward by d degrees (shapefile rings run clockwise outside, counterclockwise around a hole).
  function grow(ring, d) {
    const n = ring.length - 1, out = [];
    for (let i = 0; i < n; i++) { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; out.push([ring[i][0] - dy / l * d, ring[i][1] + dx / l * d]); }
    return [...out, out[0]];
  }

  // Rectangles that tile the area outside the frame, none larger than CELL.
  function tiles(big, box) {
    const out = [];
    for (let x = big[0]; x < big[2]; x += CELL) for (let y = big[1]; y < big[3]; y += CELL) {
      const c = [x, y, Math.min(x + CELL, big[2]), Math.min(y + CELL, big[3])];
      if (c[2] <= box[0] || c[0] >= box[2] || c[3] <= box[1] || c[1] >= box[3]) { out.push(c); continue; }
      const m = [Math.max(c[0], box[0]), Math.max(c[1], box[1]), Math.min(c[2], box[2]), Math.min(c[3], box[3])];
      for (const r of [[c[0], c[1], m[0], c[3]], [m[2], c[1], c[2], c[3]], [m[0], c[1], m[2], m[1]], [m[0], m[3], m[2], c[3]]]) if (r[2] - r[0] > 1e-9 && r[3] - r[1] > 1e-9) out.push(r);
    }
    return out;
  }
  function roadsIn(recs, big, box) {
    const out = new Map(), seen = new Map(), rects = tiles(big, box).map((r, i) => ({r, i}));
    for (const r of recs) {
      const ref = routeRef(r.attrs, 'SR-');
      if (!ref || ref.kind === 'state' || r.bb[2] < big[0] || r.bb[0] > big[2] || r.bb[3] < big[1] || r.bb[1] > big[3]) continue;
      if (!seen.has(ref.ref)) seen.set(ref.ref, new Set());
      const marks = [], cells = seen.get(ref.ref), cell = ([x, y]) => Math.round(x / SAME) + ',' + Math.round(y / SAME);
      for (const {r: t, i} of rects) {
        if (r.bb[2] < t[0] || r.bb[0] > t[2] || r.bb[3] < t[1] || r.bb[1] > t[3]) continue;
        if (ref.kind !== 'interstate' && away(box, mid(t)) > 1.5) continue;
        for (const part of r.parts) for (const run of G.clipLine(part, t)) {
          // Points not yet near a kept line of this road; the second carriageway has none.
          const dense = [];
          for (let k = 0; k < run.length; k++) { if (k) { const [a, b] = [run[k - 1], run[k]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / SAME); for (let j = 1; j < n; j++) dense.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } dense.push(run[k]); }
          // A piece reaches two points into what is there already, so that pieces join.
          const fresh = dense.map(p => !cells.has(cell(p))), runs = [];
          for (let k = 0; k < dense.length; k++) { if (!fresh[k]) continue; let e = k; while (e + 1 < dense.length && fresh[e + 1]) e++; runs.push(dense.slice(Math.max(0, k - 3), e + 4)); k = e; }
          marks.push(...dense);
          for (const line of runs) {
            if (line.length < 2) continue;
            const s = simplify(line, line.map(p => 1.3 * tolOf(away(box, p)))).map(p => snap(box, p)).filter((p, k, all) => !k || p[0] !== all[k - 1][0] || p[1] !== all[k - 1][1]);
            if (s.length < 2) continue;
            const id = ref.kind + '|' + ref.ref + '|' + String(i).padStart(4, '0');
            if (!out.has(id)) out.set(id, {name: null, ref: ref.ref, kind: ref.kind, class: 'freeway', lines: []});
            out.get(id).lines.push(s);
          }
        }
      }
      for (const p of marks) { const x = Math.round(p[0] / SAME), y = Math.round(p[1] / SAME); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cells.add((x + a) + ',' + (y + b)); }
    }
    const long = g => g.lines.reduce((n, l) => n + l.slice(1).reduce((m, p, i) => m + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), 0);
    return [...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, g]) => (long(g) < 0.35 ? {...g, ref: null} : g)).filter(g => long(g) > (g.kind === 'interstate' ? 0.03 : 0.1));
  }

  function ground(box, {states, countries, lakes, towns, primary}) {
    const big = area(box), inBig = p => p[0] > big[0] && p[0] < big[2] && p[1] > big[1] && p[1] < big[3];
    const land = [{name: null, rings: ringsIn(states, big, box)}];
    for (const c of countries) { const rings = ringsIn(c.parts.map(r => grow(r, 0.012)), big, box); if (rings.length) land.push({name: null, rings}); }
    const water = [];
    for (const l of lakes) {
      if (GREAT.test(l.attrs.name || '')) continue;
      const rings = ringsIn(l.parts, big, box).filter(r => r.every(p => away(box, p) > 0));
      if (rings.length) water.push({name: l.attrs.name || null, kind: 'lake', rings});
    }
    const places = towns.filter(t => inBig(t.point) && away(box, t.point) > 0.02 && t.attrs.pop_max >= (away(box, t.point) < 1 ? 50000 : 90000)).map(t => ({name: t.attrs.name, kind: 'city', rank: t.attrs.pop_max >= 900000 ? 1 : 2, lat: Math.round(t.point[1] * 1e4) / 1e4, lng: Math.round(t.point[0] * 1e4) / 1e4, pop: t.attrs.pop_max}))
      .sort((a, b) => a.rank - b.rank || b.pop - a.pop || (a.name < b.name ? -1 : 1)).map(({pop, ...p}) => p);
    return {bbox: big, land, water, roads: roadsIn(primary, big, box), places};
  }
  return {ground, dissolve};
}
module.exports = {make};

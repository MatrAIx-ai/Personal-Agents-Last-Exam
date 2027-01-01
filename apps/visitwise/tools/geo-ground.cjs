'use strict';
// The ground around a city's base map (tools/build-geo.cjs): land, water, highways and towns for several degrees on each
// side, so that a map zoomed out or drawn in a tall narrow panel never runs out. The city's own frame keeps its detail and is
// drawn on top.
//
//   - Land: the 48 states of the Census cartographic boundary file (1:500,000, clipped to the shoreline), joined into one
//     outline by dropping every border two states share; Canada and Mexico from Natural Earth (1:10,000,000), pushed out by
//     about a kilometer, because their borders do not fit the Census line exactly.
//   - Over the ring (tools/geo-around.cjs), which is as far as a first view of a results map reaches, the frame goes on across
//     county and state lines: rivers, bays and lakes from TIGER area water, US and state highways, towns from the Gazetteer.
//     A state highway goes on the farther the longer it is, so that no line shows where the ring ends.
//   - Beyond it: US highways to between two and three degrees, Interstates everywhere, Natural Earth lakes and large towns.
//   - Mexico and Canada: the main roads of Natural Earth; TIGER has none there.
// The two carriageways of a road become one line, and a stretch two numbers share is drawn once. A road is cut into pieces of
// one or two degrees, each with its shield. The farther from the frame, the coarser: shapes are simplified with a tolerance
// that grows with the distance.
const {ringOf} = require('./geo-around.cjs');
const HALF = 6;                                                 // degrees of latitude from the frame's middle to the edge; longitude so that it is as wide as high
const CELL = 2, SAME = 0.006, SHARED = 0.03, STATE_REACH = 1.2;
const GREAT = /^Lake (Superior|Michigan|Huron|Erie|Ontario)$|Saint Clair/;
const cosOf = lat => Math.cos(lat * Math.PI / 180);

function make(G) {
  const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  function area(box) { const [x, y] = mid(box), w = HALF / cosOf(y); return [x - w, y - HALF, x + w, y + HALF].map(v => Math.round(v * 1000) / 1000); }
  const away = (box, [x, y]) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]) * cosOf(y), Math.max(box[1] - y, 0, y - box[3]));
  const tolOf = r => Math.min(0.0005 + 0.0025 * r, 0.012);
  const snap = (box, p) => { const k = away(box, p) < 0.5 ? 1e4 : 1e3; return [Math.round(p[0] * k) / k, Math.round(p[1] * k) / k]; };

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
    for (const c of G.clipRings(parts, big)) {
      const tol = new Map(c.map(p => [p, 1.6 * tolOf(away(box, p))])), thin = G.thinRing(c, pts => simplify(pts, pts.map(p => tol.get(p))), big);
      if (!thin) continue;
      const s = thin.map(p => snap(box, p)).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
      if (s.length >= 4 && Math.abs(G.ringArea(s)) > (6 * Math.min(...tol.values())) ** 2) out.push(s);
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

  // What lies outside the frame, in rectangles: of one degree where the ring is, of two beyond it, counted from the frame.
  function tiles(big, box, ring) {
    const cuts = (lo, a, b, hi, r0, r1) => { const out = [a, b]; for (let v = a; v > lo;) out.unshift(v = Math.max(lo, v - (v > r0 ? CELL / 2 : CELL))); for (let v = b; v < hi;) out.push(v = Math.min(hi, v + (v < r1 ? CELL / 2 : CELL))); return out; };
    const xs = cuts(big[0], box[0], box[2], big[2], ring[0], ring[2]), ys = cuts(big[1], box[1], box[3], big[3], ring[1], ring[3]), out = [];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) if (xs[i] !== box[0] || ys[j] !== box[1]) out.push([xs[i], ys[j], xs[i + 1], ys[j + 1]]);
    return out;
  }
  const length = lines => lines.reduce((n, l) => n + l.slice(1).reduce((m, p, i) => m + Math.hypot((p[0] - l[i][0]) * cosOf(p[1]), p[1] - l[i][1]), 0), 0);
  const dense = (run, step) => { const out = []; for (let k = 0; k < run.length; k++) { if (k) { const a = run[k - 1], b = run[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let j = 1; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } out.push(run[k]); } return out; };
  const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  // Runs of consecutive points that pass, each with the line around it for `pad` degrees more, so that pieces join.
  function runsOf(pts, ok, pad) {
    const out = [];
    for (let k = 0; k < pts.length; k++) {
      if (!ok[k]) continue;
      let e = k, a = k;
      while (e + 1 < pts.length && ok[e + 1]) e++;
      const next = e;
      for (let d = 0; a > 0 && d < pad; a--) d += apart(pts[a], pts[a - 1]);
      for (let d = 0; e + 1 < pts.length && d < pad; e++) d += apart(pts[e], pts[e + 1]);
      out.push(pts.slice(a, e + 1)); k = next;
    }
    return out;
  }

  // The pieces of a route end to end, the longest line first; where several go on from a point, the straightest.
  function chains(parts) {
    const key = p => p[0] + ',' + p[1], at = new Map(), used = new Set(), out = [];
    parts = [...new Map(parts.map(p => [JSON.stringify(key(p[0]) < key(p[p.length - 1]) ? p : [...p].reverse()), p])).values()];
    parts.forEach((p, i) => { for (const k of new Set([key(p[0]), key(p[p.length - 1])])) { if (!at.has(k)) at.set(k, []); at.get(k).push(i); } });
    const extend = line => {
      for (;;) {
        const z = line[line.length - 1], y = line[line.length - 2], k = key(z);
        let best = null;
        for (const i of at.get(k)) {
          if (used.has(i)) continue;
          const q = key(parts[i][0]) === k ? parts[i] : [...parts[i]].reverse(), u = [z[0] - y[0], z[1] - y[1]], v = [q[1][0] - z[0], q[1][1] - z[1]], turn = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
          if (!best || turn > best.turn) best = {i, q, turn};
        }
        if (!best || best.turn < 0) return line;
        used.add(best.i); line.push(...best.q.slice(1));
      }
    };
    parts.forEach((p, i) => { if (!used.has(i)) { used.add(i); out.push(extend(extend([...p]).reverse())); } });
    return out.map(l => ({l, d: length([l])})).sort((a, b) => b.d - a.d).map(x => x.l);
  }

  // recs: {kind, ref, freeway, state, parts, bb}.
  function roadsIn(recs, big, box, ring) {
    const out = new Map(), rects = tiles(big, box, ring).map((r, i) => ({r, i})), routes = new Map(), order = {interstate: 0, us: 1, state: 2}, side = (ring[3] - box[3]), wide = (ring[2] - box[2]) * cosOf(box[1]);
    for (const r of recs) {
      if (r.bb[2] < big[0] || r.bb[0] > big[2] || r.bb[3] < big[1] || r.bb[1] > big[3]) continue;
      if (r.kind === 'state' && (r.bb[2] < ring[0] - 0.3 || r.bb[0] > ring[2] + 0.3 || r.bb[3] < ring[1] - 0.3 || r.bb[1] > ring[3] + 0.3)) continue;
      const k = order[r.kind] + r.ref + '|' + (r.kind === 'state' ? r.state : '');
      if (!routes.has(k)) routes.set(k, []);
      routes.get(k).push(r);
    }
    const taken = new Set(), cell = ([x, y], size = SAME) => Math.round(x / size) + ',' + Math.round(y / size);
    const mark = (set, pts, size = SAME) => { for (const p of pts) { const x = Math.round(p[0] / size), y = Math.round(p[1] / size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) set.add((x + a) + ',' + (y + b)); } };
    for (const [, list] of [...routes].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const {kind, ref} = list[0], own = new Set(), fast = new Set(), lines = [];
      for (const r of list) if (r.freeway) for (const p of r.parts) mark(fast, dense(p, SAME));
      // One line of the two carriageways, without the stretches a road drawn before has; cut where a freeway begins or ends.
      for (const part of chains(list.flatMap(r => r.parts))) {
        const marks = [];
        for (const run of G.clipLine(part, big)) {
          const pts = dense(run, SAME), other = pts.map(p => taken.has(cell(p, SAME / 2))), fresh = pts.map(p => !own.has(cell(p)));
          for (let k = 0; k < pts.length; k++) if (other[k]) { let e = k, d = 0; while (e + 1 < pts.length && other[e + 1]) { d += apart(pts[e], pts[e + 1]); e++; } if (d > SHARED) for (let j = k; j <= e; j++) fresh[j] = false; k = e; }
          for (const l of runsOf(pts, fresh, 3 * SAME)) for (let k = 0; k + 1 < l.length;) { const freeway = fast.has(cell(l[k])); let e = k + 1; while (e + 1 < l.length && fast.has(cell(l[e])) === freeway) e++; lines.push({freeway: freeway ? 1 : 0, l: l.slice(k, e + 1)}); k = e; }
          marks.push(...pts);
        }
        mark(own, marks);
      }
      // How far it goes: a state highway by its length, a US highway to between two and three degrees.
      const long = length(lines.map(x => x.l)), spread = [...ref].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7) / 97;
      const far = kind === 'interstate' ? () => true : kind === 'us' ? p => away(box, p) < 2 + spread : p => Math.hypot(Math.max(box[0] - p[0], 0, p[0] - box[2]) * cosOf(p[1]) / wide, Math.max(box[1] - p[1], 0, p[1] - box[3]) / side) < Math.min(0.25 + STATE_REACH * long, 1 + 0.15 * spread);
      for (const {freeway, l} of lines) for (const run of runsOf(l, l.map(far), 0)) if (length([run]) > 0.01) {
        mark(taken, run, SAME / 2);
        for (const {r: t, i} of rects) for (const piece of G.clipLine(run, t)) {
          const s = simplify(piece, piece.map(p => 1.5 * tolOf(away(box, p)))).map(p => snap(box, p)).filter((p, k, all) => !k || p[0] !== all[k - 1][0] || p[1] !== all[k - 1][1]);
          if (s.length < 2) continue;
          const id = order[kind] + '|' + ref + '|' + list[0].state + '|' + freeway + '|' + String(i).padStart(4, '0');
          if (!out.has(id)) out.set(id, {name: null, ref, kind, class: freeway ? 'freeway' : 'highway', lines: []});
          out.get(id).lines.push(s);
        }
      }
    }
    return [...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, g]) => ({g, d: length(g.lines)})).map(({g, d}) => (d < (g.kind === 'state' ? 0.5 : 0.3) ? {...g, ref: null} : g));
  }
  function ground(id, box, {states, countries, lakes, towns, roads, abroad, water: waterOf, places: named}) {
    const big = area(box), ring = ringOf(id, box), within = (b, p) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3];
    const land = [{name: null, rings: ringsIn(states, big, box)}];
    for (const c of countries) { const rings = ringsIn(c.parts.map(r => grow(r, 0.012)), big, box); if (rings.length) land.push({name: null, rings}); }
    // Water: the ring's, in four strips around the frame that lap over each other, and the large lakes beyond.
    const water = [], all = waterOf(id), LAP = 0.0015, hole = [box[0] + LAP, box[1] + LAP, box[2] - LAP, box[3] - LAP], rings = [];
    for (const strip of [[big[0], hole[3], big[2], big[3]], [big[0], big[1], big[2], hole[1]], [big[0], box[1], hole[0], box[3]], [hole[2], box[1], big[2], box[3]]]) rings.push(...ringsIn(all, strip, box));
    if (rings.length) water.push({name: null, kind: 'water', rings});
    for (const l of lakes) {
      if (GREAT.test(l.attrs.name || '')) continue;
      const rings = ringsIn(l.parts.filter(r => !r.some(p => within(ring, p))), big, box);
      if (rings.length) water.push({name: l.attrs.name || null, kind: 'lake', rings});
    }
    // Towns: in the ring the smaller ones too, the nearer the smaller.
    const row = (name, people, [lng, lat], rank) => ({name, kind: 'city', rank, lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4, people}), rank = t => (t.people < 15000 ? 3 : t.cdp || (t.township && t.people < 50000) ? 2 : 1);
    const places = [...named.filter(t => within(ring, [t.lng, t.lat]) && away(box, [t.lng, t.lat]) > 0 && t.people >= 8000 + 24000 * away(box, [t.lng, t.lat])).map(t => row(t.name, t.people, [t.lng, t.lat], rank(t))),
      ...towns.filter(t => within(big, t.point) && (t.attrs.adm0_a3 !== 'USA' || (away(box, t.point) > 0.02 && !within(ring, t.point))) && t.attrs.pop_max >= (away(box, t.point) < 1 ? 50000 : 90000)).map(t => row(t.attrs.name, t.attrs.pop_max, t.point, t.attrs.pop_max >= 900000 ? 1 : 2))];
    return {bbox: big, land, water, roads: [...roadsIn(roads, big, box, ring), ...abroadIn(abroad, big, box)], places};
  }
  // Roads of Mexico and Canada, as Natural Earth has them, one piece a road; no numbers.
  function abroadIn(list, big, box) {
    return list.map(r => ({name: null, ref: null, kind: 'us', class: r.major ? 'freeway' : 'highway', lines: r.parts.flatMap(p => G.clipLine(p, big)).map(l => simplify(l, l.map(p => tolOf(away(box, p)))).map(p => snap(box, p)))})).filter(r => r.lines.length);
  }
  return {ground, dissolve};
}
module.exports = {make};

// Maps drawn on <canvas> (the Host's content policy allows no SVG): the national hazards map of the home page,
// an office's regional hazards map and the locator map of a point forecast on USGS topographic tiles.
// Outlines come from gui/assets/map (arrays of [code, name, rings], each ring a flat [lon, lat, ...] list);
// they are loaded once per document, after the page is shown, and the map paints when they arrive.
import {h, canvas} from '/src/ui.js';

const loaded = new Map();
export function outlines(name) {
  if (!loaded.has(name)) loaded.set(name, fetch(`/assets/map/${name}.json`).then(r => (r.ok ? r.json() : [])).catch(() => []));
  return loaded.get(name);
}

// A Path2D of an outline in projected coordinates, and its projected bounding box.
function pathOf(rings, project) {
  const p = new Path2D(), box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y] = project(ring[i], ring[i + 1]);
      if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
      if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y;
    }
    p.closePath();
  }
  return {path: p, box};
}

// Albers equal-area conic for the lower 48 states (standard parallels 29.5° and 45.5°), as national maps use.
const R = Math.PI / 180, P1 = 29.5 * R, P2 = 45.5 * R, P0 = 23 * R, L0 = -96 * R;
const N = (Math.sin(P1) + Math.sin(P2)) / 2, C = Math.cos(P1) ** 2 + 2 * N * Math.sin(P1), RHO0 = Math.sqrt(C - 2 * N * Math.sin(P0)) / N;
function albers(lon, lat) {
  const rho = Math.sqrt(C - 2 * N * Math.sin(lat * R)) / N, t = N * (lon * R - L0);
  return [rho * Math.sin(t), -(RHO0 - rho * Math.cos(t))];
}

// Fits a projected box into a w × h canvas with a margin; returns the transform and its inverse for clicks.
function fit(box, w, hh, margin = 8) {
  const s = Math.min((w - 2 * margin) / (box[2] - box[0]), (hh - 2 * margin) / (box[3] - box[1]));
  const ox = (w - s * (box[2] - box[0])) / 2 - s * box[0], oy = (hh - s * (box[3] - box[1])) / 2 - s * box[1];
  return {s, ox, oy};
}

// Shapes of hazard areas by UGC (public zones, counties and marine zones), built once per projection. Each outline row is
// [code, name, rings, office]; the office (CWA/WFO) tells which forecast office's warning area a zone belongs to.
async function shapes(project, key) {
  const [states, zones, counties, marine] = await Promise.all([outlines('states'), outlines('zones'), outlines('counties'), outlines('marine')]);
  const cache = shapes.cache || (shapes.cache = new Map());
  if (!cache.has(key)) {
    const make = list => list.map(([code, name, rings, cwa]) => ({code, name, cwa: cwa || null, ...pathOf(rings, project)}));
    cache.set(key, {states: make(states), zones: make(zones), counties: make(counties), marine: make(marine)});
  }
  return cache.get(key);
}
const WATER = '#e8f8fb', WATER_LINE = '#9ccfdc';
// ---- The national hazards map (www.weather.gov home): zones and counties coloured by the product with the highest
// priority, the state lines over them, and the time of the snapshot. Areas of the account's own alerts are links. ----
export function hazardsMap({areas, created, onPick, label}) {
  let data = null, view = null;
  const color = new Map(areas.map(a => [a.ugc, a])), picks = new Set(areas.filter(a => a.from === 'account').map(a => a.ugc));
  const c = canvas('hazards-map', label, (g, w, hh) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, w, hh);
    if (!data) { g.fillStyle = '#555'; g.font = '13px Arial'; g.textAlign = 'center'; g.fillText('Loading map…', w / 2, hh / 2); return; }
    const box = data.states.reduce((b, s) => [Math.min(b[0], s.box[0]), Math.min(b[1], s.box[1]), Math.max(b[2], s.box[2]), Math.max(b[3], s.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    view = fit(box, w, hh - 10, 10);
    const k = devicePixelRatio || 1;
    g.setTransform(k * view.s, 0, 0, k * view.s, k * view.ox, k * (view.oy + 10));
    const px = 1 / view.s;
    for (const z of data.marine) { const a = color.get(z.code); g.fillStyle = a ? a.color : WATER; g.fill(z.path); }
    g.strokeStyle = WATER_LINE; g.lineWidth = 0.4 * px; for (const z of data.marine) g.stroke(z.path);
    g.fillStyle = '#fff'; for (const s of data.states) g.fill(s.path);
    for (const list of [data.counties, data.zones]) for (const z of list) { const a = color.get(z.code); if (a) { g.fillStyle = a.color; g.fill(z.path); } }
    g.strokeStyle = '#a9a9a9'; g.lineWidth = 0.4 * px; for (const z of data.zones) g.stroke(z.path);
    g.strokeStyle = '#4d4d4d'; g.lineWidth = 0.9 * px; for (const s of data.states) g.stroke(s.path);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#000'; g.font = '12px "Courier New", monospace'; g.textAlign = 'center'; g.fillText(created, w / 2, 18);
  }, {tabindex: '0'});
  const hit = e => {
    if (!data || !view) return null;
    const r = c.getBoundingClientRect(), k = devicePixelRatio || 1, g = c.getContext('2d');
    g.setTransform(k * view.s, 0, 0, k * view.s, k * view.ox, k * (view.oy + 10));
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    const found = [...data.counties, ...data.zones, ...data.marine].find(z => color.has(z.code) && g.isPointInPath(z.path, x, y));
    g.setTransform(k, 0, 0, k, 0, 0);
    return found ? {zone: found, area: color.get(found.code)} : null;
  };
  c.addEventListener('mousemove', e => { const f = hit(e); c.title = f ? `${f.zone.name}: ${f.area.name}` : ''; c.classList.toggle('pick', !!(f && picks.has(f.zone.code))); });
  c.addEventListener('click', e => { const f = hit(e); if (f && picks.has(f.zone.code)) onPick(f); });
  shapes(albers, 'albers').then(d => { data = d; c.repaint(); });
  return c;
}

// ---- An office's hazards map (www.weather.gov/sto): the office's warning area (every public and marine zone whose
// office is `office`), coloured as on the national map, its neighbours around it, the area's edge drawn bold and the
// forecast point marked. Equirectangular, scaled by the cosine of the latitude. `onReady` gets the hazard areas
// inside the warning area once the outlines are loaded (for the legend). ----
export function regionMap({place, office, areas, label, onReady, places = [], onPick = null}) {
  const k0 = Math.cos(place.latitude * R), project = (lon, lat) => [lon * k0, -lat], color = new Map(areas.map(a => [a.ugc, a]));
  let data = null, view0 = null, mine = [], spots = [];
  const c = canvas('region-map', label, (g, w, hh) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, w, hh);
    if (!data || !view0) return;
    const v = fit(view0, w, hh, 4), k = devicePixelRatio || 1, px = 1 / v.s;
    const inView = z => z.box[2] > view0[0] && z.box[0] < view0[2] && z.box[3] > view0[1] && z.box[1] < view0[3];
    g.setTransform(k * v.s, 0, 0, k * v.s, k * v.ox, k * v.oy);
    const fillOf = z => { const a = color.get(z.code); return a ? a.color : z.water ? WATER : '#fff'; };
    for (const z of data.marine) if (inView(z)) { g.fillStyle = fillOf(z); g.fill(z.path); }
    g.fillStyle = '#fff'; for (const s of data.states) if (inView(s)) g.fill(s.path);
    for (const list of [data.counties, data.zones]) for (const z of list) if (inView(z) && color.has(z.code)) { g.fillStyle = fillOf(z); g.fill(z.path); }
    // The warning area's edge: its zones stroked wide in black, then filled again, so only the outer edge stays.
    g.strokeStyle = '#000'; g.lineWidth = 3 * px; g.lineJoin = 'round'; for (const z of mine) g.stroke(z.path);
    for (const z of mine) { g.fillStyle = fillOf(z); g.fill(z.path); }
    g.strokeStyle = WATER_LINE; g.lineWidth = 0.6 * px; for (const z of data.marine) if (inView(z)) g.stroke(z.path);
    g.strokeStyle = '#999'; g.lineWidth = 0.6 * px; for (const z of data.zones) if (inView(z)) g.stroke(z.path);
    g.strokeStyle = '#333'; g.lineWidth = 1 * px; for (const s of data.states) if (inView(s)) g.stroke(s.path);
    g.setTransform(k, 0, 0, k, 0, 0);
    // The forecast points Gustline has in the view, each named and clickable, as weather.gov names its cities.
    spots = [];
    const pts = places.length ? [place, ...places.filter(x => x.place_id !== place.place_id)] : [place], seen = new Set(), boxes = [];
    for (const p of pts) {
      const [x, y] = project(p.longitude, p.latitude), X = v.ox + v.s * x, Y = v.oy + v.s * y;
      if (X < 0 || X > w || Y < 0 || Y > hh) continue;
      spots.push({p, X, Y});
      g.fillStyle = '#000'; g.beginPath(); g.arc(X, Y, 3, 0, 2 * Math.PI); g.fill();
      if (seen.has(p.name)) continue;
      g.font = 'bold 10px Arial'; const tw = g.measureText(p.name).width;
      // A label goes right, left, below or above its point, wherever it overlaps no earlier label.
      const spot = [[X + 5, Y - 4], [X - 5 - tw, Y - 4], [X - tw / 2, Y + 13], [X - tw / 2, Y - 8]].find(([lx, ly]) => lx >= 1 && lx + tw <= w - 1 && !boxes.some(b => lx < b[2] && lx + tw > b[0] && ly - 10 < b[3] && ly > b[1]));
      if (!spot) continue;
      seen.add(p.name); boxes.push([spot[0], spot[1] - 10, spot[0] + tw, spot[1]]);
      g.textAlign = 'left'; g.fillText(p.name, spot[0], spot[1]);
    }
  });
  if (onPick) {
    c.classList.add('pick');
    c.addEventListener('click', e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const best = spots.map(t => ({...t, d: Math.hypot(t.X - x, t.Y - y)})).sort((a, b) => a.d - b.d)[0]; if (best && best.d < 25) onPick(best.p); });
  }
  shapes(project, 'region:' + place.place_id).then(d => {
    data = d;
    for (const z of d.marine) z.water = true;
    mine = [...d.zones, ...d.marine].filter(z => z.cwa === office);
    const box = (mine.length ? mine : d.zones.filter(z => z.box[0] <= project(place.longitude, place.latitude)[0] && z.box[2] >= project(place.longitude, place.latitude)[0])).reduce((b, z) => [Math.min(b[0], z.box[0]), Math.min(b[1], z.box[1]), Math.max(b[2], z.box[2]), Math.max(b[3], z.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    const padX = (box[2] - box[0]) * 0.08, padY = (box[3] - box[1]) * 0.08;
    view0 = [box[0] - padX, box[1] - padY, box[2] + padX, box[3] + padY];
    const codes = new Set([...mine.map(z => z.code), ...d.counties.filter(z => z.cwa === office).map(z => z.code)]);
    if (onReady) onReady(areas.filter(a => codes.has(a.ugc)));
    c.repaint();
  });
  return c;
}

// ---- The locator map of a point forecast: USGS topographic tiles (gui/assets/tiles/{z}/{x}/{y}.jpg, collected for
// zoom 7–11 around the places), the forecast zone's outline and the forecast point; + and − change the zoom. ----
const tiles = new Map();
function tile(z, x, y, repaint) {
  const key = `${z}/${x}/${y}`;
  if (!tiles.has(key)) {
    const img = new Image();
    img.onload = () => { img.ok = true; repaint(); };
    img.onerror = () => { img.failed = true; };
    img.src = `/assets/tiles/${key}.jpg`;
    tiles.set(key, img);
  }
  return tiles.get(key);
}
const merc = (lon, lat, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * R); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };

export function locatorMap({place, zoneUgc, label}) {
  let z = 10, zone = null;
  const c = canvas('locator-map', label, (g, w, hh) => {
    const [cx, cy] = merc(place.longitude, place.latitude, z), x0 = cx - w / 2, y0 = cy - hh / 2;
    g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, w, hh);
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + hh) / 256); ty++) {
      const img = tile(z, tx, ty, () => c.repaint());
      if (img.ok) g.drawImage(img, tx * 256 - x0, ty * 256 - y0, 256, 256);
    }
    if (zone) {
      g.beginPath();
      for (const ring of zone[2]) { for (let i = 0; i < ring.length; i += 2) { const [x, y] = merc(ring[i], ring[i + 1], z); if (i === 0) g.moveTo(x - x0, y - y0); else g.lineTo(x - x0, y - y0); } g.closePath(); }
      g.strokeStyle = 'rgba(0,0,170,.85)'; g.lineWidth = 2; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
    }
    g.fillStyle = 'rgba(32,200,32,.55)'; g.strokeStyle = '#0a6b0a'; g.lineWidth = 2;
    g.fillRect(w / 2 - 8, hh / 2 - 8, 16, 16); g.strokeRect(w / 2 - 8, hh / 2 - 8, 16, 16);
  });
  outlines('zones').then(list => { zone = list.find(x => x[0] === zoneUgc) || null; c.repaint(); });
  const zoomTo = d => { z = Math.min(11, Math.max(7, z + d)); plus.disabled = z === 11; minus.disabled = z === 7; c.repaint(); };
  const plus = h('button', {type: 'button', class: 'map-zoom', 'aria-label': 'Zoom in', title: 'Zoom in', onclick: () => zoomTo(1)}, '+');
  const minus = h('button', {type: 'button', class: 'map-zoom', 'aria-label': 'Zoom out', title: 'Zoom out', onclick: () => zoomTo(-1)}, '−');
  return h('div', {class: 'locator'}, c, h('div', {class: 'map-controls'}, plus, minus),
    h('div', {class: 'map-footer'}, h('span', {}, h('i', {class: 'legend-area', 'aria-hidden': 'true'}), 'Forecast Area'), h('span', {}, h('i', {class: 'legend-zone', 'aria-hidden': 'true'}), 'Forecast Zone'),
      h('span', {class: 'credit'}, 'Base map: USGS The National Map')));
}

// ---- A small map of a forecast zone in its state (the point forecast's Additional Resources) ----
export function zoneMiniMap({place, zoneUgc, label}) {
  const k0 = Math.cos(place.latitude * R), project = (lon, lat) => [lon * k0, -lat];
  let state = null, zone = null;
  const c = canvas('zone-mini', label, (g, w, hh) => {
    g.fillStyle = '#e8f8fb'; g.fillRect(0, 0, w, hh);
    if (!state) return;
    const v = fit(state.box, w, hh, 4), k = devicePixelRatio || 1, px = 1 / v.s;
    g.setTransform(k * v.s, 0, 0, k * v.s, k * v.ox, k * v.oy);
    g.fillStyle = '#fff'; g.fill(state.path); g.strokeStyle = '#555'; g.lineWidth = px; g.stroke(state.path);
    if (zone) { g.fillStyle = '#2e8b57'; g.fill(zone.path); }
    g.setTransform(k, 0, 0, k, 0, 0);
    const [x, y] = project(place.longitude, place.latitude);
    g.fillStyle = '#000'; g.beginPath(); g.arc(v.ox + v.s * x, v.oy + v.s * y, 2.5, 0, 2 * Math.PI); g.fill();
  });
  Promise.all([outlines('states'), outlines('zones')]).then(([states, zones]) => {
    const st = states.find(s => s[0] === String(zoneUgc || '').slice(0, 2)), z = zones.find(x => x[0] === zoneUgc);
    if (st) state = pathOf(st[2], project);
    if (z) zone = pathOf(z[2], project);
    c.repaint();
  });
  return c;
}

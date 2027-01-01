// The search map: streets and water from gui/web/map (US Census TIGER/Line, see scripts/build-map.py)
// drawn on a canvas, with price pins and clusters above it. It keeps no business state; the last view
// of each search is remembered only until the page reloads.
const UNIT = 12;                       // drawing coordinates are pixels at this zoom, measured from the city's centre
const MIN_ZOOM = 9.5, MAX_ZOOM = 17, STREETS_FROM = 12.7;
const COLORS = { land: '#f4f3ef', water: '#a5d8ec', park: '#cfe5c3', street: '#ffffff', long: '#ffffff', main: '#ffffff', mainEdge: '#d3d6dc', highway: '#9fb0cc', highwayEdge: '#7f93b5', outline: '#0b57d0' };
const views = new Map(), hiddenEdges = new Set();
const files = new Map();
const load = path => { if (!files.has(path)) files.set(path, fetch(path).then(r => { if (!r.ok) throw new Error('Map data did not load'); return r.json(); }).catch(e => { files.delete(path); throw e; })); return files.get(path); };

const worldX = (lng, z) => (lng + 180) / 360 * 256 * 2 ** z;
const worldY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };

function decode(lines, ox, oy, close) {
  const path = new Path2D();
  for (const line of lines) {
    let x = 0, y = 0;
    for (let i = 0; i < line.length; i += 2) {
      x += line[i]; y += line[i + 1];
      const px = worldX(x / 1e5, UNIT) - ox, py = worldY(y / 1e5, UNIT) - oy;
      if (i) path.lineTo(px, py); else path.moveTo(px, py);
    }
    if (close) path.closePath();
  }
  return path;
}

// places: [{ key, lat, lng }], one per building with published coordinates.
// makePin(place) and makeCluster(places) return the elements the page wants; the map only positions them.
// The section it returns has highlight(key), which marks the tag that holds a place.
export async function cityMap({ city, places, hoods, viewKey, makePin, makeCluster, badge, el, closest = 15, boundary = false }) {
  const data = await load('/map/' + city + '.json');
  const [west, south, east, north] = data.box, ox = worldX((west + east) / 2, UNIT), oy = worldY((south + north) / 2, UNIT);
  const layers = {
    water: data.water.map(rings => decode(rings, ox, oy, true)), parks: data.parks.map(rings => decode(rings, ox, oy, true)), highways: decode(data.highways, ox, oy), main: decode(data.main, ox, oy), long: decode(data.long, ox, oy), streets: null,
  };
  const outline = data.outline ? decode(data.outline, ox, oy, true) : null;
  const points = places.map(p => ({ p, x: worldX(p.lng, UNIT) - ox, y: worldY(p.lat, UNIT) - oy }));
  const labels = hoods.map(([name, [lat, lng]]) => ({ name: name.toUpperCase(), x: worldX(lng, UNIT) - ox, y: worldY(lat, UNIT) - oy }));
  const shields = data.shields.map(([kind, number, x, y]) => ({ kind, number, x: worldX(x / 1e5, UNIT) - ox, y: worldY(y / 1e5, UNIT) - oy }));

  const canvas = el('canvas', { class: 'map-canvas', 'aria-hidden': 'true' }), pins = el('div', { class: 'map-pins' });
  const control = (text, name, onclick) => el('button', { type: 'button', class: 'map-button', 'aria-label': name, title: name, onclick }, text);
  const zoomIn = control('+', 'Zoom in', () => zoomBy(1)), zoomOut = control('−', 'Zoom out', () => zoomBy(-1));
  let showEdge = boundary && !hiddenEdges.has(city);
  const edgeText = () => (showEdge ? 'Remove boundary' : 'Show boundary');
  const edge = el('button', { type: 'button', class: 'map-button text map-edge', onclick: () => { showEdge = !showEdge; if (showEdge) hiddenEdges.delete(city); else hiddenEdges.add(city); edge.textContent = edgeText(); draw(); } }, edgeText());
  const root = el('section', { class: 'map real', 'aria-label': 'Map of results', tabindex: '0' }, canvas, pins,
    badge ? el('div', { class: 'map-badge' }, badge) : null, boundary && outline ? edge : null,
    el('div', { class: 'map-controls' }, zoomIn, zoomOut, el('button', { type: 'button', class: 'map-button text', onclick: () => { view = null; draw(); } }, 'Show all')),
    el('div', { class: 'map-attrib' }, 'Streets and parks: US Census Bureau, TIGER/Line 2025'));

  let view = views.get(viewKey) || null, width = 0, height = 0, queued = false, hot = null;
  const limits = [worldX(west, UNIT) - ox, worldY(north, UNIT) - oy, worldX(east, UNIT) - ox, worldY(south, UNIT) - oy];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  function fit(list, most) {
    const xs = list.map(p => p.x), ys = list.map(p => p.y);
    if (!list.length) return { x: 0, y: 0, z: 10.5 };
    const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = Math.min((width - 110) / Math.max(b - a, 1e-6), (height - 110) / Math.max(d - c, 1e-6));
    return { x: (a + b) / 2, y: (c + d) / 2, z: clamp(UNIT + Math.log2(scale), MIN_ZOOM, most) };
  }
  function zoomBy(step, px = width / 2, py = height / 2) {
    if (!view) return;
    const z = clamp(view.z + step, MIN_ZOOM, MAX_ZOOM), before = 2 ** (view.z - UNIT), after = 2 ** (z - UNIT);
    view = { x: view.x + (px - width / 2) * (1 / before - 1 / after), y: view.y + (py - height / 2) * (1 / before - 1 / after), z };
    draw();
  }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (width && height) paint(); }); } }

  function paint() {
    if (!view) view = fit(points, closest);
    view.x = clamp(view.x, limits[0], limits[2]); view.y = clamp(view.y, limits[1], limits[3]);
    views.set(viewKey, view);
    zoomIn.disabled = view.z >= MAX_ZOOM; zoomOut.disabled = view.z <= MIN_ZOOM;
    if (view.z >= STREETS_FROM && !layers.streets) load('/map/' + city + '-streets.json').then(d => { if (!layers.streets) { layers.streets = decode(d.streets, ox, oy); draw(); } }).catch(() => {});
    const ratio = Math.min(2, window.devicePixelRatio || 1), k = 2 ** (view.z - UNIT), c = canvas.getContext('2d');
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = COLORS.land; c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(ratio * k, 0, 0, ratio * k, ratio * (width / 2 - view.x * k), ratio * (height / 2 - view.y * k));
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = COLORS.park; for (const p of layers.parks) c.fill(p, 'evenodd');
    c.fillStyle = COLORS.water; for (const w of layers.water) c.fill(w, 'evenodd');
    const line = (path, color, px) => { c.strokeStyle = color; c.lineWidth = px / k; c.stroke(path); };
    const grow = clamp((view.z - 10) / 5, 0, 1.4);
    if (layers.streets && view.z >= STREETS_FROM) { line(layers.streets, '#dcdee3', 1 + 4 * grow); line(layers.streets, COLORS.street, 0.4 + 3.6 * grow); }
    line(layers.long, view.z > 11.5 ? COLORS.mainEdge : '#e0e2e6', 1 + 4 * grow); if (view.z > 11.5) line(layers.long, COLORS.long, 0.2 + 3.8 * grow);
    line(layers.main, '#c3c8d2', 1.8 + 6 * grow); line(layers.main, COLORS.main, 0.8 + 5.4 * grow);
    line(layers.highways, COLORS.highwayEdge, 2.6 + 6 * grow); line(layers.highways, COLORS.highway, 1.6 + 5 * grow);
    if (showEdge && outline) line(outline, COLORS.outline, 2);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const at = p => [(p.x - view.x) * k + width / 2, (p.y - view.y) * k + height / 2], taken = [];
    const free = (x, y, w, h, gap) => x > -w && y > -h && x < width + w && y < height + h && !taken.some(t => Math.abs(t[0] - x) < (t[2] + w) / 2 + gap && Math.abs(t[1] - y) < (t[3] + h) / 2 + gap) && taken.push([x, y, w, h]);
    // Pins. Buildings whose price tags would overlap become one cluster; at the closest zoom they stack instead.
    const groups = [];
    for (const p of points) {
      const [x, y] = at(p);
      if (x < -40 || y < -20 || x > width + 40 || y > height + 20) continue;
      const near = groups.find(g => Math.abs(g.x - x) < 76 && Math.abs(g.y - y) < 26);
      if (near && view.z < MAX_ZOOM) near.list.push(p); else groups.push({ x, y: near ? y + 26 * groups.filter(g => Math.abs(g.x - x) < 76 && Math.abs(g.y - y) < 26).length : y, list: [p] });
    }
    for (const g of groups) taken.push([g.x, g.y, 70, 22]);   // labels keep clear of the pins
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 11px system-ui, -apple-system, sans-serif';
    for (const l of labels) {
      const [x, y] = at(l), w = c.measureText(l.name).width;
      if (!free(x, y, w, 12, 4)) continue;
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(l.name, x, y); c.fillStyle = '#5c6470'; c.fillText(l.name, x, y);
    }
    c.font = '700 9.5px system-ui, -apple-system, sans-serif';
    for (const s of shields) {
      if (s.kind === 's' && view.z < 11.5) continue;
      const [x, y] = at(s), w = c.measureText(s.number).width + 8;
      if (!free(x, y, w, 14, 22)) continue;
      c.beginPath(); c.roundRect(x - w / 2, y - 7, w, 14, s.kind === 's' ? 7 : 4);
      c.fillStyle = s.kind === 'i' ? '#4a6fb3' : '#fff'; c.fill(); c.lineWidth = 1; c.strokeStyle = s.kind === 'i' ? '#fff' : '#7c8594'; c.stroke();
      c.fillStyle = s.kind === 'i' ? '#fff' : '#4a4f57'; c.fillText(s.number, x, y + 0.5);
    }
    pins.replaceChildren(...groups.map(g => {
      const node = g.list.length === 1 ? makePin(g.list[0].p) : makeCluster(g.list.map(q => q.p), () => {
        const next = fit(g.list, MAX_ZOOM); view = { ...next, z: Math.max(next.z, Math.min(MAX_ZOOM, view.z + 1)) }; draw();
      });
      node.style.left = g.x + 'px'; node.style.top = g.y + 'px';
      node.keys = g.list.map(q => q.p.key); node.classList.toggle('hot', node.keys.includes(hot));
      return node;
    }));
  }
  root.highlight = key => { hot = key; for (const node of pins.children) node.classList.toggle('hot', hot !== null && node.keys.includes(hot)); };

  // Drag, wheel, double click and arrow keys.
  let drag = null, dragged = false;
  root.addEventListener('pointerdown', e => { if (e.button === 0 && view && !e.target.closest('.map-button')) { drag = { x: e.clientX, y: e.clientY, view }; dragged = false; } });
  root.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    if (!dragged) { dragged = true; root.setPointerCapture(e.pointerId); root.classList.add('dragging'); }
    const k = 2 ** (view.z - UNIT); view = { ...drag.view, x: drag.view.x - dx / k, y: drag.view.y - dy / k }; draw();
  });
  const stop = () => { drag = null; root.classList.remove('dragging'); };
  root.addEventListener('pointerup', stop); root.addEventListener('pointercancel', stop);
  root.addEventListener('dragstart', e => e.preventDefault());
  root.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  root.addEventListener('wheel', e => { e.preventDefault(); const r = root.getBoundingClientRect(); zoomBy(clamp(-e.deltaY / 240, -0.6, 0.6), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  root.addEventListener('dblclick', e => { if (e.target.closest('button, a')) return; const r = root.getBoundingClientRect(); zoomBy(1, e.clientX - r.left, e.clientY - r.top); });
  root.addEventListener('keydown', e => {
    if (e.target !== root || !view) return;
    const step = 80 / 2 ** (view.z - UNIT), move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (move) { e.preventDefault(); view = { ...view, x: view.x + move[0], y: view.y + move[1] }; draw(); }
    else if (e.key === '+' || e.key === '=') zoomBy(1); else if (e.key === '-') zoomBy(-1);
  });
  new ResizeObserver(() => { width = root.clientWidth; height = root.clientHeight; draw(); }).observe(root);
  return root;
}

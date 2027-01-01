// SVG map of a metro slice: base layers from the slice's geometry module (gui/src/geo/<slice>.js, Census TIGER/Line
// water, land, ZCTA outlines, primary roads with route shields and place labels), equirectangular at the map's own latitude,
// with numbered pins from a search result. Zoom with + and −, pan by dragging or with the arrow keys; Re-center returns to the
// first view. The other controls of the reference's map (your location, open in maps, shortcuts, terms) stand where it has them.
// Pins keep their size on screen at any zoom. Hovering a pin highlights its list card and the reverse.
// The first view is fitted once the map is in the page and has its size, before the router marks the page ready
// (mapsSettled): every pin is on it, clear of the map's edges and controls. Place names and route shields that would
// be cut by the edge, or would cover a pin, a control or a more important label, are hidden in that view.
import {h, s, icon, link, notHere} from './dom.js';
import {modal} from './dialog.js';
import {NOT_HERE} from './links.js';

// Each map draws at its own latitude, so a city keeps its shape in Phoenix (33° N) as in Chicago (42° N). createMap sets the
// factor before it projects anything; a map draws in one go, so two maps on a page never mix theirs.
let K = Math.cos(34 * Math.PI / 180);
const project = ([lng, lat]) => [lng * K * 1000, -lat * 1000];
const FONT = 'Figtree, Segoe UI, Helvetica Neue, Arial, sans-serif';
const geoCache = new Map();

// The maps drawn since the router last asked, each until its first view is fitted.
const unsettled = new Set();
// Resolves when every map drawn since the last call has its first view, or after `timeout` ms at most (a map that
// never gets a size, such as one in a hidden part of the page, does not hold the page back). null when there is none.
export function mapsSettled(timeout = 4000) {
  // A map that is not drawn (a phone shows the results without theirs) has no first view to wait for.
  const all = [...unsettled].filter(m => !m.el.isConnected || m.el.getClientRects().length).map(m => m.ready);
  unsettled.clear();
  if (!all.length) return null;
  return Promise.race([Promise.all(all.map(p => p.catch(() => null))), new Promise(resolve => setTimeout(resolve, timeout))]);
}
// Start loading a slice's geometry early (the router calls it at start, beside the first App calls).
export const preloadMap = slice => { loadGeo(slice); };

// The slice module, loaded once per page session. A missing module leaves the base map blank (pins still show).
function loadGeo(slice) {
  if (!geoCache.has(slice)) {
    geoCache.set(slice, import('./geo/' + slice + '.js').then(m => m.default || null).catch(() => null));
  }
  return geoCache.get(slice);
}

// A layer item may be a ring ([[lng, lat], …]), a polygon ([ring, …]), {rings} or {coordinates}.
function ringsOf(item) {
  if (!item) return [];
  if (Array.isArray(item.rings)) return item.rings;
  if (Array.isArray(item.coordinates)) return ringsOf(item.coordinates);
  if (Array.isArray(item) && Array.isArray(item[0]) && typeof item[0][0] === 'number') return [item];
  if (Array.isArray(item) && Array.isArray(item[0]) && Array.isArray(item[0][0]) && typeof item[0][0][0] === 'number') return item;
  if (Array.isArray(item)) return item.flatMap(ringsOf);
  return [];
}
const linesOf = item => (item && (item.lines || item.coordinates)) ? ringsOf(item.lines || item.coordinates) : ringsOf(item);
function pathData(rings, close) {
  let d = '';
  for (const ring of rings) {
    if (!ring || ring.length < 2) continue;
    ring.forEach((pt, i) => { const [x, y] = project(pt); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); });
    if (close) d += 'Z';
  }
  return d;
}

function shield(road, at, unit) {
  const ref = String(road.ref || '').replace(/^(I|US|CA|SR)[-\s]*/i, '');
  if (!ref) return null;
  const [x, y] = project(at), w = (ref.length > 2 ? 30 : 24) * unit, hgt = 22 * unit;
  const g = s('g', {class: 'shield shield-' + (road.kind || 'state'), transform: 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')'});
  if (road.kind === 'interstate') {
    g.append(s('path', {d: `M${-w / 2} ${-hgt / 2} L${w / 2} ${-hgt / 2} L${w / 2} ${hgt * 0.1} C${w / 2} ${hgt * 0.35} ${w * 0.2} ${hgt * 0.5} 0 ${hgt * 0.6} C${-w * 0.2} ${hgt * 0.5} ${-w / 2} ${hgt * 0.35} ${-w / 2} ${hgt * 0.1} Z`, fill: '#1F4E8C', stroke: '#FFFFFF', 'stroke-width': 1.6 * unit}),
      s('rect', {x: -w / 2 + 1.6 * unit, y: -hgt / 2 + 1.6 * unit, width: w - 3.2 * unit, height: 5 * unit, fill: '#B8312F'}));
  } else if (road.kind === 'us') {
    g.append(s('path', {d: `M${-w / 2} ${-hgt / 2} L${w / 2} ${-hgt / 2} L${w / 2} ${hgt * 0.15} C${w / 2} ${hgt * 0.4} 0 ${hgt * 0.55} 0 ${hgt * 0.55} C0 ${hgt * 0.55} ${-w / 2} ${hgt * 0.4} ${-w / 2} ${hgt * 0.15} Z`, fill: '#FFFFFF', stroke: '#2B2B2B', 'stroke-width': 1.6 * unit}));
  } else {
    g.append(s('rect', {x: -w / 2, y: -hgt / 2, width: w, height: hgt, rx: 6 * unit, fill: '#2F7D4E', stroke: '#FFFFFF', 'stroke-width': 1.6 * unit}));
  }
  g.append(s('text', {x: 0, y: (road.kind === 'interstate' ? 7 : 5) * unit, 'text-anchor': 'middle', 'font-size': 11 * unit, 'font-weight': 700,
    'font-family': FONT, fill: road.kind === 'us' ? '#2B2B2B' : '#FFFFFF'}, ref));
  return g;
}

// A pin: its body (the drawn marker, tip at the point) inside a group that layoutPins can move off the point, with a
// thin stem and a dot that then mark the point itself. Both are hidden while the body sits on its point.
const FAN = 22, PIN_W = 24, PIN_H = 33, LIFT = 7;
function pinNode(pin, round) {
  const [x, y] = project([pin.lng, pin.lat]);
  const g = s('g', {class: 'pin', transform: 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')', tabindex: '0', role: 'button',
    'aria-label': (pin.index ? pin.index + '. ' : '') + (pin.label || 'Location'), dataset: null});
  g.dataset.pin = pin.id;
  const inner = s('g', {class: 'pin-body'});
  // A results map marks each clinician with a disc, a directory map with a drop, as the reference's two maps do.
  inner.append(round ? s('circle', {cx: 0, cy: -12, r: 12, class: 'pin-shape'}) : s('path', {d: 'M0 0 C-3 -7 -12 -12 -12 -21 A12 12 0 1 1 12 -21 C12 -12 3 -7 0 0 Z', class: 'pin-shape'}),
    s('text', {x: 0, y: round ? -7.8 : -17, 'text-anchor': 'middle', class: 'pin-text', 'font-size': 12, 'font-weight': 700,
      'font-family': FONT}, pin.index ? String(pin.index) : '•'));
  const stem = s('path', {class: 'pin-stem is-off', d: 'M0 0 L0 0'}), dot = s('circle', {class: 'pin-dot is-off', cx: 0, cy: 0, r: 2.6});
  const moved = s('g', {class: 'pin-move'});
  moved.append(inner);
  g.append(stem, dot, moved);
  return {g, x, y, stem, dot, moved};
}
function placePin(n, dx, dy) {
  const off = Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05;
  n.stem.classList.toggle('is-off', off); n.dot.classList.toggle('is-off', off);
  n.stem.setAttribute('d', 'M0 0 L' + dx.toFixed(1) + ' ' + dy.toFixed(1));
  if (off) n.moved.removeAttribute('transform'); else n.moved.setAttribute('transform', 'translate(' + dx.toFixed(1) + ' ' + dy.toFixed(1) + ')');
}

// Pins drawn apart at the current view. Points are screen pixels in list order; the result is each body's offset from
// its point, in pixels. Pins whose bodies would overlap (one address, or addresses a few metres apart, at any map width)
// form a group that stands side by side in a row just above the highest of its points, left to right by position and,
// at one address, in list order; each body then has a stem to a dot at its own point. Groups that would still touch
// are merged and laid out again. A row whose middle is inside the map is kept inside it.
function layoutPins(points, width) {
  let groups = points.map((p, i) => [i]);
  const place = g => {
    if (g.length === 1) return [{i: g[0], tx: points[g[0]].x, ty: points[g[0]].y}];
    const order = [...g].sort((a, b) => (Math.abs(points[a].x - points[b].x) < 0.5 ? a - b : points[a].x - points[b].x));
    const cx = order.reduce((t, i) => t + points[i].x, 0) / order.length;
    const ty = Math.min(...order.map(i => points[i].y)) - LIFT;
    let left = cx - (order.length - 1) / 2 * FAN;
    const lo = PIN_W / 2 + 3, hi = width - PIN_W / 2 - 3 - (order.length - 1) * FAN;
    if (cx >= 0 && cx <= width && hi >= lo) left = Math.min(Math.max(left, lo), hi);
    return order.map((i, k) => ({i, tx: left + k * FAN, ty}));
  };
  const touch = (a, b) => a.some(p => b.some(q => Math.abs(p.tx - q.tx) < PIN_W - 3 && Math.abs(p.ty - q.ty) < PIN_H - 3));
  for (let round = 0; round < points.length; round++) {
    const laid = groups.map(place);
    let pair = null;
    for (let a = 0; a < groups.length && !pair; a++) for (let b = a + 1; b < groups.length && !pair; b++) if (touch(laid[a], laid[b])) pair = [a, b];
    if (!pair) break;
    groups[pair[0]] = groups[pair[0]].concat(groups[pair[1]]);
    groups.splice(pair[1], 1);
  }
  const out = points.map(() => ({dx: 0, dy: 0}));
  for (const g of groups) for (const {i, tx, ty} of place(g)) out[i] = {dx: tx - points[i].x, dy: ty - points[i].y};
  return out;
}

// Sideways offsets for pins at the same address (same coordinates to about a metre), in list order left to right. The
// first view leaves room at its sides for the widest of these rows.
function fanOut(pins) {
  const groups = new Map(), out = new Map();
  for (const p of pins) {
    const key = p.lat.toFixed(5) + ',' + p.lng.toFixed(5);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => (a.index || 0) - (b.index || 0));
    g.forEach((p, k) => out.set(p, (k - (g.length - 1) / 2) * FAN));
  }
  return out;
}

// The keys of a map that has the focus: what each does, for the map and for the list its button opens.
const KEYS = [['←', 'Move left'], ['→', 'Move right'], ['↑', 'Move up'], ['↓', 'Move down'], ['+', 'Zoom in'], ['-', 'Zoom out'], ['Home', 'Jump left by most of the map'], ['End', 'Jump right by most of the map'], ['Page Up', 'Jump up by most of the map'], ['Page Down', 'Jump down by most of the map']];
function keyHelp() {
  const m = modal({title: 'Keyboard shortcuts', cls: 'key-help'});
  m.body.append(h('p', {class: 'muted'}, 'Click the map or move to it with Tab first.'), h('table', {}, h('tbody', {}, KEYS.map(([k, what]) => h('tr', {}, h('th', {scope: 'row'}, h('kbd', {}, k)), h('td', {}, what))))));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'OK'));
}

// createMap({slice, pins:[{id, lat, lng, index, label}], cls, onPinEnter, onPinLeave, onPinClick, controls, expand, round, center})
// expand: {label, icon, onclick} adds a button at the top left ("Expand map"); center {lat, lng} is the first view without pins.
export function createMap({slice = 'la', pins = [], cls = '', onPinEnter, onPinLeave, onPinClick, controls = true, label = 'Map of results', span = 0.06, expand = null, round = false, center = null} = {}) {
  // The map is a named group, not an image: the children of an image are presentational, and the pins are buttons. The
  // drawing (sea, shapes, roads, place names) is hidden from assistive technology; the pins are a list of buttons, one
  // list item each, in list order. That order never changes: a hot pin (its row hovered, or the pin hovered or focused)
  // is lifted above its neighbors by a copy in the top layer, hidden from assistive technology and from the pointer.
  const svg = s('svg', {class: 'map-svg', role: 'group', tabindex: '0', 'aria-label': label, preserveAspectRatio: 'xMidYMid slice', viewBox: '0 0 100 100'});
  const base = s('g', {class: 'map-base', 'aria-hidden': 'true'}), labels = s('g', {class: 'map-labels', 'aria-hidden': 'true'}),
    pinLayer = s('g', {class: 'map-pins', role: 'list'}), hotLayer = s('g', {class: 'map-hot', 'aria-hidden': 'true'});
  svg.append(s('rect', {class: 'map-sea', 'aria-hidden': 'true', x: -1e6, y: -1e6, width: 2e6, height: 2e6}), base, labels, pinLayer, hotLayer);
  // The line at the bottom: open in maps at the left; the shortcuts, the credit, the terms and a correction at the right.
  const foot = h('div', {class: 'map-foot'}, controls ? notHere('button', {class: 'map-link map-out'}, NOT_HERE.outsideMap, 'Open in Maps') : null, controls ? h('button', {type: 'button', class: 'map-link', onclick: keyHelp}, 'Keyboard shortcuts') : null,
    h('span', {class: 'map-credit'}, 'Map: U.S. Census Bureau TIGER/Line®'), controls ? [link('/about/listings', {class: 'map-link', 'aria-label': 'Terms of the map'}, 'Terms'), notHere('button', {class: 'map-link map-report'}, NOT_HERE.mapError, 'Report a map error')] : null);
  const note = h('div', {class: 'map-note', hidden: true}, 'Base map unavailable; pins are placed by coordinates.');
  const box = h('div', {class: 'map is-fitting ' + cls}, svg, note);
  let view = null, home = null, unit = 1, frame = null, first = null, moved = false;       // frame: the edge of the ground; first: the city itself

  // Pins at one address stand side by side (layoutPins), so the first view leaves room for the widest such row.
  const placed = pins.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const at = placed.length ? placed.reduce((t, p) => t + p.lat, 0) / placed.length : center ? center.lat : 34;
  const k0 = Math.cos(at * Math.PI / 180);
  K = k0;
  const fans = fanOut(placed);
  const fanHalf = Math.max(0, ...[...fans.values()].map(Math.abs));
  // The first view: the pins' extent with a small margin, at least `span` degrees of latitude tall, in the map box's
  // own shape. Around it the view keeps room, in screen pixels, for each pin's height above its point and its width,
  // the widest fan of pins at one address, and the controls (Expand map at the top left, zoom at the top right, the
  // credit at the bottom right), so no pin is cut by the edge or sits under a control.
  const pts = placed.length ? placed.map(p => project([p.lng, p.lat])) : center ? [project([center.lng, center.lat])] : [];
  function fitTo(points, fallbackBox) {
    let x0, y0, x1, y1;
    if (points.length) {
      x0 = Math.min(...points.map(p => p[0])); x1 = Math.max(...points.map(p => p[0]));
      y0 = Math.min(...points.map(p => p[1])); y1 = Math.max(...points.map(p => p[1]));
    } else if (fallbackBox) [x0, y0, x1, y1] = fallbackBox;
    else return {x: 0, y: 0, w: 100, h: 100};
    const minH = span * 1000;
    const ew = Math.max(x1 - x0, minH * k0) * 1.1, eh = Math.max(y1 - y0, minH) * 1.1;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const r = svg.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) { const w = Math.max(ew, eh * 0.6), hh = Math.max(eh, ew * 0.6); return {x: cx - w / 2, y: cy - hh / 2, w, h: hh}; }
    const pad = {l: fanHalf + 18, r: fanHalf + 18 + (controls ? 64 : 0), t: 46 + (controls ? 62 : 0), b: 16 + (foot.getBoundingClientRect().height || 14)};
    let iw = r.width - pad.l - pad.r, ih = r.height - pad.t - pad.b, il = pad.l, it = pad.t;
    if (iw < r.width * 0.3) { iw = r.width * 0.3; il = (r.width - iw) / 2; }
    if (ih < r.height * 0.3) { ih = r.height * 0.3; it = (r.height - ih) / 2; }
    const k = Math.max(ew / iw, eh / ih);            // map units per screen pixel
    return {x: cx - (il + iw / 2) * k, y: cy - (it + ih / 2) * k, w: r.width * k, h: r.height * k};
  }
  // The drawn ground has an edge (the slice's bbox): no view reaches past it, whether fitted, zoomed or moved, so blank
  // ground never shows.
  function inside(v) {
    if (!frame) return v;
    const [x0, y0, x1, y1] = frame, k = Math.min(1, (x1 - x0) / v.w, (y1 - y0) / v.h), w = v.w * k, hh = v.h * k;
    const keep = (at, lo, hi) => Math.min(Math.max(at, lo), hi);
    return {x: keep(v.x + (v.w - w) / 2, x0, x1 - w), y: keep(v.y + (v.h - hh) / 2, y0, y1 - hh), w, h: hh};
  }
  function apply() {
    view = inside(view);
    svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].map(v => v.toFixed(2)).join(' '));
    // Pins and labels keep their screen size: scale them by the view's units per screen pixel.
    const rect = svg.getBoundingClientRect();
    const px = Math.max(rect.width, 1), py = Math.max(rect.height, 1);
    unit = Math.min(view.w / px, view.h / py);   // preserveAspectRatio slice: the smaller ratio is the drawn scale
    for (const p of pinLayer.querySelectorAll('.pin')) {
      const t = p.getAttribute('transform').replace(/\s*scale\([^)]*\)/, '');
      p.setAttribute('transform', t + ' scale(' + unit.toFixed(4) + ')');
    }
    // Pin points on screen (the drawing is centered in the box, at 1 / unit pixels per map unit), then the rows.
    const ox = (px - view.w / unit) / 2, oy = (py - view.h / unit) / 2;
    const offs = layoutPins(nodes.map(n => ({x: (n.x - view.x) / unit + ox, y: (n.y - view.y) / unit + oy})), px);
    nodes.forEach((n, i) => placePin(n, offs[i].dx, offs[i].dy));
    for (const t of labels.querySelectorAll('[data-scaled]')) {
      const tr = t.getAttribute('transform').replace(/\s*scale\([^)]*\)/, '');
      t.setAttribute('transform', tr + ' scale(' + unit.toFixed(4) + ')');
    }
    for (const t of labels.querySelectorAll('[data-rank]')) t.classList.toggle('is-minor', Number(t.dataset.rank) > (view.h > 90 ? 2 : view.h > 45 ? 3 : 9));
    base.setAttribute('stroke-width', unit.toFixed(4));
    liftHot();
    cullLabels();
  }
  // Labels inside the map and clear of the pins, the controls and each other: the most important first (the largest
  // places, then route shields, then smaller places); one that would be cut by the edge or cover something is hidden
  // for this view. All boxes are read before any label changes.
  function cullLabels() {
    const all = [...labels.children];
    if (!all.length) return;
    const fr = svg.getBoundingClientRect();
    const blocks = [...pinLayer.querySelectorAll('.pin'), ...box.querySelectorAll('.map-zoom, .map-expand, .map-foot > *')].map(e => e.getBoundingClientRect());
    const prio = t => t.classList.contains('shield') ? 1.5 : Number(t.dataset.rank || 3);
    const items = all.map(t => ({t, r: t.getBoundingClientRect(), p: prio(t)})).sort((a, b) => a.p - b.p);
    const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const kept = [], hide = new Set();
    for (const x of items) {
      if (!x.r.width) continue;                       // a minor place not drawn at this zoom
      const inside = x.r.left >= fr.left + 3 && x.r.right <= fr.right - 3 && x.r.top >= fr.top + 3 && x.r.bottom <= fr.bottom - 3;
      if (!inside || blocks.some(b => hit(x.r, b)) || kept.some(k => hit(x.r, k))) hide.add(x.t); else kept.push(x.r);
    }
    for (const t of all) t.classList.toggle('is-culled', hide.has(t));
  }
  // The top layer: a copy of each hot pin, drawn as the pin is (same place, scale and focus ring). The copy keeps only
  // its drawing: no role, name, tab stop, id or data attribute of the pin, and no pointer events.
  function liftHot() {
    hotLayer.replaceChildren(...[...pinLayer.querySelectorAll('.pin.is-hot')].map(p => {
      const c = p.cloneNode(true);
      for (const a of [...c.attributes]) if (a.name !== 'transform') c.removeAttribute(a.name);
      for (const d of c.querySelectorAll('[id], [tabindex], [role], [aria-label]')) for (const a of ['id', 'tabindex', 'role', 'aria-label']) d.removeAttribute(a);
      c.setAttribute('class', 'pin-copy' + (p.matches(':focus-visible') ? ' is-focus' : ''));
      return c;
    }));
  }
  function zoom(factor) {
    if (!view) return;
    const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    const w = Math.min(Math.max(view.w * factor, home.w / 8), home.w * 4), hh = w * view.h / view.w;
    view = {x: cx - w / 2, y: cy - hh / 2, w, h: hh};
    moved = true;
    apply();
  }
  // Move the view by a share of its width and height.
  function pan(dx, dy) { if (!view) return; view = {...view, x: view.x + view.w * dx, y: view.y + view.h * dy}; moved = true; apply(); }
  const KEY = {ArrowLeft: () => pan(-0.12, 0), ArrowRight: () => pan(0.12, 0), ArrowUp: () => pan(0, -0.12), ArrowDown: () => pan(0, 0.12), '+': () => zoom(1 / 1.5), '=': () => zoom(1 / 1.5), '-': () => zoom(1.5), _: () => zoom(1.5),
    Home: () => pan(-0.75, 0), End: () => pan(0.75, 0), PageUp: () => pan(0, -0.75), PageDown: () => pan(0, 0.75)};
  svg.addEventListener('keydown', ev => { const f = !ev.ctrlKey && !ev.metaKey && !ev.altKey && KEY[ev.key]; if (f) { ev.preventDefault(); f(); } });
  function recenter() { if (!view) return; home = fitTo(pts, first); view = {...home}; moved = false; apply(); }

  // Pins, numbered as the result list numbers its rows.
  const nodes = [];
  for (const pin of placed) {
    const n = pinNode(pin, round), node = n.g;
    nodes.push(n);
    node.addEventListener('mouseenter', () => { node.classList.add('is-hot'); liftHot(); if (onPinEnter) onPinEnter(pin.id); });
    node.addEventListener('mouseleave', () => { node.classList.toggle('is-hot', node === document.activeElement); liftHot(); if (onPinLeave) onPinLeave(pin.id); });
    node.addEventListener('focus', () => { node.classList.add('is-hot'); liftHot(); if (onPinEnter) onPinEnter(pin.id); });
    node.addEventListener('blur', () => { node.classList.remove('is-hot'); liftHot(); if (onPinLeave) onPinLeave(pin.id); });
    node.addEventListener('click', ev => { ev.stopPropagation(); if (onPinClick) onPinClick(pin.id); });
    node.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && onPinClick) { ev.preventDefault(); onPinClick(pin.id); } });
    const item = s('g', {role: 'listitem'});
    item.append(node);
    pinLayer.append(item);
  }

  // Drag to pan.
  let drag = null;
  svg.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !view || ev.target.closest('.pin')) return;
    drag = {x: ev.clientX, y: ev.clientY, view: {...view}};
    svg.setPointerCapture(ev.pointerId);
    box.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', ev => {
    if (!drag) return;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(drag.view.w / rect.width, drag.view.h / rect.height);
    view = {...drag.view, x: drag.view.x - (ev.clientX - drag.x) * scale, y: drag.view.y - (ev.clientY - drag.y) * scale};
    moved = true;
    apply();
  });
  const end = () => { drag = null; box.classList.remove('is-dragging'); };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);

  if (controls) {
    box.append(h('div', {class: 'map-zoom'},
      h('button', {type: 'button', class: 'map-btn', 'aria-label': 'Zoom in', title: 'Zoom in', onclick: () => zoom(1 / 1.5)}, icon('plus')),
      h('button', {type: 'button', class: 'map-btn', 'aria-label': 'Zoom out', title: 'Zoom out', onclick: () => zoom(1.5)}, icon('minus')),
      notHere('button', {class: 'map-btn map-location', 'aria-label': 'Your location', title: 'Your location'}, NOT_HERE.location, icon('target')),
      h('button', {type: 'button', class: 'map-btn', 'aria-label': 'Re-center', title: 'Back to the first view', onclick: recenter}, icon('recenter'))));
  }
  if (expand) box.append(h('button', {type: 'button', class: 'map-btn map-expand', onclick: expand.onclick}, icon(expand.icon || 'chevron-left'), h('span', {}, expand.label)));
  box.append(foot);

  const api = {
    el: box,
    highlight(id, on) { for (const p of pinLayer.querySelectorAll('.pin')) if (p.dataset.pin === id) p.classList.toggle('is-hot', on || p === document.activeElement); liftHot(); },
    zoomIn: () => zoom(1 / 1.5), zoomOut: () => zoom(1.5), recenter,
    ready: null
  };

  // Draw once the geometry has loaded and the element is in the page with a size (its size decides the first view and
  // the pin scale).
  const sized = new Promise(resolve => {
    const has = () => { const r = svg.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => { if (has()) { ro.disconnect(); resolve(); } });
      ro.observe(box);
    } else { const check = () => (has() ? resolve() : requestAnimationFrame(check)); requestAnimationFrame(check); }
  });
  api.ready = Promise.all([loadGeo(slice), sized]).then(([geo]) => {
    K = k0;
    if (geo && geo.layers) {
      const L = geo.layers;
      const bb = geo.bbox ? [...project([geo.bbox[0], geo.bbox[3]]), ...project([geo.bbox[2], geo.bbox[1]])] : null;
      if (bb) base.append(s('rect', {class: 'map-ground' + (geo.background === 'water' ? ' is-water' : ''), x: bb[0], y: bb[1], width: bb[2] - bb[0], height: bb[3] - bb[1]}));
      // Draw order from the metro slice: the background to the slice's far edge, land, water features, ZIP areas (outlines; areas outside the
      // slice are shaded), roads, then place labels. Each layer is one path per style (the shapes don't overlap), which
      // keeps the map to a few elements whatever the slice holds.
      const merged = (items, close, styleOf) => {
        const by = new Map();
        for (const item of items || []) { const k = styleOf(item); by.set(k, (by.get(k) || '') + pathData(close ? ringsOf(item) : linesOf(item), close)); }
        return by;
      };
      for (const d of merged(L.land, true, () => '').values()) if (d) base.append(s('path', {class: 'map-land', d}));
      for (const d of merged(L.water, true, () => '').values()) if (d) base.append(s('path', {class: 'map-water', d}));
      for (const [k, d] of merged(L.zcta, true, z => z.in_slice === false ? ' is-out' : '')) {
        if (d) base.append(s('path', {class: 'map-zcta' + k, d, 'vector-effect': 'non-scaling-stroke'}));
      }
      const order = {state: 0, us: 1, interstate: 2};
      const roads = (L.roads || []).slice().sort((a, b) => (order[a.kind] || 0) - (order[b.kind] || 0));
      for (const [cls, d] of merged(roads, false, r => ' road-' + (r.kind || 'state') + (r.class === 'freeway' ? ' is-freeway' : ''))) {
        if (d) base.append(s('path', {class: 'map-road-case' + cls, d, 'vector-effect': 'non-scaling-stroke'}),
          s('path', {class: 'map-road' + cls, d, 'vector-effect': 'non-scaling-stroke'}));
      }
      // One shield per road, near the middle of its longest line.
      for (const r of roads) {
        const lines = linesOf(r).filter(l => l.length > 1).sort((a, b) => b.length - a.length);
        if (!lines.length) continue;
        const line = lines[0], at = line[Math.floor(line.length / 2)];
        const node = shield(r, at, 1);
        if (node) { node.dataset.scaled = '1'; labels.append(node); }
      }
      for (const p of (L.places || []).slice().sort((a, b) => (a.rank || 9) - (b.rank || 9))) {
        const [x, y] = project([p.lng, p.lat]);
        const t = s('text', {class: 'map-place rank-' + (p.rank || 3) + (p.kind ? ' place-' + p.kind : ''), x: 0, y: 0, 'text-anchor': 'middle', transform: 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')',
          'font-family': FONT, 'font-size': (p.rank || 3) <= 1 ? 15 : (p.rank || 3) <= 2 ? 13 : 11.5}, p.name);
        t.dataset.scaled = '1';
        t.dataset.rank = String(p.rank || 3);
        labels.append(t);
      }
      frame = bb;
      first = geo.detail ? [...project([geo.detail[0], geo.detail[3]]), ...project([geo.detail[2], geo.detail[1]])] : bb;
    } else {
      note.hidden = false;
    }
    home = fitTo(pts, first);
    view = {...home};
    apply();
    box.classList.remove('is-fitting');
    return api;
  });
  unsettled.add({ready: api.ready, el: box});
  // When the map changes size: fit the first view again unless it was moved, then redraw the pin scale and labels.
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
    if (!view) return;
    if (!moved) { home = fitTo(pts, first); view = {...home}; }
    apply();
  }).observe(box);
  return api;
}

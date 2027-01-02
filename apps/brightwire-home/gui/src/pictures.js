import {el, svg} from './ui.js';
import {state} from './household.js';

// Product pictures come from the packs shipped with the page, from another path on this
// site, or through the App from a remote address. A missing remote picture falls back to the pack.
let index = null;
const packs = new Map();
const urls = new Map();
let queue = [];
let timer = null;

const bundled = () => (index = index || fetch('/pictures/index.json').then(r => r.json()));
async function fromPack(name) {
  const {files} = await bundled();
  const hit = files[name];
  if (!hit) return null;
  const [n, offset, length] = hit;
  if (!packs.has(n)) packs.set(n, fetch('/pictures/pack-' + String(n).padStart(2, '0') + '.bin').then(r => r.blob()));
  return URL.createObjectURL((await packs.get(n)).slice(offset, offset + length, 'image/webp'));
}
async function flush() {
  timer = null;
  const batch = queue.splice(0, 24);
  if (queue.length) timer = setTimeout(flush, 0);
  let found = [];
  try { found = (await state.call('catalog.pictures', {product_ids: batch.map(b => b.id)})).pictures; } catch { found = []; }
  for (const b of batch) {
    const hit = found.find(f => f.product_id === b.id && f.data);
    if (hit) b.done(URL.createObjectURL(new Blob([Uint8Array.from(atob(hit.data), c => c.charCodeAt(0))], {type: hit.mime})));
    else b.done(await fromPack(b.name).catch(() => null));
  }
}
function load(id, name) {
  const source = state.picture_source || {mode: 'bundled'};
  const key = source.mode + source.base_url + name;
  if (!urls.has(key)) {
    if (source.mode === 'relay') urls.set(key, new Promise(done => { queue.push({id, name, done}); timer = timer || setTimeout(flush, 20); }));
    else if (source.mode === 'path') urls.set(key, Promise.resolve(source.base_url + encodeURIComponent(name)));
    else urls.set(key, fromPack(name).catch(() => null));
  }
  return urls.get(key);
}
const seen = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); e.target.start(); }
}, {rootMargin: '300px'}) : null;

export function picture(item, cls = 'pic', eager = false) {
  const id = item.catalog_device_id || item.id;
  const img = el('img', {class: cls, alt: item.product_title || item.title || '', width: 160, height: 160, decoding: 'async'});
  if (!item.picture) { img.classList.add('none'); return img; }
  img.start = () => load(id, item.picture).then(url => { if (url) img.src = url; else img.classList.add('none'); });
  img.addEventListener('error', () => {
    if (img.dataset.fallback) { img.classList.add('none'); return; }
    img.dataset.fallback = '1';
    fromPack(item.picture).then(url => { if (url) img.src = url; else img.classList.add('none'); });
  });
  if (eager || !seen) img.start(); else seen.observe(img);
  return img;
}

const VIEWS = ['living', 'kitchen', 'hallway', 'entry', 'nursery', 'garage'];
export function cameraView(d) {
  const v = d.camera_view || (d.snapshot_asset_id || '').replace(/^snap-/, '');
  if (!v) return null;
  return (VIEWS.includes(v) ? '/snapshots/' : '/views/') + v + '.jpg';
}

// Filled glyphs in the style of the tiles: a dark body with a colored accent.
const G = '#4a4a4f', Y = '#f5c518', B = '#3d8bfd', W = '#ffffff', R = '#ef5350', N = '#34b27b';
const r = (x, y, w, h, rx, fill) => svg('rect', {x, y, width: w, height: h, rx, fill});
const c = (cx, cy, rad, fill) => svg('circle', {cx, cy, r: rad, fill});
const pa = (d, fill, stroke, sw) => svg('path', {d, fill: fill || 'none', stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
const GLYPHS = {
  light: () => [pa('M12 2a7.5 7.5 0 0 0-4.3 13.6c.8.6 1.3 1.4 1.3 2.4h6c0-1 .5-1.8 1.3-2.4A7.5 7.5 0 0 0 12 2z', G), pa('M12 5a4.5 4.5 0 0 0-2.6 8.2c.6.4 1 1 1.1 1.8h3c.1-.8.5-1.4 1.1-1.8A4.5 4.5 0 0 0 12 5z', Y), r(9, 19, 6, 3, 1.2, G)],
  switch: () => [r(4, 2, 16, 20, 3, G), r(8.5, 6, 7, 12, 1.5, W), r(8.5, 6, 7, 5, 1.5, Y)],
  plugs: () => [r(3, 3, 18, 18, 5, G), r(8.5, 8, 2.2, 5, 1, Y), r(13.3, 8, 2.2, 5, 1, Y), c(12, 16, 1.6, W)],
  blind: () => [r(3, 3, 18, 4, 1.5, G), r(5, 8.5, 14, 3, 1, G), r(5, 13, 14, 3, 1, G), r(11.3, 16, 1.4, 4, .7, G), c(12, 20.5, 1.8, Y)],
  thermostat: () => [r(2, 2, 20, 20, 7, G), r(10.8, 6, 2.4, 9, 1.2, W), r(10.8, 10, 2.4, 5, 1, Y), c(12, 16, 3, Y)],
  lock: () => [pa('M8 11V8a4 4 0 0 1 8 0v3', null, '#8d8d93', 2.4), r(4, 10, 16, 12, 2.5, G), c(12, 15, 2, Y), r(11.2, 15, 1.6, 4, .8, Y)],
  garage: () => [pa('M2 10 12 2.5 22 10v11H2z', G), r(6, 11, 12, 10, .5, W), r(6, 13.5, 12, 1.2, 0, G), r(6, 16.8, 12, 1.2, 0, G), c(12, 7.5, 1.4, Y)],
  camera: () => [r(4, 2, 16, 17, 8, G), c(12, 10, 4.2, W), c(12, 10, 2.4, B), r(8, 20, 8, 2.2, 1.1, G)],
  doorbells: () => [r(6, 1.5, 12, 21, 5, G), c(12, 7.5, 3, W), c(12, 7.5, 1.7, B), c(12, 16, 3, B)],
  speaker: () => [r(5, 2, 14, 20, 3, G), c(12, 14.5, 4, W), c(12, 14.5, 2, B), c(12, 6.5, 1.6, Y)],
  contact: () => [r(4, 3, 9, 18, 2, G), r(15.5, 6, 5, 12, 1.8, G), r(7.5, 7, 2, 5, 1, Y)],
  motion: () => [c(12, 12, 10, G), c(12, 12, 5.5, W), c(12, 12, 2.6, R)],
  temperature: () => [c(12, 12, 10, G), r(10.8, 6, 2.4, 9, 1.2, W), c(12, 16, 3, R)],
  leak: () => [c(12, 12, 10, G), pa('M12 6s4.5 5 4.5 8a4.5 4.5 0 0 1-9 0c0-3 4.5-8 4.5-8z', B)],
  smoke: () => [c(12, 12, 10, G), c(12, 12, 6, W), c(12, 12, 2.5, R)],
  tvs: () => [r(2, 4, 20, 13.5, 2, G), r(4, 6, 16, 9.5, 1, B), r(8, 19, 8, 2, 1, G)],
  laundry: () => [r(3.5, 2, 17, 20, 2.5, G), c(12, 13.5, 5, W), c(12, 13.5, 3, B), r(6, 4.5, 5, 1.8, .9, Y)],
  kitchen: () => [r(5, 2, 14, 20, 2.5, G), r(5, 9, 14, 1.4, 0, W), r(7.5, 4.5, 1.8, 3, .9, Y), r(7.5, 12.5, 1.8, 4, .9, W)],
  cleaning: () => [c(12, 12, 10, G), c(12, 12, 6.5, '#6a6a70'), c(12, 9, 2.5, N)],
  climate: () => [c(12, 12, 10, G), pa('M12 12c-1-6 4-7 4-4 0 2-2 3-4 4zm0 0c6-1 7 4 4 4-2 0-3-2-4-4zm0 0c1 6-4 7-4 4 0-2 2-3 4-4zm0 0c-6 1-7-4-4-4 2 0 3 2 4 4z', W), c(12, 12, 1.6, B)],
  sirens: () => [pa('M6 18v-6a6 6 0 0 1 12 0v6z', R), r(4, 18, 16, 3.5, 1.2, G), r(9, 10, 2, 5, 1, W)],
  energy: () => [r(3, 3, 18, 18, 5, G), pa('M13 5.5 8 13h3.5l-1 5.5 5.5-8h-3.5z', Y)],
  water: () => [r(2, 11, 20, 7, 2, G), r(11, 6, 2, 6, 0, G), r(7, 4, 10, 3, 1.5, B)],
  remotes: () => [r(7, 2, 10, 20, 4, G), c(12, 8, 2.6, Y), c(12, 15, 2, W)],
  vehicles: () => [pa('M3 16v-4l2.5-1 2-5h9l2 5 2.5 1v4z', G), pa('M8.5 7.5h7l1.2 3.5H7.3z', B), c(7.5, 17, 2.5, G), c(16.5, 17, 2.5, G), c(7.5, 17, 1, W), c(16.5, 17, 1, W)],
  trackers: () => [pa('M12 22s-8-7.5-8-12.5a8 8 0 0 1 16 0C20 14.5 12 22 12 22z', G), c(12, 9.5, 3.2, N)],
  hub: () => [r(3, 9, 18, 11, 3, G), c(8, 14.5, 1.5, N), pa('M8 6a6 6 0 0 1 8 0', null, B, 2)],
  group: () => [c(8.5, 9, 6, G), c(15.5, 11, 6, '#6a6a70'), c(15.5, 11, 3, Y), r(13, 18, 5, 3, 1, '#6a6a70')],
  other: () => [r(3, 3, 18, 18, 5, G), c(12, 12, 4, B)]
};
export function glyph(d) {
  const cat = d.product_category || d.category, type = d.type || d.device_type;
  const key = (['plugs', 'doorbells'].includes(cat) || type === 'appliance' || type === 'monitor') && GLYPHS[cat] ? cat : GLYPHS[type] ? type : 'other';
  return svg('svg', {viewBox: '0 0 24 24', class: 'glyph', 'aria-hidden': 'true'}, GLYPHS[key]());
}

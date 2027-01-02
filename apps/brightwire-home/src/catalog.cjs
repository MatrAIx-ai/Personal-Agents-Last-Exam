'use strict';
// The product catalogue shipped with the package, and where its pictures come from.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {fail} = require('./domain-utils.cjs');

const root = path.resolve(__dirname, '..');
let loaded = null;

const CATEGORY_NAMES = {
  lights: 'Lighting', switches: 'Switches and dimmers', plugs: 'Plugs and outlets', locks: 'Door locks',
  thermostats: 'Thermostats', air_conditioners: 'Air conditioners', cameras: 'Cameras', doorbells: 'Doorbells',
  garage_doors: 'Garage doors', blinds: 'Blinds and shades', speakers: 'Speakers and audio', hubs: 'Hubs and bridges',
  sensors: 'Sensors', remotes: 'Remotes and buttons', sirens: 'Sirens', energy: 'Energy', water: 'Water',
  climate: 'Fans and air care', tvs: 'TVs', laundry: 'Laundry', kitchen: 'Kitchen appliances',
  cleaning: 'Robot cleaners', vehicles: 'Vehicles', trackers: 'Trackers', lifestyle: 'Lifestyle'
};

function load() {
  if (loaded) return loaded;
  const products = JSON.parse(fs.readFileSync(path.join(root, 'catalog/catalog.json'), 'utf8')).catalog_devices;
  const byId = new Map(products.map(p => [p.id, p]));
  const text = products.map(p => [p.brand, p.model, p.title, p.model_code, p.smartthings_category, CATEGORY_NAMES[p.category] || p.category, ...p.capabilities].join(' ').toLowerCase());
  const categories = new Map();
  const brands = new Map();
  for (const p of products) {
    categories.set(p.category, (categories.get(p.category) || 0) + 1);
    brands.set(p.brand, (brands.get(p.brand) || 0) + 1);
  }
  loaded = {products, byId, text, categories, brands, rank: featured(products)};
  return loaded;
}

// Browsing order: well-known brands and readable names first, one product of each category in turn.
const KNOWN = ['Hue', 'SmartThings', 'Aeotec', 'ecobee', 'Ring', 'Yale', 'Aqara', 'Sonos', 'Arlo', 'Samsung', 'Schlage', 'Leviton', 'Lutron', 'Nest', 'IKEA', 'Kwikset', 'TP-Link | Kasa Smart', 'Tapo', 'Cync', 'Eve', 'August', 'Honeywell Home', 'Nanoleaf', 'LIFX', 'Govee', 'SwitchBot', 'First Alert', 'Enbrighten', 'Sensi', 'Meross', 'Somfy', 'Bose', 'WiZ', 'Zooz', 'Inovelli', 'Tailwind', 'Aladdin Connect', 'SmartWings', 'ThirdReality', 'Shelly', 'Anker eufy'];
const ORDER = ['lights', 'plugs', 'thermostats', 'locks', 'cameras', 'sensors', 'doorbells', 'speakers', 'switches', 'hubs', 'garage_doors', 'blinds', 'tvs', 'climate', 'remotes', 'sirens', 'energy', 'water', 'air_conditioners', 'laundry', 'kitchen', 'cleaning', 'vehicles', 'trackers', 'lifestyle'];
function featured(products) {
  let picks = [];
  try { picks = JSON.parse(fs.readFileSync(path.join(root, 'catalog/featured.json'), 'utf8')); } catch { picks = []; }
  const picked = new Map(picks.map((id, i) => [id, i]));
  const weight = p => {
    if (picked.has(p.id)) return -1000 + picked.get(p.id) / 100;
    const k = KNOWN.indexOf(p.brand);
    let w = k < 0 ? 60 : k;
    if (/[^\u0000-\u024f\u2000-\u22ff\u2122]/.test(p.title)) w += 400;
    if (p.model === p.model_code || (!p.model.includes(' ') && /\d{2}/.test(p.model))) w += 200;
    if (/E27|E14|B22|\b(EU|UK|AU|KR|Europe|ANZ)\b|\b(kit|pack|bundle|starter)\b|\d-?pack/i.test(p.model)) w += 80;
    if (p.model.length > 45) w += 40;
    return w;
  };
  const groups = new Map();
  for (const p of products) { if (!groups.has(p.category)) groups.set(p.category, []); groups.get(p.category).push(p); }
  const cats = [...groups.keys()].sort((a, b) => ((ORDER.indexOf(a) + 100) % 99) - ((ORDER.indexOf(b) + 100) % 99));
  const rank = new Map();
  cats.forEach((c, ci) => {
    const seen = new Map();
    groups.get(c).slice().sort((a, b) => weight(a) - weight(b)).map(p => {
      const n = seen.get(p.brand) || 0; seen.set(p.brand, n + 1);
      return [weight(p) + n * 25, p];
    }).sort((a, b) => a[0] - b[0]).forEach(([, p], i) => rank.set(p.id, i * 100 + ci));
  });
  return rank;
}

function title(brand, model) {
  const fold = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!brand) return model || '';
  if (!model) return brand;
  return fold(model).includes(fold(brand)) ? model : brand + ' ' + model;
}

function fromSeed(row) {
  return {...row, title: row.title || title(row.brand, row.model), model_code: row.model_code || '', smartthings_category: row.smartthings_category || row.category, protocol: row.protocol || 'VIPER', picture: row.picture || ''};
}

function get(id, data) {
  const own = data && Array.isArray(data.catalog_devices) ? data.catalog_devices.find(p => p.id === id) : null;
  if (own) return fromSeed(own);
  return load().byId.get(id) || null;
}

function search(args = {}, data) {
  const c = load();
  const terms = String(args.query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const own = data && Array.isArray(data.catalog_devices) ? data.catalog_devices.map(fromSeed) : [];
  const pool = own.length ? own.concat(c.products) : c.products;
  const matches = [];
  for (let i = 0; i < pool.length; i += 1) {
    const p = pool[i];
    if (args.category && p.category !== args.category) continue;
    if (args.brand && p.brand !== args.brand) continue;
    if (args.device_type && p.device_type !== args.device_type) continue;
    if (args.capability && !p.capabilities.includes(args.capability)) continue;
    if (terms.length) {
      const t = i < own.length ? [p.brand, p.model, p.model_code, p.smartthings_category].join(' ').toLowerCase() : c.text[i - own.length];
      if (!terms.every(term => t.includes(term))) continue;
    }
    matches.push(p);
  }
  if (!args.sort) {
    const place = p => (c.rank.has(p.id) ? c.rank.get(p.id) : -1) + (terms.length && !p.title.toLowerCase().includes(terms.join(' ')) ? 1e6 : 0);
    matches.sort((a, b) => place(a) - place(b));
  }
  if (args.sort === 'brand') matches.sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
  if (args.sort === 'name') matches.sort((a, b) => a.title.localeCompare(b.title));
  const offset = args.offset || 0;
  const limit = Math.min(args.limit || 24, 100);
  const brands = new Map();
  for (const p of matches) brands.set(p.brand, (brands.get(p.brand) || 0) + 1);
  return {
    total: matches.length,
    offset,
    products: matches.slice(offset, offset + limit),
    categories: [...c.categories].map(([category, count]) => ({category, name: CATEGORY_NAMES[category] || category, count})).sort((a, b) => a.name.localeCompare(b.name)),
    brands: [...brands].map(([brand, count]) => ({brand, count})).sort((a, b) => a.brand.localeCompare(b.brand)).slice(0, 400)
  };
}

// Picture source. Only the operator sets it: catalog/pictures.json or BRIGHTWIRE_PICTURE_BASE_URL.
function pictureConfig() {
  let file = {};
  try { file = JSON.parse(fs.readFileSync(path.join(root, 'catalog/pictures.json'), 'utf8')); } catch { file = {}; }
  const base = String(process.env.BRIGHTWIRE_PICTURE_BASE_URL || file.base_url || '').trim();
  return {base_url: base ? base.replace(/\/+$/, '') + '/' : '', bundled: file.bundled || '/pictures/', timeout_ms: file.timeout_ms || 8000};
}

function pictureSource() {
  const c = pictureConfig();
  if (!c.base_url) return {mode: 'bundled', base_url: c.bundled};
  if (c.base_url.startsWith('/')) return {mode: 'path', base_url: c.base_url};
  return {mode: 'relay', base_url: c.base_url};
}

const cache = new Map();
const FETCH = `
const [base, timeout, ...names] = process.argv.slice(1);
Promise.all(names.map(async name => {
  try {
    const res = await fetch(base + encodeURIComponent(name), {signal: AbortSignal.timeout(Number(timeout)), redirect: 'follow'});
    if (!res.ok) return [name, null];
    const type = (res.headers.get('content-type') || '').split(';')[0];
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > 400000) return [name, null];
    const mime = /^image\\/(webp|png|jpeg|gif)$/.test(type) ? type : ({webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg'})[name.split('.').pop()];
    return [name, mime ? {mime, data: bytes.toString('base64')} : null];
  } catch { return [name, null]; }
})).then(rows => process.stdout.write(JSON.stringify(rows)));`;

function pictures(ids, data) {
  const c = pictureConfig();
  if (!/^https?:\/\//.test(c.base_url)) fail('pictures_unavailable', 'Pictures are served with the page.');
  const wanted = [...new Set(ids)].slice(0, 40).map(id => get(id, data)).filter(p => p && /^[\w.-]+$/.test(p.picture));
  const missing = wanted.map(p => p.picture).filter(name => !cache.has(c.base_url + name));
  if (missing.length) {
    const run = spawnSync(process.execPath, ['-e', FETCH, c.base_url, String(c.timeout_ms), ...missing], {encoding: 'utf8', timeout: c.timeout_ms + 4000, maxBuffer: 32 * 1024 * 1024});
    let rows = [];
    try { rows = JSON.parse(run.stdout || '[]'); } catch { rows = []; }
    for (const [name, value] of rows) if (value) {
      if (cache.size > 2000) cache.delete(cache.keys().next().value);
      cache.set(c.base_url + name, value);
    }
  }
  return {pictures: wanted.map(p => ({product_id: p.id, ...(cache.get(c.base_url + p.picture) || {mime: null, data: null})}))};
}

module.exports = {load, get, search, title, pictureSource, pictures, CATEGORY_NAMES};

#!/usr/bin/env node
'use strict';
// Builds data/catalog/{stores,products,reviews}.json from the kept source facts (data/sources/abo), the written
// store file and title corrections (data/editorial) and a fixed seed. Run with --check to compare without writing.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), check = process.argv.includes('--check');
const {rng} = require('./lib/random.cjs');
const {reviewsFor} = require('./lib/reviews.cjs');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const source = read('data/sources/abo/products.json'), pictures = read('data/sources/abo/pictures.json'), fix = read('data/editorial/titles.json');
const stores = require('../data/editorial/stores.cjs');
const cents = n => Math.round(n);
const die = m => { throw new Error(m); };

// ---- text ----
const SMALL = new Set(['and', 'or', 'with', 'in', 'of', 'the', 'for', 'to', 'on', 'a', 'at']);
function cleanTitle(p) {
  if (fix.titles[p.key]) return fix.titles[p.key];
  let t = p.base.replace(/^Basics /, '').replace(/^Signature /, '').replace(/Sofa Couch/g, 'Sofa').replace(/Loveseat Sofa/g, 'Loveseat').replace(/Wall Art Decor/g, 'Wall Art').replace(/(Hanging )?Wall Mirror Decor/g, 'Wall Mirror').replace(/ Decor(?= (Vase|Planter|with|With))/g, '')
    .replace(/(Flower Plant )?Home Decor /g, '').replace(/ Heeled$/, '').replace(/ Flat$/, m => /Slide|Sandal/.test(p.base) ? '' : m).replace(/ - Set of 3$/, '').replace(/Table Desk Lamp/g, 'Table Lamp').replace(/Living Room /g, '')
    .replace(/ - (\d+)-Inch Height$/, '').replace(/\s*[-–]?\s*\d+(\.\d+)?"?\s*[WH]$/, '').replace(/ \d+" x \d+"$/, '').replace(/ Sandal-(High|Low)$/, ' Sandal').replace(/ Pump-High$/, ' Pump').replace(/ Slipper Shoe$/, ' Slipper').replace(/ Bootie Boot$/, ' Bootie').replace(/ Mirror Decor$/, ' Mirror').replace(/Wall Artwork Decor/, 'Wall Art').replace(/ {2,}/g, ' ').trim();
  t = t.split(' ').map((w, i) => i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w).join(' ');
  return t.replace(/ - (Queen|King|Full|Twin|Standard|European)( Size - Grey)?$/, ', $1').replace(/ -King$/, ', King');
}
function cleanColor(name) {
  if (!name) return null;
  if (fix.colors[name]) return fix.colors[name];
  let m = /^(.*?) \((.+)\)$/.exec(name), t = name;
  if (m) { const words = m[2].split(' '); t = [...new Set(words)].length === 1 ? words[0] : m[2]; if (t === m[1]) t = m[1]; }
  return t.replace(/\s*,\s*/g, '/').replace(/ \+ /g, '/').replace(/\bGray\b/g, 'Grey').split(' ').map(w => w[0].toUpperCase() + w.slice(1)).join(' ').replace(/ (With|And) /g, m => m.toLowerCase());
}
const DROP = /amazon|warrant|free return|swatch|pinzon|rivet|ravenna|stone & beam|brand|206 collective|\bour\b|imported$|^made to order|made to order just|swarovski|sold separately on|click on|asin|\bUK size|refer to|available in|other colors|strathwood|frustration-free|^colou?r:|size \d+ ring|kimberley|\bour\b|sold separately; part/i;
function facts(p, cat, title) {
  const bullets = p.rows[0].bullets.map(b => b.replace(/\s+/g, ' ').trim()).filter(Boolean), all = bullets.join(' \n ');
  const seen = new Set(), details = [];
  for (const b of bullets) { const k = b.toLowerCase().replace(/[^a-z0-9]/g, ''); if (DROP.test(b) || k.length < 6 || seen.has(k)) continue; seen.add(k); details.push(b.length > 420 ? b.slice(0, b.lastIndexOf('. ', 420) + 1 || 420) : b); }
  const n = '(\\d+(?:\\.\\d+)?)\\s*(?:"|”|in\\.?|inches)?\\s*';
  const w = new RegExp(n + '[WL]\\s*[xX]\\s*' + n + '[DW]?\\s*[xX]\\s*' + n + 'H', '').exec(all);
  const raw = p.rows[0].inches;
  let size = null;
  if (w) size = {width: +w[1], depth: +w[2], height: +w[3]};
  else if (raw && raw.width && raw.length && raw.height && !/\d"?\s*[WLHD]?\s*[xX]\s*\d/.test(all)) size = {width: Math.max(raw.width, raw.length), depth: Math.min(raw.width, raw.length), height: raw.height};
  return {details, size, pounds: p.rows[0].pounds || null, material: material(p, all, cat, title), made_to_order: /made to order/i.test(all), assembly: /no assembly/i.test(all) ? 'none' : /assembl/i.test(all) ? 'required' : null,
    indoor_only: /indoor use only/i.test(all), bulb_included: /bulbs? included|\(\d\) .*bulb|with .*bulbs?\b/i.test(all + ' ' + p.base)};
}
const UPHOLSTERED = new Set(['sofas', 'chairs', 'ottomans', 'stools', 'headboards']), SOFT = new Set(['pillows', 'throws', 'sheets', 'bedding', 'towels', 'outdoor-cushions', 'rugs']), JEWELRY = new Set(['rings', 'earrings', 'necklaces', 'bracelets']);
function material(p, all, cat, title) {
  if (JEWELRY.has(cat)) return /platinum-plated|sterling|silver/i.test(title) && !/gold/i.test(title.replace(/gold (plated|over)/i, '')) ? 'Sterling silver' : /over sterling|plated|filled/i.test(title) ? 'Gold-plated' : /\b1[048]k\b/i.test(title) ? 'Gold' : 'Sterling silver';
  const m = (p.rows[0].material || []).join(' ').toLowerCase(), t = (m + ' ' + p.base + ' ' + all).toLowerCase();
  const list = [['Faux leather', /faux[- ]leather/], ['Faux fur', /faux fur/], ['Suede', /suede/], ['Leather', /leather/], ['Jute', /jute/], ['Wool', /\bwool\b/], ['Velvet', /velvet/], ['Teak', /teak/], ['Wicker', /wicker/], ['Stoneware', /stoneware/], ['Ceramic', /ceramic|earthenware/], ['Glass', /glass/], ['Marble', /marble/],
    ['Gold', /\b1[048]k\b|gold/], ['Sterling silver', /sterling/], ['Linen', /linen/], ['Cotton', /cotton/], ['Polyester', /polyester|polypropylene/], ['Metal', /metal|iron|steel|alumin|brass/], ['Wood', /wood|pine|oak|walnut|mdf/], ['Canvas', /canvas/], ['Paper', /paper/]];
  const hard = new Set(['Metal', 'Wood', 'Glass', 'Gold', 'Marble', 'Paper', 'Ceramic', 'Stoneware', 'Teak', 'Sterling silver', 'Canvas']);
  const fits = ([name]) => (name !== 'Gold' && name !== 'Sterling silver') && !(SOFT.has(cat) && hard.has(name)) && !(UPHOLSTERED.has(cat) && hard.has(name) && !/wood|metal|pine|steel|iron/i.test(title));
  const named = list.filter(fits).find(([, r]) => r.test(title.toLowerCase()));
  const first = named || list.filter(fits).find(([, r]) => r.test(m)) || list.filter(fits).find(([, r]) => r.test(t));
  return first ? first[0] : UPHOLSTERED.has(cat) || SOFT.has(cat) ? 'Fabric' : null;
}

// ---- category ----
function category(p, title) {
  const t = title.toLowerCase(), has = (...w) => w.some(x => t.includes(x));
  switch (p.type) {
    case 'RUG': return 'rugs'; case 'WALL_ART': return 'wall-art'; case 'LAMP': return has('floor') ? 'floor-lamps' : 'table-lamps';
    case 'LIGHT_FIXTURE': return has('sconce', 'wall', 'vanity') ? 'wall-lights' : 'ceiling-lights';
    case 'HOME_MIRROR': return 'mirrors'; case 'CLOCK': return 'clocks'; case 'VASE': return has('planter') ? 'planters' : 'vases'; case 'PLANTER': return has('vase') ? 'vases' : 'planters'; case 'PILLOW': return 'pillows';
    case 'HEADBOARD': case 'BED': return has('headboard') && !has('bed with') ? 'headboards' : 'beds'; case 'STOOL_SEATING': return 'stools'; case 'DESK': return has('bookcase') ? 'storage' : 'desks';
    case 'SHELF': case 'DRESSER': case 'CABINET': return 'storage'; case 'HANDBAG': return 'bags';
    case 'SHOES': case 'BOOT': case 'SANDAL': return has("men's") && !has("women's") ? 'mens-shoes' : 'womens-shoes';
    case 'EARRING': case 'FINEEARRING': return 'earrings'; case 'NECKLACE': return 'necklaces';
    case 'FINENECKLACEBRACELETANKLET': case 'FINERING': case 'RING': return has('bracelet') ? 'bracelets' : has('necklace', 'pendant') ? 'necklaces' : 'rings';
    case 'HOME': case 'HOME_BED_AND_BATH': return has('pillow') ? 'pillows' : has('towel') ? 'towels' : has('sheet') ? 'sheets' : has('throw') ? 'throws' : 'bedding';
  }
  if (p.store === 'porchlight') return has('cushion') && !has('loveseat with') && !has('sectional') && !has('motion') ? 'outdoor-cushions' : 'outdoor-furniture';
  if (p.type === 'TABLE') return has('nightstand', 'console', 'garden stool') ? (has('garden stool') ? 'tables' : 'storage') : 'tables';
  if (has('ottoman', 'pouf')) return 'ottomans';
  if (has('sofa', 'loveseat', 'sectional', 'love seat')) return 'sofas';
  return 'chairs';
}

// ---- options ----
const WOMEN = ['5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '11'], MEN = ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12', '13'];
function feet(s) {
  const t = s.replace(/''/g, '"').replace(/ ?Foot$/, '').replace(/[WL]/g, ''), side = x => { const m = /^(\d+)'?\s*(?:(\d+)"?)?$/.exec(x.trim()); return m ? +m[1] + (m[2] ? +m[2] / 12 : 0) : null; };
  if (/round/i.test(t)) return null;
  const [a, b] = t.replace(/oval/i, '').split(/x/i).map(side); if (!a || !b) return null;
  const f = v => { const ft = Math.floor(v + 1e-6), inch = Math.round((v - ft) * 12); return ft + "'" + (inch ? ' ' + inch + '"' : ''); }, lo = Math.min(a, b), hi = Math.max(a, b);
  return {label: f(lo) + ' x ' + f(hi), area: lo * hi};
}
function sizes(p, cat, title) {
  if (cat === 'womens-shoes') return {values: WOMEN, made: true}; if (cat === 'mens-shoes') return {values: MEN, made: true};
  if (cat === 'rings') return /Set of 3|Three/.test(title) ? {values: ['6', '7', '8', '9'], made: true} : {values: ['5', '6', '7', '8', '9'], made: true};
  const flat = p.rows.flatMap(r => r.size);
  if (cat === 'rugs') { const m = new Map(); for (const s of flat) { const f = feet(s); if (f && ![...m.values()].some(a => Math.abs(a - f.area) < 3)) m.set(f.label, f.area); } const v = [...m].sort((a, b) => a[1] - b[1]); return {values: v.map(x => x[0]), areas: v.map(x => x[1])}; }
  if (cat === 'pillows') { const v = [...new Set(flat.map(s => { const m = /(\d+)[^\d]+(\d+)/.exec(s); return m ? Math.min(+m[1], +m[2]) + '" x ' + Math.max(+m[1], +m[2]) + '"' : null; }).filter(Boolean))].sort(); return {values: v, areas: v.map(s => { const m = /(\d+)" x (\d+)/.exec(s); return m[1] * m[2] / 300; })}; }
  if (cat === 'beds' || cat === 'headboards' || cat === 'sheets' || cat === 'bedding') { const o = ['Twin', 'Full', 'Queen', 'King', 'Cal King'], v = o.filter(x => flat.includes(x)); return {values: v}; }
  return {values: []};
}

// ---- price: a range per category in dollars, moved by size, material and store level ----
const RANGE = {rugs: [28, 44], 'wall-art': [48, 165], 'floor-lamps': [89, 210], 'table-lamps': [42, 128], 'wall-lights': [44, 138], 'ceiling-lights': [79, 268], mirrors: [59, 198], clocks: [38, 96], vases: [24, 72], planters: [18, 64], pillows: [26, 52], headboards: [229, 520], beds: [420, 980],
  stools: [98, 219], desks: [189, 429], storage: [119, 459], bags: [68, 158], 'womens-shoes': [58, 148], 'mens-shoes': [72, 168], earrings: [24, 88], necklaces: [28, 96], bracelets: [42, 110], rings: [48, 140], towels: [44, 78], sheets: [79, 189], throws: [48, 98], bedding: [38, 128],
  'outdoor-cushions': [58, 148], 'outdoor-furniture': [139, 620], tables: [119, 379], ottomans: [149, 389], sofas: [890, 1890], chairs: [269, 690]};
const carat = t => { const m = /(\d+(?: \d\/\d)?|\d\/\d) ct$/.exec(t); if (!m) return 0; return m[1].split(' ').reduce((n, x) => n + (x.includes('/') ? x[0] / x[2] : +x), 0); };
function priced(p, cat, title, store, r, s) {
  const [lo, hi] = RANGE[cat], base = lo + (hi - lo) * r(); let v = base * store.price.level;
  if (/leather/i.test(title) && (cat === 'sofas' || cat === 'chairs')) v *= 1.4;
  if (/sectional/i.test(title)) v *= 1.6; if (/loveseat|love seat/i.test(title)) v *= 0.75; if (/king/i.test(title) && (cat === 'beds' || cat === 'headboards')) v *= 1.15; if (/dining chair|armless/i.test(title)) v *= 0.55; if (/9-piece/i.test(title)) v *= 2.2; if (/umbrella|table/i.test(title) && cat === 'outdoor-furniture') v *= 0.8;
  if (/14k|18k|platinum/i.test(title) && !/plated|filled|over/i.test(title)) v = 290 + 260 * r(); else if (/10k/i.test(title)) v = 170 + 150 * r();
  if (/diamond/i.test(title)) v += carat(title) * (/lab-grown/i.test(title) ? 1150 : 2300) + (/ring|band/i.test(title) ? 60 : 0);
  if (cat === 'womens-shoes' && /thigh|knee|boot/i.test(title)) v *= 1.25;
  const end = x => { const step = x < 100 ? 1 : x < 400 ? 5 : 10, d = Math.max(step, Math.round(x / step) * step); return cents(d * 100 - (store.price.ending ? (x < 100 ? 5 : 100) : 0)); };
  if (cat === 'rugs') { const unit = v / store.price.level / 36 * store.price.level; return (s.areas && s.areas.length ? s.areas : [p.area || 40]).map(a => end((30 + a * unit * 9.2) * 1)); }
  if (cat === 'pillows' && s.values.length > 1) return s.areas.map(a => end(v * (0.75 + 0.25 * a)));
  if (s.values.length > 1 && ['beds', 'headboards', 'sheets', 'bedding'].includes(cat)) return s.values.map((_, i) => end(v * (0.86 + 0.13 * i)));
  return [end(v)];
}
const OVERSIZE = new Set(['sofas', 'beds']);

const outStores = stores.map(s => ({store_id: s.key === 'slipware' ? 'tuffet' : s.key, name: s.name, prefix: s.prefix, city: s.city, tagline: s.tagline, about: s.about,
  terms: {shipping: {processing_days: s.terms.shipping.processing_days, methods: s.terms.shipping.methods.map(([id, name, price, a, b]) => ({method_id: id, name, price_cents: price, days: [a, b]})), free_over_cents: s.terms.shipping.free_over || null, oversize_fee_cents: s.terms.shipping.oversize_fee, no_ship_states: s.terms.shipping.no_ship_states, made_to_order_days: s.terms.shipping.made_to_order_days},
    returns: {window_days: s.terms.returns.window_days, label: s.terms.returns.label, label_fee_cents: s.terms.returns.label_fee, restocking_percent: s.terms.returns.restocking_percent, refund_to: s.terms.returns.refund_to, final_sale: {on_sale: s.terms.returns.final_sale_on_sale, categories: s.terms.returns.final_sale_categories}, holiday: s.terms.returns.holiday},
    cancellation: s.terms.cancellation, claims: s.terms.claims},
  codes: s.codes.map(c => ({code: c.code, description: c.description, kind: c.kind, value: c.value, min_subtotal_cents: c.min_subtotal, starts_at: c.starts_at, ends_at: c.ends_at, first_order_only: c.first_order_only, once: c.once, excludes_sale: c.excludes_sale}))}));

const used = new Map(), products = [], reviews = [], slug = t => t.toLowerCase().replace(/['’"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const p of source) {
  const store = stores.find(s => s.key === p.store), store_id = store.key === 'slipware' ? 'tuffet' : store.key, r = rng('product:' + p.key);
  let title = cleanTitle(p); const cat = category(p, title), f = facts(p, cat, title), s = sizes(p, cat, title);
  const colors = p.colors.map(c => ({slot: c.slot, name: cleanColor(c.name)})), named = colors.filter(c => c.name);
  if (['wall-art', 'mirrors'].includes(cat) && colors.length === 1 || /^(glass|buffet|multi.*)$/i.test(colors[0].name || '') && colors.length === 1) colors[0].name = null;
  { const seen = new Set(); for (const c of named) { if (seen.has(c.name)) c.name = null; else seen.add(c.name); } }
  const nameKey = t => store_id + '|' + t.toLowerCase();
  if (used.has(nameKey(title))) { const extra = [colors[0].name, f.material, s.values[0]].find(x => x && !title.includes(x) && !used.has(nameKey(title + ', ' + x))) || die('Two products share a name: ' + p.key + ' ' + title); title += ', ' + extra; }
  used.set(nameKey(title), 1);
  let id = slug(title).split('-').slice(0, 7).join('-').replace(/(-(and|or|with|in|of|the|for|to|on|a|at|clear|up))+$/, ''); if (products.some(x => x.product_id === id)) id += '-' + store.prefix.toLowerCase(); let n = 2; const stem = id; while (products.some(x => x.product_id === id)) id = stem + '-' + n++;
  const pics = pictures.filter(x => x.key === p.key), colorValues = colors.filter(c => c.name).map(c => ({name: c.name, picture: p.key + '-' + c.slot + '.webp'}));
  const prices = priced(p, cat, title, store, r, s), sizeValues = s.values.length > 1 || ['womens-shoes', 'mens-shoes', 'rings'].includes(cat) ? s.values : [];
  const single = !sizeValues.length && s.values.length === 1 ? s.values[0] : null;
  const variants = [];
  const cols = colorValues.length > 1 ? colorValues.map(c => c.name) : [null], szs = sizeValues.length ? sizeValues : [null];
  for (const c of cols) for (const [i, z] of szs.entries()) {
    const x = r(), edge = z && ['womens-shoes', 'mens-shoes', 'rings'].includes(cat) && (i === 0 || i === szs.length - 1);
    const stock = x < (edge ? 0.3 : 0.07) ? 0 : x < 0.22 ? 1 + Math.floor(r() * 3) : 4 + Math.floor(r() * (OVERSIZE.has(cat) ? 9 : 40));
    variants.push({variant_id: [id, c && slug(c), z && slug(z.replace('.', '-').replace(/ x /g, 'x').replace(/' ?/g, 'ft').replace(/"/g, 'in'))].filter(Boolean).join('.'), color: c, size: z, price_cents: prices[Math.min(i, prices.length - 1)], stock});
  }
  if (new Set(variants.map(v => v.variant_id)).size !== variants.length) die('Variant IDs collide in ' + p.key);
  const oversize = OVERSIZE.has(cat) || (['storage', 'desks', 'outdoor-furniture', 'tables', 'headboards'].includes(cat) && (f.pounds || 0) >= 70);
  const product = {product_id: id, store_id, title, category: cat, options: [...(colorValues.length > 1 ? [{name: 'Color', values: colorValues.map(c => c.name)}] : []), ...(sizeValues.length ? [{name: 'Size', values: sizeValues}] : [])], color: colorValues.length === 1 ? colorValues[0].name : null, size_note: single,
    description: f.details[0] || title + '.', details: f.details.slice(1, 8), material: f.material, dimensions_in: f.size, weight_lb: f.pounds, made_to_order: f.made_to_order, assembly: f.assembly, indoor_only: f.indoor_only, bulb_included: f.bulb_included, oversize,
    pictures: [...colorValues.map(c => ({file: c.picture, color: c.name})), ...pics.filter(x => !colorValues.some(c => c.picture === x.file)).map(x => ({file: x.file, color: null}))], variants};
  if (!product.pictures.length) die('No picture for ' + p.key);
  products.push(product);
  reviews.push(...reviewsFor(product, rng('reviews:' + p.key), store.terms.returns.window_days > 0));
}
const files = {'data/catalog/stores.json': outStores, 'data/catalog/products.json': products, 'data/catalog/reviews.json': reviews};
let bad = 0;
for (const [f, rows] of Object.entries(files)) {
  const text = '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n', at = path.join(root, f);
  if (check) { if (!fs.existsSync(at) || fs.readFileSync(at, 'utf8') !== text) { console.error('Out of date: ' + f); bad = 1; } } else { fs.mkdirSync(path.dirname(at), {recursive: true}); fs.writeFileSync(at, text); }
}
console.log(outStores.length + ' stores, ' + products.length + ' products, ' + products.reduce((n, p) => n + p.variants.length, 0) + ' variants, ' + reviews.length + ' reviews' + (check ? (bad ? '' : ' (up to date)') : ''));
process.exit(bad);

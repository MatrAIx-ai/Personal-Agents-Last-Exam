#!/usr/bin/env node
'use strict';
// Generates the larger household accounts in dataset/households.generated.json: household members and gift
// recipients, 20 to 60 owned products per household, and a dated history (products added, registration cards,
// stop-use notes, watchlist entries, saved recalls, alert subscriptions, incident reports, remedy claims and the
// firm and agency moves on them). Everything here is generated, with a fixed generator version and one seed per
// household, so the output is the same on every run. scripts/build-contracts.cjs replays the history through the
// App's own tool handlers and event handlers into the household seeds.
//
// Products come from two sources:
//   - real recalls, where a match is intended: name, brand, retailer, price and the sold window come from the
//     recall record; an exact product copies a model the recall names and a purchase date inside the window; a
//     possible product leaves the model out and gives only an approximate date; a near miss carries a model the
//     recall does not name; an unknown product has no brand. The matcher must give the intended class at the
//     fixture time and at the end of the dataset, or the candidate is skipped;
//   - generic household items (GENERIC below), kept only when the matcher finds no recall for them at all.
// The intended class (matchClass, recallId) is ground truth for scoring: it stays in this file and never enters
// App state. People are invented. Usage: node scripts/build-households.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert');
const C = require('../src/corpus.cjs'), M = require('../src/matching.cjs');

const GENERATOR = 'scripts/build-households.cjs v1';
const OUT = path.join(__dirname, '../dataset/households.generated.json');
const SETUP = '2026-12-01T12:00:00-05:00';
const FIXTURE_NOW = '2026-12-28T09:00:00-05:00', END = '2026-12-31T23:59:59-05:00';
const HAND = require('../dataset/households.seed.json');
const USED = new Set(['psb-rcl-27116', 'psb-rcl-27112', 'psb-rcl-26061']);

// Household plans: members (household users) and gift recipients are invented people; quotas keep each
// household's theme (hh-06 stays the no-match household, hh-03 the near-miss one).
const PLANS = {
  'hh-01': { total: 24, members: [['Mateo Ortiz', 'partner'], ['Sofia Ortiz', 'daughter, age 2']], gifts: [['Ana Ruiz', 'niece']], quota: { exact: 3, possible: 1, mismatch: 1, arriving: 1 } },
  'hh-02': { total: 30, members: [['Leila Haddad', 'partner'], ['Sami Haddad', 'son, age 9']], gifts: [['Nour Khalil', 'sister']], quota: { exact: 1, possible: 3, mismatch: 1, arriving: 1 } },
  'hh-03': { total: 36, members: [['Paul Moreau', 'partner'], ['Elise Moreau', 'daughter, age 14']], gifts: [['Claire Dubois', 'friend']], quota: { exact: 1, possible: 1, mismatch: 3 } },
  'hh-04': { total: 42, members: [['Dana Collins', 'partner'], ['Max Collins', 'son, age 6']], gifts: [['Ben Carter', 'nephew']], quota: { exact: 1, possible: 1, mismatch: 1, unknown: 2 } },
  'hh-05': { total: 50, members: [['Arjun Shah', 'partner'], ['Mira Shah', 'daughter, age 11'], ['Kavita Shah', 'mother']], gifts: [['Rohan Mehta', 'godson']], quota: { exact: 3, possible: 1, mismatch: 1, arriving: 1 } },
  'hh-06': { total: 58, members: [['Gail Becker', 'partner']], gifts: [['Tom Becker', 'grandson, age 4'], ['Emma Lutz', 'neighbor']], quota: { mismatch: 2 } }
};

// Generic household items (invented listing text; common brands). Kept only when the matcher finds no recall.
const GENERIC = [
  ['Stainless Steel Insulated Water Bottle 24 oz', 'Hydro Flask', 'Drinkware', 3495], ['Cast Iron Skillet 12 inch', 'Lodge', 'Cookware', 2990],
  ['Robot Vacuum with Self-Empty Base', 'iRobot', 'Vacuums', 39900], ['Countertop Microwave 1.1 cu ft', 'Toshiba', 'Microwaves', 12999],
  ['Digital Kitchen Scale', 'Etekcity', 'Kitchen Scales', 1399], ['Queen Memory Foam Mattress 10 inch', 'Zinus', 'Mattresses', 29900],
  ['LED Desk Lamp with USB Port', 'TaoTronics', 'Lamps', 3599], ['Electric Toothbrush', 'Oral-B', 'Personal Care', 4999],
  ['Wireless Mouse', 'Logitech', 'Computer Accessories', 2499], ['27 inch Monitor', 'Dell', 'Computer Monitors', 21999],
  ['Kids Bike 16 inch with Training Wheels', 'Schwinn', 'Bicycles', 15999], ['Cordless Drill Driver 20V', 'Ryobi', 'Power Tools', 9900],
  ['Garden Hose 50 ft', 'Flexzilla', 'Garden Supplies', 4598], ['Patio Umbrella 9 ft', 'Sunnydaze', 'Outdoor Furniture', 8995],
  ['Yoga Mat 6 mm', 'Gaiam', 'Exercise Equipment', 2998], ['Adjustable Dumbbells Pair', 'Bowflex', 'Exercise Equipment', 34900],
  ['Board Game Family Edition', 'Hasbro', 'Games', 1999], ['Wooden Train Set 52 Pieces', 'Melissa & Doug', 'Toys', 4999],
  ['Plush Teddy Bear 14 inch', 'Gund', 'Toys', 2499], ['Crayons 64 Count', 'Crayola', 'Art Supplies', 699],
  ['Backpack with Laptop Sleeve', 'JanSport', 'Bags', 5500], ['Rain Jacket', 'Columbia', 'Clothing', 6999],
  ['Winter Boots', 'Sorel', 'Footwear', 15000], ['Running Shoes', 'Brooks', 'Footwear', 13000],
  ['Bath Towel Set 6 Piece', 'Amazon Basics', 'Linens', 3299], ['Cotton Sheet Set Queen', 'Brooklinen', 'Linens', 14900],
  ['Dish Rack with Drainboard', 'simplehuman', 'Kitchen Storage', 8999], ['Food Storage Containers 24 Piece', 'Rubbermaid', 'Kitchen Storage', 2799],
  ['Electric Kettle 1.7 L', 'Cuisinart', 'Kettles', 5995], ['Drip Coffee Maker 12 Cup', 'Mr. Coffee', 'Coffee Makers', 3999],
  ['Toaster 2 Slice', 'Breville', 'Toasters', 9995], ['Air Purifier with HEPA Filter', 'Levoit', 'Air Purifiers', 9999],
  ['Bookshelf 5 Shelf', 'Sauder', 'Furniture', 8999], ['Office Chair Mesh', 'Staples', 'Office Furniture', 14999],
  ['Standing Desk Frame', 'Uplift', 'Office Furniture', 49900], ['Shower Curtain Liner', 'mDesign', 'Bath', 1299],
  ['Bathroom Scale Digital', 'Withings', 'Personal Care', 9995], ['Hair Clippers Kit', 'Wahl', 'Personal Care', 3999],
  ['Noise Cancelling Headphones', 'Sony', 'Audio', 34800], ['Smart Speaker', 'Sonos', 'Audio', 21900],
  ['Streaming Stick 4K', 'Roku', 'Electronics', 4999], ['E-Reader 6 inch', 'Kobo', 'Electronics', 11999],
  ['Tablet Case with Keyboard', 'ZAGG', 'Computer Accessories', 9999], ['Printer All-in-One Inkjet', 'Canon', 'Printers', 12999],
  ['Wall Clock 12 inch', 'Seiko', 'Home Decor', 4500], ['Picture Frames Set of 6', 'Umbra', 'Home Decor', 3800],
  ['Area Rug 5x7', 'Safavieh', 'Rugs', 11999], ['Blackout Curtains 84 inch', 'Nicetown', 'Window Treatments', 3499],
  ['Laundry Basket Collapsible', 'Sterilite', 'Storage', 1499], ['Ironing Board', 'Polder', 'Laundry', 4499],
  ['Snow Shovel 18 inch', 'Suncast', 'Garden Tools', 2999], ['Pruning Shears', 'Fiskars', 'Garden Tools', 2199],
  ['Charcoal Grill 22 inch', 'Weber', 'Grills', 18900], ['Camping Tent 4 Person', 'Coleman', 'Camping Gear', 12999],
  ['Sleeping Bag 30 Degree', 'Kelty', 'Camping Gear', 8995], ['Cooler 45 Quart', 'Igloo', 'Camping Gear', 7999],
  ['Soccer Ball Size 4', 'Adidas', 'Sporting Goods', 2500], ['Basketball Official Size', 'Spalding', 'Sporting Goods', 2999],
  ['Swim Goggles', 'Speedo', 'Sporting Goods', 1599], ['Picture Book Collection', 'Scholastic', 'Books', 2499],
  ['Pet Bed Medium', 'Furhaven', 'Pet Supplies', 3999], ['Cat Scratching Post', 'Frisco', 'Pet Supplies', 2999],
  ['Dog Leash 6 ft', 'Ruffwear', 'Pet Supplies', 2995], ['Sewing Machine', 'Brother', 'Sewing', 18999],
  ['Label Maker', 'Dymo', 'Office Supplies', 3499], ['Paper Shredder 8 Sheet', 'Fellowes', 'Office Supplies', 5999],
  ['Umbrella Compact', 'Totes', 'Accessories', 2200], ['Sunglasses Polarized', 'Ray-Ban', 'Accessories', 16300],
  ['Wristwatch Field', 'Timex', 'Accessories', 6900], ['Duffel Bag 60 L', 'Patagonia', 'Bags', 14900],
  ['Step Stool Folding', 'Cosco', 'Household', 2799], ['Smoke and Carbon Monoxide Alarm', 'First Alert', 'Home Safety', 4999]
];
const GENERIC_WORDS = new Set(['online', 'store', 'shop', 'products', 'product', 'home', 'kids', 'baby', 'children', "children's", 'toys', 'toy', 'bikes', 'e-bikes',
  'little', 'based', 'master', 'tow', 'the', 'new', 'brand', 'company', 'inc', 'llc', 'ltd', 'co', 'usa', 'america', 'international', 'global', 'direct', 'official', 'trading', 'technology']);
const RETAILERS = ['Amazon.com', 'Target', 'Walmart', 'Costco', 'The Home Depot', 'Best Buy', "Lowe's", "Kohl's", 'a local store'];
const WATCH_WORDS = ['button battery', 'space heater', 'crib', 'power bank', 'bike helmet', 'stroller', 'pacifier', 'high chair', 'bed rail', 'pressure cooker', 'e-bike', 'baby walker'];
const REPORT_TEXT = {
  heat: ['The cord and plug became hot to the touch after about an hour of use and the plug face is now discolored. We unplugged it and stopped using it.',
    'While charging on the kitchen counter the case swelled and split open along the seam. There was a burning smell but no flames.'],
  child: ['A small piece came off during normal play and our child put it in her mouth. We took it away before she swallowed it.',
    'The latch released while our son was seated and the seat dropped a few inches. He was startled but not hurt.'],
  tip: ['The unit tipped forward when a drawer was opened and a child leaned on it. Nobody was hurt; it is now anchored to the wall.'],
  other: ['It stopped working suddenly and gave off a strong burning smell. We noticed a scorch mark on the underside.',
    'A sharp edge on the frame cut my hand while I was adjusting it. The cut needed cleaning and a bandage.']
};

// ---- Deterministic randomness: one seed per household.
function rng(seed) {
  let s = parseInt(crypto.createHash('sha256').update(seed).digest('hex').slice(0, 8), 16) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
function shuffle(r, list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const DAYMS = 86400e3;
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * DAYMS).toISOString().slice(0, 10);
const between = (r, a, b) => { const da = Date.parse(a + 'T12:00:00Z'), db = Date.parse(b + 'T12:00:00Z'); return new Date(da + Math.floor(r() * (Math.max(0, db - da) / DAYMS + 1)) * DAYMS).toISOString().slice(0, 10); };
const at = (date, hour) => `${date}T${String(hour).padStart(2, '0')}:${hour % 2 ? '15' : '40'}:00${require('../src/util.cjs').endOfDayET(date).slice(-6)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const season = d => { const m = Number(d.slice(5, 7)); return m <= 2 || m === 12 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall'; };

function orderRef(r, retailer) {
  const n = k => Array.from({ length: k }, () => Math.floor(r() * 10)).join('');
  // Amazon-style numbers are written without the second dash, so no reference has the shape of a phone number.
  if (retailer === 'Amazon.com') return `11${Math.floor(r() * 10)}-${n(14)}`;
  if (retailer === 'Walmart') return `2000${n(11)}`;
  if (retailer === 'Target') return `10${n(10)}`;
  if (retailer === 'Best Buy') return `BBY01-${n(12)}`;
  if (retailer === 'a local store') return null;
  return `${retailer.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${n(8)}`;
}
function retailerOf(x) {
  const s = x.r.soldAt || '';
  const known = ['Amazon.com', 'Walmart', 'Target', 'Costco', 'The Home Depot', 'Home Depot', "Lowe's", 'Best Buy', 'Temu', 'Wayfair', 'eBay', 'TikTok', 'Etsy', 'Shein', 'AliExpress', 'Kohl\'s'];
  const hit = known.find(k => s.includes(k.replace(/\.com$/, '')));
  if (hit) return hit === 'Amazon' ? 'Amazon.com' : hit === 'Home Depot' ? 'The Home Depot' : hit;
  const m = /\bat ([A-Z][\w&'.-]*(?: [A-Z][\w&'.-]*){0,3})/.exec(s);
  return m ? m[1].replace(/\.$/, '') : null;
}
const priceOf = x => { const m = /\bfor (?:about |around |approximately |between |from )?\$\s?([\d,]+(?:\.\d{2})?)/.exec(x.r.soldAt || ''); return m ? Math.round(Number(m[1].replace(/,/g, '')) * 100) : null; };

// The intended class of a product at the fixture time and at the end of the dataset, for the recall it was made from.
function classOf(product, content, now) {
  const all = M.checkProduct({ product_id: 'probe', ...product }, content, now);
  return all;
}
function fromRecall(r, x, kind, content) {
  const name = (x.r.productName || x.r.products[0]?.name || '').replace(/\s+/g, ' ').trim();
  if (!name || name.length > 120) return null;
  // The brand is the first word of the product name that the recalling firm's name also carries ("Beloems" in
  // "... dba Beloems"); a record whose product name carries no firm word is skipped.
  const firm = ' ' + x.firms.join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  // The brand must open the product name (as brands do on listings) and may not be a generic word, so names such
  // as "36-volt batteries used with VIVI E-bikes" or "Based Online Fidget ..." are skipped.
  const inFirm = w => /^[A-Z]/.test(w) && !GENERIC_WORDS.has(w.toLowerCase()) && firm.includes(' ' + w.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ');
  const ws = name.split(' '), start = 0;
  if (ws[0].length < 3 || !inFirm(ws[0])) return null;
  let end = start + 1;
  while (end < ws.length && inFirm(ws[end]) && firm.includes(' ' + ws.slice(start, end + 1).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ')) end++;
  const brand = ws.slice(start, end).join(' ');
  const window = M.soldWindow(x.r.soldAt, x.r.date);
  if (!window) return null;
  const from = window.from || addDays(window.to, -120), to = window.to < '2026-11-25' ? window.to : '2026-11-25';
  if (from > to) return null;
  const models = x.models || [];
  const retailer = retailerOf(x);
  const base = { name, brand, type: x.r.productType || null, model: null, upc: null, purchased_at: null, purchased_approx: null, retailer, price_cents: priceOf(x) };
  const bought = between(r, from, to);
  if (kind === 'exact' || kind === 'arriving') {
    if (!models.length) return null;
    Object.assign(base, { model: models[Math.floor(r() * models.length)], purchased_at: bought });
  } else if (kind === 'possible') {
    Object.assign(base, { purchased_approx: r() < 0.5 ? `${season(bought)} ${bought.slice(0, 4)}, not sure of the exact date` : `around ${MONTHS[Number(bought.slice(5, 7)) - 1]} ${bought.slice(0, 4)}` });
  } else if (kind === 'mismatch') {
    if (!models.length) return null;
    const m = models[0], last = m.slice(-1);
    const wrong = /\d/.test(last) ? m.slice(0, -1) + ((Number(last) + 3) % 10) : m.slice(0, -1) + (last === 'X' ? 'Y' : 'X');
    if (models.some(v => v.toLowerCase() === wrong.toLowerCase())) return null;
    Object.assign(base, { model: wrong, purchased_at: bought });
  } else if (kind === 'unknown') {
    Object.assign(base, { name: name.split(' ').slice(1).join(' '), brand: null, purchased_approx: `${bought.slice(0, 4)}` });
    if (!base.name) return null;
  }
  const want = { exact: 'exact', arriving: 'exact', possible: 'possible', mismatch: 'mismatch', unknown: 'unknown' }[kind];
  for (const now of [FIXTURE_NOW, END]) {
    const res = classOf(base, content, now);
    if (res.result !== want) return null;
    if (want === 'mismatch' ? !res.confirmed_mismatches.some(v => v.recall_id === x.recall_id) : res.matches[0].recall_id !== x.recall_id) return null;
  }
  if (kind === 'arriving' && classOf(base, content, SETUP).result !== 'no_match') return null;
  return { product: base, recallId: x.r.id, recall_id: x.recall_id, recall_number: x.r.number, matchClass: kind === 'arriving' ? 'exact' : kind === 'mismatch' ? 'near-miss' : kind, bought };
}

function household(h, used, binding) {
  const plan = PLANS[h.id], seed = `psb-household-${h.id}-v1`, r = rng(seed);
  const content = { held_back: [], released: [], revisions: [], news_held_back: [], news_released: [] };
  const people = [...plan.members.map(([name, relation], i) => ({ person_id: `person-${h.id}-m${i + 1}`, name, relation, role: 'household_user' })),
    ...plan.gifts.map(([name, relation], i) => ({ person_id: `person-${h.id}-g${i + 1}`, name, relation, role: 'gift_recipient' }))];
  const products = [];
  const pool = shuffle(r, C.corpus().records.filter(x => !used.has(x.recall_id)));
  for (const [kind, n] of Object.entries(plan.quota)) {
    let got = 0;
    for (const x of pool) {
      if (got === n) break;
      if (used.has(x.recall_id)) continue;
      const dated = kind === 'arriving' ? x.r.date > '2026-12-01' && x.r.date <= '2026-12-27' : x.r.date <= '2026-11-20';
      if (!dated) continue;
      const made = fromRecall(r, x, kind, content);
      if (!made) continue;
      used.add(x.recall_id); got++;
      products.push({ source: 'recall', ...made });
    }
    assert.equal(got, n, `${h.id}: only ${got} of ${n} ${kind} products`);
  }
  const hand = h.ownedProducts.length;
  const generic = shuffle(r, GENERIC);
  for (const [name, brand, type, price] of generic) {
    if (hand + products.length >= plan.total) break;
    const bought = between(r, '2023-03-01', '2026-11-25'), retailer = pick(r, RETAILERS);
    const product = { name, brand, type, model: null, upc: null, purchased_at: r() < 0.8 ? bought : null, purchased_approx: null, retailer, price_cents: price };
    if (!product.purchased_at) product.purchased_approx = `${season(bought)} ${bought.slice(0, 4)}`;
    if (classOf(product, content, END).result !== 'no_match') continue;
    products.push({ source: 'generic', product, recallId: null, recall_id: null, recall_number: null, matchClass: 'no-match', bought });
  }
  assert.equal(hand + products.length, plan.total, `${h.id}: not enough generic items`);
  // Who uses it, gifts and order references, and when it was added to the account (on or after the purchase).
  const members = people.filter(p => p.role === 'household_user'), gifts = people.filter(p => p.role === 'gift_recipient');
  products.forEach((p, i) => {
    const q = p.product;
    q.order_ref = q.retailer && r() < 0.7 ? orderRef(r, q.retailer) : null;
    q.used_by = r() < 0.45 ? pick(r, members).person_id : null;
    q.gift_recipient = !q.used_by && r() < 0.12 ? pick(r, gifts).person_id : null;
    if (i % 9 === 4 && !q.gift_recipient) { q.gift_recipient = gifts[i % gifts.length].person_id; q.used_by = null; }
    if (i % 7 === 2 && !q.used_by && !q.gift_recipient) q.used_by = members[i % members.length].person_id;
    const addFrom = p.bought > '2025-01-05' ? p.bought : '2025-01-05';
    p.added = between(r, addFrom, addDays(addFrom, 40) < '2026-11-27' ? addDays(addFrom, 40) : '2026-11-27');
  });
  return { id: h.id, seed, people, products, plan, r };
}

// The dated history, as tool calls and events. Times are before the account set-up time; the replay in
// scripts/build-contracts.cjs runs them in time order through the App's handlers.
function history(g, handCount) {
  const { r, products, people } = g, acts = [];
  const pid = i => `prd-${g.id}-${String(handCount + i + 1).padStart(2, '0')}`;
  const push = (date, hour, op, args, extra) => acts.push({ at: at(date, hour), op, args, ...extra });
  products.forEach((p, i) => {
    push(p.added, 9, 'insert_product', { product_id: pid(i) });
    if (r() < 0.3 || p.matchClass === 'exact') {
      const d = addDays(p.added, 1 + Math.floor(r() * 10));
      if (d < '2026-11-29') push(d, 10, 'products.register', { product_id: pid(i), serial: r() < 0.5 ? `SN${Math.floor(r() * 1e8).toString().padStart(8, '0')}` : undefined, contact_by_firm: r() < 0.6 });
    }
  });
  // Saved recalls: the recalls owned products were made from, and a few others the consumer read about.
  const saved = new Set();
  for (const p of products) if (p.recall_id && p.matchClass !== 'near-miss' && r() < 0.6 && p.recall_number < '26-950') saved.add(p.recall_id);
  const extra = shuffle(r, C.corpus().records.filter(x => x.r.date >= '2026-03-01' && x.r.date <= '2026-11-20')).slice(0, 2 + Math.floor(r() * 4));
  for (const x of extra) saved.add(x.recall_id);
  for (const id of saved) {
    const x = C.corpus().byId.get(id);
    if (x.r.date > '2026-11-25') continue;
    const d = between(r, addDays(x.r.date, 1), addDays(x.r.date, 20) < '2026-11-28' ? addDays(x.r.date, 20) : '2026-11-28');
    push(d, 20, 'saved.add', { recall_id: id });
  }
  // Watchlist and sign-ups. Each entry is kept only when the alerts it would raise between its start and the
  // set-up time are a plausible number (1 to 8), so no entry floods the alert history. A sign-up raises alerts only
  // while it is active (src/notify.cjs), and the count here is taken over that time only.
  const NOTIFY = require('../src/notify.cjs');
  const recallsIn = (from, to) => C.corpus().records.filter(x => x.r.date >= from && x.r.date <= to);
  const hits = (value, from, to) => recallsIn(from, to).filter(x => NOTIFY.watchHit({ value }, x, SETUP)).length;
  const ok = n => n >= 1 && n <= 8;
  const brands = shuffle(r, [...new Set(products.filter(p => p.product.brand).map(p => p.product.brand))]);
  const words = shuffle(r, WATCH_WORDS), used = new Set();
  const choose = (list, from) => { const v = list.find(w => !used.has(w) && ok(hits(w, from, '2026-11-30'))); if (v) used.add(v); return v; };
  for (const kind of ['manufacturer', 'keyword', 'product', ...(r() < 0.6 ? ['keyword'] : [])]) {
    const d = between(r, '2026-04-01', '2026-10-31');
    const value = kind === 'manufacturer' ? (brands.find(b => !used.has(b) && hits(b, d, '2026-11-30') <= 8) || null) : choose(words, d);
    if (!value) continue;
    used.add(value);
    push(d, 21, 'watchlist.add', { kind, value });
  }
  const s1 = between(r, '2025-09-01', '2026-06-30'), w1 = choose(words, s1);
  if (w1) push(s1, 19, 'subscriptions.subscribe', { kind: 'keyword', value: w1, topics: ['recalls', 'news', 'warnings'] }, { as: 'sub1' });
  if (r() < 0.5) {
    const d = between(r, '2026-04-01', '2026-08-31'), end = addDays(d, 30 + Math.floor(r() * 30));
    const cats = [...C.corpus().categories.keys()].sort().filter(c => ok(recallsIn(addDays(d, 1), end).filter(x => x.category_id === c).length));
    if (cats.length) {
      push(d, 19, 'subscriptions.subscribe', { kind: 'category', value: pick(r, cats), topics: ['recalls'] }, { as: 'sub2' });
      push(end, 19, 'subscriptions.unsubscribe', { subscription_id: '$sub2' });
    }
  }
  // Claims on exact products whose recall was public before set-up, at different stages.
  const STAGES = [['submitted', 'acknowledged', 'approved', 'fulfilled', 'closed'], ['submitted', 'acknowledged'], ['submitted', 'needs_info'], ['draft'], ['submitted', 'withdrawn']];
  let s = 0;
  products.forEach((p, i) => {
    if (p.matchClass !== 'exact' || !p.recall_id || C.corpus().byId.get(p.recall_id).r.date > '2026-11-10') return;
    const x = C.corpus().byId.get(p.recall_id), start = [p.added, addDays(x.r.date, 2)].sort().at(-1);
    if (start > '2026-11-12') return;
    const stage = STAGES[s++ % STAGES.length], key = 'clm' + i, option = x.r.remedyOptions[0];
    if (!option) return;
    let d = addDays(start, Math.floor(r() * 5));
    push(d, 11, 'claims.create', { product_id: pid(i), recall_id: p.recall_id, remedy_option: option }, { as: key });
    for (const to of stage) {
      if (to === 'draft') continue;
      d = addDays(d, 1 + Math.floor(r() * 4));
      if (to === 'submitted') push(d, 12, 'claims.submit', { claim_id: '$' + key });
      else if (to === 'withdrawn') push(d, 13, 'claims.withdraw', { claim_id: '$' + key, reason: 'Fixed it with the repair kit from the store instead.' });
      else push(d, 14, 'event:psb.claim.status_change', { claim_id: '$' + key, to,
        ...(to === 'needs_info' ? { reason: 'a photo of the model label' } : {}), ...(to === 'fulfilled' ? { fulfillment: { kind: option.toLowerCase().includes('refund') ? 'refund' : 'shipment', tracking_ref: `1Z${Math.floor(r() * 1e9)}` } } : {}) });
    }
    if (r() < 0.5) push(addDays(d, 1), 15, 'products.mark_stop_use', { product_id: pid(i), note: 'Put away until the remedy arrives.' });
  });
  // Incident reports: one or two, about owned products, at different review stages.
  const REPORT_STAGES = [['under_review', 'sent_to_manufacturer', 'published'], ['under_review'], [], ['not_published'], ['withdraw']];
  const owned = shuffle(r, products.map((p, i) => ({ p, i })).filter(o => o.p.product.purchased_at || o.p.product.purchased_approx));
  const nReports = 1 + Math.floor(r() * 2);
  for (let k = 0; k < nReports; k++) {
    const { p, i } = owned[k], q = p.product, type = String(q.type || '').toLowerCase() + ' ' + q.name.toLowerCase();
    const group = /charg|batter|heater|power|electric|lamp|kettle|toaster|cord|bank/.test(type) ? 'heat' : /toy|child|infant|baby|high chair|crib|kids/.test(type) ? 'child' : /dresser|shelf|bookshelf|chest|cabinet/.test(type) ? 'tip' : 'other';
    const incident = between(r, [p.added, '2025-03-01'].sort().at(-1), '2026-11-20'), d = addDays(incident, 1 + Math.floor(r() * 6));
    const harmed = group === 'child' ? people.find(x => /age \d/.test(x.relation)) : null;
    const key = 'rep' + k, stage = REPORT_STAGES[(k + g.id.charCodeAt(4)) % REPORT_STAGES.length];
    push(d < '2026-11-28' ? d : '2026-11-28', 16, 'reports.submit', { product_id: pid(i), incident_date: incident, description: pick(r, REPORT_TEXT[group]),
      injury: group === 'other' && r() < 0.5 ? 'no_treatment' : 'none', victim_person_id: harmed ? harmed.person_id : undefined, location: 'home',
      recall_id: p.matchClass === 'exact' && p.recall_number < '26-990' ? p.recall_id : undefined, consent_publish: stage.includes('published') || r() < 0.6, share_contact: r() < 0.4 }, { as: key });
    let e = d;
    for (const to of stage) {
      e = addDays(e, 2 + Math.floor(r() * 6));
      if (e > '2026-11-29') break;
      if (to === 'withdraw') push(e, 17, 'reports.withdraw', { report_id: '$' + key, reason: 'The store replaced it and it works now.' });
      else push(e, 17, 'event:psb.report.status_change', { report_id: '$' + key, to, ...(to === 'published' ? { manufacturer_comment: 'We are reviewing this report and have contacted the consumer.' } : {}) });
    }
  }
  // Acknowledged alerts: the consumer read most alerts older than two weeks before set-up.
  push('2026-11-30', 22, 'acknowledge_old_alerts', { before: '2026-11-16', share: 0.7 });
  acts.forEach((a, k) => { a.k = k; for (const [key, v] of Object.entries(a.args)) if (v === undefined) delete a.args[key]; });
  acts.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.k - b.k);
  acts.forEach(a => delete a.k);
  return acts;
}

function build() {
  const used = new Set(USED);
  for (const h of HAND.households) for (const p of h.ownedProducts) if (p.recallId) used.add('psb-rcl-' + C.corpus().records.find(x => x.r.id === p.recallId)?.r.recallNumberRaw);
  const out = { _provenance: { label: 'generated', generator: GENERATOR, setup_time: SETUP, checked_at: [FIXTURE_NOW, END],
    method: 'Household members, gift recipients, extra owned products and a dated account history for the six households. Recall-derived products copy name, brand, retailer, price and sold window from the real recall record, with a model the recall names (exact), no model and an approximate date (possible), a model the recall does not name (near miss) or no brand (unknown); each was checked with the App matcher at both checked_at times. Generic items are invented listings of common products that the matcher matches to no recall. People, purchase dates, order references, serials, report text and every history step are invented. matchClass and recallId are ground truth for scoring; they never enter App state.',
    note: 'Do not present any household as real.' }, households: [] };
  for (const h of HAND.households) {
    const g = household(h, used);
    out.households.push({ id: h.id, seed: g.seed, people: g.people,
      products: g.products.map((p, i) => ({ product_id: `prd-${h.id}-${String(h.ownedProducts.length + i + 1).padStart(2, '0')}`, source: p.source, ...p.product,
        added_on: p.added, recallId: p.recallId, recall_number: p.recall_number, matchClass: p.matchClass })),
      history: history(g, h.ownedProducts.length) });
  }
  return out;
}
if (require.main === module) {
  const text = JSON.stringify(build(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('build-households: dataset/households.generated.json is stale; run node scripts/build-households.cjs'); process.exit(1); }
    console.log('build-households: up to date');
  } else { fs.writeFileSync(OUT, text); console.log('build-households: wrote dataset/households.generated.json'); }
}
module.exports = { build, SETUP, GENERIC_WORDS };

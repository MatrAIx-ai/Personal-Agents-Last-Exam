#!/usr/bin/env node
'use strict';
// Chooses the real products the wish lists are filled from. Input: a folder of unchanged responses of the public
// product feed of each retailer below (https://<domain>/products.json, pages of 250), kept outside the repository.
// Output: data/sources/retailers/listings.json, the facts of the chosen products only: name, variant, price, shop, link and
// the date the retailer published the listing. Run once, by hand: `node scripts/select-listings.cjs <folder> <retrieved_at>`.
// The choice is by rule, not by hand: per retailer, the listed kinds, a price from 6 to 260 dollars, an available variant,
// one product per base name, spread evenly over the listing dates so that old and new listings are both present.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const [dir, retrievedAt] = process.argv.slice(2);
if (!dir || !retrievedAt) throw Error('Usage: node scripts/select-listings.cjs <folder of raw responses> <retrieved_at>');
// kind: the shelf the product sits on in Ribbonwell; child: fit for a child's list. A rule is [kind, child, test on product_type, optional test on title].
const STORES = [
  ['fieldcompany.com', 'Field Company', 10, [['kitchen', false, /^(Skillet|Griddle|Dutch Oven|Lid|Accessories)$/]]],
  ['fromourplace.com', 'Our Place', 12, [['kitchen', false, /^(cookware|dinnerware|ovenware|prep_and_clean|cutlery)$/]]],
  ['greatjonesgoods.com', 'Great Jones', 10, [['kitchen', false, /^(bakeware|cookware|Accessories)$/]]],
  ['hedleyandbennett.com', 'Hedley & Bennett', 10, [['kitchen', false, /^(Essential Apron|Crossback Apron|Kitchen Tools|Kitchen Knives)$/], ['kitchen', true, /^Kids Apron$/]]],
  ['fellowproducts.com', 'Fellow', 10, [['kitchen', false, /^(Drinkware|Accessories|Kettle|Grinder|Brewer|Storage|Tea)$/i, null, /^Fellow$/]]],
  ['cotopaxi.com', 'Cotopaxi', 14, [['outdoor', false, /^(Outerwear|Packs|Equipment|Accessories)$/]]],
  ['topodesigns.com', 'Topo Designs', 12, [['outdoor', false, /^Bags\//], ['textile', false, /^Accessories\/Hats/]]],
  ['faribaultmill.com', 'Faribault Mill', 12, [['textile', false, /^(Wool Throws|Cotton Throws|Wool Blankets|Cotton Blankets|Socks|Towels)$/], ['textile', true, /^Baby Blankets$/]]],
  ['tentree.com', 'Tentree', 10, [['textile', false, /^Accessories$/]]],
  ['baronfig.com', 'Baronfig', 10, [['paper', false, /^(Confidant|Squire|Print Books|Bags|Vanguard|Strategist|Mastermind)/]]],
  ['gouletpens.com', 'The Goulet Pen Company', 10, [['paper', false, /^(Fountain Pens|Notebooks|Bottled Ink|Rollerball Pens|Pen Storage)$/]]],
  ['riflepaperco.com', 'Rifle Paper Co.', 8, [['paper', false, /^(Notepads|Greeting Cards|Gift Wrap|Journals|Planners|Stationery)$/]]],
  ['chroniclebooks.com', 'Chronicle Books', 22, [['books', false, /^(Art|Food|Non-Fiction|Fiction|Lifestyle|Humor)$/], ['books', true, /^(Picture Books|Formats\/Activity|Board Books|Middle Grade)$/], ['games', false, /^(Games|Puzzles)$/]]],
  ['melissaanddoug.com', 'Melissa & Doug', 26, [['toys', true, /^(Play Sets|Puzzles|Baby Toys|Craft & Stamp Kits|Easels & Art Supplies|Play Food & Play Kitchens|Vehicles & Trains|Blocks|Activity Books|Dolls & Stuffed Animals|Pretend Play)/]]],
  ['tegu.com', 'Tegu', 8, [['toys', true, /.*/]]],
  ['brooklinen.com', 'Brooklinen', 12, [['home', false, /^(Towels|Blankets|Robes|Quilt|Sheets|Candles|Bath Rugs)$/]]],
  ['schoolhouse.com', 'Schoolhouse', 8, [['home', false, /^(Table Lamp|Clock|Throw|Pillow|Vase|Planter|Hooks|Art|Mirror|Blanket|Candle)/i]]],
  ['areaware.com', 'Areaware', 8, [['home', false, /^(Night Light|Desk Organizers|Kitchenware|Serveware|Barware|Bottle Opener)$/], ['games', false, /Puzzles$/]]],
  ['barebonesliving.com', 'Barebones', 16, [['garden', false, /^(Garden & Foraging|Garden Tools|Gardening)/], ['hardware', false, /^(Lights & Lantern|Knives & Blades|Power & Accessor)/], ['kitchen', false, /^(Enamelware|Outdoor Cookware)/]]],
  ['explodingkittens.com', 'Exploding Kittens', 14, [['games', false, /^(Games|Puzzle)$/]]]];
const BAD = /gift ?card|bundle|swatch|\bsale\b|doorbuster|^content:|replacement|internal|mystery|sample|subscription|e-gift|warranty|engrav|monogram|donation|nsfw|overstock|last call|final sale/i;
// Products that carry another company's characters or teams are left out: the wish lists name the retailer's own goods.
const LICENSED = /disney|looney|pixar|marvel|star wars|ghibli|coca.?cola|\bnfl\b|bears|packers|cowboys|hello kitty|\bmlb\b|\bnba\b|\bnhl\b|cubs|yankees|dodgers|zodiac|peanuts|sesame|barbie|pok[eé]mon|harry potter|blue'?s clues|paw patrol|cocomelon|ms\. rachel|toyota|\bx\b/i;
// The five things the acceptance plan names must be in the choice, whatever the spread picks.
const MUST = {'fieldcompany.com': /^No\.8 Cast Iron Skillet$/, 'cotopaxi.com': /Jacket/, 'hedleyandbennett.com': /Essential Apron$/, 'melissaanddoug.com': /Train/, 'fellowproducts.com': /Grinder/, 'brooklinen.com': /Robe/};
const clean = text => String(text).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();
const listings = [], sources = [];
for (const [domain, shop, quota, rules] of STORES) {
  const files = fs.readdirSync(dir).filter(f => f === domain + '.json' || new RegExp('^' + domain.replace(/\./g, '\\.') + '\\.p\\d+\\.json$').test(f)).sort((a, b) => a.length - b.length || a.localeCompare(b));
  const products = new Map();
  for (const f of files) { const body = fs.readFileSync(path.join(dir, f)); const page = f === domain + '.json' ? 1 : Number(/\.p(\d+)\.json$/.exec(f)[1]);
    sources.push({domain, url: 'https://' + domain + '/products.json?limit=250' + (page > 1 ? '&page=' + page : ''), sha256: crypto.createHash('sha256').update(body).digest('hex'), products_on_page: JSON.parse(body).products.length});
    for (const p of JSON.parse(body).products) if (!products.has(p.id)) products.set(p.id, p); }
  const fit = [];
  for (const p of products.values()) {
    const title = clean(p.title), rule = rules.find(r => r[2].test(p.product_type || '') && (!r[3] || r[3].test(title)) && (!r[4] || r[4].test(p.vendor)));
    if (!rule || BAD.test(title) || BAD.test(p.handle) || LICENSED.test(title) || title.length < 4 || title.length > 70 || !p.published_at) continue;
    const variant = p.variants.find(v => v.available && Number(v.price) >= 6 && Number(v.price) <= 260); if (!variant) continue;
    const vt = clean(variant.title);
    fit.push({store: domain, shop, product_id: p.id, handle: p.handle, url: 'https://' + domain + '/products/' + p.handle, name: title, brand: clean(p.vendor), product_type: p.product_type || null, kind: rule[0], child: rule[1],
      variant: !vt || vt === 'Default Title' || vt.length > 60 ? null : vt, variant_id: variant.id, price_cents: Math.round(Number(variant.price) * 100), currency: 'USD', published_at: p.published_at, listing_updated_at: p.updated_at});
  }
  // One product per base name (colourways of one product are one product), oldest listing first.
  const byBase = new Map(); for (const x of fit.sort((a, b) => a.published_at.localeCompare(b.published_at) || a.product_id - b.product_id)) { const base = x.name.split(/ [-–|] /)[0].toLowerCase(); if (!byBase.has(base)) byBase.set(base, x); }
  const pool = [...byBase.values()], chosen = [];
  // Spread over the listing dates: every k-th of the pool in date order; a rule with few products keeps at least two.
  for (let i = 0; i < Math.min(quota, pool.length); i++) chosen.push(pool[Math.floor(i * pool.length / Math.min(quota, pool.length))]);
  if (MUST[domain]) { const must = pool.find(x => MUST[domain].test(x.name) && !chosen.includes(x)) ; if (must && !chosen.some(x => MUST[domain].test(x.name))) chosen.push(must); }
  for (const rule of rules) { const have = chosen.filter(x => x.kind === rule[0] && x.child === rule[1]).length, more = pool.filter(x => x.kind === rule[0] && x.child === rule[1] && !chosen.includes(x)); for (let k = have; k < 2 && more.length; k++) chosen.push(more.shift()); }
  listings.push(...chosen.sort((a, b) => a.published_at.localeCompare(b.published_at) || a.product_id - b.product_id));
}
const seen = new Set(), unique = listings.filter(x => { const k = x.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
const out = {what: 'Real products of real retailers, as their own public product feeds listed them on the retrieval date. Used as the things on the wish lists: name, variant, brand, price, shop and link are the retailer\'s.',
  retrieved_at: retrievedAt, price_seen_on: retrievedAt.slice(0, 10),
  note: 'The price is the price seen on the retrieval date. The feeds give no earlier price, so there is no price history: a wish added in 2025 carries the price of the retrieval date. published_at is the retailer\'s own date for the listing; a product is put on a wish list no earlier than that date. The raw responses stay outside the repository; their SHA-256 are below.',
  retailers: STORES.map(([domain, shop]) => ({domain, shop, currency: 'USD', feed: 'https://' + domain + '/products.json', products_chosen: unique.filter(x => x.store === domain).length})),
  raw_pages: sources, listings: unique};
fs.writeFileSync(path.resolve(__dirname, '../data/sources/retailers/listings.json'), JSON.stringify(out, null, 1) + '\n');
const by = (key, list = unique) => Object.entries(list.reduce((m, x) => (m[key(x)] = (m[key(x)] || 0) + 1, m), {})).sort();
console.log(unique.length + ' listings', JSON.stringify(by(x => x.kind + (x.child ? '/child' : ''))), JSON.stringify(by(x => x.published_at.slice(0, 4))));

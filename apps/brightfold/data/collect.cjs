'use strict';

// Collects the public price book, fees, turnaround times and service areas that BrightFold's
// evaluation data is built on, from the public pages of Rinse (rinse.com), the laundry service the
// App mirrors, for its San Francisco Bay Area market. Sources are Internet Archive captures of the
// San Francisco market page, of its dry-cleaning and laundry pages and of the public pricing endpoint
// those pages call, plus the live endpoint and FAQ. Besides the visible text, a page's schema.org
// structured data ("Dry Cleaning Price List") gives the full garment price list.
//
// Usage: node data/collect.cjs --raw <dir> [--fetch] [--refresh-live] [--restore-pages <pages>] [--allow-changes]
//        node data/collect.cjs --raw <dir> --check
//        node data/collect.cjs --raw <dir> --parsed
//   --fetch          download every source not yet in <dir> (read-only GET requests)
//   --refresh-live   also read the live endpoint and FAQ again
//   --restore-pages  put pages downloaded again into <pages> (as <id>.html, e.g. from the archive URL in
//                    public-sources.json) back in place of their excerpts, so the excerpts are rebuilt; a page
//                    is used only when its SHA-256 equals the one recorded when it was first fetched
//   --allow-changes  let a run change or drop values of observations already in public-sources.json (without
//                    it such a run stops and writes nothing)
//   --check          extract from <dir> as it is and compare with public-sources.json; writes nothing
//   --parsed         only write <dir>/parsed.jsonl, the records as read, for the env-real-data statistics
//   Writes data/public-sources.json. Raw pages stay in <dir>, outside the App: after extraction each
//   HTML page is replaced by an excerpt of the passages the values come from, so customer reviews,
//   testimonials and customer statistics on those pages are not kept. An excerpt reads back to the same
//   values (--check). The sha256 of the bytes as fetched is recorded for every source.

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'data/public-sources.json');
const CITY_PAGE = 'https://www.rinse.com/dry-cleaning-laundry-service-san-francisco/';
// The San Francisco service pages the market page links to ("Dry cleaning / Laundry"); until 2025 the
// dry-cleaning one carries the full San Francisco price list, not only the five "from" prices.
const SEO_DC_PAGE = 'https://www.rinse.com/dry-cleaning/san-francisco/';
const SEO_LF_PAGE = 'https://www.rinse.com/laundry/san-francisco/';
const PRICING_API = zip => 'https://www.rinse.com/api/serviced-zip-codes/' + zip + '/pricing/';
const FAQ_PAGE = 'https://www.rinse.com/faqs/pick-up-and-delivery/what-if-i-need-to-cancel-my-rinse/';
const archive = (ts, url) => 'https://web.archive.org/web/' + ts + 'id_/' + url;
const stampOf = ts => ts.slice(0, 4) + '-' + ts.slice(4, 6) + '-' + ts.slice(6, 8) + 'T' + ts.slice(8, 10) + ':' + ts.slice(10, 12) + ':' + ts.slice(12, 14) + 'Z';

// Every Internet Archive capture of the San Francisco market page from December 2024 to November 2026
// (CDX query, collapsed by content digest), and every capture of the pricing endpoint for a San
// Francisco ZIP code that the archive holds for 2025-2026.
const CITY_CAPTURES = ['20241208133611', '20250108195025', '20250325030325', '20250403070512', '20250508232020', '20250601032116',
  '20250718235534', '20250720202716', '20251112121419', '20251228023458', '20260129161646', '20260206232226', '20260410100102',
  '20260421231806', '20260527162848', '20260606022236', '20260817144731', '20260902102615', '20261002161819', '20261109002711'];
const SEO_DC_CAPTURES = ['20241207052002', '20250113032657', '20250212174600', '20250405183027', '20250421174533', '20250601032116', '20250602220823',
  '20250715035101', '20250720202716', '20251015113812', '20251119103523', '20260214133810', '20260224235307', '20260401174827', '20260521195602',
  '20260902102615', '20260902102631', '20261109002854'];
const SEO_LF_CAPTURES = ['20241205184420', '20250119120922', '20250315195301', '20250402223711', '20250421200319', '20250425090227', '20250518160016',
  '20250601032116', '20250618050046', '20250720202716', '20250809144454', '20251117030441', '20251204141532', '20260117154334', '20260204012207',
  '20260215072744', '20260326073602', '20260517052755', '20260610180623', '20260812232145', '20260902102612', '20261002161818', '20261109002711'];
const API_CAPTURES = [['20260401174807', '94102'], ['20260505204935', '94102'], ['20260902102541', '94118'], ['20260902102557', '94103'],
  ['20261002161743', '94102']];
const LIVE = [{id: 'live-api-94103', kind: 'live_api', url: PRICING_API('94103')}, {id: 'live-faq', kind: 'live_page', url: FAQ_PAGE}];

const SOURCES = [
  ...CITY_CAPTURES.map(ts => ({id: 'city-' + ts.slice(0, 8), kind: 'archived_page', url: CITY_PAGE, archive_url: archive(ts, CITY_PAGE), observed_at: stampOf(ts)})),
  ...SEO_DC_CAPTURES.map(ts => ({id: 'seo-dc-' + ts, kind: 'archived_page', url: SEO_DC_PAGE, archive_url: archive(ts, SEO_DC_PAGE), observed_at: stampOf(ts)})),
  ...SEO_LF_CAPTURES.map(ts => ({id: 'seo-lf-' + ts, kind: 'archived_page', url: SEO_LF_PAGE, archive_url: archive(ts, SEO_LF_PAGE), observed_at: stampOf(ts)})),
  ...API_CAPTURES.map(([ts, zip]) => ({id: 'api-' + ts.slice(0, 8) + '-' + zip, kind: 'archived_api', url: PRICING_API(zip),
    archive_url: archive(ts, PRICING_API(zip)), observed_at: stampOf(ts), postal_code: zip})),
  ...LIVE.map(s => ({...s, archive_url: null, observed_at: null}))
];

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const cents = text => Math.round(Number(String(text).replace(/[$,\s]/g, '')) * 100);
const fileOf = (dir, source) => path.join(dir, source.id + (source.kind.endsWith('api') ? '.json' : '.html'));

// The schema.org price list a page publishes as structured data ("Dry Cleaning Price List"), written as
// one plain line so that the kept excerpt can be read again without the page.
function structuredPriceList(html) {
  for (const block of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let doc;
    try { doc = JSON.parse(block[1]); } catch { continue; }
    const found = [];
    (function walk(x) {
      if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') {
        if (x['@type'] === 'OfferCatalog' && /Dry Cleaning Price List/i.test(x.name || '')) found.push(x);
        else Object.values(x).forEach(walk);
      }
    })(doc);
    for (const catalog of found) {
      const offers = (catalog.itemListElement || []).filter(o => o['@type'] === 'Offer' && o.name)
        .map(o => o.name + ' $' + (typeof o.price === 'object' ? o.price.amount : o.price));
      if (offers.length) return 'Structured data, OfferCatalog "Dry Cleaning Price List": ' + offers.join('; ') + '.';
    }
  }
  return null;
}

// The page's own Dry Cleaning price list with its category headings (Tops, Bottoms, Full body, Household,
// Accessories), in the order shown, written as one plain line so that the kept excerpt reads back without
// the page: "Price list by category: Tops: All Shirts $5.95; Polo $5.95 | Bottoms: Pants $13.95; ...".
const CATEGORY_LINE = /Price list by category: (.*?)\.(?=\n|$)/;
const categoryLine = categories => 'Price list by category: ' +
  categories.map(c => c.label + ': ' + c.items.map(([name, price]) => name + ' $' + price).join('; ')).join(' | ') + '.';

// From 2025 the market page draws that list with a script from data it embeds ({"label": "Tops", "items":
// [{"name": ..., "price": ...}]}); the visible page text then has no list. Each heading is kept once.
function embeddedCategories(html) {
  const categories = [];
  for (const m of html.matchAll(/\{"label": "([^"]+)", "items": \[/g)) {
    let depth = 0;
    let end = m.index + m[0].length - 1;
    for (; end < html.length; end++) {
      if (html[end] === '[') depth++;
      else if (html[end] === ']' && --depth === 0) break;
    }
    let items;
    try { items = JSON.parse(html.slice(m.index + m[0].length - 1, end + 1)); } catch { continue; }
    if (!Array.isArray(items) || !items.length || categories.some(c => c.label === m[1])) continue;
    const priced = items.filter(i => i && i.name && i.price !== undefined).map(i => [i.name, typeof i.price === 'object' ? i.price.amount : i.price]);
    if (priced.length === items.length) categories.push({label: m[1], items: priced});
  }
  return categories.length ? categoryLine(categories) : null;
}

// In December 2024 the same list is visible page text: "Dry Cleaning Pricing Tops All Shirts $ 5.95 ... Bottoms
// Pants $ 13.95 ... Household ... Accessories Napkin $ 1.00 ... Why you'll love ...". The headings are the
// ones that page shows.
const VISIBLE_HEADINGS = ['Tops', 'Bottoms', 'Full body', 'Household', 'Accessories'];
function visibleCategories(text) {
  const m = text.match(/Dry Cleaning Pricing (Tops .*?) Why you/);
  if (!m) return null;
  const categories = [];
  const split = new RegExp('(?:^| )(' + VISIBLE_HEADINGS.join('|') + ') (?=[A-Z])', 'g');
  const marks = [...m[1].matchAll(split)];
  marks.forEach((mark, i) => {
    const body = m[1].slice(mark.index + mark[0].length, marks[i + 1] ? marks[i + 1].index : undefined);
    const items = [...body.matchAll(/([A-Z][A-Za-z /&()-]+?) \$ ?([0-9]+\.[0-9]{2})/g)].map(g => [g[1].trim(), g[2]]);
    if (items.length) categories.push({label: mark[1], items});
  });
  return categories.length ? categoryLine(categories) : null;
}

function pageText(html) {
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
}

// Values from the San Francisco market page. The garment list there is a "from" list of five items.
function cityValues(text) {
  const values = {};
  const excerpts = [];
  const grab = (re, fn) => { const m = text.match(re); if (m) { excerpts.push(m[0]); fn(m); } return m; };
  grab(/Per Pound \$ ?([0-9.]+) ?\/ ?lb/, m => { values.wash_fold_per_lb_cents = cents(m[1]); });
  grab(/Rinse Repeat \$ ?([0-9.]+) ?\/ ?bag\*?/, m => { values.wash_fold_plan_per_bag_cents = cents(m[1]); });
  grab(/Priced per item, with a \$([0-9.]+) Minimum Order, from:\s*(.*?)\s*(?:See full price list\s*)?Dry Cleaning process/, m => {
    values.minimum_order_cents = cents(m[1]);
    const garments = {};
    for (const g of m[2].matchAll(/([A-Z][A-Za-z /&()-]+?) \$ ?([0-9]+\.[0-9]{2})/g)) garments[g[1].trim()] = cents(g[2]);
    if (Object.keys(garments).length) values.dry_cleaning_from = garments;
  });
  // The full list on the San Francisco dry-cleaning page: Tops, Bottoms and Full body (garments only).
  grab(/Dry Cleaning Pricing Tops (.*?) Household /, m => {
    const garments = {};
    for (const g of m[1].replace(/ (?:Bottoms|Full body) /g, ' ').matchAll(/([A-Z][A-Za-z /&()-]+?) \$ ?([0-9]+\.[0-9]{2})/g)) garments[g[1].trim()] = cents(g[2]);
    if (Object.keys(garments).length) values.dry_cleaning_full = garments;
  });
  // The whole list with its headings: kept as {heading: {item: cents}} in the page's order.
  if (!CATEGORY_LINE.test(text)) { const line = visibleCategories(text); if (line) text += '\n' + line; }
  grab(CATEGORY_LINE, m => {
    const categories = {};
    for (const part of m[1].split(' | ')) {
      const at = part.indexOf(': ');
      const list = {};
      for (const g of part.slice(at + 2).split('; ')) { const p = g.match(/^(.*) \$([0-9]+(?:\.[0-9]{1,2})?)$/); if (p) list[p[1]] = cents(p[2]); }
      if (at > 0 && Object.keys(list).length) categories[part.slice(0, at)] = list;
    }
    if (Object.keys(categories).length) values.dry_cleaning_categories = categories;
  });
  grab(/Structured data, OfferCatalog "Dry Cleaning Price List": (.*?)\.(?=\n|$)/, m => {
    const garments = {};
    for (const g of m[1].split('; ')) { const p = g.match(/^(.*) \$([0-9]+(?:\.[0-9]{1,2})?)$/); if (p) garments[p[1]] = cents(p[2]); }
    if (Object.keys(garments).length) values.dry_cleaning_full = {...garments, ...(values.dry_cleaning_full || {})};
  });
  grab(/Rush (?:Delivery|Service) for Wash & Fold(?: orders)? for an additional fee of \$([0-9]+\.[0-9]{2})/, m => { values.rush_fee_cents = cents(m[1]); });
  grab(/Standard turnaround is ([0-9]+)[–-]([0-9]+) days/, m => { values.standard_turnaround_days = [Number(m[1]), Number(m[2])]; });
  grab(/Hang Dry and Dry Cleaning cannot be rushed/, () => { values.dry_cleaning_rush = false; });
  grab(/pick up and deliver 7 days a week between ([0-9]+)pm and ([0-9]+)pm/, m => { values.service_hours = [Number(m[1]) + 12, Number(m[2]) + 12]; });
  // The product copy that names both bags ("Full bag: For bigger loads. … Flex bag: For lighter loads. …"), kept in
  // the excerpt so that per_bag_sizes_listed reads back from it.
  grab(/Full bag: For [^.]{1,60}\.(?: Fits [^.]{1,60}\.)? Flex bag: For [^.]{1,60}\.(?: Fits [^.]{1,60}\.)?/, () => {});
  grab(/Cities we serve in the San Francisco Bay Area (.*?) About San Francisco/, m => {
    values.cities_served = [...m[1].matchAll(/([A-Z][A-Za-z .'-]+?) Dry cleaning \/ Laundry/g)].map(c => c[1].trim());
    excerpts[excerpts.length - 1] = 'Cities we serve in the San Francisco Bay Area: ' + values.cities_served.join(', ');
  });
  // The same list as an excerpt keeps it: one line, comma-separated.
  if (!values.cities_served) grab(/Cities we serve in the San Francisco Bay Area: (.*)/, m => { values.cities_served = m[1].split(', ').map(c => c.trim()).filter(Boolean); });
  grab(/We serve the entire 7X7 and surrounding Bay Area/, () => {});
  values.per_bag_sizes_listed = /Full bag/.test(text) && /Flex bag/.test(text);
  return {values, excerpts};
}

// Values from the public pricing endpoint. Only the lines BrightFold's catalog maps to are kept.
// The endpoint names every item the pages list (it also prices many more); "Comforter/Duvet" and "Tie/Scarf" on
// the pages are two lines each there.
const API_GARMENTS = ['Shirt', 'Polo Shirt', 'Blouse', 'Pants', 'Skirt', 'Shorts', 'Sweater', 'Jacket', 'Vest', 'Coat', 'Dress (Casual)', 'Dress (Formal)',
  'JacketAndPants', 'Bath Mat', 'Sheets', 'Blanket', 'Duvet Cover', 'Comforter', 'Duvet', 'Tablecloth', 'Napkin', 'Pillow Case', 'Tie', 'Scarf'];
function apiValues(json) {
  const amount = row => (row && row.amount !== undefined ? cents(row.amount) : null);
  const wf = json.washAndFold || {};
  const values = {
    wash_fold_per_bag_cents: {full: amount(wf['Wash and Fold Per-Bag (Standard)']), flex: amount(wf['Wash and Fold Per-Bag (Small)'])},
    wash_fold_per_lb_cents: amount(json.washAndFoldPerLb),
    dry_cleaning: Object.fromEntries(API_GARMENTS.filter(g => json.dryClean?.[g]).map(g => [g, amount(json.dryClean[g])])),
    fees: {pickup_delivery_cents: amount(json.deliveryFee), service_cents: amount(json.serviceFee), rush_cents: amount(json.rushFee),
      minimum_order_cents: amount(json.minimumOrderValue)}
  };
  return {values, excerpts: []};
}

function faqValues(text) {
  const values = {};
  const excerpts = [];
  const flex = text.match(/Flex bag ?: Designed for more frequent and lighter loads \(([0-9]+) pounds\)/);
  const full = text.match(/Full bag ?: For laundry that has piled up and larger loads \(([0-9]+)\+? pounds\)/);
  if (flex && full) { values.bag_capacity_lb = {flex: Number(flex[1]), full: Number(full[1])}; excerpts.push(flex[0], full[0]); }
  const cancel = text.match(/There are no cancellation penalties/);
  if (cancel) { values.cancellation_penalty = false; excerpts.push(cancel[0]); }
  const perBag = text.match(/Wash & Fold is priced per bag for all customers/);
  if (perBag) { values.wash_fold_priced_per_bag = true; excerpts.push(perBag[0]); }
  return {values, excerpts};
}

async function fetchAll(dir) {
  fs.mkdirSync(dir, {recursive: true});
  for (const source of SOURCES) {
    const target = fileOf(dir, source);
    // Fetched before (the page itself may already be reduced to its excerpt): keep it. Live sources are
    // read again only with --refresh-live, so a re-run does not move their observation date.
    if (fs.existsSync(target + '.meta.json') && !(source.kind.startsWith('live') && process.argv.includes('--refresh-live'))) continue;
    let response;
    for (let attempt = 1; ; attempt++) {
      response = await fetch(source.archive_url || source.url, {headers: {'user-agent': 'Mozilla/5.0 (data collection for a fictional demo app)', accept: '*/*'}});
      if (response.ok || attempt === 6 || ![429, 502, 503, 504].includes(response.status)) break;
      await new Promise(resolve => setTimeout(resolve, attempt * 15000));
    }
    if (!response.ok) throw new Error(source.id + ': HTTP ' + response.status);
    let bytes = Buffer.from(await response.arrayBuffer());
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = zlib.gunzipSync(bytes);
    fs.writeFileSync(target, bytes);
    fs.writeFileSync(target + '.meta.json', JSON.stringify({fetched_at: new Date().toISOString(), sha256: sha(bytes), bytes: bytes.length}) + '\n');
  }
}

// Pages downloaded again go back in place of their excerpts only if they are the bytes first fetched.
function restorePages(dir, pages) {
  let restored = 0;
  for (const source of SOURCES.filter(s => !s.kind.endsWith('api'))) {
    const page = path.join(pages, source.id + '.html');
    if (!fs.existsSync(page)) continue;
    const target = fileOf(dir, source);
    const meta = JSON.parse(fs.readFileSync(target + '.meta.json', 'utf8'));
    const bytes = fs.readFileSync(page);
    if (sha(bytes) !== meta.sha256) throw new Error(source.id + ': the page in ' + pages + ' is not the one fetched on ' + meta.fetched_at + ' (SHA-256 differs)');
    fs.writeFileSync(target, bytes);
    restored++;
  }
  console.log('Restored ' + restored + ' page(s) with their recorded SHA-256; their excerpts are rebuilt.');
}

function extract(dir, {write = true} = {}) {
  const observations = [];
  for (const source of SOURCES) {
    const target = fileOf(dir, source);
    const meta = JSON.parse(fs.readFileSync(target + '.meta.json', 'utf8'));
    let parsed;
    if (source.kind.endsWith('api')) parsed = apiValues(JSON.parse(fs.readFileSync(target, 'utf8')));
    else {
      const excerptFile = target.replace(/\.html$/, '.excerpt.txt');
      const html = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
      const listed = html ? structuredPriceList(html) : null;
      const embedded = html ? embeddedCategories(html) : null;
      const text = html ? pageText(html) + (listed ? '\n' + listed : '') + (embedded ? '\n' + embedded : '') : fs.readFileSync(excerptFile, 'utf8');
      parsed = source.id === 'live-faq' ? faqValues(text) : cityValues(text);
      if (html && write) {
        // Keep only the passages the values come from; drop the page (it carries customer reviews).
        fs.writeFileSync(excerptFile, parsed.excerpts.join('\n') + '\n');
        fs.rmSync(target);
      }
    }
    observations.push({id: source.id, kind: source.kind, observed_at: source.observed_at || meta.fetched_at, url: source.url,
      archive_url: source.archive_url, ...(source.postal_code ? {postal_code: source.postal_code} : {}),
      fetched_at: meta.fetched_at, sha256: meta.sha256, bytes: meta.bytes, values: parsed.values});
  }
  // The two screenshots taken on 2026-11-30 for the GUI comparison (evidence/reference/R01, R02) show the
  // live price cards; their values were read from the images.
  const captures = JSON.parse(fs.readFileSync(path.join(root, 'evidence/reference/captures.json'), 'utf8')).captures;
  const capture = id => captures.find(c => c.id === id);
  observations.push({id: 'capture-R01', kind: 'page_capture', observed_at: capture('R01').captured_at, url: capture('R01').url, archive_url: null,
    fetched_at: capture('R01').captured_at, sha256: capture('R01').sha256_as_captured, bytes: null, evidence: 'evidence/reference/' + capture('R01').file,
    values: {wash_fold_per_bag_cents: {full: 7500, flex: 4500}}});
  observations.push({id: 'capture-R02', kind: 'page_capture', observed_at: capture('R02').captured_at, url: capture('R02').url, archive_url: null,
    fetched_at: capture('R02').captured_at, sha256: capture('R02').sha256_as_captured, bytes: null, evidence: 'evidence/reference/' + capture('R02').file,
    values: {dry_cleaning: {'All Shirts': 595, Polo: 595, Blouse: 1195, Sweater: 1595, 'Jacket/Blazer': 1695, Vest: 1595, Pants: 1595, Skirt: 1195,
      Shorts: 1195, 'Casual Dress': 2295, 'Formal Dress': 3495, Coat: 3495, 'Suit (Jacket & Pants)': 3290}}});
  // The FAQ answers captured the same day: the two detergent types (R03: "Scented: This is our default detergent
  // offering", "Hypoallergenic") and the pickup and delivery windows (R04: "Our standard pickup and delivery window is
  // between 8pm and 10pm, seven nights a week", "a narrower 1-hour Priority Window ... (including an earlier 7pm-8pm
  // window) for a small fee"; no amount is given).
  const faqCapture = (id, values) => ({id: 'capture-' + id, kind: 'page_capture', observed_at: capture(id).captured_at, url: capture(id).url, archive_url: null,
    fetched_at: capture(id).captured_at, sha256: capture(id).sha256_as_captured || capture(id).sha256, bytes: null, evidence: 'evidence/reference/' + capture(id).file, values});
  observations.push(faqCapture('R03', {detergents: ['Scented', 'Hypoallergenic'], default_detergent: 'Scented'}));
  observations.push(faqCapture('R04', {service_hours: [20, 22], service_days_per_week: 7, priority_window_hours: 1, priority_window_earliest: [19, 20],
    priority_fee_published: false}));
  observations.sort((a, b) => a.observed_at.localeCompare(b.observed_at) || a.id.localeCompare(b.id));
  return observations;
}

// The records as read from the raw pages, one JSON line each, for the env-real-data collection statistics
// (skills/env/skills/env-real-data/scripts/collect_stats.py --parsed <dir>/parsed.jsonl). Written beside the
// raw pages, outside the App: it names the source pages. Kinds follow evidence/data/real-data.json:
// a page's price list (pricebooks), its service terms (services), each city it lists (service_areas) and
// its published pickup and delivery hours (slots). The two page captures are copied in as their raw files.
function writeParsed(dir, observations) {
  const {mapped} = require('./catalog.cjs');
  const rawFile = o => o.kind === 'page_capture' ? 'captures/' + path.basename(o.evidence) : o.kind.endsWith('api') ? o.id + '.json' : o.id + '.excerpt.txt';
  fs.mkdirSync(path.join(dir, 'captures'), {recursive: true});
  for (const o of observations.filter(x => x.kind === 'page_capture')) fs.copyFileSync(path.join(root, o.evidence), path.join(dir, rawFile(o)));
  const lines = [];
  for (const o of observations) {
    const base = {source_id: 'rinse-sf-public-prices', observation: o.id, collected_at: o.fetched_at.replace(/\.\d+Z$/, 'Z'), page: rawFile(o), date: o.observed_at,
      fields: {publisher: 'Rinse', url: o.url, ...(o.archive_url ? {archive_url: o.archive_url} : {})}};
    const v = o.values;
    const prices = mapped(o);
    if (Object.keys(prices).length) lines.push({kind: 'pricebooks', ...base, fields: {...base.fields, values: prices}});
    // Service terms: turnaround, "cannot be rushed" (false), bag sizes, per-bag pricing; a page's "lists both bags" flag only alongside them.
    const terms = Object.fromEntries(['standard_turnaround_days', 'dry_cleaning_rush', 'bag_capacity_lb', 'wash_fold_priced_per_bag', 'detergents', 'default_detergent',
      'cancellation_penalty'].filter(k => v[k] !== undefined).map(k => [k, v[k]]));
    if (v.per_bag_sizes_listed && Object.keys(terms).length) terms.per_bag_sizes_listed = true;
    if (Object.keys(terms).length) lines.push({kind: 'services', ...base, fields: {...base.fields, values: terms}});
    for (const city of v.cities_served || []) lines.push({kind: 'service_areas', ...base, fields: {...base.fields, city}});
    // Items as a price list names them: each entry of a list shown with its headings (and of the R02 capture of the
    // price cards, headings Tops, Bottoms and Full body), and the two bags the Wash & Fold page (R01) names.
    for (const [heading, list] of Object.entries(v.dry_cleaning_categories || {})) {
      for (const name of Object.keys(list)) lines.push({kind: 'items', ...base, fields: {...base.fields, name, category: heading.toLowerCase().replace(/[^a-z0-9]+/g, '_')}});
    }
    if (o.id === 'capture-R02') {
      const heading = name => ['All Shirts', 'Polo', 'Blouse', 'Sweater', 'Jacket/Blazer', 'Vest'].includes(name) ? 'tops' : ['Pants', 'Skirt', 'Shorts'].includes(name) ? 'bottoms' : 'full_body';
      for (const name of Object.keys(v.dry_cleaning)) lines.push({kind: 'items', ...base, fields: {...base.fields, name, category: heading(name)}});
    }
    if (o.id === 'capture-R01') for (const name of ['Full bag', 'Flex bag']) lines.push({kind: 'items', ...base, fields: {...base.fields, name, category: null}});
    if (v.service_hours) lines.push({kind: 'slots', ...base, fields: {...base.fields, service_hours: v.service_hours,
      ...(v.priority_window_hours ? {priority_window_hours: v.priority_window_hours, priority_window_earliest: v.priority_window_earliest} : {})}});
  }
  fs.writeFileSync(path.join(dir, 'parsed.jsonl'), lines.map(l => JSON.stringify(l)).join('\n') + '\n');
  const kinds = lines.reduce((n, l) => ({...n, [l.kind]: (n[l.kind] || 0) + 1}), {});
  console.log('Wrote ' + path.join(dir, 'parsed.jsonl') + ': ' + Object.entries(kinds).map(([k, c]) => k + ' ' + c).join(', ') + '.');
}

async function main() {
  const at = process.argv.indexOf('--raw');
  if (at < 0 || !process.argv[at + 1]) throw new Error('Usage: node data/collect.cjs --raw <dir> [--fetch] [--parsed]');
  const dir = path.resolve(process.argv[at + 1]);
  const committed = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).observations : [];
  if (process.argv.includes('--parsed')) return writeParsed(dir, committed);
  // What a run would change or drop among the observations already recorded.
  const changes = observations => committed.filter(o => JSON.stringify(observations.find(x => x.id === o.id)) !== JSON.stringify(o)).map(o => o.id);
  if (process.argv.includes('--check')) {
    const changed = changes(extract(dir, {write: false}));
    if (changed.length) { console.error('Extraction from ' + dir + ' differs from data/public-sources.json for ' + changed.length + ' observation(s): ' + changed.join(', ')); process.exitCode = 1; }
    else console.log('Extraction from ' + dir + ' reproduces data/public-sources.json (' + committed.length + ' observations).');
    return;
  }
  const restoreAt = process.argv.indexOf('--restore-pages');
  if (restoreAt >= 0) restorePages(dir, path.resolve(process.argv[restoreAt + 1]));
  if (process.argv.includes('--fetch')) await fetchAll(dir);
  const observations = extract(dir);
  const changed = changes(observations);
  if (changed.length && !process.argv.includes('--allow-changes')) {
    throw new Error('Not written: this run would change or drop ' + changed.length + ' recorded observation(s): ' + changed.join(', ') + ' (rerun with --allow-changes if that is intended)');
  }
  const doc = {
    schema: 'brightfold.public-sources.v1',
    description: 'Public prices, fees, turnaround times, detergent types, pickup and delivery windows and service areas of the San Francisco Bay Area market of Rinse (rinse.com), the laundry service BrightFold mirrors. BrightFold\'s services, price books, window schedule and service areas in data/ are built on these observations, with Rinse\'s published item names, categories and terms, under BrightFold\'s own App name (data/catalog.cjs).',
    publisher: 'Rinse, Inc. (rinse.com), public pages and the public pricing endpoint those pages call',
    market: 'San Francisco Bay Area',
    collected_by: 'node data/collect.cjs --raw <dir> --fetch (read-only GET requests; Internet Archive captures and two live requests)',
    excluded: 'Customer reviews, testimonials, review counts, customer statistics and every other personal or account detail on these pages are not collected. Only prices (with the price list\'s item names and category headings), fees, turnaround times, detergent types, service hours and windows, the cancellation terms and the list of cities served are extracted.',
    raw_material: 'Kept on the author\'s machine as excerpts of the passages used (HTML pages) and the endpoint responses; sha256 below is of the bytes as fetched.',
    observations
  };
  fs.writeFileSync(OUT, JSON.stringify(doc, null, 2) + '\n');
  console.log('Wrote ' + path.relative(root, OUT) + ' with ' + observations.length + ' observations.');
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });

module.exports = {SOURCES, cityValues, apiValues, faqValues, embeddedCategories};

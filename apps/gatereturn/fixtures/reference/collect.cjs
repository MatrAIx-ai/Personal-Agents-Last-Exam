'use strict';

// Collects the real partition of the GateReturn evaluation history from public pages and files. GET requests only, to
// the Internet Archive (archived copies of the public Port of Seattle pages), to the live Port of Seattle flight-status
// page (LIVE_FLIGHTS, read once) and to the BTS open-data API and file server. Nothing is typed, submitted or posted.
// Raw pages and files stay outside the package; the committed JSON keeps, for every capture or file, its URL, time and
// the sha256 of the bytes read, so anyone can fetch the same capture or file and check the values.
//
//   node fixtures/reference/collect.cjs fetch RAW_DIR   download the captures listed below into RAW_DIR
//   node fixtures/reference/collect.cjs build RAW_DIR   parse RAW_DIR and rewrite fixtures/reference/{flights,desk-pages,products,traffic}.json
//   node fixtures/reference/collect.cjs check RAW_DIR   parse RAW_DIR and fail if the committed files differ
//
// Sources:
//   flights     www.portseattle.org/sea-tac/flight-status and /sea/flight-status: every archived search result
//               captured 2025-01-01..2026-12-31 (airline, flight number, other airport, date, scheduled time, gate,
//               baggage claim, status as shown), plus LIVE_FLIGHTS for 2026-12, which no archive holds (the live page
//               lists only today and tomorrow).
//               BTS Marketing Carrier On-Time Performance (transtats.bts.gov/PREZIP, U.S. DOT, public domain): every
//               domestic nonstop flight the reporting carriers flew to or from SEA, by date, for each month BTS has
//               published (BTS_MONTHS). BTS_PER_DAY arrivals and departures a day are kept (airline, flight number,
//               other airport, date, scheduled time; BTS lists no gate or carousel). A flight the Port listed on the
//               same date keeps the Port's row.
//   desk pages  www.portseattle.org/services-amenities/lost-and-found: every distinct archived copy 2025-2026, plus
//               the live copy collected 2026-12-02 (public-sources.json). Hours, closed days, office, hold period,
//               drop boxes, update cadence.
//   traffic     BTS T-100 segment summary by origin airport (data.bts.gov r495-tyji), SEA, 2025 onward: monthly
//               departures and passengers.

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {execFile} = require('node:child_process');

const WINDOW = {from: '20250101000000', to: '20261231235959'};
const UA = 'GateReturn-reference-collector/1.0 (read-only; archived public pages)';
const CDX = 'https://web.archive.org/cdx/search/cdx';
const OUT = __dirname;
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Downloads use curl (GET only, no redirects followed): the Internet Archive refuses Node's built-in fetch client
// with 429 while it serves curl normally.
let requestNumber = 0;
async function get(url, attempt = 1, attempts = 8, seconds = 90) {
  const temp = path.join(require('node:os').tmpdir(), 'gatereturn-collect-' + process.pid + '-' + (++requestNumber) + '.bin');
  const result = await new Promise(resolve => execFile('curl', ['-s', '-A', UA, '--max-time', String(seconds), '-o', temp, '-w', '%{http_code}', url],
    {windowsHide: true}, (error, stdout) => resolve({error, status: Number(String(stdout).trim()) || 0})));
  if (result.error || [0, 429, 502, 503, 504].includes(result.status)) {
    if (attempt >= attempts) throw new Error('GET failed ' + url + ': ' + (result.error?.message || result.status));
    // The Internet Archive answers 429 when requests come too fast: back off for a minute or more.
    await sleep((result.status === 429 ? 60000 : 5000) * attempt);
    return get(url, attempt + 1, attempts, seconds);
  }
  let bytes = fs.readFileSync(temp);
  fs.rmSync(temp, {force: true});
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = zlib.gunzipSync(bytes);
  return {status: result.status, bytes};
}

async function captures(url, extra = '', window = WINDOW, attempts = 8) {
  const query = CDX + '?url=' + encodeURIComponent(url) + '&matchType=prefix&from=' + window.from + '&to=' + window.to +
    '&output=json&fl=timestamp,original,statuscode,digest&filter=statuscode:200' + extra;
  const {bytes} = await get(query, 1, attempts);
  const rows = JSON.parse(bytes.toString('utf8'));
  return rows.slice(1).map(([timestamp, original, status, digest]) => ({timestamp, original, status, digest}));
}

const TRAFFIC_API = 'https://data.bts.gov/resource/r495-tyji.json?origin_airport_code=SEA&$where=' + encodeURIComponent("reporting_month >= '2025-01-01T00:00:00'") + '&$order=reporting_month&$limit=100';

// BTS on-time files, one zip a month, published about two months after the month ends: 2025-01..2026-09 on 2026-12-12.
const BTS_BASE = 'https://transtats.bts.gov/PREZIP/';
const BTS_MONTHS = Array.from({length: 21}, (_, index) => (2025 + Math.floor(index / 12)) + '-' + String(index % 12 + 1).padStart(2, '0'));
const btsFile = month => 'On_Time_Marketing_Carrier_On_Time_Performance_Beginning_January_2018_' + Number(month.slice(0, 4)) + '_' + Number(month.slice(5)) + '.zip';
// Per date and direction, this many operated flights spread evenly over the day's schedule (sorted by scheduled time).
const BTS_PER_DAY = 2;
// Airline names as the Port of Seattle page writes them, for the BTS marketing-carrier codes.
const AIRLINES = {AA: 'American', AS: 'Alaska', B6: 'JetBlue', DL: 'Delta', F9: 'Frontier', G4: 'Allegiant', HA: 'Hawaiian', NK: 'Spirit', SY: 'Sun Country', UA: 'United', WN: 'Southwest'};

// The live flight-status page lists only today and tomorrow, and no archive holds a search for 2026-12. Read once, on
// 2026-12-12: four result pages in each direction, spread over the page's list (50 flights a page, sorted by city).
const LIVE_FLIGHTS = ['A', 'D'].flatMap(direction => [0, 5, 10, 15].map(page => 'https://www.portseattle.org/sea/flight-status?airline=&arr_or_depart=' +
  direction + '&arrive_city=&datetime_end=&datetime_start=&depart_city=&flightNo=&flight_date=2026-12-12' + (page ? '&page=' + page : '')));

// A copy the archive saved from an ad, social, share or recommendation link keeps that visit's parameters in its URL
// (click IDs, campaign tags, share tokens, request IDs). A product page copy is used only when every query parameter
// names a product variant or page view (this list); the lookup asks the archive for such copies and the build refuses
// any other.
const PAGE_PARAMS = 'variant|color|colour|dwvar_[a-z0-9_-]*|locale|lang|currency|country|quantity|size|style|v|view|xs';
const PAGE_URL = '^[^?#]*(\\?(' + PAGE_PARAMS + ')=[^&#]*(&(' + PAGE_PARAMS + ')=[^&#]*)*)?$';
const plainPage = url => new RegExp(PAGE_URL, 'i').test(url);

const SOURCES = {
  flights: async () => {
    const rows = [...await captures('www.portseattle.org/sea-tac/flight-status'), ...await captures('www.portseattle.org/sea/flight-status')];
    // Only searches return result rows; the bare page holds the search form alone.
    return rows.filter(row => row.original.includes('?'));
  },
  'desk-pages': async () => {
    const rows = await captures('www.portseattle.org/services-amenities/lost-and-found', '&collapse=digest');
    // The edition in force on 2025-01-01: the last copy saved before the window.
    const before = await captures('www.portseattle.org/services-amenities/lost-and-found', '&limit=-1', {from: '20240101000000', to: '20241231235959'});
    return [...before, ...rows].filter(row => !row.original.includes('?'));
  },
  // One archived copy of each maker's own product page (the latest in 2025-2026). The build step keeps a colour only
  // when its name appears on that page.
  // Lookups run four at a time and are cached in RAW_DIR/product-lookups.json (a failed lookup is retried next run).
  products: async raw => {
    const cacheFile = path.join(raw, 'product-lookups.json');
    const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
    const todo = PRODUCTS.filter(spec => !(spec.id in cache) || (cache[spec.id] && !plainPage(cache[spec.id].original)));
    let next = 0;
    await Promise.all(Array.from({length: 4}, async () => {
      while (next < todo.length) {
        const spec = todo[next++];
        // Shopify stores also serve tracking-pixel pages under the same paths; those are not product pages.
        const filter = (spec.keyword ? '&filter=original:.*' + encodeURIComponent(spec.keyword) + '.*' : '') + '&filter=!original:.*(web-pixel|wpm@|sandbox).*' +
          '&filter=original:' + encodeURIComponent('(?i)' + PAGE_URL);
        const found = await captures(spec.prefix, filter + '&filter=mimetype:text/html&limit=-1', WINDOW, 3)
          .catch(error => { console.log('lookup failed', spec.id, error.message); return null; });
        if (!found) continue;
        cache[spec.id] = found.at(-1) || null;
        fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
        console.log(found.length ? 'found' : 'no capture', spec.id, found.at(-1)?.timestamp || '');
      }
    }));
    return PRODUCTS.filter(spec => cache[spec.id]).map(spec => ({...cache[spec.id], product: spec.id}));
  }
};

// Makes, models and candidate colour names. A colour survives only if the maker's archived page names it.
const PRODUCTS = [
  {id: 'sony-wh-1000xm4', category: 'headphones', brand: 'Sony', model: 'WH-1000XM4', prefix: 'electronics.sony.com/audio/headphones/headband/p/wh1000xm4', colors: ['Black', 'Silver', 'Midnight Blue']},
  {id: 'sony-wh-1000xm5', category: 'headphones', brand: 'Sony', model: 'WH-1000XM5', prefix: 'electronics.sony.com/audio/headphones/headband/p/wh1000xm5', colors: ['Black', 'Silver', 'Midnight Blue', 'Smoky Pink']},
  {id: 'sony-wh-1000xm6', category: 'headphones', brand: 'Sony', model: 'WH-1000XM6', prefix: 'electronics.sony.com/audio/headphones/headband/p/wh1000xm6', colors: ['Black', 'Platinum Silver', 'Midnight Blue']},
  {id: 'bose-qc-ultra', category: 'headphones', brand: 'Bose', model: 'QuietComfort Ultra Headphones', prefix: 'www.bose.com/p/headphones/bose-quietcomfort-ultra-headphones', colors: ['Black', 'White Smoke', 'Sandstone', 'Lunar Blue', 'Moonstone Blue', 'Driftwood Sand', 'Midnight Violet', 'Deep Plum']},
  {id: 'bose-qc', category: 'headphones', brand: 'Bose', model: 'QuietComfort Headphones', prefix: 'www.bose.com/p/headphones/bose-quietcomfort-headphones', colors: ['Black', 'White Smoke', 'Cypress Green', 'Moonstone Blue', 'Blue Dusk', 'Sandstone']},
  {id: 'apple-airpods-max', category: 'headphones', brand: 'Apple', model: 'AirPods Max', prefix: 'www.apple.com/airpods-max/', colors: ['Midnight', 'Starlight', 'Blue', 'Purple', 'Orange', 'Space Gray', 'Silver', 'Sky Blue', 'Green', 'Pink']},
  {id: 'beats-studio-pro', category: 'headphones', brand: 'Beats', model: 'Studio Pro', prefix: 'www.beatsbydre.com/headphones/studio-pro-wireless', colors: ['Black', 'Deep Brown', 'Navy', 'Sandstone']},
  {id: 'sennheiser-momentum-4', category: 'headphones', brand: 'Sennheiser', model: 'Momentum 4 Wireless', prefix: 'www.sennheiser.com/en-us/catalog/products/headphones/momentum-4-wireless', colors: ['Black', 'White', 'Graphite', 'Denim', 'Copper']},
  {id: 'jbl-tour-one-m2', category: 'headphones', brand: 'JBL', model: 'Tour One M2', prefix: 'www.jbl.com/over-ear-headphones/TOUR-ONE-M2', colors: ['Black', 'Champagne']},
  {id: 'soundcore-space-q45', category: 'headphones', brand: 'Anker', model: 'Soundcore Space Q45', prefix: 'us.soundcore.com/products/space-q45', colors: ['Black', 'White', 'Blue']},
  {id: 'totes-titan', category: 'umbrella', brand: 'Totes', model: 'Titan', prefix: 'www.totes.com/products/', keyword: 'titan', colors: ['Black', 'Navy', 'Red', 'Burgundy', 'Plaid', 'Green', 'Charcoal']},
  {id: 'blunt-metro', category: 'umbrella', brand: 'Blunt', model: 'Metro', prefix: 'bluntumbrellas.com/', keyword: 'metro', colors: ['Black', 'Charcoal', 'Navy', 'Yellow', 'Red', 'Green', 'Clear']},
  {id: 'repel-easy-touch', category: 'umbrella', brand: 'Repel', model: 'Easy Touch', prefix: 'repelumbrella.com/', keyword: 'easy-touch', colors: ['Black', 'Teal', 'Gray', 'Purple', 'Red', 'Navy', 'Green']},
  {id: 'davek-solo', category: 'umbrella', brand: 'Davek', model: 'Solo', prefix: 'davekny.com/products/', keyword: 'solo', colors: ['Black', 'Navy', 'Red', 'Gray']},
  {id: 'shedrain-vortex', category: 'umbrella', brand: 'ShedRain', model: 'Vortex vented', prefix: 'shedrain.com/', keyword: 'vortex', colors: ['Black', 'Navy', 'Red', 'Plaid']},
  {id: 'senz-mini', category: 'umbrella', brand: 'Senz', model: 'Mini', prefix: 'senzumbrellas.com/', keyword: 'mini', colors: ['Black', 'Red', 'Blue', 'Gray']},
  {id: 'gustbuster-metro', category: 'umbrella', brand: 'GustBuster', model: 'Metro', prefix: 'gustbuster.com/', keyword: 'metro', colors: ['Black', 'Navy', 'Red', 'Purple', 'Plaid']},
  {id: 'osprey-daylite-plus', category: 'backpack', brand: 'Osprey', model: 'Daylite Plus', prefix: 'www.osprey.com/', keyword: 'daylite-plus', colors: ['Black', 'Blue', 'Green', 'Gray', 'Red']},
  {id: 'patagonia-refugio', category: 'backpack', brand: 'Patagonia', model: 'Refugio Day Pack 26L', prefix: 'www.patagonia.com/product/refugio-day-pack', colors: ['Black', 'Forge Grey', 'Tidepool Blue', 'Basin Green', 'Pitch Blue']},
  {id: 'tnf-borealis', category: 'backpack', brand: 'The North Face', model: 'Borealis', prefix: 'www.thenorthface.com/en-us/', keyword: 'borealis-backpack', colors: ['Black', 'Navy', 'Gray', 'Green', 'Blue']},
  {id: 'herschel-little-america', category: 'backpack', brand: 'Herschel', model: 'Little America', prefix: 'herschel.com/shop/backpacks/little-america', colors: ['Black', 'Navy', 'Olive', 'Ash Rose', 'Gray']},
  {id: 'peak-design-everyday', category: 'backpack', brand: 'Peak Design', model: 'Everyday Backpack 20L', prefix: 'www.peakdesign.com/products/everyday-backpack', colors: ['Black', 'Charcoal', 'Ash', 'Midnight', 'Bone']},
  {id: 'fjallraven-kanken', category: 'backpack', brand: 'Fjällräven', model: 'Kånken', prefix: 'www.fjallraven.com/us/en-us/bags-gear/kanken/kanken-bags/kanken', colors: ['Black', 'Navy', 'Ox Red', 'Frost Green', 'Graphite', 'Super Grey', 'Ochre', 'Royal Blue']},
  {id: 'timbuk2-authority', category: 'backpack', brand: 'Timbuk2', model: 'Authority', prefix: 'www.timbuk2.com/products/', keyword: 'authority', colors: ['Black', 'Eco Static', 'Eco Black Deluxe', 'Navy']},
  {id: 'cotopaxi-allpa-28', category: 'backpack', brand: 'Cotopaxi', model: 'Allpa 28L', prefix: 'www.cotopaxi.com/products/allpa-28l', colors: ['Black', 'Tapestry', 'Fiesta', 'Cada Dia']},
  {id: 'jansport-right-pack', category: 'backpack', brand: 'JanSport', model: 'Right Pack', prefix: 'www.jansport.com/', keyword: 'right-pack', colors: ['Black', 'Navy', 'Grey Letterman', 'Red']}
];

async function fetchAll(raw) {
  fs.mkdirSync(raw, {recursive: true});
  const indexFile = path.join(raw, 'index.json');
  const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : {captures: [], api: []};
  const have = new Set(index.captures.map(row => row.kind + '|' + row.timestamp + '|' + row.original));
  for (const [kind, list] of Object.entries(SOURCES).filter(([kind]) => !process.env.COLLECT_KINDS || process.env.COLLECT_KINDS.split(',').includes(kind))) {
    const rows = await list(raw);
    console.log(kind, rows.length, 'captures');
    fs.mkdirSync(path.join(raw, kind), {recursive: true});
    for (const row of rows) {
      const key = kind + '|' + row.timestamp + '|' + row.original;
      if (have.has(key)) continue;
      const url = 'https://web.archive.org/web/' + row.timestamp + 'id_/' + row.original;
      const {status, bytes} = await get(url);
      if (status !== 200) { console.log('skip', status, url); continue; }
      const file = kind + '/' + row.timestamp + '-' + sha256(row.original).slice(0, 8) + '.html';
      fs.writeFileSync(path.join(raw, file), bytes);
      index.captures.push({kind, ...(row.product ? {product: row.product} : {}), timestamp: row.timestamp, original: row.original, archive_url: url, file, bytes: bytes.length, sha256: sha256(bytes),
        fetched_at: new Date().toISOString()});
      have.add(key);
      fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
      console.log('saved', file, bytes.length);
      await sleep(5000);
    }
  }
  const wanted = kind => !process.env.COLLECT_KINDS || process.env.COLLECT_KINDS.split(',').includes(kind);
  // Live flight-status pages: read once (the page changes every day); the capture time is the time of the read.
  if (wanted('flights')) {
    for (const url of LIVE_FLIGHTS) {
      if (index.captures.some(row => row.kind === 'flights' && row.original === url)) continue;
      // The page answers for today and tomorrow only: after 2026-12-13 this copy can no longer be read.
      if (new Date().toISOString().slice(0, 10) > '2026-12-13') { console.log('live copy no longer readable', url); continue; }
      const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
      const {status, bytes} = await get(url);
      if (status !== 200) { console.log('skip', status, url); continue; }
      const file = 'flights/' + timestamp + '-' + sha256(url).slice(0, 8) + '.html';
      fs.writeFileSync(path.join(raw, file), bytes);
      index.captures.push({kind: 'flights', timestamp, original: url, archive_url: null, file, bytes: bytes.length, sha256: sha256(bytes), fetched_at: new Date().toISOString()});
      fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
      console.log('saved', file, bytes.length);
      await sleep(5000);
    }
  }
  index.api ||= [];
  // BTS on-time files (public domain, U.S. DOT). A file already in RAW_DIR/bts (an earlier run of this GET) is kept.
  if (wanted('bts-ontime')) {
    fs.mkdirSync(path.join(raw, 'bts'), {recursive: true});
    for (const month of BTS_MONTHS) {
      if (index.api.some(row => row.kind === 'bts-ontime' && row.month === month)) continue;
      const url = BTS_BASE + btsFile(month);
      const file = 'bts/' + btsFile(month);
      let fetchedAt = fs.existsSync(path.join(raw, file)) ? fs.statSync(path.join(raw, file)).mtime.toISOString() : null;
      if (!fetchedAt) {
        const {status, bytes} = await get(url, 1, 4, 900);
        if (status !== 200) { console.log('skip', status, url); continue; }
        fs.writeFileSync(path.join(raw, file), bytes);
        fetchedAt = new Date().toISOString();
      }
      const bytes = fs.readFileSync(path.join(raw, file));
      index.api.push({kind: 'bts-ontime', month, url, file, bytes: bytes.length, sha256: sha256(bytes), fetched_at: fetchedAt});
      fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
      console.log('bts', month, bytes.length);
    }
  }
  // BTS T-100 monthly totals for SEA (public domain, U.S. DOT).
  if (!wanted('traffic')) return;
  const api = TRAFFIC_API;
  const {bytes} = await get(api);
  fs.writeFileSync(path.join(raw, 'traffic-sea.json'), bytes);
  index.api = [...index.api.filter(row => row.kind !== 'traffic'),
    {kind: 'traffic', url: api, file: 'traffic-sea.json', bytes: bytes.length, sha256: sha256(bytes), fetched_at: new Date().toISOString()}];
  fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
}

// --- Parsing -------------------------------------------------------------------------------------------------

const decode = text => text.replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const strip = html => decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' '));

function to24(time) {
  const match = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(time.trim());
  if (!match) return null;
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'P') hour += 12;
  return String(hour).padStart(2, '0') + ':' + match[2];
}

function parseFlights(html, capture) {
  const rows = [];
  const direction = /arr_or_depart=D/.test(capture.original) ? 'departure' : 'arrival';
  for (const block of html.split('class="modal fade"').slice(1)) {
    const field = label => {
      const match = new RegExp('<strong>' + label + ':\\s*</strong>([^<]*)').exec(block);
      return match ? decode(match[1]) : null;
    };
    const number = field('Flight Number');
    const date = field('Date');
    if (!number || !date) continue;
    const airline = decode((/<h4 class="modal-title"[^>]*>(?:<a[^>]*>)?([^<]+)/.exec(block) || [])[1] || '').replace(/ Airlines?$/, '');
    const other = field(direction === 'arrival' ? 'Origin' : 'Destination') || field('Origin') || field('Destination');
    const code = (/\(([A-Z]{3})\)/.exec(other || '') || [])[1] || null;
    const [month, day, year] = date.split('-');
    rows.push({
      date: year + '-' + month + '-' + day, direction, carrier: (/^([A-Z0-9]{2})/.exec(number) || [])[1], flight_number: number,
      airline, airport: code, city: other ? other.replace(/\s*\([A-Z]{3}\)\s*$/, '') : null,
      scheduled: to24(field('Scheduled Time') || ''), gate: field('Gate') || null, baggage_claim: field('Baggage Claim') || null,
      status_shown: field('Status') || null
    });
  }
  return rows;
}

// The Port page's own list of cities it serves ("Anchorage (ANC)"), used to name the other airport of a BTS row.
function portCities(html) {
  return [...html.matchAll(/<option\s+value="([A-Z]{3})"\s*>([^<]+?)\s*\(\1\)\s*<\/option>/g)].map(match => [match[1], decode(match[2])]);
}

// Entries of a zip file (central directory), for the BTS monthly files.
function zipEntries(bytes) {
  let end = bytes.length - 22;
  while (end >= 0 && bytes.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a zip file');
  const entries = [];
  let at = bytes.readUInt32LE(end + 16);
  for (let index = bytes.readUInt16LE(end + 10); index > 0; index--) {
    if (bytes.readUInt32LE(at) !== 0x02014b50) throw new Error('Bad zip central directory');
    const nameLength = bytes.readUInt16LE(at + 28);
    const local = bytes.readUInt32LE(at + 42);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    entries.push({name: bytes.toString('utf8', at + 46, at + 46 + nameLength), method: bytes.readUInt16LE(at + 10),
      data: bytes.subarray(start, start + bytes.readUInt32LE(at + 20))});
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return entries;
}

function splitCsv(line) {
  const fields = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (quoted) {
      if (char !== '"') field += char;
      else if (line[index + 1] === '"') { field += '"'; index++; } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') { fields.push(field); field = ''; } else field += char;
  }
  fields.push(field);
  return fields;
}

// SEA rows of one BTS Marketing Carrier On-Time Performance file: flights that operated (not cancelled or diverted),
// under the marketed airline and flight number, with the scheduled local time at SEA.
function btsFlights(bytes, month) {
  const entry = zipEntries(bytes).find(row => /\.csv$/i.test(row.name));
  const csv = entry.method === 8 ? zlib.inflateRawSync(entry.data) : entry.data;
  const headerEnd = csv.indexOf(10);
  const column = Object.fromEntries(splitCsv(csv.toString('utf8', 0, headerEnd).replace(/\r$/, '')).map((name, index) => [name.trim(), index]));
  const rows = [];
  for (let hit = csv.indexOf('SEA', headerEnd); hit >= 0;) {
    const start = csv.lastIndexOf(10, hit) + 1;
    const stop = csv.indexOf(10, hit) < 0 ? csv.length : csv.indexOf(10, hit);
    hit = csv.indexOf('SEA', stop);
    const field = splitCsv(csv.toString('utf8', start, stop).replace(/\r$/, ''));
    const value = name => field[column[name]];
    const departure = value('Origin') === 'SEA';
    if (!departure && value('Dest') !== 'SEA') continue;
    if (Number(value('Cancelled')) || Number(value('Diverted'))) continue;
    const time = String(value(departure ? 'CRSDepTime' : 'CRSArrTime')).padStart(4, '0');
    const carrier = value('IATA_Code_Marketing_Airline');
    const number = String(Number(value('Flight_Number_Marketing_Airline')));
    if (!/^([01]\d|2[0-3])[0-5]\d$/.test(time) || !/^[A-Z0-9]{2}$/.test(carrier) || !/^\d{1,4}$/.test(number)) continue;
    rows.push({date: value('FlightDate'), direction: departure ? 'departure' : 'arrival', carrier, flight_number: carrier + number,
      airline: AIRLINES[carrier] || carrier, airport: value(departure ? 'Dest' : 'Origin'), city: value(departure ? 'DestCityName' : 'OriginCityName').replace(/,.*$/, ''),
      scheduled: time.slice(0, 2) + ':' + time.slice(2), gate: null, baggage_claim: null, status_shown: null, source_dataset: 'bts-ontime-' + month});
  }
  return rows;
}

// BTS_PER_DAY flights per date and direction, at evenly spaced positions of the day's list sorted by scheduled time.
function perDay(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.date + '|' + row.direction;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()].flatMap(list => {
    list.sort((a, b) => (a.scheduled + ' ' + a.flight_number).localeCompare(b.scheduled + ' ' + b.flight_number));
    return Array.from({length: Math.min(BTS_PER_DAY, list.length)}, (_, index) => list[Math.floor((index + 0.5) * list.length / BTS_PER_DAY)]);
  });
}

function deskFacts(html) {
  // Labels are read inside the "Business Hours and Contact Information" block (the archived HTML writes "Hours :").
  const whole = strip(html).replace(/\s+:/g, ':');
  const start = whole.indexOf('Business Hours and Contact Information');
  const text = start >= 0 ? whole.slice(start) : whole;
  const after = (label, stop) => {
    const match = new RegExp(label + ':\\s*(.+?)\\s*(?=(?:' + stop + '):|FAQs|$)').exec(text);
    return match ? match[1].trim() : null;
  };
  const hours = after('Hours', 'Closed|Phone|Drop Boxes|Location');
  const open = /(\d{1,2})\s*a\.?m\.?\s*(?:to|-|–)\s*(\d{1,2})\s*p\.?m\.?/i.exec(hours || '');
  const closed = after('Closed', 'Phone|Drop Boxes|Location|Hours');
  const HOLIDAYS = [['new_year', /New Year/i], ['mlk', /Martin Luther King/i], ['presidents', /Presidents/i], ['memorial', /Memorial/i],
    ['juneteenth', /Juneteenth/i], ['independence', /Independence/i], ['labor', /Labor Day/i], ['veterans', /Veterans/i],
    ['thanksgiving', /Thanksgiving/i], ['christmas_eve', /Christmas Eve/i], ['christmas', /Christmas(?! Eve)/i]];
  const drop = [...text.matchAll(/\b([A-Z]) Concourse:\s*near (gate [A-Z]?\d+[A-Z]?|the information desk)/g)].map(m => m[1] + ' Concourse, near ' + m[2])
    .concat(/Central Terminal:\s*near the middle/.test(text) ? ['Central Terminal, near the middle'] : []);
  const hold = /held for a minimum of (\d+) days/i.exec(text);
  const updates = /(?:receive an email confirmation[^.]*?)(an update (?:three|3) days after filing[^.]*)\./i.exec(text);
  return {
    office: (after('Location', 'Hours|Closed|Phone') || '').replace(/,\s*navigate the terminal.*$/i, '') || null,
    hours_text: hours, opens: open ? Number(open[1]) : null, closes: open ? Number(open[2]) + 12 : null,
    closed_text: closed, closed_holidays: closed ? HOLIDAYS.filter(([, pattern]) => pattern.test(closed)).map(([id]) => id) : [],
    phone: (/Phone:\s*(\(\d{3}\)\s*\d{3}-\d{4})/.exec(text) || [])[1] || null,
    hold_min_days: hold ? Number(hold[1]) : null,
    updates: updates ? 'Email confirmation on filing, ' + updates[1].trim() : null,
    drop_boxes: drop,
    drop_boxes_text: ((/Drop Boxes:\s*(.+?)\s*FAQs/.exec(text) || [])[1] || '').trim() || null
  };
}

function build(raw) {
  const index = JSON.parse(fs.readFileSync(path.join(raw, 'index.json'), 'utf8'));
  const flights = new Map();
  const flightCaptures = [];
  const deskPages = [];
  const products = new Map();
  const lookupOrder = new Map(); // products are listed in the order they were first looked up
  const fetched = {};
  const cities = new Map(); // airport code -> the Port page's city name, from the latest capture that lists it
  for (const capture of index.captures) {
    if (capture.kind === 'products' && !lookupOrder.has(capture.product)) lookupOrder.set(capture.product, lookupOrder.size);
    if (capture.kind === 'products' && !plainPage(capture.original)) continue;
    const html = fs.readFileSync(path.join(raw, capture.file), 'utf8');
    const source = {capture: capture.timestamp, url: capture.original, archive_url: capture.archive_url, sha256: capture.sha256};
    fetched[capture.kind] = [fetched[capture.kind], capture.fetched_at].filter(Boolean).sort().at(-1);
    if (capture.kind === 'flights') {
      const rows = parseFlights(html, capture);
      flightCaptures.push({...source, rows: rows.length});
      for (const row of rows) {
        if (row.date < '2025-01-01' || row.date > '2026-12-31') continue;
        const key = [row.date, row.direction, row.flight_number].join('|');
        if (!flights.has(key)) flights.set(key, {...row, source_capture: capture.timestamp});
      }
      for (const [code, name] of portCities(html)) if (!(cities.get(code)?.capture > capture.timestamp)) cities.set(code, {capture: capture.timestamp, name});
    } else if (capture.kind === 'desk-pages') {
      deskPages.push({...source, facts: deskFacts(html)});
    } else if (capture.kind === 'products') {
      // The latest saved copy of each product page is the one used.
      if (products.has(capture.product) && products.get(capture.product).capture > capture.timestamp) continue;
      const spec = PRODUCTS.find(row => row.id === capture.product);
      const colors = spec.colors.filter(color => new RegExp('(^|[^A-Za-z])' + color.replace(/ /g, '[ _-]?') + '([^A-Za-z]|$)', 'i').test(html));
      products.set(capture.product, {id: spec.id, category: spec.category, brand: spec.brand, model: spec.model, colors, candidate_colors: spec.colors, ...source});
    }
  }
  // BTS rows for each published month; a flight the Port listed on the same date and in the same direction keeps the
  // Port's row. The other airport is named as the Port page names it, else as BTS names its city.
  const datasets = [];
  for (const file of (index.api || []).filter(row => row.kind === 'bts-ontime').sort((a, b) => a.month.localeCompare(b.month))) {
    const bytes = fs.readFileSync(path.join(raw, file.file));
    if (sha256(bytes) !== file.sha256) throw new Error('BTS file differs from the one fetched: ' + file.file);
    const operated = btsFlights(bytes, file.month).filter(row => row.date.startsWith(file.month));
    let kept = 0;
    for (const row of perDay(operated)) {
      const key = [row.date, row.direction, row.flight_number].join('|');
      if (flights.has(key)) continue;
      flights.set(key, {...row, city: cities.get(row.airport)?.name || row.city});
      kept++;
    }
    datasets.push({id: 'bts-ontime-' + file.month, month: file.month, url: file.url, sha256: file.sha256, bytes: file.bytes, fetched_at: file.fetched_at,
      sea_flights_operated: operated.length, kept});
    fetched['bts-ontime'] = [fetched['bts-ontime'], file.fetched_at].filter(Boolean).sort().at(-1);
  }
  const flightRows = [...flights.values()].sort((a, b) => (a.date + a.scheduled + a.flight_number).localeCompare(b.date + b.scheduled + b.flight_number));
  // Codeshares: one departure or arrival listed under several flight numbers (same date, time, gate and airport).
  const groups = new Map();
  for (const row of flightRows) {
    const key = [row.date, row.direction, row.scheduled, row.gate, row.airport].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  let operation = 0;
  for (const rows of groups.values()) { operation++; for (const row of rows) row.operation = 'op-' + String(operation).padStart(4, '0'); }
  const trafficBytes = fs.readFileSync(path.join(raw, 'traffic-sea.json'));
  const api = [{kind: 'traffic', url: TRAFFIC_API, sha256: sha256(trafficBytes),
    fetched_at: (index.api || []).find(row => row.kind === 'traffic')?.fetched_at || fs.statSync(path.join(raw, 'traffic-sea.json')).mtime.toISOString()}];
  const traffic = JSON.parse(trafficBytes.toString('utf8')).map(row => ({
    month: row.reporting_month.slice(0, 7), airport: row.origin_airport_code, departures: Number(row.total_departures),
    passengers: Number(row.total_passengers), seats: Number(row.total_seats), domestic_passengers: Number(row.domestic_passengers || 0),
    international_passengers: Number(row.outbound_international_1 || 0)}));
  return {flightRows, flightCaptures, datasets, deskPages, products: [...products.values()].sort((a, b) => lookupOrder.get(a.id) - lookupOrder.get(b.id)), traffic, api, fetched};
}

// US Pacific time: UTC-07:00 from the second Sunday of March to the first Sunday of November, else UTC-08:00.
function pacificOffset(date) {
  const [year, month, day] = date.split('-').map(Number);
  const sunday = (m, nth) => { const first = new Date(Date.UTC(year, m - 1, 1)).getUTCDay(); return 1 + (7 - first) % 7 + 7 * (nth - 1); };
  const key = month * 100 + day;
  return key >= 300 + sunday(3, 2) && key < 1100 + sunday(11, 1) ? '-07:00' : '-08:00';
}

// One JSON object per line inside each list, so a change to one row is one line of diff.
function serialize(value) {
  const lines = ['{'];
  const entries = Object.entries(value);
  entries.forEach(([key, entry], index) => {
    const comma = index < entries.length - 1 ? ',' : '';
    if (Array.isArray(entry) && entry.length && typeof entry[0] === 'object') {
      lines.push(' ' + JSON.stringify(key) + ': [');
      entry.forEach((row, rowIndex) => lines.push('  ' + JSON.stringify(row) + (rowIndex < entry.length - 1 ? ',' : '')));
      lines.push(' ]' + comma);
    } else lines.push(' ' + JSON.stringify(key) + ': ' + JSON.stringify(entry) + comma);
  });
  return lines.join('\n') + '\n}\n';
}

// Writes the four reference files; with check, compares them with the committed files instead and lists differences.
function write(result, raw, check = false) {
  const differs = [];
  const save = (name, text) => {
    const file = path.join(OUT, name);
    if (!check) fs.writeFileSync(file, text);
    else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) differs.push(name);
  };
  const collected = [...result.flightCaptures, ...result.deskPages, ...result.products].length;
  const flights = result.flightRows.map(row => ({id: 'flight-' + row.date.replace(/-/g, '') + '-' + row.flight_number + '-' + row.direction[0].toUpperCase(),
    ...row, scheduled_at: row.scheduled ? row.date + 'T' + row.scheduled + ':00' + pacificOffset(row.date) : null}));
  save('flights.json', serialize({
    schema: 'gatereturn.public-flights.v1', partition: 'real',
    description: 'SEA arrivals and departures from two public sources. (1) Rows with source_capture: listed on the Port of Seattle SEA flight-status page, read from copies the Internet Archive saved of public search results, and for 2026-12 (no archived copy) from the live page read on 2026-12-12 (archive_url null); status is as shown when the page was read. (2) Rows with source_dataset: flights that operated, from the BTS Marketing Carrier On-Time Performance file of that month (U.S. DOT, public domain), ' + BTS_PER_DAY + ' arrivals and ' + BTS_PER_DAY + ' departures a day at evenly spaced positions of the day\'s schedule; BTS lists no gate, carousel or status. Scheduled times are SEA local time; scheduled_at adds the Pacific offset of that date.',
    publisher: 'Port of Seattle; U.S. DOT Bureau of Transportation Statistics', page: 'https://www.portseattle.org/sea/flight-status (earlier /sea-tac/flight-status)',
    dataset: 'https://www.transtats.bts.gov/DL_SelectFields.aspx?gnoyr_VQ=FGK&QO_fu146_anzr=b0-gvzr (Marketing Carrier On-Time Performance, Beginning January 2018)',
    method: 'GET of web.archive.org/web/<capture>id_/<url>, of the live page, and of ' + BTS_BASE + '<file>, parsed by fixtures/reference/collect.cjs; sha256 of the bytes read',
    collected_at: result.fetched.flights, bts_collected_at: result.fetched['bts-ontime'] || null, captures: result.flightCaptures, datasets: result.datasets, flights}));
  const editions = result.deskPages.filter(row => row.facts.opens && row.facts.office).sort((a, b) => a.capture.localeCompare(b.capture))
    .map(row => ({id: 'desk-edition-' + row.capture, desk_id: 'terminal',
      effective_from: row.capture.slice(0, 4) + '-' + row.capture.slice(4, 6) + '-' + row.capture.slice(6, 8),
      capture: row.capture, url: row.url, archive_url: row.archive_url, sha256: row.sha256, ...row.facts}));
  save('desk-pages.json', serialize({
    schema: 'gatereturn.public-desk-pages.v1', partition: 'real',
    description: 'The SEA Airport Lost and Found page as published on each date the Internet Archive saved a distinct copy: office, hours, closed holidays, phone, minimum hold, update cadence and drop boxes. An edition applies from its capture date until the next one.',
    publisher: 'Port of Seattle', page: 'https://www.portseattle.org/services-amenities/lost-and-found',
    collected_at: result.fetched['desk-pages'],
    unparsed: result.deskPages.filter(row => !(row.facts.opens && row.facts.office)).map(row => ({capture: row.capture, archive_url: row.archive_url, sha256: row.sha256})),
    editions}));
  save('products.json', serialize({
    schema: 'gatereturn.public-products.v1', partition: 'real',
    description: 'Makes and models of the three item kinds GateReturn handles, each from one archived copy of the maker\'s own product page (latest copy in 2025-2026). colors keeps only the candidate colour names that appear on that page.',
    method: 'CDX lookup (latest 200 text/html capture in 2025-2026 under the given prefix whose URL query only names a product variant or page view, so no ad, campaign, share or recommendation parameters), GET of the capture, case-insensitive colour-name match',
    collected_at: result.fetched.products || null, not_archived: PRODUCTS.filter(spec => !result.products.some(row => row.id === spec.id)).map(spec => spec.id),
    products: result.products.filter(row => row.colors.length)}));
  const api = result.api.find(row => row.kind === 'traffic');
  save('traffic.json', serialize({
    schema: 'gatereturn.public-traffic.v1', partition: 'real',
    description: 'Monthly departures and passengers on flights leaving SEA, from the U.S. DOT Bureau of Transportation Statistics T-100 segment summary by origin airport (public domain).',
    publisher: 'U.S. DOT Bureau of Transportation Statistics', dataset: 'https://data.bts.gov/d/r495-tyji',
    request: api.url, fetched_at: api.fetched_at, sha256: api.sha256,
    months: result.traffic.map(row => ({id: 'traffic-SEA-' + row.month, ...row}))}));
  return {collected, flights: flights.length, editions: editions.length, products: result.products.filter(row => row.colors.length).length, ...(check ? {differs} : {})};
}

async function main() {
  const [command, raw] = process.argv.slice(2);
  if (!raw || !['fetch', 'build', 'check'].includes(command)) throw new Error('Usage: node fixtures/reference/collect.cjs fetch|build|check RAW_DIR');
  if (command === 'fetch') return fetchAll(path.resolve(raw));
  const result = build(path.resolve(raw));
  const written = write(result, raw, command === 'check');
  console.log(JSON.stringify(written));
  if (command === 'check' && written.differs.length) process.exitCode = 1;
  const byMonth = {};
  for (const row of result.flightRows) {
    const entry = byMonth[row.date.slice(0, 7)] ||= {port_arrivals: 0, port_departures: 0, bts_arrivals: 0, bts_departures: 0};
    entry[(row.source_dataset ? 'bts_' : 'port_') + row.direction + 's']++;
  }
  console.log(JSON.stringify({flights: result.flightRows.length, flight_captures: result.flightCaptures.length, bts_files: result.datasets.length,
    flight_months: Object.fromEntries(Object.entries(byMonth).sort()),
    flight_dates: new Set(result.flightRows.map(row => row.date)).size, desk_pages: result.deskPages.length, products: result.products.map(row => row.id + ':' + row.colors.length), traffic_months: result.traffic.length}, null, 1));
  return result;
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = {build, parseFlights, deskFacts, plainPage, PRODUCTS};

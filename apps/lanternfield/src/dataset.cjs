'use strict';
// Read-only Lanternfield dataset (dataset/*.json, written by scripts/generate.cjs). It is the single source of
// truth for cities, hosts, listings, nightly prices, Experiences, Services, the generated bookings of other
// guests, host blocks, reviews, messages and the modeled rules. Loaded once per process and shared by every
// run; nothing here writes. Run changes (bookings, reviews, threads, events) live in the account data.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const DIR = path.join(__dirname, '../dataset');
// Files covered by the dataset hash that each seed is pinned to, in hashing order.
const FILES = ['catalog.json', 'prices.json', 'stays.json', 'reviews.json', 'messages.json', 'rules.json'];
const sha256Of = buffers => { const h = crypto.createHash('sha256'); for (const b of buffers) h.update(b); return h.digest('hex'); };
const rows = table => table.rows.map(r => Object.fromEntries(table.columns.map((c, i) => [c, r[i]])));
const DAY_MS = 86400000;

let cache = null;
function load() {
  if (cache) return cache;
  const bytes = Object.fromEntries(FILES.map(f => [f, fs.readFileSync(path.join(DIR, f))]));
  const json = f => JSON.parse(bytes[f].toString('utf8'));
  const catalog = json('catalog.json'), prices = json('prices.json'), staysFile = json('stays.json'), reviewsFile = json('reviews.json'), messagesFile = json('messages.json'), rules = json('rules.json');
  const stays = rows(staysFile.stays), blocks = rows(staysFile.blocks), experienceBookings = rows(staysFile.experience_bookings);
  const reviews = rows(reviewsFile.reviews), messages = rows(messagesFile.messages);
  const group = (list, key) => { const m = new Map(); for (const x of list) { if (!m.has(x[key])) m.set(x[key], []); m.get(x[key]).push(x); } return m; };
  cache = {
    dataset_id: catalog.dataset_id, version: catalog.version, sha256: sha256Of(FILES.map(f => bytes[f])),
    catalog, rules, prices, stays, blocks, reviews, messages, experienceBookings,
    cities: new Map(catalog.cities.map(c => [c.city_id, c])),
    hosts: new Map(catalog.hosts.map(h => [h.host_id, h])),
    listings: new Map(catalog.listings.map(l => [l.listing_id, l])),
    experiences: new Map(catalog.experiences.map(e => [e.experience_id, e])),
    services: new Map(catalog.services.map(s => [s.service_id, s])),
    staysById: new Map(stays.map(s => [s.stay_id, s])),
    staysByListing: group(stays, 'listing_id'), blocksByListing: group(blocks, 'listing_id'),
    reviewsByListing: group(reviews, 'listing_id'), expBookingsBySlot: group(experienceBookings, 'slot_id'),
    firstMs: Date.parse(prices.first_night + 'T00:00:00Z')
  };
  return cache;
}
const listing = id => load().listings.get(id) || null;
const city = id => load().cities.get(id) || null;
const host = id => load().hosts.get(id) || null;
// Dataset nightly price of a listing on a date (cents), or null outside the calendar.
function basePrice(listingId, date) {
  const d = load(), arr = d.prices.listings[listingId];
  const i = Math.round((Date.parse(date + 'T00:00:00Z') - d.firstMs) / DAY_MS);
  return arr && i >= 0 && i < arr.length ? arr[i] * 100 : null;
}
module.exports = { load, listing, city, host, basePrice, FILES, sha256Of, DIR };

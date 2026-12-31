#!/usr/bin/env node
'use strict';
// lanternfield-gen: builds the whole Lanternfield dataset and the seeded users from the local inputs in sources/.
//   node scripts/generate.cjs           write dataset/*.json, fixtures/users/*.json, fixtures/minimal.json,
//                                       fixtures/binding.json and fixtures/clock.json
//   node scripts/generate.cjs --check   regenerate in memory and fail if any committed file differs
// Deterministic: one seed (SEED) and a separate PRNG stream per record, so a change in one part does not
// reshuffle the rest. No network access. Inputs, in order of use (each optional; a missing input is recorded as a
// gap in dataset/sources.json and the interim or modeled input is used):
//   sources/boundaries/<city>.json  neighborhood outlines (Census TIGER/Line or city open data), for names and placement
//   sources/registry/<city>.json    short-term rental registry unit counts by neighborhood and registration type
//   sources/gsa-per-diem.json       GSA per diem lodging rates by city and month (monthly price index)
//   sources/taxes.json              official lodging tax components per city
//   sources/interim/*.json          interim names, provisional taxes and modeled price levels, used only when the above are absent
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const PKG = path.resolve(__dirname, '..');
const P = require('./generator/pools.cjs'), RULES = require('./generator/rules.cjs'), U = require('./generator/users.cjs');
const { compose, listingTerms } = require('../src/pricing.cjs');
const { stayRefund } = require('../src/policy.cjs');
const T = require('../src/time.cjs');
const { addDays, nightsOf, daysBetween, weekday } = require('../src/util.cjs');
const { FILES, sha256Of } = require('../src/dataset.cjs');

const GEN = { name: 'lanternfield-gen', version: '1.0.0' }, SEED = 'lanternfield-2026-12';
const DATASET_ID = 'lanternfield-gen', VERSION = '2026-12-31.1';
const FIRST = '2025-01-01', LAST = '2027-03-31', WINDOW_END = '2026-12-31', CUTOFF = '2026-12-01';
const CITIES = [
  { city_id: 'austin', name: 'Austin', state: 'TX', zone: 'America/Chicago', code: 'aus' },
  { city_id: 'chicago', name: 'Chicago', state: 'IL', zone: 'America/Chicago', code: 'chi' },
  { city_id: 'san-francisco', name: 'San Francisco', state: 'CA', zone: 'America/Los_Angeles', code: 'sf' }
];
// Property types with their own yard or porch (the only ones whose titles may name one).
const HOUSE = ['home', 'bungalow', 'townhouse', 'cottage', 'guesthouse'];
const PER_CITY = 60, HOSTS_PER_CITY = { austin: 43, chicago: 44, 'san-francisco': 43 };
const PROVENANCE = { origin: 'synthetic', generator: GEN.name, version: GEN.version, seed: SEED };

// ---- PRNG (mulberry32 per scope)
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(scope) { let a = hash32(SEED + ':' + scope); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function weighted(r, pairs) { const tot = pairs.reduce((s, p) => s + p[1], 0); let x = r() * tot; for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs[pairs.length - 1][0]; }
function normal(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const hhmm = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// ---- Inputs
const inputs = [], gaps = [];
function input(rel, need) {
  const f = path.join(PKG, 'sources', rel);
  if (!fs.existsSync(f)) { inputs.push({ file: 'sources/' + rel, present: false, needed_for: need }); return null; }
  const bytes = fs.readFileSync(f);
  inputs.push({ file: 'sources/' + rel, present: true, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), needed_for: need });
  return JSON.parse(bytes.toString('utf8'));
}
const interimHoods = input('interim/neighborhoods.json', 'neighborhood names until boundary files exist');
const neighborhoods = {}, registry = {};
for (const c of CITIES) {
  const b = input(`boundaries/${c.city_id}.json`, `neighborhood names and outlines for ${c.name} (listing placement and the results map)`);
  const reg = input(`registry/${c.city_id}.json`, `short-term rental unit counts by neighborhood and registration type for ${c.name}`);
  neighborhoods[c.city_id] = b ? b.neighborhoods.map(n => ({ name: n.name, rings: n.rings })) : interimHoods.cities[c.city_id].map(name => ({ name, rings: null }));
  if (!b) gaps.push(`${c.name}: no neighborhood boundary file; neighborhood names are interim and listings have no location (location null).`);
  registry[c.city_id] = reg;
  if (!reg) gaps.push(`${c.name}: no short-term rental registry counts; listings are spread evenly across neighborhoods and carry no registration type.`);
}
const gsa = input('gsa-per-diem.json', 'monthly price index by city (GSA per diem lodging rates, FY2025 to FY2027)');
const levels = input('interim/price-levels.json', 'modeled city price levels and the monthly index until the GSA file exists');
if (!gsa) gaps.push('No GSA per diem file; the monthly price index is the modeled interim index in sources/interim/price-levels.json.');
const taxInput = input('taxes.json', 'official lodging tax components per city') || input('interim/taxes.json', 'provisional tax components until the checked tax file exists');
if (taxInput.status !== 'official') gaps.push('Tax rates are provisional and unverified (sources/interim/taxes.json); every quote labels its tax lines with that status.');
gaps.push('No photographs are bundled yet; every listing, experience and service has an empty photos list.');
const rules = RULES.build(taxInput);

function monthIndex(cityId, date) {
  const m = date.slice(0, 7);
  if (gsa) {
    const rows = gsa.rows.filter(x => x.city_id === cityId);
    const row = rows.find(x => x.month === m) || rows.find(x => x.month.slice(5) === m.slice(5));
    const mean = rows.reduce((s, x) => s + x.lodging_usd, 0) / rows.length;
    return row.lodging_usd / mean;
  }
  return levels.cities[cityId].month_index[+m.slice(5) - 1];
}

// ---- Geometry (only with boundary files)
function inside(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function pointIn(r, rings) {
  const outer = rings[0], xs = outer.map(p => p[0]), ys = outer.map(p => p[1]);
  for (let k = 0; k < 500; k++) { const p = [Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + r() * (Math.max(...ys) - Math.min(...ys))]; if (inside(p, outer) && !rings.slice(1).some(h => inside(p, h))) return { lat: +p[1].toFixed(5), lon: +p[0].toFixed(5) }; }
  throw new Error('No point found inside an outline');
}

// ---- Listings and hosts
const SEED_STAYS = Object.values(U.USERS).flatMap(u => u.stays);
const SEED_LISTINGS = new Set(SEED_STAYS.map(s => s[0]));
const PTYPES = {
  austin: [['home', 30], ['bungalow', 20], ['condo', 15], ['apartment', 15], ['guesthouse', 12], ['townhouse', 8]],
  chicago: [['apartment', 35], ['flat', 20], ['condo', 18], ['home', 10], ['loft', 10], ['townhouse', 7]],
  'san-francisco': [['apartment', 30], ['flat', 25], ['home', 12], ['condo', 15], ['cottage', 8], ['loft', 10]]
};
const EXTRA_AMENITIES = [['washer', 0.7], ['dryer', 0.65], ['air_conditioning', 0.75], ['dedicated_workspace', 0.5], ['tv', 0.8], ['free_parking', 0.35], ['paid_parking', 0.2], ['dishwasher', 0.55], ['coffee_maker', 0.85], ['hair_dryer', 0.8], ['iron', 0.6], ['patio', 0.4], ['bbq_grill', 0.25], ['ev_charger', 0.08], ['gym', 0.1], ['elevator', 0.15], ['first_aid_kit', 0.6], ['fire_extinguisher', 0.85], ['bathtub', 0.45], ['hot_tub', 0.06], ['books_and_games', 0.4]];
const CITY_AMENITY = { austin: [['pool', 0.14]], chicago: [['radiant_heating', 0.1], ['lake_view', 0.08]], 'san-francisco': [['city_skyline_view', 0.12], ['garden', 0.3]] };
const BED_CAP = { king: 2, queen: 2, double: 2, twin: 1, bunk: 2, sofa_bed: 2 };
const RULE_TEXT = ['Please take off shoes inside.', 'No parties or events.', 'Please sort recycling into the blue bin.', 'Keep the front gate closed.', 'Quiet on the shared stairs after 10 pm.', 'Please run the dishwasher before checkout.', 'Street parking only; follow posted signs.'];

const hosts = [], listings = [];
const hostUsedNames = new Set();
for (const c of CITIES) {
  const hr = rng('hosts:' + c.city_id), cityHosts = [];
  for (let k = 0; k < HOSTS_PER_CITY[c.city_id]; k++) {
    let name; do { name = pick(hr, P.FIRST) + (hr() < 0.1 ? ' ' + pick(hr, P.PAIRS) : ''); } while (hostUsedNames.has(name + c.city_id));
    hostUsedNames.add(name + c.city_id);
    const work = pick(hr, P.WORK), joined = int(hr, 2013, 2024);
    const h = { host_id: `lf-host-${c.code}-${String(k + 1).padStart(3, '0')}`, city_id: c.city_id, name, joined_year: joined, superhost: hr() < 0.38,
      response_rate_pct: int(hr, 88, 100), response_time: weighted(hr, [['within an hour', 50], ['within a few hours', 35], ['within a day', 15]]),
      languages: pick(hr, P.LANGS), work, about: `${work} living in ${c.name}. I love ${pick(hr, P.HOBBY)} and sharing my favorite corners of the city.`,
      identity_verified: true, provenance: { ...PROVENANCE, method: 'Invented host profile (first name only), drawn from the package name pools.' } };
    hosts.push(h); cityHosts.push(h);
  }
  const ar = rng('assign:' + c.city_id), order = [...Array(PER_CITY).keys()].sort(() => ar() - 0.5);
  const owner = new Array(PER_CITY);
  order.forEach((li, k) => { owner[li] = k < cityHosts.length ? cityHosts[k] : pick(ar, cityHosts); });
  const hoods = neighborhoods[c.city_id], reg = registry[c.city_id];
  const hoodWeights = hoods.map(h => [h, reg ? reg.rows.filter(x => x.neighborhood === h.name).reduce((s, x) => s + x.units, 0) : 1]);
  for (let i = 1; i <= PER_CITY; i++) {
    const id = `lf-${c.code}-${String(i).padStart(4, '0')}`, r = rng('listing:' + id);
    const f = { ...(U.FORCED[id] || {}) };
    if (SEED_LISTINGS.has(id) && !f.type_of_place) f.type_of_place = 'entire_home';
    const place = f.type_of_place || weighted(r, [['entire_home', 78], ['private_room', 18], ['shared_room', 4]]);
    const ptype = f.property_type || (place === 'entire_home' ? weighted(r, PTYPES[c.city_id]) : place === 'private_room' ? weighted(r, [['room', 75], ['suite', 25]]) : 'shared');
    const bedrooms = f.bedrooms ?? (place === 'entire_home' ? weighted(r, [[0, 10], [1, 35], [2, 30], [3, 17], [4, 8]]) : 1);
    const rooms = [];
    if (place === 'shared_room') rooms.push({ room: 'Shared room', beds: [{ type: 'twin', count: 1 }] });
    else if (place === 'private_room') rooms.push({ room: 'Your room', beds: [{ type: pick(r, ['queen', 'queen', 'double', 'king']), count: 1 }] });
    else if (bedrooms === 0) rooms.push({ room: 'Living area', beds: [{ type: 'queen', count: 1 }] });
    else for (let b = 1; b <= bedrooms; b++) rooms.push({ room: `Bedroom ${b}`, beds: [b === 1 ? { type: pick(r, ['king', 'queen', 'queen']), count: 1 } : weighted(r, [[{ type: 'queen', count: 1 }, 45], [{ type: 'double', count: 1 }, 20], [{ type: 'twin', count: 2 }, 25], [{ type: 'bunk', count: 1 }, 10]])] });
    if (place === 'entire_home' && (f.sofa ?? r() < 0.3)) rooms.push({ room: 'Living room', beds: [{ type: 'sofa_bed', count: 1 }] });
    const beds = rooms.reduce((s, x) => s + x.beds.reduce((t, b) => t + b.count, 0), 0);
    const maxGuests = place === 'shared_room' ? 1 : place === 'private_room' ? 2 : Math.min(10, rooms.reduce((s, x) => s + x.beds.reduce((t, b) => t + b.count * BED_CAP[b.type], 0), 0));
    const bathrooms = place === 'entire_home' ? (bedrooms <= 1 ? 1 : bedrooms === 2 ? pick(r, [1, 1.5, 2]) : pick(r, [2, 2.5, 3])) : 1;
    const bathKind = place === 'entire_home' ? 'private' : pick(r, ['private', 'shared']);
    const guestsIncluded = Math.min(maxGuests, f.guests_included ?? (r() < 0.35 ? 2 : maxGuests));
    const extraGuest = guestsIncluded < maxGuests ? int(r, 3, 7) * 500 : 0;
    const cleaning = place === 'entire_home' ? (Math.round((40 + 20 * Math.max(1, bedrooms) + int(r, 0, 30)) / 5) * 5) * 100 : place === 'private_room' ? pick(r, [0, 15, 20, 25]) * 100 : 0;
    const weekly = r() < 0.6 ? pick(r, [5, 8, 10, 12, 15]) : 0;
    const monthly = r() < 0.4 ? Math.max(weekly + 5, pick(r, [15, 20, 25, 30])) : 0;
    let minStay = f.min_stay ?? weighted(r, [[1, 30], [2, 45], [3, 20], [4, 5]]);
    const policy = f.policy || weighted(r, [['flexible', 35], ['moderate', 35], ['firm', 18], ['strict', 12]]);
    const selfCheckIn = f.self_check_in !== undefined ? f.self_check_in : (r() < 0.6 ? pick(r, ['lockbox', 'smart_lock', 'keypad', 'building_staff']) : null);
    const checkInTime = f.check_in_time || pick(r, ['15:00', '16:00', '14:00']), checkoutTime = f.checkout_time || pick(r, ['10:00', '11:00']);
    const amenities = ['wifi', 'essentials', 'heating', 'hot_water', 'smoke_alarm', 'carbon_monoxide_alarm'];
    if (place === 'entire_home' || r() < 0.7) amenities.push('kitchen');
    for (const [a, p] of [...EXTRA_AMENITIES, ...CITY_AMENITY[c.city_id]]) if (r() < p) amenities.push(a);
    const crib = f.crib ?? (place === 'entire_home' && bedrooms >= 2 && r() < 0.25);
    if (crib) { amenities.push('crib'); if (r() < 0.6) amenities.push('high_chair'); }
    const petsAllowed = f.pets ?? (place === 'entire_home' && r() < 0.3);
    const quality = f.quality ?? +(4.35 + r() * 0.6).toFixed(2);
    const baseFactor = place === 'entire_home' ? [0.82, 1.0, 1.38, 1.75, 2.15][bedrooms] : place === 'private_room' ? 0.52 : 0.32;
    const factor = f.factor ?? +(baseFactor * (0.9 + r() * 0.25) * (1 + (quality - 4.6) * 0.3)).toFixed(3);
    const hood = weighted(r, hoodWeights);
    const regType = reg ? weighted(r, reg.rows.filter(x => x.neighborhood === hood.name).map(x => [x.license_type, x.units])) : null;
    const typeName = P.PTYPE[place][ptype];
    const adj = pick(r, P.ADJ);
    const title = place === 'entire_home'
      ? `${adj} ${bedrooms === 0 ? 'studio' : bedrooms + 'BR'} ${typeName} ${r() < 0.5 ? pick(r, P.FEATURE[c.city_id].filter(x => HOUSE.includes(ptype) || !/porch|backyard|plunge pool|screened patio|garden patio|two-flat/.test(x))) : 'in ' + P.inHood(hood.name)}`
      : place === 'private_room' ? `${adj} ${typeName} in a ${pick(r, ['shared home', 'family home', 'two-flat', 'quiet house'])} in ${P.inHood(hood.name)}` : `Bed in a shared room near ${P.inHood(hood.name)} transit`;
    const mids = [...P.DESC_MID, ...(place === 'entire_home' ? P.DESC_HOME : P.DESC_ROOM)].sort(() => r() - 0.5).slice(0, 3);
    const description = [fill(pick(r, P.DESC_OPEN), { adj: adj.toLowerCase(), ptype: typeName, hood: P.inHood(hood.name) }), ...mids, pick(r, P.DESC_END)].join(' ');
    const categories = [];
    if (crib || bedrooms >= 3) categories.push('family_friendly');
    if (petsAllowed) categories.push('pet_friendly');
    if (amenities.includes('pool')) categories.push('pools');
    if (amenities.includes('dedicated_workspace')) categories.push('workspace');
    if (['bungalow', 'home', 'townhouse', 'flat'].includes(ptype) && r() < 0.3) categories.push('historic');
    if (['loft', 'condo', 'apartment'].includes(ptype) && r() < 0.18) categories.push('design');
    if (['guesthouse', 'cottage', 'suite'].includes(ptype)) categories.push('tiny_homes');
    if ((amenities.includes('lake_view') || amenities.includes('city_skyline_view')) || (c.city_id !== 'austin' && r() < 0.1)) categories.push('city_views');
    if (!categories.length) categories.push('popular');
    listings.push({
      listing_id: id, city_id: c.city_id, host_id: owner[i - 1].host_id, title, description, neighborhood: hood.name,
      location: hood.rings ? pointIn(r, hood.rings) : null, registration_type: regType,
      type_of_place: place, property_type: ptype, bedrooms, beds, bathrooms, bath_kind: bathKind, max_guests: maxGuests, sleeping: rooms,
      amenities, categories, instant_book: r() < 0.7, self_check_in: selfCheckIn, check_in_time: checkInTime, checkout_time: checkoutTime,
      min_stay: minStay, cancellation_policy: policy,
      fees: { cleaning_cents: cleaning, extra_guest_cents: extraGuest, guests_included: guestsIncluded },
      discounts: { weekly_pct: weekly, monthly_pct: monthly },
      house_rules: { check_in_after: checkInTime, checkout_before: checkoutTime, max_guests: maxGuests, pets_allowed: petsAllowed, smoking_allowed: false, events_allowed: false, quiet_hours: r() < 0.6 ? '22:00 to 07:00' : null, additional: r() < 0.6 ? [pick(r, RULE_TEXT)] : [] },
      listed_since: `${int(r, 2016, 2024)}-${String(int(r, 1, 12)).padStart(2, '0')}-01`,
      photos: [], price_step_usd: pick(r, [1, 5, 5, 10]), price_factor: factor, quality,
      provenance: { ...PROVENANCE, method: 'Listing attributes drawn by the listing\'s own PRNG stream; neighborhood weighted by registry counts when supplied; price factor from type, bedrooms and quality (modeled).' + (U.FORCED[id] ? ' Some attributes fixed by the seeded tasks (dataset/sources.json forced).' : '') }
    });
  }
}
const byId = new Map(listings.map(l => [l.listing_id, l]));
const cityOf = l => CITIES.find(c => c.city_id === l.city_id);
// Seeded stays must respect their listing's terms.
for (const s of SEED_STAYS) { const l = byId.get(s[0]), n = daysBetween(s[1], s[2]); if (l.min_stay > n) l.min_stay = n; if (s[3].a + s[3].c > l.max_guests) throw new Error('Seed stay exceeds max guests on ' + l.listing_id); }

// ---- Nightly prices
const NIGHTS = nightsOf(FIRST, addDays(LAST, 1));
const prices = {};
for (const l of listings) {
  const r = rng('prices:' + l.listing_id), level = levels.cities[l.city_id].level_usd;
  // Cheaper listings price in finer steps (a $10 step on a $50 room would repeat weeks).
  if (level * l.price_factor < 100) l.price_step_usd = 1; else if (level * l.price_factor < 200) l.price_step_usd = Math.min(l.price_step_usd, 5);
  const step = l.price_step_usd;
  const draw = d => {
    const wd = weekday(d), wf = wd === 5 || wd === 6 ? 1.18 : wd === 0 ? 0.96 : 1, trend = d >= '2027-01-01' ? 1.05 : d >= '2026-01-01' ? 1.03 : 1;
    const u = 0.93 + 0.01 * int(r, 0, 14);
    return Math.max(step, Math.round(level * l.price_factor * monthIndex(l.city_id, d) * wf * trend * u / step) * step);
  };
  const arr = NIGHTS.map(draw), seen = new Set();
  for (let i = 0; i < arr.length; i++) {
    if (weekday(NIGHTS[i]) !== 1 || i + 7 > arr.length) continue;
    let key = arr.slice(i, i + 7).join(','), tries = 0;
    while (seen.has(key)) { for (let k = i; k < i + 7; k++) arr[k] = draw(NIGHTS[k]); key = arr.slice(i, i + 7).join(','); if (++tries > 50) throw new Error('Cannot avoid a repeated week'); }
    seen.add(key);
  }
  prices[l.listing_id] = arr;
}
const priceOf = (id, d) => prices[id][daysBetween(FIRST, d)] * 100;
const quoteOf = (l, ci, co, g) => compose({ ...listingTerms(l), nights: nightsOf(ci, co).map(d => ({ date: d, price_cents: priceOf(l.listing_id, d) })), guests: { adults: g.a, children: g.c } }, rules);

// ---- Reserved nights: seeded users' bookings and nights kept free for the seeded tasks
const reserved = new Map(); // listing -> Set(date)
const reserve = (id, ci, co) => { if (!reserved.has(id)) reserved.set(id, new Set()); for (const n of nightsOf(ci, co)) reserved.get(id).add(n); };
for (const s of SEED_STAYS) if (!(s[6] && s[6].cancelled_at)) reserve(s[0], s[1], s[2]);
for (const [id, ci, co] of U.KEEP_FREE) reserve(id, ci, co);
const isReserved = (id, d) => reserved.has(id) && reserved.get(id).has(d);

// ---- Host blocks (generated; created before the history cutoff)
const blocks = [], blocked = new Map();
const BLOCK_NOTES = ['Owner stay', 'Maintenance', 'Family visiting', 'Painting', 'Personal use', 'Deep clean'];
for (const l of listings) {
  const r = rng('blocks:' + l.listing_id), c = cityOf(l), set = new Set(); let n = 0;
  for (const [from, to] of [['2025-01-01', '2025-12-31'], ['2026-01-01', '2026-12-31'], ['2027-01-01', '2027-03-31']]) {
    const count = weighted(r, [[0, 30], [1, 40], [2, 20], [3, 10]]);
    for (let k = 0; k < count; k++) {
      const start = addDays(from, int(r, 0, daysBetween(from, to) - 2)), end = addDays(start, int(r, 2, 7));
      const nights = nightsOf(start, end);
      if (end > addDays(LAST, 1) || nights.some(d => set.has(d) || isReserved(l.listing_id, d))) continue;
      let created = addDays(start, -int(r, 10, 90)); if (created >= CUTOFF) created = addDays(CUTOFF, -int(r, 1, 20));
      nights.forEach(d => set.add(d));
      blocks.push([`hb-${l.listing_id}-${String(++n).padStart(2, '0')}`, l.listing_id, start, end, T.iso(T.instant(created, hhmm(int(r, 8 * 60, 21 * 60)), c.zone), c.zone), pick(r, BLOCK_NOTES)]);
    }
  }
  blocked.set(l.listing_id, set);
}

// ---- Bookings of other guests (generated) and the seeded users' bookings (account_ref set)
const stays = [];
const occupied = new Map(listings.map(l => [l.listing_id, new Set()]));
const isFree = (id, d) => !isReserved(id, d) && !blocked.get(id).has(d) && !occupied.get(id).has(d);
for (const l of listings) {
  const r = rng('stays:' + l.listing_id), c = cityOf(l); let seq = 0;
  for (let i = 0; i < NIGHTS.length;) {
    const d = NIGHTS[i];
    if (!isFree(l.listing_id, d)) { i++; continue; }
    const p = 0.18 * monthIndex(l.city_id, d) * (1 + (l.quality - 4.6)) * (weekday(d) === 5 ? 1.5 : 1);
    if (r() >= p) { i++; continue; }
    let len = l.min_stay + weighted(r, [[0, 40], [1, 28], [2, 15], [3, 8], [4, 5], [6, 3], [9, 1]]);
    let run = 0; while (run < len && i + run < NIGHTS.length && isFree(l.listing_id, NIGHTS[i + run])) run++;
    if (run < l.min_stay) { i++; continue; }
    len = run;
    const lead = weighted(r, [[int(r, 1, 7), 25], [int(r, 8, 30), 40], [int(r, 31, 90), 30], [int(r, 91, 180), 5]]);
    const bookedDay = addDays(d, -lead);
    if (bookedDay >= CUTOFF) { i++; continue; }
    const adults = Math.min(l.max_guests, weighted(r, [[1, 25], [2, 55], [3, 10], [4, 10]]));
    const children = l.max_guests > adults && r() < 0.15 ? int(r, 1, l.max_guests - adults) : 0;
    const g = { a: adults, c: children, i: r() < 0.05 ? 1 : 0, p: l.house_rules.pets_allowed && r() < 0.2 ? 1 : 0 };
    const checkOut = addDays(d, len), q = quoteOf(l, d, checkOut, g);
    const bookedAt = T.iso(T.instant(bookedDay, hhmm(int(r, 8 * 60, 22 * 60)), c.zone), c.zone);
    const cancelled = r() < 0.04;
    let cancelledAt = null;
    if (cancelled) { let cd = addDays(bookedDay, int(r, 0, Math.max(0, lead - 1))); if (cd >= CUTOFF) cd = addDays(CUTOFF, -1); if (cd < bookedDay) cd = bookedDay; cancelledAt = T.iso(T.instant(cd, '23:30', c.zone), c.zone); }
    stays.push([`st-${l.listing_id}-${String(++seq).padStart(3, '0')}`, l.listing_id, d, checkOut, g.a, g.c, g.i, g.p, cancelled ? 'cancelled' : 'confirmed', bookedAt, cancelledAt, pick(r, P.FIRST), q.total_cents, null]);
    if (cancelled) { i++; continue; }
    for (let k = 0; k < len; k++) occupied.get(l.listing_id).add(NIGHTS[i + k]);
    i += len;
  }
}

// ---- Seeds (built before reviews and messages so the seeded users' records join the dataset tables)
const binding = { people: [], accounts: [], objects: {} };
const seeds = {}, seedReviews = [], seedMessages = [];
const hostView = byId.get(U.HOST_VIEW_LISTING).host_id;
const code = s => 'LF' + crypto.createHash('sha256').update(SEED + s).digest('hex').slice(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
for (const [uid, u] of Object.entries(U.USERS)) {
  const clock = U.CLOCKS[uid];
  const person = 'person-' + uid;
  binding.people.push({ person_id: person, name: u.person });
  binding.accounts.push({ app_id: 'lanternfield', account_id: uid, owner_person_id: person });
  const counters = {};
  const next = (p, w = 4) => { counters[p] = (counters[p] || 0) + 1; return `${p}-${String(counters[p]).padStart(w, '0')}`; };
  const savedGuests = u.saved_guests.map(([name, kind]) => ({ guest_id: next('sg'), name, kind }));
  const gen = method => ({ ...PROVENANCE, method });
  const bookings = [], reviews = [], threads = [];
  u.stays.forEach((s, k) => {
    const [lid, ci, co, g, before, review, extra = {}] = s, l = byId.get(lid), c = cityOf(l);
    const price = quoteOf(l, ci, co, g);
    const bookedAt = T.iso(T.instant(addDays(ci, -before), '19:30', c.zone), c.zone);
    const id = next('bk');
    const b = {
      booking_id: id, confirmation_code: code(uid + id), kind: 'stay', status: 'confirmed', listing_id: lid, experience_id: null, service_id: null, package_id: null,
      city_id: l.city_id, check_in: ci, check_out: co, slot_start: null, nights: daysBetween(ci, co),
      guests: { adults: g.a, children: g.c, infants: g.i, pets: g.p },
      saved_guest_ids: savedGuests.slice(0, g.a + g.c + g.i).map(x => x.guest_id), policy: l.cancellation_policy,
      price, paid_cents: price.total_cents, refunded_cents: 0, booked_at: bookedAt,
      payment: { method: 'simulated card', brand: u.card.brand, last4: u.card.last4 }, changes: [], cancellation: null, revision: 0,
      provenance: gen('Seeded past or upcoming stay of the user, priced through compose() at the dataset nightly prices.')
    };
    if (extra.cancelled_at) {
      const refund = stayRefund(b, { zone: c.zone, checkInTime: l.check_in_time }, Date.parse(extra.cancelled_at), rules);
      b.status = 'cancelled'; b.refunded_cents = refund.refund_cents;
      b.cancellation = { at: extra.cancelled_at, by: 'guest', refund_cents: refund.refund_cents, rule: refund.rule, event_id: null };
    }
    bookings.push(b);
    stays.push([`st-${uid}-${id}`, lid, ci, co, g.a, g.c, g.i, g.p, b.status === 'cancelled' ? 'cancelled' : 'confirmed', bookedAt, b.cancellation ? b.cancellation.at : null, u.first, price.total_cents, uid]);
    if (review) {
      const [overall, cl, ac, chk, com, loc, val, text] = review;
      const created = T.iso(T.instant(addDays(co, 2), '10:15', c.zone), c.zone);
      const rv = { review_id: next('rv'), booking_id: id, listing_id: lid, overall, ratings: { cleanliness: cl, accuracy: ac, check_in: chk, communication: com, location: loc, value: val }, text, created_at: created, provenance: gen('Seeded review written by the user, fixed in scripts/generator/users.cjs.') };
      reviews.push(rv);
      seedReviews.push([`rv-${uid}-${rv.review_id}`, `st-${uid}-${id}`, lid, created, u.first, overall, cl, ac, chk, com, loc, val, text, uid]);
    }
  });
  for (const [lid, stayIndex, msgs] of u.threads) {
    const l = byId.get(lid), h = hosts.find(x => x.host_id === l.host_id), b = bookings[stayIndex - 1];
    if (b.listing_id !== lid) throw new Error('Thread booking mismatch for ' + uid);
    const tid = next('th');
    const messages = msgs.map(([from, at, body]) => ({ message_id: next('ms'), from, body: fill(body, { host: h.name.split(' ')[0] }), sent_at: at }));
    threads.push({ thread_id: tid, listing_id: lid, booking_id: b.booking_id, host_id: l.host_id, created_at: messages[0].sent_at, unread: false, messages });
    messages.forEach(m => seedMessages.push([`ms-${uid}-${m.message_id}`, `th-${uid}-${tid}`, `st-${uid}-${b.booking_id}`, lid, m.sent_at, m.from, m.body, uid]));
  }
  const wishlists = u.wishlists.map(([name, ids], k) => ({ wishlist_id: next('wl'), name, created_at: `2026-0${k + 3}-0${k + 2}T20:00:00-06:00`, items: ids.map(id => ({ kind: 'listing', id, added_at: `2026-0${k + 3}-0${k + 2}T20:05:00-06:00` })) }));
  for (const b of bookings) if (Date.parse(b.booked_at) > Date.parse(clock)) throw new Error('Seed booking after the seed clock: ' + uid);
  seeds[uid] = {
    schema: 'lanternfield.seed.v1', account_id: uid, owner_person_id: person, seed_clock: clock,
    dataset: { dataset_id: DATASET_ID, version: VERSION, sha256: null },
    guest: { first_name: u.first, last_name: u.last, display_name: u.first, email: u.email, phone: u.phone, member_since: u.since, about: u.about, identity_verified: true,
      card: { brand: u.card.brand, last4: u.card.last4, label: 'simulated card' }, provenance: gen('Invented guest profile; name, email, phone and card are fictional.') },
    saved_guests: savedGuests, preferences: { currency: 'USD', language: 'English' }, host_view: { host_id: hostView },
    bookings, reviews, threads, wishlists, overlay: { calendar_ops: [], calendar_versions: {} }, event_log: [], counters
  };
}
const hv = hosts.find(h => h.host_id === hostView);
binding.people.push({ person_id: 'person-' + hostView, name: hv.name });
binding.accounts.push({ app_id: 'lanternfield', account_id: hostView, owner_person_id: 'person-' + hostView });

// ---- Reviews (generated, for finished stays) and messages (generated threads)
const reviews = [], messages = [];
const confirmedStays = stays.filter(s => s[8] === 'confirmed' && s[13] === null);
const hostName = id => hosts.find(h => h.host_id === id).name.split(' ')[0];
for (const s of confirmedStays) {
  const [sid, lid, ci, co] = s, l = byId.get(lid), c = cityOf(l), r = rng('review:' + sid);
  const vars = { host: hostName(l.host_id), hood: P.inHood(l.neighborhood), city: c.name };
  if (co <= WINDOW_END && r() < 0.5) {
    const day = addDays(co, int(r, 0, 13));
    if (day <= WINDOW_END) {
      const overall = clamp(Math.round(l.quality + normal(r) * 0.55), 1, 5);
      const cat = () => clamp(overall + weighted(r, [[0, 70], [1, 15], [-1, 15]]), 1, 5);
      const pools = overall >= 5 ? ['high', 'high'] : overall === 4 ? ['high', r() < 0.5 ? 'mid' : 'high'] : overall === 3 ? ['mid', r() < 0.5 ? 'low' : 'mid'] : ['low', 'low'];
      const used = new Set(), text = pools.map(k => { let t; do { t = pick(r, P.REVIEW[k]); } while (used.has(t)); used.add(t); return fill(t, vars); }).join(' ');
      reviews.push([`rv-${sid}`, sid, lid, T.iso(T.instant(day, hhmm(int(r, 8 * 60, 22 * 60)), c.zone), c.zone), s[11], overall, cat(), cat(), cat(), cat(), cat(), cat(), text, null]);
    }
  }
  const m = rng('messages:' + sid);
  const thread = (kind, firstDay, minutes) => {
    const ask = T.instant(firstDay, hhmm(minutes), c.zone), reply = ask + int(m, 10, 300) * 60000;
    if (T.localDate(ask, c.zone) > WINDOW_END) return;
    const tid = `th-${sid}-${kind}`;
    messages.push([`ms-${sid}-${kind}-1`, tid, sid, lid, T.iso(ask, c.zone), 'guest', fill(pick(m, P.GUEST_ASK), { host: vars.host })]);
    messages.push([`ms-${sid}-${kind}-2`, tid, sid, lid, T.iso(reply, c.zone), 'host', fill(pick(m, P.HOST_REPLY), { guest: s[11] })]);
  };
  if (m() < 0.06) { const bd = s[9].slice(0, 10); thread('b', bd, int(m, 8 * 60, 21 * 60)); }
  if (m() < 0.05) thread('a', addDays(ci, -int(m, 1, 3)), int(m, 9 * 60, 20 * 60));
}
reviews.push(...seedReviews); messages.push(...seedMessages);

// ---- Experiences and Services (Chicago)
const chicago = CITIES[1];
const experiences = P.EXPERIENCES.map(([title, category, minutes, price, cap, hood], k) => {
  const id = `lf-exp-${String(k + 1).padStart(3, '0')}`, r = rng('experience:' + id);
  const evening = ['food_drink', 'entertainment'].includes(category);
  const days = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.55); if (days.length < 2) days.push(6, 3);
  return { experience_id: id, city_id: 'chicago', title, category, duration_minutes: minutes, price_per_guest_cents: price, max_guests: cap, meeting_area: hood,
    host: { name: pick(r, P.FIRST), hosting_since: int(r, 2017, 2024), about: `${pick(r, P.WORK)} who has lived in ${P.inHood(hood)} for years and loves showing it to visitors.` },
    languages: pick(r, P.LANGS), schedule: { weekdays: [...new Set(days)].sort(), start_times: evening ? ['18:00'] : weighted(r, [[['10:00'], 50], [['10:00', '14:00'], 50]]), from: CUTOFF, to: LAST },
    description: `A small group, a local host and about ${minutes % 60 ? (minutes / 60).toFixed(1).replace(/\.0$/, '') : minutes / 60} hours in ${P.inHood(hood)}. ${P.EXP_TEXT[category].join(' ')} The exact meeting point is shared after booking.`,
    what_to_bring: pick(r, [['Comfortable shoes'], ['Comfortable shoes', 'A warm layer'], ['An appetite'], ['Nothing, everything is provided']]), photos: [],
    provenance: { ...PROVENANCE, method: 'Experience written for the package (scripts/generator/pools.cjs); host invented; weekly schedule drawn.' } };
});
const services = P.SERVICES.map(([title, category, packages, hood], k) => {
  const id = `lf-svc-${String(k + 1).padStart(3, '0')}`, r = rng('service:' + id);
  const days = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.6); if (days.length < 2) days.push(5, 6);
  return { service_id: id, city_id: 'chicago', title, category, service_area: hood,
    provider: { name: pick(r, P.FIRST), in_business_since: int(r, 2012, 2023), about: `Independent ${category === 'chef' ? 'chef' : category === 'photography' ? 'photographer' : category === 'massage' ? 'licensed massage therapist' : category === 'training' ? 'trainer' : category === 'beauty' ? 'stylist' : 'caterer'} working across Chicago.` },
    packages: packages.map(([name, cents, minutes], j) => ({ package_id: `${id}-p${j + 1}`, name, price_cents: cents, duration_minutes: minutes })),
    schedule: { weekdays: [...new Set(days)].sort(), start_times: category === 'chef' || category === 'catering' ? ['17:00'] : ['09:00', '13:00', '16:00'], from: CUTOFF, to: LAST },
    description: `Based in ${P.inHood(hood)} and working across nearby neighborhoods. Choose a package and a start time, and ${category === 'catering' ? 'the order is delivered to' : 'the provider comes to'} your stay.`, photos: [],
    provenance: { ...PROVENANCE, method: 'Service written for the package (scripts/generator/pools.cjs); provider invented; weekly schedule drawn.' } };
});
// Advance bookings of other guests (made before the history cutoff); never fill a slot.
const expBookings = [];
for (const [list, kind, cap] of [[experiences, 'experience', null], [services, 'service', 1]]) for (const x of list) {
  const r = rng('slots:' + (x.experience_id || x.service_id));
  for (const d of nightsOf(x.schedule.from, addDays(x.schedule.to, 1))) {
    if (!x.schedule.weekdays.includes(weekday(d))) continue;
    for (const t of x.schedule.start_times) {
      const slot = `${x.experience_id || x.service_id}@${d}T${t}`;
      if (kind === 'experience' && r() < 0.35) {
        const guests = int(r, 1, Math.max(1, Math.min(4, x.max_guests - 1)));
        expBookings.push([`eb-${slot}`, kind, x.experience_id, slot, d, guests, null, T.iso(T.instant(addDays(CUTOFF, -int(r, 1, 40)), '12:00', chicago.zone), chicago.zone)]);
      }
      // A Service slot taken by another guest is a recorded booking (capacity 1); kept rare.
      if (kind === 'service' && r() < 0.12) expBookings.push([`eb-${slot}`, kind, x.service_id, slot, d, 1, x.packages[0].package_id, T.iso(T.instant(addDays(CUTOFF, -int(r, 1, 40)), '12:00', chicago.zone), chicago.zone)]);
    }
  }
}

// ---- Family task: the expected listing must be the cheapest fitting one (amenity adjustment, recorded)
const adjustments = [];
const fits = l => l.city_id === 'chicago' && l.type_of_place === 'entire_home' && l.bedrooms >= 2 && l.amenities.includes('crib') && l.cancellation_policy === 'flexible' && l.max_guests >= 3 && l.min_stay <= 3;
const freeFor = (l, ci, co) => nightsOf(ci, co).every(d => !blocked.get(l.listing_id).has(d) && !occupied.get(l.listing_id).has(d));
const famTotal = l => quoteOf(l, '2026-12-26', '2026-12-29', { a: 2, c: 1 }).total_cents;
const target = byId.get('lf-chi-0042');
for (const l of listings) if (l !== target && fits(l) && freeFor(l, '2026-12-26', '2026-12-29') && famTotal(l) <= famTotal(target)) {
  l.amenities = l.amenities.filter(a => a !== 'crib' && a !== 'high_chair'); l.categories = l.categories.filter(x => x !== 'family_friendly' || l.bedrooms >= 3); if (!l.categories.length) l.categories.push('popular');
  adjustments.push(`${l.listing_id}: crib removed so that lf-chi-0042 is the cheapest Chicago listing that fits the family's usual bookings for 2026-12-26 to 2026-12-29.`);
}

// ---- Output
const table = (columns, list) => `{"columns":${JSON.stringify(columns)},"rows":[\n${list.map(x => JSON.stringify(x)).join(',\n')}\n]}`;
const byKey = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
const catalog = { dataset_id: DATASET_ID, version: VERSION, generator: GEN, seed: SEED, label: 'synthetic', cities: CITIES, hosts, listings, experiences, services };
const texts = {
  'catalog.json': JSON.stringify(catalog, null, 1) + '\n',
  'prices.json': `{"unit":"USD per night","first_night":"${FIRST}","last_night":"${LAST}","label":"synthetic","listings":{\n${listings.map(l => `${JSON.stringify(l.listing_id)}:${JSON.stringify(prices[l.listing_id])}`).join(',\n')}\n}}\n`,
  'stays.json': `{"label":"synthetic","stays":${table(['stay_id', 'listing_id', 'check_in', 'check_out', 'adults', 'children', 'infants', 'pets', 'status', 'booked_at', 'cancelled_at', 'guest_first_name', 'total_cents', 'account_ref'], stays.sort(byKey))},\n"blocks":${table(['block_id', 'listing_id', 'from', 'to', 'created_at', 'note'], blocks.sort(byKey))},\n"experience_bookings":${table(['eb_id', 'kind', 'item_id', 'slot_id', 'date', 'guests', 'package_id', 'booked_at'], expBookings.sort(byKey))}}\n`,
  'reviews.json': `{"label":"synthetic","reviews":${table(['review_id', 'stay_id', 'listing_id', 'created_at', 'reviewer_first_name', 'overall', 'cleanliness', 'accuracy', 'check_in', 'communication', 'location', 'value', 'text', 'account_ref'], reviews.sort(byKey))}}\n`,
  'messages.json': `{"label":"synthetic","messages":${table(['message_id', 'thread_id', 'stay_id', 'listing_id', 'sent_at', 'from', 'body', 'account_ref'], messages.sort(byKey))}}\n`,
  'rules.json': JSON.stringify(rules, null, 2) + '\n'
};
const sha = sha256Of(FILES.map(f => Buffer.from(texts[f], 'utf8')));
const sourcesManifest = {
  generator: GEN, seed: SEED, dataset_id: DATASET_ID, version: VERSION, dataset_sha256: sha, inputs, gaps,
  forced: Object.entries(U.FORCED).map(([id, f]) => ({ listing_id: id, fields: Object.keys(f) })), kept_free: U.KEEP_FREE.map(([listing_id, from, to]) => ({ listing_id, from, to })), adjustments,
  reference_site: 'No record, text or picture in this dataset comes from the reference site or from any dataset scraped from it.'
};
texts['sources.json'] = JSON.stringify(sourcesManifest, null, 2) + '\n';
const outputs = Object.fromEntries(Object.entries(texts).map(([f, t]) => ['dataset/' + f, t]));
for (const [uid, s] of Object.entries(seeds)) { s.dataset.sha256 = sha; outputs[uid === 'lf-user-min' ? 'fixtures/minimal.json' : `fixtures/users/${uid}.json`] = JSON.stringify(s, null, 2) + '\n'; }
outputs['fixtures/binding.json'] = JSON.stringify(binding, null, 2) + '\n';
outputs['fixtures/clock.json'] = JSON.stringify({ initial_time: U.CLOCKS['lf-user-review'] }) + '\n';

const check = process.argv.includes('--check'), stale = [];
for (const [rel, text] of Object.entries(outputs)) {
  const full = path.join(PKG, rel);
  if (check) { if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) stale.push(rel); }
  else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
}
if (stale.length) { console.error('Regenerated output differs: ' + stale.join(', ')); process.exit(1); }
console.log(check ? `Dataset regenerates identically (${Object.keys(outputs).length} files, sha256 ${sha}).` : `Wrote ${Object.keys(outputs).length} files: ${listings.length} listings, ${hosts.length} hosts, ${stays.length} stays, ${blocks.length} host blocks, ${reviews.length} reviews, ${messages.length} messages, ${experiences.length} experiences, ${services.length} services, ${expBookings.length} experience and service bookings. sha256 ${sha}`);
module.exports = { GEN, SEED };

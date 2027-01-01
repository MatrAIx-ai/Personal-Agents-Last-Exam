'use strict';
// The browse pages: clinicians, practices, hospitals, insurers, specialties, visit reasons and locations of one metro (the
// account's home unless another is named), A to Z, and the suggestions of the search box. They list everyone in the
// catalog, with or without open times; visitwise.search is for finding a time.
const catalog = require('./catalog.cjs');
const {kindOf} = require('./reasons.cjs');
const places = require('./places.cjs');
const everyday = require('./everyday-words.cjs');
const {fold, tokens, byText, fail} = require('./common.cjs');

const PAGE_SIZE = 30;
const partFor = (ix, metroId) => ix.store.part(catalog.metro(ix, metroId).id);
// Values kept on the part once worked out: the catalog never changes during a run.
const keep = (part, key, make) => { part.kept = part.kept || new Map(); if (!part.kept.has(key)) part.kept.set(key, make()); return part.kept.get(key); };

// The first letter a row is filed under ("#" for anything but A to Z).
const letterOf = text => { const c = fold(text).trim().charAt(0).toUpperCase(); return c >= 'A' && c <= 'Z' ? c : '#'; };
function paged(rows, fileUnder, args) {
  const letters = new Map();
  for (const r of rows) { const l = letterOf(fileUnder(r)); letters.set(l, (letters.get(l) || 0) + 1); }
  const shown = args.letter ? rows.filter(r => letterOf(fileUnder(r)) === args.letter) : rows, page = args.page || 1;
  return {rows: shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), head: {letter: args.letter ?? null, letters: [...letters].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([letter, count]) => ({letter, count})),
    total: shown.length, page, page_size: PAGE_SIZE, page_count: Math.ceil(shown.length / PAGE_SIZE)}};
}
const matches = (words, list) => words.every(w => list.some(h => h.startsWith(w)));
// Specialties by how many of these clinicians practise them, most first.
function specialtyCounts(ix, providers) {
  const n = new Map();
  for (const p of providers) for (const s of p.specialty_ids) n.set(s, (n.get(s) || 0) + 1);
  return [...n].map(([id, count]) => ({...catalog.specialtyRef(ix, id), count})).sort((a, b) => b.count - a.count || byText(x => x.label)(a, b));
}
// Which offices count when a list is asked for one city or neighborhood: all of them without a name.
const officesOf = (ix, part, city) => (city ? places.officeIn(ix, part.metro, city) : () => true);

// ---- clinicians, practices, hospitals ---------------------------------------------------------------------------
const lastName = p => p.last_name || p.display_name.replace(/^dr\.?\s+/i, '');
function providersList(ctx, data, args) {
  const ix = catalog.index(data), practice = args.practice_id ? catalog.practice(ix, args.practice_id) : null;
  // A practice brings its own city unless one is named.
  const part = practice && !args.metro ? ix.store.locate('practice', practice.id, ix.home.id) : partFor(ix, args.metro), words = args.query ? tokens(args.query) : [], within = officesOf(ix, part, args.city);
  if (args.specialty_id) catalog.specialty(ix, args.specialty_id);
  const all = keep(part, 'providers', () => [...part.list].sort((a, b) => byText(lastName)(a, b) || byText(p => p.first_name || '')(a, b) || (a.id < b.id ? -1 : 1)));
  const office = p => p.location_ids.find(id => within(part.locations.get(id)));
  const rows = all.filter(p => (!practice || p.practice_id === practice.id) && (!args.specialty_id || p.specialty_ids.includes(args.specialty_id)) && (!words.length || matches(words, part.factsOf(p).words)) && office(p));
  const {rows: shown, head} = paged(rows, lastName, args);
  return {metro: catalog.metroRef(part.metro), ...head, providers: shown.map(p => catalog.providerRow(ix, p, office(p)))};
}
function practicesList(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), words = args.query ? tokens(args.query) : [], within = officesOf(ix, part, args.city);
  const all = keep(part, 'practices', () => [...part.practices.values()].sort((a, b) => byText(p => p.name)(a, b) || (a.id < b.id ? -1 : 1)));
  const cities = p => [...new Set(p.location_ids.map(id => part.locations.get(id).city))];
  const rows = all.filter(p => (!words.length || matches(words, tokens(p.name))) && p.location_ids.some(id => within(part.locations.get(id))));
  const {rows: shown, head} = paged(rows, p => p.name, args);
  return {metro: catalog.metroRef(part.metro), ...head, practices: shown.map(p => {
    const people = part.byPractice.get(p.id) || [];
    return {id: p.id, name: p.name, mark: p.mark, phone: p.phone ?? null, cities: cities(p), provider_count: people.length,
      specialties: specialtyCounts(ix, people).slice(0, 3).map(({id, label}) => ({id, label}))};
  })};
}
function hospitalsList(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), words = args.query ? tokens(args.query) : [];
  return {metro: catalog.metroRef(part.metro), hospitals: [...part.hospitals.values()].filter(h => !words.length || matches(words, tokens(h.name))).sort(byText(h => h.name))
    .map(h => ({id: h.id, name: h.name, provider_count: h.providers.length, specialties: specialtyCounts(ix, h.providers).slice(0, 3)}))};
}
function hospitalGet(ctx, data, args) {
  const ix = catalog.index(data), first = args.metro ? partFor(ix, args.metro) : ix.homePart();
  const holder = args.metro || first.hospitals.has(args.hospital_id) ? first : [...ix.store.metros.keys()].map(id => ix.store.part(id)).find(p => p.hospitals.has(args.hospital_id));
  const h = holder && holder.hospitals.get(args.hospital_id);
  if (!h) fail('not_found', 'No hospital has the id ' + args.hospital_id + (args.metro ? ' in ' + holder.metro.name : '') + '.');
  return {hospital: {id: h.id, name: h.name}, metro: catalog.metroRef(holder.metro), provider_count: h.providers.length, specialties: specialtyCounts(ix, h.providers),
    providers: [...h.providers].sort((a, b) => byText(lastName)(a, b) || (a.id < b.id ? -1 : 1)).slice(0, 12).map(p => catalog.providerRow(ix, p))};
}

// ---- insurers -----------------------------------------------------------------------------------------------------
// Published clinicians by plan and by carrier (a listing's carrier line counts for the carrier).
const takers = (ix, part) => keep(part, 'takers', () => {
  const plans = new Map(), carriers = new Map(), add = (map, id, p) => { if (!map.has(id)) map.set(id, new Set()); map.get(id).add(p); };
  for (const p of part.list) {
    for (const a of p.accepted_plans) { add(plans, a.plan_id, p); add(carriers, ix.plans.get(a.plan_id).carrier_id, p); }
    for (const a of p.accepted_carriers || []) add(carriers, a.carrier_id, p);
  }
  return {plans, carriers};
});
function insurersList(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), t = takers(ix, part), plans = new Map();
  for (const p of ix.plans.values()) plans.set(p.carrier_id, (plans.get(p.carrier_id) || 0) + 1);
  return {metro: catalog.metroRef(part.metro), carriers: [...ix.carriers.values()].sort(byText(c => c.name)).map(c => ({...catalog.markedRef(c), plan_count: plans.get(c.id) || 0,
    provider_count: t.carriers.get(c.id)?.size || 0}))};
}
function insurerGet(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), c = catalog.carrier(ix, args.carrier_id), t = takers(ix, part), people = [...(t.carriers.get(c.id) || [])];
  return {carrier: catalog.markedRef(c), metro: catalog.metroRef(part.metro), provider_count: people.length, specialties: specialtyCounts(ix, people),
    plans: [...ix.plans.values()].filter(p => p.carrier_id === c.id).sort(byText(p => p.name)).map(p => ({id: p.id, name: p.name, type: p.type, kind: p.kind, provider_count: t.plans.get(p.id)?.size || 0}))};
}

// ---- specialties and visit reasons ----------------------------------------------------------------------------------
const specialtyView = (part, s) => ({id: s.id, label: s.label, plural: s.plural, icon: s.icon ?? null, order: s.order ?? 0, provider_count: (part.bySpecialty.get(s.id) || []).length});
function specialtiesList(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro);
  return {metro: catalog.metroRef(part.metro), specialties: ix.pkg.specialties.map(s => specialtyView(part, s)), visit_reasons: ix.pkg.reasons.map(catalog.reasonView)};
}
// Clinicians by city and, within a city, by neighborhood: one counts once for each it has an office in.
function byCity(ix, part, providers) {
  const cities = new Map();
  for (const p of providers) for (const id of p.location_ids) {
    const l = part.locations.get(id), hood = catalog.neighborhoodOf(ix, l.zip);
    if (!cities.has(l.city)) cities.set(l.city, {providers: new Set(), hoods: new Map()});
    const c = cities.get(l.city);
    c.providers.add(p.id);
    if (!hood) continue;
    if (!c.hoods.has(hood)) c.hoods.set(hood, {providers: new Set(), zips: new Map()});
    const h = c.hoods.get(hood);
    h.providers.add(p.id);
    h.zips.set(l.zip, (h.zips.get(l.zip) || 0) + 1);
  }
  return cities;
}
function specialtyGet(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), s = catalog.specialty(ix, args.specialty_id), providers = part.bySpecialty.get(s.id) || [];
  const cities = [...byCity(ix, part, providers)].map(([city, c]) => ({city, count: c.providers.size,
    neighborhoods: [...c.hoods].map(([name, h]) => ({name, count: h.providers.size})).sort((a, b) => b.count - a.count || byText(x => x.name)(a, b))}))
    .sort((a, b) => b.count - a.count || byText(x => x.city)(a, b));
  const top = [...providers].sort((a, b) => {
    const x = catalog.ratings(a), y = catalog.ratings(b);
    return (y.overall ?? -1) - (x.overall ?? -1) || y.count - x.count || (a.id < b.id ? -1 : 1);
  }).slice(0, 6).map(p => catalog.providerSummary(ix, ix.providers.get(p.id)));
  return {metro: catalog.metroRef(part.metro), specialty: specialtyView(part, s), visit_reasons: ix.pkg.reasons.filter(r => r.specialty_ids.includes(s.id)).map(catalog.reasonView),
    total: providers.length, by_city: cities, top_providers: top};
}
const offering = (part, r) => keep(part, 'reason ' + r.id, () => part.list.filter(p => part.factsOf(p).reasons.has(r.id)));
function reasonsList(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), words = args.query ? tokens(args.query) : [];
  if (args.specialty_id) catalog.specialty(ix, args.specialty_id);
  return {metro: catalog.metroRef(part.metro), visit_reasons: ix.pkg.reasons.filter(r => (!args.kind || kindOf(r) === args.kind) && (!args.specialty_id || r.specialty_ids.includes(args.specialty_id)) &&
    (!words.length || matches(words, tokens(r.label)))).sort(byText(r => r.label)).map(r => ({...catalog.reasonView(r), provider_count: offering(part, r).length}))};
}
function reasonGet(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), r = catalog.reason(ix, args.visit_reason_id), people = offering(part, r);
  return {visit_reason: catalog.reasonView(r), metro: catalog.metroRef(part.metro), provider_count: people.length,
    specialties: r.specialty_ids.map(id => ({...catalog.specialtyRef(ix, id), count: people.filter(p => p.specialty_ids.includes(id)).length})).sort((a, b) => b.count - a.count || byText(x => x.label)(a, b))};
}

// ---- locations ------------------------------------------------------------------------------------------------------
const metroView = (ix, part) => ({...catalog.metroRef(part.metro), center: {...part.metro.center}, zip: part.metro.home_zip, provider_count: part.list.length, practice_count: part.practices.size,
  cities: part.cities().map(c => ({...c})), neighborhoods: places.neighborhoods(ix, part).map(h => ({...h}))});
function locationsList(ctx, data) {
  const ix = catalog.index(data);
  return {home_metro_id: ix.home.id, metros: [...ix.store.metros.keys()].map(id => metroView(ix, ix.store.part(id)))};
}
function locationGet(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), cities = byCity(ix, part, part.list);
  const first = zips => [...zips].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
  return {metro: catalog.metroRef(part.metro), center: {...part.metro.center}, provider_count: part.list.length,
    cities: part.cities().map(c => ({...c, neighborhoods: [...(cities.get(c.name)?.hoods || [])].map(([name, h]) => ({name, zip: first(h.zips), provider_count: h.providers.size})).sort(byText(x => x.name))})),
    neighborhoods: places.neighborhoods(ix, part).map(h => ({...h})),
    specialties: specialtyCounts(ix, part.list).map(s => ({...s, plural: ix.pkg.specialty.get(s.id).plural || s.label})),
    hospitals: [...part.hospitals.values()].map(h => ({id: h.id, name: h.name, provider_count: h.providers.length})).sort(byText(h => h.name))};
}

// ---- the search box -------------------------------------------------------------------------------------------------
const SUGGESTIONS = 5, PLACES = 8;
const reasonCounts = (ix, part) => keep(part, 'reason counts', () => {
  const n = new Map();
  for (const p of part.list) for (const id of part.factsOf(p).reasons) n.set(id, (n.get(id) || 0) + 1);
  return n;
});
// What was typed, as the search box lists it. Specialties and visit reasons are found by everyday words too, and only those
// someone in the city has are offered; `best` is the one to search by when the visitor just presses Enter (null: the words are
// a name, or mean nothing here).
function suggest(ctx, data, args) {
  const ix = catalog.index(data), part = partFor(ix, args.metro), words = tokens(args.query), whole = fold(args.query).trim();
  // Names that start with what was typed come first, then those with every word somewhere; then the more common, then A to Z.
  const best = (rows, text, common = () => 0) => (words.length ? rows.map(r => ({r, name: fold(text(r))})).filter(x => matches(words, tokens(x.name)))
    .sort((a, b) => b.name.startsWith(whole) - a.name.startsWith(whole) || common(b.r) - common(a.r) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).slice(0, SUGGESTIONS).map(x => x.r) : []);
  const place = p => { const l = part.locations.get(p.location_ids[0]); return {city: l.city, state: l.state}; };
  // "Park" begins "Parkinson's", but where somebody is called Park it is a name; and part of a phrase counts only when nobody is called that.
  const isName = () => words.length && [...part.list.map(p => (p.first_name ?? '') + ' ' + (p.last_name ?? p.display_name)), ...[...part.practices.values()].map(p => p.name)].some(n => { const has = tokens(n); return words.every(w => has.includes(w)); });
  // Words that begin a phrase we know ("ear infec") are that phrase, before the one word of them that is known.
  const starts = everyday.starting(ix.pkg, args.query), reasons = reasonCounts(ix, part), begun = starts.specialty.size + starts.visit_reason.size > 0;
  const known = everyday.understand(ix.pkg, args.query), meant = known && !(known.how === 'part' && (begun || isName())) ? known : null;
  const care = (rows, kind, count) => rows.filter(r => count(r) && (starts[kind].has(r.id) || (meant && meant.kind === kind && meant.id === r.id) || (words.length && matches(words, tokens(r.label))))).map(r => ({r, name: fold(r.label)}))
    .sort((a, b) => (b.r.id === meant?.id) - (a.r.id === meant?.id) || b.name.startsWith(whole) - a.name.startsWith(whole) || count(b.r) - count(a.r) || (a.name < b.name ? -1 : 1)).slice(0, SUGGESTIONS).map(x => x.r);
  const specialties = care(ix.pkg.specialties, 'specialty', s => (part.bySpecialty.get(s.id) || []).length), visitReasons = care(ix.pkg.reasons, 'visit_reason', r => reasons.get(r.id) || 0);
  const ref = (kind, r) => (r ? {kind, id: r.id, label: r.label, age: meant ? meant.age : null, whole: !meant || meant.how === 'whole'} : null);
  const first = meant ? ref(meant.kind, meant.kind === 'specialty' ? ix.pkg.specialty.get(meant.id) : ix.pkg.reason.get(meant.id))
    : (specialties.length || visitReasons.length) && !isName() ? ref('specialty', specialties[0]) || ref('visit_reason', visitReasons[0]) : null;
  return {query: args.query, metro: catalog.metroRef(part.metro), best: first,
    specialties: specialties.map(s => ({id: s.id, label: s.label})), visit_reasons: visitReasons.map(r => ({id: r.id, label: r.label, kind: kindOf(r)})),
    providers: best(part.list, p => (p.first_name && p.last_name ? p.first_name + ' ' + p.last_name : p.display_name)).map(p => ({id: p.id, display_name: p.display_name,
      specialty_label: p.specialty_label || catalog.specialtyRef(ix, p.primary_specialty_id).label, ...place(p), photo: catalog.photoView(p)})),
    practices: best([...part.practices.values()], p => p.name).map(p => ({id: p.id, name: p.name, ...place(p)})),
    hospitals: best([...part.hospitals.values()], h => h.name).map(h => ({id: h.id, name: h.name})),
    carriers: best([...ix.carriers.values()], c => c.name).map(c => ({id: c.id, name: c.name})), places: places.suggest(ix, args.query, part.metro, PLACES)};
}

module.exports = {providersList, practicesList, hospitalsList, hospitalGet, insurersList, insurerGet, specialtiesList, specialtyGet, reasonsList, reasonGet,
  locationsList, locationGet, suggest, takers, PAGE_SIZE};

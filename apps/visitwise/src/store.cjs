'use strict';
// The clinician catalog of data/catalog/, read-only. index.json (metros, carriers, plans) is read when the store is made;
// a metro's file is read and indexed on its first use and kept for the life of the process, so the first call about a
// city pays for reading it once. Catalog records are shared by every call: callers must never change them.
//
// An id belongs to one metro file, and nothing is read out of an id. locate() looks in the files read so far and then
// reads the others one by one, the preferred metro (the account's home) first, before it gives up.
const fs = require('node:fs');
const path = require('node:path');
const languages = require('./languages.cjs');
const eligibility = require('./eligibility.cjs');
const {fail, fnvAdd, FNV_START, fold, slug, tokens, tzLabel, minutesOf, isoWeekday, byText} = require('./common.cjs');

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function groupBy(list, key) {
  const map = new Map();
  for (const item of list) {
    const k = key(item), group = map.get(k);
    if (group) group.push(item); else map.set(k, [item]);
  }
  return map;
}

const slotPrefix = (providerId, locationId, visitType) => fnvAdd(FNV_START, 'slot:' + providerId + ':' + locationId + ':' + visitType + ':');
// A weekly template with what slot arithmetic needs: its start minutes and the hash of its slot ids up to the date.
const startsOf = hours => {
  const starts = [];
  for (const b of hours.blocks) for (let m = minutesOf(b.start), end = minutesOf(b.end); m + hours.slot_minutes <= end; m += hours.slot_minutes) starts.push(m);
  return starts;
};
function template(t) {
  return {...t, starts: startsOf(t), key: t.location_id + '|' + t.visit_type, prefix: slotPrefix(t.provider_id, t.location_id, t.visit_type)};
}

// A hospital's directory id, from its whole published name ("St. Mary Medical Center (Long Beach)"). One hospital has one
// spelling in every file; two names that give one id are refused when the second is read, never merged.
const hospitalId = name => 'hosp-' + slug(name);
function hospitalsOf(providers, names) {
  const hospitals = new Map();
  for (const p of providers) for (const name of p.hospital_affiliations || []) {
    const id = hospitalId(name), known = names.get(id);
    if (known !== undefined && known !== name) {
      fail('invalid_configuration', 'Two hospitals in the package catalog share the id ' + id + ': "' + known + '" and "' + name + '". Give each hospital one distinct name.');
    }
    names.set(id, name);
    if (!hospitals.has(id)) hospitals.set(id, {id, name, providers: []});
    hospitals.get(id).providers.push(p);
  }
  return hospitals;
}

function indexPart(metro, file, base, reasonsBySpecialty, hospitalNames) {
  const part = {
    metro, practices: new Map(file.practices.map(p => [p.id, p])), locations: new Map(file.locations.map(l => [l.id, l])),
    providers: new Map(file.providers.map(p => [p.id, p])), list: file.providers,
    templates: groupBy(file.templates.map(template), t => t.provider_id),
    exceptions: groupBy(file.exceptions.filter(e => e.provider_id !== null), e => e.provider_id + '|' + e.date),
    extras: groupBy(file.exceptions.filter(e => e.kind === 'extra'), e => e.provider_id),
    holidays: groupBy(file.exceptions.filter(e => e.provider_id === null), e => e.date),   // closures of the whole metro
    reviews: groupBy(file.reviews, r => r.provider_id), byPractice: groupBy(file.providers, p => p.practice_id),
    bySpecialty: new Map(), hospitals: hospitalsOf(file.providers, hospitalNames),
    open: new Map(), facts: new Map()                       // caches: open times (availability.cjs) and derived facts
  };
  // A city keeps one clock: its dates, "today" and search ranges are read in the metro's zone.
  for (const l of file.locations) if (l.tz !== metro.tz) fail('invalid_configuration', 'The office ' + l.id + ' is in ' + l.tz + ', not in ' + metro.name + '\'s zone ' + metro.tz + '.');
  for (const p of file.providers) for (const s of p.specialty_ids) {
    if (!part.bySpecialty.has(s)) part.bySpecialty.set(s, []);
    part.bySpecialty.get(s).push(p);
  }
  // Facts of a clinician that follow from its record, worked out on first use.
  part.factsOf = p => {
    let f = part.facts.get(p.id);
    if (f) return f;
    // The visit reasons it can be booked and found for: its own list or, when that is empty, every package reason for one
    // of its specialties.
    const reasonIds = p.visit_reason_ids.length ? p.visit_reason_ids : [...new Set(p.specialty_ids.flatMap(s => reasonsBySpecialty.get(s) || []))];
    const spoken = languages.display(p.languages);
    f = {
      reasonIds, reasons: new Set(reasonIds.filter(id => base.reason.get(id)?.specialty_ids.some(s => p.specialty_ids.includes(s)))),
      languages: spoken, languageKeys: new Set(spoken.map(languages.key)), hospitals: (p.hospital_affiliations || []).map(hospitalId),
      // "Sees children": at least one of those reasons names an age under 18.
      seesChildren: reasonIds.some(id => eligibility.forChildren(base.reason.get(id))),
      words: [...new Set(tokens([p.display_name, p.first_name ?? '', p.last_name ?? '', part.practices.get(p.practice_id).name,
        ...p.specialty_ids.flatMap(id => [base.specialty.get(id)?.label || '', base.specialty.get(id)?.plural || ''])].join(' ')))],
      // What the hours and extra clinics can ever offer (used to know when a longer look ahead is pointless).
      types: new Set(), early: false, late: false, weekdays: new Set()
    };
    const offers = (type, weekdays, starts) => {
      f.types.add(type);
      for (const d of weekdays) f.weekdays.add(d);
      if (starts.some(m => m < 600)) f.early = true;
      if (starts.some(m => m >= 1020)) f.late = true;
    };
    for (const t of part.templates.get(p.id) || []) offers(t.visit_type, t.weekdays, t.starts);
    for (const e of part.extras.get(p.id) || []) offers(e.visit_type, [isoWeekday(e.date)], startsOf(e));
    part.facts.set(p.id, f);
    return f;
  };
  part.cities = () => part.cityList || (part.cityList = cityList(file));
  return part;
}

// The metro's cities that have offices, A to Z: how many clinicians have one there, the middle of those offices, and the
// ZIP with the most of them (ties: the lower ZIP).
function cityList(file) {
  const byCity = new Map(), offices = new Map(file.locations.map(l => [l.id, l]));
  for (const p of file.providers) for (const id of p.location_ids) {
    const l = offices.get(id), key = fold(l.city) + '|' + l.state;
    if (!byCity.has(key)) byCity.set(key, {name: l.city, state: l.state, providers: new Set(), zips: new Map(), offices: new Map()});
    const c = byCity.get(key);
    c.providers.add(p.id);
    c.offices.set(l.id, l);
    c.zips.set(l.zip, (c.zips.get(l.zip) || 0) + 1);
  }
  const mean = (c, k) => Math.round([...c.offices.values()].reduce((n, l) => n + l[k], 0) / c.offices.size * 1e5) / 1e5;
  return [...byCity.values()].map(c => ({name: c.name, state: c.state,
    zip: [...c.zips].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0], lat: mean(c, 'lat'), lng: mean(c, 'lng'),
    provider_count: c.providers.size})).sort(byText(c => c.name));
}

function createStore(dir, base) {
  const file = path.join(dir, 'index.json');
  if (!fs.existsSync(file)) fail('invalid_configuration', 'The package catalog data/catalog/index.json is required.');
  const index = readJson(file), parts = new Map(), hospitalNames = new Map();
  const owner = {provider: new Map(), practice: new Map(), location: new Map()};
  const metros = new Map(index.metros.map(m => [m.id, {...m, tz_label: tzLabel(m.tz)}]));
  const reasonsBySpecialty = new Map();
  for (const r of base.reasons) for (const s of r.specialty_ids) {
    if (!reasonsBySpecialty.has(s)) reasonsBySpecialty.set(s, []);
    reasonsBySpecialty.get(s).push(r.id);
  }
  function part(metroId) {
    let p = parts.get(metroId);
    if (p) return p;
    const metro = metros.get(metroId);
    if (!metro) fail('not_found', 'Visitwise has no city with the id ' + metroId + '.');
    p = indexPart(metro, readJson(path.join(dir, metro.file)), base, reasonsBySpecialty, hospitalNames);
    for (const [kind, ids] of [['provider', p.providers], ['practice', p.practices], ['location', p.locations]]) for (const id of ids.keys()) {
      if (owner[kind].has(id)) fail('invalid_configuration', 'The ' + kind + ' ' + id + ' is in two files of the package catalog: ' + owner[kind].get(id).metro.id + ' and ' + metroId + '.');
      owner[kind].set(id, p);
    }
    parts.set(metroId, p);
    return p;
  }
  // The metro part that holds a record, or null. kind: provider | practice | location.
  function locate(kind, id, prefer) {
    const known = owner[kind];
    if (known.has(id)) return known.get(id);
    for (const metroId of [prefer, ...metros.keys()]) {
      if (!metros.has(metroId) || parts.has(metroId)) continue;
      part(metroId);
      if (known.has(id)) return known.get(id);
    }
    return null;
  }
  return {index, metros, part, locate, loaded: () => [...parts.keys()],
    carriers: new Map(index.carriers.map(c => [c.id, c])), plans: new Map(index.plans.map(p => [p.id, {...p, kind: p.kind || 'medical'}]))};
}

module.exports = {createStore, slotPrefix, startsOf, hospitalId, groupBy};

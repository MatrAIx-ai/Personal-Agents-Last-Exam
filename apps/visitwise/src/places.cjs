'use strict';
// Where a search looks: a ZIP, a city, a neighborhood or New York borough, or a whole metro. Without one, the account's home
// ZIP. ZIP centroids and neighborhoods are the ZIP table's (data/zcta.json); the middle of a city or neighborhood is that of its
// offices. Distances are great-circle miles.
const {fail, fold, byText} = require('./common.cjs');

const DEFAULT_RADIUS = 10;    // miles around a ZIP
const EARTH_MILES = 3958.7613;
const rad = x => x * Math.PI / 180;
function miles(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The metro a ZIP row belongs to: the row's metro_id, or the nearest city centre when the table names none.
function metroOfZip(ix, row) {
  if (row.metro_id) return ix.store.metros.get(row.metro_id) || null;
  return [...ix.store.metros.values()].sort((a, b) => miles(row, a.center) - miles(row, b.center))[0];
}
function zipRow(ix, zip) {
  const row = ix.pkg.zcta.get(zip), metro = row && metroOfZip(ix, row);
  if (!metro) fail('not_found', 'The ZIP code ' + zip + ' is outside the ' + ix.store.metros.size + ' cities Visitwise covers.');
  return {row, metro};
}
const zipLabel = row => (row.neighborhood ? row.neighborhood + ', ' : '') + row.city;

function zipPlace(ix, zip, metro, radius) {
  const {row, metro: own} = zipRow(ix, zip);
  if (metro && metro.id !== own.id) fail('not_found', 'The ZIP code ' + zip + ' is in ' + own.name + ', not in ' + metro.name + '.');
  return {metro: own, city: row.city, state: own.state, zip, lat: row.lat, lng: row.lng, radius: radius ?? DEFAULT_RADIUS, label: zipLabel(row), within: null};
}
function metroPlace(metro, radius) {
  return {metro, city: null, state: metro.state, zip: null, lat: metro.center.lat, lng: metro.center.lng, radius: radius ?? null,
    label: metro.name + ', ' + metro.state, within: null};
}
const middle = list => ['lat', 'lng'].map(k => Math.round(list.reduce((n, x) => n + x[k], 0) / list.length * 1e5) / 1e5);
const keep = (part, key, make) => { part.kept = part.kept || new Map(); if (!part.kept.has(key)) part.kept.set(key, make()); return part.kept.get(key); };

// The metro's neighborhoods that have offices, A to Z; in New York these are the boroughs. An office is in the neighborhood of
// its ZIP, so the "Queens" of 40 postal towns is one place, and a borough never reaches into the next one.
function neighborhoods(ix, part) {
  return keep(part, 'neighborhoods', () => {
    const found = new Map(), nameOf = l => ix.pkg.zcta.get(l.zip)?.neighborhood || null;
    for (const p of part.list) for (const id of p.location_ids) {
      const l = part.locations.get(id), name = nameOf(l);
      if (!name) continue;
      if (!found.has(name)) found.set(name, {offices: new Map(), zips: new Map(), providers: new Set()});
      const h = found.get(name);
      h.offices.set(l.id, l); h.providers.add(p.id); h.zips.set(l.zip, (h.zips.get(l.zip) || 0) + 1);
    }
    return [...found].map(([name, h]) => {
      const [lat, lng] = middle([...h.offices.values()]);
      return {name, state: part.metro.state, zip: [...h.zips].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0], lat, lng, provider_count: h.providers.size};
    }).sort(byText(h => h.name));
  });
}
const inNeighborhood = (ix, key) => l => fold(ix.pkg.zcta.get(l.zip)?.neighborhood || '') === key;

// What a name means inside one metro: a city offices are in, or else a neighborhood they are in. `has` tells whether an office is.
function withOffices(ix, metro, key) {
  const part = ix.store.part(metro.id), city = part.cities().find(c => fold(c.name) === key);
  if (city) return {metro, ...city, has: l => fold(l.city) === key};
  const hood = neighborhoods(ix, part).find(h => fold(h.name) === key);
  return hood ? {metro, ...hood, has: inNeighborhood(ix, key)} : null;
}
// A city or neighborhood of the ZIP table that no office is in: an empty place, not an unknown one.
function withoutOffices(ix, metro, key) {
  for (const field of ['city', 'neighborhood']) {
    const rows = [...ix.pkg.zcta.values()].filter(r => r[field] && fold(r[field]) === key && metroOfZip(ix, r)?.id === metro.id);
    if (rows.length) { const [lat, lng] = middle(rows); return {metro, name: rows[0][field], state: metro.state, lat, lng, has: () => false}; }
  }
  return null;
}
const isMetroName = (metro, key) => fold(metro.name) === key || fold(metro.name).replace(/ city$/, '') === key;

// "Brooklyn", "Queens, NY", "The Bronx" or a metro's own name. Where offices are comes first; a name that several metros have
// is refused with the choices, never guessed, unless a metro or a state is given.
function find(ix, text, metros) {
  const m = /^(.*?)(?:,\s*([A-Za-z]{2}))?$/.exec(text.trim()), full = fold(m[1]).trim(), state = m[2] ? m[2].toUpperCase() : null;
  const among = metros.filter(x => !state || x.state === state);
  for (const key of full.startsWith('the ') ? [full, full.slice(4)] : [full]) if (key) {
    for (const look of [withOffices, (_ix, x) => (isMetroName(x, key) ? {metro: x, whole: true} : null), withoutOffices]) {
      const found = among.map(x => look(ix, x, key)).filter(Boolean);
      if (found.length > 1) {
        fail('ambiguous_place', '"' + text.trim() + '" is the name of ' + found.length + ' places: ' + found.map(p => (p.name || p.metro.name) + ', ' + p.metro.state + ' (metro ' + p.metro.id + ')').join('; ') + '. Say which with metro, or a state after a comma.');
      }
      if (found.length) return found[0];
    }
  }
  return null;
}
function cityPlace(ix, text, metro, radius) {
  const p = find(ix, text, metro ? [metro] : [...ix.store.metros.values()]);
  if (!p) fail('not_found', 'No city or neighborhood Visitwise covers is called "' + text + '"' + (metro ? ' in ' + metro.name : '') + '.');
  if (p.whole) return metroPlace(p.metro, radius);
  return {metro: p.metro, city: p.name, state: p.state, zip: null, lat: p.lat, lng: p.lng, radius: radius ?? null, label: p.name + ', ' + p.state, within: radius ? null : p.has};
}
// For the browse pages: whether an office of the metro is in the city or neighborhood named.
function officeIn(ix, metro, text) {
  const p = find(ix, text, [metro]);
  if (!p) fail('not_found', 'No city or neighborhood of ' + metro.name + ' is called "' + text + '".');
  return p.whole ? () => true : p.has;
}

function resolve(ix, {metro = null, city = null, zip = null, radius_miles = null}) {
  const m = metro === null ? null : ix.store.metros.get(metro);
  if (metro !== null && !m) fail('not_found', 'Visitwise has no city with the id ' + metro + '.');
  if (zip !== null) return zipPlace(ix, zip, m, radius_miles);
  if (city !== null) return cityPlace(ix, city, m, radius_miles);
  if (m) return metroPlace(m, radius_miles);
  return zipPlace(ix, ix.data.home_zip, null, radius_miles);
}
const view = (ix, p) => ({metro: require('./catalog.cjs').metroRef(p.metro), city: p.city, state: p.state, zip: p.zip, lat: p.lat, lng: p.lng,
  radius_miles: p.radius, label: p.label});

module.exports = {resolve, view, zipRow, miles, metroOfZip, neighborhoods, officeIn, DEFAULT_RADIUS};

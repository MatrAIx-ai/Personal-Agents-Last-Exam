'use strict';
// Where a search looks: a ZIP, a city or a whole metro. Without one, the account's home ZIP. ZIP centroids are the Census
// Gazetteer's (data/zcta.json); a city's middle is that of its offices. Distances are great-circle miles.
const {fail, fold} = require('./common.cjs');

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
// "Brooklyn", "Brooklyn, NY" or a metro's own name. A city that offices are in is every office in it (or `radius` miles
// around its middle); one the ZIP table names but no office is in is an empty place, not an unknown one.
function cityPlace(ix, text, metro, radius) {
  const m = /^(.*?)(?:,\s*([A-Za-z]{2}))?$/.exec(text.trim()), name = fold(m[1]).trim(), state = m[2] ? m[2].toUpperCase() : null;
  const metros = metro ? [metro] : [ix.home, ...[...ix.store.metros.values()].filter(x => x.id !== ix.home.id)];
  const inState = metros.filter(x => !state || x.state === state);
  const rows = new Map();
  for (const row of ix.pkg.zcta.values()) if (fold(row.city) === name) {
    const own = metroOfZip(ix, row);
    if (own && inState.includes(own)) rows.set(own.id, [...(rows.get(own.id) || []), row]);
  }
  // Cities the ZIP table places first, so the other metros' files are read only for a name it does not have.
  for (const candidate of [...inState.filter(x => rows.has(x.id)), ...inState.filter(x => !rows.has(x.id) && ix.store.loaded().includes(x.id))]) {
    const city = ix.store.part(candidate.id).cities().find(c => fold(c.name) === name);
    if (city) {
      return {metro: candidate, city: city.name, state: city.state, zip: null, lat: city.lat, lng: city.lng, radius: radius ?? null,
        label: city.name + ', ' + city.state, within: radius ? null : name};
    }
  }
  const own = inState.find(x => fold(x.name) === name || fold(x.name).replace(/ city$/, '') === name);
  if (own) return metroPlace(own, radius);
  for (const [id, list] of rows) {
    const found = ix.store.metros.get(id), mean = k => list.reduce((n, r) => n + r[k], 0) / list.length;
    return {metro: found, city: list[0].city, state: found.state, zip: null, lat: mean('lat'), lng: mean('lng'), radius: radius ?? null,
      label: list[0].city + ', ' + found.state, within: radius ? null : name};
  }
  for (const candidate of inState) {
    const city = ix.store.part(candidate.id).cities().find(c => fold(c.name) === name);
    if (city) return cityPlace(ix, city.name, candidate, radius);
  }
  return fail('not_found', 'No city Visitwise covers is called "' + text + '"' + (metro ? ' in ' + metro.name : '') + '.');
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

module.exports = {resolve, view, zipRow, miles, metroOfZip, DEFAULT_RADIUS};

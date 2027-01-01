'use strict';
// Where a search looks: a ZIP, a town, a neighborhood or New York borough, or a whole metro. Without one, the account's home
// ZIP. ZIP centroids are the ZIP table's (data/zcta.json), the points of towns and neighborhoods those of data/places.json; the
// middle of a place without a point is that of its offices, or of its ZIPs. Distances are great-circle miles.
const {fail, fold, byText} = require('./common.cjs');

const DEFAULT_RADIUS = 10;    // miles around a ZIP, a town or a neighborhood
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
const NICKNAMES = {la: ['la', 'l.a.'], nyc: ['nyc', 'ny', 'n.y.c.'], philadelphia: ['philly'], 'san-antonio': ['san antone']};
const isMetroName = (metro, key) => fold(metro.name) === key || fold(metro.name).replace(/ city$/, '') === key || (NICKNAMES[metro.id] || []).includes(key);

// What a name means inside one metro, the surest reading first: a town offices are in, a neighborhood or borough they are in,
// the metro's own name, a row of data/places.json (towns, boroughs and neighborhoods of the city, by their names and other
// spellings), and last a name of the ZIP table. `has` tells whether an office is in it by its address; a place that no address
// names reaches one mile around its point. `itself`: the metro's main city and a borough, which are too large for a circle
// around their middle, so their name means the place itself; every other place means the usual distance around it.
// A name can be in one metro twice (Chelsea in Manhattan and on Staten Island): the other ones follow the surest.
function inMetro(ix, metro, key) {
  const rows = (ix.pkg.placesOf.get(metro.id + '|' + key) || []).filter(r => !r.outside), row = rows.find(r => r.kind !== 'neighborhood') || rows[0] || null, first = surest(ix, metro, key, row);
  return [...(first ? [first] : []), ...rows.filter(r => r !== row).map(r => asRow(metro, r))];
}
const asRow = (metro, row) => ({metro, name: row.name, state: metro.state, lat: row.lat, lng: row.lng, zip: row.zip, has: l => miles(row, l) <= 1, itself: false});
function surest(ix, metro, key, row) {
  const part = ix.store.part(metro.id);
  const point = row && {lat: row.lat, lng: row.lng, zip: row.zip}, main = isMetroName(metro, key);
  // The ZIP table's neighborhoods are the boroughs in New York, where a borough can also be the city of an address (Brooklyn).
  const hood = neighborhoods(ix, part).find(h => fold(h.name) === key), borough = metro.id === 'nyc' && (row ? row.kind === 'borough' : Boolean(hood));
  const city = borough && hood ? null : part.cities().find(c => fold(c.name) === key);
  if (city) return {metro, ...city, ...point, has: l => fold(l.city) === key, itself: main || borough};
  if (hood) return {metro, ...hood, ...(borough ? null : point), has: inNeighborhood(ix, key), itself: borough};
  if (main) return {metro, whole: true};
  if (row) return {...asRow(metro, row), itself: borough};
  for (const field of ['city', 'neighborhood']) {
    const rows = [...ix.pkg.zcta.values()].filter(r => r[field] && fold(r[field]) === key && metroOfZip(ix, r)?.id === metro.id);
    if (rows.length) { const [lat, lng] = middle(rows); return {metro, name: rows[0][field], state: metro.state, lat, lng, has: () => false, itself: metro.id === 'nyc' && field === 'neighborhood'}; }
  }
  return null;
}

// A town just outside a city's area ("Plano", "Camden, NJ") is known by its point only. Its state is its own.
const outsideIn = (ix, metro, key, state) => (ix.pkg.placesOf.get(metro.id + '|' + key) || []).filter(r => r.outside && (!state || r.state === state))
  .map(r => ({metro, name: r.name, state: r.state, zip: null, lat: r.lat, lng: r.lng, has: () => false, itself: false, outside: true}));
// "Brooklyn", "Santa Monica", "Park Slope, NY", "The Bronx" or a metro's own name. Of several places of one name the one nearest
// to the account's home ZIP is meant, covered by us or not, and the answer names the others. One exception: one of our ten cities
// and a borough keep their name against a place that is nowhere near home ("Phoenix" from Philadelphia is not the one in
// Illinois). Of two in one other city (Chelsea in Manhattan and on Staten Island) the one nearer to its center. A state after a comma narrows it; with a metro, the place we cover there comes first.
function find(ix, text, metros) {
  const m = /^(.*?)(?:,\s*([A-Za-z]{2}))?$/.exec(text.trim()), full = fold(m[1]).trim().replace(/\s+/g, ' '), state = m[2] ? m[2].toUpperCase() : null;
  const home = ix.pkg.zcta.get(ix.data.home_zip), far = p => miles(home, p.whole ? p.metro.center : p);
  for (const key of full.startsWith('the ') ? [full, full.slice(4)] : [full]) if (key) {
    const found = [...metros.filter(x => !state || x.state === state).flatMap(x => inMetro(ix, x, key)), ...metros.flatMap(x => outsideIn(ix, x, key, state))];
    if (!found.length) continue;
    const nearest = metros.length > 1 ? found.reduce((a, b) => (far(b) < far(a) ? b : a)) : found[0];
    const pick = nearest.metro.id === ix.home.id ? nearest : found.find(p => p.itself || p.whole) || found.find(p => p.metro === nearest.metro && p.state === nearest.state);
    found.sort((a, b) => far(a) - far(b));
    return {...pick, others: named(ix, pick, found.filter(p => p !== pick))};
  }
  return null;
}
// The other places of a name, each with a label of its own and what finds it: two of one name in one state are told apart by
// the city they are near, and in one metro by the ZIP code, which then finds the other one.
function named(ix, pick, rest) {
  const label = p => (p.name || p.metro.name) + ', ' + (p.state || p.metro.state), all = [pick, ...rest], alike = p => all.filter(q => label(q) === label(p));
  return rest.map(p => {
    const same = alike(p), here = same.filter(q => q.metro.id === p.metro.id).length > 1;
    return {label: label(p) + (here ? ' ' + p.zip : same.length > 1 ? ' near ' + p.metro.name : ''), city: (p.name || p.metro.name) + (p.state && p.state !== p.metro.state ? ', ' + p.state : ''), metro_id: p.metro.id, zip: here ? p.zip : null};
  });
}
function cityPlace(ix, text, metro, radius, only) {
  const p = find(ix, text, metro ? [metro] : [...ix.store.metros.values()]);
  if (!p) fail('not_found', 'No city or neighborhood Visitwise covers is called "' + text + '"' + (metro ? ' in ' + metro.name : '') + '.');
  if (p.whole) return {...metroPlace(p.metro, radius), others: p.others};
  const inside = !radius && !p.outside && (only || p.itself);
  return {metro: p.metro, city: p.name, state: p.state, zip: null, lat: p.lat, lng: p.lng, radius: inside ? null : radius ?? DEFAULT_RADIUS, label: p.name + ', ' + p.state,
    within: inside ? p.has : null, others: p.others, outside: p.outside === true, nearest: p.outside ? nearest(ix, p) : null};
}
// The town with an office that is nearest to a place outside the area.
function nearest(ix, p) {
  const c = ix.store.part(p.metro.id).cities().map(x => ({x, d: miles(p, x)})).sort((a, b) => a.d - b.d || (a.x.name < b.x.name ? -1 : 1))[0];
  return c ? {label: c.x.name + ', ' + p.metro.state, city: c.x.name, metro_id: p.metro.id, miles: Math.round(c.d)} : null;
}
// For the browse pages: whether an office of the metro is in the city or neighborhood named.
function officeIn(ix, metro, text) {
  const p = find(ix, text, [metro]);
  if (!p || p.outside) fail('not_found', 'No city or neighborhood of ' + metro.name + ' is called "' + text + '".');
  return p.whole ? () => true : p.has;
}

function resolve(ix, {metro = null, city = null, zip = null, radius_miles = null, city_only = false}) {
  const m = metro === null ? null : ix.store.metros.get(metro);
  if (metro !== null && !m) fail('not_found', 'Visitwise has no city with the id ' + metro + '.');
  if (zip !== null) return zipPlace(ix, zip, m, radius_miles);
  if (city !== null) return cityPlace(ix, city, m, radius_miles, city_only);
  if (m) return metroPlace(m, radius_miles);
  return zipPlace(ix, ix.data.home_zip, null, radius_miles);
}

// Places whose name, or a word of it, starts with what was typed: that very name first, then longer ones, then those with a later
// word; the nearest to home first (to the city asked about, when it is another one). A name in several metros is listed once for each.
function suggest(ix, text, metro, limit) {
  const key = fold(text).trim().replace(/,\s*[a-z]{2}$/, '');
  if (key.length < 2) return [];
  const rows = ix.pkg.places.filter(p => ix.store.metros.has(p.metro_id) && [p.name, ...p.aka].some(n => { const x = fold(n); return x.startsWith(key) || x.includes(' ' + key); }));
  const from = metro.id === ix.home.id ? ix.pkg.zcta.get(ix.data.home_zip) : metro.center, rank = p => ([p.name, ...p.aka].some(n => fold(n) === key) ? 0 : fold(p.name).startsWith(key) ? 1 : 2);
  return rows.map(p => ({p, rank: rank(p), d: miles(from, p)})).sort((a, b) => a.rank - b.rank || a.d - b.d).filter((x, i, all) => all.findIndex(y => y.p.name === x.p.name && y.p.metro_id === x.p.metro_id && y.p.state === x.p.state) === i)
    .slice(0, limit).map(({p}) => ({name: p.name, state: p.state, metro_id: p.metro_id, kind: p.kind, within: p.within, zip: p.zip, outside: p.outside === true}));
}
const view = (ix, p) => ({metro: require('./catalog.cjs').metroRef(p.metro), city: p.city, state: p.state, zip: p.zip, lat: p.lat, lng: p.lng,
  radius_miles: p.radius, city_only: Boolean(p.within), label: p.label, others: p.others || [], outside: p.outside === true, nearest: p.nearest || null});

module.exports = {resolve, view, suggest, zipRow, miles, metroOfZip, neighborhoods, officeIn, DEFAULT_RADIUS};

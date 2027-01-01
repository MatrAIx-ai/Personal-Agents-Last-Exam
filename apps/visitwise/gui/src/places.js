// Where: a ZIP code, a city, or one of the ten city areas, as the search box's text and as search arguments. The cities
// and their ZIP codes come from visitwise.locations.list (parts.js catalog().metros).
import {metroName} from './parts.js';

const norm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Every place a visitor can pick: the ten city areas first, then their cities, boroughs and neighborhoods, each name once a state.
export function placeOptions(metros) {
  const out = metros.map(m => ({kind: 'metro', metro: m.id, label: metroName(m), sub: 'Whole city area', key: norm(m.name + ' ' + m.state)}));
  const seen = new Set(out.map(o => o.key));
  for (const m of metros) for (const c of [...(m.cities || []), ...(m.neighborhoods || [])]) {
    const state = c.state || m.state, key = norm(c.name + ' ' + state);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({kind: 'city', metro: m.id, city: c.name, n: c.provider_count || 0, zip: c.zip, label: c.name + ', ' + state, sub: 'Near ' + m.name, key});
  }
  return out;
}

// The box's text for the choices of a search ("Los Angeles, CA 90034", "Phoenix, AZ").
export function placeLabel(v, cat, household) {
  const metros = cat.metros || [];
  if (v.zip) {
    for (const m of metros) { const c = (m.cities || []).find(x => x.zip === v.zip); if (c) return c.name + ', ' + (c.state || m.state) + ' ' + v.zip; }
    const home = household && household.home_zip === v.zip && household.metro;
    return home ? metroName(home) + ' ' + v.zip : v.zip;
  }
  if (v.city) { const m = metros.find(x => x.id === v.metro) || metros.find(x => (x.cities || []).some(c => c.name === v.city)); return v.city + (m ? ', ' + m.state : ''); }
  if (v.metro) return metroName(metros.find(m => m.id === v.metro)) || v.metro;
  return '';
}

// The place an answer was searched from, as the box shows it: city, state and ZIP when there is one.
export const answerPlace = p => (!p ? '' : p.city || p.zip ? [p.city, [p.state, p.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') : p.metro ? metroName(p.metro) : p.label || '');

// The search keys of a typed ZIP code or of a whole city area by its full name ("Los Angeles, CA"); null for every other name:
// only the App knows all places of a name, and which one is nearest to home.
export function parsePlace(text, metros) {
  const t = String(text || '').trim(), zip = /(\d{5})(?:-\d{4})?\s*$/.exec(t);
  if (!t || zip) return {zip: zip ? zip[1] : '', city: '', metro: ''};
  const area = metros.find(m => norm(metroName(m)) === norm(t));
  return area ? {zip: '', city: '', metro: area.id} : null;
}
// The search keys of the place the App took for a typed name. A name that other places have too goes on as it was typed, so that
// the results name the others; else the place is sent with its city area.
export function takenPlace(p, text) {
  if (!p || !p.metro) return null;
  const state = /,\s*([a-z]{2})\s*$/i.exec(text), others = (p.others || []).length > 0;
  if (!p.outside && !others && norm(p.city) === norm(p.metro.name)) return {zip: '', city: '', metro: p.metro.id};
  return {zip: '', city: p.city ? p.city + ((others ? state : p.outside) ? ', ' + p.state : '') : '', metro: others ? '' : p.metro.id};
}
export function suggestPlaces(text, metros, n = 8) {
  const t = norm(text), all = placeOptions(metros);
  if (!t) return all.filter(o => o.kind === 'metro').slice(0, 10);
  // Names that begin with the text, the larger places first, then names with a later word that does.
  const rank = o => (o.kind === 'metro' ? 0 : 1) + (o.key.startsWith(t) ? 0 : 2);
  return all.filter(o => o.key.startsWith(t) || o.key.includes(' ' + t)).sort((a, b) => rank(a) - rank(b) || (b.n || 0) - (a.n || 0)).slice(0, n);
}

// The places of a city area for a page: New York's mailing places grouped under their borough (which the data gives as each
// place's one neighborhood), and elsewhere each city with the neighborhoods inside it. A place named like its group is the
// group itself. `items` come from locations.get ({name, provider_count}) or specialties.get ({city, count}); `totals` are the
// App's own counts of the boroughs. Without them a borough of several places has no count (n is null): someone with offices in
// two of them would count twice.
export function placeGroups(items, metroId, totals = []) {
  const one = c => ({name: c.name || c.city, n: c.provider_count === undefined ? c.count : c.provider_count, zip: c.zip || ''});
  const rows = (items || []).map(c => ({...one(c), hoods: (c.neighborhoods || []).map(one)}));
  if (metroId !== 'nyc') return rows.map(r => ({...r, linked: true, places: r.hoods.filter(x => x.name !== r.name).map(x => ({...x, city: ''}))}));
  const groups = new Map();
  for (const r of rows) {
    const name = r.hoods.length ? r.hoods[0].name : r.name;
    if (!groups.has(name)) groups.set(name, {name, n: 0, linked: true, places: []});
    const g = groups.get(name);
    g.n = g.places.length || g.n ? null : r.n;
    if (r.name !== name) g.places.push({name: r.name, n: r.n, zip: r.zip, city: r.name});
  }
  for (const g of groups.values()) { const t = totals.find(x => x.name === g.name); if (t) g.n = t.provider_count; }
  const size = g => (g.n === null ? g.places.reduce((a, x) => a + x.n, 0) : g.n);
  return [...groups.values()].sort((a, b) => size(b) - size(a));
}

// Where: a ZIP code, a city, or one of the ten city areas, as the search box's text and as search arguments. The cities
// and their ZIP codes come from visitwise.locations.list (parts.js catalog().metros).
import {metroName} from './parts.js';

const norm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Every place a visitor can pick: the ten city areas first, then their cities.
export function placeOptions(metros) {
  const out = metros.map(m => ({kind: 'metro', metro: m.id, label: metroName(m), sub: 'Whole city area', key: norm(m.name + ' ' + m.state)}));
  const seen = new Set(out.map(o => o.key));
  for (const m of metros) for (const c of m.cities || []) {
    const state = c.state || m.state, key = norm(c.name + ' ' + state);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({kind: 'city', metro: m.id, city: c.name, zip: c.zip, label: c.name + ', ' + state, sub: 'Near ' + m.name, key});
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

// The search keys a typed place stands for, or null when it is none of ours: {zip}, {city, metro} or {metro}.
export function parsePlace(text, metros) {
  const t = String(text || '').trim();
  if (!t) return {zip: '', city: '', metro: ''};
  const zip = /(\d{5})(?:-\d{4})?\s*$/.exec(t);
  if (zip) return {zip: zip[1], city: '', metro: ''};
  const key = norm(t), all = placeOptions(metros);
  const hit = all.find(o => o.key === key) || all.find(o => o.key.replace(/ [a-z]{2}$/, '') === key) || (key.length > 2 ? all.find(o => o.key.startsWith(key)) : null);
  if (!hit) return null;
  return hit.kind === 'metro' ? {zip: '', city: '', metro: hit.metro} : {zip: '', city: hit.city, metro: hit.metro};
}
export function suggestPlaces(text, metros, n = 8) {
  const t = norm(text), all = placeOptions(metros);
  return (t ? all.filter(o => o.key.startsWith(t) || o.key.includes(' ' + t)) : all.filter(o => o.kind === 'metro')).slice(0, t ? n : 10);
}

// The places of a city area for a page: New York's mailing places grouped under their borough (which the data gives as each
// place's one neighborhood), and elsewhere each city with the neighborhoods inside it. A place named like its group is the
// group itself. `items` come from locations.get ({name, provider_count}) or specialties.get ({city, count}).
export function placeGroups(items, metroId) {
  const one = c => ({name: c.name || c.city, n: c.provider_count === undefined ? c.count : c.provider_count, zip: c.zip || ''});
  const rows = (items || []).map(c => ({...one(c), hoods: (c.neighborhoods || []).map(one)}));
  if (metroId !== 'nyc') return rows.map(r => ({...r, linked: true, places: r.hoods.filter(x => x.name !== r.name).map(x => ({...x, city: ''}))}));
  const groups = new Map();
  for (const r of rows) {
    const name = r.hoods.length ? r.hoods[0].name : r.name;
    if (!groups.has(name)) groups.set(name, {name, n: 0, linked: false, places: []});
    const g = groups.get(name);
    g.n += r.n;
    if (r.name === name) g.linked = true; else g.places.push({name: r.name, n: r.n, zip: r.zip, city: r.name});
  }
  return [...groups.values()].sort((a, b) => b.n - a.n);
}

'use strict';
// The towns (16,048, of 1,000 people or more) and ZIP codes (33,791) of the United States with their positions, by which
// the place search finds the forecast point nearest to any of them. dev/gazetteer.cjs writes src/gazetteer.json from the
// lists it names. Read once, at the first search that needs it.
let lists = null;
function gazetteer() {
  if (lists) return lists;
  const raw = require('./gazetteer.json'), towns = raw.towns.split('\n').map(l => { const [name, state, lat, lon] = l.split('|'); return { name, state, key: spaced(name), lat: +lat, lon: +lon }; });
  return (lists = { towns, zips: new Map(raw.zips.split('\n').map(l => { const [code, lat, lon] = l.split('|'); return [code, { lat: +lat, lon: +lon }]; })) });
}
const spaced = text => text.toLowerCase().replace(/[.’']/g, '').replace(/[,\s-]+/g, ' ').trim();

const STATES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS',
  kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV',
  wisconsin: 'WI', wyoming: 'WY' };
const CODES = new Set(Object.values(STATES));
// A town as typed: "Springfield", "Springfield, IL", "Springfield IL", "Springfield, Illinois". The state is read only where
// words come before it; a name that is itself a town's ("New York") stays whole.
function townQuery(typed) {
  const words = spaced(typed), parts = words.split(' '), last = parts.at(-1)?.toUpperCase();
  const asked = [{ key: words, state: null }];
  if (parts.length > 1 && CODES.has(last)) asked.push({ key: parts.slice(0, -1).join(' '), state: last });
  for (const n of [1, 2, 3]) { const state = parts.length > n ? STATES[parts.slice(-n).join(' ')] : null; if (state) asked.push({ key: parts.slice(0, -n).join(' '), state }); }
  return asked;
}

const rad = d => d * Math.PI / 180;
// The distance between two positions in statute miles.
function miles(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}
// The point nearest to a position, with its distance in whole miles; null when no point has a position.
function nearest(points, at) {
  let best = null, d = Infinity;
  for (const p of points) if (p.lat !== undefined) { const m = miles(p, at); if (m < d) { d = m; best = p; } }
  return best && { place: best, distance_mi: Math.round(d) };
}
// The towns with the name asked for, the most populous first; without one, those whose names begin with it.
function townsNamed(typed, limit = 60) {
  const { towns } = gazetteer(), asked = townQuery(typed), fits = (t, test) => asked.some(a => (a.state === null || a.state === t.state) && test(t.key, a.key));
  const exact = towns.filter(t => fits(t, (key, q) => key === q));
  if (exact.length) return { towns: exact.slice(0, limit), exact: true };
  return { towns: spaced(typed).length < 3 ? [] : towns.filter(t => fits(t, (key, q) => q.length > 2 && key.startsWith(q))).slice(0, 20), exact: false };
}
const zipAt = code => gazetteer().zips.get(code) ?? null;

module.exports = { townsNamed, zipAt, nearest, miles, spaced };

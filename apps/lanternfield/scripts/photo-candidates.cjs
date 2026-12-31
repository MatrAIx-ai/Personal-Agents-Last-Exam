'use strict';
// Writes scripts/photo-candidates.json: for every photo slot of the pages, the Wikimedia Commons categories to
// look in, in order. No network. Run:
//   node scripts/photo-candidates.cjs [--check yes]
// Slots: each listing has three (an exterior matching its property type and city, a bedroom, and a kitchen or a
// living room for homes with a kitchen, a living room otherwise); each Experience and Service has two (its
// subject or place in Chicago). Listings are fictional, so a listing photo shows a real home of the same kind in
// the same city, never a claim about one address. scripts/collect-photos.cjs reads this file.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'photo-candidates.json');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/catalog.json'), 'utf8'));
const CITY = { austin: 'Austin, Texas', chicago: 'Chicago', 'san-francisco': 'San Francisco' };
// Exterior categories by property type, most specific first; the city's general housing categories close each list.
const EXTERIOR = {
  austin: { home: ['Houses in Austin, Texas'], bungalow: ['Bungalows in Texas', 'Houses in Austin, Texas'], cottage: ['Houses in Austin, Texas'], townhouse: ['Townhouses in Texas', 'Houses in Austin, Texas'],
    guesthouse: ['Houses in Austin, Texas'], apartment: ['Apartment buildings in Austin, Texas'], condo: ['Apartment buildings in Austin, Texas', 'Condominiums in Texas'], loft: ['Apartment buildings in Austin, Texas'], flat: ['Apartment buildings in Austin, Texas'],
    general: ['Residential buildings in Austin, Texas', 'Houses in Austin, Texas', 'Buildings in Austin, Texas'] },
  chicago: { home: ['Houses in Chicago', 'Chicago bungalows'], bungalow: ['Chicago bungalows'], cottage: ['Workers cottages in Chicago', 'Houses in Chicago'], townhouse: ['Row houses in Chicago', 'Houses in Chicago'],
    guesthouse: ['Houses in Chicago'], apartment: ['Apartment buildings in Chicago', 'Courtyard apartment buildings in Chicago'], condo: ['Apartment buildings in Chicago', 'Residential skyscrapers in Chicago'],
    loft: ['Loft buildings in Chicago', 'Apartment buildings in Chicago'], flat: ['Greystones in Chicago', 'Two-flats in Chicago', 'Apartment buildings in Chicago'],
    general: ['Residential buildings in Chicago', 'Houses in Chicago', 'Buildings in Chicago'] },
  'san-francisco': { home: ['Houses in San Francisco', 'Victorian houses in San Francisco'], bungalow: ['Houses in San Francisco'], cottage: ['Earthquake shacks', 'Houses in San Francisco'], townhouse: ['Row houses in San Francisco', 'Houses in San Francisco'],
    guesthouse: ['Houses in San Francisco'], apartment: ['Apartment buildings in San Francisco'], condo: ['Apartment buildings in San Francisco', 'Residential skyscrapers in San Francisco'],
    loft: ['Apartment buildings in San Francisco'], flat: ['Victorian houses in San Francisco', 'Apartment buildings in San Francisco'],
    general: ['Residential buildings in San Francisco', 'Houses in San Francisco', 'Buildings in San Francisco'] }
};
// Rooms and shared rooms show the building the room is in: a home or an apartment building.
const BUILDING = { room: l => (l.bedrooms >= 3 ? 'home' : 'apartment'), shared: () => 'apartment', suite: () => 'home' };
const BEDROOM = ['Bedrooms in the United States', 'Bedrooms in hotels in the United States', 'Bedrooms'];
const KITCHEN = ['Kitchens in the United States', 'Domestic kitchens', 'Kitchens'];
const LIVING = ['Living rooms in the United States', 'Living rooms'];
const EXPERIENCE = {
  'lf-exp-001': ['Architecture of Chicago', 'Buildings in the Chicago Loop'], 'lf-exp-002': ['Chicago-style pizza'], 'lf-exp-003': ['Bridges over the Chicago River', 'Chicago River'],
  'lf-exp-004': ['Murals in Pilsen, Chicago', 'Murals in Chicago'], 'lf-exp-005': ['Blues clubs in Chicago', 'Music venues in Chicago'], 'lf-exp-006': ['Bicycle infrastructure in Chicago', 'Streets in Chicago'],
  'lf-exp-007': ['Restaurants in Chicago', 'Wicker Park, Chicago'], 'lf-exp-008': ['Screen printing'], 'lf-exp-009': ['University of Chicago buildings', 'Hyde Park, Chicago'],
  'lf-exp-010': ['Pierogi'], 'lf-exp-011': ['Theatres in Chicago'], 'lf-exp-012': ['Montrose Point Bird Sanctuary', 'Birds of Illinois'],
  'lf-exp-013': ['Jazz clubs in Chicago', 'Music venues in Chicago'], 'lf-exp-014': ['Chicago River at night', 'Chicago River'], 'lf-exp-015': ['Breweries in Chicago', 'Beer glasses'],
  'lf-exp-016': ['Lakefront Trail', 'Chicago lakefront'], 'lf-exp-017': ['Wicker Park, Chicago', 'Milwaukee Avenue (Chicago)'], 'lf-exp-018': ['Pilsen, Chicago', 'Mexican cuisine'],
  'lf-exp-019': ['Pottery wheels', 'Pottery'], 'lf-exp-020': ['Climbing walls', 'Indoor climbing']
};
const SERVICE = { chef: ['Plated dishes', 'Food preparation'], photography: ['Cameras', 'Skyline of Chicago'], massage: ['Massage tables', 'Massage oils'], training: ['Exercise equipment', 'Chicago lakefront'],
  beauty: ['Cosmetics', 'Hairdressing tools'], catering: ['Breakfast foods', 'Catering'] };
const general = c => EXTERIOR[c].general;
const uniq = a => [...new Set(a)];

const items = {};
for (const l of catalog.listings) {
  const type = BUILDING[l.property_type] ? BUILDING[l.property_type](l) : l.property_type;
  const ext = uniq([...(EXTERIOR[l.city_id][type] || []), ...general(l.city_id)]);
  const third = l.amenities.includes('kitchen') && l.type_of_place === 'entire_home' ? ['kitchen', KITCHEN] : ['living room', LIVING];
  items[l.listing_id] = { kind: 'listing', title: l.title, city_id: l.city_id, property_type: l.property_type, slots: [
    { slot: 0, shows: `a ${type === 'apartment' || type === 'condo' || type === 'flat' || type === 'loft' ? 'residential building' : 'house'} in ${CITY[l.city_id].split(',')[0]}`, subject: 'exterior', categories: ext },
    { slot: 1, shows: 'a bedroom', subject: 'interior', categories: BEDROOM },
    { slot: 2, shows: 'a ' + third[0], subject: 'interior', categories: third[1] }] };
}
for (const e of catalog.experiences) items[e.experience_id] = { kind: 'experience', title: e.title, city_id: 'chicago', slots: [0, 1].map(n => ({ slot: n, shows: e.title.toLowerCase(), subject: 'subject', categories: uniq([...(EXPERIENCE[e.experience_id] || []), `${e.meeting_area}, Chicago`]) })) };
for (const s of catalog.services) items[s.service_id] = { kind: 'service', title: s.title, city_id: 'chicago', slots: [0, 1].map(n => ({ slot: n, shows: s.title.toLowerCase(), subject: 'subject', categories: SERVICE[s.category] })) };

const doc = { schema: 'lanternfield.photo-candidates.v1', note: 'Commons categories to look in for each photo slot, written by scripts/photo-candidates.cjs from dataset/catalog.json. Listings are fictional: a listing photo shows a real home or room of the same kind in the same city, credited to its author, never a particular address. The category names are starting points; a category that does not exist is skipped by scripts/collect-photos.cjs.',
  licences_allowed: ['CC0', 'Public domain', 'CC BY', 'CC BY-SA'], counts: { items: Object.keys(items).length, slots: Object.values(items).reduce((n, i) => n + i.slots.length, 0) }, items };
const text = JSON.stringify(doc, null, 1) + '\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('scripts/photo-candidates.json is out of date; run node scripts/photo-candidates.cjs'); process.exit(1); }
  console.log(`Photo candidates are up to date: ${doc.counts.items} items, ${doc.counts.slots} slots.`);
} else { fs.writeFileSync(OUT, text); console.log(`Wrote scripts/photo-candidates.json: ${doc.counts.items} items, ${doc.counts.slots} slots.`); }

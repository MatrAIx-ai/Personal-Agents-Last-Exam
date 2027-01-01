#!/usr/bin/env node
'use strict';
// data/places.json: the towns, boroughs and neighborhoods of the ten cities, each with one point, so that a search can look
// around "Park Slope" or "Santa Monica".
//
//   node tools/build-places.cjs [--raw <raw>] [--check]
//
// From public-domain files only, no network:
//   - Towns: every Census place (TIGER/Line 2026 place files: cities and census-designated places) whose point lies in a
//     ZIP code of data/zcta.json. Its point is the one the GNIS gives a populated place of that name inside the town, which
//     is its center, or else the Census internal point.
//   - Boroughs and neighborhoods: the "Populated Place" records of the Geographic Names Information System (GNIS), U.S.
//     Board on Geographic Names, in those ZIP codes. Left out: historical places, mobile home parks and the like, numbered
//     parts of a subdivision, stations and junctions.
//   - The GNIS has no record for some neighborhoods everybody knows (Upper East Side, Silver Lake, Deep Ellum). BY_HAND adds
//     them: the name and the ZIP code it lies in are ours, the point is the Census internal point of that ZIP code, or of the
//     Census landmark named. Such a point is right to about a mile, which is what a search of ten miles needs.
//   - Towns near a city that the catalog does not cover (`outside`: true, no ZIP code): Census places, and the townships of New
//     Jersey, New York, Pennsylvania and Connecticut, whose point (chosen as above) is within OUTSIDE_MILES of a ZIP code point of
//     the city and in none of our ZIP codes. Each is listed once, with the nearest of the ten cities. Of two towns with one name
//     in one state the larger is kept, and a name the city itself has is not repeated.
// A name can be in several cities, and twice in one; each is kept. Within a city the one nearest to the center is first.
const fs = require('node:fs');
const path = require('node:path');
const G = require('./build-geo.cjs');
const AROUND = require('./geo-around.cjs');
const X = require('./catalog-extract.cjs');
const {METROS} = require('./metros.cjs');

const APP = path.join(__dirname, '..'), OUT = 'data/places.json', INPUTS = 'tools/places-inputs.json';
const FIPS = {AZ: '04', CA: '06', IL: '17', NY: '36', PA: '42', TX: '48'}, NEAR = 1.5, OUTSIDE_MILES = 30;
const BOROUGH = {Bronx: 'Bronx', Kings: 'Brooklyn', 'New York': 'Manhattan', Queens: 'Queens', Richmond: 'Staten Island'};
const NOT_A_PLACE = /\(historical\)|mobile?|trailer|\bR\.? ?V\b|travel park|apartments|condominium|subdivision|housing|projects?$|\bcamp$|\d|\b(unit|number|phase|section)\b|\s[IVX]{1,4}$|\b(station|junction|siding|substation|wye|spur)$|country club|golf/i;
// Other spellings of names the files have.
const AKA = {
  nyc: {'Upper West Side': ['UWS'], 'Lower East Side': ['LES'], 'Bedford-Stuyvesant': ['Bed-Stuy', 'Bed Stuy'], 'Hell\'s Kitchen': ['Hells Kitchen', 'Clinton'], Soho: ['So Ho'], Harlem: ['Central Harlem'], 'Coney Island': ['Coney']},
  la: {'Playa del Rey': ['Playa Del Rey'], 'West Los Angeles': ['West LA'], Koreatown: ['K-Town', 'Ktown'], 'North Hollywood': ['NoHo']},
  chicago: {'Chicago Loop': ['Loop', 'The Loop', 'Downtown', 'Downtown Chicago']}, houston: {'Houston Heights': ['The Heights', 'Heights']},
  philadelphia: {Rittenhouse: ['Rittenhouse Square'], 'Mount Airy': ['Mt Airy', 'Mt. Airy']}, 'san-diego': {'Rancho Penasquitos': ['Rancho Peñasquitos', 'PQ']}, 'san-jose': {'Cambrian Park': ['Cambrian']}
};
// name: [ZIP code, other spellings, Census landmark whose point is used instead of the ZIP code's]
const BY_HAND = {
  nyc: {'Upper East Side': ['10021', ['UES']], Midtown: ['10036', ['Midtown Manhattan']], NoHo: ['10012'], Nolita: ['10012'], 'West Village': ['10014'], 'Financial District': ['10005', ['FiDi', 'Wall Street', 'Lower Manhattan', 'Downtown Manhattan']], Gramercy: ['10003', ['Gramercy Park']],
    'Turtle Bay': ['10017'], 'Lenox Hill': ['10065'], 'Crown Heights': ['11213'], 'Sunset Park': ['11220'], Dumbo: ['11201'], 'Downtown Brooklyn': ['11201'], 'Carroll Gardens': ['11231'], 'Prospect Heights': ['11238'], Gowanus: ['11217'], Midwood: ['11230'], Kingsbridge: ['10463']},
  la: {'Silver Lake': ['90026', ['Silverlake'], 'Silver Lake Recreation Ctr'], 'Los Feliz': ['90027'], 'Downtown Los Angeles': ['90014', ['Downtown', 'Downtown LA', 'DTLA']], Chinatown: ['90012'], 'Mid-City': ['90019', ['Mid City']], Crenshaw: ['90008'], 'Atwater Village': ['90039', ['Atwater']],
    'Exposition Park': ['90037'], Fairfax: ['90036', ['Fairfax District']], Melrose: ['90046'], Larchmont: ['90004', ['Larchmont Village']], 'Toluca Lake': ['91602']},
  chicago: {'River North': ['60654'], 'Old Town': ['60610'], Lakeview: ['60657', ['Lake View']], Wrigleyville: ['60613'], Andersonville: ['60640'], 'Lincoln Square': ['60625'], 'Wicker Park': ['60622'], Bucktown: ['60647'], 'Ukrainian Village': ['60622'], 'West Loop': ['60607'], 'South Loop': ['60605'],
    'Little Italy': ['60607'], 'Near West Side': ['60607'], 'Little Village': ['60623'], 'Garfield Park': ['60624'], 'Roscoe Village': ['60618'], Midway: ['60638'], 'Norwood Park': ['60631'], 'Edison Park': ['60631']},
  houston: {Montrose: ['77006'], Midtown: ['77002'], 'River Oaks': ['77019'], Galleria: ['77056', ['The Galleria', 'Uptown']], 'Downtown Houston': ['77002', ['Downtown']], 'Medical Center': ['77030', ['Texas Medical Center', 'Med Center']], 'Museum District': ['77004'], 'Rice Village': ['77005'], Memorial: ['77024'],
    'Spring Branch': ['77055'], Gulfton: ['77081'], Westchase: ['77042'], 'Energy Corridor': ['77079'], EaDo: ['77003', ['East Downtown']], 'East End': ['77011'], 'Third Ward': ['77004'], 'Fifth Ward': ['77020'], 'Acres Homes': ['77088'], Sunnyside: ['77051'], 'South Park': ['77033']},
  phoenix: {'Downtown Phoenix': ['85004', ['Downtown']], Arcadia: ['85018', [], 'Arcadia'], Biltmore: ['85016', [], 'Arizona Biltmore Country Club'], Encanto: ['85007', [], 'Encanto Park'], 'Camelback East': ['85016'], 'Moon Valley': ['85023'], 'Roosevelt Row': ['85004', ['Roosevelt']], 'South Mountain': ['85042'], Norterra: ['85085']},
  philadelphia: {'Center City': ['19102', ['Downtown']], 'Washington Square West': ['19107'], 'South Philadelphia': ['19148', ['South Philly']], 'East Passyunk': ['19148', ['Passyunk']], 'Graduate Hospital': ['19146'], 'West Philadelphia': ['19139', ['West Philly']], 'North Philadelphia': ['19132', ['North Philly']],
    'Northeast Philadelphia': ['19149', ['Northeast Philly']], 'Southwest Philadelphia': ['19142', ['Southwest Philly']], 'Oak Lane': ['19126']},
  'san-antonio': {'Downtown San Antonio': ['78205', ['Downtown']], 'King William': ['78204', [], 'King William Historic District'], Southtown: ['78204'], 'Stone Oak': ['78258'], 'Medical Center': ['78229', ['South Texas Medical Center']], 'Monte Vista': ['78212'], 'Tobin Hill': ['78212'], Pearl: ['78215', ['The Pearl']],
    'Mahncke Park': ['78209'], 'Alamo Ranch': ['78253'], 'The Dominion': ['78257', ['Dominion']], 'Government Hill': ['78208'], 'Dignowity Hill': ['78202'], Harlandale: ['78214'], 'Highland Hills': ['78223'], Brooks: ['78235'], Lackland: ['78236']},
  'san-diego': {'Downtown San Diego': ['92101', ['Downtown']], 'Gaslamp Quarter': ['92101', ['Gaslamp']], 'Little Italy': ['92101'], 'East Village': ['92101'], Kensington: ['92116'], 'Mission Valley': ['92108'], 'Old Town': ['92110', [], 'Old Town San Diego State Historic Park'], 'Point Loma': ['92106'],
    'Kearny Mesa': ['92111'], 'Sorrento Valley': ['92121'], 'Carmel Valley': ['92130'], 'City Heights': ['92105'], 'College Area': ['92115'], 'San Carlos': ['92119'], 'Bankers Hill': ['92103'], 'Carmel Mountain Ranch': ['92128']},
  dallas: {'Downtown Dallas': ['75202', ['Downtown']], Uptown: ['75204'], 'Deep Ellum': ['75226'], 'Oak Lawn': ['75219'], 'Turtle Creek': ['75219'], 'Victory Park': ['75219'], Lakewood: ['75214'], 'East Dallas': ['75223'], 'Bishop Arts District': ['75208', ['Bishop Arts']], 'Kessler Park': ['75208'],
    'Preston Hollow': ['75230'], 'Lake Highlands': ['75238'], 'Far North Dallas': ['75248', ['North Dallas']], 'Pleasant Grove': ['75217'], 'South Dallas': ['75215'], Cedars: ['75215', ['The Cedars']], 'Fair Park': ['75210'], 'Design District': ['75207'], 'Knox-Henderson': ['75206', ['Knox Henderson']],
    'Lower Greenville': ['75206'], 'Vickery Meadow': ['75231'], 'Love Field': ['75235'], 'Medical District': ['75235'], 'Las Colinas': ['75039'], 'Casa Linda': ['75218'], Bluffview: ['75209']},
  'san-jose': {'Downtown San Jose': ['95113', ['Downtown']], 'Almaden Valley': ['95120', ['Almaden']], 'Rose Garden': ['95126'], Japantown: ['95112'], 'Naglee Park': ['95112'], 'Santana Row': ['95128'], 'Silver Creek': ['95138'], 'West San Jose': ['95129'], 'North San Jose': ['95134'], 'East San Jose': ['95127'], 'Santa Teresa': ['95119']}
};

const rad = x => x * Math.PI / 180;
function miles(a, b) { const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2; return 2 * 3958.7613 * Math.asin(Math.min(1, Math.sqrt(h))); }
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const r5 = v => Math.round(v * 1e5) / 1e5, cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const inside = (s, p) => p.lng >= s.box[0] && p.lng <= s.box[2] && p.lat >= s.box[1] && p.lat <= s.box[3] && G.pointInRings([p.lng, p.lat], s.parts);
const boxOf = parts => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of parts) for (const [x, y] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
const shape = f => ({...f.attrs, parts: f.parts, box: boxOf(f.parts)});

const SHORT = [[/^Fort /, 'Ft '], [/^Mount /, 'Mt '], [/^St\. /, 'Saint ']], spellings = n => SHORT.filter(([a]) => a.test(n)).map(([a, b]) => n.replace(a, b));

async function build(raw) {
  const census = path.join(raw, 'census'), read = {}, use = f => { read[f] = null; return path.join(raw, f); };
  const zcta = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'zcta.json'), 'utf8')).zctas, rows = new Map(zcta.map(z => [z.zip, z]));
  const zips = (await G.loadLayer(use('census/tiger2026-zcta520/tl_2026_us_zcta520.zip'), ['ZCTA5CE20'], r => rows.has(r.ZCTA5CE20))).map(shape);
  const zipOf = p => { const z = zips.find(s => inside(s, p)); return z ? z.ZCTA5CE20 : null; };
  const towns = new Map(), gnis = new Map(), marks = new Map();
  for (const st of [...new Set(METROS.map(m => m.state))].sort()) {
    towns.set(st, (await G.loadLayer(use('census/tiger2026-place-' + FIPS[st] + '/tl_2026_' + FIPS[st] + '_place.zip'), ['NAME', 'GEOID', 'INTPTLAT', 'INTPTLON'], () => true)).map(shape));
    const z = G.openZip(use('gnis/DomesticNames_' + st + '_Text.zip'));
    gnis.set(st, G.pipeTable(z.read('Text/DomesticNames_' + st + '.txt').toString('utf8')).filter(r => r.feature_class === 'Populated Place' && Number(r.prim_lat_dec)).map(r => ({name: r.feature_name, county: r.county_name, lat: r5(Number(r.prim_lat_dec)), lng: r5(Number(r.prim_long_dec))})));
    z.close();
    const want = new Set(METROS.filter(m => m.state === st).flatMap(m => Object.values(BY_HAND[m.id]).map(v => v[2]).filter(Boolean)));
    for (const k of want.size ? ['pointlm', 'arealm'] : []) for (const f of await G.loadLayer(use('census/tiger2026-' + k + '-' + FIPS[st] + '/tl_2026_' + FIPS[st] + '_' + k + '.zip'), ['FULLNAME'], r => want.has(r.FULLNAME))) {
      const b = f.point ? [...f.point, ...f.point] : boxOf(f.parts); marks.set(st + '|' + f.attrs.FULLNAME, [...(marks.get(st + '|' + f.attrs.FULLNAME) || []), {lat: r5((b[1] + b[3]) / 2), lng: r5((b[0] + b[2]) / 2)}]);
    }
  }
  const places = [], home = new Map(METROS.map(m => [m.id, rows.get(m.home_zip)]));
  for (const m of METROS) {
    const mine = [], own = new Set([fold(m.name), fold(m.name).replace(/ city$/, '')]), here = p => { const zip = zipOf(p); return zip && rows.get(zip).metro_id === m.id ? zip : null; };
    const names = gnis.get(m.state).filter(g => !NOT_A_PLACE.test(g.name)).map(g => ({...g, zip: here(g)})).filter(g => g.zip), places_ = towns.get(m.state), city = places_.find(t => t.GEOID === m.place);
    const within = p => { if (m.id === 'nyc') { const z = rows.get(p.zip); return z && z.neighborhood; } const t = places_.find(s => inside(s, p)); return t ? t.NAME : null; };
    for (const t of places_) {
      if (t === city) continue;
      const centre = {lat: r5(Number(t.INTPTLAT)), lng: r5(Number(t.INTPTLON))}, same = names.find(g => fold(g.name) === fold(t.NAME) && inside(t, g)), p = same || {...centre, zip: here(centre)};
      if (p.zip) mine.push({name: t.NAME, kind: 'city', within: null, zip: p.zip, lat: p.lat, lng: p.lng});
    }
    for (const g of names) {
      if (own.has(fold(g.name)) || mine.some(x => fold(x.name) === fold(g.name) && miles(x, g) < (x.kind === 'city' ? 4 : NEAR))) continue;
      const borough = m.id === 'nyc' && BOROUGH[g.county] === g.name;
      mine.push({name: g.name, kind: borough ? 'borough' : 'neighborhood', within: borough ? null : within(g), zip: g.zip, lat: g.lat, lng: g.lng});
    }
    for (const [n, [zip, aka = [], mark]] of Object.entries(BY_HAND[m.id])) {
      const z = rows.get(zip), at = mark ? marks.get(m.state + '|' + mark).map(p => ({...p, zip: here(p)})).filter(p => p.zip).sort((a, b) => miles(a, z) - miles(b, z))[0] : {lat: z.lat, lng: z.lng, zip};
      if (!z || z.metro_id !== m.id || !at) throw new Error(m.id + ': no point for ' + n);
      if (mine.some(x => fold(x.name) === fold(n) && miles(x, at) < 4)) throw new Error(m.id + ': the GNIS has ' + n + ' already');
      mine.push({name: n, aka, kind: 'neighborhood', within: within(at), zip: at.zip, lat: at.lat, lng: at.lng});
    }
    for (const [n, aka] of Object.entries(AKA[m.id] || {})) { const x = mine.find(p => p.name === n); if (!x) throw new Error(m.id + ': no ' + n + ' for its other spellings'); x.aka = aka; }
    for (const x of mine) places.push({name: x.name, aka: x.aka || [], kind: x.kind, within: x.within, metro_id: m.id, state: m.state, zip: x.zip, lat: x.lat, lng: x.lng, d: miles(x, home.get(m.id))});
  }
  // The towns around: not covered, but people ask for them.
  const table = (rel, member) => { const z = G.openZip(use(rel)); try { return G.pipeTable(z.read(member).toString('utf8')); } finally { z.close(); } };
  const around = AROUND.townsOf(table('census/gaz2026-place/2026_Gaz_place_national.zip', '2026_Gaz_place_national.txt'), table('census/gaz2026-cousubs/2026_Gaz_cousubs_national.zip', '2026_Gaz_cousubs_national.txt'), new Map(AROUND.rowsOf(use('census/around-2026/people.json.gz'))));
  const ours = new Set(places.flatMap(p => [p.name, ...p.aka].map(n => p.metro_id + '|' + fold(n)))), cities = new Set(METROS.map(m => m.place)), outside = new Map();
  const shapes = new Map([...towns.values()].flat().map(t => [t.GEOID, t])), byName = new Map();
  for (const [st, list] of gnis) for (const g of list) { const k = st + '|' + fold(g.name); if (byName.has(k)) byName.get(k).push(g); else byName.set(k, [g]); }
  for (const town of around) {
    if (cities.has(town.geoid) || !town.people) continue;
    const s = shapes.get(town.geoid), g = s && (byName.get(town.state + '|' + fold(town.name)) || []).find(g => inside(s, g)), t = g ? {...town, lat: g.lat, lng: g.lng} : town;
    let best = null;
    for (const z of zcta) { if (Math.abs(z.lat - t.lat) > 0.5 || Math.abs(z.lng - t.lng) > 0.7) continue; const d = miles(z, t); if (d <= OUTSIDE_MILES && (!best || d < best.d)) best = {d, id: z.metro_id}; }
    if (!best || zipOf(t) || ours.has(best.id + '|' + fold(t.name)) || METROS.some(m => m.id === best.id && fold(m.name) === fold(t.name))) continue;
    const key = [best.id, t.state, fold(t.name)].join('|'), have = outside.get(key);
    if (!have || t.people > have.people) outside.set(key, {...t, ...best});
  }
  for (const t of outside.values()) places.push({name: t.name, aka: spellings(t.name), kind: 'city', within: null, metro_id: t.id, state: t.state, zip: null, lat: t.lat, lng: t.lng, outside: true, d: miles(t, home.get(t.id))});
  const order = new Map(METROS.map((m, i) => [m.id, i]));
  places.sort((a, b) => order.get(a.metro_id) - order.get(b.metro_id) || cmp(fold(a.name), fold(b.name)) || a.d - b.d);
  for (const p of places) delete p.d;
  const head = {schema: 'visitwise.places.v1', source: 'U.S. Board on Geographic Names, GNIS Domestic Names (2026-11-02 to 2027-01-01); U.S. Census Bureau, TIGER/Line 2026 places, landmarks and ZCTAs, Gazetteer 2026',
    rule: 'Towns are Census places; boroughs and neighborhoods are GNIS populated places, and a table of names the GNIS lacks (tools/build-places.cjs). Rows of one name in a city are ordered by distance from the city\'s home ZIP code. Rows with outside: true are towns within ' + OUTSIDE_MILES + ' miles of a city that the catalog does not cover; they have no ZIP code here.'};
  const inputs = Object.fromEntries(Object.keys(read).sort().map(f => [f, G.sha256File(path.join(raw, f))]));
  return {places, files: {[OUT]: JSON.stringify(head).slice(0, -1) + ',"places":[\n' + places.map(p => JSON.stringify(p)).join(',\n') + '\n]}\n', [INPUTS]: JSON.stringify({note: 'SHA-256 of every file tools/build-places.cjs reads, relative to the raw folder.', files: inputs}, null, 1) + '\n'}};
}
async function main(argv = process.argv.slice(2)) {
  const raw = argv.includes('--raw') ? path.resolve(argv[argv.indexOf('--raw') + 1]) : X.DEFAULT_RAW, r = await build(raw), off = [];
  for (const [f, t] of Object.entries(r.files)) { if (argv.includes('--check')) { if (!fs.existsSync(path.join(APP, f)) || fs.readFileSync(path.join(APP, f), 'utf8') !== t) off.push(f); } else fs.writeFileSync(path.join(APP, f), t); }
  if (off.length) { console.error('differs from a fresh build: ' + off.join(', ')); process.exitCode = 1; }
  for (const m of METROS) { const l = r.places.filter(p => p.metro_id === m.id); console.log(m.id.padEnd(13) + [...['city', 'borough', 'neighborhood'].map(k => l.filter(p => p.kind === k && !p.outside).length + ' ' + k), l.filter(p => p.outside).length + ' outside'].join(', ')); }
  console.log(r.places.length + ' places');
}
module.exports = {build, BY_HAND, AKA};
if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });

#!/usr/bin/env node
'use strict';
// Extracts the public data Crossway's catalogue and seeds are built from.
//
// The raw downloads are not committed. They were collected once, without an
// account, API key or sign-in, into a directory outside the repository
// (default ../../../gui-raw/crossway/data-r8 from the repository root, or
// --raw DIR), with a manifest.jsonl that records each file's URL, collection
// time and SHA-256. This script reads only those files: it checks each one's
// SHA-256 against the manifest, checks that every quoted sentence or table
// cell below is in its file's text, and writes three committed extracts:
//
//   fixtures/real/sources.json        one entry per source: URL, snapshot, collection time,
//                                     SHA-256, bytes, licence or terms, what it gave
//   fixtures/real/catalogue.json      plazas, vehicle classes, rate tables by date, account
//                                     rules and fees, and holidays, each labelled real, mixed
//                                     or synthetic with its source IDs and quotes
//   fixtures/real/mta-crossings.json  passenger-car crossings at the ten MTA Bridges and
//                                     Tunnels plazas: one row per plaza and day, and one row
//                                     per plaza, month and weekday with the 24 hourly counts
//
// scripts/generate-seed.cjs reads only these extracts, so `generate-seed.cjs
// --check` needs neither the network nor the raw files.
//
//   node scripts/extract-real.cjs [--raw DIR]           writes the three extracts
//   node scripts/extract-real.cjs [--raw DIR] --check   compares them with a fresh run
// PDF text is read with pdftotext (poppler).
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const argRaw = process.argv.indexOf('--raw');
const RAW = argRaw > 0 ? path.resolve(process.argv[argRaw + 1]) : path.resolve(root, '../../../gui-raw/crossway/data-r8');
const OUT = {sources: 'fixtures/real/sources.json', catalogue: 'fixtures/real/catalogue.json', crossings: 'fixtures/real/mta-crossings.json'};

// ---- Sources ------------------------------------------------------------------

const OPEN_NY = {licence: 'OPEN-NY Terms of Use', licence_url: 'https://data.ny.gov/download/77gx-ii52/application/pdf'};
const MTA_TERMS = {licence: 'MTA website terms and conditions: published toll rates and fees, quoted as facts with their source', licence_url: 'https://www.mta.info/terms-and-conditions'};
const THRUWAY_TERMS = {licence: 'New York State Thruway Authority website (copyright NYSTA): published toll rates and rules, quoted as facts with their source', licence_url: 'https://www.thruway.ny.gov/legal/copyright'};
const EZPASS_TERMS = {licence: 'E-ZPass New York Customer Service Center application and terms: account rules, quoted as facts with their source', licence_url: 'https://www.e-zpassny.com'};
const SOURCES = [
  {id: 'mta-crossings', title: 'MTA Bridges and Tunnels Hourly Crossings: Beginning 2019 (data.ny.gov ebfx-2m7v), passenger cars by plaza, day and payment method',
    page: 'https://data.ny.gov/Transportation/MTA-Bridges-and-Tunnels-Hourly-Crossings-Beginning/ebfx-2m7v', raw: 'mta/ebfx-daily-by-facility.json', ...OPEN_NY,
    gave: 'Daily passenger-car crossings by plaza, E-ZPass and Tolls by Mail, 2025-01-01 to the last day published.'},
  {id: 'mta-crossings-hourly', title: 'MTA Bridges and Tunnels Hourly Crossings (data.ny.gov ebfx-2m7v), passenger cars by plaza, month, weekday and hour',
    page: 'https://data.ny.gov/Transportation/MTA-Bridges-and-Tunnels-Hourly-Crossings-Beginning/ebfx-2m7v', raw: 'mta/ebfx-hourly-by-facility-month-dow.json', ...OPEN_NY,
    gave: 'Hourly passenger-car crossings by plaza, summed per month and day of the week.'},
  {id: 'mta-directions', title: 'MTA Bridges and Tunnels Hourly Crossings (data.ny.gov ebfx-2m7v), all vehicles by plaza and direction, 2025-2026',
    page: 'https://data.ny.gov/Transportation/MTA-Bridges-and-Tunnels-Hourly-Crossings-Beginning/ebfx-2m7v', raw: 'mta/ebfx-directions.json', ...OPEN_NY,
    gave: 'The directions each MTA plaza collects in: every plaza counts two directions except the Robert F. Kennedy Bridge Manhattan plaza, which counts eastbound only.'},
  {id: 'fhwa-toll-facilities', title: 'FHWA Toll Facilities in the United States: Bridges and Tunnels (datahub.transportation.gov j8s5-cfp2)',
    page: 'https://datahub.transportation.gov/Roadways-and-Bridges/Toll-Facilities-in-the-US-Bridges-and-Tunnels/j8s5-cfp2', raw: 'fhwa/j8s5-cfp2.json',
    licence: 'Public Domain (U.S. Government work)', licence_url: 'https://www.usa.gov/government-copyright',
    gave: 'Facility names, HPMS toll facility codes, termini, water crossed and interstate route of the MTA bridges and tunnels and the Governor Mario M. Cuomo Bridge (2023 rows).'},
  {id: 'thruway-toll-gantries', title: 'NYS Thruway Authority toll gantry locations (data.ny.gov pfuu-4nqq)',
    page: 'https://data.ny.gov/Transportation/NYS-Thruway-Toll-Gantry-Locations/pfuu-4nqq', raw: 'thruway/pfuu-4nqq.json', ...OPEN_NY,
    gave: 'Road, milepost and coordinates of the New Rochelle barrier and the Governor Mario M. Cuomo Bridge barrier.'},
  {id: 'mta-car-rates-2023', title: 'MTA: Bridges and Tunnels tolls by vehicle (cars), rates effective August 6, 2023', page: 'https://www.mta.info/fares-tolls/tolls/vehicle-types',
    raw: 'wayback/mta-vehicle-types-20250320022549.html', snapshot: '20250320022549', ...MTA_TERMS,
    gave: 'Car tolls in force through January 3, 2026: NYCSC E-ZPass and Tolls by Mail at each MTA crossing, and the car definition (7,000 lbs and under).'},
  {id: 'mta-car-rates-2026', title: 'MTA: Bridges and Tunnels tolls by vehicle (cars), rates effective January 4, 2026', page: 'https://www.mta.info/fares-tolls/tolls/vehicle-types',
    raw: 'wayback/mta-vehicle-types-20260111013532.html', snapshot: '20260111013532', ...MTA_TERMS,
    gave: 'Car tolls from January 4, 2026: NYCSC E-ZPass and Tolls by Mail at each MTA crossing.'},
  {id: 'mta-truck-rates-2023', title: 'MTA: truck toll rates (updated Mar 19, 2025; the August 6, 2023 schedule)', page: 'https://www.mta.info/fares-tolls/tolls/vehicle-types/trucks',
    raw: 'wayback/mta-trucks-20250320222818.html', snapshot: '20250320222818', ...MTA_TERMS,
    gave: 'Two-axle and three-axle truck tolls through January 3, 2026, and the Henry Hudson Bridge rule for vehicles not allowed on parkways.'},
  {id: 'mta-truck-rates-2026', title: 'MTA: truck toll rates (updated Jan 4, 2026)', page: 'https://www.mta.info/fares-tolls/tolls/vehicle-types/trucks',
    raw: 'wayback/mta-trucks-20260111013527.html', snapshot: '20260111013527', ...MTA_TERMS,
    gave: 'Two-axle and three-axle truck tolls from January 4, 2026.'},
  {id: 'mta-violation-fees', title: 'MTA: How to avoid toll violation fees (updated Mar 19, 2025)', page: 'https://www.mta.info/fares-tolls/tolls/toll-violation-fees',
    raw: 'wayback/mta-violation-fees-20250321112545.html', snapshot: '20250321112545', ...MTA_TERMS,
    gave: 'Tolls by Mail: a $5 late charge after 30 days of the bill date, and a $50 fee per toll after 60 days.'},
  {id: 'mta-how-to-pay', title: 'MTA: How to pay tolls', page: 'https://www.mta.info/fares-tolls/tolls/how-to-pay-tolls',
    raw: 'wayback/mta-howtopay-20251118044326.html', snapshot: '20251118044326', ...MTA_TERMS,
    gave: 'E-ZPass customers may dispute a toll that occurred within the last 180 days.'},
  {id: 'ezpassny-terms-2025', title: 'E-ZPass New York individual account application and terms and conditions (2025)', page: 'https://cdn.e-zpassny.com/cms-ny-upload/assets/i_ezapp_9dbeb336d7.pdf',
    raw: 'wayback/ezpassny-i_ezapp-20250521231035.pdf', snapshot: '20250521231035', ...EZPASS_TERMS,
    gave: 'Prepaid amount of about one month of use with a $25 minimum; disputes within 180 days of notice.'},
  {id: 'thruway-barrier-rates', title: 'NYS Thruway Authority: current and proposed rates (barrier and gantry toll charts)', page: 'https://www.thruway.ny.gov/sites/default/files/2025-07/gantry-rate-toll-charts.pdf',
    raw: 'thruway/gantry-rate-toll-charts.pdf', ...THRUWAY_TERMS,
    gave: 'New Rochelle barrier tolls by class, NY E-ZPass and Tolls by Mail, in force until the January 1, 2027 adjustment.'},
  {id: 'thruway-gmmcb-rates', title: 'NYS Thruway Authority: Gov. Mario M. Cuomo Bridge current and future toll rates', page: 'https://www.thruway.ny.gov/sites/default/files/2025-07/gmmcb-toll-charts.pdf',
    raw: 'thruway/gmmcb-toll-charts.pdf', ...THRUWAY_TERMS,
    gave: 'Cuomo Bridge tolls by class from 1/1/25 and from 1/1/26, NY E-ZPass peak and Tolls by Mail.'},
  {id: 'thruway-fixed-tolls', title: 'NYS Thruway Authority: special NY E-ZPass discount and fixed toll chart', page: 'https://www.thruway.ny.gov/sites/default/files/2025-08/special-ny-ezpass-discount-fixed-toll.pdf',
    raw: 'thruway/special-ny-ezpass-discount-fixed-toll.pdf', ...THRUWAY_TERMS,
    gave: 'Directions: the New Rochelle round-trip toll is collected northbound, the Cuomo Bridge round-trip toll southbound.'},
  {id: 'thruway-toll-adjustment', title: 'NYS Thruway Authority: Thruway toll adjustment', page: 'https://www.thruway.ny.gov/about/thruway-toll-adjustment',
    raw: 'thruway/about-thruway-toll-adjustment.html', ...THRUWAY_TERMS,
    gave: 'System-wide rates changed on January 1, 2024 and next change on January 1, 2027; the Cuomo Bridge rises every January.'},
  {id: 'thruway-cashless', title: 'NYS Thruway Authority: about cashless tolling', page: 'https://www.thruway.ny.gov/cashless-tolling/about-cashless-tolling',
    raw: 'thruway/cashless-tolling-about-cashless-tolling.html', ...THRUWAY_TERMS,
    gave: 'A second Toll Bill adds a $5 late fee; an unpaid second bill escalates to a violation with a $50 fee.'},
  {id: 'thruway-classes', title: 'NYS Thruway Authority: vehicle classes', page: 'https://www.thruway.ny.gov/travelers/classes',
    raw: 'thruway/travelers-classes.html', ...THRUWAY_TERMS,
    gave: 'Thruway classes go by axles and height (2L, 2H, 3H), not by weight.'},
  {id: 'opm-federal-holidays', title: 'U.S. Office of Personnel Management: federal holidays', page: 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/',
    raw: 'opm/federal-holidays.html', licence: 'Public Domain (U.S. Government work)', licence_url: 'https://www.usa.gov/government-copyright',
    gave: 'The 2025 and 2026 federal holiday dates, observed days included.'},
];

// ---- Raw files ----------------------------------------------------------------

const manifest = new Map();
function loadManifest() {
  const file = path.join(RAW, 'manifest.jsonl');
  if (!fs.existsSync(file)) throw Error(`No raw data at ${RAW}: pass --raw DIR (the collection's directory with manifest.jsonl).`);
  for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(line); manifest.set(r.name, r); }
}
function rawBytes(name) {
  const m = manifest.get(name);
  if (!m) throw Error(`${name} is not in manifest.jsonl.`);
  const bytes = fs.readFileSync(path.join(RAW, name));
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  if (sha !== m.sha256) throw Error(`${name}: SHA-256 ${sha} differs from the manifest's ${m.sha256}.`);
  return {bytes, m};
}
const texts = new Map();
function text(name) {
  if (texts.has(name)) return texts.get(name);
  let {bytes} = rawBytes(name);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = zlib.gunzipSync(bytes);
  let s;
  if (name.endsWith('.pdf')) s = execFileSync('pdftotext', ['-layout', path.join(RAW, name), '-'], {encoding: 'utf8', maxBuffer: 1 << 26});
  else {
    s = bytes.toString('utf8').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&#8217;/g, '\'').replace(/&quot;/g, '"').replace(/&ndash;|&#8211;/g, '-');
  }
  s = s.replace(/\s+/g, ' ');
  texts.set(name, s);
  return s;
}
const source = id => SOURCES.find(s => s.id === id) || (() => { throw Error(`Unknown source ${id}`); })();
const json = id => JSON.parse(rawBytes(source(id).raw).bytes.toString('utf8'));
// A quote must be in its source's text, and the value it backs must be in the quote.
function quote(id, q, ...values) {
  if (!text(source(id).raw).includes(q)) throw Error(`${id}: quote not found: ${q}`);
  for (const v of values) if (!q.includes(v)) throw Error(`${id}: ${v} is not in the quote ${q}`);
  return {source: id, quote: q};
}
const cents = dollars => Math.round(Number(dollars.replace('$', '')) * 100);

// ---- Plazas -------------------------------------------------------------------
// The twelve plaza IDs are the ones every seed, schedule, binding and test
// already uses; each now names a real crossing.
function plazas() {
  const fhwa = json('fhwa-toll-facilities').filter(r => r.year === '2023' && r.state === 'New York');
  const gantries = json('thruway-toll-gantries');
  const dirs = json('mta-directions');
  const fac = code => { const r = fhwa.find(x => x.hpms_toll_id === code); if (!r) throw Error(`FHWA ${code} missing`); return r; };
  const mtaDirs = id => dirs.filter(r => r.facility_id === id).map(r => r.direction);
  // Roads are worded from the FHWA row (route, termini, water crossed) and the directions the MTA data counts.
  const ROADS = {'27': 'I-495, Manhattan to Queens, under the East River', '23': 'I-678, the Bronx to Queens, over the East River',
    '21': 'I-278, between the Bronx, Queens and Manhattan', '25': 'Marine Parkway, Brooklyn to the Rockaways, over Rockaway Inlet',
    '26': 'Cross Bay Boulevard, Broad Channel to the Rockaways, over Jamaica Bay', '24': 'Henry Hudson Parkway, Manhattan to the Bronx, over the Harlem River',
    '22': 'I-278, from Manhattan to the Bronx or Queens', '28': 'I-478, Manhattan to Brooklyn, under the East River',
    '30': 'I-278, Brooklyn to Staten Island, over the Narrows', '29': 'I-295, the Bronx to Queens, over the East River'};
  const mta = (id, name, code, collects, toward) => {
    const r = fac(code), d = mtaDirs(id);
    if (collects === 'both_directions' && d.length !== 2) throw Error(`MTA ${id} counts ${d.length} directions`);
    if (collects === 'one_direction' && d.length !== 1) throw Error(`MTA ${id} counts ${d.length} directions`);
    if (r.interstate_route && !ROADS[id].includes('I-' + r.interstate_route)) throw Error(`MTA ${id}: FHWA route ${r.interstate_route}`);
    return {name, road: ROADS[id],
      collects, collects_toward: toward, facility: {mta_facility_id: id, mta_facility: dirs.find(x => x.facility_id === id).facility, fhwa_hpms_toll_id: code, fhwa_name: r.name_of_facility, directions_counted: d},
      provenance: 'real', sources: ['fhwa-toll-facilities', 'mta-directions']};
  };
  const nr = gantries.find(g => g.name === 'New Rochelle Highway Barrier'), cuomo = gantries.find(g => g.name === 'Governor Mario M. Cuomo Bridge Barrier');
  const gmmc = fac('159');
  const list = [
    {id: 'pz-harbor', name: 'Governor Mario M. Cuomo Bridge', road: `I-87 New York State Thruway, ${gmmc.from.replace(', NY', '')} to ${gmmc.to.replace(', NY', '')}, over the ${gmmc.body_of_water_crossing}`,  // Nyack to Tarrytown, over the Hudson River
      collects: 'one_direction', collects_toward: 'Southbound only, toward Tarrytown',
      facility: {fhwa_hpms_toll_id: '159', fhwa_name: gmmc.name_of_facility, fhwa_one_way: gmmc.toll_collection_one_way_n, thruway_milepost: cuomo.milepost, latitude: Number(cuomo.latitude), longitude: Number(cuomo.longitude)},
      provenance: 'real', sources: ['fhwa-toll-facilities', 'thruway-toll-gantries', 'thruway-fixed-tolls'],
      evidence: [quote('thruway-fixed-tolls', '2 Round-trip toll collected southbound; no toll collected on northbound trips.')]},
    {id: 'pz-millrace', name: 'Queens Midtown Tunnel', ...mta('27', 'Queens Midtown Tunnel', '165', 'both_directions', null)},
    {id: 'pz-kettle', name: 'Bronx-Whitestone Bridge', ...mta('23', 'Bronx-Whitestone Bridge', '162', 'both_directions', null)},
    {id: 'pz-northgate', ...mta('21', 'Robert F. Kennedy Bridge, Bronx plaza', '161', 'both_directions', null)},
    {id: 'pz-cedar', ...mta('25', 'Marine Parkway-Gil Hodges Memorial Bridge', '176', 'both_directions', null)},
    {id: 'pz-fallow', ...mta('26', 'Cross Bay Veterans Memorial Bridge', '177', 'both_directions', null)},
    {id: 'pz-stonebridge', ...mta('24', 'Henry Hudson Bridge', '175', 'both_directions', null)},
    {id: 'pz-ridge', ...mta('22', 'Robert F. Kennedy Bridge, Manhattan plaza', '161', 'one_direction', 'Eastbound only, leaving Manhattan')},
    {id: 'pz-lantern', name: 'New Rochelle Barrier', road: `I-95 New England Thruway, milepost ${nr.milepost}`, collects: 'one_direction', collects_toward: 'Northbound only, toward Connecticut',
      facility: {thruway_gantry: nr.name, thruway_milepost: nr.milepost, latitude: Number(nr.latitude), longitude: Number(nr.longitude)},
      provenance: 'real', sources: ['thruway-toll-gantries', 'thruway-fixed-tolls'],
      evidence: [quote('thruway-fixed-tolls', '1 Round-trip toll collected northbound; no toll collected on southbound trips.')]},
    {id: 'pz-ferry', ...mta('28', 'Hugh L. Carey Tunnel', '166', 'both_directions', null)},
    {id: 'pz-ashford', ...mta('30', 'Verrazzano-Narrows Bridge', '164', 'both_directions', null)},
    {id: 'pz-quarry', ...mta('29', 'Throgs Neck Bridge', '163', 'both_directions', null)},
  ];
  for (const p of list) p.name = p.name || p.facility.mta_facility;
  return list.map(p => ({id: p.id, name: p.name, road: p.road, collects: p.collects, collects_toward: p.collects_toward, facility: p.facility,
    provenance: p.provenance, sources: p.sources, ...(p.evidence ? {evidence: p.evidence} : {})}));
}

// ---- Rates --------------------------------------------------------------------
// Account rate: the toll an E-ZPass New York account pays (MTA NYCSC E-ZPass,
// Thruway NY E-ZPass). Mail rate: Tolls by Mail. Classes: 1 car (two axles,
// 7,000 lbs and under), 2 two-axle truck, 3 three-axle truck.
function rateTables() {
  const MAJOR = ['pz-millrace', 'pz-kettle', 'pz-northgate', 'pz-ridge', 'pz-ferry', 'pz-ashford', 'pz-quarry'];
  const mtaRates = (carId, truckId, car, truck) => {
    const carText = q => quote(carId, q);
    const majorCar = car.major, hh = car.hh, cbmp = car.cbmp;
    return {
      major: {account: [majorCar[0], truck.major[0][0], truck.major[1][0]], mail: [majorCar[1], truck.major[0][1], truck.major[1][1]],
        evidence: [carText(majorCar[2]), quote(truckId, truck.major[2])]},
      hh: {account: [hh[0], truck.cbmp[0][0], truck.cbmp[1][0]], mail: [hh[1], truck.cbmp[0][1], truck.cbmp[1][1]],
        evidence: [carText(hh[2]), quote(truckId, truck.cbmp[2]),
          quote(truckId, 'An unauthorized vehicle using the Henry Hudson Bridge must pay the Marine Parkway-Gil Hodges Memorial Bridge rate.')]},
      cbmp: {account: [cbmp[0], truck.cbmp[0][0], truck.cbmp[1][0]], mail: [cbmp[1], truck.cbmp[0][1], truck.cbmp[1][1]],
        evidence: [carText(cbmp[2]), quote(truckId, truck.cbmp[2])]},
    };
  };
  const m2023 = mtaRates('mta-car-rates-2023', 'mta-truck-rates-2023', {
    major: ['$6.94', '$11.19', 'Bronx-Whitestone, Throgs Neck, and Robert F. Kennedy Bridges; Hugh L. Carey and Queens Midtown Tunnels E-ZPass 2 : $6.94 Mid-Tier 3 : $9.11 Tolls by Mail: $11.19 Verrazzano-Narrows Bridge E-ZPass 2 : $6.94 Mid-Tier 3 : $9.11 Tolls by Mail: $11.19'],
    hh: ['$3.18', '$8.25', 'Henry Hudson Bridge E-ZPass 2 : $3.18 Mid-Tier 3 : $5.04 Tolls by Mail: $8.25'],
    cbmp: ['$2.60', '$5.60', 'Cross Bay Veterans Memorial Bridge and Marine Parkway-Gil Hodges Memorial Bridge E-ZPass 2 : $2.60 Mid-Tier 3 : $4.11 Tolls by Mail: $5.60'],
  }, {
    major: [['$12.55', '$22.39'], ['$20.56', '$36.86'], 'Tolls by Mail / non-NYCSC E-ZPass 2 Axle $12.55 $17.55 $22.39 3 Axle $20.56 $28.84 $36.86'],
    cbmp: [['$6.28', '$11.19'], ['$10.28', '$18.44'], 'Cross Bay and Marine Parkway Bridges Axles E-ZPass (NYCSC) Mid-Tier (NYCSC) Tolls by Mail / non-NYCSC E-ZPass 2 Axle $6.28 $8.77 $11.19 3 Axle $10.28 $14.42 $18.44'],
  });
  const m2026 = mtaRates('mta-car-rates-2026', 'mta-truck-rates-2026', {
    major: ['$7.46', '$12.03', 'Bronx-Whitestone, Throgs Neck, and Robert F. Kennedy Bridges; Hugh L. Carey and Queens Midtown Tunnels E-ZPass 2 : $7.46 Mid-Tier 3 : $9.79 Tolls by Mail: $12.03 Verrazzano-Narrows Bridge E-ZPass 2 : $7.46 Mid-Tier 3 : $9.79 Tolls by Mail: $12.03'],
    hh: ['$3.42', '$8.87', 'Henry Hudson Bridge E-ZPass 2 : $3.42 Mid-Tier 3 : $5.42 Tolls by Mail: $8.87'],
    cbmp: ['$2.80', '$6.02', 'Cross Bay Veterans Memorial Bridge and Marine Parkway-Gil Hodges Memorial Bridge E-ZPass 2 : $2.80 Mid-Tier 3 : $4.42 Tolls by Mail: $6.02'],
  }, {
    major: [['$13.49', '$24.07'], ['$22.10', '$39.62'], 'Tolls by Mail / non-NYCSC E-ZPass 2 Axle $13.49 $18.87 $24.07 3 Axle $22.10 $31.00 $39.62'],
    cbmp: [['$6.75', '$12.03'], ['$11.05', '$19.82'], 'Cross Bay and Marine Parkway Bridges Axles E-ZPass (NYCSC) Mid-Tier (NYCSC) Tolls by Mail / non-NYCSC E-ZPass 2 Axle $6.75 $9.43 $12.03 3 Axle $11.05 $15.50 $19.82'],
  });
  const effective = [quote('mta-car-rates-2023', 'These toll rates are effective as of August 6, 2023.'), quote('mta-car-rates-2026', 'These toll rates are effective as of January 4, 2026.')];
  // The Cuomo Bridge: 2L, and the peak NY E-ZPass toll of 2H and 3H.
  const g = (q, l, h2, h3) => ({account: [l[0], h2[0], h3[0]], mail: [l[1], h2[1], h3[1]], evidence: [quote('thruway-gmmcb-rates', q)]});
  const g2025 = g('Prior Toll Rates 1/1/25', ['$6.75', '$11.81'], ['$20.96', '$36.68'], ['$29.48', '$51.59']);
  const g2026 = g('Current Toll Rates 1/1/26', ['$7.25', '$12.69'], ['$22.51', '$39.39'], ['$31.66', '$55.41']);
  const gText = text(source('thruway-gmmcb-rates').raw);
  for (const [label, next, rows] of [['Prior Toll Rates 1/1/25', 'Current Toll Rates', [['2L', '$6.75', '$11.81'], ['2H', '$20.96', '$36.68'], ['3H', '$29.48', '$51.59']]],
    ['Current Toll Rates 1/1/26', 'Toll Rates 1/1/27', [['2L', '$7.25', '$12.69'], ['2H', '$22.51', '$39.39'], ['3H', '$31.66', '$55.41']]]]) {
    const part = gText.slice(gText.indexOf(label), gText.indexOf(next, gText.indexOf(label) + label.length));
    for (const [cls, peak, mail] of rows) if (!new RegExp(`${cls} \\${peak} \\$[\\d.]+ \\${mail}`).test(part)) throw Error(`Cuomo Bridge ${label} ${cls} is not ${peak} / ${mail}`);
  }
  // New Rochelle: 2L, 2H and 3H; column 6 of the barrier chart.
  const bText = text(source('thruway-barrier-rates').raw);
  const col = (table, cls) => {
    const part = bText.slice(bText.indexOf(table));
    const row = part.match(new RegExp(`${cls} ((?:\\$[\\d.]+ ){6})`));
    return row[1].trim().split(' ')[5];
  };
  const nrE = ['2L', '2H', '3H'].map(c => col('Current rates New York E-ZPass customers', c)), nrM = ['2L', '2H', '3H'].map(c => col('Current rates Non New York E-Zpass/Tolls By Mail customers', c));
  if (nrE.join() !== '$1.74,$3.50,$4.24' || nrM.join() !== '$3.05,$6.13,$7.42') throw Error(`New Rochelle rates ${nrE} ${nrM}`);
  const nr = {account: nrE, mail: nrM, evidence: [quote('thruway-barrier-rates', 'Current rates New York E-ZPass customers'),
    quote('thruway-toll-adjustment', 'The second system-wide approved toll rate adjustment will occur on Jan. 1, 2027.')]};
  const row = (id, r, provenance, sources, note) => ({id, account_cents: r.account.map(cents), mail_cents: r.mail.map(cents), provenance, sources, note, evidence: r.evidence});
  const mtaNote = 'Classes 1 to 3: car, two-axle truck, three-axle truck. NYCSC E-ZPass is the account rate; Mid-Tier and resident rebates are not modelled.';
  const table = (from, to, m, gm, why) => ({effective_from: from, effective_to: to, why, plazas: [
    row('pz-harbor', gm, 'mixed', ['thruway-gmmcb-rates', 'thruway-classes'], 'Thruway classes go by height: class 2 and 3 take 2H and 3H, at the peak NY E-ZPass toll (off-peak is half). Class 1 is 2L.'),
    ...['pz-millrace', 'pz-kettle', 'pz-northgate'].map(id => row(id, m.major, 'real', m.sources, mtaNote)),
    row('pz-cedar', m.cbmp, 'real', m.sources, mtaNote), row('pz-fallow', m.cbmp, 'real', m.sources, mtaNote),
    row('pz-stonebridge', m.hh, 'real', m.sources, mtaNote + ' Trucks may not use the Henry Hudson Bridge and pay the Marine Parkway rate when they do.'),
    row('pz-ridge', m.major, 'real', m.sources, mtaNote),
    row('pz-lantern', nr, 'mixed', ['thruway-barrier-rates', 'thruway-toll-adjustment', 'thruway-classes'], 'Thruway classes go by height: class 2 and 3 take 2H and 3H. Unchanged from January 1, 2024 to January 1, 2027.'),
    ...['pz-ferry', 'pz-ashford', 'pz-quarry'].map(id => row(id, m.major, 'real', m.sources, mtaNote)),
  ]});
  m2023.major.evidence.push(effective[0]); m2026.major.evidence.push(effective[1]);
  for (const [m, s] of [[m2023, ['mta-car-rates-2023', 'mta-truck-rates-2023']], [m2026, ['mta-car-rates-2026', 'mta-truck-rates-2026']]]) {
    m.sources = s;
    for (const k of ['major', 'hh', 'cbmp']) m[k].sources = s;
  }
  // Each part of a table carries its own sources.
  const fix = t => { t.plazas = t.plazas.map(p => ({...p, sources: p.sources || []})); return t; };
  return [
    fix(table('2025-01-01', '2025-12-31', m2023, g2025, 'Cuomo Bridge rates from 1/1/25; MTA rates of August 6, 2023; New Rochelle rates of January 1, 2024.')),
    fix(table('2026-01-01', '2026-01-03', m2023, g2026, 'The Cuomo Bridge rose on 1/1/26; the MTA rates rose on January 4, 2026.')),
    fix(table('2026-01-04', null, m2026, g2026, 'MTA rates effective January 4, 2026; Cuomo Bridge 1/1/26; New Rochelle unchanged.')),
  ];
}

// ---- Vehicle classes, account rules and fees ------------------------------------

function vehicleClasses() {
  return [
    {class: 1, label: 'Car: two axles, 7,000 lbs and under (cars, SUVs, pickups, vans)', provenance: 'real', sources: ['mta-car-rates-2026'],
      evidence: [quote('mta-car-rates-2026', 'Cars include two-axle passenger vehicles and trucks with MGW of 7,000 lbs and under.')]},
    {class: 2, label: 'Truck: two axles, over 7,000 lbs', provenance: 'real', sources: ['mta-truck-rates-2026', 'mta-car-rates-2026'], evidence: [quote('mta-truck-rates-2026', '2 Axle $13.49')]},
    {class: 3, label: 'Truck: three axles', provenance: 'real', sources: ['mta-truck-rates-2026'], evidence: [quote('mta-truck-rates-2026', '3 Axle $22.10')]},
  ];
}

function policy() {
  const real = (value, sources, evidence, note) => ({value, provenance: 'real', sources, evidence, ...(note ? {note} : {})});
  const syn = (value, note) => ({value, provenance: 'synthetic', sources: [], note});
  return {
    late_fee_cents: real(500, ['mta-violation-fees', 'thruway-cashless'], [quote('mta-violation-fees', 'If unpaid after 30 days of the bill date, you will owe a $5 late charge', '$5'),
      quote('thruway-cashless', 'a second Toll Bill is sent with a $5 late fee', '$5')]),
    notice_due_days: real(30, ['mta-violation-fees'], [quote('mta-violation-fees', 'If unpaid after 30 days of the bill date', '30 days')]),
    escalated_due_days: real(30, ['mta-violation-fees'], [quote('mta-violation-fees', 'If unpaid after 60 days of the initial bill date, you will owe a fee of $50 for each unpaid bridge or tunnel toll', '60 days')],
      'Day 60 of the bill is 30 days after the late fee. The $50 violation fee at that point is not charged: the approved rules send the notice to collections instead.'),
    dispute_window_days: syn(45, 'The approved rules fix 45 days. E-ZPass New York allows 180 days for a toll dispute (ezpassny-terms-2025, mta-how-to-pay); the change is listed, not made.'),
    denial_due_days: syn(14, 'No published value for the time to pay after a denied dispute.'),
    preview_minutes: syn(15, 'How long an App preview stays open; not a published rule.'),
    temporary_plate_max_days: syn(30, 'No published E-ZPass New York limit for a temporary plate on an account.'),
    topup_min_cents: syn(1000, 'No published minimum for a one-time payment into an account.'),
    topup_max_cents: syn(50000, 'No published maximum for a one-time payment into an account.'),
    replenish_min_cents: real(2500, ['ezpassny-terms-2025'], [quote('ezpassny-terms-2025', 'or a minimum of $25 whichever is greater', '$25')],
      'The replenishment amount is about one month of use, at least $25.'),
    replenish_max_cents: syn(20000, 'No published maximum replenishment amount.'),
    threshold_min_cents: syn(1000, 'E-ZPass New York sets the replenishment point by account plan and does not publish it.'),
    threshold_max_cents: syn(10000, 'E-ZPass New York sets the replenishment point by account plan and does not publish it.'),
  };
}

function holidays() {
  const t = text(source('opm-federal-holidays').raw);
  const months = {January: '01', February: '02', May: '05', June: '06', July: '07', September: '09', October: '10', November: '11', December: '12'};
  const out = [];
  for (const year of ['2025', '2026']) {
    const start = t.indexOf(`${year} Holiday Schedule Date Holiday`);
    const part = t.slice(start, t.indexOf('* This holiday', start));
    for (const m of part.matchAll(/(?:Monday|Tuesday|Wednesday|Thursday|Friday), (January|February|May|June|July|September|October|November|December) (\d{2}) (?:\*+ )?([A-Z][^*]*?)(?= (?:Monday|Tuesday|Wednesday|Thursday|Friday),|$)/g)) {
      const name = m[3].trim();
      if (name === 'Inauguration Day') continue;  // Washington, DC area only
      out.push({date: `${year}-${months[m[1]]}-${m[2]}`, name});
    }
  }
  if (out.length !== 22) throw Error(`Expected 22 federal holidays in 2025 and 2026, read ${out.length}: ${JSON.stringify(out)}`);
  return {federal: {provenance: 'real', sources: ['opm-federal-holidays'], dates: out},
    note: 'Days the people in the seeds do not commute: the federal holidays, and on top of them the employer closures listed in scripts/generate-seed.cjs (the day after Thanksgiving, December 24 and 26), which are synthetic. E-ZPass New York customer service closures were not found in a page that could be read without its site\'s scripts.'};
}

// ---- Crossings ----------------------------------------------------------------

const FACILITIES = [['21', 'pz-northgate'], ['22', 'pz-ridge'], ['23', 'pz-kettle'], ['24', 'pz-stonebridge'], ['25', 'pz-cedar'], ['26', 'pz-fallow'],
  ['27', 'pz-millrace'], ['28', 'pz-ferry'], ['29', 'pz-quarry'], ['30', 'pz-ashford']];
function crossings() {
  const daily = json('mta-crossings'), hourly = json('mta-crossings-hourly');
  const ids = FACILITIES.map(f => f[0]);
  const days = new Map();
  for (const r of daily) {
    const date = r.date.slice(0, 10), row = days.get(date) || {date, ezpass: Array(ids.length).fill(null), tolls_by_mail: Array(ids.length).fill(null)};
    const i = ids.indexOf(r.facility_id);
    if (i < 0) throw Error(`Unknown facility ${r.facility_id}`);
    if (r.payment_method === 'E-ZPass') row.ezpass[i] = Number(r.n); else if (r.payment_method === 'Tolls by Mail') row.tolls_by_mail[i] = Number(r.n);
    else throw Error(`Unknown payment method ${r.payment_method}`);
    days.set(date, row);
  }
  const dayRows = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  for (const d of dayRows) if (d.ezpass.includes(null) || d.tolls_by_mail.includes(null)) throw Error(`${d.date} misses a plaza`);
  const hours = new Map();
  for (const r of hourly) {
    const month = r.month.slice(0, 7), key = `${month}|${r.facility_id}|${r.dow}`;
    const row = hours.get(key) || {month, facility_id: r.facility_id, weekday: Number(r.dow), cars: Array(24).fill(0)};
    row.cars[Number(r.hour)] += Number(r.n);
    hours.set(key, row);
  }
  const hourRows = [...hours.values()].sort((a, b) => a.month.localeCompare(b.month) || ids.indexOf(a.facility_id) - ids.indexOf(b.facility_id) || a.weekday - b.weekday);
  const src = source('mta-crossings'), m1 = manifest.get(src.raw), m2 = manifest.get(source('mta-crossings-hourly').raw);
  return {
    source_ids: ['mta-crossings', 'mta-crossings-hourly'],
    what: 'Passenger cars (vehicle_class_category Car) counted at the ten MTA Bridges and Tunnels toll plazas. daily: one row per day; ezpass and tolls_by_mail hold one count per plaza, in the order of facilities. hourly: one row per month, plaza and weekday (0 Sunday), with the cars of each hour 0 to 23 summed over that month\'s days of that weekday. An hour h counts crossings from h:00 to h:59 local time.',
    queries: {daily: m1.url, hourly: m2.url},
    collected_at: m1.collected_at,
    facilities: FACILITIES.map(([id, plaza]) => ({facility_id: id, facility: daily.find(r => r.facility_id === id).facility, plaza_id: plaza})),
    first_day: dayRows[0].date, last_day: dayRows.at(-1).date,
    daily: dayRows, hourly: hourRows,
  };
}

// ---- Output -------------------------------------------------------------------

const rows = list => '[\n' + list.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
function build() {
  loadManifest();
  const sources = SOURCES.map(s => {
    const {m, bytes} = rawBytes(s.raw);
    return {id: s.id, title: s.title, page: s.page, ...(s.snapshot ? {wayback_snapshot: s.snapshot} : {}), url: m.url, collected_at: m.collected_at,
      raw_file: s.raw, sha256: m.sha256, bytes: bytes.length, licence: s.licence, licence_url: s.licence_url, gave: s.gave};
  });
  const catalogue = {schema: 'crossway.real-catalogue.v1',
    note: 'The public facts the authority in every seed is built from. Plaza IDs are Crossway\'s; names, roads, directions and rates are the real crossings\'. Each entry is labelled real (as published), mixed (published values fitted to Crossway\'s schema, with the reason) or synthetic (no published value, with the reason), and names its sources in fixtures/real/sources.json.',
    authority: {name: {value: 'Crossway Toll Authority', provenance: 'synthetic', note: 'The account brand, as in the approved proposal; the crossings it bills are real.'},
      rental_agencies: {provenance: 'synthetic', note: 'Businesses are not named: two fictional rental companies.'},
      plates_on_other_accounts: {provenance: 'synthetic', note: 'Plates are personal: invented.'}},
    plazas: plazas(), vehicle_classes: vehicleClasses(), rate_tables: rateTables(), policy: policy(), holidays: holidays()};
  const c = crossings();
  const crossingsText = '{\n' + Object.entries(c).map(([k, v]) => `  ${JSON.stringify(k)}: ` + (k === 'daily' || k === 'hourly' || k === 'facilities' ? rows(v) : JSON.stringify(v))).join(',\n') + '\n}\n';
  return {
    [OUT.sources]: JSON.stringify({schema: 'crossway.real-sources.v1', raw_directory: 'not committed; see scripts/extract-real.cjs', collected_by: 'plain HTTPS requests with an identifying user agent, no account, API key or sign-in; robots.txt respected; mta.info and e-zpassny.com refuse scripted requests, so their pages come from Wayback Machine snapshots', sources}, null, 2) + '\n',
    [OUT.catalogue]: JSON.stringify(catalogue, null, 2) + '\n',
    [OUT.crossings]: crossingsText,
  };
}

if (require.main === module) {
  const out = build(), check = process.argv.includes('--check');
  for (const [file, body] of Object.entries(out)) {
    JSON.parse(body);
    const target = path.join(root, file);
    if (check) {
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== body) { console.error(`${file} differs from a fresh extract.`); process.exitCode = 1; } else console.log(`${file} matches a fresh extract.`);
    } else {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, body);
      console.log(`Wrote ${file} (${body.length} bytes).`);
    }
  }
}

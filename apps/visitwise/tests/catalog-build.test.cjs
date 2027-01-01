'use strict';
// The catalogue's build: the text and plan rules of tools/catalog-*.cjs on made-up input, and the committed catalogue and
// report against those rules. With VISITWISE_RAW=<raw folder> it also rebuilds everything and compares the bytes (30 s).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const T = require('../tools/catalog-text.cjs');
const PL = require('../tools/catalog-plans.cjs');
const P = require('../tools/catalog-pool.cjs');
const {SOURCES, LEFT_OUT} = require('../tools/catalog-sources.cjs');
const {METROS} = require('../tools/metros.cjs');
const SM = require('../tools/specialty-map.cjs');

const APP = path.join(__dirname, '..'), read = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));
const index = read('data/catalog/index.json'), report = read('data/catalog-report.json'), docs = index.metros.map(m => read('data/catalog/' + m.file));
const hoursOf = new Map(SM.SPECIALTIES.map(s => [s.slug, s.hours])), planOf = new Map(PL.PLANS.map(p => [p.id, p]));
const everyone = docs.flatMap(d => d.providers.map(p => ({...p, metro: d.metro_id})));

test('names: upper case becomes usual case, and what is written mixed stays', () => {
  const cases = {'ACME HEART CENTER,LLC': 'Acme Heart Center, LLC', 'JOHN DOE MD,PA': 'John Doe MD, PA', 'DR JANE A ROE': 'Dr Jane A Roe', 'HONORHEALTH MEDICAL GROUP': 'HonorHealth Medical Group', 'MEDICAL OFFICES OF ROE AND DOE': 'Medical Offices of Roe and Doe', 'The Kids Clinic of Queens': 'The Kids Clinic of Queens', 'LA MRI CENTER': 'LA MRI Center', "ST LUKE'S AT THE VINTAGE": "St Luke's at The Vintage",
    'ADVANTAGECARE PHYSICIANS PC': 'AdvantageCare Physicians PC', 'JANE A ROE MD PLLC': 'Jane A Roe MD PLLC', 'JANE ROE MD A PROFESSIONAL CORPORATION': 'Jane Roe MD a Professional Corporation', 'DOE HEALTH, A MEDICAL GROUP': 'Doe Health, a Medical Group',
    'NGOC TO MD INC': 'Ngoc To MD Inc', 'ACME SLEEP ASSOCIATES DE LLC': 'Acme Sleep Associates DE LLC', 'CASA DE SALUD INC': 'Casa de Salud Inc', 'ACME IN-PATIENT SERVICES': 'Acme In-Patient Services', 'OFFICES OF JOHN DOE PHD': 'Offices of John Doe PhD'};
  for (const [from, to] of Object.entries(cases)) assert.equal(T.orgName(from), to);
});
test('names: a hospital\'s abbreviations are written out and the change is reported; it is not renamed', () => {
  assert.deepEqual(T.hospitalName('000000', 'MT EXAMPLE MEM HOSPITAL & HLTH CTR'), {name: 'Mount Example Memorial Hospital & Health Center', published: 'MT EXAMPLE MEM HOSPITAL & HLTH CTR', written_out: true});
  assert.equal(T.hospitalName('000000', 'EXAMPLE COMMUNITY HOSPITAL').written_out, false);
  assert.equal(T.schoolName('EXAMPLE STATE UNIV, COL OF OSTEO MED').name, 'Example State University, College of Osteopathic Medicine');
  assert.equal(T.schoolName('EXAMPLE STATE UNIV MED SCHOOL').name, 'Example State University Medical School');
});
test('names: a slip in the published file is corrected by facility number, and listed with the published name', () => {
  for (const [ccn, published, used] of [['450044', 'UT OF TEXAS  SOUTHWESTERN UNIVERSITY HOSPITAL - WILLIAM P. CLEMENTS JR.', 'UT Southwestern University Hospital - William P. Clements Jr.'], ['050740', 'CEDAR-SINAI MARINA DEL REY HOSPITAL', 'Cedars-Sinai Marina del Rey Hospital']]) {
    assert.deepEqual(T.hospitalName(ccn, published), {name: used, published: published.replace(/\s+/g, ' '), written_out: true});
    assert.ok(report.names_written_out.hospitals.some(h => h.ccn === ccn && h.used === used), used + ' is in the report');
  }
  assert.ok(everyone.every(p => !/UT of Texas|Cedar-Sinai/.test(p.hospital_affiliations.join())));
});
test('names: a surname after a hyphen keeps its inner capital', () => assert.equal(T.personName('ROE-MCDOE'), 'Roe-McDoe'));

test('addresses: what is not part of an address goes, and each change is noted', () => {
  const at = (a1, a2) => { const {street, suite, notes} = T.addressLines({a1, a2, city: 'SAN DIEGO', state: 'CA', zip: '92130'}); return [street, suite, notes.length]; };
  assert.deepEqual(at('12625 EXAMPLE BLUFF DRIVE SUITE 202, SAN DIEGO CA 92130', 'SUITE 202'), ['12625 Example Bluff Drive', 'Suite 202', 2]);
  assert.deepEqual(at('100 EXAMPLE ST STE 5', ''), ['100 Example St', 'Ste 5', 0]);
  assert.deepEqual(at('100 EXAMPLE ST', 'BLDG 3, ATTN: CREDENTIALS'), ['100 Example St', 'Bldg 3', 1]);
  assert.deepEqual(at('100 EXAMPLE ST', 'SUITE 92130'), ['100 Example St', null, 1]);
  assert.deepEqual(at('100 EXAMPLE ST # 92130', ''), ['100 Example St', null, 1]);
  assert.deepEqual(at('100 EXAMPLE ST FL', '14 EAST WING'), ['100 Example St', 'Fl 14 East Wing', 1]);
  assert.deepEqual(at('100 SAN DIEGO AVE', 'STE 1'), ['100 San Diego Ave', 'Ste 1', 0]);
});
test('primary care: every family physician, and internists without a subspecialty', () => {
  const pcp = ids => P.primaryCare(ids).includes('primary-care-doctors');
  assert.deepEqual([pcp(['family-physicians']), pcp(['family-physicians', 'sports-medicine-specialists']), pcp(['internists']), pcp(['internists', 'pediatricians']), pcp(['internists', 'emergency-medicine-physicians'])], [true, true, true, true, true]);
  assert.deepEqual([pcp(['cardiologists', 'family-physicians']), pcp(['emergency-medicine-physicians', 'internists'])], [false, false]);
  assert.deepEqual([pcp(['internists', 'cardiologists']), pcp(['cardiologists', 'internists']), pcp(['dentists']), pcp(['internists', 'primary-care-doctors', 'nephrologists'])], [false, false, false, false]);
});
test('sees children: only from a pediatric specialty or a registered pediatric taxonomy', () => {
  const sees = (slug, label, tax = []) => P.seesChildren({ids: [slug], label}, tax);
  assert.deepEqual([sees('pediatricians', 'Pediatrician'), sees('cardiologists', 'Pediatric Cardiologist'), sees('psychiatrists', 'Psychiatrist', ['2084P0800X', '2084P0804X'])], [true, true, true]);
  assert.deepEqual([sees('family-physicians', 'Family Physician', ['207Q00000X']), sees('internists', 'Geriatrician', ['207RG0300X']), sees('podiatrists', 'Podiatrist')], [null, null, null]);
});
test('second look: telehealth clinicians in the usual order, care sites by their other name, nobody already in', () => {
  const doc = (npi, telehealth) => ({npi, telehealth, gender: 'F', sp: {slug: 'psychologists'}, rows: [{zip: '10001'}]}), site = npi => ({npi, facility: true, gender: null, sp: {slug: 'urgent-care'}, rows: [{zip: '10001'}]});
  const look = P.second('nyc', {people: [doc('1', false), doc('2', true), doc('3', true)], more: [site('9')]}), of = slug => look.find(x => x.slug === slug);
  assert.deepEqual(of('psychologists').list.map(p => p.npi).sort(), ['2', '3']);
  assert.equal(of('psychologists').target, P.VIDEO_TARGET);
  assert.deepEqual([of('psychologists').counts({telehealth: true}), of('psychologists').counts({telehealth: false})], [true, false]);
  assert.deepEqual(of('urgent-care').list.map(p => p.npi), ['9']);
});

// A clinician as tools/catalog-pool.cjs gives one, and directory data with nothing in it.
const person = (over = {}) => ({npi: '1000000000', facility: false, assign: null, sp: {slug: 'family-physicians'}, rows: [{pac: '123', org: 'EXAMPLE GROUP'}], ...over});
const empty = () => ({npd: {groups: {}, sites: {}, networks: {}}, lists: {'medi-cal': new Map(), 'ny-medicaid': new Map()}, files: {'community-first': new Map(), christus: new Map(), 'emi-health': new Map()}, tiers: {}, net: new Map([['anthem-medicare-ppo-california', 'net-1']])});
const metro = id => METROS.find(m => m.id === id), taken = (p, m, d, source) => PL.networkOf(p, metro(m), d).plans.filter(x => x.source === source).map(x => x.plan_id);
test('plans: published only where a list names the clinician or the practice', () => {
  const d = empty();
  assert.deepEqual(taken(person(), 'la', d, 'published'), []);
  assert.deepEqual(taken(person({assign: 'Y'}), 'la', d, 'published'), ['original-medicare']);
  assert.deepEqual(taken(person({assign: 'M'}), 'la', d, 'published'), []);
  d.lists['medi-cal'].set('1000000000', {npi: '1000000000', langs: ['Spanish']});
  assert.deepEqual(taken(person(), 'la', d, 'published'), ['medi-cal']);
  assert.deepEqual(PL.networkOf(person(), metro('la'), d).languages, ['Spanish']);
  assert.deepEqual(taken(person(), 'houston', d, 'published'), [], 'a California list says nothing about Texas');
  d.npd.groups['123'] = {CA: ['net-1'], TX: ['net-2']};
  assert.deepEqual(taken(person(), 'la', d, 'published'), ['anthem-medicare-ppo-california', 'medi-cal']);
  d.npd.groups['123'] = {TX: ['net-1']};
  assert.deepEqual(taken(person(), 'la', d, 'published'), ['medi-cal'], 'the group\'s membership in another state does not count');
});
test('plans: "not taking new patients" only from an insurer\'s file', () => {
  const d = empty();
  assert.equal(PL.networkOf(person(), metro('houston'), d).accepting, true);
  d.files.christus.set('1000000000', {npi: '1000000000', nets: {'66252TX0010001|PREFERRED': [2027]}, langs: [], accepting: false});
  const r = PL.networkOf(person(), metro('houston'), d);
  assert.equal(r.accepting, false);
  assert.ok(r.plans.some(x => x.plan_id === 'christus-health-plan-texas-hmo' && x.source === 'published'));
});
test('plans: the synthetic draw is the practice\'s, repeats, and gives a Permanente group Kaiser only', () => {
  const d = empty(), a = taken(person(), 'nyc', d, 'synthetic');
  assert.deepEqual(taken(person({npi: '1999999999'}), 'nyc', d, 'synthetic'), a);
  assert.deepEqual(taken(person({rows: [{pac: '9', org: 'SOUTHERN CALIFORNIA PERMANENTE MEDICAL GROUP'}]}), 'la', d, 'synthetic'), ['kaiser-permanente-california']);
  let n = 0;
  for (let i = 0; i < 2000; i++) n += taken(person({rows: [{pac: 'p' + i, org: 'X'}]}), 'nyc', d, 'synthetic').includes('aetna-ppo');
  const want = 2000 * planOf.get('aetna-ppo').from.share * (1 - PL.SELF_PAY.primary);
  assert.ok(Math.abs(n - want) < 90, n + ' of 2000 practices, about ' + want + ' expected');
});

test('catalogue: every plan entry follows the plan table', () => {
  for (const p of everyone) for (const a of p.accepted_plans) {
    const x = planOf.get(a.plan_id), where = p.id + ' ' + a.plan_id;
    if (p.source === 'zocdoc') continue;
    assert.ok(x, where);
    assert.equal(a.source, x.from.share || x.from.group ? 'synthetic' : 'published', where);
    assert.ok(!x.metros || x.metros.includes(p.metro), where + ' in ' + p.metro);
    if (a.source === 'synthetic' && x.kind !== 'medical') assert.equal(hoursOf.get(p.primary_specialty_id), x.kind === 'dental' ? 'dental' : 'eye', where);
    if (a.source === 'synthetic' && x.kind === 'medical' && hoursOf.get(p.primary_specialty_id) === 'dental') assert.equal(p.primary_specialty_id, 'oral-surgeons', where);
  }
  for (const p of index.plans) assert.equal(p.kind || 'medical', planOf.get(p.id).kind, p.id);
});
test('catalogue: open-data clinicians carry nothing the sources do not have', () => {
  for (const p of everyone) if (p.source !== 'zocdoc') {
    assert.deepEqual([p.bio, p.photo, p.review_summary, p.listed_since], [null, null, null, null], p.id);
    if (p.languages.length) assert.ok(p.accepted_plans.some(a => a.plan_id === 'medi-cal') && p.languages.length <= 5, p.id);
    if (p.source === 'nppes') assert.deepEqual([p.telehealth, p.medical_school, p.grad_year, p.medicare_assignment, p.hospital_affiliations.length], [false, null, null, null, 0], p.id);
  }
});
test('catalogue: video visits with therapists, psychologists, psychiatrists and primary care doctors in every city', () => {
  for (const [metro, by] of Object.entries(report.video.cities)) for (const [s, [eligible, shipped]] of Object.entries(by)) {
    const people = everyone.filter(p => p.metro === metro && p.telehealth && (s === 'primary-care-doctors' ? p.specialty_ids.includes(s) : p.primary_specialty_id === s));
    assert.equal(people.length, shipped, metro + ' ' + s);
    if (eligible > 6) assert.ok(shipped >= 5, metro + ' has ' + shipped + ' of ' + eligible + ' ' + s);
  }
});
test('catalogue: primary care and "sees children" follow the record', () => {
  const pediatric = /^(Pediatric|Child|Adolescent|Developmental) |Pediatrician/;
  for (const p of everyone) {
    assert.deepEqual(P.primaryCare(p.specialty_ids).includes('primary-care-doctors'), p.specialty_ids.includes('primary-care-doctors'), p.id);
    assert.ok(p.sees_children === true || p.sees_children === null, p.id);
    if (p.specialty_ids.includes('pediatricians') || pediatric.test(p.specialty_label)) assert.equal(p.sees_children, true, p.id);
    if (/geriatr|geronto/i.test(p.specialty_label)) assert.equal(p.sees_children, null, p.id);
  }
  for (const r of read('data/visit-reasons.json').reasons) if (/\b(child|childhood|newborn|infant|adolescent|school|baby)\b/i.test(r.label)) assert.ok(!r.specialty_ids.includes('primary-care-doctors') && !r.specialty_ids.includes('internists'), r.id);
});
test('catalogue: no address is printed twice or carries a mail-routing line', () => {
  for (const d of docs) for (const l of d.locations) {
    const both = l.street + ' ' + (l.suite || '');
    assert.doesNotMatch(both, /\battn\b|\bc\/o\b|mail ?stop/i, l.id);
    assert.ok(!l.street.includes(l.zip) && !(l.suite || '').includes(l.zip), l.id + ' ' + both);
    if (l.suite) assert.ok(!l.street.toLowerCase().endsWith(' ' + l.suite.toLowerCase()), l.id + ' ' + both);
  }
});
test('catalogue: urgent care in every city', () => {
  for (const d of docs) assert.ok(d.providers.filter(p => p.specialty_ids.includes('urgent-care')).length >= 3, d.metro_id);
});
test('catalogue: at least 300 clinicians in each city, women and men, and no home addresses', () => {
  for (const d of docs) {
    const people = d.providers.filter(p => p.gender);
    assert.ok(d.providers.length >= 300, d.metro_id);
    for (const g of ['female', 'male']) assert.ok(people.filter(p => p.gender === g).length > people.length * 0.4, d.metro_id + ' ' + g);
    for (const l of d.locations) if (l.coord_source === 'census-geocoder') assert.doesNotMatch(l.street + ' ' + (l.suite || ''), /\b(apt|apartment|p\.? ?o\.? box)\b/i, l.id);
  }
});
test('report: its counts are the catalogue\'s', () => {
  assert.equal(report.totals.providers, everyone.length);
  for (const [i, c] of report.cities.entries()) {
    const d = docs[i], n = f => d.providers.filter(f).length;
    assert.equal(c.metro_id, d.metro_id);
    assert.equal(c.shipped.providers, d.providers.length);
    assert.equal(c.insurance.with_a_published_plan, n(p => p.accepted_plans.some(a => a.source === 'published')));
    assert.equal(c.insurance.with_no_plan, n(p => !p.accepted_plans.length));
    assert.equal(c.with_languages, n(p => p.languages.length));
    assert.equal(c.not_taking_new_patients, n(p => !p.accepting_new.at(-1).accepting));
    assert.equal(Object.values(c.shipped.by_source).reduce((a, b) => a + b), d.providers.length);
  }
  for (const s of report.specialties.list) for (const d of docs) assert.equal(s.cities[d.metro_id][4], d.providers.filter(p => p.specialty_ids.includes(s.id)).length, s.id + ' ' + d.metro_id);
});
test('report: every source has an address, a date and its terms; no source is both used and left out', () => {
  for (const s of report.sources) assert.ok(/^https:\/\//.test(s.url) && s.date && s.terms && s.used_for, s.id);
  for (const s of report.sources_left_out) assert.ok(/^https:\/\//.test(s.url) && s.reason, s.id);
  const used = new Set(SOURCES.map(s => s.id));
  assert.deepEqual(LEFT_OUT.filter(s => used.has(s.id)), []);
  assert.deepEqual(Object.keys(require('../tools/catalog-networks.cjs').FILES).sort(), ['christus', 'community-first', 'emi-health']);
});

const miles = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180)) * 69.05;
test('places: the neighborhoods and towns people type are there, in the right city, on the right spot', () => {
  const {places} = read('data/places.json'), zips = new Map(read('data/zcta.json').zctas.map(z => [z.zip, z]));
  const find = (metro, name) => places.find(p => p.metro_id === metro && (p.name === name || p.aka.includes(name)));
  const spots = [['nyc', 'Park Slope', 40.671, -73.98], ['nyc', 'Harlem', 40.811, -73.946], ['nyc', 'Upper West Side', 40.787, -73.975], ['nyc', 'Upper East Side', 40.773, -73.957], ['nyc', 'Astoria', 40.768, -73.924], ['la', 'Silver Lake', 34.087, -118.27], ['la', 'Santa Monica', 34.019, -118.491],
    ['la', 'Beverly Hills', 34.073, -118.4], ['la', 'Venice', 33.99, -118.46], ['phoenix', 'Ahwatukee', 33.34, -111.98], ['phoenix', 'Arcadia', 33.495, -111.98], ['la', 'Arcadia', 34.14, -118.035], ['phoenix', 'Tempe', 33.425, -111.94], ['dallas', 'Deep Ellum', 32.784, -96.783], ['chicago', 'The Loop', 41.882, -87.63]];
  for (const [metro, name, lat, lng] of spots) { const p = find(metro, name); assert.ok(p, metro + ' ' + name); assert.ok(miles(p, {lat, lng}) < 2.5, name + ' is ' + miles(p, {lat, lng}).toFixed(1) + ' miles off'); }
  for (const p of places) {
    assert.ok(['city', 'borough', 'neighborhood'].includes(p.kind) && Array.isArray(p.aka), p.name);
    if (!p.outside) assert.equal(zips.get(p.zip).metro_id, p.metro_id, p.name + ' ' + p.zip);
  }
  assert.ok(new Set(places.filter(p => p.name === 'Glendale').map(p => p.metro_id)).size >= 2, 'a name of several cities is kept for each');
});
test('places: the towns around each city are there too, marked as outside', () => {
  const {places} = read('data/places.json'), zips = read('data/zcta.json').zctas, outside = places.filter(p => p.outside), key = p => p.metro_id + '|' + p.name;
  for (const [metro, state, ...names] of [['dallas', 'TX', 'Plano', 'Frisco', 'Fort Worth', 'Arlington'], ['philadelphia', 'NJ', 'Camden', 'Cherry Hill'], ['philadelphia', 'DE', 'Wilmington'], ['nyc', 'NJ', 'Jersey City', 'Hoboken', 'Newark'], ['nyc', 'NY', 'Yonkers'], ['nyc', 'CT', 'Greenwich'], ['san-jose', 'CA', 'Fremont', 'San Francisco'],
    ['san-antonio', 'TX', 'New Braunfels'], ['houston', 'TX', 'Sugar Land', 'The Woodlands'], ['chicago', 'IL', 'Naperville'], ['la', 'CA', 'Anaheim'], ['phoenix', 'AZ', 'Casa Grande'], ['san-diego', 'CA', 'Temecula']]) for (const n of names) assert.ok(outside.find(p => p.metro_id === metro && p.state === state && p.name === n), metro + ' ' + n);
  const covered = new Set(places.filter(p => !p.outside).flatMap(p => [p.name, ...p.aka].map(name => key({...p, name}))));
  for (const p of outside) {
    assert.ok(p.kind === 'city' && p.zip === null && p.within === null && /^[A-Z]{2}$/.test(p.state), p.name);
    assert.ok(!covered.has(key(p)), key(p) + ' is covered');
    const from = id => Math.min(...zips.filter(z => !id || z.metro_id === id).map(z => miles(p, z))), own = from(p.metro_id);
    assert.ok(own < 50.5 && own < from() + 0.3, key(p) + ' ' + own.toFixed(1) + ' miles');
  }
  assert.ok(places.filter(p => !p.outside).every(p => p.outside === undefined), 'a covered place has no such field');
});
const geoOf = id => { const src = fs.readFileSync(path.join(APP, 'gui', 'src', 'geo', id + '.js'), 'utf8'); return new Function('return ' + src.slice(src.indexOf('export default') + 14).replace(/;\s*$/, ''))(); };
test('maps: roads, water and town names go on across county and state lines, as far as a results map reaches', () => {
  const {clipLine, pointInRings} = require('../tools/build-geo.cjs');
  for (const d of docs) {
    const geo = geoOf(d.metro_id), lat = d.locations.map(l => l.lat), lng = d.locations.map(l => l.lng), b = [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)], c = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), [w, h] = [260, 750];
    // The panel beside the results with an office at each end of the city, in strips from south to north (some, in the desert north of Phoenix, have one road).
    const k = Math.max((b[2] - b[0]) * c * 1.1 / (w - 100), (b[3] - b[1]) * 1.1 / (h - 138)), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, n = 10, land = geo.layers.land.map(l => l.rings);
    for (let i = 0; i < n; i++) {
      const strip = [x - w / 2 * k / c, y + h * k * (i / n - 0.5), x + w / 2 * k / c, y + h * k * ((i + 1) / n - 0.5)], at = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95].filter(t => land.some(rings => pointInRings([strip[0] + t * (strip[2] - strip[0]), (strip[1] + strip[3]) / 2], rings)));
      if (at.length >= 4) assert.ok(geo.layers.roads.filter(r => r.lines.some(l => clipLine(l, strip).length)).length >= 1, d.metro_id + ': no road between ' + strip[1].toFixed(2) + ' and ' + strip[3].toFixed(2));
    }
    const beyond = ([a, o]) => a < geo.detail[0] - 0.05 || a > geo.detail[2] + 0.05 || o < geo.detail[1] - 0.05 || o > geo.detail[3] + 0.05;
    for (const kind of ['interstate', 'us', 'state']) assert.ok(geo.layers.roads.some(r => r.kind === kind && r.lines.some(l => l.some(beyond))), d.metro_id + ' ' + kind);
    assert.ok(geo.layers.water.some(w => w.rings.some(r => r.every(beyond))) && geo.layers.places.filter(p => beyond([p.lng, p.lat])).length > 15, d.metro_id);
    for (const r of geo.layers.roads) for (const l of r.lines) assert.ok(l.length > 1 && l.every(p => p.every(Number.isFinite)), d.metro_id + ' ' + r.ref);
  }
  const has = (id, ...names) => { const p = new Set(geoOf(id).layers.places.map(x => x.name)); for (const n of names) assert.ok(p.has(n), id + ' ' + n); };
  has('philadelphia', 'Camden', 'Cherry Hill', 'Trenton', 'Wilmington'); has('phoenix', 'Mesa', 'Gilbert', 'Casa Grande'); has('san-jose', 'Fremont', 'San Francisco'); has('san-diego', 'Tijuana'); has('dallas', 'Plano', 'Fort Worth', 'Arlington'); has('nyc', 'Newark', 'Yonkers', 'Stamford');
});
test('maps: the ground covers the first view of a narrow, tall panel with pins at the city\'s farthest offices', async () => {
  for (const d of docs) {
    const geo = geoOf(d.metro_id);
    const lat = d.locations.map(l => l.lat), lng = d.locations.map(l => l.lng), b = [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)], c = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180);
    // gui/src/map.js fitTo: the pins' extent plus a tenth, in what the controls leave of the panel, at least 30% of it.
    for (const [w, h] of [[260, 750], [260, 1300], [420, 1000], [900, 700], [1900, 1000]]) {
      const iw = Math.max(w - 100 - 2 * 44, w * 0.3), ih = Math.max(h - 138, h * 0.3), k = Math.max((b[2] - b[0]) * c * 1.1 / iw, (b[3] - b[1]) * 1.1 / ih), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
      assert.ok(x - w * k / c > geo.bbox[0] && x + w * k / c < geo.bbox[2] && y - h * k * 0.6 > geo.bbox[1] && y + h * k * 0.6 < geo.bbox[3], d.metro_id + ' ' + w + ' x ' + h);
    }
    assert.ok(geo.detail[0] > geo.bbox[0] && geo.detail[3] < geo.bbox[3], d.metro_id);
    for (const l of d.locations) assert.ok(l.lng > geo.detail[0] && l.lng < geo.detail[2] && l.lat > geo.detail[1] && l.lat < geo.detail[3], l.id + ' is outside the detailed frame');
  }
});

test('build: a fresh build gives the committed files', {skip: process.env.VISITWISE_RAW ? false : 'set VISITWISE_RAW to the raw folder'}, () => {
  const out = execFileSync(process.execPath, [path.join(APP, 'tools', 'build-catalog.cjs'), '--raw', process.env.VISITWISE_RAW, '--check'], {encoding: 'utf8', maxBuffer: 1 << 24});
  assert.match(out, /files are what a fresh build gives/);
});

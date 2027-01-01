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

test('build: a fresh build gives the committed files', {skip: process.env.VISITWISE_RAW ? false : 'set VISITWISE_RAW to the raw folder'}, () => {
  const out = execFileSync(process.execPath, [path.join(APP, 'tools', 'build-catalog.cjs'), '--raw', process.env.VISITWISE_RAW, '--check'], {encoding: 'utf8', maxBuffer: 1 << 24});
  assert.match(out, /files are what a fresh build gives/);
});

'use strict';
// The browse pages (clinicians, practices, hospitals, insurers, specialties, conditions, procedures, treatments) and the
// search box's suggestions, for the home city and any other.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, refuses} = require('./util.cjs');
const path = require('node:path');
const {root} = require('../harness.cjs');
const {readCatalog} = require('../catalog-check.cjs');
const {kindOf} = require('../../src/reasons.cjs');

test('directory: clinicians A to Z by last name, by letter, city, specialty and words, thirty a page', () => {
  const f = fixture(), out = f.call(T('providers.list'));
  assert.equal(out.total, 8);
  const last = out.providers.map(p => p.display_name.split(' ').pop());
  assert.deepEqual(last, [...last].sort((a, b) => a.localeCompare(b)));
  assert.equal(out.letters.reduce((n, l) => n + l.count, 0), 8);
  for (const {letter, count} of out.letters) assert.equal(f.call(T('providers.list'), {letter}).total, count, letter);
  assert.deepEqual(f.call(T('providers.list'), {city: 'Long Beach'}).providers.map(p => p.city), ['Long Beach', ...[]].slice(0, f.call(T('providers.list'), {city: 'Long Beach'}).total));
  assert.equal(f.call(T('providers.list'), {specialty_id: 'pediatricians'}).total, 3);
  assert.deepEqual(f.call(T('providers.list'), {query: 'tsa'}).providers.map(p => p.id), ['prv-003']);
  assert.deepEqual(f.call(T('providers.list'), {metro: 'phoenix'}).providers.map(p => [p.display_name, p.state]), [['Dr. Leopoldo Askgaard', 'AZ'], ['Dr. Marisabel Thornquist', 'AZ']]);
  assert.deepEqual([f.call(T('providers.list'), {page: 2}).providers, f.call(T('providers.list'), {page: 2}).page_count], [[], 1]);
  const big = fixture({packaged: true}), pages = big.call(T('providers.list')), second = big.call(T('providers.list'), {page: 2});
  assert.deepEqual([pages.providers.length, second.providers.length, pages.page_count], [30, 30, Math.ceil(pages.total / 30)]);
  assert.ok(!pages.providers.some(p => second.providers.some(q => q.id === p.id)));
  refuses(f, () => f.call(T('providers.list'), {metro: 'boston'}), 'not_found');
});

test('directory: practices, hospitals and insurers with counts that searches agree with', () => {
  const f = fixture(), practices = f.call(T('practices.list'));
  assert.deepEqual(practices.practices.map(p => [p.name, p.provider_count]), [['Brightwater Dermatology', 2], ['Cedarline Family Medicine', 4], ['Juniper Kids Pediatrics', 2]]);
  assert.deepEqual(practices.practices[0].cities.sort(), ['Long Beach', 'Los Angeles']);
  assert.equal(f.call(T('practices.get'), {practice_id: practices.practices[0].id}).metro.id, 'la');
  const hospitals = f.call(T('hospitals.list')).hospitals;
  assert.deepEqual(hospitals.map(h => [h.name, h.provider_count]), [['Harbor Test Hospital', 2], ['St. Example Medical Center (Long Beach)', 1]]);
  for (const h of hospitals) {
    const one = f.call(T('hospitals.get'), {hospital_id: h.id});
    assert.deepEqual([one.hospital.name, one.provider_count, one.providers.length], [h.name, h.provider_count, h.provider_count]);
    assert.equal(f.call(T('search'), {metro: 'la', hospital_id: h.id, include_later: true}).total, h.provider_count);
  }
  assert.deepEqual(f.call(T('hospitals.get'), {hospital_id: 'hosp-st-example-medical-center-harlem'}).metro.id, 'nyc', 'found in its own city');
  refuses(f, () => f.call(T('hospitals.get'), {hospital_id: 'hosp-st-example-medical-center-harlem', metro: 'la'}), 'not_found');
  refuses(f, () => f.call(T('hospitals.get'), {hospital_id: 'hosp-none'}), 'not_found');
  const insurers = f.call(T('insurers.list')).carriers;
  assert.deepEqual(insurers.map(c => c.name), ['BrightSmile Dental', 'CobaltCare', 'Harborline Health', 'Sunmesa Health']);
  const sunmesa = f.call(T('insurers.get'), {carrier_id: 'sunmesa'});
  assert.deepEqual([sunmesa.plans.length, sunmesa.provider_count], [insurers[3].plan_count, insurers[3].provider_count]);
  assert.deepEqual(f.call(T('insurers.get'), {carrier_id: 'sunmesa', metro: 'nyc'}).provider_count, 0);
  assert.deepEqual(f.call(T('plans.list'), {carrier_id: 'cobaltcare'}).plans.map(p => p.id), ['cobaltcare-ppo-silver', 'cobaltcare-hmo-gold']);
  assert.deepEqual(f.call(T('plans.list'), {query: 'dental'}), {...f.call(T('plans.list'), {query: 'dental'}), carriers: [{id: 'brightsmile', name: 'BrightSmile Dental', mark: {initials: 'BD', shape: 'square', hue: 190}, provider_count: null}]});
});

test('directory: conditions, procedures and treatments cover every visit reason once; specialties count by city', () => {
  const f = fixture(), all = f.call(T('visit_reasons.list')).visit_reasons, kinds = ['condition', 'procedure', 'treatment'].map(kind => f.call(T('visit_reasons.list'), {kind}).visit_reasons);
  assert.equal(kinds.reduce((n, k) => n + k.length, 0), all.length);
  assert.ok(kinds.every(k => k.length > 5));
  const kind = label => all.find(r => r.label === label)?.kind;
  assert.deepEqual(['Asthma', 'Back Pain', 'Annual Physical', 'Flu shot', 'Pap smear', 'Couples therapy', 'Birth control', 'Physical therapy evaluation', 'Feeling sick (cold, flu or fever)'].map(kind),
    ['condition', 'condition', 'procedure', 'procedure', 'procedure', 'treatment', 'treatment', 'procedure', 'condition']);
  assert.equal(kindOf({label: 'Asthma', kind: 'treatment'}), 'treatment', 'a kind in the data wins');
  assert.deepEqual(f.call(T('visit_reasons.list'), {query: 'full-body sk'}).visit_reasons.map(r => r.id), ['skin-check']);
  const one = f.call(T('visit_reasons.get'), {visit_reason_id: 'skin-check'});
  assert.deepEqual([one.provider_count, one.specialties.find(s => s.id === 'dermatologists').count], [2, 2]);
  assert.equal(all.find(r => r.id === 'skin-check').provider_count, 2);
  assert.deepEqual(['la', 'nyc'].map(metro => f.call(T('specialties.list'), {metro}).specialties.find(s => s.id === 'pediatricians').provider_count), [3, 1]);
  assert.deepEqual(f.call(T('specialties.get'), {specialty_id: 'pediatricians', metro: 'nyc'}).by_city.map(c => [c.city, c.count]), [['Brooklyn', 1], ['New York', 1]]);
  refuses(f, () => f.call(T('visit_reasons.get'), {visit_reason_id: 'none'}), 'not_found');
});

test('search box: words match the start of names, whole-name starts and common specialties first, at most five of each', () => {
  const f = fixture(), s = (query, metro) => f.call(T('search.suggest'), {query, ...(metro ? {metro} : {})});
  assert.deepEqual(s('pedia').specialties[0], {id: 'pediatricians', label: 'Pediatrician'});
  const offered = new Set(f.call(T('visit_reasons.list')).visit_reasons.filter(r => r.provider_count).map(r => r.id));
  assert.ok(s('ch').visit_reasons.length && ['ch', 'ped', 'a'].every(q => s(q).visit_reasons.length <= 5 && s(q).visit_reasons.every(r => offered.has(r.id))), 'only reasons somebody here sees patients for');
  assert.ok(s('ped').practices.some(p => p.name === 'Juniper Kids Pediatrics'));
  assert.deepEqual(s('wenqi').providers.map(p => p.id), ['prv-003']);
  assert.deepEqual([s('odalys').providers.length, s('odalys', 'nyc').providers.length], [0, 1], 'one city at a time');
  assert.deepEqual(s('harbor').hospitals.map(h => h.name), ['Harbor Test Hospital']);
  assert.deepEqual(s('cobalt').carriers.map(c => c.id), ['cobaltcare']);
  assert.deepEqual(Object.values(s('zzzz')).filter(Array.isArray).flat(), []);
  assert.deepEqual(Object.values(s('  - ')).filter(Array.isArray).flat(), []);
});

test('practices: a large practice shows its first 30 clinicians and how many it has; providers.list pages through all of them', () => {
  const f = fixture({packaged: true}), size = new Map(), files = readCatalog(path.join(root, 'data', 'catalog')).metros;
  for (const [metro, file] of Object.entries(files)) for (const p of file.providers) { const k = p.practice_id; size.set(k, {metro, ids: [...(size.get(k)?.ids || []), p.id]}); }
  const [practiceId, {metro, ids}] = [...size].filter(([, x]) => x.metro !== 'la').sort((a, b) => b[1].ids.length - a[1].ids.length)[0];
  assert.ok(ids.length > 30, 'the package has a practice of more than 30');
  const practice = f.call(T('practices.get'), {practice_id: practiceId});
  assert.deepEqual([practice.provider_count, practice.providers.length, practice.metro.id], [ids.length, 30, metro]);
  const listed = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const r = f.call(T('providers.list'), {practice_id: practiceId, page});
    assert.deepEqual([r.metro.id, r.total], [metro, ids.length], 'in the practice\'s own city, although the account is at home elsewhere');
    pages = r.page_count; listed.push(...r.providers.map(p => p.id));
  }
  assert.deepEqual([...listed].sort(), [...ids].sort());
  assert.equal(f.call(T('providers.list'), {practice_id: practiceId, metro: 'la'}).total, 0, 'a named city wins');
  refuses(f, () => f.call(T('providers.list'), {practice_id: 'prac-none'}), 'not_found');
});

test('practices: each clinician of a practice comes with the score and the count that the profile has', () => {
  const f = fixture({packaged: true}), rated = readCatalog(path.join(root, 'data', 'catalog')).metros.la.providers.filter(p => p.review_summary && p.review_summary.count > 0);
  assert.ok(rated.length >= 20, rated.length + ' rated clinicians');
  for (const p of rated) {
    const row = f.call(T('practices.get'), {practice_id: p.practice_id}).providers.find(x => x.id === p.id), listed = f.call(T('providers.list'), {practice_id: p.practice_id}).providers.find(x => x.id === p.id);
    assert.deepEqual([row.rating, row.review_count], [p.review_summary.overall, p.review_summary.count], p.display_name);
    assert.deepEqual(row, listed, 'the same record in both lists');
  }
});

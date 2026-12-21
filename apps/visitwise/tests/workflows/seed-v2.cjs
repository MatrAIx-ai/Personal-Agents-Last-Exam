'use strict';
// Seed shape v2 (plans/visitwise-v2-data-shape.md) on the minimal fixture, which is a v2 seed with synthetic records.
// published() adds what only Zocdoc-derived seeds carry: published review totals, undated plan and new-patient records,
// null names and phones, photos, the profile facts, a review shown without a date and a discovery-only provider without
// listed visit reasons.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, MIA, HUI, INTAKE, holdAndBook, openSlot, refuses} = require('./util.cjs');
const {compile} = require('../schema-validator.cjs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');
const eligibility = require('../../src/eligibility.cjs');

const root = path.resolve(__dirname, '..', '..');
const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));
const binding = require('../../fixtures/binding.json');
const ctx = {app_id: 'visitwise', role: 'infra', virtual_now: '2026-12-19T09:00:00-08:00', binding};

const PUBLISHED = {'prv-001': {count: 342, overall: 4.72, bedside: 4.77, wait: 4.71}, 'prv-004': {count: 15, overall: 4.6, bedside: null, wait: null}};

function published() {
  const d = structuredClone(require('../../fixtures/minimal.json'));
  d.metro.cities = ['Culver City', 'Los Angeles', 'Santa Monica'];
  d.practices.forEach((pr, i) => Object.assign(pr, {cms_group_name: pr.name.toUpperCase(), org_pac_id: String(1000000000 + i)}));
  d.practices[2].phone = null;
  d.locations.forEach((l, i) => { l.coord_source = i % 2 ? 'census-geocoder' : 'zocdoc'; });
  d.locations[0].phone = '(310) 828-4200';
  d.providers.forEach((p, i) => {
    Object.assign(p, {
      zocdoc_slug: p.id + '-' + (10000 + i), npi: i === 6 ? null : String(1500000000 + i), bio: null,
      photo: i === 0 ? {src: '/photos/z10000.webp', width: 160, height: 160, bytes: 3314, sha256: 'ab'.repeat(32)} : null,
      popular_visit_reason_ids: p.visit_reason_ids.slice(0, 1), highlights: i === 0 ? ['Patients often return', 'Excellent wait time'] : [],
      board_certifications: i === 0 ? ['American Board of Pediatrics'] : [], education: i === 0 ? ['UCLA, Medical School'] : [],
      listed_since: i === 1 ? null : '2025-02-16',
      accepting_new: [{from: null, accepting: p.accepting_new[0].accepting}, ...p.accepting_new.slice(1)],
      accepted_plans: p.accepted_plans.filter(a => a.to === null).map(a => ({plan_id: a.plan_id, from: null, to: null})),
      review_summary: PUBLISHED[p.id] ? {...PUBLISHED[p.id]} : p.review_summary.count ? {...p.review_summary, count: p.review_summary.count + 5} : p.review_summary
    });
    if (i === 3) p.specialty_label = 'Family Nurse Practitioner';
  });
  d.providers[2].gender = null;
  // A provider seen only on a results page: no listed reasons, no reviews, one plan.
  const disc = d.providers.find(p => p.id === 'prv-008');
  Object.assign(disc, {discovery_only: true, visit_reason_ids: [], popular_visit_reason_ids: [], npi: null, languages: [],
    review_summary: {count: 0, overall: null, bedside: null, wait: null}, accepted_plans: [{plan_id: 'cobaltcare-ppo-silver', from: null, to: null}]});
  d.reviews = d.reviews.filter(r => r.provider_id !== 'prv-008');
  for (const r of d.reviews) r.ratings = {overall: r.ratings.overall, bedside: null, wait: null};
  // A review the page shows as "More than 1 year ago", placed first on the page.
  d.reviews.unshift({id: 'rev-0000', provider_id: 'prv-001', author_label: 'Initials hidden', verified: false, submitted_at: null,
    date_label: 'More than 1 year ago', ratings: {overall: 5, bedside: null, wait: null}, text: 'Kind with our toddler.'});
  return d;
}
const valid = d => { assert.ok(seedValid(d), 'seed schema'); plugin.validateSeed(ctx, d); return true; };

test('seed v2: the minimal fixture is a v2 seed; the published fields validate and keep search, profiles and booking working', () => {
  assert.equal(require('../../fixtures/minimal.json').schema, 'visitwise.seed.v2');
  valid(structuredClone(require('../../fixtures/minimal.json')));
  const d = published();
  valid(d);
  const f = fixture({seed: d});
  const all = f.call(T('search'), {radius_miles: 50});
  assert.ok(all.total >= 7);
  const p = f.call(T('providers.get'), {provider_id: 'prv-001'});
  assert.deepEqual(p.provider.photo, d.providers[0].photo, 'the photo as the seed records it (src, size, bytes, sha256)');
  assert.deepEqual([p.provider.npi, p.provider.credentials, p.provider.bio, p.provider.listed_since, p.provider.discovery_only],
    ['1500000000', ['MD'], null, '2025-02-16', false]);
  assert.deepEqual(p.provider.highlights, ['Patients often return', 'Excellent wait time']);
  assert.deepEqual([p.provider.board_certifications, p.provider.education], [['American Board of Pediatrics'], ['UCLA, Medical School']]);
  assert.deepEqual(p.popular_visit_reasons.map(r => r.id), [d.providers[0].visit_reason_ids[0]]);
  assert.equal(p.practice.cms_group_name, d.practices.find(x => x.id === p.practice.id).cms_group_name);
  assert.ok(p.locations.every(l => l.name && ['zocdoc', 'census-geocoder'].includes(l.coord_source)));
  // Undated records are in effect: plans are active today and new patients are accepted.
  assert.ok(p.accepted_plans.length && p.accepted_plans.every(a => a.from === null && a.to === null && a.active_today));
  assert.deepEqual([p.provider.accepting_new_today, p.provider.accepting_new[0]], [true, {from: null, accepting: true}]);
  // Published totals, not stored + summarized: 342 reviews at 4.72 although three are stored.
  assert.deepEqual(p.review_summary, {count: 342, overall: 4.72, bedside: 4.77, wait: 4.71});
  assert.deepEqual([p.provider.rating, p.provider.review_count], [4.72, 342]);
  const reviews = f.call(T('reviews.list'), {provider_id: 'prv-001'});
  assert.deepEqual([reviews.total, reviews.summary.count], [4, 342]);
  for (const r of reviews.reviews) {
    assert.ok(r.submitted_at === null || /^\d{4}-\d{2}-\d{2}$/.test(r.submitted_at));
    assert.ok(!('visit_month' in r));
    assert.deepEqual([r.ratings.bedside, r.ratings.wait, typeof r.verified], [null, null, 'boolean']);
  }
  // Newest first; the undated review (first on the page) comes after every dated one.
  const dates = reviews.reviews.map(r => r.submitted_at);
  assert.deepEqual(dates.slice(0, 3), [...dates.slice(0, 3)].sort().reverse());
  assert.deepEqual([dates[3], reviews.reviews[3].date_label], [null, 'More than 1 year ago']);
  const highest = f.call(T('reviews.list'), {provider_id: 'prv-001', sort: 'highest'}).reviews;
  assert.equal(highest.filter(r => r.ratings.overall === 5).at(-1).id, 'rev-0000', 'among the 5-star reviews, the undated one last');
  // Bedside and wait may be unpublished.
  assert.deepEqual(f.call(T('providers.get'), {provider_id: 'prv-004'}).review_summary, {count: 15, overall: 4.6, bedside: null, wait: null});
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-004'}).provider.specialty_label, 'Family Nurse Practitioner');
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-005'}).provider.specialty_label, 'Family Physician', 'the specialty label by default');
  // A null gender is shown as null and never matches a gender filter; a null phone reads null.
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-003'}).provider.gender, null);
  for (const gender of ['female', 'male']) assert.ok(!f.call(T('search'), {radius_miles: 50, gender}).results.some(r => r.provider.id === 'prv-003'));
  assert.equal(f.call(T('practices.get'), {practice_id: 'prac-003'}).practice.phone, null);
  // Booking with an undated plan record.
  const {booked} = holdAndBook(f, openSlot(f, 'prv-003', '2026-12-21').slot_id,
    {patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: INTAKE.cfmChild});
  assert.equal(booked.appointment.status, 'booked');
  assert.equal(f.call(T('specialties.list')).specialties.every(s => 'icon' in s), true);
});

test('seed v2: a discovery-only provider offers its specialties\' visit reasons and can be found and booked', () => {
  const f = fixture({seed: published()});
  const p = f.call(T('providers.get'), {provider_id: 'prv-008'});
  assert.equal(p.provider.discovery_only, true);
  const derm = f.call(T('specialties.get'), {specialty_id: 'dermatologists'}).visit_reasons.map(r => r.id);
  assert.deepEqual(p.visit_reasons.map(r => r.id).sort(), [...derm].sort(), 'the dermatology reasons of the package');
  assert.deepEqual([p.review_summary.count, p.provider.rating, p.languages], [0, null, []]);
  const found = f.call(T('search'), {radius_miles: 50, visit_reason_id: 'skin-check'}).results.map(r => r.provider.id);
  assert.ok(found.includes('prv-008'));
  const slot = f.call(T('search'), {radius_miles: 50, specialty_id: 'dermatologists', include_later: true}).results
    .find(r => r.provider.id === 'prv-008').next_available;
  const {booked} = holdAndBook(f, slot.slot_id, {patient_id: 'pat-001', visit_reason_id: 'skin-check', intake_answers: INTAKE.bd});
  assert.equal(booked.appointment.visit_reason.id, 'skin-check');
});

test('seed v2: validation keeps the null-date and published-summary rules', () => {
  const bad = (change, pattern) => {
    const d = published();
    change(d);
    assert.throws(() => { if (!seedValid(d)) throw Object.assign(new Error('schema'), {code: 'invalid_seed'}); plugin.validateSeed(ctx, d); },
      e => e.code === 'invalid_seed' && (e.message === 'schema' || pattern.test(e.message)), String(change));
  };
  bad(d => { d.providers[1].accepting_new.push({from: null, accepting: true}); }, /ascend/);     // null from only first
  bad(d => { d.providers[0].review_summary.overall = null; }, /review_summary/);                // a count needs an overall
  bad(d => { d.providers[5].review_summary = {count: 0, overall: 4, bedside: null, wait: null}; }, /review_summary/);
  bad(d => { d.providers[0].popular_visit_reason_ids = ['astrology']; }, /unknown popular visit reason/);
  bad(d => { d.providers[0].accepted_plans[0] = {plan_id: d.providers[0].accepted_plans[0].plan_id, from: '2026-03-04', to: '2026-02-01'}; }, /ends before/);
  bad(d => { d.reviews[0].submitted_at = '2026-13-40'; }, /submitted_at/);
  bad(d => { d.locations[0].coord_source = 'guess'; }, /schema/);
  bad(d => { d.reviews[1].date_label = undefined; delete d.reviews[1].date_label; }, /schema/);
  bad(d => { d.providers[0].accepted_carriers = [{carrier_id: 'nobody', from: null, to: null}]; }, /unknown carrier/);
  bad(d => { d.providers[0].insurance_more_count = 3; }, /needs accepted_carriers/);
  bad(d => { d.schema = 'visitwise.seed.v1'; }, /schema/);
  // Allowed: an undated plan with an end date (the plan_dropped event writes these), and an unpublished wait average.
  const d = published();
  d.providers[0].accepted_plans[0].to = '2027-01-01';
  d.providers[1].review_summary.wait = null;
  assert.ok(valid(d));
});

test('household.get: the region\'s cities with providers, each with a ZIP to search and the provider count', () => {
  // metro.cities names the region's cities; a city with no office (Culver City, Santa Monica here) is left out, and
  // offices outside the region (Long Beach) do not add a city.
  const f = fixture({seed: published()});
  assert.deepEqual(f.call(T('household.get')).metro.cities, [{name: 'Los Angeles', zip: '90034', provider_count: 7}]);
  assert.equal(f.call(T('household.get')).seed_schema, 'visitwise.seed.v2');
  // Without metro.cities, the cities of metro.zips.
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  delete seed.metro.cities;
  const g = fixture({seed}), cities = g.call(T('household.get')).metro.cities;
  assert.deepEqual(cities, [{name: 'Long Beach', zip: '90802', provider_count: 1}, {name: 'Los Angeles', zip: '90034', provider_count: 7}]);
  for (const c of cities) assert.ok(g.call(T('search'), {zip: c.zip, radius_miles: 5, include_later: true}).total >= 1, 'searching ' + c.zip + ' finds ' + c.name);
});

test('eligibility: a visit reason that names an age refuses a patient outside it, at hold and at booking', () => {
  // The table: every well-baby checkup and every reason naming a newborn, infant, adolescent or child, and nothing else.
  const rules = eligibility.rules(), reasons = require('../../data/visit-reasons.json').reasons;
  const named = /well[- ]baby|newborn|infant|adolescent|\bteen|pediatric|\bchild/i;
  assert.deepEqual(reasons.filter(r => rules.has(r.id)).map(r => r.id), reasons.filter(r => named.test(r.label)).map(r => r.id));
  assert.equal(rules.get('sick-visit'), undefined, 'no age in the label, no rule');
  const label = id => eligibility.view(id).label;
  assert.deepEqual([label('3-7-day-well-baby-checkup'), label('2-week-well-baby-checkup'), label('2-month-well-baby-checkup'),
    label('30-month-well-baby-checkup'), label('newborn-visit'), label('infant-feeding'), label('adolescent-teen-issues'), label('child-rash')],
  ['a baby 3 to 7 days old', 'a baby 2 weeks old, until 1 month', 'a baby 2 months old, until 3 months', 'a baby 30 months old, until 3 years',
    'a newborn (under 28 days)', 'an infant (under 12 months)', 'an adolescent (10 to 19 years)', 'a child (under 18 years)']);
  // A baby born on 2026-11-05: 2 weeks old from 2026-11-19, 1 month old from 2026-12-05.
  const rule = id => rules.get(id), on = (id, date) => eligibility.eligible(rule(id), '2026-11-05', date);
  assert.deepEqual([on('3-7-day-well-baby-checkup', '2026-11-07'), on('3-7-day-well-baby-checkup', '2026-11-08'), on('3-7-day-well-baby-checkup', '2026-11-13')],
    [false, true, false]);
  assert.deepEqual([on('2-week-well-baby-checkup', '2026-12-04'), on('2-week-well-baby-checkup', '2026-12-05'), on('1-month-well-baby-checkup', '2026-12-05')],
    [true, false, true]);
  // The tools: the reason's ages are listed, and Hui (an adult) cannot hold or book a child's reason; Mia can.
  const f = fixture();
  const reason = f.call(T('specialties.list')).visit_reasons.find(r => r.id === 'well-child-checkup');
  assert.deepEqual(reason.ages, {label: 'a child (under 18 years)', from: {value: 0, unit: 'month'}, to: {value: 216, unit: 'month'}});
  assert.equal(f.call(T('specialties.list')).visit_reasons.find(r => r.id === 'sick-visit').ages, null);
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const e = refuses(f, () => f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI, visit_reason_id: 'well-child-checkup'}), 'patient_not_eligible');
  assert.match(e.message, /^"Well-child checkup" is for a child \(under 18 years\); the patient is \d+ years old on 2026-12-21\.$/);
  refuses(f, () => f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI, visit_reason_id: 'no-such-reason'}), 'not_found');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI});   // without a reason, no check yet
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: HUI, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}), 'patient_not_eligible');
  f.call(T('slots.release'), {hold_id: hold.hold_id});
  const ok = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA, visit_reason_id: 'well-child-checkup'}).hold;
  assert.ok(f.call(T('appointments.book'), {hold_id: ok.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}).appointment);
});

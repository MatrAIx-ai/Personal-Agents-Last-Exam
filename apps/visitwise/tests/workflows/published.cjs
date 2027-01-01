'use strict';
// What a listing or a register publishes about a clinician, on the test catalog: published review totals, undated plan and
// new-patient records, null names and phones, photos, the profile facts, a review shown without a date, a clinician known
// only from a listing, a care site without a person, and the age rules of visit reasons.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, catalogWith, T, MIA, HUI, INTAKE, holdAndBook, openSlot, refuses} = require('./util.cjs');
const eligibility = require('../../src/eligibility.cjs');

const PUBLISHED = {'prv-001': {count: 342, overall: 4.72, bedside: 4.77, wait: 4.71}, 'prv-004': {count: 15, overall: 4.6, bedside: null, wait: null}};
function publish({la: d}) {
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
      medical_school: i === 3 ? 'Example School of Medicine' : null, grad_year: i === 3 ? 2004 : null, medicare_assignment: i === 3 ? true : i === 4 ? false : null, enrolled_since: i === 3 ? '2006-03-01' : null,
      listed_since: i === 1 ? null : '2025-02-16',
      accepting_new: [{from: null, accepting: p.accepting_new[0].accepting}, ...p.accepting_new.slice(1)],
      accepted_plans: p.accepted_plans.filter(a => a.to === null).map(a => ({plan_id: a.plan_id, from: null, to: null, source: 'published'})),
      review_summary: PUBLISHED[p.id] ? {...PUBLISHED[p.id]} : p.review_summary?.count ? {...p.review_summary, count: p.review_summary.count + 5} : null
    });
    if (i === 3) p.specialty_label = 'Family Nurse Practitioner';
  });
  d.providers[2].gender = null;
  // A provider seen only on a results page: no listed reasons, no reviews, one plan.
  Object.assign(d.providers.find(p => p.id === 'prv-008'), {discovery_only: true, visit_reason_ids: [], popular_visit_reason_ids: [], npi: null, languages: [],
    review_summary: null, accepted_plans: [{plan_id: 'cobaltcare-ppo-silver', from: null, to: null, source: 'published'}]});
  d.reviews = d.reviews.filter(r => r.provider_id !== 'prv-008');
  for (const r of d.reviews) r.ratings = {overall: r.ratings.overall, bedside: null, wait: null};
  // A review the page shows as "More than 1 year ago", placed first on the page.
  d.reviews.unshift({id: 'rev-0000', provider_id: 'prv-001', author_label: 'Initials hidden', verified: false, submitted_at: null,
    date_label: 'More than 1 year ago', ratings: {overall: 5, bedside: null, wait: null}, text: 'Kind with our toddler.'});
}
const published = () => fixture({catalog: catalogWith(publish)});

test('published fields: shown as published, and search, profiles and booking work with them', () => {
  const f = published();
  const all = f.call(T('search'), {radius_miles: 50});
  assert.ok(all.total >= 7);
  const p = f.call(T('providers.get'), {provider_id: 'prv-001'});
  assert.deepEqual(p.provider.photo, {src: '/photos/z10000.webp', width: 160, height: 160, bytes: 3314, sha256: 'ab'.repeat(32)}, 'the photo as recorded');
  assert.deepEqual([p.provider.npi, p.provider.credentials, p.provider.bio, p.provider.listed_since, p.provider.discovery_only],
    ['1500000000', ['MD'], null, '2025-02-16', false]);
  assert.deepEqual(p.provider.highlights, ['Patients often return', 'Excellent wait time']);
  assert.deepEqual([p.provider.board_certifications, p.provider.education], [['American Board of Pediatrics'], ['UCLA, Medical School']]);
  assert.deepEqual(p.popular_visit_reasons.map(r => r.id), ['well-child-checkup']);
  assert.equal(p.practice.cms_group_name, 'JUNIPER KIDS PEDIATRICS');
  const register = id => { const x = f.call(T('providers.get'), {provider_id: id}).provider; return [x.medical_school, x.grad_year, x.medicare_assignment, x.enrolled_since]; };
  assert.deepEqual([register('prv-004'), register('prv-005'), register('prv-001')], [['Example School of Medicine', 2004, true, '2006-03-01'], [null, null, false, null], [null, null, null, null]]);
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

test('published fields: a discovery-only provider offers its specialties\' visit reasons and can be found and booked', () => {
  const f = published();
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

test('care sites: a clinic listed without a person has no first or last name, gender or credential, and works everywhere', () => {
  const f = fixture({catalog: catalogWith(({la}) => Object.assign(la.providers.find(p => p.id === 'prv-007'), {first_name: null, last_name: null, gender: null, credential: null, credentials: [],
    display_name: 'Quillback Skin Clinic', review_summary: null}))});
  const row = f.call(T('providers.list'), {letter: 'Q'}).providers;
  assert.deepEqual(row.map(p => [p.id, p.display_name, p.credential, p.review_count]), [['prv-007', 'Quillback Skin Clinic', null, 0]], 'filed under its own name');
  assert.deepEqual(f.call(T('search'), {query: 'quillback'}).results.map(r => [r.provider.id, r.provider.first_name, r.provider.gender]), [['prv-007', null, null]]);
  assert.deepEqual(f.call(T('search.suggest'), {query: 'quill'}).providers.map(p => p.display_name), ['Quillback Skin Clinic']);
  const {booked} = holdAndBook(f, openSlot(f, 'prv-007', '2026-12-20').slot_id, {patient_id: HUI, visit_reason_id: 'skin-check', intake_answers: INTAKE.bd});
  const [notice] = f.call(T('notices.list'), {appointment_id: booked.appointment.id}).notices;
  assert.equal(notice.title, 'Visit booked with Quillback Skin Clinic');
  assert.doesNotMatch(notice.body, /null|undefined/);
  assert.doesNotMatch(f.call(T('appointments.export_ics'), {appointment_ids: [booked.appointment.id]}).calendar.text, /null|undefined/);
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
  assert.match(refuses(f, () => f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI}), 'patient_not_eligible').message, /listed as a pediatrician/);   // without a reason, the specialty still counts
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  refuses(f, () => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id: HUI, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}), 'patient_not_eligible');
  f.call(T('slots.release'), {hold_id: hold.hold_id});
  const ok = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA, visit_reason_id: 'well-child-checkup'}).hold;
  assert.ok(f.call(T('appointments.book'), {hold_id: ok.hold_id, patient_id: MIA, visit_reason_id: 'well-child-checkup',
    intake_answers: INTAKE.cfmChild}).appointment);
});

test('reviews: search the texts, keywords that find what they count, and ratings without text after written ones', () => {
  const text = (id, date, words, overall = 5) => ({id, provider_id: 'prv-004', author_label: 'Initials hidden', verified: true, submitted_at: date, date_label: date, ratings: {overall, bedside: null, wait: null}, text: words, visit_type: null,
    provenance: {label: 'synthetic', source_id: 'test'}});
  const added = [text('rev-k1', '2026-05-01', 'She listened and was gentle with my son.'), text('rev-k2', '2026-04-01', 'Gentle, patient and she listens.'), text('rev-k3', '2026-03-01', 'Gentle hands. The office is clean.', 4),
    text('rev-k4', '2026-02-01', 'Listen to her advice, it is clear.'), text('rev-k5', '2026-01-01', 'Clear advice.'), text('rev-k6', '2026-12-15', '', 3)];
  const dir = catalogWith(({la}) => { la.reviews.push(...added); });
  const f = fixture({catalog: dir}), list = args => f.call(T('reviews.list'), {provider_id: 'prv-004', ...args}), all = list({});
  assert.deepEqual([all.sort, list({sort: 'newest'}).reviews[0].id], ['relevant', 'rev-k6'], 'the newest has no text');
  const pages = [1, 2, 3].flatMap(page => list({page}).reviews);
  assert.equal(pages.length, all.total);
  assert.equal(pages.at(-1).id, 'rev-k6', 'by default every written one comes before it');
  assert.deepEqual(pages.slice(0, -1).map(r => r.submitted_at), pages.slice(0, -1).map(r => r.submitted_at).sort().reverse(), 'the written ones newest first');
  assert.ok(all.keywords.length > 0 && all.keywords.length <= 6);
  for (const k of all.keywords) assert.equal(list({query: k.word}).total, k.count, k.word + ' finds as many reviews as it says');
  assert.ok(all.keywords.some(k => k.word === 'gentle' && k.count >= 3));
  assert.ok(!all.keywords.some(k => ['she', 'the', 'and', 'listened'].includes(k.word)), JSON.stringify(all.keywords));
  assert.deepEqual(list({query: 'Listen'}).reviews.map(r => r.id).filter(id => id.startsWith('rev-k')), ['rev-k1', 'rev-k2', 'rev-k4'], 'listened, listens and Listen');
  assert.deepEqual(list({query: 'gentle listen'}).reviews.map(r => r.id).filter(id => id.startsWith('rev-k')), ['rev-k1', 'rev-k2'], 'every word');
  // A simulated review can be found, marked as such, and changes neither the published total nor the keywords.
  f.event({event_id: 'sim-k', at: '2026-12-19T09:30:00-08:00', operation: 'visitwise.review.published', payload: {review_id: 'rev-sim-k', provider_id: 'prv-004', ratings: {overall: 1, bedside: null, wait: null}, text: 'Gentle zebra, gentle clear advice.', visit_month: '2026-12'}});
  const after = list({});
  assert.deepEqual([after.summary, after.keywords, after.total], [all.summary, all.keywords, all.total + 1]);
  assert.deepEqual(list({query: 'zebra'}).reviews.map(r => [r.id, r.origin]), [['rev-sim-k', 'simulated']]);
  const nothing = list({query: 'giraffe'});
  assert.deepEqual([nothing.total, nothing.reviews, nothing.page_count, nothing.query, nothing.summary], [0, [], 0, 'giraffe', all.summary], 'a search never changes the published total');
});

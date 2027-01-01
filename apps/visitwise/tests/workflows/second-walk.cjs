'use strict';
// Second walk by an agent that had not built the App (2027-01-01), one test per finding: adults sent to pediatricians, a child who opens an
// account, phrases of which one word is known, towns outside our area, and one insurance card for several people.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, catalogWith, T, HUI, PARTNER, MIA, LEO, refuses} = require('./util.cjs');
const {addDays, ageOn, localDateOf} = require('../../src/common.cjs');

const search = (f, args) => f.call(T('search'), args);
const every = (f, args) => { const first = search(f, args), out = [...first.results]; for (let p = 2; p <= first.page_count; p++) out.push(...search(f, {...args, page: p}).results); return {...first, results: out}; };
const pediatric = r => r.provider.patients_up_to !== null;
const primary = r => r.provider.specialties.some(s => s.id === 'primary-care-doctors');
const SICK = {medical: 'aetna-ppo'};

test('an adult, or nobody in particular, gets primary care first and no pediatrician; a child gets a pediatrician first', () => {
  const f = fixture({packaged: true});
  for (const ask of [{query: 'checkup'}, {query: 'sore throat'}, {visit_reason_id: 'annual-physical'}]) for (const who of [{}, {patient_id: HUI, plan_id: SICK.medical}]) {
    const r = every(f, {...ask, ...who}), at = r.results.map(primary);
    assert.ok(r.total > 3 && !r.results.some(pediatric), JSON.stringify([ask, who]) + ': no pediatric specialty');
    assert.ok(at[0] && !at.slice(at.indexOf(false)).includes(true) || !at.includes(false), JSON.stringify([ask, who]) + ': primary care first, ' + at.map(x => (x ? 'P' : '-')).join(''));
    assert.deepEqual([r.meant_specialty.id, r.listed_first], ['primary-care-doctors', 'primary_care']);
  }
  const child = every(f, {query: 'checkup', patient_id: MIA}), kids = child.results.map(r => pediatric(r) || r.provider.sees_children === true);
  assert.deepEqual([child.meant_specialty.id, child.listed_first, kids[0]], ['pediatricians', 'children', true]);
  assert.ok(!kids.slice(kids.indexOf(false)).includes(true) || !kids.includes(false), 'pediatricians, then the others');
  // Asked for by name, a pediatrician is listed for anyone; so is a clinician looked for by name.
  assert.ok(search(f, {specialty_id: 'pediatricians', patient_id: HUI}).total > 0);
  assert.ok(search(f, {query: 'khorsandi', patient_id: HUI}).results.every(pediatric));
  assert.ok(!every(f, {specialty_id: 'dentists'}).results.some(pediatric), 'a dentist for an adult is not a pediatric one');
  assert.ok(pediatric(every(f, {query: 'dentist for my 6 year old'}).results[0]));
  // Another order asked for stays that order.
  const near = every(f, {query: 'checkup', sort: 'distance'});
  assert.equal(near.listed_first, null);
  assert.deepEqual(near.results.map(r => r.distance_miles), [...near.results.map(r => r.distance_miles)].sort((a, b) => a - b));
  // A reason that is a child's finds pediatricians for nobody in particular; an adult is told why a children's practice has nobody.
  assert.ok(pediatric(search(f, {visit_reason_id: 'sick-child-visit'}).results[0]));
  const clinic = search(f, {specialty_id: 'pediatricians', metro: 'la'}).results.map(r => r.provider.practice.id).find(id => every(f, {practice_id: id, metro: 'la'}).results.every(pediatric)), none = search(f, {practice_id: clinic, metro: 'la', patient_id: HUI, include_later: true});
  assert.deepEqual([none.total, none.none_found.because, none.none_found.before > 0], [0, 'children_only', true]);
  // Every day, type and filter count is that of the list.
  assert.equal(every(f, {query: 'checkup'}).filter_options.visit_types.find(t => t.value === 'in_person').count, every(f, {query: 'checkup', visit_type: 'in_person'}).total);
});

test('who takes only children says so: an adult over 21 is refused with the reason when holding, booking and moving', () => {
  const f = fixture({packaged: true}), id = 'prv-z12637', info = f.call(T('providers.get'), {provider_id: id});
  assert.equal(info.provider.patients_up_to, 21);
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-z601676'}).provider.patients_up_to, null);
  const slot = f.call(T('providers.availability'), {provider_id: id, date_from: '2026-12-28', date_to: '2027-01-09'}).days.flatMap(d => d.slots).find(s => s.state === 'open');
  const said = refuses(f, () => f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI}), 'patient_not_eligible').message;
  assert.match(said, /^Dr\. Parisa Khorsandi, MD is listed as a pediatrician, and Visitwise books that for patients up to 21; Hui is 38\./);
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id});
  const answers = Object.fromEntries(f.call(T('practices.get'), {practice_id: info.practice.id}).intake_questions.map(q => [q.id, q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'None']));
  const book = patient_id => f.call(T('appointments.book'), {hold_id: hold.hold_id, patient_id, visit_reason_id: info.visit_reasons.find(r => r.new_patient_ok && !r.ages).id, intake_answers: answers, self_pay: true});
  refuses(f, () => book(HUI), 'patient_not_eligible');
  assert.equal(book(LEO).appointment.status, 'booked');
});

test('no delivered account has an adult over 21 with a pediatric specialty, and every account holder is an adult', () => {
  const {seedFiles} = require('../seed-check.cjs'), fs = require('node:fs'), {childrenOnly} = require('../../src/eligibility.cjs'), store = require('../../src/data.cjs');
  store.useCatalog(null);
  const s = store.get().store, wrong = [];
  for (const file of seedFiles()) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8')), self = d.household.patients.find(p => p.relationship === 'self');
    if (self && ageOn(self.birth_date, d.account.created_at.slice(0, 10)) < 18) wrong.push(d.seed_id + ': the account holder is a minor');
    for (const a of d.appointments) {
      const p = s.locate('provider', a.provider_id, d.home_metro).providers.get(a.provider_id), who = d.household.patients.find(x => x.id === a.patient_id);
      if (childrenOnly(p) && ageOn(who.birth_date, a.start.slice(0, 10)) > 21) wrong.push(d.seed_id + ' ' + a.id + ' ' + p.specialty_label);
    }
  }
  assert.deepEqual(wrong, []);
});

test('sign-up: an account holder is 18 or older, and every refusal names its field', () => {
  const f = fixture({seed: {...household(), account: {registered: false, email: null, phone: null, address: null, preferred_language: null, created_at: null, password_updated_at: null}, session: {signed_in: false, since: null},
    household: {account_holder_person_id: 'person-patient-001', patients: []}, saved: [], appointments: [], fees: [], notices: [], reviews: []}});
  const up = more => f.call(T('session.sign_up'), {first_name: 'Ada', last_name: 'Moss', email: 'ada.moss@example.com', birth_date: '1990-02-03', sex: 'female', home_zip: '90034', ...more});
  for (const born of ['2015-06-01', '2019-06-01', '2008-12-20']) assert.match(refuses(f, () => up({birth_date: born}), 'under_age').message, /18 or older.*parent/);
  assert.match(refuses(f, () => up({home_zip: '02139'}), 'not_found').message, /^The ZIP code 02139 is outside/);
  assert.equal(up({birth_date: '2008-12-19'}).holder.first_name, 'Ada', '18 today');
  const own = f.call(T('household.get')).patients[0].id;
  refuses(f, () => f.call(T('patients.update'), {patient_id: own, birth_date: '2015-06-01'}), 'under_age');
});

test('a phrase that is unknown as a whole: its known words count, and a child or teen word sets the age', () => {
  const words = require('../../src/everyday-words.cjs'), pkg = require('../../src/data.cjs');
  pkg.useCatalog(null);
  const data = pkg.get(), got = text => { const m = words.understand(data, text); return m && [m.id, m.age]; };
  for (const [text, id, age] of [['child psychologist', 'psychologists', 'child'], ['teen therapist', 'therapist-counselors', 'teen'], ['glasses for kids', 'glasses-prescription', 'child'], ['psychologist', 'psychologists', null],
    ['really bad sore throat since monday', 'sore-throat', null], ['dermatologist downtown', 'dermatologists', null], ['hair falling out', 'hair-loss', null], ['kids dentist', 'pediatric-dentists', 'child']]) assert.deepEqual(got(text), [id, age], text);
  for (const text of ['fever in child', 'kid has a fever', 'my son has a fever']) assert.deepEqual([['child-with-fever', 'sick-visit'].includes(got(text)[0]), got(text)[1]], [true, 'child'], text);
  for (const text of ['school checkup', 'checkup for school']) assert.equal(got(text)[1], 'child', text);
  for (const text of ['qwertyuiop', 'doctor smithson', 'zhou']) assert.equal(got(text), null, text);

  const f = fixture({packaged: true});
  for (const home_zip of ['78210', '85016']) {
    f.call(T('account.update'), {home_zip});
    for (const query of ['child psychologist', 'teen therapist', 'fever in child', 'kid has a fever', 'glasses for kids', 'hair falling out', 'school checkup']) {
      const r = search(f, {query, include_later: true});
      assert.ok(r.total > 0, home_zip + ' ' + query);
      assert.equal(r.understood_as.age, /child|teen|kid|school/.test(query) ? (/teen/.test(query) ? 'teen' : 'child') : null, query);
    }
    for (const query of ['fever in child', 'school checkup']) assert.ok(pediatric(search(f, {query, include_later: true}).results[0]), home_zip + ' ' + query + ': a pediatrician first');
  }
  // The search box marks what a phrase means; `whole` false keeps the words, which say who it is for.
  const box = query => { const r = f.call(T('search.suggest'), {query}); return [r.best && r.best.id, r.best && r.best.age, r.best && r.best.whole, r.specialties.some(s => s.id === (r.best || {}).id) || r.visit_reasons.some(s => s.id === (r.best || {}).id)]; };
  assert.deepEqual([box('child psychologist'), box('psychologist')], [['psychologists', 'child', false, true], ['psychologists', null, true, true]]);
  assert.equal(box('ear infec')[0], 'ear-infection', 'a phrase that is not finished yet');
  // A name that is somebody's stays a name.
  assert.equal(search(f, {query: 'khorsandi', metro: 'la'}).understood_as, null);
});

test('one card for several people: added to all of them or to none', () => {
  const f = fixture(), plan = {plan_id: 'pinnacle-dental-ppo', member_id: 'DNT-0001'}, cards = () => f.call(T('insurance.cards'), {}).cards.length;
  const dental = f.call(T('plans.list'), {}).plans.find(p => p.kind === 'dental');
  plan.plan_id = dental.id;
  const before = cards(), free = f.call(T('household.get')).patients.filter(p => !p.coverages.some(c => c.kind === 'dental'));
  assert.ok(free.length >= 2, 'two people without a dental plan');
  const out = f.call(T('insurance.set'), {patient_id: free[0].id, also_patient_ids: free.slice(1).map(p => p.id), action: 'add', ...plan, group_number: 'GRP-7'});
  assert.deepEqual([out.coverage.member_id, out.also.map(x => [x.patient_id, x.coverage.member_id, x.coverage.group_number])], ['DNT-0001', free.slice(1).map(p => [p.id, 'DNT-0001', 'GRP-7'])]);
  assert.equal(cards(), before + free.length);
  refuses(f, () => f.call(T('insurance.set'), {patient_id: free[0].id, also_patient_ids: [free[1].id], action: 'add', ...plan}), 'plan_overlap');
  refuses(f, () => f.call(T('insurance.set'), {patient_id: free[0].id, also_patient_ids: [free[1].id], action: 'end', coverage_id: out.coverage.id, end_date: '2026-12-31'}), 'invalid_arguments');
  refuses(f, () => f.call(T('insurance.set'), {patient_id: free[0].id, also_patient_ids: ['pat-999'], action: 'add', ...plan, start_date: '2028-01-01'}), 'not_found');
});

test('a plan nobody takes at all gives no date to wait for; one that starts later gives the day', () => {
  const f = fixture({packaged: true}), none = f.call(T('plans.list'), {metro: 'la'}).plans.find(p => !p.provider_count);
  const r = search(f, {specialty_id: 'dermatologists', metro: 'la', plan_id: none.id});
  assert.deepEqual([r.total, r.none_found.because, r.none_found.next_date], [0, 'plan', null]);
  const g = fixture({catalog: catalogWith(({la}) => { for (const p of la.providers) p.accepted_plans = p.accepted_plans.filter(a => a.plan_id !== 'sunmesa-medi-cal').concat(p.id === 'prv-004' ? [{plan_id: 'sunmesa-medi-cal', from: '2027-02-01', to: null, source: 'synthetic'}] : []); })});
  assert.deepEqual([search(g, {plan_id: 'sunmesa-medi-cal', metro: 'la'}).none_found.because, search(g, {plan_id: 'sunmesa-medi-cal', metro: 'la'}).none_found.next_date], ['plan', '2027-02-01']);
});

test('a town just outside the area is known by its point: ten miles around it, or the nearest town we cover', () => {
  const f = fixture(), place = args => search(f, args).place;
  const plum = search(f, {city: 'Plumfield', date_from: '2026-12-21', date_to: '2027-01-02'});
  assert.deepEqual([plum.place.label, plum.place.metro.id, plum.place.radius_miles, plum.place.outside, plum.place.nearest.city], ['Plumfield, CA', 'la', 10, true, 'Long Beach']);
  assert.ok(plum.total > 0 && plum.results.every(r => r.distance_miles <= 10 && r.location.city === 'Long Beach'), 'whoever is within ten miles');
  const far = search(f, {city: 'Farwater'});
  assert.deepEqual([far.total, far.none_found.because, far.place.state, far.place.nearest.metro_id], [0, 'place', 'NV', 'la'], 'its state is its own');
  assert.deepEqual(far.place.others, [{label: 'Farwater, IN', city: 'Farwater, IN', metro_id: 'chicago', zip: null}]);
  assert.equal(place({city: 'Farwater, IN'}).metro.id, 'chicago');
  // At home first, also before the same name in another city.
  assert.deepEqual([place({city: 'Silver Lake'}).metro.id, place({city: 'Silver Lake'}).others.map(o => o.metro_id)], ['la', ['chicago']]);
  const g = fixture({seed: {...household(), home_metro: 'chicago', home_zip: '60614'}});
  assert.deepEqual([search(g, {city: 'Silver Lake'}).place.label, search(g, {city: 'Silver Lake'}).place.others.map(o => o.label)], ['Silver Lake, IN', ['Silver Lake, CA']]);
  // A borough keeps its name too, except against a place near home.
  assert.deepEqual([search(g, {city: 'Manhattan'}).place.label, search(g, {city: 'Manhattan'}).place.others.map(o => o.label), place({city: 'Manhattan'}).label], ['Manhattan, IN', ['Manhattan, NY'], 'Manhattan, NY']);
  assert.equal(search(g, {city: 'Manhattan', metro: 'chicago'}).place.label, 'Manhattan, IN');
  refuses(f, () => f.call(T('providers.list'), {metro: 'la', city: 'Plumfield'}), 'not_found');
  assert.deepEqual(f.call(T('search.suggest'), {query: 'silver'}).places.map(p => [p.name, p.metro_id, p.zip === null, p.outside]), [['Silver Lake', 'la', false, false], ['Silver Lake', 'chicago', true, true]]);
});

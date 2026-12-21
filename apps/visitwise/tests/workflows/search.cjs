'use strict';
// Workflow 1: search, filters, list and map (one query feeds both).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, MIA, LEO, HUI, refuses, slots} = require('./util.cjs');

const ids = out => out.results.map(r => r.provider.id);

test('search: the list and the map pins come from one result and agree', () => {
  const f = fixture();
  for (const args of [{}, {specialty_id: 'pediatricians'}, {sort: 'distance'}, {sort: 'rating'}, {radius_miles: 50}, {visit_type: 'video'}]) {
    const out = f.call(T('search'), args);
    assert.equal(out.total, out.results.length, 'one page holds every result in the minimal fixture');
    out.results.forEach((r, i) => {
      assert.equal(r.pin.index, i + 1, 'pins are numbered in list order');
      assert.equal(r.pin.lat, r.location.lat);
      assert.equal(r.pin.lng, r.location.lng);
      assert.equal(r.next_open.location_id, r.location.id, 'the pin is the location of the next open time');
      assert.equal(r.days.reduce((n, d) => n + d.open_count, 0) > 0, true, 'every listed provider has an open slot');
    });
    assert.equal(new Set(ids(out)).size, out.results.length, 'a provider appears once');
  }
});

test('search: the proposal example (pediatricians, 90034, 5 miles, plan, Mandarin, one day: a Tuesday here)', () => {
  const f = fixture();
  const tuesday = f.call(T('search'), {specialty_id: 'pediatricians', zip: '90034', radius_miles: 5, plan_id: 'cobaltcare-ppo-silver',
    language: 'Mandarin', date_from: '2026-12-22', date_to: '2026-12-22'});
  assert.deepEqual(ids(tuesday), ['prv-001'], 'only Dr. Zhou has Tuesday hours');
  assert.equal(tuesday.results[0].in_network, true);
  assert.equal(tuesday.results[0].next_open.start, '2026-12-22T09:00:00-08:00');
  const week = f.call(T('search'), {specialty_id: 'pediatricians', zip: '90034', radius_miles: 5, plan_id: 'cobaltcare-ppo-silver', language: 'mandarin'});
  assert.deepEqual(ids(week), ['prv-003', 'prv-001'], 'soonest first; language matching ignores case');
  assert.ok(week.results.every(r => r.provider.languages.includes('Mandarin')));
  assert.ok(Date.parse(week.results[0].next_open.start) <= Date.parse(week.results[1].next_open.start));
  assert.equal(week.filters_applied.labels.place, 'Palms, Los Angeles');
  assert.equal(week.filters_applied.labels.plan, 'CobaltCare PPO Silver');
});

test('search: a provider who stopped taking the plan last month is absent; unknown ids are not_found', () => {
  const f = fixture();
  // Dr. Zhou's HarborLine EPO contract ended 2026-11-01.
  assert.deepEqual(ids(f.call(T('search'), {specialty_id: 'pediatricians', plan_id: 'harborline-epo'})), ['prv-002']);
  assert.ok(ids(f.call(T('search'), {specialty_id: 'pediatricians', plan_id: 'cobaltcare-ppo-silver'})).includes('prv-001'));
  refuses(f, () => f.call(T('search'), {plan_id: 'no-such-plan'}), 'not_found');
  refuses(f, () => f.call(T('search'), {specialty_id: 'no-such-specialty'}), 'not_found');
  refuses(f, () => f.call(T('search'), {visit_reason_id: 'no-such-reason'}), 'not_found');
  refuses(f, () => f.call(T('search'), {patient_id: 'pat-999'}), 'not_found');
  refuses(f, () => f.call(T('search'), {zip: '10001'}), 'not_found');
});

test('search: an empty result is an empty list with the applied filters echoed', () => {
  const f = fixture();
  const out = f.call(T('search'), {specialty_id: 'cardiologists', radius_miles: 25});
  assert.deepEqual(out.results, []);
  assert.equal(out.total, 0);
  assert.equal(out.page_count, 0);
  assert.equal(out.filters_applied.specialty_id, 'cardiologists');
  assert.equal(out.filters_applied.radius_miles, 25);
  assert.equal(out.filters_applied.zip, '90034', 'the home ZIP is the default');
  assert.equal(out.filters_applied.date_from, '2026-12-19', 'today is the default start');
  assert.equal(out.filters_applied.date_to, '2026-12-25', 'seven days by default');
  assert.equal(out.filters_applied.labels.specialty, 'Cardiologists');
});

test('search: plan network is checked on each visit date (a contract ending 2027-01-01)', () => {
  const f = fixture();
  const out = f.call(T('search'), {specialty_id: 'pediatricians', plan_id: 'cobaltcare-ppo-silver', date_from: '2026-12-31', date_to: '2027-01-04'});
  const liu = out.results.find(r => r.provider.id === 'prv-003');
  assert.ok(liu, 'Dr. Tsao is listed: in network on 2026-12-31');
  assert.ok(liu.days[0].open_count > 0);
  assert.deepEqual(liu.days.slice(1).map(d => d.open_count), [0, 0, 0, 0], 'no bookable time once the contract ended');
  assert.equal(liu.in_network, true, 'in network on the date of the next open time');
  const after = f.call(T('search'), {specialty_id: 'pediatricians', plan_id: 'cobaltcare-ppo-silver', date_from: '2027-01-01', date_to: '2027-01-07'});
  assert.ok(!ids(after).includes('prv-003'));
});

test("search: Mia's February plan switch filters by the plan active on each visit date", () => {
  const f = fixture();
  // Mia: SunMesa HMO Bronze until 2027-02-01, then HarborLine EPO. Dr. Herrera takes SunMesa, Dr. Raman takes HarborLine.
  const dec = f.call(T('search'), {specialty_id: 'family-physicians', patient_id: MIA, date_from: '2027-01-28', date_to: '2027-01-31'});
  assert.deepEqual(ids(dec), ['prv-005']);
  const jan = f.call(T('search'), {specialty_id: 'family-physicians', patient_id: MIA, date_from: '2027-02-04', date_to: '2027-02-08'});
  assert.deepEqual(ids(jan), ['prv-004']);
  const span = f.call(T('search'), {specialty_id: 'family-physicians', patient_id: MIA, date_from: '2027-01-28', date_to: '2027-02-08'});
  const herrera = span.results.find(r => r.provider.id === 'prv-005'), raman = span.results.find(r => r.provider.id === 'prv-004');
  for (const d of herrera.days) if (d.date >= '2027-02-01') assert.equal(d.open_count, 0, 'Herrera after the switch ' + d.date);
  for (const d of raman.days) if (d.date < '2027-02-01') assert.equal(d.open_count, 0, 'Raman before the switch ' + d.date);
  assert.ok(raman.next_open.start >= '2027-02-01');
  assert.equal(span.filters_applied.labels.patient, 'Mia Lin');
  // An explicit plan overrides the patient's plans on file.
  assert.ok(ids(f.call(T('search'), {specialty_id: 'family-physicians', patient_id: MIA, plan_id: 'cobaltcare-ppo-silver',
    date_from: '2027-02-04', date_to: '2027-02-08'})).includes('prv-006'));
});

test('search: new vs returning patients and providers not accepting new patients', () => {
  const f = fixture();
  // Dr. Feld (prv-002) stopped accepting new patients on 2026-10-02. Leo had a completed visit at his practice; Mia did not.
  const anyone = f.call(T('search'), {specialty_id: 'pediatricians'});
  const feld = anyone.results.find(r => r.provider.id === 'prv-002');
  assert.equal(feld.accepting_new, false, 'without a patient the flag is shown, not hidden');
  assert.equal(feld.patient_status, null);
  assert.ok(!ids(f.call(T('search'), {specialty_id: 'pediatricians', new_patients: true})).includes('prv-002'));

  const mia = f.call(T('search'), {specialty_id: 'pediatricians', patient_id: MIA});
  assert.ok(!ids(mia).includes('prv-002'), 'never bookable for a new patient');
  assert.equal(mia.results.find(r => r.provider.id === 'prv-003').patient_status, 'returning', 'Mia saw Dr. Tsao in 2025');
  assert.equal(mia.results.find(r => r.provider.id === 'prv-001').patient_status, 'new');

  const leo = f.call(T('search'), {specialty_id: 'pediatricians', patient_id: LEO});
  const feldForLeo = leo.results.find(r => r.provider.id === 'prv-002');
  assert.ok(feldForLeo, 'a returning patient can still book');
  assert.equal(feldForLeo.patient_status, 'returning');
  assert.equal(feldForLeo.accepting_new, false);
  // A reason only for returning patients hides providers where the patient is new.
  assert.deepEqual(ids(f.call(T('search'), {visit_reason_id: 'follow-up-visit', patient_id: HUI})), [], 'Hui has no completed visit');
  assert.ok(ids(f.call(T('search'), {visit_reason_id: 'follow-up-visit', patient_id: MIA})).includes('prv-003'));
});

test('search: filters (radius, video, gender, reason, text) and sorts', () => {
  const f = fixture();
  const near = ids(f.call(T('search'), {specialty_id: 'dermatologists'})), far = ids(f.call(T('search'), {specialty_id: 'dermatologists', radius_miles: 50}));
  assert.deepEqual(near, ['prv-007']);
  assert.deepEqual(far.sort(), ['prv-007', 'prv-008'], 'Long Beach is 21.7 miles from 90034');
  const video = f.call(T('search'), {visit_type: 'video'});
  assert.ok(video.results.every(r => r.next_open.visit_type === 'video' && r.provider.visit_types.includes('video')));
  assert.ok(ids(video).includes('prv-006'));
  assert.ok(f.call(T('search'), {gender: 'male'}).results.every(r => r.provider.gender === 'male'));
  assert.deepEqual(ids(f.call(T('search'), {visit_reason_id: 'skin-check'})), ['prv-007']);
  assert.deepEqual(ids(f.call(T('search'), {query: 'tsao'})), ['prv-003'], 'name prefix match');
  assert.deepEqual(ids(f.call(T('search'), {query: 'juniper ped'})).sort(), ['prv-001', 'prv-002'], 'practice and specialty words');
  // A reason that needs an in-person visit never matches a video slot.
  assert.deepEqual(ids(f.call(T('search'), {visit_reason_id: 'annual-physical', visit_type: 'video'})), []);

  const distance = f.call(T('search'), {sort: 'distance'}).results.map(r => r.distance_miles);
  assert.deepEqual(distance, [...distance].sort((a, b) => a - b));
  const rating = f.call(T('search'), {sort: 'rating'}).results.map(r => r.provider.rating ?? -1);
  assert.deepEqual(rating, [...rating].sort((a, b) => b - a));
  const soonest = f.call(T('search'), {}).results.map(r => Date.parse(r.next_open.start));
  assert.deepEqual(soonest, [...soonest].sort((a, b) => a - b));
  const page2 = f.call(T('search'), {page: 2});
  assert.deepEqual(page2.results, []);
  assert.equal(page2.page, 2);
});

test('search: the next open time is open in the availability grid; household holds are not offered', () => {
  const f = fixture();
  const first = f.call(T('search'), {specialty_id: 'pediatricians', patient_id: MIA}).results[0];
  const date = first.next_open.start.slice(0, 10);
  assert.equal(slots(f, first.provider.id, date).find(s => s.slot_id === first.next_open.slot_id).state, 'open');
  f.call(T('slots.hold'), {slot_id: first.next_open.slot_id, patient_id: MIA});
  const again = f.call(T('search'), {specialty_id: 'pediatricians', patient_id: MIA}).results.find(r => r.provider.id === first.provider.id);
  assert.notEqual(again.next_open.slot_id, first.next_open.slot_id, 'the held time is no longer the next open one');
  assert.equal(again.days[0].open_count, first.days[0].open_count - 1);
});

test('search: invalid_date_range for reversed or longer-than-14-day ranges; 14 days is allowed', () => {
  const f = fixture();
  refuses(f, () => f.call(T('search'), {date_from: '2026-12-21', date_to: '2026-12-20'}), 'invalid_date_range');
  refuses(f, () => f.call(T('search'), {date_from: '2026-12-19', date_to: '2027-01-02'}), 'invalid_date_range');
  const out = f.call(T('search'), {date_from: '2026-12-19', date_to: '2027-01-01'});
  assert.ok(out.results.every(r => r.days.length === 14));
});

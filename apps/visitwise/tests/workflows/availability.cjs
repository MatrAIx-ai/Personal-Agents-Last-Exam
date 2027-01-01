'use strict';
// Workflow 2: provider profile and availability, computed at read time from templates, exceptions, overrides,
// household bookings and holds, and the computed occupancy of other patients.
const test = require('node:test');
const assert = require('node:assert/strict');
const availability = require('../../src/availability.cjs');
const common = require('../../src/common.cjs');
const {fixture, catalogFiles, catalogWith, T, MIA, HUI, refuses, slots, openSlot, stateOf} = require('./util.cjs');
const {checkFiles} = require('../catalog-check.cjs');

const times = list => list.map(s => s.start.slice(11, 16));

test('availability: a seven-day grid in local time with open, held and booked slots', () => {
  const f = fixture();
  const grid = f.call(T('providers.availability'), {provider_id: 'prv-001'});
  assert.equal(grid.date_from, '2026-12-19');
  assert.equal(grid.date_to, '2026-12-25');
  assert.equal(grid.time_zone, 'America/Los_Angeles');
  assert.deepEqual(grid.days.map(d => d.weekday), [6, 7, 1, 2, 3, 4, 5]);
  // Template tpl-001 is Tue/Fri/Sun 09:00-12:00 and 13:00-16:00 at 30 minutes; tpl-002 is Thursday video 16:00-18:00 at 20.
  assert.deepEqual(grid.days.map(d => d.slots.length), [0, 12, 0, 6, 0, 6, 12]);
  const all = grid.days.flatMap(d => d.slots);
  assert.ok(all.every(s => ['open', 'held', 'booked'].includes(s.state)));
  assert.ok(all.some(s => s.state === 'open') && all.some(s => s.state === 'booked'));
  assert.ok(all.every(s => /-08:00$/.test(s.start) && Date.parse(s.end) > Date.parse(s.start)));
  for (const d of grid.days) assert.deepEqual(d.slots.map(s => s.start), [...d.slots.map(s => s.start)].sort(), 'sorted by time');
  // Video and location filters.
  const video = f.call(T('providers.availability'), {provider_id: 'prv-001', visit_type: 'video'}).days.flatMap(d => d.slots);
  assert.equal(video.length, 6);
  assert.ok(video.every(s => s.visit_type === 'video' && s.slot_id.includes(':video:')));
  const loc2 = f.call(T('providers.availability'), {provider_id: 'prv-004', location_id: 'loc-002'}).days.flatMap(d => d.slots);
  assert.ok(loc2.length > 0 && loc2.every(s => s.location_id === 'loc-002'));
});

test('availability: closed exceptions (whole day, some hours) and extra hours', () => {
  const f = fixture();
  assert.deepEqual(slots(f, 'prv-001', '2026-12-27'), [], 'exc-001: closed for the holiday');
  assert.deepEqual(times(slots(f, 'prv-001', '2026-12-22')), ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'], 'exc-002: afternoon closed');
  assert.deepEqual(times(slots(f, 'prv-003', '2026-12-24')).slice(-2), ['17:00', '17:30'], 'exc-003: an extra evening hour');
  assert.deepEqual(slots(f, 'prv-007', '2026-12-25'), [], 'exc-005: vacation at the only location');
});

test('availability: household bookings read booked; slots that have started do not exist', () => {
  const f = fixture();
  // Hui's appt-0003 with Dr. Raman is at 11:00 today.
  assert.equal(stateOf(f, 'slot:prv-004:loc-001:in_person:20261219T1100'), 'booked');
  assert.equal(times(slots(f, 'prv-004', '2026-12-19'))[0], '09:20', 'at 09:00 the 09:00 slot has started');
  f.advance('2026-12-19T11:05:00-08:00');
  assert.ok(times(slots(f, 'prv-004', '2026-12-19')).every(t => t > '11:05'));
  assert.equal(stateOf(f, 'slot:prv-004:loc-001:in_person:20261219T1100'), 'absent');
});

test('availability: a household hold reads held, and open again 12 minutes later (expiry at read time)', () => {
  const f = fixture();
  const slot = openSlot(f, 'prv-003', '2026-12-21');
  const {hold} = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA});
  assert.equal(hold.hold_ttl_minutes, 10);
  assert.equal(hold.created_at, '2026-12-19T09:00:00-08:00');
  assert.equal(hold.expires_at, '2026-12-19T09:10:00-08:00');
  assert.equal(stateOf(f, slot.slot_id), 'held');
  f.minutes(9);
  assert.equal(stateOf(f, slot.slot_id), 'held', 'still held at 9 minutes');
  f.minutes(3);
  assert.equal(stateOf(f, slot.slot_id), 'open', 'a hold created 12 minutes earlier reads open again');
  assert.equal(f.data.holds.length, 1, 'expiry writes nothing; the expired hold stays on record');
});

test('availability: a household hold or booking also blocks overlapping slots of the same provider', () => {
  // No other patients' bookings for Dr. Raman, and an extra 30-minute block at loc-002 that overlaps her 20-minute
  // slots at loc-001 on Friday 2026-12-25.
  const extra = {id: 'exc-900', provider_id: 'prv-004', location_id: 'loc-002', date: '2026-12-25', kind: 'extra',
    visit_type: 'in_person', slot_minutes: 30, blocks: [{start: '08:00', end: '09:00'}], reason: 'extra_clinic'};
  const change = c => { c.la.providers.find(p => p.id === 'prv-004').fill_rate = 0; c.la.exceptions.push(extra); };
  const f = fixture({catalog: catalogWith(change)});
  assert.ok(slots(f, 'prv-004', '2026-12-25').every(s => s.state === 'open'));
  f.call(T('slots.hold'), {slot_id: 'slot:prv-004:loc-001:in_person:20261225T0820', patient_id: HUI});
  assert.equal(stateOf(f, 'slot:prv-004:loc-001:in_person:20261225T0820'), 'held');
  assert.equal(stateOf(f, 'slot:prv-004:loc-002:in_person:20261225T0800'), 'held', '08:00-08:30 overlaps the held 08:20-08:40');
  assert.equal(stateOf(f, 'slot:prv-004:loc-002:in_person:20261225T0830'), 'held', '08:30-09:00 overlaps it too');
  assert.equal(stateOf(f, 'slot:prv-004:loc-001:in_person:20261225T0800'), 'open', '08:00-08:20 ends when the hold starts');
  assert.equal(stateOf(f, 'slot:prv-004:loc-001:in_person:20261225T0840'), 'open');
  // An overlapping slot cannot be held while the first hold lives.
  refuses(f, () => f.call(T('slots.hold'), {slot_id: 'slot:prv-004:loc-002:in_person:20261225T0800'}), 'slot_unavailable');
  // A booked household visit blocks the same way (appt-0003 is 11:00-11:20 today).
  const g = fixture({catalog: catalogWith(c => { change(c); c.la.exceptions.push({id: 'exc-901', provider_id: 'prv-004', location_id: 'loc-002', date: '2026-12-19', kind: 'extra',
    visit_type: 'in_person', slot_minutes: 30, blocks: [{start: '10:30', end: '11:30'}], reason: 'extra_clinic'}); })});
  assert.equal(stateOf(g, 'slot:prv-004:loc-002:in_person:20261219T1030'), 'open');
  assert.equal(stateOf(g, 'slot:prv-004:loc-002:in_person:20261219T1100'), 'booked');
});

test('availability: not_found and invalid_date_range write nothing', () => {
  const f = fixture();
  refuses(f, () => f.call(T('providers.availability'), {provider_id: 'prv-999'}), 'not_found');
  refuses(f, () => f.call(T('providers.availability'), {provider_id: 'prv-001', location_id: 'loc-001'}), 'not_found');
  refuses(f, () => f.call(T('providers.availability'), {provider_id: 'prv-001', date_from: '2026-12-19', date_to: '2027-01-02'}), 'invalid_date_range');
  refuses(f, () => f.call(T('providers.availability'), {provider_id: 'prv-001', date_from: '2026-12-19', date_to: '2026-12-18'}), 'invalid_date_range');
  refuses(f, () => f.call(T('providers.get'), {provider_id: 'prv-999'}), 'not_found');
  assert.equal(f.call(T('providers.availability'), {provider_id: 'prv-001', date_from: '2026-12-19', date_to: '2027-01-01'}).days.length, 14);
});

test('availability: computed occupancy is deterministic and fills near dates more', () => {
  const a = fixture(), b = fixture();
  const grid = f => f.call(T('providers.availability'), {provider_id: 'prv-003', date_from: '2026-12-19', date_to: '2027-01-01'});
  assert.deepEqual(grid(a), grid(b));
  assert.deepEqual(grid(a), grid(a), 'the same read twice');
  assert.equal(availability.leadFactor(0), 1);
  assert.equal(availability.leadFactor(14), 0.35);
  assert.equal(availability.leadFactor(40), 0.35);
  assert.ok(Math.abs(availability.leadFactor(7) - 0.675) < 1e-12);
  // Over many synthetic slot ids, the share taken tracks fill_rate x lead factor.
  let near = 0, far = 0;
  for (let i = 0; i < 4000; i++) {
    const id = 'slot:prv-x:loc-x:in_person:2026' + String(i).padStart(4, '0') + 'T0900';
    if (availability.takenByOthers(id, 0.6, 0)) near++;
    if (availability.takenByOthers(id, 0.6, 14)) far++;
  }
  assert.ok(Math.abs(near / 4000 - 0.6) < 0.05, 'near ' + near);
  assert.ok(Math.abs(far / 4000 - 0.21) < 0.05, 'far ' + far);
});

test('availability: DST days (spring forward skips 02:00-02:59, fall back uses the first 01:00-01:59)', () => {
  const f = fixture({catalog: catalogWith(({la}) => {
    la.providers.find(p => p.id === 'prv-005').fill_rate = 0;   // every slot reads open, so the grid shows the whole template
    for (const t of la.templates) if (t.provider_id === 'prv-005') t.weekdays = t.weekdays.filter(w => w !== 7);   // no Sunday hours of her own
    la.templates.push({id: 'tpl-900', provider_id: 'prv-005', location_id: 'loc-002', visit_type: 'in_person', weekdays: [7],
      blocks: [{start: '00:00', end: '04:00'}], slot_minutes: 30, from: '2025-02-01', to: null});
  })});
  const day = date => slots(f, 'prv-005', date);
  const spring = day('2027-03-14');
  assert.deepEqual(spring.map(s => s.start), ['2027-03-14T00:00:00-08:00', '2027-03-14T00:30:00-08:00', '2027-03-14T01:00:00-08:00',
    '2027-03-14T01:30:00-08:00', '2027-03-14T03:00:00-07:00', '2027-03-14T03:30:00-07:00'], 'no slot in the skipped hour');
  assert.equal(spring[3].end, '2027-03-14T03:00:00-07:00', '01:30 PST + 30 minutes is 03:00 PDT');
  const fall = day('2027-11-07');
  assert.deepEqual(fall.map(s => s.slot_id.slice(-4)), ['0000', '0030', '0100', '0130', '0200', '0230', '0300', '0330']);
  assert.equal(fall[2].start, '2027-11-07T01:00:00-07:00', 'a repeated time is its first (daylight) occurrence');
  assert.equal(fall[3].end, '2027-11-07T01:00:00-08:00');
  assert.equal(fall[4].start, '2027-11-07T02:00:00-08:00');
  for (const s of [...spring, ...fall]) assert.equal(Date.parse(s.end) - Date.parse(s.start), 30 * 60000, 'every slot lasts 30 real minutes: ' + s.slot_id);
  assert.equal(new Set([...spring, ...fall].map(s => s.slot_id)).size, spring.length + fall.length);
  // Ordinary days on either side keep one offset all day.
  assert.equal(day('2027-03-13')[0].start, '2027-03-13T07:00:00-08:00');
  assert.equal(day('2027-03-15')[0].start, '2027-03-15T07:00:00-07:00');
  assert.equal(day('2027-11-08')[0].start, '2027-11-08T07:00:00-08:00');
  // A DST-day slot can be held and booked like any other.
  const {hold} = f.call(T('slots.hold'), {slot_id: 'slot:prv-005:loc-002:in_person:20270314T0300', patient_id: 'pat-001'});
  assert.equal(hold.start, '2027-03-14T03:00:00-07:00');
  assert.equal(hold.end, '2027-03-14T03:30:00-07:00');

  // The helpers directly.
  const LA = 'America/Los_Angeles', fixed = date => common.dayInfo(date, LA).fixed;
  assert.equal(common.localToMs('2027-03-14', 150, LA), null, '02:30 does not exist on 2027-03-14');
  assert.equal(common.localIso(common.localToMs('2027-03-14', 180, LA), LA), '2027-03-14T03:00:00-07:00');
  assert.equal(common.localIso(common.localToMs('2027-11-07', 90, LA), LA), '2027-11-07T01:30:00-07:00');
  assert.deepEqual(['2027-03-13', '2027-03-15', '2027-03-14', '2027-11-07'].map(fixed), [-480, -420, null, null]);
  assert.equal(common.spokenTime('2027-03-15T07:00:00-07:00', LA), 'Mon, Mar 15, 2027 at 7:00 AM PT');
  assert.equal(common.spokenTime('2026-12-20T14:30:00-08:00', LA), 'Sun, Dec 20, 2026 at 2:30 PM PT');
});

test('profile: provider, practice and plans', () => {
  const f = fixture();
  const p = f.call(T('providers.get'), {provider_id: 'prv-003', patient_id: MIA});
  assert.equal(p.provider.display_name, 'Dr. Wenqi Tsao');
  assert.equal(p.patient_status, 'returning');
  assert.equal(p.practice.policy.version, 2, 'the policy in effect today');
  const plans = p.accepted_plans.map(a => [a.plan_id, a.from, a.to, a.active_today]);
  assert.deepEqual(plans.sort(), [['cobaltcare-ppo-silver', '2025-02-01', '2027-01-01', true], ['sunmesa-hmo-bronze', '2026-02-01', null, true]]);
  assert.ok(p.visit_reasons.some(r => r.id === 'well-child-checkup'));
  assert.equal(p.saved, false);
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-001'}).saved, true);
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-002'}).provider.accepting_new_today, false);
  assert.equal(f.call(T('providers.get'), {provider_id: 'prv-006'}).review_summary.overall, null, 'no reviews yet');

  const practice = f.call(T('practices.get'), {practice_id: 'prac-001'});
  assert.deepEqual(practice.policy_versions.map(v => v.version), [1, 2]);
  assert.deepEqual(practice.intake_questions.map(q => q.id), ['q-cfm-allergies', 'q-cfm-meds', 'q-cfm-school']);
  assert.deepEqual(practice.providers.map(x => x.id).sort(), ['prv-003', 'prv-004', 'prv-005', 'prv-006']);
  refuses(f, () => f.call(T('practices.get'), {practice_id: 'prac-999'}), 'not_found');
  const list = f.call(T('plans.list'));
  assert.equal(list.plans.length, 6);
  assert.ok(list.plans.every(x => list.carriers.some(c => c.id === x.carrier_id)));
});

test('profile: the practice size band passes through providers.get and practices.get, null when the catalog has none', () => {
  const f = fixture();
  const bands = id => [f.call(T('practices.get'), {practice_id: id}).practice.size_band,
    ...f.call(T('practices.get'), {practice_id: id}).providers.map(p => f.call(T('providers.get'), {provider_id: p.id}).practice.size_band)];
  assert.deepEqual(bands('prac-001'), ['2-5', '2-5', '2-5', '2-5', '2-5'], 'Cedarline and its four providers');
  assert.deepEqual(new Set(bands('prac-002')), new Set(['6-20']));
  assert.deepEqual(new Set(bands('prac-003')), new Set([null]), 'absent in the catalog reads null');
  assert.deepEqual(Object.keys(f.call(T('practices.get'), {practice_id: 'prac-001'}).practice), ['id', 'name', 'mark', 'phone', 'size_band',
    'cms_group_name', 'org_pac_id']);
  // Every band is accepted; anything else (an exact count, null, another spelling) is refused by the catalog schema.
  for (const band of ['1', '2-5', '6-20', '21-100', '100+']) {
    assert.equal(fixture({catalog: catalogWith(c => { c.la.practices[2].size_band = band; })}).call(T('practices.get'), {practice_id: 'prac-003'}).practice.size_band, band);
  }
  for (const band of ['7', 7, null, '100 +', '0']) {
    const {index, ...metros} = catalogFiles();
    metros.la.practices[2].size_band = band;
    assert.throws(() => checkFiles({index, metros}), /does not match its schema/, JSON.stringify(band));
  }
});

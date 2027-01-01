'use strict';
// What a first-time visitor ran into (an agent that had not built the App, 2027-01-01), one test per finding, so that none of it comes
// back: towns without an office, everyday words, empty lists without a reason, visits in two places at once, and so on.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, catalogWith, T, HUI, PARTNER, MIA, LEO, INTAKE, refuses, holdAndBook} = require('./util.cjs');

const search = (f, args) => f.call(T('search'), args);
// The first open time of a clinician on or after a day.
function soonest(f, id, from, {n = 0, location_id} = {}) {
  const days = f.call(T('providers.availability'), {provider_id: id, date_from: from, date_to: require('../../src/common.cjs').addDays(from, 13), visit_type: 'in_person', ...(location_id ? {location_id} : {})}).days;
  return days.flatMap(d => d.slots).filter(s => s.state === 'open')[n];
}
const plainReason = (f, id) => f.call(T('providers.get'), {provider_id: id}).visit_reasons.find(r => r.new_patient_ok && !r.ages).id;

test('a town or a neighborhood means ten miles around it, with or without an office of its own', () => {
  const f = fixture({packaged: true});
  for (const [metro, towns] of [['la', ['Santa Monica', 'Beverly Hills', 'Hollywood', 'Venice']], ['phoenix', ['Tempe', 'Glendale']], ['nyc', ['Astoria']]]) for (const city of towns) {
    const r = search(f, {city, metro, specialty_id: 'dentists'});
    assert.equal(r.place.radius_miles, 10, city);
    assert.equal(r.filters_applied.radius_miles, 10, city);
    assert.ok(r.total >= 3, city + ' finds ' + r.total + ' dentists');
    assert.ok(r.results.every(x => x.distance_miles <= 10), city);
    assert.equal(r.total, search(f, {city, metro, specialty_id: 'dentists', radius_miles: 10}).total, 'the usual distance is the one the page names');
  }
  // Only the offices of the town itself, for the counts beside the names of towns.
  const only = search(f, {city: 'Santa Monica', metro: 'la', city_only: true});
  assert.deepEqual([only.place.radius_miles, only.place.city_only], [null, true]);
  assert.ok(only.results.every(x => x.location.city === 'Santa Monica'));
});

test('a name two cities have means the one nearest to home, and the answer says which others there are', () => {
  const f = fixture({packaged: true}), la = search(f, {city: 'Glendale'}).place;
  assert.deepEqual([la.metro.id, la.label], ['la', 'Glendale, CA']);
  assert.ok(la.others.some(o => o.metro_id === 'phoenix' && o.label === 'Glendale, AZ'), JSON.stringify(la.others));
  assert.deepEqual(search(f, {city: 'Glendale', metro: 'la'}).place.others, [], 'nothing to ask when the city is named');
  f.call(T('account.update'), {home_zip: '85016'});
  assert.equal(search(f, {city: 'Glendale'}).place.metro.id, 'phoenix');
  // At home in neither: the nearest all the same, and the others are a click away.
  f.call(T('account.update'), {home_zip: '19103'});
  const far = search(f, {city: 'Glendale'}).place;
  assert.deepEqual([far.label, far.others.some(o => o.label === 'Glendale, CA')], ['Glendale, NY', true]);
});

test('other spellings and neighborhoods without an office are found, each in its own city', () => {
  const f = fixture(), place = args => search(f, args).place;
  assert.deepEqual([place({city: 'silverlake'}).label, place({city: 'Park Slope'}).label, place({city: 'Park Slope'}).radius_miles], ['Silver Lake, CA', 'Park Slope, NY', 10]);
  assert.deepEqual([place({city: 'Chelsea'}).lat, place({city: 'Brooklyn'}).radius_miles, place({city: 'Brooklyn'}).city_only], [40.7465, null, true], 'the one nearer to the center; a borough means itself');
  assert.deepEqual([place({city: 'Arcadia'}).label, place({city: 'Arcadia'}).others], ['Arcadia, CA', [{label: 'Arcadia, AZ', city: 'Arcadia', metro_id: 'phoenix', zip: null}]]);
  const g = fixture({seed: {...household(), home_metro: 'phoenix', home_zip: '85016'}});
  assert.equal(search(g, {city: 'Arcadia'}).place.label, 'Arcadia, AZ', 'a Phoenix patient stays in Phoenix');
  const typed = f.call(T('search.suggest'), {query: 'arca'}).places;
  assert.deepEqual(typed.map(p => [p.name, p.metro_id, p.within]), [['Arcadia', 'la', null], ['Arcadia', 'phoenix', 'Phoenix']], 'home first');
  const real = fixture({packaged: true}), names = query => real.call(T('search.suggest'), {query}).places.map(p => p.name + ', ' + p.state);
  assert.deepEqual([names('glendale')[0], names('pasadena')[0]], ['Glendale, CA', 'Pasadena, CA'], 'the name itself before longer ones, and towns before neighborhoods');
  for (const [nick, metro] of [['LA', 'la'], ['NYC', 'nyc'], ['Philly', 'philadelphia']]) assert.deepEqual(search(real, {city: nick, specialty_id: 'dentists'}).place, search(real, {metro, specialty_id: 'dentists'}).place, nick + ' is the whole city area');
});

test('everyday words lead to the specialty or the visit reason they mean', () => {
  const words = require('../../src/everyday-words.cjs'), pkg = require('../../src/data.cjs');
  pkg.useCatalog(null);
  const data = pkg.get(), target = text => words.meaning(data, text)?.id;
  assert.ok(words.COUNT >= 150, words.COUNT + ' phrases');
  for (const [kind, table, known] of [['specialty', words.SPECIALTIES, data.specialty], ['visit_reason', words.REASONS, data.reason]]) for (const [id, list] of Object.entries(table)) {
    assert.ok(known.has(id), id);
    for (const text of list.split(',')) assert.deepEqual(words.meaning(data, text), {kind, id}, text);
  }
  for (const [text, id] of [['gynecologist', 'obgyns'], ['obgyn', 'obgyns'], ['pediatrics', 'pediatricians'], ['orthopedist', 'orthopedic-surgeons'], ['foot doctor', 'podiatrists'], ['heart doctor', 'cardiologists'], ['kids doctor', 'pediatricians'],
    ['stomach ache', 'stomach-pain'], ['vaccines', 'flu-shot'], ['mammogram', 'mammogram'], ['cardiology', 'cardiologists'], ['psychotherapy', 'therapist-counselors'], ['Ear infection', 'ear-infection'], ['a dentist near me', 'dentists'], ['Women’s health', 'obgyns']]) assert.equal(target(text), id, text);
  assert.equal(target('Okafor'), undefined);

  const f = fixture(), peds = search(f, {specialty_id: 'pediatricians'}), r = search(f, {query: 'kids doctor'});
  assert.deepEqual([r.total, r.filters_applied.query, r.filters_applied.specialty_id, r.understood_as], [peds.total, 'kids doctor', 'pediatricians', {kind: 'specialty', id: 'pediatricians', label: 'Pediatrician', age: 'child', whole: true}]);
  const sick = search(f, {query: 'fever'});
  assert.deepEqual([sick.filters_applied.visit_reason_id, sick.understood_as.kind, sick.total], ['sick-visit', 'visit_reason', search(f, {visit_reason_id: 'sick-visit'}).total]);
  // A name stays a name, and a word with no meaning here says so.
  assert.deepEqual([search(f, {query: 'zhou'}).understood_as, search(f, {query: 'zhou'}).total], [null, 1]);
  assert.equal(search(f, {query: 'qwertyuiop'}).none_found.because, 'unknown_words');
});

test('the search box offers what the word means first, and says which one Enter takes', () => {
  const f = fixture(), suggest = query => f.call(T('search.suggest'), {query});
  assert.deepEqual(suggest('kids doctor').best, {kind: 'specialty', id: 'pediatricians', label: 'Pediatrician', age: 'child', whole: true});
  assert.equal(suggest('kids doctor').specialties[0].id, 'pediatricians');
  const city = fixture({packaged: true}), ear = city.call(T('search.suggest'), {query: 'ear infec'});
  assert.deepEqual([ear.best.id, ear.visit_reasons[0].id], ['ear-infection', 'ear-infection'], 'before the word is finished');
  assert.equal(suggest('zhou').best, null, 'a person’s name is searched as a name');
  const none = suggest('qwertyuiop');
  assert.equal(none.best, null);
  assert.ok(['specialties', 'visit_reasons', 'providers', 'practices', 'hospitals', 'carriers', 'places'].every(k => none[k].length === 0));
  // Nobody has this specialty here: it is not offered, but the word is still understood.
  const ct = suggest('cat scan');
  assert.deepEqual([ct.specialties, ct.best.id], [[], 'ct-scan-facilities']);
});

test('an empty list says why', () => {
  const f = fixture(), why = args => search(f, args).none_found;
  assert.equal(search(f, {}).none_found, null);
  assert.equal(why({specialty_id: 'ct-scan-facilities'}).because, 'nobody_here');
  assert.deepEqual(why({specialty_id: 'family-physicians', metro: 'la', plan_id: 'brightsmile-dppo'}), {because: 'plan', before: 3, next_date: null, other_cities: []});
  assert.equal(why({specialty_id: 'dermatologists', zip: '90034', radius_miles: 1}).because, 'place');
  assert.equal(why({specialty_id: 'dermatologists', visit_type: 'video'}).because, 'visit_type');
  assert.equal(why({specialty_id: 'dermatologists', language: 'Spanish'}).because, 'language');
  assert.equal(why({query: 'zhou', gender: 'male'}).because, 'gender');
  // Saturday and Sunday only, on two weekdays: they have times, but not these.
  assert.equal(why({specialty_id: 'pediatricians', date_from: '2026-12-21', date_to: '2026-12-22', weekdays: [6, 7]}).because, 'hours');
  const g = fixture({catalog: catalogWith(({la}) => { la.templates = la.templates.filter(t => t.provider_id !== 'prv-007'); })});
  assert.equal(search(g, {query: 'sato'}).none_found.because, 'no_open_time');
  // The next day that has what was asked for, and the cities that have whom nobody here is.
  const day = why({query: 'feld', date_from: '2026-12-19', date_to: '2026-12-19', weekdays: [1]});
  assert.ok(['hours', 'no_open_time'].includes(day.because) && search(f, {query: 'feld', date_from: day.next_date, date_to: day.next_date, weekdays: [1]}).total === 1, JSON.stringify(day));
  const city = fixture({packaged: true}), none = search(city, {metro: 'phoenix', specialty_id: 'ct-scan-facilities'}).none_found;
  assert.equal(none.because, 'nobody_here');
  for (const c of none.other_cities) assert.equal(city.call(T('specialties.get'), {specialty_id: 'ct-scan-facilities', metro: c.metro_id}).total, c.provider_count, c.name);
});

test('a day a filter empties still says how many times it hides', () => {
  const f = fixture(), range = {date_from: '2026-12-21', date_to: '2027-01-01'}, plain = search(f, {query: 'zhou', ...range}).results[0];
  const weekday = (new Date(plain.next_open.start.slice(0, 10) + 'T12:00:00Z').getUTCDay() + 6) % 7 + 1, some = search(f, {query: 'zhou', weekdays: [weekday], ...range}).results[0];
  assert.ok(plain.days.every(d => d.hidden_count === 0));
  for (const [i, d] of some.days.entries()) assert.equal(d.open_count + d.hidden_count, plain.days[i].open_count, d.date);
  assert.ok(some.days.some(d => !d.open_count && d.hidden_count));
});

test('dates in the past or more than a year ahead are refused, not answered with an empty list', () => {
  const f = fixture();
  assert.match(refuses(f, () => search(f, {date_from: '2026-12-01'}), 'invalid_date_range').message, /2026-12-01/);
  for (const date_from of ['2028-06-05', '2027-12-20']) for (const tool of ['search', 'providers.availability']) {
    refuses(f, () => f.call(T(tool), {date_from, ...(tool === 'search' ? {} : {provider_id: 'prv-001'})}), 'invalid_date_range');
  }
  assert.equal(search(f, {date_from: '2027-12-19'}).filters_applied.date_from, '2027-12-19', 'a year to the day is the last one');
  refuses(f, () => f.call(T('slots.hold'), {slot_id: 'slot:prv-001:loc-003:in_person:20280605T0900'}), 'not_found');
  // Late in the evening at home it is tomorrow in New York: today at home is still a day to search from.
  const late = fixture({now: '2026-12-19T22:40:00-08:00'});
  assert.equal(search(late, {metro: 'nyc', date_from: '2026-12-19'}).filters_applied.date_from, '2026-12-19');
});

test('a moved visit keeps its first booking and the move with the old time', () => {
  const f = fixture(), first = f.data.appointments.find(a => a.id === 'appt-0004'), slot = soonest(f, 'prv-003', '2026-12-29');
  const hold = f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: MIA}).hold;
  const moved = f.call(T('appointments.reschedule'), {appointment_id: first.id, hold_id: hold.hold_id, intake_answers: INTAKE.cfmChild}).appointment;
  assert.deepEqual(moved.history.map(h => h.action), ['booked', 'rescheduled']);
  assert.deepEqual([moved.history[0].at, moved.first_booked_at, moved.booked_at], [first.booked_at, first.booked_at, f.data.appointments.find(a => a.id === moved.id).booked_at]);
  assert.equal(moved.history[1].text, 'Moved from Sat, Dec 26, 2026 at 10:00 AM PT by Hui Lin');
  // Twice moved: one booking and both moves.
  const again = f.call(T('slots.hold'), {slot_id: soonest(f, 'prv-003', '2026-12-29', {n: 3}).slot_id, patient_id: MIA}).hold;
  const twice = f.call(T('appointments.reschedule'), {appointment_id: moved.id, hold_id: again.hold_id}).appointment;
  assert.deepEqual(twice.history.map(h => h.action), ['booked', 'rescheduled', 'rescheduled']);
  assert.ok(twice.history[1].text.startsWith('Moved from Sat, Dec 26') && twice.history[2].text.startsWith('Moved from ' + require('../../src/common.cjs').spokenTime(slot.start, 'America/Los_Angeles') + ' by '), JSON.stringify(twice.history));
  assert.equal(twice.first_booked_at, first.booked_at);
});

test('the same person is not booked in two places at once without being asked', () => {
  const f = fixture(), meets = (a, b) => Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
  const open = id => f.call(T('providers.availability'), {provider_id: id, date_from: '2026-12-21', date_to: '2027-01-03', visit_type: 'in_person'}).days.flatMap(d => d.slots).filter(s => s.state === 'open');
  const pairs = open('prv-004').flatMap(a => open('prv-007').filter(b => meets(a, b)).map(b => [a, b])), [one, clash] = pairs[0];
  const mine = holdAndBook(f, one.slot_id, {patient_id: HUI, visit_reason_id: 'annual-physical', intake_answers: INTAKE.cfm}).booked;
  assert.deepEqual(mine.overlaps, []);
  const {hold, overlaps} = f.call(T('slots.hold'), {slot_id: clash.slot_id, patient_id: HUI});
  assert.deepEqual(overlaps.map(o => [o.appointment_id, o.start]), [[mine.appointment.id, mine.appointment.start]], 'the hold already tells');
  const args = {hold_id: hold.hold_id, patient_id: HUI, visit_reason_id: plainReason(f, 'prv-007'), intake_answers: INTAKE.bd};
  const e = refuses(f, () => f.call(T('appointments.book'), args), 'visit_overlap');
  assert.ok(e.message.includes(mine.appointment.id), e.message);
  const both = f.call(T('appointments.book'), {...args, allow_overlap: true});
  assert.deepEqual(both.overlaps.map(o => o.appointment_id), [mine.appointment.id]);
  // Someone else in the family at the same time is no clash, and a visit does not clash with the time it leaves.
  const mate = open('prv-008').concat(open('prv-005')).find(s => meets(s, one));
  assert.deepEqual(f.call(T('slots.hold'), {slot_id: mate.slot_id, patient_id: PARTNER}).overlaps, []);
  const next = f.call(T('slots.hold'), {slot_id: open('prv-004').find(s => s.start === one.end || Date.parse(s.start) > Date.parse(one.end)).slot_id, patient_id: HUI}).hold;
  assert.deepEqual(f.call(T('appointments.reschedule'), {appointment_id: mine.appointment.id, hold_id: next.hold_id, allow_overlap: true}).overlaps.filter(o => o.appointment_id === mine.appointment.id), []);
});

test('a family has one spouse or partner, an adult, and children younger than their parents', () => {
  const f = fixture(), add = x => f.call(T('patients.add'), {first_name: 'Ada', last_name: 'Lin', sex: 'female', ...x});
  for (const relationship of ['spouse', 'partner']) {
    refuses(f, () => add({birth_date: '2026-12-18', relationship, guardian_person_id: 'person-patient-001'}), 'invalid_relationship');
    assert.match(refuses(f, () => add({birth_date: '1988-01-01', relationship}), 'invalid_relationship').message, /Haoran Lin/);
  }
  refuses(f, () => add({birth_date: '1950-01-01', relationship: 'child', guardian_person_id: 'person-patient-001'}), 'invalid_relationship');
  refuses(f, () => add({birth_date: '2001-01-01', relationship: 'parent'}), 'invalid_relationship');
  refuses(f, () => f.call(T('patients.update'), {patient_id: LEO, relationship: 'spouse'}), 'invalid_relationship');
  assert.equal(add({birth_date: '1950-01-01', relationship: 'parent'}).patient.relationship, 'parent');
  // Changing something else of a person never trips over the rule.
  assert.equal(f.call(T('patients.update'), {patient_id: PARTNER, first_name: 'Hao'}).patient.first_name, 'Hao');
});

test('messages name a clinician once, and speak of questions only while some are open', () => {
  const seed = household(), solo = catalogWith(({la}) => { la.practices.find(p => p.id === 'prac-003').name = 'Hana Sato, MD'; });
  seed.appointments.find(a => a.id === 'appt-0004').intake_answers = {};
  const f = fixture({catalog: solo, seed}), {booked} = holdAndBook(f, soonest(f, 'prv-007', '2026-12-21').slot_id, {patient_id: HUI, visit_reason_id: plainReason(f, 'prv-007'), intake_answers: INTAKE.bd}), id = booked.appointment.id;
  const body = kind => f.call(T('notices.list'), {appointment_id: id, kind}).notices[0].body;
  assert.match(body('booking_confirmed'), /^Your visit with Dr\. Hana Sato is booked for /);
  const remind = (appointment, n) => f.event({event_id: 'r' + n, at: '2026-12-19T09:0' + n + ':00-08:00', operation: T('appointment.reminder_due'), payload: {appointment_id: appointment, lead_hours: 48}});
  remind(id, 1);
  assert.match(body('reminder'), /^Your visit with Dr\. Hana Sato is on .+\. Open Visitwise to see the details or change the visit\.$/);
  // Mia's visit of December 26 misses the one required answer.
  remind('appt-0004', 2);
  const n = f.call(T('appointments.get'), {appointment_id: 'appt-0004'}).appointment.intake.missing.length;
  assert.match(f.call(T('notices.list'), {appointment_id: 'appt-0004', kind: 'reminder'}).notices[0].body, n === 1 ? /Open Visitwise to answer the question that is still open, or to change the visit\.$/ : new RegExp('answer the ' + n + ' questions that are still open'));
});

test('sign-up: an address in use is told to log in, and no message shows an address', () => {
  const f = fixture(), up = email => f.call(T('session.sign_up'), {first_name: 'Ada', last_name: 'Moss', email, birth_date: '1990-02-03', sex: 'female', home_zip: '90034'});
  assert.match(refuses(f, () => up('HUI.LIN@example.com'), 'account_exists').message, /log in/i);
  const e = refuses(f, () => up('ada.moss@example.com'), 'one_account');
  assert.doesNotMatch(e.message, /@/);
});

test('a network link of our own says that the insurer has not confirmed it; a published one does not', () => {
  const f = fixture({catalog: catalogWith(({la}) => { la.providers.find(p => p.id === 'prv-001').accepted_plans[0].source = 'published'; })});
  const of = id => search(f, {plan_id: 'cobaltcare-ppo-silver', specialty_id: 'pediatricians', include_later: true}).results.find(r => r.provider.id === id);
  assert.deepEqual([of('prv-001').network_confirmed, of('prv-002').network_confirmed], [true, false]);
  assert.equal(search(f, {query: 'zhou'}).results[0].network_confirmed, null, 'no plan was checked');
});

test('"Sees children" comes from the record, never from the visit reasons', () => {
  const f = fixture({catalog: catalogWith(({la}) => { la.providers.find(p => p.id === 'prv-001').sees_children = true; })});
  assert.deepEqual(['prv-001', 'prv-002', 'prv-004'].map(id => f.call(T('providers.get'), {provider_id: id}).provider.sees_children), [true, null, null]);
  assert.deepEqual(search(f, {sees_children: true, include_later: true}).results.map(r => r.provider.id), ['prv-001']);
});

test('plans and specialties of a city: what someone there has comes first', () => {
  const f = fixture(), la = f.call(T('plans.list'), {metro: 'la'}), count = new Map(la.plans.map(p => [p.id, p.provider_count]));
  assert.ok(count.get('sunmesa-hmo-bronze') > 0 && count.get('brightsmile-dppo') === 0);
  assert.deepEqual(la.plans.map(p => p.provider_count > 0), la.plans.map(p => p.provider_count > 0).sort((a, b) => b - a), 'those someone takes are listed first');
  assert.ok(la.carriers.every(c => Number.isInteger(c.provider_count)));
  assert.equal(f.call(T('plans.list')).plans[0].provider_count, null, 'no city, no count');
  assert.equal(f.call(T('search'), {specialty_id: 'ct-scan-facilities', metro: 'phoenix'}).none_found.because, 'nobody_here');
});

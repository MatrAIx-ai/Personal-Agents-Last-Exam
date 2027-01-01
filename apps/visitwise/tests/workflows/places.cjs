'use strict';
// Cities, places to search, and every office's own clock: date edges, holds, cancellation windows, intake cutoffs, notices
// and calendar files in each zone, for an account in Los Angeles and for accounts at home elsewhere.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, household, catalogWith, T, MIA, HUI, refuses, openSlot, slots, holdAndBook} = require('./util.cjs');

const CITIES = {
  nyc: {zip: '10003', provider: 'prv-901', loc: 'loc-901', label: 'ET', tz: 'America/New_York', winter: '-05:00', summer: '-04:00'},
  chicago: {zip: '60614', provider: 'prv-801', loc: 'loc-801', label: 'CT', tz: 'America/Chicago', winter: '-06:00', summer: '-05:00'},
  phoenix: {zip: '85016', provider: 'prv-701', loc: 'loc-701', label: 'MST', tz: 'America/Phoenix', winter: '-07:00', summer: '-07:00'}
};
const intake = provider => ({['q-' + provider[4] + '-allergies']: false});
const homeIn = metro => { const s = household(); s.home_metro = metro; s.home_zip = CITIES[metro].zip; return s; };

test('places: the home ZIP by default; a ZIP, a city or a whole metro in any city; unknown places are not_found', () => {
  const f = fixture(), place = args => f.call(T('search'), args).place;
  assert.deepEqual([place({}).metro.id, place({}).zip, place({}).radius_miles, place({}).label], ['la', '90034', 10, 'Palms, Los Angeles']);
  assert.deepEqual([place({zip: '11201'}).metro.id, place({zip: '11201'}).label], ['nyc', 'Brooklyn Heights, Brooklyn'], 'a ZIP needs no city');
  const nyc = f.call(T('search'), {metro: 'nyc'});
  assert.deepEqual([nyc.place.metro, nyc.place.radius_miles, nyc.place.zip, nyc.place.label],
    [{id: 'nyc', name: 'New York City', state: 'NY', tz: 'America/New_York', tz_label: 'ET'}, null, null, 'New York City, NY']);
  assert.deepEqual(nyc.results.map(r => r.provider.id).sort(), ['prv-901', 'prv-902']);
  for (const city of ['Brooklyn', 'brooklyn, NY']) {
    const out = f.call(T('search'), {city});
    assert.deepEqual(out.results.map(r => [r.provider.id, r.location.city]), [['prv-902', 'Brooklyn']], city + ': only its own offices, on a Saturday');
    assert.equal(out.filters_applied.city, 'Brooklyn');
  }
  assert.equal(f.call(T('search'), {city: 'Brooklyn', radius_miles: 8}).results.length, 2, 'with a distance, offices around it too');
  assert.equal(f.call(T('search'), {city: 'Park Slope'}).results.length, 2, 'a neighborhood means the usual ten miles');
  assert.deepEqual([place({city: 'New York City'}).metro.id, place({city: 'New York City'}).city], ['nyc', null], 'a metro by its name');
  assert.deepEqual([place({city: 'Long Beach'}).metro.id, place({city: 'Phoenix'}).metro.id], ['la', 'phoenix']);
  const beverly = f.call(T('search'), {city: 'Beverly Hills'});
  assert.ok(beverly.total > 0 && beverly.place.radius_miles === 10, 'a known city without an office has the offices around it');
  assert.equal(f.call(T('search'), {city: 'Beverly Hills', city_only: true}).none_found.because, 'place');
  for (const args of [{zip: '94105'}, {city: 'Springfield'}, {metro: 'boston'}, {zip: '10003', metro: 'la'}, {city: 'Brooklyn', metro: 'chicago'}, {city: 'Brooklyn, CA'}]) {
    refuses(f, () => f.call(T('search'), args), 'not_found');
  }
  // An account at home elsewhere starts from its own ZIP.
  const g = fixture({seed: homeIn('chicago')});
  assert.deepEqual([g.call(T('search')).place.zip, g.call(T('household.get')).metro.id, g.call(T('household.get')).metro.tz_label], ['60614', 'chicago', 'CT']);
});

test('places: the cities list, with each one\'s zone, towns and counts, and one city in detail', () => {
  const f = fixture(), out = f.call(T('locations.list'));
  assert.deepEqual([out.home_metro_id, out.metros.map(m => [m.id, m.tz_label, m.provider_count])], ['la', [['la', 'PT', 8], ['nyc', 'ET', 2], ['chicago', 'CT', 2], ['phoenix', 'MST', 2]]]);
  assert.deepEqual(out.metros[1].cities.map(c => [c.name, c.state, c.zip, c.provider_count]), [['Brooklyn', 'NY', '11201', 1], ['New York', 'NY', '10003', 2]]);
  for (const m of out.metros) for (const c of m.cities) assert.ok(f.call(T('search'), {metro: m.id, city: c.name, city_only: true, include_later: true}).total <= c.provider_count && f.call(T('search'), {metro: m.id, city: c.name, city_only: true, include_later: true}).total > 0, c.name);
  const nyc = f.call(T('locations.get'), {metro: 'nyc'});
  assert.deepEqual(nyc.cities.map(c => [c.name, c.neighborhoods.map(n => [n.name, n.zip, n.provider_count])]), [['Brooklyn', [['Brooklyn Heights', '11201', 1]]], ['New York', [['East Village', '10003', 2]]]]);
  assert.deepEqual(nyc.specialties.map(s => [s.id, s.count]), [['family-physicians', 1], ['pediatricians', 1]]);
  assert.deepEqual(nyc.hospitals, [{id: 'hosp-st-example-medical-center-harlem', name: 'St. Example Medical Center (Harlem)', provider_count: 1}]);
});

// Every result of a search, page by page.
function everyResult(f, args) {
  const out = f.call(T('search'), args), rows = [...out.results];
  for (let page = 2; page <= out.page_count; page++) rows.push(...f.call(T('search'), {...args, page}).results);
  assert.equal(rows.length, out.total);
  return {place: out.place, rows};
}
test('places: a New York borough is the offices whose ZIP is in it, in searches and lists, with its count in locations.list', () => {
  const f = fixture({packaged: true}), nyc = f.call(T('locations.list')).metros.find(m => m.id === 'nyc');
  assert.deepEqual(nyc.neighborhoods.map(n => n.name), ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']);
  assert.deepEqual(f.call(T('locations.get'), {metro: 'nyc'}).neighborhoods, nyc.neighborhoods);
  for (const [name, asked] of [['Queens', [{city: 'Queens', metro: 'nyc'}, {city: 'Queens, NY'}, {city: 'queens'}]], ['Manhattan', [{city: 'Manhattan'}, {city: 'Manhattan, NY'}]], ['Bronx', [{city: 'The Bronx'}]]]) for (const args of asked) {
    const {place, rows} = everyResult(f, args);
    assert.deepEqual([place.metro.id, place.city, place.label, place.radius_miles], ['nyc', name, name + ', NY', null], JSON.stringify(args));
    assert.ok(rows.length > 20 && rows.every(r => r.location.neighborhood === name), name + ': no office of another borough');
  }
  const queens = nyc.neighborhoods.find(n => n.name === 'Queens'), {rows} = everyResult(f, {city: 'Queens', metro: 'nyc'});
  assert.ok(new Set(rows.map(r => r.location.city)).size > 5, 'its offices carry the names of many towns');
  assert.ok(everyResult(f, {city: 'Queens', metro: 'nyc', radius_miles: 8}).rows.some(r => r.location.neighborhood !== 'Queens'), 'a circle reaches the next borough, so it is only used when a distance is given');
  assert.equal(f.call(T('providers.list'), {metro: 'nyc', city: 'Queens'}).total, queens.provider_count);
  const practices = f.call(T('practices.list'), {metro: 'nyc', city: 'Queens, NY'});
  assert.ok(practices.total > 0 && practices.total < f.call(T('practices.list'), {metro: 'nyc'}).total);
  assert.ok(f.call(T('practices.get'), {practice_id: practices.practices[0].id}).locations.some(l => l.neighborhood === 'Queens'));
  refuses(f, () => f.call(T('search'), {city: 'Queens', metro: 'la'}), 'not_found');
});
test('places: every city and neighborhood listed finds as many clinicians as it says, in every metro of the package', () => {
  const f = fixture({packaged: true, validateEachCall: false});
  for (const m of f.call(T('locations.list')).metros) for (const x of [...m.cities, ...m.neighborhoods]) assert.equal(f.call(T('providers.list'), {metro: m.id, city: x.name}).total, x.provider_count, m.id + ' ' + x.name);
});
test('places: of a name several metros share the nearest to home is taken and the others named; a metro or a state settles it', () => {
  const f = fixture({packaged: true});
  f.call(T('account.update'), {home_zip: '19103'});
  // Glendale is a city near Los Angeles and Phoenix and a town of Queens. Pasadena and Burbank are two places each.
  const near = f.call(T('search'), {city: 'Glendale'}).place;
  assert.deepEqual([near.label, near.others.map(o => o.metro_id).sort()], ['Glendale, NY', ['chicago', 'la', 'phoenix']]);
  for (const metro of ['la', 'phoenix', 'nyc']) {
    const {place, rows} = everyResult(f, {city: 'Glendale', metro, city_only: true});
    assert.equal(place.metro.id, metro);
    assert.ok(rows.length && rows.every(r => r.location.city === 'Glendale' && r.location.metro_id === metro));
    assert.equal(f.call(T('providers.list'), {metro, city: 'Glendale'}).metro.id, metro);
  }
  assert.deepEqual(['Glendale, CA', 'Glendale, AZ', 'glendale, ny'].map(city => f.call(T('search'), {city}).place.metro.id), ['la', 'phoenix', 'nyc']);
  for (const [city, label] of [['Pasadena', 'Pasadena, TX'], ['Burbank', 'Burbank, IL']]) assert.equal(f.call(T('search'), {city}).place.label, label, 'from Philadelphia');
  assert.deepEqual([f.call(T('search'), {city: 'Pasadena', metro: 'la'}).place.label, f.call(T('search'), {city: 'Pasadena, CA'}).place.metro.id], ['Pasadena, CA', 'la']);
});
test('places: a Los Angeles neighborhood; a city wins over a neighborhood of its name; unknown names stay not_found', () => {
  const f = fixture(), marVista = f.call(T('search'), {city: 'Mar Vista', metro: 'la', city_only: true, include_later: true});
  assert.deepEqual([marVista.place.city, marVista.place.label, marVista.place.metro.id], ['Mar Vista', 'Mar Vista, CA', 'la']);
  assert.ok(marVista.total > 0 && marVista.results.every(r => r.location.zip === '90066'));
  assert.deepEqual(f.call(T('providers.list'), {city: 'Mar Vista, CA'}).total, f.call(T('locations.list')).metros[0].neighborhoods.find(n => n.name === 'Mar Vista').provider_count);
  for (const args of [{city: 'Atlantis'}, {city: 'Atlantis', metro: 'la'}, {city: 'Mar Vista', metro: 'nyc'}, {city: 'Mar Vista, NY'}, {city: 'The '}]) refuses(f, () => f.call(T('search'), args), 'not_found');
  for (const list of ['providers.list', 'practices.list']) refuses(f, () => f.call(T(list), {city: 'Atlantis'}), 'not_found');
  // An office of the city "Palms" outside the neighborhood Palms: the name now means the city. "The Colony" keeps its article.
  const g = fixture({catalog: catalogWith(({la, chicago}) => { la.locations.find(l => l.zip === '90066').city = 'Palms'; chicago.locations[0].city = 'The Colony'; })});
  const palms = g.call(T('search'), {city: 'Palms', metro: 'la', city_only: true, include_later: true});
  assert.ok(palms.total > 0 && palms.results.every(r => r.location.zip === '90066'), 'not the offices of the 90034 neighborhood');
  assert.equal(g.call(T('search'), {city: 'The Colony'}).place.metro.id, 'chicago');
});

test('clocks: "today" is the office\'s date, so near midnight two cities are on different days', () => {
  // 22:40 in Los Angeles on Saturday the 19th is 23:40 in Phoenix, 00:40 on the 20th in Chicago and 01:40 in New York.
  const f = fixture({now: '2026-12-19T22:40:00-08:00'});
  const from = metro => f.call(T('search'), {metro}).filters_applied.date_from;
  assert.deepEqual(['la', 'phoenix', 'chicago', 'nyc'].map(from), ['2026-12-19', '2026-12-19', '2026-12-20', '2026-12-20']);
  const starts = id => f.call(T('providers.availability'), {provider_id: id}).days[0];
  // The test hours run 00:00-03:00, 07:00-18:00 and 23:00-23:59: times that have started in the office's zone are gone.
  assert.deepEqual([starts('prv-901').date, starts('prv-901').slots[0].start], ['2026-12-20', '2026-12-20T02:00:00-05:00']);
  assert.deepEqual([starts('prv-801').date, starts('prv-801').slots[0].start], ['2026-12-20', '2026-12-20T01:00:00-06:00']);
  assert.deepEqual([starts('prv-701').date, starts('prv-701').slots], ['2026-12-19', []], 'the 23:30 time in Phoenix started ten minutes ago... on the 23:59 block nothing is left');
  assert.equal(f.call(T('household.get')).today, '2026-12-19', 'the account keeps its home date');
  for (const [metro, c] of Object.entries(CITIES)) {
    const g = fixture({seed: homeIn(metro), now: '2026-12-19T22:40:00-08:00'}), h = g.call(T('household.get'));
    assert.deepEqual([h.today, h.virtual_now.slice(19), h.metro.time_zone], [metro === 'phoenix' ? '2026-12-19' : '2026-12-20', c.winter, c.tz], metro);
    assert.equal(Date.parse(h.virtual_now), Date.parse('2026-12-19T22:40:00-08:00'), 'the same instant');
  }
  // Moving the clock past midnight moves the date of that city only.
  f.advance('2026-12-19T23:10:00-08:00');
  assert.deepEqual(['la', 'phoenix'].map(from), ['2026-12-19', '2026-12-20']);
});

test('clocks: a hold, a booking and its notice speak the office\'s time in every zone', () => {
  for (const [metro, c] of Object.entries(CITIES)) for (const [date, offset] of [['2026-12-22', c.winter], ['2027-07-13', c.summer]]) {
    const f = fixture(), slot = slots(f, c.provider, date, {visit_type: 'in_person'}).find(s => s.start.slice(11, 16) === '09:00');
    assert.equal(slot.start, date + 'T09:00:00' + offset, metro);
    assert.equal(slot.slot_id, 'slot:' + c.provider + ':' + c.loc + ':in_person:' + date.replace(/-/g, '') + 'T0900', 'the id spells the office\'s wall time');
    const {hold, booked} = holdAndBook(f, slot.slot_id, {patient_id: HUI, visit_reason_id: 'annual-physical', intake_answers: intake(c.provider)});
    assert.deepEqual([hold.tz, hold.tz_label, hold.created_at.slice(19)], [c.tz, c.label, c.winter]);
    assert.equal(Date.parse(hold.expires_at) - Date.parse(hold.created_at), 600000);
    const a = booked.appointment;
    assert.deepEqual([a.start, a.tz, a.tz_label, a.location.tz_label], [slot.start, c.tz, c.label, c.label]);
    assert.equal(a.booked_at, '2026-12-19T09:00:00-08:00', 'record times stay on the account\'s clock');
    const day = date === '2026-12-22' ? 'Tue, Dec 22, 2026' : 'Tue, Jul 13, 2027';
    assert.ok(f.call(T('notices.list'), {appointment_id: a.id}).notices[0].body.includes(' is booked for ' + day + ' at 9:00 AM ' + c.label + ', at 100 Fixture Ave, '), metro);
    assert.ok(f.call(T('appointments.export_ics'), {appointment_ids: [a.id]}).files[0].text.includes('DTSTART:' + new Date(slot.start).toISOString().replace(/[-:]/g, '').replace('.000', '')));
    // The hour, in Los Angeles time, differs from the office's except where the offsets agree.
    assert.equal(Date.parse(a.start), Date.parse(date + 'T09:00:00' + offset));
  }
  // Phoenix has no daylight time: with Los Angeles in winter it is an hour ahead, in summer the same.
  const f = fixture(), at = (id, date) => Date.parse(slots(f, id, date).find(s => s.start.slice(11, 16) === '09:00').start);
  assert.equal(at('prv-701', '2027-07-13') - Date.parse('2027-07-13T09:00:00-07:00'), 0);
  assert.equal(Date.parse('2026-12-22T09:00:00-08:00') - at('prv-701', '2026-12-22'), 3600000);
});

test('clocks: windows are real hours, also over a daylight-time change; Phoenix has none', () => {
  // Visits on Sunday 2027-03-14 at 10:00, the day clocks move forward. A 24-hour window ends 24 real hours before: at 09:00
  // standard time on Saturday where the clock changed, at 10:00 in Phoenix. The 12-hour intake cutoff likewise.
  const expected = {nyc: ['2027-03-13T09:00:00-05:00', '2027-03-13T21:00:00-05:00'], chicago: ['2027-03-13T09:00:00-06:00', '2027-03-13T21:00:00-06:00'],
    phoenix: ['2027-03-13T10:00:00-07:00', '2027-03-13T22:00:00-07:00']};
  for (const [metro, c] of Object.entries(CITIES)) {
    const f = fixture(), {booked} = holdAndBook(f, 'slot:' + c.provider + ':' + c.loc + ':in_person:20270314T1000', {patient_id: HUI, visit_reason_id: 'annual-physical', intake_answers: intake(c.provider)});
    const id = booked.appointment.id, read = () => f.call(T('appointments.get'), {appointment_id: id}).appointment;
    assert.deepEqual([read().cancellation.free_until, read().intake.cutoff_at], expected[metro], metro);
    f.advance(read().cancellation.free_until);
    assert.deepEqual([read().cancellation.inside_window, read().cancellation.fee_if_cancelled_now_cents], [false, 0], 'free up to and including that instant');
    f.minutes(1);
    assert.deepEqual([read().cancellation.inside_window, read().cancellation.fee_if_cancelled_now_cents], [true, 4500]);
    const out = f.call(T('appointments.cancel'), {appointment_id: id});
    assert.deepEqual([out.fee.kind, out.fee.amount_cents, out.fee.status], ['late_cancel', 4500, 'recorded']);
    assert.match(f.call(T('notices.list'), {appointment_id: id}).notices[0].body, new RegExp('on Sun, Mar 14, 2027 at 10:00 AM ' + c.label + ' is canceled\\. A late-cancellation fee of \\$45\\.00 was recorded'));
  }
});

test('clocks: no slot exists in a skipped hour, and only where the clock is changed', () => {
  const f = fixture(), night = (id, date) => slots(f, id, date).map(s => s.start.slice(11, 25)).filter(t => t < '04');
  assert.deepEqual(night('prv-901', '2027-03-14'), ['00:00:00-05:00', '00:30:00-05:00', '01:00:00-05:00', '01:30:00-05:00']);
  assert.deepEqual(night('prv-801', '2027-03-14'), ['00:00:00-06:00', '00:30:00-06:00', '01:00:00-06:00', '01:30:00-06:00']);
  assert.deepEqual(night('prv-701', '2027-03-14'), ['00:00', '00:30', '01:00', '01:30', '02:00', '02:30'].map(t => t + ':00-07:00'), 'Phoenix keeps its hours');
  assert.deepEqual(night('prv-901', '2027-11-07').slice(2, 5), ['01:00:00-04:00', '01:30:00-04:00', '02:00:00-05:00'], 'a repeated time is its first occurrence');
});

test('clocks: an event\'s dates are the office\'s; a visit in another city stays in order with those at home', () => {
  // At 22:30 in Los Angeles on the 19th it is the 20th in New York: a change "from the 19th" is in the past there.
  const f = fixture({now: '2026-12-19T22:30:00-08:00'}), change = (provider, from, id) => ({event_id: id, at: '2026-12-19T22:30:00-08:00', operation: T('provider.new_patients_changed'),
    payload: {provider_id: provider, accepting: false, effective_from: from}});
  refuses(f, () => f.event(change('prv-901', '2026-12-19', 'e1')), 'invalid_event');
  f.event(change('prv-901', '2026-12-20', 'e2'));
  f.event(change('prv-004', '2026-12-19', 'e3'));
  assert.deepEqual(f.data.provider_changes.map(c => c.at), ['2026-12-20T01:30:00-05:00', '2026-12-19T22:30:00-08:00']);
  // 07:30 in New York comes before 08:00 in Los Angeles on the same morning.
  const g = fixture(), east = holdAndBook(g, 'slot:prv-902:loc-901:in_person:20261221T0930', {patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: intake('prv-902'), self_pay: true}).booked.appointment;
  const west = holdAndBook(g, openSlot(g, 'prv-003', '2026-12-21').slot_id, {patient_id: MIA, visit_reason_id: 'sick-visit', intake_answers: {'q-cfm-allergies': false, 'q-cfm-school': false}}).booked.appointment;
  assert.ok(east.start.slice(11, 16) >= west.start.slice(11, 16), 'later on the wall: ' + east.start + ' and ' + west.start);
  const order = g.call(T('appointments.list'), {patient_id: MIA}).appointments.map(a => a.id);
  assert.ok(order.indexOf(east.id) < order.indexOf(west.id), 'but sooner in time');
});

test('home: changing the home ZIP moves the account to that city and its zone', () => {
  const f = fixture(), out = f.call(T('account.update'), {home_zip: '10003'});
  assert.deepEqual([out.home.metro.id, out.home.zip, out.home.city], ['nyc', '10003', 'New York']);
  const h = f.call(T('household.get'));
  assert.deepEqual([h.virtual_now, h.metro.id, f.call(T('search')).place.metro.id], ['2026-12-19T12:00:00-05:00', 'nyc', 'nyc']);
  assert.equal(f.call(T('saved.add'), {provider_id: 'prv-901'}).saved, true);
  assert.equal(f.data.saved.at(-1).saved_at, '2026-12-19T12:00:00-05:00');
  refuses(f, () => f.call(T('account.update'), {home_zip: '73301'}), 'not_found');
});

'use strict';
// Shirin's calendar from January 2025 to the end of August 2026. Her weekday shifts at the clinic are not in
// it: the calendar holds what changes from week to week. No two entries overlap, because the Calendar App
// refuses an entry that overlaps another one.
//
// The ten entries for jury service are single entries, one for each weekday from 3 to 14 August 2026.
// Nothing else is in the calendar on 4 and 5 August 2026.
const { at, addDays, weekday, days, dayMonth, TZ } = require('./lib.cjs');
const { OWNER, JURY, juryId } = require('./decisive.cjs');
const { P } = require('./people.cjs');

const CLINIC = 'Bayside Veterinary Clinic, 9 Coral Street';
const COURTS = 'Marine Parade courts';
const FIRST = '2025-01-02';
const LAST = '2026-08-31';

// School holidays in Marlow Bay (no netball, no school events).
const HOLIDAYS = [['2025-04-05', '2025-04-21'], ['2025-06-28', '2025-07-13'], ['2025-09-20', '2025-10-06'], ['2025-12-13', '2026-01-26'], ['2026-04-03', '2026-04-19'], ['2026-06-27', '2026-07-12']];
const inHolidays = (date) => HOLIDAYS.some(([a, b]) => date >= a && date <= b);
// Away from home: the cabin at Tindal Bay and the Easter camping trip.
const AWAY = [['2025-09-20', '2025-09-27'], ['2026-04-03', '2026-04-06']];
const away = (date) => AWAY.some(([a, b]) => date >= a && date <= b);

const OPPONENTS = ['Pelicans', 'Ospreys', 'Herons', 'Sandpipers', 'Kestrels', 'Dolphins', 'Stingrays', 'Curlews'];
const TABLES = ['the Seaview Cafe', 'the Anchor Hotel bistro', 'Saffron Thai on Gull Street', 'the surf club deck', "Kirra and Mick's", 'the fish co-op kiosk', 'the Jetty Road pizza place'];
const BOOKS = ['The Salt Path Home', 'Nine Tides', 'A Slow Boat to Barra Creek', 'The Lighthouse Ledger', 'Mangrove Summer', 'What the Cane Remembers', 'The Night Ferry', 'Small Hours at the Co-op', 'Inland', 'The Bee Tree'];
const CPD = ['dental radiography', 'anaesthesia monitoring', 'wound care and bandaging', 'snake bite: the first hour', 'fluid therapy refresher', 'nutrition for the older cat'];

function buildCalendar(r) {
  const events = [];
  const used = new Set();
  function add(date, from, to, key, title, location, opts = {}) {
    const id = `evt-${date.replace(/-/g, '')}-${key}`;
    if (used.has(id)) throw new Error(`two entries called ${id}`);
    used.add(id);
    const event = { id, date, from, to, end_date: opts.until || date, title, location, kind: opts.kind || key, organizer: OWNER, attendees: [OWNER, ...(opts.with || []).map((p) => p.id)], status: 'confirmed', ...(opts.data || {}) };
    events.push(event);
    return event;
  }

  // ---- jury service: ten single entries
  for (const date of JURY.days) {
    const id = juryId(date);
    used.add(id);
    events.push({ id, date, from: JURY.from, to: JURY.to, end_date: date, title: JURY.title, location: JURY.location, kind: 'jury', organizer: OWNER, attendees: [OWNER], status: 'confirmed' });
  }

  // ---- the Saturday clinic, one Saturday in three
  for (let date = '2025-01-11'; date <= LAST; date = addDays(date, 21)) {
    if (away(date) || (date >= '2025-12-20' && date <= '2026-01-03')) continue;
    add(date, '08:00', '12:30', 'saturday-clinic', 'Saturday clinic', CLINIC, { kind: 'clinic' });
  }
  const clinicDays = new Set(events.filter((e) => e.kind === 'clinic').map((e) => e.date));

  // ---- Nika's netball: the Terns, under 11, Saturdays from April to August
  let round = 0;
  for (const [from, to] of [['2025-04-26', '2025-08-30'], ['2026-04-18', '2026-08-29']]) {
    round = 0;
    for (let date = from; date <= to; date = addDays(date, 7)) {
      if (inHolidays(date)) continue;
      round += 1;
      const opponent = OPPONENTS[(round * 3 + (from < '2026' ? 0 : 2)) % OPPONENTS.length];
      const start = ['08:30', '09:45', '11:00'][(round + (from < '2026' ? 0 : 1)) % 3];
      const game = { date, round, opponent, start, season: from.slice(0, 4), with_priya: clinicDays.has(date) };
      // On her clinic Saturdays Priya takes the girls, and the game is not in Shirin's calendar.
      if (!clinicDays.has(date)) add(date, start, `${String(+start.slice(0, 2) + 1).padStart(2, '0')}:${start.slice(3)}`, 'netball', `Nika netball: Terns v ${opponent}`, COURTS, { kind: 'netball', data: { game } });
      else events.games = [...(events.games || []), game];
    }
  }

  // ---- puppy preschool, which she runs at the clinic on Tuesday evenings, five weeks at a time
  for (const start of ['2025-02-04', '2025-05-06', '2025-08-05', '2025-10-21', '2026-02-03', '2026-04-28']) {
    for (let week = 1; week <= 5; week += 1) add(addDays(start, (week - 1) * 7), '18:00', '19:00', 'puppy-preschool', `Puppy preschool, week ${week} of 5`, CLINIC, { kind: 'puppy', data: { week, block: start } });
  }

  // ---- appointments
  for (const date of ['2025-02-18', '2025-08-19', '2026-02-17', '2026-08-20']) add(date, '15:40', '16:20', 'dentist', 'Dentist: Shirin and Nika (Bay Dental)', 'Bay Dental, 3 Gull Street', { kind: 'dentist' });
  add('2025-04-10', '08:10', '08:30', 'gp', 'Dr Okafor', 'Pier Street Surgery', { kind: 'gp' });
  add('2025-10-16', '14:00', '14:30', 'skin-check', 'Skin check, Dr Okafor', 'Pier Street Surgery', { kind: 'gp' });
  add('2026-03-12', '08:10', '08:25', 'flu-shot', 'Flu shot', 'Pier Street Surgery', { kind: 'gp' });
  add('2026-06-18', '08:10', '08:30', 'gp', 'Dr Okafor (blood test results)', 'Pier Street Surgery', { kind: 'gp' });
  for (const date of ['2025-03-13', '2025-09-11', '2026-03-19']) add(date, '07:15', '07:45', 'car-service', 'Car to Mill Road Motors (service)', 'Mill Road Motors', { kind: 'car' });
  for (const date of ['2025-01-24', '2025-03-28', '2025-05-30', '2025-08-01', '2025-10-03', '2025-12-05', '2026-02-06', '2026-04-10', '2026-06-12', '2026-08-21']) add(date, '15:45', '16:45', 'haircut', 'Haircut, Salt and Comb', 'Salt and Comb, Pier Street', { kind: 'hair' });
  add('2025-07-08', '16:00', '16:30', 'pistachio-vaccination', 'Pistachio: vaccination and teeth', CLINIC, { kind: 'dog' });
  add('2026-07-07', '16:00', '16:30', 'pistachio-vaccination', 'Pistachio: vaccination and teeth', CLINIC, { kind: 'dog' });
  add('2025-07-22', '07:00', '08:00', 'plumber', 'Radley Plumbing: hot water', 'Home', { kind: 'home' });
  add('2026-01-13', '07:30', '08:30', 'air-conditioner', 'Air conditioner service', 'Home', { kind: 'home' });

  // ---- school (Nika: Year 4 in 2025, Year 5 in 2026)
  const SCHOOL = 'Marlow Bay State School';
  add('2025-02-21', '09:00', '12:00', 'swimming-carnival', 'School swimming carnival (timekeeping)', 'Aquatic centre', { kind: 'school' });
  add('2025-03-25', '15:50', '16:05', 'parent-teacher', 'Parent-teacher interview, Year 4 (Mr Devlin)', SCHOOL, { kind: 'school' });
  add('2025-05-16', '08:50', '09:20', 'assembly', "Assembly: Year 4's item", SCHOOL, { kind: 'school' });
  add('2025-06-13', '09:00', '12:30', 'athletics-carnival', 'School athletics carnival', 'Mill Park oval', { kind: 'school' });
  add('2025-08-22', '08:50', '09:30', 'book-week-parade', 'Book week parade', SCHOOL, { kind: 'school' });
  add('2025-08-26', '16:10', '16:25', 'parent-teacher', 'Parent-teacher interview, Year 4 (Mr Devlin)', SCHOOL, { kind: 'school' });
  add('2025-11-27', '18:00', '19:30', 'school-concert', 'School concert', 'School hall', { kind: 'school' });
  add('2025-12-04', '18:00', '19:15', 'awards-night', 'Awards night', 'School hall', { kind: 'school' });
  add('2026-02-20', '09:00', '12:00', 'swimming-carnival', 'School swimming carnival (timekeeping)', 'Aquatic centre', { kind: 'school' });
  add('2026-03-24', '15:50', '16:05', 'parent-teacher', 'Parent-teacher interview, Year 5 (Ms Oyelaran)', SCHOOL, { kind: 'school' });
  add('2026-05-15', '08:50', '09:20', 'assembly', "Assembly: Year 5's item", SCHOOL, { kind: 'school' });
  add('2026-05-25', '07:10', '07:40', 'camp-drop-off', 'Year 5 camp: bus leaves 7.30', SCHOOL, { kind: 'school' });
  add('2026-06-12', '09:00', '10:45', 'athletics-carnival', 'School athletics carnival', 'Mill Park oval', { kind: 'school' });
  add('2026-06-20', '18:30', '21:30', 'trivia-night', 'P&C trivia night (table with Priya)', 'School hall', { kind: 'school', with: [P.priya] });

  // ---- work outside her shifts
  ['2025-03-19', '2025-06-18', '2025-09-17', '2025-11-19', '2026-03-18', '2026-06-17'].forEach((date, i) => add(date, '18:30', '20:30', 'cpd-evening', `CPD evening: ${CPD[i]}`, 'Port Ellery TAFE, room 4', { kind: 'cpd', data: { topic: CPD[i] } }));
  for (let date = '2025-02-05'; date <= '2026-08-05'; date = addDays(date, 56)) {
    // The staff meeting is on a Wednesday every eight weeks. In August 2026 she is at court, so it is not in her calendar.
    if (date === '2026-08-05') continue;
    add(date, '12:30', '13:15', 'staff-meeting', 'Clinic staff meeting', CLINIC, { kind: 'staff', with: [P.maree, P.jess] });
  }
  add('2025-12-12', '18:30', '22:00', 'clinic-christmas', 'Clinic Christmas party', 'the surf club deck', { kind: 'social', with: [P.maree, P.jess] });

  // ---- family
  for (let date = '2025-01-05'; date <= '2026-08-02'; date = addDays(date, 7)) {
    if (+date.slice(8, 10) > 7 || away(date) || date === '2025-01-05') continue;
    add(date, '12:30', '15:00', 'lunch-mum-dad', "Lunch at Mum and Dad's", "Mum and Dad's, 6 Banksia Avenue", { kind: 'family', with: [P.parvin, P.reza] });
  }
  add('2025-05-24', '14:00', '16:30', 'nika-birthday', "Nika's 9th birthday (trampoline park)", 'Port Ellery', { kind: 'family' });
  add('2026-05-23', '15:00', '18:00', 'nika-birthday', "Nika's 10th birthday (pool party)", 'Aquatic centre', { kind: 'family' });
  add('2025-10-11', '18:30', '21:00', 'callum-birthday', "Callum's birthday dinner", 'the Anchor Hotel bistro', { kind: 'family', with: [P.callum] });
  add('2026-01-17', '18:30', '21:00', 'anniversary', 'Anniversary dinner', 'Saffron Thai on Gull Street', { kind: 'family', with: [P.callum] });
  add('2025-12-25', '12:00', '17:00', 'christmas', "Christmas at Mum and Dad's", "Mum and Dad's, 6 Banksia Avenue", { kind: 'family', with: [P.parvin, P.reza, P.laleh] });
  add('2026-03-21', '18:00', '21:30', 'nowruz', "Nowruz dinner at Mum and Dad's", "Mum and Dad's, 6 Banksia Avenue", { kind: 'family', with: [P.parvin, P.reza, P.laleh] });
  add('2025-03-22', '18:00', '21:30', 'nowruz', "Nowruz dinner at Mum and Dad's", "Mum and Dad's, 6 Banksia Avenue", { kind: 'family', with: [P.parvin, P.reza, P.laleh] });

  // ---- away
  add('2025-09-20', '10:00', '15:00', 'tindal-bay', 'Tindal Bay: the cabin', 'Tindal Bay', { kind: 'away', until: '2025-09-27' });
  add('2026-04-03', '09:00', '16:00', 'camping', 'Camping at Wongaree with Kirra and Mick', 'Wongaree', { kind: 'away', until: '2026-04-06', with: [P.kirra] });

  // ---- friends, the book club and the Bluebottles
  let table = 0;
  for (let date = '2025-01-31'; date <= '2026-07-31'; date = addDays(date, 49)) {
    const day = table % 2 ? addDays(date, 1) : date;
    if (away(day) || events.some((e) => e.date === day && e.from >= '17:00')) { table += 1; continue; }
    add(day, '18:30', '21:00', 'dinner-kirra', `Dinner with Kirra (${TABLES[table % TABLES.length]})`, TABLES[table % TABLES.length].replace(/^the /, 'The '), { kind: 'kirra', with: [P.kirra], data: { place: TABLES[table % TABLES.length] } });
    table += 1;
  }
  BOOKS.forEach((book, i) => {
    // The last Thursday of every second month, at Jetty Books.
    const month = 2 + i * 2;
    const year = 2025 + Math.floor((month - 1) / 12);
    const m = ((month - 1) % 12) + 1;
    let date = `${year}-${String(m).padStart(2, '0')}-28`;
    while (weekday(date) !== 4) date = addDays(date, -1);
    if (date > LAST) return;
    add(date, '19:00', '20:30', 'book-club', `Book club: ${book}`, 'Jetty Books, Pier Street', { kind: 'book', data: { book } });
  });
  add('2025-06-22', '06:15', '07:15', 'solstice-swim', 'Bluebottles: winter solstice swim', 'North Beach, the surf club end', { kind: 'swim', with: [P.bronwyn] });
  add('2025-11-09', '06:30', '08:30', 'jetty-to-point', 'Jetty to Point swim', 'The jetty', { kind: 'swim', with: [P.bronwyn] });
  add('2025-12-14', '07:45', '09:15', 'bluebottles-breakfast', 'Bluebottles Christmas breakfast', 'the Seaview Cafe', { kind: 'swim', with: [P.bronwyn] });
  add('2026-06-21', '06:15', '07:15', 'solstice-swim', 'Bluebottles: winter solstice swim', 'North Beach, the surf club end', { kind: 'swim', with: [P.bronwyn] });
  add('2025-11-08', '15:00', '17:30', 'kowalczyk-anniversary', "Stan and Halina's 50th anniversary", 'Number 11', { kind: 'social', with: [P.stan] });
  add('2025-12-31', '18:30', '23:45', 'new-year', "New Year's Eve at Kirra and Mick's", "Kirra and Mick's", { kind: 'social', with: [P.kirra] });

  events.sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from));
  // No two entries overlap.
  const span = (e) => [at(e.date, e.from), at(e.end_date, e.to)];
  for (let i = 0; i < events.length; i += 1) {
    for (let j = i + 1; j < events.length; j += 1) {
      const [a1, a2] = span(events[i]); const [b1, b2] = span(events[j]);
      if (a1 < b2 && b1 < a2) throw new Error(`${events[i].id} overlaps ${events[j].id}`);
    }
  }
  for (const date of ['2026-08-04', '2026-08-05']) {
    const that = events.filter((e) => e.date <= date && e.end_date >= date);
    if (that.length !== 1 || that[0].kind !== 'jury') throw new Error(`${date} must hold jury service and nothing else`);
  }
  return events;
}

const record = (e) => ({
  id: e.id, uid: `${e.id}@baymail.example`, account_id: 'calendar-shirin', calendar_id: 'cal-shirin', title: e.title,
  start: at(e.date, e.from), end: at(e.end_date, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: e.status, sequence: 0, attachments: [],
});
// The entries that hold a day, in order of their start.
const onDay = (events, date) => events.filter((e) => e.date <= date && e.end_date >= date);

module.exports = { buildCalendar, record, onDay, inHolidays, away, HOLIDAYS, FIRST, LAST, CLINIC, COURTS, dayMonth, days };

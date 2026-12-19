'use strict';
// Corinne's Calendar from 2 January 2025 to 18 July 2026: her twelve-hour shifts, her daughter's band,
// school and appointments, her father, the camp, friends and errands. Everything from Sunday 28 June
// 2026 on is written by hand below, and the generators place nothing after that day.
// No entry says why the evening at camp exists. "Camp with Dad" is a title, a time and a place, and entries of
// that name also stand on ordinary afternoons at the camp, the next of them on Saturday 18 July 2026.
const { at, addDays, weekday, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');

const FIRST = '2025-01-02';
const LAST = '2026-07-18';
const HAND_FROM = '2026-06-28';
const HOSPITAL = 'Penmarrow Community Hospital';
const SCHOOL = 'Penmarrow Middle School';
const CAMP = 'Pleasant Pond';

// Weeks (named by their Sunday) in which she works no shift: school vacations and her own week off.
const WEEKS_OFF = ['2025-02-16', '2025-04-20', '2025-08-10', '2025-12-21', '2026-02-15', '2026-04-19'];
// Weeks written out because something in her messages depends on them.
const WEEKS_BY_HAND = {
  '2025-06-29': [['2025-06-30', 'day'], ['2025-07-02', 'day']],            // the Fourth of 2025 was a Friday, and she was off
  '2026-05-17': [['2026-05-19', 'day']],                                   // Bev took her Friday night, the 22nd
  '2026-05-24': [['2026-05-26', 'day'], ['2026-05-28', 'day']],            // and she took Bev's Tuesday, the 26th
  '2026-06-21': [['2026-06-23', 'day'], ['2026-06-25', 'day']],
};

function buildCalendar(rand) {
  const events = [];
  const stamp = (d, t) => Date.parse(at(d, t));
  const clash = (d, from, endDate, to) => events.some((e) => e.status !== 'cancelled' && stamp(d, from) < stamp(e.endDate, e.to) && stamp(e.date, e.from) < stamp(endDate, to));

  // key names the kind of entry; it is part of the event ID and is used by the other generators.
  // An entry that would overlap another is not placed: the Calendar App refuses overlapping entries when
  // an agent creates or moves one, so the starting records hold none either.
  function add(d, from, to, key, title, organizer, attendees, location, opts = {}) {
    const endDate = opts.endDate || d;
    if (d < FIRST || d > LAST) return null;
    if (d >= HAND_FROM && !opts.hand) return null;
    if (clash(d, from, endDate, to)) {
      if (opts.hand || opts.must) throw new Error(`entry does not fit: ${d} ${from} ${title}`);
      return null;
    }
    let id = `evt-${d.replace(/-/g, '')}-${key}`;
    for (let n = 2; events.some((e) => e.id === id); n += 1) id = `evt-${d.replace(/-/g, '')}-${key}-${n}`;
    const event = { id, date: d, from, endDate, to, key, title, organizer: organizer.id, attendees: attendees.map((p) => p.id), location, status: 'confirmed' };
    events.push(event);
    return event;
  }
  const C = P.corinne;
  const mine = (d, from, to, key, title, location, opts) => add(d, from, to, key, title, C, [C], location, opts);
  const shift = (d, kind, opts) => (kind === 'night'
    ? add(d, '19:00', '07:00', 'night-shift', 'Night shift', C, [C], HOSPITAL, { ...opts, endDate: addDays(d, 1) })
    : add(d, '07:00', '19:00', 'day-shift', 'Day shift', C, [C], HOSPITAL, opts));

  // ------------------------------------------------------------ the days around the two sessions, by hand
  const H = { hand: true };
  shift('2026-07-02', 'day', H);
  mine('2026-07-03', '15:30', '17:00', 'parade-rehearsal', 'Lucie: parade rehearsal', SCHOOL, H);
  mine('2026-07-04', '10:00', '11:30', 'parade', 'Parade (Lucie marching)', 'Main Street, Penmarrow', H);
  add('2026-07-04', '11:45', '12:45', 'barbecue', 'Chicken barbecue with Dad', C, [C, P.raymond], 'Penmarrow Fire Station', H);
  add('2026-07-04', '13:00', '16:00', 'pool-party', "Pool party at the Tremblays'", P.nadine, [P.nadine, C], 'Gull Hill Road', H);
  add('2026-07-04', '18:30', '00:30', 'camp-with-dad', 'Camp with Dad', C, [C, P.raymond], CAMP, { ...H, endDate: '2026-07-05' });
  shift('2026-07-05', 'night', H);
  shift('2026-07-08', 'day', H);
  shift('2026-07-10', 'day', H);
  add('2026-07-12', '16:30', '18:30', 'sunday-dinner', "Sunday dinner at Dad's", P.raymond, [P.raymond, C], '41 Wharf Street', H);
  add('2026-07-18', '15:00', '20:00', 'camp-with-dad', 'Camp with Dad', C, [C, P.raymond], CAMP, H);

  // ------------------------------------------------------------ dated entries, placed before the shifts so that her shifts go around them
  const M = { must: true };
  // The Fourth of 2025: the same day, a year earlier.
  mine('2025-07-04', '10:00', '11:30', 'parade', 'Parade (Lucie marching)', 'Main Street, Penmarrow', M);
  add('2025-07-04', '13:00', '16:00', 'pool-party', "Pool party at the Tremblays'", P.nadine, [P.nadine, C], 'Gull Hill Road', M);
  add('2025-07-04', '18:30', '00:30', 'camp-with-dad', 'Camp with Dad', C, [C, P.raymond], CAMP, { ...M, endDate: '2025-07-05' });

  // Her father's 75th: the surprise at the Grange hall, the day before his birthday dinner.
  add('2025-03-08', '17:00', '21:00', 'surprise-party', "Dad's surprise party", C, [C, P.colette, P.denis], 'Penmarrow Grange hall', M);

  // Lucie's band and school.
  for (const [d, title] of [['2025-05-15', 'Spring concert (Lucie)'], ['2025-12-11', 'Winter concert (Lucie)'], ['2026-05-14', 'Spring concert (Lucie)']]) mine(d, '18:30', '20:00', 'concert', title, `${SCHOOL}, gym`, M);
  for (const d of ['2025-05-26', '2026-05-25']) mine(d, '10:00', '11:00', 'memorial-parade', 'Memorial Day parade (Lucie marching)', 'Main Street, Penmarrow', M);
  for (const d of ['2025-01-07', '2025-03-04', '2025-05-06', '2025-09-02', '2025-11-04', '2026-01-06', '2026-03-03', '2026-05-05']) mine(d, '18:30', '19:30', 'band-boosters', 'Band boosters meeting', `${SCHOOL}, band room`, M);
  for (const d of ['2025-09-06', '2025-09-13', '2025-09-20', '2025-09-27', '2025-10-04', '2025-10-18', '2025-10-25']) mine(d, '09:00', '10:15', 'soccer', 'Lucie: soccer', 'Town field', M);
  mine('2025-11-20', '16:00', '16:20', 'conference', 'Parent-teacher conference', SCHOOL, M);
  mine('2026-03-19', '16:20', '16:40', 'conference', 'Parent-teacher conference', SCHOOL, M);
  mine('2025-06-18', '11:45', '12:15', 'last-day', 'Lucie: last day of school, noon dismissal', SCHOOL, M);
  mine('2026-06-17', '11:45', '12:15', 'last-day', 'Lucie: last day of school, noon dismissal', SCHOOL, M);
  mine('2025-08-18', '08:30', '09:00', 'band-camp', 'Lucie: band camp, drop-off', SCHOOL, M);
  mine('2025-08-22', '15:00', '15:30', 'band-camp', 'Lucie: band camp, pick-up', SCHOOL, M);
  mine('2025-08-13', '09:30', '10:15', 'eye-exam', 'Lucie: eye exam', 'Dr. Raye, Route 1', M);
  mine('2025-03-15', '17:00', '21:00', 'lucie-birthday', "Lucie's birthday: sleepover at ours", 'Home', M);
  mine('2026-03-14', '14:00', '16:00', 'lucie-birthday', "Lucie's birthday: bowling", 'Harbor Lanes', M);
  // The orthodontist, every eight weeks on a Tuesday.
  for (let d = '2025-01-14'; d < HAND_FROM; d = addDays(d, 56)) mine(d, '15:15', '16:00', 'orthodontist', 'Lucie: orthodontist', 'Dr. Levesque, Route 1', M);
  for (const d of ['2025-04-23', '2025-10-29', '2026-04-29']) mine(d, '15:30', '16:15', 'dentist-lucie', 'Lucie: dentist', 'Harbor Family Dental', M);

  // The camp on Pleasant Pond is her aunt's. It opens on Memorial Day weekend and closes on Columbus Day weekend.
  for (const d of ['2025-05-24', '2026-05-23']) add(d, '09:00', '15:00', 'camp-open', 'Open up camp', P.colette, [P.colette, P.denis, C], CAMP, M);
  add('2025-10-11', '09:00', '14:00', 'camp-close', 'Close up camp', P.colette, [P.colette, P.denis, C], CAMP, M);
  for (const d of ['2025-07-19', '2025-08-09', '2026-06-27']) mine(d, '11:00', '17:00', 'lake-day', 'Lake day (Lucie and Maya)', CAMP, M);
  // Ordinary afternoons at the camp with her father carry the same name as the evening of the fireworks.
  for (const d of ['2025-07-26', '2025-08-23', '2026-06-13']) add(d, '15:00', '20:00', 'camp-with-dad', 'Camp with Dad', C, [C, P.raymond], CAMP, M);

  // Family days.
  add('2025-04-20', '12:30', '16:00', 'easter', "Easter dinner at Colette's", P.colette, [P.colette, P.denis, P.raymond, C], "Colette's", M);
  add('2026-04-05', '12:30', '16:00', 'easter', "Easter dinner at Colette's", P.colette, [P.colette, P.denis, P.raymond, C], "Colette's", M);
  add('2025-11-27', '13:00', '18:00', 'thanksgiving', "Thanksgiving at Colette's", P.colette, [P.colette, P.denis, P.raymond, C], "Colette's", M);
  add('2025-12-24', '16:00', '20:00', 'christmas-eve', "Christmas Eve at Dad's", P.raymond, [P.raymond, P.colette, P.denis, C], '41 Wharf Street', M);
  add('2025-12-25', '12:00', '17:00', 'christmas', "Christmas dinner at Colette's", P.colette, [P.colette, P.denis, P.raymond, C], "Colette's", M);
  add('2026-03-09', '17:30', '19:30', 'dad-birthday', "Dad's birthday dinner", C, [C, P.raymond], 'Home', M);
  add('2025-08-31', '13:00', '17:00', 'cookout', "Labor Day cookout at the Tremblays'", P.nadine, [P.nadine, C], 'Gull Hill Road', M);

  // Her own appointments and errands.
  for (const d of ['2025-04-22', '2025-10-28', '2026-04-28']) mine(d, '08:00', '08:50', 'dentist', 'Dentist', 'Harbor Family Dental', M);
  for (const d of ['2025-03-27', '2025-09-25', '2026-03-26']) mine(d, '08:00', '09:00', 'oil-change', 'Oil change (Harbor Auto)', 'Harbor Auto', M);
  mine('2025-11-13', '08:00', '09:00', 'inspection', 'Inspection sticker (Harbor Auto)', 'Harbor Auto', M);
  mine('2025-09-17', '08:00', '12:00', 'bls', 'BLS renewal class', `${HOSPITAL}, education room`, M);
  for (const d of ['2025-04-09', '2026-04-15']) mine(d, '08:00', '12:00', 'skills-day', 'Respiratory skills day', `${HOSPITAL}, education room`, M);
  for (const d of ['2025-06-10', '2026-06-09']) mine(d, '18:30', '20:30', 'town-meeting', 'Town meeting', 'Penmarrow Grange hall', M);
  mine('2025-11-04', '07:30', '08:00', 'vote', 'Vote', 'Town office', M);
  mine('2025-10-02', '08:00', '10:00', 'furnace', 'Furnace service: be home', 'Home', M);
  for (const d of ['2025-02-07', '2025-05-02', '2025-08-01', '2025-10-17', '2026-01-23', '2026-04-10', '2026-06-19']) add(d, '18:30', '20:30', 'dinner-sylvie', 'Dinner with Sylvie', C, [C, P.sylvie], 'Main Street', M);
  for (let d = '2025-01-24'; d < HAND_FROM; d = addDays(d, 56)) mine(d, '16:00', '17:00', 'hair', 'Hair (Kim)', 'Shear Delight, Main Street', M);
  for (const d of ['2025-01-15', '2025-03-19', '2025-05-21', '2025-09-17', '2025-11-19', '2026-01-21', '2026-03-18', '2026-05-20']) add(d, '19:00', '20:30', 'book-club', 'Book club', P.nadine, [P.nadine, C], "Nadine's", M);

  // ------------------------------------------------------------ her shifts
  // Twelve hours, 07:00 to 19:00 or 19:00 to 07:00. A four-week block holds two weeks of two day shifts,
  // one week of two night shifts and one light week of a single day shift.
  let week = 0;
  for (let sunday = '2024-12-29'; sunday < HAND_FROM; sunday = addDays(sunday, 7), week += 1) {
    if (WEEKS_OFF.includes(sunday)) continue;
    if (WEEKS_BY_HAND[sunday]) { for (const [d, kind] of WEEKS_BY_HAND[sunday]) shift(d, kind, { must: true }); continue; }
    const day = (n) => addDays(sunday, n);
    const place = (candidates, kind, used) => {
      for (const n of candidates) {
        if (used.includes(n) || used.includes(n - 1) || used.includes(n + 1)) continue;
        if (shift(day(n), kind)) { used.push(n); return true; }
      }
      return false;
    };
    const used = [];
    const block = week % 4;
    if (block === 2) {
      // Two nights in a row, Friday and Saturday when they fit.
      for (const pair of [[5, 6], [4, 5], [3, 4]]) {
        const [a, b] = pair.map(day);
        if (clash(a, '19:00', addDays(a, 1), '07:00') || clash(b, '19:00', addDays(b, 1), '07:00')) continue;
        shift(a, 'night'); shift(b, 'night');
        break;
      }
    } else if (block === 3) {
      place(rand.shuffle([2, 3, 4]), 'day', used);
    } else {
      place(rand.shuffle([1, 2, 3]), 'day', used);
      place(block === 1 ? rand.shuffle([6, 0, 5]) : rand.shuffle([4, 5, 3]), 'day', used);
    }
  }

  // ------------------------------------------------------------ what fits around the shifts
  // Dinner at her father's on the second Sunday of the month. In March 2025 that was his birthday.
  let month = '';
  let sundays = 0;
  for (let d = '2025-01-05'; d < HAND_FROM; d = addDays(d, 7)) {
    if (weekday(d) !== 0) throw new Error(`${d} is not a Sunday`);
    if (d.slice(0, 7) !== month) { month = d.slice(0, 7); sundays = 0; }
    sundays += 1;
    if (sundays !== 2 || d === '2026-03-08') continue;
    add(d, '16:30', '18:30', 'sunday-dinner', d === '2025-03-09' ? "Dad's birthday dinner" : "Sunday dinner at Dad's", P.raymond, [P.raymond, C], '41 Wharf Street');
  }

  events.sort((a, b) => stamp(a.date, a.from) - stamp(b.date, b.from) || (a.id < b.id ? -1 : 1));
  return events;
}

// The record the Calendar App stores.
const record = (e) => ({
  id: e.id, uid: `${e.id}@tidewatermail.example`, account_id: 'calendar-corinne', calendar_id: 'cal-corinne', title: e.title,
  start: at(e.date, e.from), end: at(e.endDate, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: e.status, sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, FIRST, LAST, HAND_FROM };

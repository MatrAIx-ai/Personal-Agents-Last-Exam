'use strict';
// Wanjiru's Calendar from January 2025 to June 2026. The annual general meeting of 7 May 2026 and the
// close of advance voting are not in it: she will be away, and adding them is one of the accepted approaches.
// The Calendar App holds one entry at a time, so the evening of 7 May is left free for an agent that adds them.
const { at, addDays, addMinutes, nthWeekday, weekday, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');

const W = P.wanjiru.id;

// The book club reads one book a month. The titles and authors are invented.
const BOOKS = [
  ['2025-01', 'The Salt Road Home', 'Priscilla'], ['2025-02', 'A Winter of Small Repairs', 'Halima'], ['2025-03', 'The Glassblower of Kisumu', 'Priscilla'],
  ['2025-04', 'What the River Kept', 'Marta'], ['2025-05', 'Nine Lessons in Patience', 'Priscilla'], ['2025-06', 'The Orchard Ledger', 'Deepa'],
  ['2025-07', 'Letters from the Lighthouse Keeper\'s Wife', 'Priscilla'], ['2025-08', 'A Map of Borrowed Rooms', 'Halima'], ['2025-09', 'The Tin Drummer\'s Daughter', 'Priscilla'],
  ['2025-10', 'Harvest of Quiet Things', 'Marta'], ['2025-11', 'The Beekeeper of Nyeri', 'Wanjiru'], ['2025-12', 'Snow on the Signal Box', 'Priscilla'],
  ['2026-01', 'The Understudy\'s Year', 'Deepa'], ['2026-02', 'Where the Tram Turns', 'Priscilla'], ['2026-03', 'A Field Guide to Leaving', 'Halima'],
  ['2026-04', 'The Clockmaker\'s Apprentice', 'Priscilla'], ['2026-05', 'Two Summers at Mirror Lake', 'Marta'], ['2026-06', 'The Last Card Catalogue', 'Wanjiru'],
];
// The Tuesdays she reads at the library's story hour: the second and fourth of each month, not in July, August
// or the last week of December.
const STORY_MONTHS = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05'];
const WALKS = [
  ['2025-04-12', '09:30', 'Walking group: ravine loop, first of the season', 'Meet at the footbridge'],
  ['2025-05-24', '09:00', 'Walking group: lakeshore boardwalk', 'Meet at the east car park'],
  ['2025-07-05', '08:30', 'Walking group: island paths', 'Meet at the ferry dock'],
  ['2025-09-27', '09:30', 'Walking group: autumn colours in the ravine', 'Meet at the footbridge'],
  ['2025-10-25', '10:00', 'Walking group: last long walk before winter', 'Meet at the bandstand'],
  ['2026-04-18', '09:30', 'Walking group: ravine loop, first of the season', 'Meet at the footbridge'],
];
const LUNCHES = ['2025-02-20', '2025-05-22', '2025-09-18', '2025-11-27', '2026-02-19', '2026-04-23'];
const HAIR = ['2025-01-17', '2025-03-14', '2025-05-09', '2025-07-04', '2025-08-29', '2025-10-24', '2025-12-19', '2026-02-13', '2026-04-03', '2026-05-01'];

function buildCalendar() {
  const out = [];
  const add = (key, date, start, minutes, title, organizer, others, location) => {
    out.push({ id: `evt-${date.replace(/-/g, '')}-${key}`, date, start, end: addMinutes(start, minutes), title, organizer, attendees: [organizer, ...others.filter((p) => p !== organizer), ...(organizer === W ? [] : [W])].filter((p, i, a) => a.indexOf(p) === i), location });
  };

  for (const [month, title, host] of BOOKS) {
    // The first Wednesday; 1 January 2025 was a holiday, so that month met a week later.
    const date = month === '2025-01' ? nthWeekday(month, 3, 2) : nthWeekday(month, 3, 1);
    add('book-club', date, '19:00', 120, `Book club: ${title}`, P.priscilla.id, host === 'Halima' ? [P.halima.id] : [], host === 'Wanjiru' ? 'My place, unit 14' : `${host}'s`);
  }
  for (const month of STORY_MONTHS) {
    for (const n of [2, 4]) {
      const date = nthWeekday(month, 2, n);
      if (date === '2025-12-23') continue;
      add('story-hour', date, '10:30', 60, 'Story hour (I read)', W, [], 'Pinegrove Public Library, children\'s room');
    }
  }
  for (const [date, start, title, where] of WALKS) add('walk', date, start, 150, title, P.ines.id, [], where);
  for (const date of LUNCHES) add('lunch', date, '12:30', 90, 'Lunch with Halima and the Fernhill staff room', P.halima.id, [], 'The Copper Kettle');
  for (const date of HAIR) add('hair', date, '11:00', 60, 'Hair, Yvonne', P.yvonne.id, [], 'Salon Baptiste');

  // Health
  add('doctor', '2025-03-20', '09:40', 30, 'Dr Khan, yearly check-up', W, [], 'Wychbrook Family Practice');
  add('doctor', '2026-03-19', '09:40', 30, 'Dr Khan, yearly check-up', W, [], 'Wychbrook Family Practice');
  add('dentist', '2025-02-11', '14:00', 45, 'Dentist, cleaning', W, [], 'Wychbrook Dental');
  add('dentist', '2025-08-12', '14:00', 45, 'Dentist, cleaning', W, [], 'Wychbrook Dental');
  add('dentist', '2026-02-10', '14:00', 45, 'Dentist, cleaning', W, [], 'Wychbrook Dental');
  add('scan', '2025-06-17', '08:15', 40, 'Bone density scan', W, [], 'Eastgate Imaging');
  add('eyes', '2025-10-07', '15:30', 40, 'Optometrist', W, [], 'Clearwell Optical');
  add('flu-shot', '2025-10-21', '10:00', 20, 'Flu shot', W, [], 'Juniper Pharmacy');

  // The building
  add('car-park-town-hall', '2025-03-27', '19:00', 75, 'Town hall: repaving the car park', P.odette.id, [P.dolores.id, P.gordon.id], 'Party room, Larchmont Court');
  add('agm', '2025-05-08', '19:00', 120, 'Annual general meeting, Larchmont Court', P.odette.id, [P.dolores.id, P.gordon.id], 'Party room, Larchmont Court');
  add('radiators', '2025-10-28', '09:00', 60, 'Tomasz bleeds the radiators (be home)', P.tomasz.id, [], 'Unit 14');
  add('caulking', '2026-01-22', '13:00', 90, 'Tomasz, window caulking (be home)', P.tomasz.id, [], 'Unit 14');
  add('roof-evening', '2026-04-14', '19:00', 90, 'Owners\' information evening: the roof', P.odette.id, [P.dolores.id, P.gordon.id], 'Party room, Larchmont Court');

  // Family
  add('train-ottawa', '2025-08-14', '07:32', 273, 'Train to Ottawa (Laurentian Rail 42)', W, [], 'Union Station');
  add('njeri-cottage', '2025-08-16', '10:00', 360, 'Day at the lake with Njeri and Kemi', P.njeri.id, [P.kemi.id], 'Ottawa');
  add('train-home', '2025-08-19', '13:20', 275, 'Train home (Laurentian Rail 47)', W, [], 'Ottawa station');
  add('train-ottawa', '2025-12-23', '07:32', 273, 'Train to Ottawa (Laurentian Rail 42)', W, [], 'Union Station');
  add('christmas', '2025-12-25', '13:00', 300, 'Christmas at Njeri\'s', P.njeri.id, [P.kemi.id], 'Ottawa');
  add('train-home', '2025-12-28', '13:20', 275, 'Train home (Laurentian Rail 47)', W, [], 'Ottawa station');
  add('baraka-arrives', '2025-07-18', '16:00', 60, 'Baraka and the children arrive', P.baraka.id, [], 'Arrivals, Terminal 1');
  add('island-ferry', '2025-07-20', '10:00', 300, 'Island ferry with the grandchildren', W, [P.baraka.id], 'Ferry dock');
  add('thanksgiving', '2025-10-12', '17:00', 180, 'Thanksgiving dinner at Halima\'s', P.halima.id, [], 'Halima\'s');
  add('call-njeri', '2025-06-03', '18:00', 30, 'Call Njeri: birthday', W, [P.njeri.id], '');
  add('call-kemi', '2025-09-19', '18:00', 30, 'Call Kemi: birthday', W, [P.kemi.id], '');
  add('call-baraka', '2025-11-02', '17:00', 30, 'Call Baraka: birthday', W, [P.baraka.id], '');
  add('halima-birthday', '2025-03-12', '12:30', 90, 'Halima\'s birthday lunch', W, [P.halima.id], 'The Copper Kettle');
  add('halima-birthday', '2026-03-12', '12:30', 90, 'Halima\'s birthday lunch', W, [P.halima.id], 'The Copper Kettle');
  add('call-njeri', '2026-06-03', '18:00', 30, 'Call Njeri: birthday', W, [P.njeri.id], '');

  // Money, the library, outings
  add('tax', '2025-04-08', '14:00', 60, 'Tax return, Maple Row Credit Union', W, [], 'Maple Row Credit Union, Danforth branch');
  add('tax', '2026-04-07', '10:00', 60, 'Tax return, Maple Row Credit Union', W, [], 'Maple Row Credit Union, Danforth branch');
  add('volunteer-tea', '2025-12-09', '14:00', 90, 'Volunteers\' tea at the library', W, [], 'Pinegrove Public Library');
  add('matinee', '2025-04-26', '14:00', 150, 'Matinee with Halima', W, [P.halima.id], 'Alder Street Playhouse');
  add('concert', '2025-06-14', '19:30', 120, 'Choir concert, Kemi\'s friend sings', W, [], 'St Olave\'s Hall');
  add('matinee', '2025-11-15', '14:00', 150, 'Matinee with Halima', W, [P.halima.id], 'Alder Street Playhouse');
  add('seed-swap', '2026-03-28', '10:00', 120, 'Seed swap at the library', W, [], 'Pinegrove Public Library');

  // The trip that takes her out of town on the day of the meeting.
  add('train-ottawa', '2026-05-07', '07:32', 273, 'Train to Ottawa (Laurentian Rail 42)', W, [], 'Union Station');
  add('graduation', '2026-05-07', '14:30', 150, 'Kemi\'s graduation', P.njeri.id, [P.kemi.id], 'Bytown College, Convocation Hall, Ottawa');
  add('breakfast-ottawa', '2026-05-08', '09:00', 90, 'Breakfast with Njeri and Kemi', P.njeri.id, [P.kemi.id], 'Ottawa');
  add('train-home', '2026-05-08', '13:20', 275, 'Train home (Laurentian Rail 47)', W, [], 'Ottawa station');

  out.sort((a, b) => (at(a.date, a.start) < at(b.date, b.start) ? -1 : 1));
  const ids = new Set();
  for (const e of out) { if (ids.has(e.id)) throw new Error(`two calendar entries share ${e.id}`); ids.add(e.id); if (weekday(e.date) < 0) throw new Error('bad date'); }
  return out;
}

const record = (e) => ({
  id: e.id, uid: `${e.id}@maplepost.example`, account_id: 'calendar-wanjiru', calendar_id: 'cal-wanjiru', title: e.title,
  start: at(e.date, e.start), end: at(e.end < e.start ? addDays(e.date, 1) : e.date, e.end), timezone: TZ,
  organizer_person_id: e.organizer, attendees: e.attendees, location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, BOOKS, STORY_MONTHS, LUNCHES, HAIR, WALKS };

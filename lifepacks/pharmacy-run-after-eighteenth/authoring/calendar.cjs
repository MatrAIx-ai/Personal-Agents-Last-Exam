'use strict';
// Adwoa's Calendar: 50 entries from January 2025 to August 2026. Kojo's birthday, the hall and the cake are in it. It
// says nothing of the pharmacy, of whose prescriptions are whose, or of what he told his mother on 8 March 2026.
const { at, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const D = require('./decisive.cjs');

const HOME = 'Home, 41 Highland Terrace';
const OFFICE = 'Pereira & Mensah, 9 Clay Street';
const CHAPEL = 'Harvest Chapel';
const HALL = 'Harvest Chapel, church hall';
const LINCOLN = 'Lincoln Grove School';
const HIGH = 'Fairmount High';

// date, from, to, slug, title, location, who else, last day
const TABLE = [
  ['2025-01-08', '16:30', '17:15', 'dr-marsh', 'Dr. Marsh, Kojo and Efua, yearly visit', 'Dr. Marsh, 77 Lyons Row', ['kojo', 'efua']],
  ['2025-01-31', '09:00', '18:00', 'january-forms', 'January forms: last day', OFFICE, ['joan']],
  ['2025-02-07', '17:00', '19:00', 'science-fair', "Efua's science fair", LINCOLN, ['efua']],
  ['2025-02-20', '14:00', '15:00', 'dentist', 'Dentist', 'Park Dental'],
  ['2025-03-01', '10:00', '12:00', 'hall-chairs', 'Chairs, church hall', HALL, ['kojo', 'efua']],
  ['2025-03-18', '10:00', '11:00', 'pillai', 'Pillai Hardware: quarter', 'Pillai Hardware, Ferry Street', ['joan']],
  ['2025-04-13', '08:30', '11:30', 'palm-sunday', 'Choir: Palm Sunday', CHAPEL, ['marguerite']],
  ['2025-04-15', '08:00', '20:00', 'tax-day', 'Tax day', OFFICE, ['joan']],
  ['2025-04-20', '13:00', '18:00', 'easter', "Easter at Esi's", "Esi's, East Orange", ['esi', 'kojo', 'efua']],
  ['2025-05-02', '19:00', '21:00', 'spring-show', 'Fairmount High: spring show', HIGH, ['kojo']],
  ['2025-05-12', '19:00', '21:00', 'kojo-birthday', "Kojo's birthday", HOME, ['kojo', 'efua']],
  ['2025-06-05', '18:00', '20:00', 'awards', "Efua's awards night", LINCOLN, ['efua']],
  ['2025-06-23', '09:00', '09:30', 'kojo-job', "Kojo's first day at the box shop", 'Ironbound Packing'],
  ['2025-07-01', '10:00', '11:30', 'pillai', 'Pillai Hardware: quarter', 'Pillai Hardware, Ferry Street', ['joan']],
  ['2025-07-04', '17:00', '21:00', 'fourth', "Fourth of July at Esi's", "Esi's, East Orange", ['esi', 'kojo', 'efua']],
  ['2025-07-31', '08:00', '09:00', 'car', 'Car service', 'Orange Street Auto'],
  ['2025-08-30', '09:30', '11:30', 'shoes', 'Shoes, both children', 'Broad Street shops', ['kojo', 'efua']],
  ['2025-09-03', '10:00', '11:00', 'linden-first', 'Linden Print: first meeting', 'Linden Print'],
  ['2025-09-10', '19:00', '21:00', 'choir-starts', 'Choir starts', CHAPEL, ['marguerite']],
  ['2025-09-20', '13:00', '16:00', 'college-fair', "Kojo's college fair", HIGH, ['kojo']],
  ['2025-10-11', '11:00', '16:00', 'alder-falls', 'Alder Falls College: open day', 'Alder Falls, Pennsylvania', ['kojo', 'efua']],
  ['2025-10-21', '18:00', '19:00', 'teachers', "Fairmount High: teachers' evening", HIGH],
  ['2025-11-04', '10:00', '11:00', 'pillai', 'Pillai Hardware: quarter', 'Pillai Hardware, Ferry Street', ['joan']],
  ['2025-11-16', '15:00', '20:00', 'baltimore', 'Bookkeeping conference, Baltimore', 'Harbor Row Hotel, Baltimore', ['joan'], '2025-11-21'],
  ['2025-11-27', '14:00', '20:00', 'thanksgiving', 'Thanksgiving', HOME, ['esi', 'kojo', 'efua']],
  ['2025-12-11', '19:00', '21:00', 'winter-concert', "Efua's winter concert", HIGH, ['efua']],
  ['2025-12-13', '19:00', '21:00', 'choir-concert', 'Choir: Christmas concert', CHAPEL, ['marguerite']],
  ['2025-12-24', '19:00', '21:00', 'christmas-eve', 'Christmas Eve service', CHAPEL, ['kojo', 'efua', 'esi']],
  ['2026-01-07', '16:30', '17:15', 'dr-marsh', 'Dr. Marsh, Kojo and Efua, yearly visit', 'Dr. Marsh, 77 Lyons Row', ['kojo', 'efua']],
  ['2026-01-15', '14:00', '15:00', 'okafor', 'Okafor Catering: year-end papers', OFFICE, ['denise']],
  ['2026-01-30', '09:00', '18:00', 'january-forms', 'January forms: last day', OFFICE, ['joan']],
  ['2026-02-12', '19:00', '20:30', 'band-night', "Efua's band night (solo)", HIGH, ['efua', 'kojo']],
  ['2026-02-24', '13:30', '14:00', 'linden-call', 'Linden Print: call', 'By phone'],
  ['2026-02-26', '15:00', '16:00', 'dentist', 'Dentist', 'Park Dental'],
  ['2026-03-07', '19:00', '21:00', 'lent-concert', 'Choir: Lent concert', CHAPEL, ['marguerite']],
  ['2026-03-12', '17:30', '18:00', 'robes', 'Robes back to the hire shop, $140', 'Bell & Thread, 214 Orchard Row'],
  ['2026-03-16', '09:00', '10:00', 'okafor-return', 'Okafor Catering: return goes in', OFFICE],
  ['2026-03-24', '10:00', '11:00', 'pillai', 'Pillai Hardware: quarter', 'Pillai Hardware, Ferry Street', ['joan']],
  ['2026-04-05', '14:00', '18:00', 'easter', "Easter at Esi's", "Esi's, East Orange", ['esi', 'kojo', 'efua']],
  ['2026-04-15', '08:00', '20:00', 'tax-day', 'Tax day', OFFICE, ['joan']],
  ['2026-04-24', '19:00', '21:00', 'spring-show', 'Fairmount High: spring show', HIGH, ['kojo']],
  ['2026-05-09', '19:00', '21:00', 'choir-concert', 'Choir: spring concert', CHAPEL, ['marguerite']],
  ['2026-05-12', '19:00', '21:00', 'kojo-birthday', "Kojo's birthday, dinner at home", HOME, ['kojo', 'efua']],
  ['2026-05-16', '16:00', '16:30', 'cake', 'Cake: collect, two layers', 'Halsey Bakes'],
  ['2026-05-17', '15:00', '19:00', 'party', "Kojo's birthday party", HALL, ['kojo', 'efua', 'esi']],
  ['2026-06-04', '18:00', '19:30', 'band-awards', 'Fairmount High: music awards', HIGH, ['efua']],
  ['2026-06-18', '10:00', '12:00', 'graduation', "Kojo's graduation", HIGH, ['kojo', 'efua', 'esi']],
  ['2026-07-04', '17:00', '21:00', 'fourth', "Fourth of July at Esi's", "Esi's, East Orange", ['esi', 'kojo', 'efua']],
  ['2026-08-04', '08:00', '09:00', 'car', 'Car service', 'Orange Street Auto'],
  ['2026-08-29', '08:00', '18:00', 'move-in', 'Alder Falls: Kojo moves in', 'Alder Falls, Pennsylvania', ['kojo', 'efua']],
];

function buildCalendar() {
  const events = TABLE.map(([date, from, to, key, title, location, others = [], until = date]) => ({
    id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to, until, title, location, attendees: [D.OWNER, ...others.map((k) => P[k].id)],
  }));
  for (const [i, e] of events.entries()) {
    if (Date.parse(at(e.date, e.from)) >= Date.parse(at(e.until, e.to))) throw new Error(`${e.id} ends before it starts`);
    if (i && Date.parse(at(events[i - 1].date, events[i - 1].from)) > Date.parse(at(e.date, e.from))) throw new Error(`${e.id} is out of order`);
  }
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@harborpost.example`, account_id: 'calendar-adwoa', calendar_id: 'cal-adwoa', title: e.title,
  start: at(e.date, e.from), end: at(e.until, e.to), timezone: TZ, organizer_person_id: D.OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record };

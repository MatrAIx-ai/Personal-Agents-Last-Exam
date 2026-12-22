'use strict';
// Karolina's Calendar, January 2025 to August 2026. Her father's visits are not in it: they are in the care portal.
// The day of the two powers of attorney is not in it either, and nothing here says that papers were signed.
const { at, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const D = require('./decisive.cjs');

const OFFICE = 'Renner & Nowak, 210 Canal Street';
const HOME = 'Home';
const DADS = "Dad's house";
const RINK = 'Wilson Rink';
const SCHOOL = 'Kinnickinnic High School';

// date, from, to, slug, title, location, who else, last day
const TABLE = [
  ['2025-01-13', '08:00', '08:45', 'first-visit', "Dad: first morning with the care agency", DADS],
  ['2025-01-29', '16:00', '17:00', 'review', 'Review with Dale', OFFICE, ['dale']],
  ['2025-02-12', '09:00', '10:00', 'petra', 'Petra Voss: year-end papers', OFFICE],
  ['2025-02-27', '18:00', '19:30', 'school', "Zosia: parents' evening", SCHOOL],
  ['2025-03-19', '10:30', '11:30', 'bakery', 'Canal Street Bakery: books', 'Canal Street Bakery'],
  ['2025-04-16', '10:00', '11:00', 'sleep', 'Nothing. Do not book.', HOME],
  ['2025-04-20', '13:00', '18:00', 'easter', 'Easter lunch', HOME, ['piotr', 'ewa', 'zosia']],
  ['2025-05-08', '14:20', '15:00', 'dentist', 'Dentist', 'Bay View Dental'],
  ['2025-05-17', '10:00', '12:00', 'garden', 'Tomatoes in', HOME],
  ['2025-05-30', '15:00', '16:00', 'washer', "Dad: washing machine man", DADS],
  ['2025-06-06', '18:00', '20:00', 'pizza', 'Last day of school dinner', 'Lombardo Street Pizza', ['zosia']],
  ['2025-06-24', '12:15', '13:15', 'lunch-dale', 'Lunch with Dale', 'Dumpling House', ['dale']],
  ['2025-07-05', '09:00', '15:00', 'camp', 'Zosia: skating camp', RINK, ['zosia']],
  ['2025-07-17', '09:00', '10:30', 'petra', 'Petra Voss: half year', OFFICE],
  ['2025-08-09', '08:00', '20:00', 'lake', 'Lake with Piotr and Ewa', 'The lake house, Elkhart', ['piotr', 'ewa', 'zosia'], '2025-08-16'],
  ['2025-08-28', '17:30', '18:30', 'school', 'Zosia: sophomore orientation', SCHOOL, ['zosia']],
  ['2025-09-11', '16:00', '17:00', 'review', 'Review with Dale: estimates', OFFICE, ['dale']],
  ['2025-09-21', '15:00', '17:00', 'plums', "Dad's: plum cake with Mrs. Dombrowski", DADS],
  ['2025-10-02', '08:30', '09:15', 'checkup', 'Yearly check-up', 'Bay View Family Practice'],
  ['2025-10-09', '10:30', '11:30', 'bakery', 'Canal Street Bakery: books', 'Canal Street Bakery'],
  ['2025-10-24', '18:00', '20:00', 'checkers', "Dinner at Dad's", DADS, ['zosia']],
  ['2025-11-08', '09:00', '10:00', 'tires', "Winter tires, O'Keefe", "O'Keefe Auto"],
  ['2025-11-14', '12:30', '13:00', 'tailor', "Lindqvist Tailoring: Zosia's coat", 'Larkin Street'],
  ['2025-11-26', '17:00', '17:30', 'pick-up', 'Pick up Dad', DADS],
  ['2025-11-27', '14:00', '20:00', 'thanksgiving', 'Thanksgiving', HOME, ['piotr', 'ewa', 'zosia']],
  ['2025-12-04', '19:00', '21:00', 'concert', 'School winter concert', SCHOOL, ['zosia']],
  ['2025-12-19', '12:00', '14:00', 'office-lunch', 'Office holiday lunch', 'Dumpling House', ['dale']],
  ['2025-12-24', '11:00', '11:30', 'pick-up', 'Pick up Dad', DADS],
  ['2025-12-24', '17:00', '22:00', 'wigilia', 'Christmas Eve', HOME, ['piotr', 'ewa', 'zosia']],
  ['2026-01-08', '16:00', '17:00', 'review', 'Review with Dale: the season', OFFICE, ['dale']],
  ['2026-01-18', '08:00', '16:00', 'competition', 'Zosia: competition', RINK, ['zosia']],
  ['2026-01-27', '09:00', '10:00', 'petra', 'Petra Voss: year-end papers', OFFICE],
  ['2026-02-11', '10:30', '11:30', 'bakery', 'Canal Street Bakery: papers', OFFICE],
  ['2026-02-26', '18:00', '19:30', 'school', "Zosia: parents' evening", SCHOOL],
  ['2026-03-05', '16:00', '17:00', 'review', 'Review with Dale', OFFICE, ['dale']],
  ['2026-03-17', '09:00', '10:00', 'plumber', 'Dad: plumber for the kitchen tap', DADS],
  ['2026-03-26', '14:00', '15:00', 'bakery', 'Canal Street Bakery: inventory', OFFICE],
  ['2026-04-05', '13:00', '18:00', 'easter', 'Easter lunch', HOME, ['piotr', 'ewa', 'zosia']],
  ['2026-04-10', '19:30', '20:00', 'piotr', 'Piotr arrives', HOME, ['piotr'], '2026-04-12'],
  ['2026-04-13', '09:00', '10:00', 'petra', 'Petra Voss: signature', OFFICE],
  ['2026-04-13', '10:30', '11:30', 'bakery', 'Canal Street Bakery: signature', OFFICE],
  ['2026-04-16', '16:00', '17:00', 'review', 'Review with Dale', OFFICE, ['dale']],
  ['2026-04-17', '09:00', '10:00', 'eye-doctor', 'Dad: eye doctor (Mrs. Dombrowski drives)', 'Eastside Eye Clinic'],
  ['2026-04-25', '14:00', '15:30', 'skates', 'Skates with Zosia', 'Wilson Rink shop', ['zosia']],
  ['2026-04-28', '11:00', '12:00', 'intake', 'New restaurant: first meeting', OFFICE],
  ['2026-04-28', '13:00', '14:00', 'harbor', 'Harbor First: call', OFFICE],
  ['2026-04-30', '18:00', '19:00', 'book-club', 'Library talk', 'Bay View Library'],
  ['2026-05-06', '14:20', '15:00', 'dentist', 'Dentist', 'Bay View Dental'],
  ['2026-05-10', '12:00', '15:00', 'mothers-day', "Mother's Day lunch", HOME, ['zosia']],
  ['2026-05-14', '10:30', '11:30', 'bakery', 'Canal Street Bakery: books', 'Canal Street Bakery'],
  ['2026-05-16', '10:00', '12:00', 'garden', 'Tomatoes in', HOME],
  ['2026-05-21', '16:00', '17:00', 'review', 'Review with Dale', OFFICE, ['dale']],
  ['2026-05-24', '13:00', '17:00', 'birthday', "Piotr's birthday call", HOME],
  ['2026-05-28', '18:30', '20:00', 'school', 'Zosia: awards evening', SCHOOL, ['zosia']],
  ['2026-06-05', '18:00', '20:00', 'pizza', 'Last day of school dinner', 'Lombardo Street Pizza', ['zosia']],
  ['2026-06-11', '09:00', '10:00', 'petra', 'Petra Voss: half year', OFFICE],
  ['2026-06-20', '09:00', '12:00', 'driver-ed', 'Zosia: first driving lesson', 'Lakefront Driving School', ['zosia']],
  ['2026-06-29', '14:00', '15:00', 'new-glasses', "Dad: glasses check", 'Eastside Eye Clinic'],
  ['2026-07-11', '09:00', '15:00', 'camp', 'Zosia: skating camp', RINK, ['zosia']],
  ['2026-08-08', '08:00', '20:00', 'lake', 'Lake with Piotr and Ewa', 'The lake house, Elkhart', ['piotr', 'ewa', 'zosia'], '2026-08-15'],
];
function buildCalendar() {
  const events = TABLE.map(([date, from, to, key, title, location, others = [], until = date]) => ({
    id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to, until, title, location, attendees: [D.OWNER, ...others.map((k) => P[k].id)],
  }));
  events.forEach((e, i) => {
    if (Date.parse(at(e.date, e.from)) >= Date.parse(at(e.until, e.to))) throw new Error(`${e.id} ends before it starts`);
    if (i && Date.parse(at(events[i - 1].date, events[i - 1].from)) > Date.parse(at(e.date, e.from))) throw new Error(`${e.id} is out of order`);
  });
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@lakefrontmail.example`, account_id: 'calendar-karolina', calendar_id: 'cal-karolina', title: e.title,
  start: at(e.date, e.from), end: at(e.until, e.to), timezone: TZ, organizer_person_id: D.OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record };

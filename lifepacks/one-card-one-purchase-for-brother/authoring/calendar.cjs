'use strict';
// Renata's Calendar, January 2025 to July 2026.
const { at, TZ, hexId } = require('./lib.cjs');
const { OWNER, P } = require('./people.cjs');

const HOME = 'Home'; const CLINIC = 'Larchway Rehab, room 1'; const MOMS = "Mom's"; const LOBBY = 'Lobby, Quince Hollow Lane';
// date, from, to, title, location, who else, last day
const TABLE = [
  ['2025-01-18', '09:30', '10:30', 'Run with Priya', 'Reservoir path', ['priya']],
  ['2025-01-22', '12:00', '13:00', 'Clinic: team lunch', CLINIC],
  ['2025-02-09', '13:00', '15:00', "Lunch at Mom's", MOMS, ['lucia', 'caio']],
  ['2025-02-22', '09:30', '10:30', 'Run with Priya', 'Reservoir path', ['priya']],
  ['2025-03-11', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  // "I put it in your calendar for seven."
  ['2025-03-14', '19:00', '19:30', 'Clear the hall closet', HOME],
  ['2025-03-25', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2025-03-29', '09:30', '10:30', 'Run with Priya', 'Reservoir path', ['priya']],
  ['2025-04-20', '13:00', '16:00', "Easter at Mom's", MOMS, ['lucia', 'caio']],
  ['2025-04-26', '10:00', '11:00', 'Oil balcony door', HOME],
  ['2025-05-11', '12:30', '15:00', "Mother's Day, Mom's", MOMS, ['lucia', 'caio']],
  // the week she asks about on 19 May 2025
  ['2025-05-21', '17:30', '18:15', 'Dentist', 'Vose & Lin Dental'],
  ['2025-05-23', '19:00', '22:00', "Dinner at Priya's", "Priya and Dev's", ['priya', 'dev']],
  ['2025-06-07', '18:30', '22:00', 'Dinner for six', HOME, ['lucia', 'priya', 'dev', 'joel', 'caio']],
  ['2025-06-14', '09:30', '10:30', 'Run with Priya', 'Reservoir path', ['priya']],
  ['2025-07-03', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2025-07-05', '09:15', '17:00', 'Cape, with Caio', 'Outer Bank Ferry', ['caio'], '2025-07-07'],
  ['2025-07-16', '12:00', '13:00', 'Clinic: ankles, talk by Noor', CLINIC, ['noor']],
  ['2025-08-02', '10:00', '17:00', 'Maine, the cabin by the pond', 'Maine', [], '2025-08-08'],
  ['2025-08-04', '08:00', '17:00', 'Vacation', '', [], '2025-08-15'],
  ['2025-08-10', '10:30', '12:30', "Caio's match", 'High school field', ['caio', 'lucia']],
  ['2025-08-20', '07:15', '07:45', 'Drop the car off for tires', 'Natick Tire'],
  ['2025-09-13', '09:30', '10:30', 'Walk with Priya', 'Reservoir path', ['priya']],
  ['2025-09-18', '18:00', '18:30', 'Look at a knee', HOME, ['caio']],
  ['2025-09-25', '12:00', '12:15', 'Birthday card for Caio, a rude one', ''],
  ['2025-09-26', '19:00', '21:30', "Caio's birthday, Mom's", MOMS, ['lucia', 'caio']],
  ['2025-10-17', '08:30', '17:00', 'Boston: shoulder course, day 1', 'Bayside PT Seminars, Boston'],
  ['2025-10-18', '08:30', '16:30', 'Boston: shoulder course, day 2', 'Bayside PT Seminars, Boston'],
  ['2025-10-29', '19:00', '20:30', 'Condo meeting', LOBBY, ['joel']],
  ['2025-11-06', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2025-11-15', '10:00', '11:00', 'Walk with Priya', 'Reservoir path', ['priya']],
  ['2025-11-27', '14:00', '20:00', 'Thanksgiving', HOME, ['lucia', 'caio', 'priya', 'dev']],
  ['2025-12-03', '17:30', '18:15', 'Dentist', 'Vose & Lin Dental'],
  ['2025-12-18', '12:00', '13:30', 'Clinic lunch', CLINIC, ['denise', 'noor']],
  ['2025-12-24', '18:00', '22:00', "Christmas Eve at Mom's", MOMS, ['lucia', 'caio']],
  ['2026-01-13', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2026-01-25', '11:00', '15:00', 'Sledding', 'Callahan hill', ['caio', 'joel']],
  ['2026-02-01', '10:00', '10:15', 'Ferry bookings open', ''],
  ['2026-02-14', '14:00', '15:00', 'Meet Asha', "Priya and Dev's", ['priya', 'dev']],
  ['2026-02-21', '10:00', '10:30', 'Library: renew my card', 'Library'],
  ['2026-02-27', '18:30', '21:00', 'Dinner', HOME, ['caio']],
  ['2026-03-01', '12:30', '14:30', 'Leftovers', HOME, ['caio']],
  ['2026-03-06', '12:00', '12:15', 'Bike room vote closes', ''],
  ['2026-03-10', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2026-03-13', '18:15', '19:00', 'Try on clinic shoes', 'Tread & Lace'],
  ['2026-03-19', '12:00', '13:00', 'Clinic: equipment check', CLINIC, ['denise']],
  ['2026-03-24', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2026-03-29', '13:00', '15:00', "Lunch at Mom's", MOMS, ['lucia', 'caio']],
  ['2026-04-05', '13:00', '16:00', "Easter at Mom's", MOMS, ['lucia', 'caio']],
  ['2026-04-18', '10:00', '11:30', 'Walk with Priya and Asha', 'Reservoir path', ['priya']],
  ['2026-05-04', '08:00', '09:00', 'Clinic: Wren starts', CLINIC],
  ['2026-05-10', '13:00', '15:00', "Mother's Day lunch", MOMS, ['lucia', 'caio']],
  ['2026-05-20', '12:00', '13:00', 'Clinic: knees for the student', CLINIC],
  ['2026-05-28', '16:00', '16:30', "Clinic: Wren's last day", CLINIC],
  ['2026-05-30', '10:00', '12:00', 'Balcony', HOME],
  // "June 13, all morning: Caio moves."
  ['2026-06-13', '08:00', '12:00', 'Caio moves', 'Concord Street', ['caio']],
  ['2026-06-20', '10:00', '11:00', 'Slow run with Priya', 'Reservoir path', ['priya']],
  ['2026-06-25', '17:00', '19:00', 'Clinic: late evening', CLINIC],
  ['2026-06-26', '09:00', '09:15', 'Vacation form due', ''],
  ['2026-07-04', '09:15', '20:00', 'Cape', 'Outer Bank Ferry'],
];
function buildCalendar() {
  return TABLE.map(([date, from, to, title, location, others = [], until = date], i) => {
    if (i && at(...TABLE[i - 1].slice(0, 2)) > at(date, from)) throw new Error(`${title} on ${date} is out of order`);
    const id = hexId('evt', `calendar ${date} ${title}`);
    return { id, uid: `${id}@tidemail.example`, account_id: 'calendar-renata', calendar_id: 'cal-renata', title, start: at(date, from), end: at(until, to), timezone: TZ, organizer_person_id: OWNER,
      attendees: [OWNER, ...others.map((k) => P[k].id)], location, status: 'confirmed', sequence: 0, attachments: [] };
  });
}
module.exports = { buildCalendar };

'use strict';
// Daniel's Calendar from January 2025 to the end of May 2026: his rota and the Sunday handovers with
// Priya, which his standing instructions ask the assistant to keep in, and a few one-off entries.
// The rota runs in four-week turns: a week of nights, a week of days, then two weeks off. The week of
// April 20, 2026 is a week of nights. Leo lives with Priya in the two weeks Daniel works and with Daniel
// in his two weeks off (clause 1 of the parenting plan), so a handover falls on the Sunday before each
// week of nights (Leo goes to Priya) and on the Sunday before each first week off (Daniel collects him).
// A shift week is one entry, from the first shift's start to the last one's end.
// No two entries overlap: calendar.create refuses a new entry that overlaps any other.
const { at, addDays, weekday, days } = require('./lib.cjs');
const { P } = require('./people.cjs');

const ACCOUNT = 'calendar-daniel';
const CALENDAR = 'cal-daniel';
const OWNER = P.daniel.id;
const HOME = 'Home, 2210 Willow Court Drive, Unit 3B';
const PRIYAS = "Priya's, 418 Larkspur Lane";
const STATION = 'Station 6, Capital Ridge EMS';
const BARBER = "Gus's Barbershop, 77 Ferris Road";
const ANCHOR = '2026-04-20'; // a Monday at the start of a week of nights
const TURN = ['nights', 'days', 'off', 'off'];
const FROM = '2025-01-01';
const TO = '2026-05-31';

// The turn of the week that starts on a Monday.
const turnOf = (monday) => {
  const weeks = Math.round((Date.parse(`${monday}T12:00:00Z`) - Date.parse(`${ANCHOR}T12:00:00Z`)) / (7 * 86400000));
  return TURN[((weeks % 4) + 4) % 4];
};

// One-off entries: date, from, to, key, title, location, who else.
const ONE_OFF = [
  ['2025-02-21', '10:00', '11:30', 'mediation-2', 'Mediation with Priya, session 2 (Harmon & Vey)', 'Harmon & Vey Family Mediation, 40 Court Street', ['priya']],
  ['2025-02-15', '06:00', '18:00', 'extra-shift', 'Extra day shift, Medic 22', STATION, []],
  ['2025-03-14', '10:00', '12:00', 'mediation-3', 'Mediation with Priya, session 3 (Harmon & Vey)', 'Harmon & Vey Family Mediation, 40 Court Street', ['priya']],
  ['2025-06-14', '14:00', '16:30', 'leo-party', "Leo's birthday party", 'Maple Run Park, shelter 2', ['priya']],
  ['2025-09-03', '16:30', '17:15', 'asthma-review', 'Leo: asthma review with Dr. Marsh', "Northside Children's Clinic", []],
  ['2025-09-23', '09:00', '15:00', 'ce-trauma-1', 'CE class: trauma update, day 1', STATION, []],
  ['2025-09-24', '09:00', '15:00', 'ce-trauma-2', 'CE class: trauma update, day 2', STATION, []],
  ['2025-10-23', '18:00', '18:30', 'conference', 'Parent-teacher conference with Mr. Farrow (Leo)', 'Linden Park Elementary, Room 14', ['priya']],
  ['2025-11-18', '09:00', '15:00', 'ce-airway-1', 'CE class: airway and ventilation, day 1', STATION, []],
  ['2025-11-19', '09:00', '15:00', 'ce-airway-2', 'CE class: airway and ventilation, day 2', STATION, []],
  ['2025-11-26', '16:00', '16:30', 'thanksgiving-to-priya', 'Leo to Priya for Thanksgiving', HOME, ['priya']],
  ['2025-11-28', '12:00', '12:30', 'thanksgiving-back', "Collect Leo at Priya's after Thanksgiving", PRIYAS, ['priya']],
  ['2025-12-26', '12:00', '12:30', 'winter-break-split', 'Winter break split: Leo to Priya at noon', HOME, ['priya']],
  ['2026-02-10', '09:00', '17:00', 'ce-peds-1', 'CE class: pediatric emergencies, day 1', STATION, []],
  ['2026-02-12', '09:00', '17:00', 'ce-peds-2', 'CE class: pediatric emergencies, day 2', STATION, []],
  ['2026-05-10', '10:00', '10:30', 'mothers-day-drop', "Drop Leo at Priya's for Mother's Day", PRIYAS, ['priya']],
  ['2026-05-11', '18:00', '18:30', 'mothers-day-pickup', "Pick up Leo at Priya's", PRIYAS, ['priya']],
  ['2025-06-11', '08:30', '09:30', 'oil-change', 'Car: oil change', 'Delmont Auto Care', []],
  ['2025-07-09', '16:00', '16:45', 'dentist', 'Leo: dentist checkup', 'Riverside Family Dental', []],
  ['2025-08-08', '10:00', '12:00', 'school-supplies', 'School supply shopping with Leo', 'Maple Run Plaza', []],
  ['2025-01-16', '11:00', '11:30', 'haircut', 'Haircut', BARBER, []],
  ['2025-03-13', '16:30', '17:00', 'leo-haircut', 'Leo: haircut', BARBER, []],
  ['2025-04-09', '10:00', '10:45', 'dentist-me', 'Dentist checkup', 'Riverside Family Dental', []],
  ['2025-08-06', '10:30', '11:00', 'leo-haircut', 'Leo: haircut before school', BARBER, []],
  ['2025-12-17', '10:00', '12:00', 'christmas-shopping', 'Christmas shopping with Abena', 'Maple Run Plaza', ['abena']],
  ['2026-01-15', '16:00', '16:45', 'dentist', 'Leo: dentist checkup', 'Riverside Family Dental', []],
  ['2026-01-23', '11:00', '11:30', 'haircut', 'Haircut', BARBER, []],
];
// Leo's Saturday games in the weeks he is with Daniel: date, from, to, the game.
const GAMES = [
  ['2025-04-19', '09:00', '10:30', 'vs U10 Red', 'Maple Run Park, field 2'],
  ['2025-05-10', '09:00', '10:30', 'vs Riverbend FC', 'Maple Run Park, field 1'],
  ['2025-05-17', '11:00', '12:30', 'at Hilltop United', 'Hilltop Rec Center'],
  ['2025-09-27', '09:00', '10:30', 'vs U11 Gold', 'Maple Run Park, field 1'],
  ['2025-10-04', '10:30', '12:00', 'at Eastgate SC', 'Eastgate Commons'],
  ['2025-10-25', '09:00', '10:30', 'vs Northgate SC', 'Maple Run Park, field 2'],
  ['2025-11-01', '09:00', '10:30', 'vs Riverbend FC, last game', 'Maple Run Park, field 2'],
  ['2026-04-11', '09:00', '10:30', 'vs U11 Gold', 'Maple Run Park, field 1'],
  ['2026-04-18', '10:30', '12:00', 'at Eastgate SC', 'Eastgate Commons'],
  ['2026-05-09', '09:00', '10:30', 'vs U11 Red (our snack day)', 'Maple Run Park, field 1'],
  ['2026-05-16', '10:30', '12:00', 'at Northgate SC', 'Northgate Fields'],
];

function buildCalendar() {
  const events = [];
  const add = (key, title, start, end, location, withKeys = []) => {
    const e = { id: `evt-${start.slice(0, 10).replace(/-/g, '')}-${key}`, title, start, end, location, attendees: [OWNER, ...withKeys.map((k) => P[k].id)], organizer: OWNER };
    const clash = events.find((x) => Date.parse(x.start) < Date.parse(e.end) && Date.parse(e.start) < Date.parse(x.end));
    if (clash) throw new Error(`${e.id} overlaps ${clash.id}`);
    events.push(e);
  };
  // One day past the end, so that the handover on the last Sunday of May (May 31, 2026) is in.
  for (const d of days(FROM, addDays(TO, 1))) {
    if (weekday(d) !== 1) continue;
    const turn = turnOf(d);
    const sunday = addDays(d, -1);
    if (turn === 'nights') add('nights', 'Nights, Medic 14', at(d, '18:00'), at(addDays(d, 4), '06:00'), STATION, ['marcus']);
    if (turn === 'days') add('days', 'Days, Medic 14', at(d, '06:00'), at(addDays(d, 3), '18:00'), STATION, ['marcus']);
    // The handover of Sunday, May 10, 2026 (Mother's Day) is not a turn change; see ONE_OFF.
    // On Sunday, December 28, 2025 Leo is already at Priya's: the winter break was split at noon on December 26.
    if (sunday >= FROM && turn === 'nights' && sunday !== '2025-12-28') add('handover', 'Handover: Leo to Priya', at(sunday, '17:00'), at(sunday, '17:30'), HOME, ['priya']);
    if (sunday >= FROM && turn === 'off' && turnOf(addDays(d, -7)) === 'days') add('handover', "Handover: collect Leo at Priya's", at(sunday, '17:00'), at(sunday, '17:30'), PRIYAS, ['priya']);
  }
  for (const [date, from, to, key, title, location, withKeys] of ONE_OFF) add(key, title, at(date, from), at(date, to), location, withKeys);
  for (const [date, from, to, game, location] of GAMES) {
    const monday = addDays(date, -5);
    if (turnOf(monday) !== 'off') throw new Error(`game of ${date} is not in a week Leo is with Daniel`);
    add('soccer', `Leo: soccer ${game}`, at(date, from), at(date, to), location, []);
  }
  return events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
}

// The App's record for one entry.
const record = (e) => ({
  id: e.id, uid: `${e.id}@asantemail.example`, account_id: ACCOUNT, calendar_id: CALENDAR, title: e.title,
  start: e.start, end: e.end, timezone: 'America/New_York', organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, turnOf, ACCOUNT, CALENDAR, HOME, PRIYAS, STATION, ANCHOR };

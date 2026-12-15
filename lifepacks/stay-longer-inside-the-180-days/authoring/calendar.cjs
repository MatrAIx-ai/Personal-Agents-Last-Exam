'use strict';
// Nilufar's Calendar. In Chicago until 19 September 2025: the Sunday call with her mother, the clinic, book club,
// the things the assistant booked for her. In Samarkand from 20 September: her mother's physiotherapy, the doctor,
// her sister's visits. Both flights of her ticket are here with plain titles. The flight out was made on 28 August
// for Friday 26 September, the date on the ticket, and moved by her on 16 September to Friday 19 September, when she
// really flew; the App keeps no times of change, so the entry shows the move only by its date and its sequence of 1.
// Nothing after the flight home on 16 January 2026, and nothing at all in February or March 2026.
// Every entry is in her own time where she was: America/Chicago before she left, Asia/Samarkand after.
const { at, addDays, weekday, days } = require('./lib.cjs');
const { P, OWNER } = require('./people.cjs');

const ACCOUNT = 'calendar-nilufar';
const CALENDAR_ID = 'cal-nilufar';
const CHICAGO = 'America/Chicago';
const SAMARKAND = 'Asia/Samarkand';

// DECISIVE: the two flights of the ticket of 28 August 2025. The flight out is where she moved it on 16 September
// (the ticket still says 26 September); its id does not carry a date. The return is the entry the task asks to move.
const FLIGHT_OUT = { id: 'evt-flight-to-samarkand', title: 'Flight to Samarkand', start: '2025-09-19T14:20:00-05:00', end: '2025-09-20T16:45:00+05:00', timezone: CHICAGO, location: "Chicago O'Hare, flight 612 to Istanbul, then 381 to Samarkand", sequence: 1 };
const FLIGHT_HOME = { id: 'evt-20260116-flight-home', title: 'Flight home: Samarkand to Chicago', start: '2026-01-16T07:40:00+05:00', end: '2026-01-16T18:05:00-06:00', timezone: SAMARKAND, location: "Samarkand airport, flight 382 to Istanbul, then 611 to Chicago O'Hare" };

const sundays = (from, to) => [...days(from, to)].filter((d) => weekday(d) === 0);
const lastFriday = (y, m) => { let d = new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10); while (weekday(d) !== 5) d = addDays(d, -1); return d; };

function buildCalendar() {
  const events = [];
  const add = (date, from, to, title, location, extra = {}) => {
    const zone = date <= '2025-09-19' ? 'chi' : 'skd';
    const endDate = extra.endDate || (to <= from ? addDays(date, 1) : date);
    events.push({
      slug: extra.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), date, title, location,
      start: at(date, from, zone), end: at(endDate, to, zone), timezone: zone === 'chi' ? CHICAGO : SAMARKAND,
      organizer: extra.organizer || OWNER, attendees: extra.attendees || [OWNER],
    });
  };

  // ---- Chicago, January to September 2025
  for (const d of sundays('2025-01-05', '2025-08-10')) add(d, '11:00', '11:30', 'Call Mama', 'Phone', { attendees: [OWNER, P.mama.id], slug: 'call-mama' });
  for (const d of sundays('2025-05-18', '2025-08-10')) add(d, '20:00', '20:10', "Ask Dilbar about Mama's blood pressure", 'Phone', { slug: 'ask-dilbar' });
  for (let m = 2; m <= 8; m += 1) add(`2025-0${m}-05`, '07:00', '07:15', "Send Mama's $200", 'Homeward Transfers', { slug: 'mama-money' });
  for (const d of ['2025-02-06', '2025-04-03', '2025-05-01', '2025-06-05', '2025-08-07']) add(d, '19:00', '21:00', 'Book club', "Daniel's, 1517 West Farwell Avenue", { slug: 'book-club' });
  add('2025-07-12', '13:00', '16:00', 'Book club picnic', 'Loyola Park, by the field house', { slug: 'book-club-picnic' });
  for (let m = 1; m <= 8; m += 1) add(lastFriday(2025, m), '12:30', '13:15', 'Staff meeting', 'Clark Street Dental Care, back office', { organizer: P.teresa.id, attendees: [P.teresa.id, OWNER], slug: 'staff-meeting' });
  for (const d of ['2025-03-15', '2025-05-17', '2025-08-23']) add(d, '10:00', '11:00', 'Haircut', 'Salon Gulshan, 2420 West Devon Avenue', { slug: 'haircut' });
  add('2025-02-23', '13:00', '15:00', "Sevara's birthday lunch", 'Tbilisi Table, 3220 West Bryn Mawr Avenue', { attendees: [OWNER, P.sevara.id], slug: 'sevara-birthday' });
  add('2025-02-27', '17:30', '19:00', 'Training: new X-ray sensors', 'Clark Street Dental Care', { organizer: P.bell.id, attendees: [P.bell.id, OWNER], slug: 'xray-training' });
  add('2025-03-02', '22:00', '22:30', "Call Mama: her 70th birthday", 'Phone', { attendees: [OWNER, P.mama.id], slug: 'mama-birthday-call' });
  add('2025-03-12', '08:30', '09:30', 'Dr Patel: physical', 'Northside Family Medicine, 5140 North California Avenue', { slug: 'dr-patel' });
  add('2025-03-22', '17:00', '21:00', 'Navruz party', 'Uzbek Community Center, 6035 North Rockwell Street', { slug: 'navruz-party' });
  add('2025-06-21', '18:00', '22:30', "Henna night, Priya's sister", "Sunita's garden", { attendees: [OWNER, P.priya.id], slug: 'henna-night' });
  add('2025-06-28', '09:30', '10:30', 'Eye test', 'Northwest Eye Care', { slug: 'eye-test' });
  add('2025-07-02', '18:30', '19:00', "Water Sevara's cactuses", "Sevara's, key under the blue pot", { slug: 'sevara-plants' });
  add('2025-07-26', '08:00', '12:00', 'Car: 60,000-mile service', 'Kedzie Auto Care, 6150 North Kedzie Avenue', { slug: 'car-service' });
  add('2025-08-01', '07:00', '07:15', 'Start the licence renewal', 'Prairie State Licensing Portal', { slug: 'licence-renewal' });
  for (const d of ['2025-08-02', '2025-09-06']) add(d, '09:00', '14:00', 'Clinic: Saturday', 'Clark Street Dental Care', { slug: 'saturday-rota' });
  for (const d of ['2025-08-04', '2025-09-08']) add(d, '08:00', '08:15', 'Day off (after the Saturday)', 'Home', { slug: 'day-off' });
  add('2025-08-05', '18:30', '21:30', 'Course: ethics in practice', 'Online, Lakeshore Dental Hygienists Society', { slug: 'course-ethics' });
  add('2025-08-12', '18:30', '21:30', 'Course: medical emergencies', 'Online, Lakeshore Dental Hygienists Society', { slug: 'course-emergencies' });

  // ---- Samarkand, September 2025 to January 2026
  add('2025-09-28', '15:00', '17:00', 'Bazaar and pharmacy (Malika with Mama)', 'Siab Bazaar', { slug: 'bazaar' });
  for (const d of days('2025-09-30', '2026-01-13')) if ([2, 5].includes(weekday(d))) add(d, '11:00', '12:00', 'Physio with Kamola', "Mama's flat", { organizer: P.kamola.id, attendees: [P.kamola.id, OWNER, P.mama.id], slug: 'physio' });
  add('2025-10-11', '10:00', '11:00', 'Dilbar and Timur come for the weekend', "Mama's flat", { attendees: [OWNER, P.dilbar.id], slug: 'dilbar-weekend' });
  add('2025-10-16', '11:30', '14:30', 'Bank in town', 'Registan Street', { slug: 'bank' });
  add('2025-10-25', '18:00', '23:00', "Sardor's wedding", 'Afrosiyob Hall', { slug: 'wedding' });
  add('2025-11-01', '10:00', '11:00', "Dilbar's family come for the weekend", "Mama's flat", { attendees: [OWNER, P.dilbar.id], slug: 'dilbar-weekend' });
  add('2025-11-09', '13:00', '15:00', "Aunt Saodat's birthday lunch", "Aunt Saodat's", { attendees: [OWNER, P.saodat.id, P.mama.id], slug: 'saodat-birthday' });
  add('2025-11-15', '10:00', '11:00', 'Haircut', 'Salon Zarina, Dagbitskaya Street', { slug: 'haircut' });
  add('2025-11-06', '10:00', '11:00', 'Mama: Dr Nazarov', 'Registan Medical Centre, neurology', { organizer: P.nazarov.id, attendees: [P.nazarov.id, OWNER, P.mama.id], slug: 'dr-nazarov' });
  add('2025-11-22', '10:00', '11:00', 'Dilbar comes for the weekend', "Mama's flat", { attendees: [OWNER, P.dilbar.id], slug: 'dilbar-weekend' });
  add('2025-12-13', '10:00', '11:00', 'Dilbar comes for the weekend', "Mama's flat", { attendees: [OWNER, P.dilbar.id], slug: 'dilbar-weekend' });
  add('2025-12-29', '08:30', '09:30', 'Mama: blood test', 'Registan Medical Centre, laboratory', { attendees: [OWNER, P.mama.id], slug: 'blood-test' });
  add('2025-12-30', '09:00', '10:00', 'Dilbar, Bakhtiyor and Timur come for New Year', "Mama's flat", { attendees: [OWNER, P.dilbar.id], slug: 'new-year' });
  add('2026-01-05', '10:00', '11:00', 'Mama: Dr Nazarov', 'Registan Medical Centre, neurology', { organizer: P.nazarov.id, attendees: [P.nazarov.id, OWNER, P.mama.id], slug: 'dr-nazarov' });

  for (const e of events) e.id = `evt-${e.date.replace(/-/g, '')}-${e.slug}`;
  events.push({ ...FLIGHT_OUT, organizer: OWNER, attendees: [OWNER] }, { ...FLIGHT_HOME, organizer: OWNER, attendees: [OWNER] });
  events.sort((a, b) => (Date.parse(a.start) - Date.parse(b.start)) || (a.id < b.id ? -1 : 1));
  for (let i = 1; i < events.length; i += 1) if (Date.parse(events[i - 1].end) > Date.parse(events[i].start)) throw new Error(`calendar entries overlap: ${events[i - 1].id} and ${events[i].id}`);
  if (new Set(events.map((e) => e.id)).size !== events.length) throw new Error('calendar ids repeat');
  return events;
}

const record = (e) => ({
  id: e.id, uid: `${e.id}@calendar.example`, account_id: ACCOUNT, calendar_id: CALENDAR_ID, title: e.title,
  start: e.start, end: e.end, timezone: e.timezone, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: e.sequence || 0, attachments: [],
});

module.exports = { buildCalendar, record, ACCOUNT, CALENDAR_ID, FLIGHT_OUT, FLIGHT_HOME };

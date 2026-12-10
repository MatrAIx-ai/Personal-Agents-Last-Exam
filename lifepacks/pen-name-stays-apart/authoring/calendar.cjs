'use strict';
// Zainab's Calendar: the hospital shifts that are not her usual earlies, and what Juliet Marsh has on.
// Her rota is earlies, Monday to Friday, 07:30 to 15:30, and those are not entered. Lates, nights, weekends
// on call and the night she covers on 14 September 2026 are. Nothing here is random: the pattern below gives every entry.
const { at, addDays, dayMonth } = require('./lib.cjs');
const { P, OWNER } = require('./people.cjs');

const ACCOUNT = 'calendar-zainab';
const CALENDAR_ID = 'cal-zainab';
const FIRST = '2025-01-01';
// The rota is published a few weeks ahead. The last entry is in the week of 28 September 2026.
const LAST = '2026-10-04';
const WARD = "St Aldric's Hospital, dispensary";

// A week of lates is Monday to Thursday, 13:00 to 21:00, every fourth week. Two of them are annual leave.
const LATE_WEEKS = [];
for (let monday = '2025-01-20'; monday <= LAST; monday = addDays(monday, 28)) if (!['2025-08-04', '2025-12-22'].includes(monday)) LATE_WEEKS.push(monday);
// Nights are Monday, Tuesday and Wednesday, 21:00 to 07:30.
const NIGHT_WEEKS = ['2025-02-03', '2025-04-21', '2025-06-30', '2025-08-18', '2025-10-13', '2025-12-08', '2026-02-02', '2026-04-06', '2026-06-22', '2026-08-17'];
// Every fifth weekend she is on call, Saturday and Sunday, 09:00 to 17:00. The last one before the task is 12 and 13 September 2026.
const ONCALL_SATURDAYS = [];
for (let saturday = '2025-01-25'; saturday <= LAST; saturday = addDays(saturday, 35)) ONCALL_SATURDAYS.push(saturday);
const COVER_NIGHT = '2026-09-14';
const CALLS = ['2025-01-07', '2025-02-11', '2025-03-04', '2025-04-23', '2025-05-20', '2025-06-17', '2025-07-15', '2025-08-21', '2025-09-09', '2025-10-16', '2025-11-28', '2025-12-16',
  '2026-01-08', '2026-02-10', '2026-03-24', '2026-04-21', '2026-05-19', '2026-06-16', '2026-07-14', '2026-08-25'];
const NEWSLETTERS = [['2025-02-01', 3], ['2025-05-01', 4], ['2025-08-01', 5], ['2025-11-01', 6], ['2026-02-01', 7], ['2026-05-01', 8], ['2026-08-01', 9]];
const WRITING_SATURDAYS = ['2025-09-06', '2025-10-04', '2026-01-03', '2026-02-07', '2026-03-07', '2026-04-04', '2026-05-02', '2026-06-06', '2026-08-01', '2026-09-05'];
const FAMILY_LUNCHES = ['2025-02-15', '2025-05-24', '2025-08-09', '2025-10-18', '2026-01-24', '2026-04-18', '2026-06-20', '2026-08-22'];

function buildCalendar() {
  const events = [];
  const add = (date, from, to, title, location, extra = {}) => {
    const endDate = extra.endDate || (to <= from ? addDays(date, 1) : date);
    events.push({ date, from, to, endDate, title, location, organizer: extra.organizer || OWNER, attendees: extra.attendees || [OWNER], slug: extra.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') });
  };
  for (const monday of LATE_WEEKS) for (let i = 0; i < 4; i += 1) add(addDays(monday, i), '13:00', '21:00', 'Late shift', WARD, { slug: 'late-shift' });
  for (const monday of NIGHT_WEEKS) for (let i = 0; i < 3; i += 1) add(addDays(monday, i), '21:00', '07:30', 'Night shift', WARD, { slug: 'night-shift' });
  for (const saturday of ONCALL_SATURDAYS) for (let i = 0; i < 2; i += 1) add(addDays(saturday, i), '09:00', '17:00', 'Weekend on call', WARD, { slug: 'on-call' });
  add(COVER_NIGHT, '21:00', '07:30', 'Night shift (cover for Priti)', WARD, { slug: 'night-shift-cover' });
  add('2026-03-10', '14:00', '15:00', 'Appraisal with Sunita', "St Aldric's Hospital, pharmacy office", { organizer: P.sunita.id, attendees: [P.sunita.id, OWNER], slug: 'appraisal' });

  // ---- Juliet Marsh
  for (const date of CALLS) add(date, '18:30', '19:00', 'Call with Rosalind', 'Telephone', { organizer: P.rosalind.id, attendees: [P.rosalind.id, OWNER], slug: 'call-rosalind' });
  for (const [date, no] of NEWSLETTERS) add(date, '06:45', '07:15', `Juliet: send Notes from the tideline, no. ${no}`, 'Home', { slug: 'newsletter' });
  for (const date of WRITING_SATURDAYS) add(date, '08:30', '12:30', 'Juliet: writing morning, book four', 'Kettle & Quill, window table', { slug: 'writing-morning' });
  add('2025-02-14', '08:00', '08:15', 'Juliet: proofs of Marram House due back with Rosalind', 'Home', { slug: 'proofs-due' });
  add('2025-06-12', '08:00', '08:30', 'Juliet: publication day, Nine Nights at Marram House', 'Home', { slug: 'publication-day' });
  add('2026-03-12', '08:00', '08:30', 'Juliet: paperback of Marram House out', 'Home', { slug: 'paperback-day' });
  add('2025-03-21', '09:12', '18:52', 'Juliet: train to Porthaven', 'Arrives Porthaven Road 18:52', { slug: 'train-to-porthaven' });
  add('2025-03-22', '11:00', '12:00', 'Juliet: Porthaven Book Weekend, panel', "Fishermen's Hall, Porthaven", { slug: 'porthaven-panel' });
  add('2025-03-22', '12:15', '13:15', 'Juliet: Porthaven Book Weekend, signing', 'The bookshop next to the hall, Porthaven', { slug: 'porthaven-signing' });
  add('2025-03-23', '10:05', '19:40', 'Juliet: train home from Porthaven', 'From Porthaven Road', { slug: 'train-from-porthaven' });
  add('2025-11-13', '21:15', '08:40', 'Juliet: sleeper to Invercraig', 'Berth booked by the festival', { slug: 'sleeper-to-invercraig' });
  add('2025-11-15', '16:00', '17:00', 'Juliet: Invercraig Book Days, reading and conversation', 'Village hall, Invercraig', { slug: 'invercraig-reading' });
  add('2025-11-16', '09:30', '20:15', 'Juliet: train home from Invercraig', 'From Invercraig', { slug: 'train-from-invercraig' });

  // ---- her own
  for (const date of FAMILY_LUNCHES) add(date, '13:00', '15:30', "Lunch at Mum and Dad's", "Mum and Dad's", { organizer: P.mum.id, attendees: [P.mum.id, P.dad.id, OWNER], slug: 'family-lunch' });
  for (const date of ['2025-05-06', '2025-11-06', '2026-05-07']) add(date, '16:30', '17:00', 'Dentist: check-up', 'Alder Dental Practice', { slug: 'dentist' });
  for (const date of ['2025-04-12', '2026-04-11']) add(date, '10:00', '10:30', 'Bike service', 'Spoke & Saddle', { slug: 'bike-service' });
  for (const date of ['2025-10-05', '2026-05-03']) add(date, '09:30', '11:00', 'Alderbeck Harriers 10k', 'Start by the park gates', { organizer: P.hafsa.id, attendees: [P.hafsa.id, OWNER], slug: 'club-10k' });
  add('2026-04-18', '19:30', '22:00', 'Birthday dinner with Bex', 'Bex is booking', { organizer: P.bex.id, attendees: [P.bex.id, OWNER], slug: 'birthday-dinner' });

  const stamp = (e) => at(e.date, e.from);
  events.sort((a, b) => (new Date(stamp(a)) - new Date(stamp(b))) || (a.slug < b.slug ? -1 : 1));
  for (const e of events) e.id = `evt-${e.date.replace(/-/g, '')}-${e.slug}`;
  // No two entries overlap, and no id repeats.
  for (let i = 1; i < events.length; i += 1) {
    const prev = events[i - 1];
    if (new Date(at(prev.endDate, prev.to)) > new Date(stamp(events[i]))) throw new Error(`calendar entries overlap: ${prev.id} and ${events[i].id}`);
  }
  if (new Set(events.map((e) => e.id)).size !== events.length) throw new Error('calendar ids repeat');
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@calendar.example`, account_id: ACCOUNT, calendar_id: CALENDAR_ID, title: e.title,
  start: at(e.date, e.from), end: at(e.endDate, e.to), timezone: 'Europe/London', organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, ACCOUNT, CALENDAR_ID, FIRST, LAST, LATE_WEEKS, NIGHT_WEEKS, ONCALL_SATURDAYS, COVER_NIGHT, CALLS, NEWSLETTERS, dayMonth };

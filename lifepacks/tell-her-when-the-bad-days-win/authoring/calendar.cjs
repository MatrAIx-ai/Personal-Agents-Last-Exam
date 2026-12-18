'use strict';
// Hine's Calendar from 6 January 2025 to 10 May 2026. She enters what is not a plain day shift:
// late shifts, weekend duty, Tama's visits to the vet, the raranga group and her own appointments.
// Nothing is placed on the three session days, 14 to 16 April 2026, or on the morning after them,
// and no visit to the clinic is entered after 7 April 2026: the clinic texts a time a week ahead.
const { at, addDays, weekday, days, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const { LATE, SHEET_FROM, SHEET_TO } = require('./sheet.cjs');

const FIRST = '2025-01-06';
const LAST = '2026-05-10';
const SESSION_DAYS = ['2026-04-14', '2026-04-15', '2026-04-16'];
const KEPT_FREE = [...SESSION_DAYS, '2026-04-17'];

// Public holidays in the Rotorua district, and her weeks of leave. No late shift falls on either.
const HOLIDAYS = ['2025-01-27', '2025-02-06', '2025-04-18', '2025-04-21', '2025-04-25', '2025-06-02', '2025-06-20', '2025-10-27', '2025-12-25', '2025-12-26',
  '2026-01-01', '2026-01-02', '2026-01-26', '2026-02-06', '2026-04-03', '2026-04-06', '2026-04-27'];
const LEAVE = [['2025-07-07', '2025-07-18'], ['2025-12-22', '2026-01-09']];
const onLeave = (d) => LEAVE.some(([a, b]) => d >= a && d <= b);

const BASE = 'District nursing base, Pukuatua Street';
const CLINIC = 'Lakeside Vets, Lake Road';

// Tama's visits to Lakeside Vets. kind is used by the Mail and Messages generators.
const VET_VISITS = [
  ['2025-02-18', '16:15', '16:45', 'check', 'Tama: yearly check and vaccinations, Lakeside Vets', 'Dr Sopoaga'],
  ['2025-05-13', '16:15', '16:45', 'consult', 'Tama: Dr Sopoaga, his back legs', 'Dr Sopoaga'],
  ['2025-08-12', '16:15', '16:35', 'bloods', 'Tama: bloods, Lakeside Vets', 'the nurse'],
  ['2025-08-26', '16:40', '17:10', 'results', 'Tama: Dr Sopoaga, blood results', 'Dr Sopoaga'],
  ['2025-10-14', '16:15', '16:35', 'bloods', 'Tama: bloods, Lakeside Vets', 'the nurse'],
  ['2025-11-11', '16:15', '16:45', 'injection', 'Tama: Dr Sopoaga, first arthritis injection', 'Dr Sopoaga'],
  ['2025-12-09', '16:15', '16:30', 'injection', 'Tama: arthritis injection, Lakeside Vets', 'the nurse'],
  ['2026-01-13', '16:15', '16:40', 'injection', 'Tama: arthritis injection and bloods, Lakeside Vets', 'the nurse'],
  ['2026-01-27', '16:40', '17:10', 'results', 'Tama: Dr Sopoaga, blood results', 'Dr Sopoaga'],
  ['2026-02-10', '16:15', '16:35', 'injection', 'Tama: arthritis injection and booster, Lakeside Vets', 'the nurse'],
  ['2026-02-20', '16:40', '17:20', 'consult', 'Tama: Dr Sopoaga', 'Dr Sopoaga'],
  ['2026-03-10', '16:15', '16:30', 'injection', 'Tama: arthritis injection, Lakeside Vets', 'the nurse'],
  ['2026-04-07', '16:15', '16:30', 'injection', 'Tama: arthritis injection, Lakeside Vets', 'the nurse'],
];
// One weekend day of duty every five or six weeks.
const WEEKEND_DUTY = ['2025-01-18', '2025-02-23', '2025-03-30', '2025-05-04', '2025-06-14', '2025-08-03', '2025-09-13', '2025-10-19', '2025-11-29',
  '2026-01-17', '2026-02-15', '2026-03-14', '2026-04-19'];
// Late shifts after the daily sheet's last line.
const LATE_AFTER = ['2026-04-20', '2026-04-23', '2026-04-29', '2026-05-05', '2026-05-07'];

function buildCalendar(rand) {
  const events = [];
  const sameDay = (d) => events.filter((e) => e.date === d);
  const clash = (d, start, end) => sameDay(d).some((e) => start < e.to && e.from < end);
  // key names the kind of entry; it is part of the event ID and is used by the other generators.
  function add(d, from, to, key, title, organizer, attendees, location, extra = {}) {
    if (d < FIRST || d > LAST) return null;
    if (KEPT_FREE.includes(d)) throw new Error(`nothing may be entered on ${d}`);
    if (clash(d, from, to)) return null;
    let id = `evt-${d.replace(/-/g, '')}-${key}`;
    for (let n = 2; events.some((e) => e.id === id); n += 1) id = `evt-${d.replace(/-/g, '')}-${key}-${n}`;
    const event = { id, date: d, from, to, key, title, organizer: organizer.id, attendees: attendees.map((p) => p.id), location, ...extra };
    events.push(event);
    return event;
  }
  const H = P.hine;

  // ------------------------------------------------------------ Tama at the vet
  for (const [d, from, to, kind, title, seenBy] of VET_VISITS) add(d, from, to, 'vet', title, H, [H, P.clinic], CLINIC, { kind, seenBy });

  // ------------------------------------------------------------ her own appointments, training and family
  for (const d of ['2025-03-19', '2025-09-17', '2026-03-25']) add(d, '16:30', '17:00', 'dentist', 'Dentist, Lake Road Dental', H, [H], 'Lake Road Dental');
  for (const d of ['2025-07-22', '2026-01-20']) add(d, '16:20', '16:40', 'gp', 'Springs Medical Centre: blood pressure check', H, [H], 'Springs Medical Centre');
  for (const d of ['2025-06-06', '2025-12-05']) add(d, '07:45', '08:15', 'wof', 'Car to Te Ngae Motors: WOF and service', H, [H], 'Te Ngae Motors');
  add('2025-03-06', '09:00', '16:00', 'training', 'Training day: wound care update', P.mere, [P.mere, P.sione, P.aroha, H], BASE);
  add('2025-07-24', '13:00', '15:30', 'training', 'Training: syringe driver refresher', P.mere, [P.mere, P.sione, H], BASE);
  add('2025-11-06', '13:00', '15:00', 'training', 'Training: CPR refresher', P.mere, [P.mere, P.aroha, H], BASE);
  add('2026-02-12', '09:00', '16:00', 'training', 'Training day: palliative care update', P.mere, [P.mere, P.sione, P.aroha, H], BASE);
  for (const d of ['2025-02-27', '2025-05-29', '2025-08-28', '2025-11-27', '2026-02-26']) add(d, '13:00', '15:00', 'team-hui', 'Team planning hui', P.mere, [P.mere, P.sione, P.aroha, H], BASE);
  add('2025-09-10', '17:30', '18:30', 'union', "Nurses' union meeting: pay talks", H, [H, P.aroha], 'Community House, Haupapa Street');
  add('2025-04-25', '05:45', '07:00', 'anzac', 'ANZAC dawn service', H, [H, P.wiremu], 'Ōhinemutu');
  add('2026-04-25', '05:45', '07:00', 'anzac', 'ANZAC dawn service', H, [H, P.wiremu], 'Ōhinemutu');
  add('2025-06-20', '06:00', '08:30', 'matariki', 'Matariki breakfast at the marae', H, [H, P.wiremu, P.marama], 'The marae, Ōhinemutu');
  add('2025-08-09', '18:30', '21:00', 'birthday-wiremu', "Wiremu's birthday dinner", H, [H, P.wiremu], "Wiremu's");
  add('2025-10-11', '12:30', '20:00', 'marama-60', "Marama's 60th, Tauranga", P.marama, [P.marama, H, P.wiremu], "Marama's, Tauranga");
  add('2025-12-25', '12:00', '16:00', 'christmas', "Christmas lunch at Wiremu's", P.wiremu, [P.wiremu, H, P.marama], "Wiremu's");
  for (const d of ['2025-03-29', '2025-09-06', '2026-01-24']) add(d, '11:00', '15:00', 'marama-visit', 'Marama here for the day', H, [H, P.marama], 'Home');
  add('2025-11-21', '18:00', '20:00', 'exhibition', 'Raranga exhibition opening', P.pania, [P.pania, H, P.marama], 'Harakeke Hall');
  add('2025-05-10', '09:00', '12:00', 'harvest', 'Harakeke harvest with the raranga group', P.pania, [P.pania, H], 'The pā harakeke, Lake Road');
  add('2025-11-01', '13:30', '15:30', 'harvest', 'Harakeke harvest with the raranga group', P.pania, [P.pania, H], 'The pā harakeke, Lake Road');

  // ------------------------------------------------------------ the raranga group, first Saturday of the month
  // Not in January, and not on Easter Saturday 2026.
  let month = '';
  for (const d of days(FIRST, LAST)) {
    if (weekday(d) !== 6 || d.slice(0, 7) === month) continue;
    month = d.slice(0, 7);
    if (d.slice(5, 7) === '01' || d === '2026-04-04') continue;
    add(d, '10:00', '12:30', 'raranga', 'Raranga group', P.pania, [P.pania, H], 'Harakeke Hall');
  }

  // ------------------------------------------------------------ weekend duty
  for (const d of WEEKEND_DUTY) add(d, '08:00', '16:30', 'weekend-duty', 'Weekend duty', P.mere, [H], BASE);

  // ------------------------------------------------------------ late shifts
  // From 21 February to 13 April 2026 they are the evenings she added her own line to the daily sheet.
  // Before those weeks: one a week and now and then two, never on a day with something else entered.
  // From late February 2026 the evening service is one nurse short, so she has more of them.
  const late = (d) => add(d, '14:30', '23:00', 'late-shift', 'Late shift', P.mere, [H], BASE);
  for (const d of [...LATE, ...LATE_AFTER]) if (!late(d)) throw new Error(`late shift on ${d} clashes`);
  for (let monday = FIRST; monday < SHEET_FROM; monday = addDays(monday, 7)) {
    const free = [0, 1, 2, 3, 4].map((n) => addDays(monday, n)).filter((d) => d < '2026-02-20' && !HOLIDAYS.includes(d) && !onLeave(d) && !sameDay(d).length);
    const want = rand.chance(0.12) ? 2 : 1;
    for (const d of rand.shuffle(free).slice(0, want)) late(d);
  }

  for (const e of events) if (e.date >= SHEET_FROM && e.date <= SHEET_TO && e.key === 'late-shift' && !LATE.includes(e.date)) throw new Error(`late shift on ${e.date} is not in the sheet`);
  events.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : a.date + a.from > b.date + b.from ? 1 : 0));
  return events;
}

// The record the Calendar App stores.
const record = (e) => ({
  id: e.id, uid: `${e.id}@kowhaimail.example`, account_id: 'calendar-hine', calendar_id: 'cal-hine', title: e.title,
  start: at(e.date, e.from), end: at(e.date, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});

module.exports = { buildCalendar, record, SESSION_DAYS, KEPT_FREE, VET_VISITS, WEEKEND_DUTY, HOLIDAYS, FIRST, LAST, onLeave, CLINIC };

'use strict';
// Farah's Calendar: her twelve-hour shifts, January 2025 to July 2026, and the appointments between them.
//
// The shifts are drawn, two in most weeks, and never fall on a day on which one of her other records shows her with her
// phone in her hand between 7:45 and 19:45. FIXED lists the days on which another record says that she worked.
const { TZ, at, rng, addDays, weekday, mondayOf } = require('./lib.cjs');
const { P } = require('./people.cjs');
const D = require('./decisive.cjs');

const ED = 'Saltbush Medical Center, Emergency';
const SHIFT = { from: '07:45', to: '19:45', title: 'Shift, ER' };
const HOME = '1412 Palo Brea Lane';
const TUCSON = 'Tucson';
const FIXED = ['2025-01-23', '2025-02-11', '2025-03-29', '2025-06-19', '2025-07-04', '2025-09-25', '2025-12-25', '2026-02-24', '2026-03-12', '2026-05-07', '2026-05-12', '2026-06-12'];
const FREE = ['2025-04-18', '2025-08-12', '2026-07-13']; // a course, an evening at home, and the morning of session 5
const LAST = '2026-07-31';

// date, from, to, key, title, location, others
const TABLE = [
  ['2025-01-08', '09:00', '12:00', 'keys', 'Keys and moving day', HOME, ['walt']],
  ['2025-02-15', '14:00', '15:00', 'shelter', 'Shelter: meet the grey cat', 'Sonoran Cat Shelter'],
  ['2025-02-26', '10:00', '10:30', 'vet', 'Vet: Stat, first check', 'Cactus Wren Pet Clinic'],
  ['2025-03-02', '09:00', '10:15', 'canal', 'Canal run', 'Arizona Canal, 16th Street', ['marcus']],
  ['2025-03-22', '09:00', '11:00', 'drip', 'Walt: timer for the drip line', HOME, ['walt']],
  ['2025-04-18', '08:00', '16:00', 'acls', 'ACLS renewal course', 'Saltbush Medical Center, Education'],
  ['2025-04-24', '11:00', '12:00', 'ac-service', 'Air conditioner, yearly service', HOME],
  ['2025-05-24', '11:00', '19:00', 'birthday', "Ammi's birthday", TUCSON, ['sana', 'ammi']],
  ['2025-06-21', '08:00', '10:00', 'ac-repair', 'Air conditioner, repair', HOME],
  ['2025-07-16', '14:00', '15:00', 'dentist', 'Dentist', 'Sixteenth Street Dental'],
  ['2025-08-19', '09:30', '10:00', 'eyes', 'Eye exam', 'Bright Mesa Optics'],
  ['2025-09-13', '12:00', '13:00', 'sana-visit', 'Sana arrives for the weekend', HOME, ['sana']],
  ['2025-09-20', '17:00', '21:00', 'block-party', 'Block party (ice)', 'Palo Brea Lane', ['hollis']],
  ['2025-10-12', '06:30', '08:45', 'long-run', 'Nine miles', 'Arizona Canal, 16th Street', ['marcus']],
  ['2025-10-26', '07:30', '09:30', 'race', 'Desert Ridge 10K', 'Desert Ridge', ['marcus']],
  ['2025-11-27', '15:00', '20:00', 'thanksgiving', "Thanksgiving at Delia's", "Delia's", ['delia']],
  ['2025-12-20', '10:00', '17:00', 'cookies', 'Cookies with Ammi', TUCSON, ['ammi']],
  ['2026-01-20', '11:00', '11:30', 'license', 'RN license: renew online', HOME],
  ['2026-02-17', '15:30', '16:00', 'vet-yearly', 'Vet: Stat, yearly', 'Cactus Wren Pet Clinic'],
  ['2026-03-10', '10:30', '11:30', 'nursery', 'Gila Nursery: snake plant', 'Gila Nursery'],
  ['2026-03-24', '10:00', '12:30', 'bls', 'BLS renewal', 'Saltbush Medical Center, Education'],
  ['2026-04-18', '13:00', '15:00', 'fitting', 'Dress fitting with Sana', 'Thread and Thimble, Tucson', ['sana']],
  ['2026-04-22', '10:00', '11:00', 'ac-service', 'Air conditioner, yearly service', HOME],
  ['2026-05-02', '11:00', '12:30', 'hall', 'Casa Mesquite: see the hall, sign', 'Casa Mesquite, Tucson', ['sana']],
  ['2026-05-20', '09:30', '10:30', 'dentist', 'Dentist', 'Sixteenth Street Dental'],
  ['2026-06-06', '12:00', '18:00', 'visit', 'Ammi and Sana for lunch', HOME, ['sana', 'ammi']],
  ['2026-06-20', '13:00', '14:30', 'fitting', 'Dress, second fitting', 'Thread and Thimble, Tucson', ['sana']],
  ['2026-07-18', '15:00', '18:00', 'shower', "Sana's shower", TUCSON, ['sana', 'ammi']],
  ['2026-10-17', '14:00', '23:00', 'wedding', 'Sana and Omar get married', 'Casa Mesquite, Tucson', ['sana', 'ammi']],
];

// busy: the days on which another record has her at her phone during the day.
function buildShifts(busy) {
  const taken = new Set([...busy, ...TABLE.map((r) => r[0]), ...FREE]);
  const rand = rng(41801);
  const out = [];
  for (let monday = mondayOf('2025-01-13'); monday <= LAST; monday = addDays(monday, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d <= LAST);
    const mine = week.filter((d) => FIXED.includes(d));
    const open = week.filter((d) => !taken.has(d) && !mine.includes(d) && weekday(d) !== 0);
    while (mine.length < 2 && open.length) {
      const d = open.splice(rand.int(0, open.length - 1), 1)[0];
      // Never the day after a shift, so that she sleeps.
      if (mine.some((m) => Math.abs(Date.parse(`${m}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) <= 86400000)) continue;
      if (out.length && addDays(out.at(-1), 1) === d) continue;
      mine.push(d);
    }
    out.push(...mine.sort());
  }
  const clash = FIXED.filter((d) => busy.includes(d));
  if (clash.length) throw new Error(`She works and is at her phone on ${clash.join(', ')}`);
  return out;
}

function buildCalendar(busy) {
  const shifts = buildShifts(busy).map((date) => ({ id: `cal-${date}-shift`, date, from: SHIFT.from, to: SHIFT.to, title: SHIFT.title, location: ED, attendees: [] }));
  const others = TABLE.map(([date, from, to, key, title, location, who = []]) => ({ id: `cal-${date}-${key}`, date, from, to, title, location, attendees: who.map((k) => P[k].id) }));
  return [...shifts, ...others].sort((a, b) => Date.parse(at(a.date, a.from)) - Date.parse(at(b.date, b.from)));
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@saltbushmail.example`, account_id: 'calendar-farah', calendar_id: 'cal-farah', title: e.title,
  start: at(e.date, e.from), end: at(e.date, e.to), timezone: TZ, organizer_person_id: D.OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record, SHIFT, FIXED };

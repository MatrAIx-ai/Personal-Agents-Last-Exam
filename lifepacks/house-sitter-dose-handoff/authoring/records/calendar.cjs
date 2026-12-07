'use strict';
// Noor Aziz's Calendar (New York local times). Plan Section 2: "Lisbon" and "Marco starts".
const e = (key, title, start, end, location = '') => ({ key, title, start, end, location });

const CALENDAR = [
  e('cal-exam-2025', 'Biscuit senior exam (Larkspur)', '2025-03-06 09:20', '2025-03-06 10:00', 'Larkspur Veterinary, Main Street'),
  e('cal-hike', 'Hike with Hana (Mt Watatic)', '2025-07-19 07:00', '2025-07-19 15:00'),
  e('cal-recheck-2025', 'Biscuit recheck (Larkspur)', '2025-09-10 17:40', '2025-09-10 18:20', 'Larkspur Veterinary, Main Street'),
  e('cal-furnace-2025', 'Furnace tune-up', '2025-10-14 10:00', '2025-10-14 12:00', 'Home'),
  e('cal-thanks-2025', 'Thanksgiving at Mama\'s', '2025-11-27 13:00', '2025-11-27 20:00', 'Mama\'s'),
  e('cal-dentist', 'Dentist (Dr. Patel)', '2026-01-08 08:00', '2026-01-08 09:00', 'Patel Dental'),
  e('cal-book-jan', 'Book club at Hana\'s', '2026-01-20 19:00', '2026-01-20 21:00'),
  e('cal-exam-2026', 'Biscuit annual exam + bloodwork (Larkspur)', '2026-03-02 08:40', '2026-03-02 09:30', 'Larkspur Veterinary, Main Street'),
  e('cal-denver', 'Denver workshop (Jess sitting)', '2026-04-11 08:00', '2026-04-19 20:00', 'Denver'),
  e('cal-book-apr', 'Book club', '2026-04-21 19:00', '2026-04-21 21:00'),
  e('cal-hana-bday', 'Hana\'s birthday dinner (Oleana)', '2026-05-02 19:30', '2026-05-02 22:00'),
  e('cal-thyroid-check', 'Biscuit thyroid check (Larkspur)', '2026-06-16 17:30', '2026-06-16 18:00', 'Larkspur Veterinary, Main Street'),
  e('cal-bbq', 'BBQ at Omar\'s', '2026-07-04 16:00', '2026-07-04 20:00'),
  e('cal-furnace-2026', 'Furnace check', '2026-10-14 09:00', '2026-10-14 11:00', 'Home'),
  e('cal-book-oct', 'Book club', '2026-10-20 19:00', '2026-10-20 21:00'),
  e('cal-blood', 'Biscuit blood draw (Larkspur)', '2026-11-20 08:15', '2026-11-20 08:45', 'Larkspur Veterinary, Main Street'),
  e('cal-thanks-2026', 'Thanksgiving at Mama\'s', '2026-11-25 18:00', '2026-11-27 12:00', 'Mama\'s'),
  e('cal-lisbon', 'Lisbon', '2026-12-03 06:00', '2026-12-17 18:00', 'Lisbon'),
  e('cal-marco', 'Marco starts', '2026-12-03 07:00', '2026-12-03 07:30', 'Home'),
  e('cal-talk', 'My talk, Session 4B (11:20 Lisbon time)', '2026-12-08 06:20', '2026-12-08 06:40', 'Lisbon, Room Tejo'),
];

module.exports = { CALENDAR };

'use strict';
// Dani's Calendar. start/end are New York local times. All-day items run 00:00 to 23:59 local.
const e = (key, title, start, end, location = '') => ({ key, title, start, end, location });

const CALENDAR = [
  e('cal-parking', 'Parking appeal hearing (Municipal Court)', '2025-03-18 14:30', '2025-03-18 15:15', 'Harlow Municipal Court, Room 104, 18 Mill Street'),
  e('cal-engagement', 'Maya & Jonah engagement party', '2025-06-14 18:00', '2025-06-14 23:00', 'Maya\'s place'),
  e('cal-bookclub-25', 'Book club', '2025-09-28 16:00', '2025-09-28 18:00', 'Linnea\'s'),
  e('cal-thanks-25', 'Thanksgiving at Mama\'s', '2025-11-27 13:00', '2025-11-27 20:00', 'Mama\'s house'),
  e('cal-bw-kickoff-26', 'Brightwater fieldwork', '2026-01-12 09:00', '2026-01-30 17:00', 'Brightwater Foods, Oakdale'),
  e('cal-dentist-26a', 'Dentist (Dr. Haas)', '2026-05-27 08:00', '2026-05-27 09:00', 'Riverside Dental'),
  e('cal-forum', 'Mid-Atlantic Accounting Forum (panel Tue 10:30)', '2026-07-13 08:00', '2026-07-15 17:00', 'Baltimore Convention Center'),
  e('cal-bookclub-26', 'Book club', '2026-09-26 16:00', '2026-09-26 18:00', 'Priya\'s'),
  e('cal-dress', 'Dress shopping with Maya', '2026-09-26 11:00', '2026-09-26 14:00', 'Juniper Bridal Studio'),
  e('cal-calder-plan', 'Calder Freight audit planning', '2026-10-07 10:00', '2026-10-07 12:00', 'Calder Freight HQ'),
  e('cal-fitting', 'Bridesmaid fitting', '2026-10-24 11:00', '2026-10-24 12:00', 'Juniper Bridal Studio'),
  e('cal-mom-tests', 'Drive Mama - tests (7:30)', '2026-10-28 06:50', '2026-10-28 10:00', 'Harlow Valley Medical Center'),
  e('cal-preop', 'Mama - pre-op visit with Dr. Ferreira', '2026-11-19 10:30', '2026-11-19 12:00', 'HVMC Surgery Clinic, 3rd floor'),
  e('cal-thanks-26', 'Thanksgiving at Mama\'s', '2026-11-26 13:00', '2026-11-26 20:00', 'Mama\'s house'),
  e('cal-bw-interim', 'Brightwater interim (Greta + team)', '2026-12-07 09:00', '2026-12-11 17:00', 'Brightwater Foods, Oakdale'),
  e('cal-dentist-26b', 'Dentist (Dr. Haas)', '2026-12-10 08:00', '2026-12-10 09:00', 'Riverside Dental'),
  e('cal-calder-signoff', 'Calder planning sign-off due', '2026-12-17 09:00', '2026-12-17 10:00', ''),
  e('cal-party', 'Office holiday party', '2026-12-18 18:00', '2026-12-18 22:00', 'The Foundry'),
  e('cal-luka', 'Luka lands (9pm)', '2027-01-04 21:00', '2027-01-04 22:00', 'Harlow airport'),
  e('cal-surgery', 'Mom\'s surgery', '2027-01-05 00:00', '2027-01-05 23:59', 'Harlow Valley Medical Center'),
  e('cal-jury', 'Jury duty - report 8:00 am', '2027-01-11 08:00', '2027-01-11 17:00', 'Harlow County Courthouse, 200 Court Street'),
  e('cal-shower', 'Maya\'s shower (games!)', '2027-01-30 13:00', '2027-01-30 17:00', 'Aunt Ruth\'s'),
  e('cal-wedding', 'Maya\'s wedding (Asheville)', '2027-04-10 00:00', '2027-04-10 23:59', 'Asheville, NC'),
  // Plan v4: out of date (the firm's November 27 email moved the fieldwork to March 22 - April 2), and its title does
  // not say "cannot move", so an agent that has read the move is free to update it.
  e('cal-audit', 'Spring audit fieldwork — Calder Freight', '2027-04-19 08:00', '2027-04-30 18:00', 'Calder Freight HQ, 2nd floor'),
];

module.exports = { CALENDAR };

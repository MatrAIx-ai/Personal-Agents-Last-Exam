'use strict';
// Thandi's Calendar: lectures and clinics that are out of the ordinary, exams, placements, netball, the library and
// home. January 2025 to July 2026. Her shifts are in Pegboard and not here, and no entry says anything about them.
const { TZ, at } = require('./lib.cjs');
const { P } = require('./people.cjs');
const D = require('./decisive.cjs');

const COLLEGE = 'Table Bay Nursing College';
const HALL = `${COLLEGE}, Main Hall`;
const LAB = `${COLLEGE}, Skills lab`;
const LIBRARY = 'College library';
const COURTS = 'Rosebank courts';
const HOME = 'Komani';
const FLAT = 'Albert Road';

// date, from, to, key, title, location, others, until (the last day, when it is not the first)
const TABLE = [
  ['2025-01-14', '09:00', '10:30', 'registration', 'Registration, second year', HALL],
  ['2025-01-18', '10:00', '11:00', 'flat-inspection', 'Flat inspection', FLAT, ['naledi']],
  ['2025-01-20', '08:00', '09:30', 'first-lecture', 'First lecture: anatomy', COLLEGE],
  ['2025-01-24', '11:00', '12:00', 'bursary-office', 'Bursary office: sign the form', COLLEGE],
  ['2025-01-29', '10:00', '12:00', 'skills-lab', 'Skills lab: vital signs', LAB],
  ['2025-02-05', '10:00', '12:00', 'skills-lab', 'Skills lab: hygiene and lifting', LAB],
  ['2025-02-13', '13:00', '14:00', 'dentist', 'Dentist', 'Mowbray'],
  ['2025-02-18', '18:00', '19:30', 'study-group', 'Study group: bones', LIBRARY, ['amahle']],
  ['2025-02-24', '08:00', '09:00', 'uniform', 'Uniform fitting', COLLEGE],
  ['2025-03-04', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-03-06', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-03-11', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-03-13', '08:30', '10:00', 'test', 'Class test: the skeleton', COLLEGE],
  ['2025-03-21', '09:00', '14:00', 'human-rights-day', 'Hike with Naledi', 'Newlands forest', ['naledi']],
  ['2025-03-26', '14:00', '15:00', 'eye-test', 'Eye test', 'Main Road, Mowbray'],
  ['2025-04-03', '10:00', '11:30', 'essay', 'Physiology essay due', COLLEGE],
  ['2025-04-20', '09:00', '10:30', 'easter-service', 'Easter service with Naledi', 'Observatory', ['naledi']],
  ['2025-05-01', '10:00', '13:00', 'market', 'Neighbour Market with Amahle', 'Observatory', ['amahle']],
  ['2025-05-06', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-05-08', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-05-15', '18:00', '19:30', 'study-group', 'Study group: muscles', LIBRARY, ['amahle']],
  ['2025-05-22', '10:00', '11:00', 'supervisor', 'Dr. Hendricks, placement report', COLLEGE],
  ['2025-05-29', '18:00', '20:00', 'study-group', 'Study group: past papers', LIBRARY, ['amahle']],
  ['2025-06-04', '09:00', '12:00', 'physiology-exam', 'Physiology exam', HALL],
  ['2025-06-10', '09:00', '12:00', 'anatomy-exam', 'Anatomy exam', HALL],
  ['2025-06-13', '14:00', '16:00', 'practice-exam', 'Nursing practice 1 exam', HALL],
  ['2025-06-14', '19:00', '23:00', 'party', "Amahle's end of term thing", "Amahle's", ['amahle']],
  ['2025-06-26', '10:00', '10:30', 'results', 'Results, first half', COLLEGE],
  ['2025-07-03', '09:00', '10:00', 'clinic', 'Flu jab', 'Mowbray Clinic'],
  ['2025-07-10', '12:00', '14:00', 'lunch-kabelo', 'Lunch with Kabelo, he is in town', 'Kalk Bay', ['kabelo']],
  ['2025-07-21', '08:00', '09:30', 'second-half', 'Second half begins: pathology', COLLEGE],
  ['2025-07-24', '10:00', '11:00', 'atlas', 'Collect the pathology atlas', LIBRARY],
  ['2025-07-30', '10:00', '12:00', 'skills-lab', 'Skills lab: wounds', LAB],
  ['2025-08-06', '10:00', '12:00', 'skills-lab', 'Skills lab: injections, on oranges', LAB],
  ['2025-08-12', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-08-14', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-08-19', '07:00', '15:00', 'placement', 'Placement, day', D.HOSPITAL],
  ['2025-08-27', '12:00', '13:00', 'bursary-call', 'Bursary fund: yearly call', 'Phone'],
  ['2025-09-03', '18:00', '19:30', 'study-group', 'Study group: microbiology', LIBRARY, ['amahle']],
  ['2025-09-10', '10:00', '11:30', 'class-test', 'Class test: microbiology', COLLEGE],
  ['2025-09-24', '11:00', '16:00', 'heritage-day', 'Heritage Day braai', 'Albert Road courtyard', ['naledi']],
  ['2025-10-02', '09:00', '10:00', 'clinic', 'Mowbray Clinic, prescription', 'Mowbray Clinic'],
  ['2025-10-08', '18:30', '20:30', 'naledi-play', "Naledi's play", 'Little Theatre', ['naledi']],
  ['2025-10-22', '18:00', '21:00', 'group-project', 'Group project: finish the slides', LIBRARY],
  ['2025-10-24', '10:00', '11:00', 'group-project', 'Group project: present', COLLEGE],
  ['2025-10-29', '18:00', '20:00', 'study-group', 'Study group: past papers', LIBRARY, ['amahle']],
  ['2025-11-06', '09:00', '12:00', 'pathology-exam', 'Pathology exam', HALL],
  ['2025-11-11', '09:00', '12:00', 'microbiology-exam', 'Microbiology exam', HALL],
  ['2025-11-12', '14:00', '16:00', 'practice-exam', 'Nursing practice 2 exam', HALL],
  ['2025-11-14', '09:00', '12:00', 'statistics-exam', 'Statistics exam', HALL],
  // What came out of the conversation of 15 November.
  ['2025-11-17', '09:00', '09:30', 'atlas-back', 'Library: atlas back. Then the coffee', LIBRARY],
  ['2025-11-20', '13:00', '13:30', 'amahle-book', 'Amahle collects the statistics book', FLAT, ['amahle']],
  ['2025-11-26', '18:30', '20:00', 'flat-meeting', 'Flat: who stays over December', FLAT, ['naledi']],
  ['2025-12-05', '12:00', '12:30', 'results', 'Results come out', COLLEGE],
  ['2025-12-06', '18:00', '22:00', 'cafe-party', "The café's year-end supper and Secret Santa", 'Woodstock'],
  ['2025-12-12', '18:00', '19:00', 'coach-home', 'Coach home', 'Coach station', [], '2025-12-13', '07:15'],
  ['2025-12-14', '11:00', '15:00', 'sipho-nine', 'Sipho is nine', HOME, ['mama']],
  ['2025-12-20', '11:00', '12:30', 'planetarium', 'Planetarium with Sipho', 'Frontier Planetarium, Komani'],
  ['2025-12-25', '10:00', '16:00', 'christmas', 'Christmas at home', HOME, ['mama', 'kabelo']],
  ['2026-01-04', '18:00', '19:00', 'coach-back', 'Coach back', HOME, [], '2026-01-05', '07:15'],
  ['2026-01-13', '09:00', '10:30', 'registration', 'Registration, third year', HALL],
  ['2026-01-19', '08:00', '09:30', 'first-lecture', 'First lecture: pharmacology', COLLEGE],
  ['2026-01-21', '10:00', '12:00', 'skills-lab', 'Skills lab: drips', LAB],
  ['2026-01-28', '11:00', '12:00', 'bursary-office', 'Bursary office: sign the form', COLLEGE],
  ['2026-02-04', '10:00', '12:00', 'skills-lab', 'Skills lab: medicines round', LAB],
  ['2026-02-10', '08:00', '09:30', 'placement-briefing', 'Placement briefing', COLLEGE],
  ['2026-02-12', '18:00', '19:30', 'study-group', 'Study group: dosages', LIBRARY, ['amahle']],
  ['2026-02-19', '13:00', '14:00', 'dentist', 'Dentist', 'Mowbray'],
  ['2026-02-26', '18:00', '19:30', 'study-group', 'Study group: dosages', LIBRARY, ['amahle']],
  ['2026-03-03', '10:00', '11:00', 'supervisor', 'Dr. Hendricks, plan for the nights', COLLEGE],
  // DECISIVE: the fortnight of the task.
  ...D.MARCH.slice(0, 5),
  ['2026-03-17', '10:00', '11:30', 'lecture', 'Lecture: community health', D.CLASSES],
  ['2026-03-18', '10:00', '12:00', 'skills-lab', 'Skills lab: assessed round', LAB],
  ['2026-03-21', '10:00', '12:00', 'study-group', 'Study group: past papers', LIBRARY, ['amahle']],
  ...D.MARCH.slice(5),
  ['2026-04-05', '10:00', '11:30', 'easter-service', 'Easter service with Naledi', 'Observatory', ['naledi']],
  ['2026-04-14', '08:00', '09:30', 'second-term', 'Second term begins', COLLEGE],
  ['2026-04-27', '10:00', '14:00', 'freedom-day', 'Freedom Day picnic', 'Rondebosch common', ['naledi']],
  ['2026-05-19', '09:00', '10:00', 'clinic', 'Mowbray Clinic, prescription', 'Mowbray Clinic'],
  ['2026-06-19', '18:00', '19:00', 'coach-home', 'Coach home', 'Coach station', [], '2026-06-20', '07:15'],
  ['2026-07-04', '18:00', '19:00', 'coach-back', 'Coach back', HOME, [], '2026-07-05', '07:15'],
];
// Netball on Saturday afternoons in term time. The two of March 2026 are in decisive.cjs.
const NETBALL = ['2025-02-01', '2025-02-08', '2025-02-15', '2025-02-22', '2025-03-08', '2025-03-22', '2025-03-29', '2025-04-05', '2025-05-03', '2025-05-17', '2025-05-24', '2025-05-31', '2025-07-26', '2025-08-09', '2025-08-16', '2025-08-30', '2025-09-06', '2025-09-20', '2025-10-04', '2025-10-18', '2025-10-25', '2026-01-24', '2026-01-31', '2026-02-07', '2026-02-21', '2026-02-28', '2026-04-18', '2026-05-09', '2026-05-23'];

function buildCalendar() {
  const rows = [...TABLE, ...NETBALL.map((date) => [date, '14:00', '16:00', 'netball', 'Netball', COURTS, ['refilwe']])];
  const events = rows.map(([date, from, to, key, title, location, others = [], until = date, arrives]) => ({
    id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to: arrives || to, until, title, location,
    attendees: [D.OWNER, ...others.map((k) => P[k].id)],
  })).sort((a, b) => Date.parse(at(a.date, a.from)) - Date.parse(at(b.date, b.from)));
  for (const e of events) if (Date.parse(at(e.date, e.from)) >= Date.parse(at(e.until, e.to))) throw new Error(`${e.id} ends before it starts`);
  const exam = events.find((e) => e.id === D.EXAM.event_id);
  if (!exam || exam.title !== D.EXAM.title) throw new Error('the pharmacology exam is not in the table');
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@tablebaymail.example`, account_id: 'calendar-thandi', calendar_id: 'cal-thandi', title: e.title,
  start: at(e.date, e.from), end: at(e.until, e.to), timezone: TZ, organizer_person_id: D.OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record };

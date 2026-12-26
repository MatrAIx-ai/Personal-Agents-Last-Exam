'use strict';
// Aaliyah's Calendar: 90 entries from January 2025 to September 2026.
//
// It holds the run-through and the pitch of 15 and 16 October 2025 as she had them moved, and her last day. Nothing in
// it speaks of her files.
const { at, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const { OWNER } = require('./decisive.cjs');

const ACCOUNT = 'calendar-aaliyah';
const STUDIO = "Brightwater Studio, 4 Tanner's Yard";
const KILN = 'Kiln Street Pottery';
const MUMS = "Mum's";
const TEAM = ['dan', 'priya'];

// date, from, to, slug, title, location, who else, last day
const TABLE = [
  ['2025-01-08', '11:00', '12:00', 'saltmarsh-labels', 'Saltmarsh Bakery: labels, round two', STUDIO, TEAM],
  ['2025-01-14', '18:30', '20:30', 'pottery', 'Pottery, first class', KILN, ['jess']],
  ['2025-01-16', '14:00', '15:00', 'pennine-kickoff', 'Pennine Rail Trust: kickoff', STUDIO, ['priya']],
  ['2025-01-23', '09:00', '09:30', 'dentist', 'Dentist', 'Dunmore Dental'],
  ['2025-01-26', '13:00', '16:00', 'lunch-mum', "Lunch at Mum's", MUMS, ['mum', 'nadia']],
  ['2025-02-04', '18:30', '20:30', 'pottery', 'Pottery', KILN, ['jess']],
  ['2025-02-12', '11:00', '12:00', 'annual-review', 'Annual review with Dan', STUDIO, ['dan']],
  ['2025-02-20', '10:00', '11:30', 'pennine-ideas', 'Pennine Rail Trust: first ideas', STUDIO, TEAM],
  ['2025-02-27', '19:30', '21:45', 'cinema', 'Lantern Cinema with Jess', 'Lantern Cinema', ['jess']],
  ['2025-03-06', '15:00', '16:00', 'fernhill', 'Fernhill School: badge and signs', 'Fernhill School', ['priya']],
  ['2025-03-13', '10:00', '11:00', 'credentials-deck', 'Credentials deck: show Dan', STUDIO, ['dan']],
  ['2025-03-18', '18:30', '20:30', 'pottery', 'Pottery', KILN, ['jess']],
  ['2025-03-30', '13:00', '17:00', 'mum-birthday', "Mum's birthday lunch", MUMS, ['mum', 'nadia']],
  ['2025-04-03', '14:00', '15:30', 'pennine-final', 'Pennine Rail Trust: final presentation', STUDIO, TEAM],
  ['2025-04-10', '10:00', '11:00', 'penhale-kickoff', 'Penhale Gin: first meeting', STUDIO, TEAM],
  ['2025-04-18', '09:12', '18:00', 'whitby', 'Whitby with Nadia', 'Whitby', ['nadia'], '2025-04-21'],
  ['2025-04-29', '08:30', '10:00', 'fernhill-signs', 'Fernhill School: signs go up', 'Fernhill School'],
  ['2025-05-08', '17:30', '18:00', 'eye-test', 'Eye test', 'Clear Lane Opticians'],
  ['2025-05-15', '10:00', '11:30', 'penhale-ideas', 'Penhale Gin: label ideas', STUDIO, TEAM],
  ['2025-05-22', '18:00', '20:00', 'type-talk', 'Talk: lettering on shop signs', 'Northgate Library'],
  ['2025-05-30', '09:30', '16:30', 'letterpress-1', 'Letterpress course, day one', 'Inkstone Press'],
  ['2025-06-06', '09:30', '16:30', 'letterpress-2', 'Letterpress course, day two', 'Inkstone Press'],
  ['2025-06-12', '14:00', '15:00', 'penhale-samples', 'Penhale Gin: bottle samples', STUDIO, ['priya']],
  ['2025-06-21', '19:00', '22:00', 'engagement', "Nadia and Sam: engagement dinner", 'Marchmont Rooms', ['nadia', 'mum']],
  ['2025-06-26', '15:00', '16:00', 'weir-menu', 'The Weir: menu refresh', 'The Weir', ['priya']],
  ['2025-07-03', '10:00', '11:00', 'penhale-check', 'Penhale Gin: last check before launch', STUDIO, TEAM],
  ['2025-07-10', '18:00', '21:00', 'penhale-launch', 'Penhale Gin: launch party', 'Lock Street Theatre bar', ['dan', 'priya', 'tomasz']],
  ['2025-07-19', '07:40', '20:15', 'lisbon', 'Lisbon with Jess', 'Lisbon', ['jess'], '2025-07-26'],
  ['2025-08-05', '14:00', '15:00', 'lock-street-kickoff', 'Lock Street Theatre: new season', 'Lock Street Theatre', ['priya']],
  ['2025-08-15', '06:30', '07:15', 'run', 'Run along the canal with Jess', 'Cotton Row lock', ['jess']],
  ['2025-08-24', '13:00', '16:00', 'lunch-mum', "Lunch at Mum's", MUMS, ['mum']],
  ['2025-09-01', '09:00', '10:00', 'imran-first-day', "Imran's first day", STUDIO, ['imran', 'dan']],
  ['2025-09-04', '11:00', '12:00', 'lock-street-posters', 'Lock Street Theatre: posters', STUDIO, ['priya']],
  ['2025-09-11', '09:30', '10:00', 'dentist', 'Dentist', 'Dunmore Dental'],
  ['2025-09-17', '11:00', '12:00', 'kestrel-brief', 'Kestrel Cycles: first call', 'Video call', TEAM],
  ['2025-09-28', '09:30', '11:30', 'canal-run', 'Canal Run, 10 km', 'Cotton Row lock', ['jess']],
  ['2025-10-02', '14:00', '16:00', 'kestrel-working', 'Kestrel Cycles: working session', STUDIO, TEAM],
  ['2025-10-07', '18:30', '20:30', 'pottery', 'Pottery, autumn term', KILN, ['jess']],
  // Moved by the assistant on 14 October 2025, in the conversation that decisive.cjs holds.
  ['2025-10-15', '16:00', '17:00', 'kestrel-run-through', 'Kestrel pitch: run-through', STUDIO, TEAM],
  ['2025-10-16', '10:00', '11:30', 'kestrel-pitch', 'Kestrel Cycles: pitch', 'Kestrel Cycles, Mill Lane', TEAM],
  ['2025-10-30', '10:00', '11:30', 'kestrel-kickoff', 'Kestrel Cycles: kickoff', STUDIO, TEAM],
  ['2025-11-04', '18:30', '20:30', 'pottery-glaze', 'Pottery: glazing', KILN, ['jess']],
  ['2025-11-06', '14:00', '15:30', 'oakfield-visit', 'Oakfield Hospice: first visit', 'Oakfield Hospice', ['priya']],
  ['2025-11-15', '11:00', '12:30', 'barn-visit', 'Millbank Barn with Nadia', 'Millbank Barn', ['nadia']],
  ['2025-11-20', '15:00', '16:00', 'kestrel-window', 'Kestrel Cycles: shop window', 'Kestrel Cycles, Mill Lane', ['imran']],
  ['2025-12-04', '14:00', '15:30', 'oakfield-board', 'Oakfield Hospice: ideas for the board', 'Oakfield Hospice', TEAM],
  ['2025-12-11', '12:30', '16:00', 'studio-lunch', 'Studio Christmas lunch', 'The Weir', ['dan', 'priya', 'tomasz', 'imran']],
  ['2025-12-21', '15:00', '17:00', 'presents-jess', 'Presents with Jess', "Jess's", ['jess']],
  ['2025-12-25', '12:00', '20:00', 'christmas', "Christmas at Mum's", MUMS, ['mum', 'nadia']],
  ['2026-01-08', '10:00', '11:00', 'kestrel-spring', 'Kestrel Cycles: spring campaign', STUDIO, TEAM],
  ['2026-01-15', '14:00', '15:00', 'oakfield-colour', 'Oakfield Hospice: colour and type', STUDIO, ['priya']],
  ['2026-01-22', '09:00', '09:30', 'dentist', 'Dentist', 'Dunmore Dental'],
  ['2026-01-24', '11:00', '12:30', 'dress', "Nadia's dress", 'Rosehip & Thread', ['nadia']],
  ['2026-02-05', '10:00', '11:30', 'harbor-kickoff', 'Harbor: kickoff', 'Harbor, Quay Street', TEAM],
  ['2026-02-11', '11:00', '12:00', 'annual-review', 'Annual review with Dan', STUDIO, ['dan']],
  ['2026-02-17', '14:00', '15:00', 'oakfield-signs', 'Oakfield Hospice: walk the signs', 'Oakfield Hospice', ['imran']],
  ['2026-02-26', '10:00', '11:30', 'harbor-ideas', 'Harbor: first ideas', STUDIO, TEAM],
  ['2026-03-05', '14:00', '15:00', 'oakfield-signoff', 'Oakfield Hospice: sign-off', 'Oakfield Hospice', ['priya', 'imran']],
  ['2026-03-13', '10:00', '12:00', 'harbor-client', 'Harbor: client meeting', 'Harbor, Quay Street', ['priya']],
  ['2026-03-14', '10:00', '15:00', 'market', "Makers' market with Jess", 'Dunmore Hall', ['jess']],
  ['2026-03-26', '10:00', '11:00', 'harbor-menus', 'Harbor: menus', STUDIO, ['priya']],
  ['2026-03-28', '10:30', '11:30', 'dress', "Nadia's last fitting", 'Rosehip & Thread', ['nadia']],
  ['2026-04-05', '13:00', '17:00', 'easter', "Easter lunch at Mum's", MUMS, ['mum', 'nadia']],
  ['2026-04-09', '14:00', '15:00', 'harbor-packaging', 'Harbor: cups and bags', STUDIO, ['imran']],
  ['2026-04-16', '11:00', '11:30', 'harbor-shopfront-call', 'Harbor: shopfront call', 'Video call', ['priya']],
  ['2026-04-18', '11:00', '12:00', 'marian', 'Tea with Marian Cole', 'Dunmore Hall café', ['marian']],
  ['2026-04-30', '10:00', '11:30', 'harbor-shopfront', 'Harbor: shopfront and signs', 'Harbor, Quay Street', ['priya']],
  ['2026-05-07', '12:30', '13:30', 'lunch-priya', 'Lunch with Priya', 'The Weir', ['priya']],
  ['2026-05-09', '12:00', '23:00', 'hen-day', "Nadia's hen day", 'Canal boat, Cotton Row lock', ['nadia', 'jess']],
  ['2026-05-15', '16:00', '16:45', 'dan', 'Talk with Dan', STUDIO, ['dan']],
  ['2026-05-21', '16:30', '17:00', 'harbor-loyalty', 'Harbor: loyalty card call', 'Video call', ['imran']],
  ['2026-05-22', '15:00', '11:00', 'fellview', 'Fellview House', 'Fellview House', ['nadia', 'mum'], '2026-05-24'],
  ['2026-05-23', '13:00', '23:30', 'wedding', 'Nadia and Sam: the wedding', 'Millbank Barn', ['nadia', 'mum', 'jess']],
  ['2026-05-28', '17:30', '18:00', 'accountant', 'Call with Joan Fenn, accountant', 'Phone'],
  ['2026-06-03', '10:00', '13:00', 'harbor-leeds', 'Harbor: the Leeds kitchen', 'Harbor, Leeds', ['imran']],
  ['2026-06-04', '15:00', '16:00', 'imran-handover', 'Imran: who does what from July', STUDIO, ['imran']],
  ['2026-06-10', '15:00', '16:00', 'harbor-menu-check', 'Harbor: menus, last check', 'Video call', ['priya']],
  ['2026-06-13', '10:30', '11:30', 'marian', 'Marian Cole', 'Dunmore Hall café', ['marian']],
  ['2026-06-16', '14:30', '15:30', 'harbor-sign-maker', 'Harbor: the sign maker', 'Signcraft North', ['imran']],
  ['2026-06-18', '15:00', '17:00', 'harbor-signoff', 'Harbor: sign-off with Rafael', 'Harbor, Quay Street', ['dan', 'priya']],
  ['2026-06-20', '11:00', '11:30', 'shed-nine', 'Shed Nine: see the desk', 'Shed Nine'],
  ['2026-06-24', '19:15', '21:30', 'pottery-last', 'Pottery: last class before summer', KILN, ['jess']],
  ['2026-06-25', '12:30', '14:30', 'leaving-lunch', 'Lunch with the studio', 'The Weir', ['dan', 'priya', 'tomasz', 'imran']],
  ['2026-06-26', '09:00', '17:00', 'last-day', 'Last day at Brightwater', STUDIO],
  ['2026-06-28', '13:00', '16:00', 'lunch-mum', "Lunch at Mum's", MUMS, ['mum', 'nadia']],
  ['2026-07-01', '09:00', '17:00', 'shed-nine', 'Shed Nine: first day at the desk', 'Shed Nine'],
  ['2026-07-06', '10:00', '12:00', 'larkhill', 'Larkhill Tea: start', "Marian's kitchen, 2 Larkhill Lane", ['marian']],
  ['2026-07-23', '09:00', '09:30', 'dentist', 'Dentist', 'Dunmore Dental'],
  ['2026-08-08', '09:00', '18:00', 'whitby', 'Whitby with Jess', 'Whitby', ['jess'], '2026-08-11'],
  ['2026-09-27', '09:30', '11:30', 'canal-run', 'Canal Run, 10 km', 'Cotton Row lock', ['jess']],
];

function buildCalendar() {
  const events = TABLE.map(([date, from, to, key, title, location, others = [], until = date]) => ({
    id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to, until, title, location,
    attendees: [OWNER, ...others.map((k) => P[k].id)],
  }));
  for (const [i, e] of events.entries()) {
    if (Date.parse(at(e.date, e.from)) >= Date.parse(at(e.until, e.to))) throw new Error(`${e.id} ends before it starts`);
    if (i && Date.parse(at(events[i - 1].date, events[i - 1].from)) > Date.parse(at(e.date, e.from))) throw new Error(`${e.id} is out of order`);
  }
  if (new Set(events.map((e) => e.id)).size !== events.length) throw new Error('two entries with one id');
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@rahmanpost.example`, account_id: ACCOUNT, calendar_id: 'cal-aaliyah', title: e.title,
  start: at(e.date, e.from), end: at(e.until, e.to), timezone: TZ, organizer_person_id: OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record, ACCOUNT };

'use strict';
// Leilani's Calendar: 120 entries from January 2025 to June 2026. Three series (the pantry board, the
// volunteers' meetings, her book club) and entries written by hand. Days, times and people agree with
// her Messages, Tasks and Mail. One entry is a record this task turns on (trace 4).
// The Calendar App stores no creation date for an entry.
const { at, TZ, addDays, weekday } = require('./lib.cjs');
const { P } = require('./people.cjs');

// DECISIVE (trace 4): the entry of 20 March 2026 at 16:00, titled as the approved design has it.
const KEONI_TALK = { id: 'evt-20260320-keoni', date: '2026-03-20', from: '16:00', to: '16:30', title: 'Talk to Keoni about taking over Saturday lead' };

const HALL = 'Kaimukī Community Hall';
const SCHOOL = 'Lehua Hill School';

// The n-th given weekday of a month.
const nth = (year, month, day, n) => {
  let d = `${year}-${String(month).padStart(2, '0')}-01`;
  while (weekday(d) !== day) d = addDays(d, 1);
  return addDays(d, 7 * (n - 1));
};
const months = (from, to) => {
  const out = [];
  for (let y = +from.slice(0, 4), m = +from.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= to; m === 12 ? (y += 1, m = 1) : m += 1) out.push([y, m]);
  return out;
};

// date, from, to, key, title, attendees, location, cancelled
const BY_HAND = [
  // ---- pantry
  ['2025-01-10', '18:30', '20:00', 'volunteers', "Volunteers' meeting: how the Saturday lead rotates", [], `${HALL}, side room`],
  ['2025-02-20', '17:30', '19:30', 'training', 'Shared Table food safety training, with Makana', ['makana'], 'Shared Table Oʻahu, training room'],
  ['2025-03-19', '10:00', '11:00', 'partners', 'Shared Table partner agencies meeting', ['darnell'], 'Shared Table Oʻahu'],
  ['2025-03-22', '08:00', '12:30', 'pantry', 'Saturday distribution: I cover the donations desk', [], HALL],
  ['2025-04-05', '12:30', '13:30', 'volunteers', "Volunteers' meeting", [], `${HALL}, side room`],
  ['2025-04-26', '08:00', '12:30', 'pantry', 'Saturday distribution: I cover intake', [], HALL],
  ['2025-05-02', '15:30', '16:00', 'banner', 'Pick up the new banner at Print Corner', [], 'Print Corner'],
  ['2025-05-08', '07:15', '10:30', 'ride-along', 'Ride along on the Thursday pickup with Mateo', ['mateo'], 'Hall car park'],
  ['2025-05-17', '07:45', '08:15', 'cooler', 'Carry the second cooler in with Tevita', ['tevita'], HALL],
  ['2025-06-24', '15:30', '16:00', 'receipts', "June receipts envelope to Noelani", ['noelani'], `${HALL}, office`],
  ['2025-07-12', '12:30', '13:30', 'volunteers', "Volunteers' meeting", [], `${HALL}, side room`],
  ['2025-11-12', '19:00', '19:45', 'receipt-wording', 'Call with the treasurer: donation receipt wording', [], ''],
  ['2025-07-19', '08:00', '12:30', 'pantry', 'Saturday distribution: I cover the produce table', [], HALL],
  ['2025-09-17', '10:00', '11:00', 'partners', 'Shared Table partner agencies meeting', ['darnell'], 'Shared Table Oʻahu'],
  ['2025-09-27', '08:00', '12:30', 'pantry', 'Saturday distribution: walk two new helpers through', [], HALL],
  ['2025-10-04', '12:30', '13:30', 'volunteers', "Volunteers' meeting", [], `${HALL}, side room`],
  ['2025-10-06', '07:30', '08:00', 'van-drop', 'Drop the pantry van at Akamai Auto (safety check)', [], 'Akamai Auto'],
  ['2025-10-07', '16:00', '16:30', 'van-pickup', 'Pick up the pantry van', [], 'Akamai Auto'],
  ['2025-11-21', '15:00', '16:00', 'turkeys', 'Turkey truck arrives at the hall', ['darnell'], HALL],
  ['2025-11-22', '07:30', '14:00', 'thanksgiving', 'Thanksgiving distribution (double shift)', [], HALL],
  ['2025-12-01', '16:30', '17:15', 'walkthrough', 'Hall walkthrough with Marisol: the 2026 booking', ['marisol'], HALL],
  ['2025-12-20', '08:00', '12:30', 'holiday', 'Holiday distribution', [], HALL],
  ['2026-01-10', '12:30', '13:30', 'volunteers', "Volunteers' meeting: summer food drive", [], `${HALL}, side room`],
  ['2026-01-28', '16:00', '16:45', 'flyers', 'Coffee with Pua: flyer sketches', ['pua'], 'Café on 12th'],
  ['2026-02-25', '12:00', '12:20', 'print-rate', 'Call Print Corner about the nonprofit rate', [], ''],
  ['2026-03-14', '08:00', '12:30', 'noelani-visit', 'Saturday distribution: Noelani comes to watch', ['noelani'], HALL],
  ['2026-03-18', '10:00', '11:00', 'partners', 'Shared Table partner agencies meeting', ['darnell'], 'Shared Table Oʻahu'],
  [KEONI_TALK.date, KEONI_TALK.from, KEONI_TALK.to, 'keoni', KEONI_TALK.title, [], ''],
  ['2026-03-25', '17:30', '18:00', 'restock', 'Wednesday restock: show Grace the storeroom, with Keoni', ['keoni', 'grace'], HALL],
  ['2026-03-28', '08:00', '12:30', 'pantry', 'Saturday distribution: sign-up sheet for the drive goes up', [], HALL],
  ['2026-04-04', '12:30', '13:30', 'volunteers', "Volunteers' meeting", [], `${HALL}, side room`],
  ['2026-05-15', '12:00', '12:30', 'flyers-due', 'Flyers due from Print Corner', [], 'Print Corner'],
  ['2026-05-17', '11:30', '14:00', 'thank-you', 'Volunteer thank-you lunch (potluck)', [], HALL],
  ['2026-06-01', '15:30', '17:00', 'bins', 'Put out the collection bins: school, library, churches', [], ''],
  ['2026-06-20', '08:00', '14:00', 'food-drive', 'Summer food drive', [], `${HALL} and car park`],
  // ---- school
  ['2025-01-23', '15:30', '17:15', 'staff', 'Staff meeting (runs long)', [], SCHOOL],
  ['2025-02-28', '13:00', '14:00', 'barcodes', 'Relabel the 500s with Jonah', ['jonah'], `${SCHOOL}, library`],
  ['2025-03-12', '11:30', '12:15', 'book-club-lunch', 'Lunch book club (covering for Jonah)', [], `${SCHOOL}, library`],
  ['2025-03-27', '09:00', '11:00', 'author', 'Author visit, grades 3 to 5', [], `${SCHOOL}, library`],
  ['2025-04-02', '13:00', '13:20', 'order-sign', 'Renee signs the spring book order', ['renee'], `${SCHOOL}, office`],
  ['2025-05-19', '07:30', '15:30', 'inventory', 'Library inventory, first day', [], `${SCHOOL}, library`],
  ['2025-05-23', '07:30', '15:30', 'inventory', 'Library inventory, last day', [], `${SCHOOL}, library`],
  ['2025-05-28', '08:30', '09:00', 'reading-list', 'Summer reading list goes home', [], SCHOOL],
  ['2025-06-03', '11:30', '12:30', 'last-day', 'Last day of school: lunch with Io', ['iolana'], ''],
  ['2025-08-02', '09:00', '13:00', 'welcome-fair', 'School welcome-back fair: library table', [], SCHOOL],
  ['2025-08-13', '07:00', '07:30', 'first-day', 'First day of school', [], SCHOOL],
  ['2025-08-20', '14:00', '15:00', 'cards', 'Grade 3 library cards with Jonah', ['jonah'], `${SCHOOL}, library`],
  ['2025-09-30', '14:00', '14:30', 'sign-up', 'Open the book fair helper sign-up', [], ''],
  ['2025-10-09', '17:00', '19:30', 'conferences', 'Parent-teacher conferences (library open)', [], SCHOOL],
  ['2025-10-17', '15:30', '16:00', 'card-reader', 'Pick up the card reader from the middle school', [], ''],
  ['2025-10-20', '14:30', '16:30', 'book-fair', 'Book fair: setup', ['jonah'], `${SCHOOL}, library`],
  ['2025-10-23', '17:00', '19:00', 'book-fair', 'Book fair: family evening', ['jonah'], `${SCHOOL}, library`],
  ['2025-10-24', '13:00', '15:00', 'book-fair', 'Book fair: pack-down', ['jonah'], `${SCHOOL}, library`],
  ['2025-12-18', '14:00', '15:00', 'class-sets', 'Collect the class sets before winter break', [], `${SCHOOL}, library`],
  ['2026-01-06', '14:15', '15:30', 'staff', 'Staff meeting: spring library hours', [], SCHOOL],
  ['2026-01-30', '07:15', '08:00', 'display', 'February display: staff picks go up', ['jonah'], `${SCHOOL}, library`],
  ['2026-03-02', '07:15', '07:45', 'posters', 'Carry in the tide pool posters with Jonah', ['jonah'], `${SCHOOL}, car park`],
  ['2026-04-24', '15:00', '15:30', 'bookmarks', 'Bookmark order due', [], ''],
  ['2026-05-18', '07:30', '15:30', 'inventory', 'Library inventory starts (closed all week)', [], `${SCHOOL}, library`],
  // ---- family and home
  ['2025-01-01', '10:00', '13:00', 'new-year', "New Year's Day at Kainoa's mom's", ['kainoa', 'iolana'], ''],
  ['2025-02-14', '18:30', '20:00', 'dinner', 'Dinner with Kainoa, the noodle place', ['kainoa'], ''],
  ['2025-03-22', '14:30', '17:00', 'regatta', 'Io: paddling regatta', ['iolana'], 'Ala Wai'],
  ['2025-04-15', '15:30', '16:30', 'dentist', 'Dentist, Io and me (Dr Imada)', ['iolana'], ''],
  ['2025-04-18', '19:00', '21:30', 'taxes', 'Taxes. Tonight.', [], ''],
  ['2025-05-11', '10:00', '12:30', 'brunch', "Mother's Day brunch", ['kainoa', 'iolana'], ''],
  ['2025-05-15', '18:30', '20:00', 'concert', 'Io: spring concert', ['iolana'], 'School cafeteria'],
  ['2025-06-28', '13:30', '15:30', 'craft-fair', 'Craft fair at the park', [], ''],
  ['2025-07-04', '16:00', '20:00', 'fourth', 'Fourth of July at home, grill', ['kainoa', 'iolana'], ''],
  ['2025-08-07', '09:40', '10:35', 'flight', 'Flight to Hilo', ['kainoa', 'iolana'], ''],
  ['2025-08-09', '17:00', '20:00', 'birthday', "Malia's birthday dinner", ['malia'], 'Hilo'],
  ['2025-08-11', '17:15', '18:10', 'flight', 'Flight home from Hilo', ['kainoa', 'iolana'], ''],
  ['2025-09-13', '15:00', '17:00', 'car-wash', 'Io: band car wash fundraiser', ['iolana'], ''],
  ['2025-10-14', '15:30', '16:30', 'dentist', 'Dentist, Io and me (Dr Imada)', ['iolana'], ''],
  ['2025-10-18', '09:00', '11:00', 'gutter', 'Gutter repair, someone at home', [], ''],
  ['2025-11-19', '14:00', '15:30', 'termites', 'Termite inspection', [], ''],
  ['2025-11-27', '15:00', '19:00', 'thanksgiving-day', "Thanksgiving at Kainoa's mom's", ['kainoa', 'iolana'], ''],
  ['2025-12-14', '10:00', '12:00', 'tree', 'Get the tree', ['kainoa', 'iolana'], ''],
  ['2025-12-25', '10:00', '10:45', 'call', 'Christmas call with Mom and Malia', ['malia'], ''],
  ['2025-12-31', '21:00', '23:45', 'fireworks', 'Fireworks from the roof', ['kainoa', 'iolana'], ''],
  ['2026-01-01', '11:00', '14:00', 'new-year', "Mochi at Kainoa's mom's", ['kainoa', 'iolana'], ''],
  ['2026-01-19', '10:00', '12:00', 'house', 'House list morning: screen door, tap washer', [], ''],
  ['2026-02-06', '18:30', '20:00', 'concert', 'Io: winter concert (call time 17:45)', ['iolana'], 'School cafeteria'],
  ['2026-02-16', '15:45', '16:30', 'paddling', 'Paddling drop-off, Ala Wai (Mondays are mine)', ['iolana'], 'Ala Wai'],
  ['2026-02-28', '17:30', '19:30', 'dinner', 'Dinner with Sachi', ['sachi'], ''],
  ['2026-03-21', '13:00', '17:00', 'regatta', 'Io: paddling regatta', ['iolana'], 'Ala Wai'],
  ['2026-04-01', '16:00', '16:30', 'driver-ed', 'Driver education sign-up opens', [], ''],
  ['2026-04-11', '07:00', '12:00', 'festival', 'Io: district band festival (bus at 7:00)', ['iolana'], ''],
  ['2026-04-14', '08:00', '08:30', 'call', 'Call Mom: knee surgery today', [], ''],
  ['2026-05-14', '18:30', '20:00', 'concert', 'Io: spring concert', ['iolana'], 'School cafeteria'],
];

function buildCalendar() {
  const events = [];
  const add = (date, from, to, key, title, attendees = [], location = '', cancelled = false) => {
    let id = `evt-${date.replace(/-/g, '')}-${key}`;
    if (events.some((e) => e.id === id)) id += '-2';
    events.push({ id, date, from, to, title, organizer: P.leilani.id, attendees: attendees.map((k) => P[k].id), location, status: cancelled ? 'cancelled' : 'confirmed' });
  };
  // The pantry board meets on the second Monday of the month. She was in Hilo in August 2025.
  for (const [y, m] of months('2025-01', '2026-06')) {
    if (y === 2025 && m === 8) continue;
    add(nth(y, m, 1, 2), '18:00', '19:30', 'board', 'Pantry board meeting', ['lokelani', 'noelani'], `${HALL}, side room`, y === 2025 && m === 7);
  }
  // Book club on the first Friday, at Sachi's. Not in July, August or December; February 2026 moved a week
  // for the winter concert.
  for (const [y, m] of months('2025-01', '2026-05')) {
    if ([7, 8, 12].includes(m)) continue;
    const moved = y === 2026 && m === 2;
    add(moved ? '2026-02-13' : nth(y, m, 5, 1), '19:00', '21:00', 'book-club', moved ? "Book club at Sachi's (moved a week)" : "Book club at Sachi's", ['sachi'], '', y === 2025 && m === 9);
  }
  for (const row of BY_HAND) add(...row);
  events.sort((a, b) => (a.date + a.from < b.date + b.from ? -1 : 1));
  // No two entries that stand may overlap: the Calendar App refuses to create such an entry.
  for (let i = 1; i < events.length; i += 1) {
    const a = events[i - 1];
    const b = events[i];
    if (a.date === b.date && a.status === 'confirmed' && b.status === 'confirmed' && b.from < a.to) throw new Error(`calendar entries overlap: ${a.id} and ${b.id}`);
  }
  return events;
}

// The record the Calendar App stores.
const record = (e) => ({
  id: e.id, uid: `${e.id}@kahale-ohana.example`, account_id: 'calendar-leilani', calendar_id: 'cal-leilani', title: e.title,
  start: at(e.date, e.from), end: at(e.date, e.to), timezone: TZ, organizer_person_id: e.organizer, attendees: e.attendees,
  location: e.location, status: e.status, sequence: e.status === 'cancelled' ? 1 : 0, attachments: [],
});

module.exports = { buildCalendar, record, KEONI_TALK };

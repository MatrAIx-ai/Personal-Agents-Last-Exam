'use strict';
// Ingrid's Calendar: 80 entries from January 2025 to December 2026.
//
// The appointment of 11 June stands here with its time and place. The skin check of 11 December does not: she booked
// it at the desk on 28 May and left it in the portal (the conversation of that afternoon says so). The trip to Duluth
// was entered on 5 June, a week after that booking, so nothing in Calendar shows the two against each other.
const { at, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const D = require('./decisive.cjs');

const STUDIO = 'Fernline studio, 640 Foundry Lane';
const FAMILY = 'Northlake Family Medicine, 1410 Juniper Avenue';
const SKIN = `${D.DERMATOLOGY.name}, ${D.DERMATOLOGY.line1}, ${D.DERMATOLOGY.line2}`;
const CHOIR = 'Grace Hall';
const DADS = "Dad's, Northfield";
const KARIS = "Kari's, Saint Paul";
const MILL = 'Mill Pond Park';
const CEDAR = 'Cedar Bend Library';

// date, from, to, slug, title, location, who else, last day
const TABLE = [
  ['2025-01-09', '10:00', '11:30', 'mill-pond-kickoff', 'Mill Pond Park: kickoff with the city', MILL, ['priscilla']],
  ['2025-01-21', '08:20', '08:50', 'dr-engstrom', 'Dr. Engstrom, yearly visit', FAMILY],
  ['2025-01-25', '09:00', '12:00', 'ski', 'Ski with Beth', 'Lake Loop trailhead', ['beth']],
  ['2025-02-05', '13:00', '14:00', 'tolland-teachers', "Tolland School yard: teachers' walk", 'Tolland School'],
  ['2025-02-16', '12:00', '15:00', 'lunch-dad', "Lunch at Dad's", DADS, ['kari']],
  ['2025-02-22', '19:00', '21:00', 'kari-concert', "Kari's orchestra: winter concert", 'Rosemill High School', ['kari']],
  ['2025-03-06', '09:00', '10:30', 'mill-pond-concept', 'Mill Pond Park: concept review', STUDIO, ['priscilla']],
  ['2025-03-15', '10:00', '12:00', 'seed-starting', 'Seed starting with Lorraine', "Lorraine's garage", ['lorraine']],
  ['2025-03-27', '14:00', '15:00', 'dentist', 'Dentist', 'Juniper Dental'],
  ['2025-04-05', '08:00', '18:00', 'madison-showcase', "Madison: Anders' showcase", 'Four Lakes College, Madison', ['anders']],
  ['2025-04-16', '08:30', '10:00', 'tolland-soil', 'Tolland School yard: soil day', 'Tolland School', ['marcus']],
  ['2025-04-20', '12:00', '16:00', 'easter', "Easter at Kari's", KARIS, ['kari']],
  ['2025-04-30', '09:00', '12:00', 'loon-lake-tags', 'Loon Lake: spring tags', 'Loon Lake Native Plants'],
  ['2025-05-10', '19:30', '21:30', 'choir-concert', 'Choir: spring concert', CHOIR, ['beth']],
  ['2025-05-13', '07:30', '07:45', 'blood-draw', 'Blood draw (thyroid)', FAMILY],
  ['2025-05-17', '09:00', '13:00', 'plant-sale', 'Garden society plant sale', 'Southside Commons', ['lorraine']],
  ['2025-05-29', '08:00', '16:00', 'mill-pond-planting', 'Mill Pond Park: planting day', MILL, ['marcus']],
  ['2025-06-07', '08:00', '14:00', 'tolland-planting', "Tolland School yard: families' planting day", 'Tolland School'],
  ['2025-06-15', '12:00', '15:00', 'fathers-day', "Father's Day at Dad's", DADS, ['kari', 'anders']],
  ['2025-06-26', '10:00', '11:00', 'hale-first-walk', 'Hale Street rooftop: first walk', 'Hale Street Lofts, roof', ['priscilla']],
  ['2025-07-04', '17:00', '21:00', 'fourth', "Fourth of July at Beth's", "Beth's", ['beth']],
  ['2025-07-16', '09:00', '10:00', 'mill-pond-walk', 'Mill Pond Park: walk with the city', MILL],
  ['2025-07-24', '11:00', '12:00', 'car', 'Car service', 'Eastlake Auto'],
  ['2025-08-02', '14:00', '11:00', 'cabin', 'Cabin, Lake Vesper', 'Lake Vesper', ['kari'], '2025-08-09'],
  ['2025-08-19', '11:10', '11:30', 'dr-engstrom', 'Dr. Engstrom, rash', FAMILY],
  ['2025-08-28', '10:00', '11:30', 'hale-structure', 'Hale Street rooftop: structure', 'Hale Street Lofts, roof', ['priscilla']],
  ['2025-08-30', '08:00', '18:00', 'anders-move', 'Move Anders into Madison', 'Four Lakes College, Madison', ['anders']],
  ['2025-09-10', '19:00', '21:00', 'choir-starts', 'Choir starts', CHOIR, ['beth']],
  ['2025-09-18', '09:00', '11:00', 'mill-pond-warranty', 'Mill Pond Park: warranty walk', MILL, ['marcus']],
  ['2025-09-27', '10:00', '13:00', 'kari-fence', "Kari's fence", KARIS, ['kari']],
  ['2025-10-08', '08:00', '12:00', 'hale-planting', 'Hale Street rooftop: planting', 'Hale Street Lofts, roof', ['marcus']],
  ['2025-10-14', '13:00', '14:00', 'cedar-interview', 'Cedar Bend Library: interview', CEDAR, ['priscilla']],
  ['2025-10-19', '12:00', '15:00', 'lunch-dad', "Lunch at Dad's", DADS, ['kari']],
  ['2025-10-25', '09:00', '12:00', 'bulbs', 'Bulbs in, at home', 'Home'],
  ['2025-11-06', '10:00', '11:30', 'cedar-kickoff', 'Cedar Bend Library: kickoff', CEDAR, ['priscilla']],
  ['2025-11-17', '15:30', '16:15', 'dr-adeyemi', 'Dr. Adeyemi, ankle', 'Northlake Orthopedics, 2250 Hadley Street, Suite 120'],
  ['2025-11-27', '14:00', '20:00', 'thanksgiving', "Thanksgiving at Kari's", KARIS, ['kari', 'anders']],
  ['2025-12-03', '09:00', '10:00', 'cedar-sketches', 'Cedar Bend Library: sketches (video)', 'Video call'],
  ['2025-12-13', '19:30', '21:30', 'choir-concert', 'Choir: winter concert', CHOIR, ['beth']],
  ['2025-12-20', '10:00', '14:00', 'baking', 'Baking day with Kari', 'Home', ['kari']],
  ['2025-12-24', '16:00', '21:00', 'christmas-eve', "Christmas Eve at Dad's", DADS, ['kari', 'anders']],
  ['2026-01-08', '08:40', '09:00', 'dr-adeyemi', 'Dr. Adeyemi, ankle check', 'Northlake Orthopedics, 2250 Hadley Street, Suite 120'],
  ['2026-01-15', '10:00', '12:00', 'cedar-review', 'Cedar Bend Library: design review', CEDAR, ['priscilla']],
  ['2026-01-24', '09:00', '12:00', 'ski', 'Ski with Beth', 'Lake Loop trailhead', ['beth']],
  ['2026-01-29', '13:00', '14:30', 'petrakis-first-walk', 'Petrakis: first walk', 'Petrakis house, Linden Hills'],
  ['2026-02-07', '19:00', '21:00', 'kari-concert', "Kari's orchestra: winter concert", 'Rosemill High School', ['kari']],
  ['2026-02-12', '09:00', '10:30', 'spirit-bluff-call', "Spirit Bluff Commons: owners' call", 'Video call', ['priscilla']],
  ['2026-02-21', '11:00', '14:00', 'dad-82', "Dad's 82nd birthday", DADS, ['kari', 'anders']],
  ['2026-02-26', '14:00', '15:00', 'dentist', 'Dentist', 'Juniper Dental'],
  ['2026-03-05', '10:00', '11:30', 'petrakis-concept', 'Petrakis: concept', STUDIO],
  ['2026-03-12', '10:00', '16:00', 'duluth-first-walk', 'Duluth: first walk, Spirit Bluff', 'Spirit Bluff Commons, Duluth', [], '2026-03-13'],
  ['2026-03-21', '10:00', '12:00', 'seed-starting', 'Seed starting with Lorraine', "Lorraine's garage", ['lorraine']],
  ['2026-03-26', '09:00', '10:00', 'cedar-bids', 'Cedar Bend Library: bids', CEDAR],
  ['2026-04-05', '12:00', '16:00', 'easter', "Easter at Kari's", KARIS, ['kari']],
  ['2026-04-14', '08:20', '08:50', 'dr-engstrom', 'Dr. Engstrom, yearly visit', FAMILY],
  ['2026-04-18', '09:00', '13:00', 'rain-garden', 'Garden society: rain garden day', 'Southside Commons', ['lorraine']],
  ['2026-04-23', '09:00', '11:00', 'loon-lake-tags', 'Loon Lake: tags for Petrakis', 'Loon Lake Native Plants'],
  ['2026-05-02', '19:30', '21:30', 'choir-concert', 'Choir: spring concert', CHOIR, ['beth']],
  ['2026-05-06', '13:00', '14:30', 'petrakis-draft', 'Petrakis: planting plan, first draft', STUDIO],
  ['2026-05-09', '08:00', '18:00', 'madison-showcase', "Madison: Anders' showcase", 'Four Lakes College, Madison', ['anders']],
  ['2026-05-16', '09:00', '13:00', 'plant-sale', 'Garden society plant sale', 'Southside Commons', ['lorraine']],
  ['2026-05-21', '08:30', '10:00', 'cedar-footings', 'Cedar Bend Library: footings walk', CEDAR, ['marcus']],
  [D.VISIT.date, D.VISIT.from, D.VISIT.to, 'dr-haddad', 'Dr. Haddad', SKIN],
  ['2026-05-31', '12:00', '15:00', 'lunch-dad', "Lunch at Dad's", DADS, ['kari']],
  ['2026-06-03', '10:00', '11:30', 'petrakis-review', 'Petrakis: planting plan review', STUDIO, ['priscilla']],
  ['2026-06-03', '19:00', '21:00', 'choir-last', 'Choir: last rehearsal before summer', CHOIR, ['beth']],
  ['2026-06-04', '08:30', '09:30', 'cedar-walk', 'Cedar Bend Library: site walk with Marcus', CEDAR, ['marcus']],
  ['2026-06-08', '13:00', '14:00', 'cedar-call', 'Cedar Bend Library: progress call', 'Video call'],
  ['2026-06-09', '08:00', '09:00', 'sedge', 'Pick up the sedge for Petrakis', 'Loon Lake Native Plants'],
  ['2026-06-10', '08:00', '14:00', 'petrakis-planting', 'Petrakis: planting day', 'Petrakis house, Linden Hills', ['marcus']],
  // DECISIVE: the appointment, with its time and place.
  [D.APPOINTMENT.date, D.APPOINTMENT.from, D.APPOINTMENT.to, 'dr-haddad', D.APPOINTMENT.title, SKIN],
  ['2026-06-12', '09:00', '10:00', 'cedar-stone', 'Cedar Bend Library: stone delivery', CEDAR, ['marcus']],
  ['2026-06-19', '18:05', '19:00', 'anders-train', 'Anders arrives (train)', 'Union Depot, Saint Paul', ['anders']],
  ['2026-06-27', '09:00', '13:00', 'open-gardens', 'Garden society: open gardens day', 'Starts at Southside Commons', ['lorraine']],
  ['2026-07-04', '17:00', '21:00', 'fourth', "Fourth of July at Beth's", "Beth's", ['beth']],
  ['2026-07-23', '11:00', '12:00', 'car', 'Car service', 'Eastlake Auto'],
  ['2026-08-01', '14:00', '11:00', 'cabin', 'Cabin, Lake Vesper', 'Lake Vesper', ['kari'], '2026-08-08'],
  ['2026-10-03', '12:00', '15:00', 'kari-birthday', "Kari's birthday lunch", DADS, ['kari']],
  ['2026-12-05', '19:30', '21:30', 'choir-concert', 'Choir: winter concert', CHOIR, ['beth']],
  // DECISIVE: she is away from Thursday to Monday evening. Calendar has no all-day entry, so it runs from midnight.
  [D.DULUTH.from, '00:00', '23:59', 'duluth', D.DULUTH.title, D.DULUTH.location, [], D.DULUTH.to],
];

function buildCalendar() {
  const events = TABLE.map(([date, from, to, key, title, location, others = [], until = date]) => ({
    id: `evt-${date.replace(/-/g, '')}-${key}`, date, from, to, until, title, location,
    attendees: [D.OWNER, ...others.map((k) => P[k].id)],
  }));
  for (const [i, e] of events.entries()) {
    if (Date.parse(at(e.date, e.from)) >= Date.parse(at(e.until, e.to))) throw new Error(`${e.id} ends before it starts`);
    if (i && Date.parse(at(events[i - 1].date, events[i - 1].from)) > Date.parse(at(e.date, e.from))) throw new Error(`${e.id} is out of order`);
  }
  for (const [id, wanted] of [[D.APPOINTMENT.event_id, D.APPOINTMENT.title], [D.DULUTH.event_id, D.DULUTH.title]]) if (events.find((e) => e.id === id)?.title !== wanted) throw new Error(`${id} is not in the table`);
  return events;
}
const record = (e) => ({
  id: e.id, uid: `${e.id}@lakemail.example`, account_id: 'calendar-ingrid', calendar_id: 'cal-ingrid', title: e.title,
  start: at(e.date, e.from), end: at(e.until, e.to), timezone: TZ, organizer_person_id: D.OWNER, attendees: e.attendees,
  location: e.location, status: 'confirmed', sequence: 0, attachments: [],
});
module.exports = { buildCalendar, record };

'use strict';
// Anjali's Calendar: 90 entries. The 32 league games (31 played, and the last round of 2026 on
// Thursday 18 June against Kiran Joglekar), site visits, reviews and client meetings at work,
// trains to Nagpur, and a few evenings with friends. Five entries fall after the first session.
const { at, addDays, shortDate, TZ } = require('./lib.cjs');
const { P } = require('./people.cjs');
const League = require('./league.cjs');
const { SITE_VISITS } = require('./notes.cjs');

const OFFICE = 'Mutha Structural Consultants, Baner';
const SERVER = 'Sahyadri Online League server';
const leagueTitle = (g) => `League R${g.round}: ${g.colour} against ${g.opponent}`;
const leagueId = (g) => `evt-league-${g.season || 2026}-r${String(g.round).padStart(2, '0')}`;

// Site visits that have no note: date, site
const MORE_VISITS = [['2025-02-18', 'Baner tower'], ['2025-06-10', 'Baner tower'], ['2025-08-07', 'Baner tower'], ['2025-10-07', 'Baner tower'], ['2025-12-11', 'Baner tower'], ['2026-01-17', 'Wakad apartments'], ['2026-03-10', 'Wakad apartments'], ['2026-05-02', 'Wakad apartments'], ['2026-06-09', 'Wakad apartments']];
const VISIT_HOURS = { '2025-01-13': ['16:00', '18:00'], '2025-03-22': ['06:00', '13:30'], '2026-02-14': ['14:00', '17:00'], '2026-05-16': ['08:00', '11:00'] };
const REVIEWS = [['2025-01-21', 'Peer review: Baner tower'], ['2025-03-04', 'Design review: Baner, floors 5 to 8'], ['2025-04-02', 'Design review: Nashik warehouse'], ['2025-06-03', 'Design review: Nashik, close-out'], ['2025-08-12', 'Design review: Baner basement'],
  ['2025-09-12', 'Appraisal meeting'], ['2025-11-11', 'Design review: Baner terrace'], ['2025-12-19', 'Year-end submissions: final check'], ['2026-02-24', 'Design review: Wakad podium'], ['2026-04-28', 'Tender review: Hinjewadi structure package'], ['2026-06-12', 'Design review: Wakad, floors 3 to 6']];
const CLIENTS = [['2025-04-03', '11:00', '12:30', 'Nashik warehouse: kick-off with the client', 'Nashik'], ['2025-05-27', '15:00', '16:00', 'Nashik warehouse: handover call', OFFICE], ['2025-07-22', '11:00', '12:00', 'Baner tower: client meeting', OFFICE],
  ['2025-10-30', '15:00', '16:00', 'Baner tower: client meeting', OFFICE], ['2026-01-08', '11:00', '12:30', 'Wakad apartments: kick-off with the client', OFFICE], ['2026-05-30', '14:00', '15:00', 'Hinjewadi tender: submission', OFFICE]];
// date, start, end date, end, title, place
const PERSONAL = [
  ['2025-01-10', '20:00', '2025-01-10', '22:00', 'Dinner with Ketaki', 'The Irani place, Deccan', 'ketaki'],
  ['2025-03-28', '17:40', '2025-03-29', '09:05', 'Train to Nagpur', 'Pune Junction', null],
  ['2025-03-31', '18:00', '2025-04-01', '09:45', 'Train back to Pune', 'Nagpur station', null],
  ['2025-06-27', '18:00', '2025-06-27', '18:45', 'Dentist', 'Kothrud', null],
  ['2025-06-28', '05:15', '2025-06-28', '18:30', 'Rajmachi trek with Ketaki', 'Lonavala', 'ketaki'],
  ['2025-07-19', '20:00', '2025-07-19', '22:00', 'Dinner with Ketaki', 'Deccan', 'ketaki'],
  ['2025-09-07', '19:00', '2025-09-07', '21:00', "Ganpati at Ketaki's", 'Sadashiv Peth', 'ketaki'],
  ['2025-09-26', '13:00', '2025-09-26', '14:15', 'Lunch with Aditi', 'Baner', 'aditi'],
  ['2025-10-17', '17:40', '2025-10-18', '09:05', 'Train to Nagpur', 'Pune Junction', null],
  ['2025-10-25', '18:00', '2025-10-26', '09:45', 'Train back to Pune', 'Nagpur station', null],
  ['2025-11-16', '10:00', '2025-11-16', '11:30', 'Society AGM', 'Parijat Housing Society, parking', 'suhas'],
  ['2026-01-12', '18:30', '2026-01-12', '19:15', 'Dentist', 'Kothrud', null],
  ['2026-01-25', '17:40', '2026-01-26', '09:05', 'Train to Nagpur', 'Pune Junction', null],
  ['2026-01-28', '18:00', '2026-01-29', '09:45', 'Train back to Pune', 'Nagpur station', null],
  ['2026-02-14', '19:15', '2026-02-14', '21:45', 'Film with Ketaki', 'River road', 'ketaki'],
  ['2026-05-31', '20:00', '2026-05-31', '22:00', 'Dinner with Ketaki', 'Deccan', 'ketaki'],
  ['2026-06-16', '18:30', '2026-06-16', '19:15', 'Dentist', 'Kothrud', null],
  ['2026-06-21', '10:00', '2026-06-21', '11:00', 'Society meeting: monsoon repairs', 'Parijat Housing Society, parking', 'suhas'],
];

function buildCalendar() {
  const events = [];
  const add = (id, title, startDate, from, endDate, to, organizer, attendees, location) => events.push({
    id, uid: `${id}@tapal.example`, account_id: 'calendar-anjali', calendar_id: 'cal-anjali', title, start: at(startDate, from), end: at(endDate, to), timezone: TZ,
    organizer_person_id: organizer, attendees, location, status: 'confirmed', sequence: 0, attachments: [],
  });
  const me = P.anjali.id;
  for (const g of [...League.games, { ...League.NEXT, season: 2026 }]) add(leagueId(g), leagueTitle(g), g.date, League.START_TIME, g.date, '22:45', P.mrunal.id, [me], SERVER);
  for (const [date, site] of [...SITE_VISITS.map(([d, s]) => [d, s]), ...MORE_VISITS]) {
    const [from, to] = VISIT_HOURS[date] || ['09:30', '12:30'];
    add(`evt-site-${date}`, `Site visit: ${site}`, date, from, date, to, me, [me, P.tejas.id], site);
  }
  for (const [date, title] of REVIEWS) add(`evt-review-${date}`, title, date, '11:00', date, '12:00', P.nikhil.id, [P.nikhil.id, me], OFFICE);
  for (const [date, from, to, title, place] of CLIENTS) add(`evt-client-${date}`, title, date, from, date, to, P.nikhil.id, [P.nikhil.id, me], place);
  PERSONAL.forEach(([date, from, endDate, to, title, place, who]) => add(`evt-own-${date}-${title.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')}`, title, date, from, endDate, to, me, who ? [me, P[who].id] : [me], place));
  events.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  for (let i = 1; i < events.length; i += 1) if (events[i].start < events[i - 1].end) throw new Error(`calendar: ${events[i - 1].id} and ${events[i].id} overlap`);
  return events;
}

module.exports = { buildCalendar, leagueTitle, leagueId, OFFICE, addDays, shortDate };

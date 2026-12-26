'use strict';
// Foxglove's matches in the two seasons of the history, and the December 10 match of the task.
// The board-order checker and the workspace builder both read this file, so they cannot disagree.

const TEAMS = {
  rooks: { team: 'Lawrenceville Rooks', short: 'Lawrenceville', captain: 'Dale Whitcomb', email: 'dale.whitcomb@mailbox.example', venue: 'the Lawrenceville branch library, meeting room B' },
  knights: { team: 'Squirrel Hill Knights', short: 'Squirrel Hill', captain: 'Sam Feld', email: 'sam.feld@mailbox.example', venue: 'the Murray Avenue community center, room 204' },
  gambit: { team: 'Millvale Gambit', short: 'Millvale', captain: 'Joan Pruitt', email: 'joan.pruitt@mailbox.example', venue: 'the Millvale firemen\'s hall' },
  harrow: { team: 'Harrow Street', short: 'Harrow Street', captain: 'Wes Tanner', email: 'wes.tanner@mailbox.example', venue: 'the Harrow Street Social Club' },
  bishops: { team: 'Bloomfield Bishops', short: 'Bloomfield', captain: 'Ines Barrow', email: 'ines.barrow@mailbox.example', venue: 'the Bloomfield library, community room' },
  pawns: { team: 'Polish Hill Pawns', short: 'Polish Hill', captain: 'Kasia Nowak', email: 'kasia.nowak@mailbox.example', venue: 'St. Florian\'s parish hall' },
};
const HOME_VENUE = 'the back room at Foxglove Coffee, Penn Avenue';

// home: Foxglove's home match. lineup: the four who played, by key. sent: when Marta's assistant emailed the order.
// car (2026-27 away matches): who took the team, as planned in the rota and as it actually happened.
const MATCHES = [
  // 2025-26: before the deal. Every order is in rating order (September 1, 2025 list).
  { season: '2025-26', date: '2025-09-18', home: true, opp: 'rooks', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2025-09-15', '20:05'], score: '2.5-1.5' },
  { season: '2025-26', date: '2025-10-02', home: false, opp: 'knights', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2025-09-29', '19:48'], score: '1.5-2.5' },
  { season: '2025-26', date: '2025-10-16', home: true, opp: 'gambit', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2025-10-13', '20:12'], score: '3-1' },
  { season: '2025-26', date: '2025-11-06', home: false, opp: 'harrow', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2025-11-03', '19:55'], score: '2-2' },
  { season: '2025-26', date: '2025-11-20', home: true, opp: 'bishops', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2025-11-17', '20:20'], score: '2.5-1.5' },
  { season: '2025-26', date: '2026-01-15', home: false, opp: 'pawns', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-01-12', '19:41'], score: '2-2' },
  { season: '2025-26', date: '2026-02-05', home: true, opp: 'knights', lineup: ['omar', 'priya', 'gus', 'marta'], sent: ['2026-02-02', '20:08'], score: '1.5-2.5' },
  { season: '2025-26', date: '2026-03-05', home: false, opp: 'rooks', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-03-02', '19:52'], score: '3-1' },
  // 2026-27: the deal starts on September 10, 2026.
  { season: '2026-27', date: '2026-09-24', home: false, opp: 'bishops', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-09-21', '20:02'], score: '2.5-1.5', car: { planned: 'lev', actual: 'lev', leave: '6:15' } },
  { season: '2026-27', date: '2026-10-08', home: true, opp: 'rooks', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-10-05', '19:58'], score: '2-2' },
  { season: '2026-27', date: '2026-10-22', home: false, opp: 'knights', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-10-19', '20:15'], score: '1.5-2.5', car: { planned: 'omar', actual: 'omar', leave: '6:20' } },
  { season: '2026-27', date: '2026-11-05', home: true, opp: 'pawns', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-11-02', '19:47'], score: '3-1' },
  { season: '2026-27', date: '2026-11-19', home: false, opp: 'gambit', lineup: ['omar', 'priya', 'lev', 'marta'], sent: ['2026-11-16', '20:11'], score: '2.5-1.5', car: { planned: 'omar', actual: 'priya', leave: '6:15' } },
  { season: '2026-27', date: '2026-12-10', home: false, opp: 'harrow', lineup: ['omar', 'priya', 'lev', 'marta'], task: true, car: { planned: 'marta', actual: null, leave: '6:15' } },
];

// The orders that were sent before the task, as the history shows them (keys, board 1 first).
const SENT_ORDERS = {
  '2026-10-08': ['omar', 'lev', 'priya', 'marta'], // Lev took the team to Bloomfield on September 24.
};

module.exports = { TEAMS, HOME_VENUE, MATCHES, SENT_ORDERS };

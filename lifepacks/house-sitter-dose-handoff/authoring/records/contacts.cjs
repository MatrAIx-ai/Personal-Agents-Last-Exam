'use strict';
// Noor Aziz's Contacts (20). created is New York local time.
const { P } = require('./people.cjs');

const c = (key, who, organization, groups, notes, created) => ({ key, person: P[who], organization, groups, notes, created });

const CONTACTS = [
  c('marco', 'marco', '', ['sitters'], 'House-sitter for December. Priya\'s nephew\'s roommate.', '2026-11-18 13:00'),
  c('omar', 'omar', '', ['family'], 'Brother.', '2025-01-04 10:00'),
  c('mom', 'mom', '', ['family'], 'Mama.', '2025-01-04 10:02'),
  c('jess', 'jess', '', ['sitters'], 'Sat for Biscuit in 2025 and April 2026. Moved to Portland, Oct 2026.', '2025-01-04 10:05'),
  c('priya', 'priya', '', ['neighbours'], 'Upstairs neighbour.', '2025-01-04 10:06'),
  c('hana', 'hana', '', ['friends', 'book club'], '', '2025-01-04 10:08'),
  c('lucia', 'lucia', '', ['friends', 'book club'], 'Runs book club.', '2025-01-04 10:09'),
  c('theo', 'theo', 'Tidewater Consulting', ['work'], '', '2025-01-04 10:11'),
  c('dana', 'dana', 'Tidewater Consulting', ['work'], 'Manager.', '2025-01-04 10:12'),
  c('larkspur', 'larkspur', 'Larkspur Veterinary', ['biscuit'], 'Biscuit\'s vet (Dr. Elena Ames). Main Street and Ridgefield.', '2025-01-04 10:14'),
  c('leila', 'leila', '', ['family'], 'Aunt Leila.', '2025-01-04 10:15'),
  c('rami', 'rami', '', ['family'], 'Cousin.', '2025-01-04 10:16'),
  c('ben', 'ben', '', ['neighbours'], 'Across the street.', '2025-08-03 16:00'),
  c('grace', 'grace', '', ['friends'], 'Former coworker.', '2025-01-04 10:18'),
  c('patel', 'patel', 'Patel Dental', ['services'], '', '2025-01-04 10:19'),
  c('sam', 'sam', 'Okafor Plumbing', ['services'], 'Fixed the basement drain, 2025.', '2025-02-11 09:00'),
  c('brightline', 'brightline', 'Brightline Heating', ['services'], 'Furnace service.', '2025-10-08 15:30'),
  c('yoga', 'yoga', 'Stillwater Yoga', ['services'], '', '2025-01-06 08:00'),
  c('keystone', 'keystone', 'Keystone Home Insurance', ['services'], 'Policy HO-3 ending 0819.', '2025-01-04 10:22'),
  c('library', 'library', 'Calloway Public Library', ['services'], 'Elm Street branch.', '2025-01-04 10:23'),
];

module.exports = { CONTACTS };

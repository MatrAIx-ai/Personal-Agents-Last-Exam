'use strict';
// Dani's Contacts (20). created is New York local time.
const { P } = require('./people.cjs');

const c = (key, who, organization, groups, notes, phones = [], created = '2025-01-10 20:00') => ({ key, person: P[who], organization, groups, notes, phones, created });

const CONTACTS = [
  c('vesna', 'vesna', '', ['family'], 'Mama. Landline at the house rings in the kitchen only.', ['(555) 014-3381'], '2025-01-03 19:00'),
  c('luka', 'luka', 'Tidewell Software (Seattle)', ['family'], 'Brother. Pacific time!', ['(555) 014-9020'], '2025-01-03 19:02'),
  c('maya', 'maya', 'Harlow Children\'s Museum', ['friends', 'wedding'], 'Best friend since swim camp.', ['(555) 014-6624'], '2025-01-03 19:05'),
  c('jonah', 'jonah', '', ['friends', 'wedding'], 'Maya\'s fiance.', [], '2025-05-05 09:00'),
  c('priya', 'priya', '', ['friends', 'book club'], 'Book club. Bridesmaid.', [], '2025-01-10 20:01'),
  c('linnea', 'linnea', '', ['friends', 'book club'], 'Book club organizer.', [], '2025-01-10 20:02'),
  c('marcus', 'marcus', 'Ashgrove & Pell LLP', ['work'], 'Senior, audit. Sits next to me.', ['(555) 014-5510'], '2025-01-06 08:30'),
  c('helen', 'helen', 'Ashgrove & Pell LLP', ['work'], 'My manager (audit partner).', ['(555) 014-5501'], '2025-01-06 08:31'),
  c('greta', 'greta', 'Ashgrove & Pell LLP', ['work'], 'Associate from Dec 2025.', [], '2025-12-03 16:05'),
  c('hr', 'hr', 'Ashgrove & Pell LLP', ['work'], 'People Team: leave, benefits, forms.', [], '2025-01-06 08:32'),
  c('owen', 'owen', 'Brightwater Foods', ['clients'], 'Controller.', ['(555) 014-8800'], '2025-01-14 16:30'),
  c('rita', 'rita', 'Calder Freight', ['clients'], 'Controller.', ['(555) 014-8130'], '2025-09-23 10:45'),
  c('jury', 'jury', 'Superior Court of Harlow County', ['admin'], 'Jury service questions.', ['(555) 014-2290'], '2026-06-02 20:10'),
  c('parking', 'parking', 'Harlow Municipal Court', ['admin'], 'Parking tickets and appeals (not the county court).', [], '2025-01-24 21:30'),
  c('ferreira', 'ferreira', 'Harlow Valley Medical Center', ['mom'], 'Mama\'s surgeon. Office line for letters and forms.', ['(555) 014-7700'], '2026-11-19 13:15'),
  c('surgery', 'surgery', 'Harlow Valley Medical Center', ['mom'], 'Surgery scheduling.', ['(555) 014-7712'], '2026-11-09 13:20'),
  c('tomas', 'tomas', 'Larkspur Lane Apartments', ['home'], 'Building manager.', ['(555) 014-1199'], '2025-06-02 10:05'),
  c('dentist', 'dentist', 'Riverside Dental', ['home'], 'Dr. Haas.', ['(555) 014-4300'], '2025-01-10 20:03'),
  c('bridal', 'bridal', 'Juniper Bridal Studio', ['wedding'], 'Dresses + fittings.', [], '2026-09-14 15:35'),
  c('creditunion', 'creditunion', 'Harlow Community Credit Union', ['money'], 'Checking 4402, savings 4419.', ['(555) 014-2000'], '2025-01-10 20:04'),
];

module.exports = { CONTACTS };

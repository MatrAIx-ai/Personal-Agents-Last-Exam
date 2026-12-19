'use strict';
// Everyone who appears in Corinne's records. All of them are invented, and so is the town of Penmarrow.
const { seeded, at } = require('./lib.cjs');

const CORINNE_ADDRESS = 'corinne.ouellette@tidewatermail.example';
const TOWN_ALERTS = 'alerts@penmarrow-maine.example';
const WEATHER_DESK = 'bulletin@midcoastweatherdesk.example';

// key: [person_id, name, email or null, phone, organisation, what Corinne wrote on the contact card]
// The cards of her father, her aunt and her cousin say who they are and nothing about the Fourth.
const table = {
  corinne: ['person-corinne-ouellette', 'Corinne Ouellette', CORINNE_ADDRESS, '+1 207 555 0100', 'Penmarrow Community Hospital', ''],
  raymond: ['person-raymond-ouellette', 'Raymond Ouellette', 'r.ouellette41@tidewatermail.example', '+1 207 555 0101', '', 'Dad. 41 Wharf Street.'],
  colette: ['person-colette-michaud', 'Colette Michaud', null, '+1 207 555 0102', '', 'Aunt Colette. Her camp is on Pleasant Pond, open May to October.'],
  denis: ['person-denis-michaud', 'Denis Michaud', null, '+1 207 555 0103', '', 'Cousin Denis. Has the truck and the trailer.'],
  lucie: ['person-lucie-ouellette', 'Lucie Ouellette', null, '+1 207 555 0104', '', 'Lucie. Clarinet.'],
  bev: ['person-bev-sawyer', 'Bev Sawyer', 'bev.sawyer@penmarrowhospital.example', '+1 207 555 0105', 'Penmarrow Community Hospital', 'Respiratory. Mostly nights.'],
  marcus: ['person-marcus-pelletier', 'Marcus Pelletier', 'marcus.pelletier@penmarrowhospital.example', '+1 207 555 0106', 'Penmarrow Community Hospital', 'Respiratory Care manager. He keeps the schedule.'],
  rachel: ['person-rachel-cyr', 'Rachel Cyr', 'rachel.cyr@penmarrowhospital.example', '+1 207 555 0107', 'Penmarrow Community Hospital', 'Respiratory, days. We carpool when our shifts line up.'],
  nadine: ['person-nadine-tremblay', 'Nadine Tremblay', 'nadine.tremblay@tidewatermail.example', '+1 207 555 0108', '', 'Nadine and Luc. The house with the pool on Gull Hill Road.'],
  sylvie: ['person-sylvie-gagnon', 'Sylvie Gagnon', 'sylvie.gagnon@tidewatermail.example', '+1 207 555 0109', '', 'Sylvie. Since first grade.'],
  hannah: ['person-hannah-boucher', 'Hannah Boucher', 'hannah.boucher@tidewatermail.example', '+1 207 555 0110', '', "Maya's mom. Band carpool."],
  joanne: ['person-joanne-leavitt', 'Joanne Leavitt', null, '+1 207 555 0111', '', 'Next door. Has our spare key.'],
  gary: ['person-gary-nadeau', 'Gary Nadeau', 'service@harborauto-penmarrow.example', '+1 207 555 0112', 'Harbor Auto', 'Harbor Auto. Texts when the car is ready.'],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note]]) => [key, { key, id, name, email, phone, organization, note }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The eleven people Corinne has a Messages thread of her own with, and three groups. She has no thread with Denis alone.
// A conversation ID is the start of every message ID in it, so a search for it returns the thread.
const THREADS = ['raymond', 'colette', 'lucie', 'bev', 'marcus', 'rachel', 'nadine', 'sylvie', 'hannah', 'joanne', 'gary'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => ({ raymond: 'Dad', colette: 'Aunt Colette', gary: 'Gary (Harbor Auto)' }[key] || P[key].name);
// Her father is in three conversations: his own thread "Dad", the family group, and "Denis (wood and truck)", which
// carries only Denis's name: there Denis and her father arrange his firewood and the truck runs, with her reading along.
// He is not in "Aunt Colette", and not in "Dad's 75th", which she made with Colette and Denis in February 2025 for his
// surprise birthday and which the three of them have used since for what he is not to read.
const FAMILY_GROUP = { key: 'family', id: 'conv-ouellettes-michauds', title: 'Ouellettes & Michauds', members: ['corinne', 'raymond', 'colette', 'denis', 'lucie'] };
const WOOD_GROUP = { key: 'wood', id: 'conv-denis-wood-and-truck', title: 'Denis (wood and truck)', members: ['corinne', 'raymond', 'denis'] };
const BIRTHDAY_GROUP = { key: 'dad75', id: 'conv-dads-75th', title: "Dad's 75th", members: ['corinne', 'colette', 'denis'] };
const GROUPS = [FAMILY_GROUP, WOOD_GROUP, BIRTHDAY_GROUP];

// Contacts: one card per person above, and a few cards with no person behind them.
const CARD_DATE = at('2025-01-01', '09:40');
const DISPLAY = { raymond: 'Dad (Raymond Ouellette)', colette: 'Aunt Colette (Colette Michaud)' };
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'corinne').map((p) => ({
    id: `contact-${p.id.replace(/^person-/, '')}`, account_id: 'contacts-corinne', ...seeded(CARD_DATE),
    display_name: DISPLAY[p.key] || p.name, person_id: p.id, emails: p.email ? [p.email] : [], phones: [p.phone],
    organization: p.organization, groups: [], notes: p.note, archived: false,
  })),
  ...[
    ['contact-hospital-staffing', 'Penmarrow Community Hospital, staffing office', 'staffing@penmarrowhospital.example', '+1 207 555 0201', 'Posts the schedule every four weeks.'],
    ['contact-middle-school-office', 'Penmarrow Middle School, office', 'office@penmarrowschools.example', '+1 207 555 0202', 'Absences before 8 a.m.'],
    ['contact-mr-bouchard', 'Mr. Bouchard (band)', 'theo.bouchard@penmarrowschools.example', '+1 207 555 0203', 'Band director. Sends the call times.'],
    ['contact-orthodontist', 'Dr. Levesque, orthodontist', 'appointments@midcoastortho.example', '+1 207 555 0204', "Lucie's braces. Every eight weeks, Tuesdays."],
    ['contact-harbor-family-dental', 'Harbor Family Dental', 'frontdesk@harborfamilydental.example', '+1 207 555 0205', 'Both of us. Spring and fall.'],
    ['contact-downeast-fuel', 'Downeast Fuel', 'orders@downeastfuel.example', '+1 207 555 0206', 'Heating oil, automatic delivery.'],
    ['contact-kim-hair', 'Kim (hair)', null, '+1 207 555 0207', 'Shear Delight on Main Street. Fridays at four.'],
    ['contact-town-office', 'Town of Penmarrow, town office', 'townoffice@penmarrow-maine.example', '+1 207 555 0208', 'Transfer station stickers and registrations. Closed Wednesdays.'],
    ['contact-credit-union', 'Penmarrow Credit Union', 'memberservices@penmarrowcu.example', '+1 207 555 0209', ''],
    ['contact-roland-plow', 'Roland (plow)', null, '+1 207 555 0210', 'Plows my driveway and Dad\'s. Paid by the storm.'],
  ].map(([id, display_name, email, phone, notes]) => ({
    id, account_id: 'contacts-corinne', ...seeded(CARD_DATE), display_name, person_id: null, emails: email ? [email] : [], phones: [phone],
    organization: '', groups: [], notes, archived: false,
  })),
];

module.exports = { P, people, contacts, THREADS, FAMILY_GROUP, WOOD_GROUP, BIRTHDAY_GROUP, GROUPS, convId, convTitle, CORINNE_ADDRESS, TOWN_ALERTS, WEATHER_DESK };

'use strict';
// Everyone who appears in Ingrid's records. All of them are invented.
const { OWNER, ADDRESS, NOTICES } = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  ingrid: [OWNER, 'Ingrid Solberg'],
  kari: ['person-kari-solberg', 'Kari Solberg'],
  anders: ['person-anders-solberg', 'Anders Solberg'],
  priscilla: ['person-priscilla-yang', 'Priscilla Yang'],
  marcus: ['person-marcus-oyelowo', 'Marcus Oyelowo'],
  lorraine: ['person-lorraine-becker', 'Lorraine Becker'],
  beth: ['person-beth-carmody', 'Beth Carmody'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The six people Ingrid has a Messages thread with.
const THREADS = ['kari', 'anders', 'priscilla', 'marcus', 'lorraine', 'beth'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;

// Addresses that write to her, and the name the assistant uses for each.
const SENDERS = {
  northlake: [NOTICES, 'Northlake Patient Portal'],
  power: ['accounts@prairiegridpower.example', 'Prairie Grid Power'],
  water: ['water@citybilling.example', 'City water and sewer'],
  society: ['news@southsidegardensociety.example', 'Southside Garden Society'],
  choir: ['office@gracehallchoir.example', 'Grace Hall Choir'],
  nursery: ['orders@loonlakenatives.example', 'Loon Lake Native Plants'],
  library: ['loans@juniperlibrary.example', 'Juniper Avenue Library'],
  ski: ['trails@lakeloopski.example', 'Lake Loop Ski Club'],
  college: ['bursar@fourlakescollege.example', 'Four Lakes College'],
  housing: ['housing@fourlakescollege.example', 'Four Lakes College housing'],
  insurer: ['service@harborpinemutual.example', 'Harbor Pine Mutual'],
  garage: ['service@eastlakeauto.example', 'Eastlake Auto'],
  dentist: ['desk@juniperdental.example', 'Juniper Dental'],
  city: ['permits@millpondparks.example', 'Mill Pond parks office'],
  tolland: ['renata.oyler@tollandschool.example', 'Renata Oyler, Tolland School'],
  hale: ['d.whitcroft@halestreetlofts.example', 'Dorian Whitcroft, Hale Street Lofts'],
  cedar: ['joan.tillery@cedarbendlibrary.example', 'Joan Tillery, Cedar Bend Library'],
  eleni: ['eleni.petrakis@lakemail.example', 'Eleni Petrakis'],
  spirit: ['raymond.aho@spiritbluffcommons.example', 'Raymond Aho, Spirit Bluff Commons'],
  mateo: ['mateo@fernlinestudio.example', 'Mateo Duarte'],
  studio: ['priscilla@fernlinestudio.example', 'Priscilla Yang'],
};
const NAME_OF = Object.fromEntries(Object.values(SENDERS).map(([address, name]) => [address, name]));

module.exports = { P, people, THREADS, convId, SENDERS, NAME_OF, OWNER, ADDRESS };

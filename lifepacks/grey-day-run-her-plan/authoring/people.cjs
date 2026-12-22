'use strict';
// Everyone who appears in Sunniva's records. All of them are invented.
const { seeded, at } = require('./lib.cjs');

const SUNNIVA_ADDRESS = 'sunniva.dahl@postkasse.example';

// key: [person_id, name, email, phone, organisation, what Sunniva wrote on the contact card]
const table = {
  sunniva: ['person-sunniva-dahl', 'Sunniva Dahl', SUNNIVA_ADDRESS, '+47 000 10 100', 'Nilsen & Moe Landskap', ''],
  ragnhild: ['person-ragnhild-nilsen', 'Ragnhild Nilsen', 'ragnhild@nilsenmoe.example', '+47 000 10 101', 'Nilsen & Moe Landskap', 'Partner at the practice. My manager.'],
  eirik: ['person-eirik-moe', 'Eirik Moe', 'eirik@nilsenmoe.example', '+47 000 10 102', 'Nilsen & Moe Landskap', 'Partner. Runs the stand-up and the project plan.'],
  maren: ['person-maren-lie', 'Maren Lie', 'maren@nilsenmoe.example', '+47 000 10 103', 'Nilsen & Moe Landskap', 'Colleague. Runs lunch & learn.'],
  henrik: ['person-henrik-berge', 'Henrik Berge', 'henrik.berge@bergen-kommune.example', '+47 000 10 104', 'Bergen kommune, parks department', 'Client. Møhlenpris schoolyard, then the Nygårdsparken playground.'],
  aase: ['person-aase-fjeld', 'Åse Fjeld', 'aase.fjeld@nordnes-borettslag.example', '+47 000 10 105', 'Nordnes Borettslag', 'Client. Chairs the board. The courtyard at Nordnes.'],
  stian: ['person-stian-kvernes', 'Stian Kvernes', 'stian@kvernes-eiendom.example', '+47 000 10 106', 'Kvernes Eiendom', 'Client. Laksevåg quay garden.'],
  liv: ['person-liv-solheim', 'Liv Solheim', 'liv.solheim@postkasse.example', '+47 000 10 107', '', 'Liv. Since primary school.'],
  ingvild: ['person-ingvild-haugen', 'Ingvild Haugen', 'ingvild.haugen@postkasse.example', '+47 000 10 108', '', 'From university. Lunches.'],
  mamma: ['person-turid-dahl', 'Turid Dahl', 'turid.dahl@postkasse.example', '+47 000 10 109', '', 'Mamma. Birthday 19 February.'],
  jonas: ['person-jonas-dahl', 'Jonas Dahl', 'jonas.dahl@postkasse.example', '+47 000 10 110', '', 'My brother. Lives in Stavanger.'],
  oda: ['person-oda-kvam', 'Oda Kvam', 'oda.kvam@postkasse.example', '+47 000 10 111', '', 'Oslo. Studied together in Ås.'],
  torbjorn: ['person-torbjorn-aas', 'Torbjørn Aas', 'torbjorn.aas@sandviken-kammerkor.example', '+47 000 10 112', 'Sandviken Kammerkor', 'Chairs the choir committee.'],
  solveig: ['person-solveig-brekke', 'Solveig Brekke', 'solveig.brekke@postkasse.example', '+47 000 10 113', 'Sandviken Kammerkor', 'Alto, sits next to me. On the committee too.'],
  aksel: ['person-aksel-tveit', 'Aksel Tveit', 'aksel.tveit@postkasse.example', '+47 000 10 114', '', 'Neighbour, second floor.'],
  cafe: ['person-kafe-lovetann', 'Kafé Løvetann', 'hei@kafe-lovetann.example', '+47 000 10 115', 'Kafé Løvetann', 'The café on the ground floor of my building. They take orders by message and bring it up.'],
  lunde: ['person-kristin-lunde', 'Dr Kristin Lunde', 'timebestilling@lunde-psykologpraksis.example', '+47 000 10 116', 'Lunde psykologpraksis', 'Dr Lunde. Every third Thursday, 14:30.'],
  forum: ['person-gronne-tak-forum', 'Grønne Tak Forum', 'webinar@gronnetak-forum.example', '+47 000 10 117', 'Grønne Tak Forum', 'Green roofs association. Webinars.'],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note]]) => [key, { key, id, name, email, phone, organization, note }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The thirteen people and places Sunniva has a Messages thread with. The conversation ID is the
// start of every message ID in that thread, so a search for it returns the thread.
const THREADS = ['ragnhild', 'eirik', 'maren', 'henrik', 'liv', 'ingvild', 'mamma', 'jonas', 'oda', 'torbjorn', 'solveig', 'aksel', 'cafe'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => (key === 'mamma' ? 'Mamma' : P[key].name);

// Contacts: one card per person above, and a few cards with no person behind them.
const CARD_DATE = at('2025-01-01', '10:30');
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'sunniva').map((p) => ({
    id: `contact-${p.id.replace(/^person-/, '')}`, account_id: 'contacts-sunniva', ...seeded(CARD_DATE),
    display_name: p.key === 'mamma' ? 'Mamma (Turid Dahl)' : p.name, person_id: p.id, emails: [p.email], phones: [p.phone],
    organization: p.organization, groups: [], notes: p.note, archived: false,
  })),
  ...[
    ['contact-sandviken-tannklinikk', 'Sandviken Tannklinikk', 'post@sandviken-tannklinikk.example', '+47 000 10 201', 'Dentist.'],
    ['contact-frisor-elin', 'Elin (hairdresser)', 'elin@salong-elin.example', '+47 000 10 202', 'Fridays at 15:30 suit her best.'],
    ['contact-skansen-borettslag', 'Skansen Borettslag (board)', 'styret@skansen-borettslag.example', '+47 000 10 203', 'My building. Stairwell rota comes by email.'],
    ['contact-astrid-vik', 'Astrid Vik', 'astrid.vik@sandviken-kammerkor.example', '+47 000 10 204', 'Conductor.'],
    ['contact-restaurant-fjordglott', 'Restaurant Fjordgløtt', 'bord@fjordglott.example', '+47 000 10 205', 'Mamma likes the window table.'],
    ['contact-sykkelverkstedet', 'Sykkelverkstedet', 'verksted@sykkelverkstedet.example', '+47 000 10 206', 'Bike service every spring.'],
  ].map(([id, display_name, email, phone, notes]) => ({
    id, account_id: 'contacts-sunniva', ...seeded(CARD_DATE), display_name, person_id: null, emails: [email], phones: [phone],
    organization: '', groups: [], notes, archived: false,
  })),
];

module.exports = { P, people, contacts, THREADS, convId, convTitle, SUNNIVA_ADDRESS };

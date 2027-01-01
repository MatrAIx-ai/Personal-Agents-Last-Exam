'use strict';
// Everyone who appears in Siobhan's records. All of them are invented, and so are the school,
// the orchestra, the Feis, the examinations board, the shops and the hall.
const { seeded, at, plain } = require('./lib.cjs');

const SIOBHAN_ADDRESS = 'siobhan@siobhankeane.example';
const SCHOOL = 'Ardán Mór Community School';
const ORCHESTRA = 'Corrib Youth Orchestra';
const HALL = 'Larchfield Hall';

// key: [person_id, name, email, phone, organisation, what is written on the contact card]
// Telephone numbers are in the range kept for drama use in Ireland.
const table = {
  siobhan: ['person-siobhan-keane', 'Siobhan Keane', SIOBHAN_ADDRESS, '+353 20 910 0100', SCHOOL, ''],
  // ---- the school
  orla: ['person-orla-tierney', 'Orla Tierney', 'orla.tierney@ardanmorcs.example', '+353 20 910 0101', SCHOOL, 'Deputy principal. Timetable, rooms and cover.'],
  ronan: ['person-ronan-geraghty', 'Ronan Geraghty', 'ronan.geraghty@ardanmorcs.example', '+353 20 910 0102', SCHOOL, 'Principal.'],
  denise: ['person-denise-quirke', 'Denise Quirke', 'office@ardanmorcs.example', '+353 20 910 0103', SCHOOL, 'School office and accounts. Purchase orders go through her.'],
  tomas: ['person-tomas-kilbane', 'Tomás Kilbane', 'tomas.kilbane@ardanmorcs.example', '+353 20 910 0104', SCHOOL, 'Art. The room next to mine. Paints the sets.'],
  aisling: ['person-aisling-nolan', 'Aisling Nolan', 'aisling.nolan@ardanmorcs.example', '+353 20 910 0105', SCHOOL, 'English. Takes the junior choir and the TY band.'],
  eoin: ['person-eoin-mulkerrin', 'Eoin Mulkerrin', 'eoin.mulkerrin@ardanmorcs.example', '+353 20 910 0106', SCHOOL, 'PE. Draws up the supervision rota.'],
  sarah: ['person-sarah-lohan', 'Sarah Lohan', 'sarah.lohan@ardanmorcs.example', '+353 20 910 0107', SCHOOL, 'Transition Year coordinator.'],
  // ---- the orchestra
  cormac: ['person-cormac-duane', 'Cormac Duane', 'manager@corribyouthorchestra.example', '+353 20 910 0110', ORCHESTRA, 'Orchestra manager. Chairs the committee.'],
  una: ['person-una-costello', 'Una Costello', 'treasurer@corribyouthorchestra.example', '+353 20 910 0111', ORCHESTRA, 'Treasurer.'],
  killian: ['person-killian-roche', 'Killian Roche', 'killian.roche@rochestrings.example', '+353 20 910 0112', ORCHESTRA, 'Strings tutor. Takes the sectionals with me.'],
  fidelma: ['person-fidelma-reilly', 'Fidelma Reilly', 'fidelma.reilly@reillywinds.example', '+353 20 910 0113', ORCHESTRA, 'Wind and brass tutor.'],
  gerry: ['person-gerry-hoban', 'Gerry Hoban', 'bookings@larchfieldhall.example', '+353 20 910 0114', HALL, 'Hall manager. Rehearsals and concerts.'],
  deirdre: ['person-deirdre-mannion', 'Deirdre Mannion', 'deirdre.mannion@mannionhouse.example', '+353 20 910 0115', '', 'Mother of Sadhbh (cello, senior orchestra).'],
  kevin: ['person-kevin-thornton', 'Kevin Thornton', 'kevin.thornton@thorntonmail.example', '+353 20 910 0116', '', 'Father of Ella (flute, senior orchestra).'],
  annemarie: ['person-anne-marie-diskin', 'Anne-Marie Diskin', 'annemarie.diskin@diskinmail.example', '+353 20 910 0117', '', 'Mother of Jack (trumpet, junior orchestra).'],
  olive: ['person-olive-feeney', 'Olive Feeney', 'olive.feeney@feeneyhome.example', '+353 20 910 0118', '', 'Mother of the twins, Ruth and Hannah (violas, senior orchestra).'],
  ger: ['person-ger-kyne', 'Ger Kyne', 'ger.kyne@kynemail.example', '+353 20 910 0119', '', 'Father of Aaron (percussion, senior orchestra).'],
  sorcha: ['person-sorcha-ruane', 'Sorcha Ruane', 'sorcha.ruane@ruanemail.example', '+353 20 910 0120', '', 'Mother of Molly (clarinet, junior orchestra).'],
  // ---- private pupils' parents
  aoife: ['person-aoife-garvey', 'Aoife Garvey', 'aoife.garvey@garveyhome.example', '+353 20 910 0130', '', 'Mother of Róisín (fiddle pupil).'],
  sinead: ['person-sinead-flaherty', 'Sinéad Flaherty', 'sinead.flaherty@flahertyhome.example', '+353 20 910 0131', '', 'Mother of Caoimhe (fiddle pupil).'],
  fergal: ['person-fergal-kelleher', 'Fergal Kelleher', 'fergal.kelleher@kellehermail.example', '+353 20 910 0132', '', 'Father of Oisín (fiddle pupil).'],
  marie: ['person-marie-hennelly', 'Marie Hennelly', 'marie.hennelly@hennellyhome.example', '+353 20 910 0133', '', 'Mother of Dara (fiddle pupil). Joe is his father. They drive in from Headford.'],
  gemma: ['person-gemma-naughton', 'Gemma Naughton', 'gemma.naughton@naughtonmail.example', '+353 20 910 0134', '', 'Mother of Saoirse (fiddle pupil).'],
  brian: ['person-brian-folan', 'Brian Folan', 'brian.folan@folanmail.example', '+353 20 910 0135', '', 'Father of Cian (fiddle pupil).'],
  helen: ['person-helen-lydon', 'Helen Lydon', 'helen.lydon@lydonhome.example', '+353 20 910 0136', '', 'Mother of Éabha (fiddle pupil).'],
  colm: ['person-colm-burke', 'Colm Burke', 'colm.burke@burkemail.example', '+353 20 910 0137', '', 'Father of Fionn (fiddle pupil).'],
  teresa: ['person-teresa-coyne', 'Teresa Coyne', 'teresa.coyne@coynemail.example', '+353 20 910 0138', '', 'Mother of Niamh (fiddle pupil).'],
  catherine: ['person-catherine-joyce', 'Catherine Joyce', 'catherine.joyce@joycehome.example', '+353 20 910 0139', '', 'Mother of Tadhg (fiddle pupil).'],
  lisa: ['person-lisa-walsh', 'Lisa Walsh', 'lisa.walsh@walshmail.example', '+353 20 910 0140', '', 'Mother of Aoibhinn (fiddle pupil).'],
  paul: ['person-paul-canavan', 'Paul Canavan', 'paul.canavan@canavanmail.example', '+353 20 910 0141', '', 'Father of Liam (fiddle pupil).'],
  mairead: ['person-mairead-higgins', 'Mairéad Higgins', 'mairead.higgins@higginshome.example', '+353 20 910 0142', '', 'Mother of Clodagh (fiddle pupil).'],
  martina: ['person-martina-greaney', 'Martina Greaney', 'martina.greaney@greaneymail.example', '+353 20 910 0143', '', 'Adult pupil. Started the fiddle at fifty.'],
  // ---- shops and bodies
  paula: ['person-paula-hession', 'Paula Hession', 'orders@hessionstrings.example', '+353 20 910 0150', 'Hession Strings, Athlone', 'Strings, rosin, cases. Posts next day.'],
  ivor: ['person-ivor-brennan', 'Ivor Brennan', 'workshop@brennanviolins.example', '+353 20 910 0151', 'Brennan Violins', 'Repairs and bow rehairs. Slow but good.'],
  malachy: ['person-malachy-greene', 'Malachy Greene', 'malachy@greenepianos.example', '+353 20 910 0152', 'Greene Pianos', 'Tunes the two school pianos and the one in the hall.'],
  tonnta: ['person-tonnta-music', 'Tonnta Music', 'orders@tonntamusic.example', '+353 20 910 0153', 'Tonnta Music', 'Sheet music and orchestral parts.'],
  nora: ['person-nora-hynes', 'Nóra Hynes', 'secretary@connachtfeis.example', '+353 20 910 0154', 'Connacht Feis', 'Hon. Secretary of the Feis.'],
  wbme: ['person-wbme-office', 'Western Board of Music Examinations', 'exams@wbme.example', '+353 20 910 0155', 'Western Board of Music Examinations', 'Grade exams. Entries in January, exams in May.'],
  guild: ['person-guild-news', 'Guild of Second-Level Teachers', 'news@gslt.example', '+353 20 910 0156', 'Guild of Second-Level Teachers', 'Union. Monthly newsletter.'],
  // ---- friends and family
  declan: ['person-declan-byrne', 'Declan Byrne', 'declan.byrne@byrnehouse.example', '+353 20 910 0160', '', 'Taught maths in the room beside mine, 2012 to 2023. Retired. Plays the box. Wife: Nuala.'],
  grainne: ['person-grainne-lally', 'Gráinne Lally', 'grainne.lally@lallymail.example', '+353 20 910 0161', '', 'Since college. Kilcolgan.'],
  maeve: ['person-maeve-keane', 'Maeve Keane', 'maeve.keane@keanemail.example', '+353 20 910 0162', '', 'My sister. Sligo.'],
  rita: ['person-rita-keane', 'Rita Keane', 'rita.keane@keanemail.example', '+353 20 910 0163', '', 'Mam. Loughrea. Ring, she does not read mail.'],
  ita: ['person-ita-fallon', 'Ita Fallon', 'ita.fallon@fallonmail.example', '+353 20 910 0164', '', 'Flute. First-Friday session.'],
  peadar: ['person-peadar-o-maille', 'Peadar Ó Máille', 'peadar.omaille@omaillemail.example', '+353 20 910 0165', '', 'Next door. Has my spare key.'],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note]]) => [key, { key, id, name, email, phone, organization, note, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// Her private fiddle pupils in 2025-26. The Feis class follows the age on 1 January 2026.
// key of the parent in the table above; born; grade exam in May 2026 (or null); Feis class and piece (or null).
const PUPILS = [
  { name: 'Aoibhinn Walsh', parent: 'lisa', born: '2016-05-09', exam: null, feis: [31, 'Granny Lydon\'s Polka', 'polka'] },
  { name: 'Caoimhe Flaherty', parent: 'sinead', born: '2013-09-03', exam: [3, '2026-05-09'], feis: [33, 'The Road to Tawin', 'jig'] },
  { name: 'Cian Folan', parent: 'brian', born: '2015-08-30', exam: null, feis: [32, 'Sally in the Turf Shed', 'polka'] },
  { name: 'Clodagh Higgins', parent: 'mairead', born: '2011-12-19', exam: null, feis: [33, 'The Curlew\'s Supper', 'slip jig'] },
  { name: 'Dara Hennelly', parent: 'marie', born: '2014-03-22', exam: null, feis: [32, 'The Wet Wednesday', 'jig'] },
  { name: 'Éabha Lydon', parent: 'helen', born: '2013-02-17', exam: null, feis: [33, 'The Lamp at Renville', 'slow air'] },
  { name: 'Fionn Burke', parent: 'colm', born: '2010-01-28', exam: [6, '2026-05-23'], feis: [34, 'Paddy Gannon\'s Kettle', 'reel'] },
  { name: 'Liam Canavan', parent: 'paul', born: '2009-05-15', exam: null, feis: null },
  { name: 'Martina Greaney', parent: 'martina', born: null, exam: null, feis: null },
  { name: 'Niamh Coyne', parent: 'teresa', born: '2012-07-25', exam: [4, '2026-05-09'], feis: [33, 'The Bridge at Oughterard', 'reel'] },
  { name: 'Oisín Kelleher', parent: 'fergal', born: '2012-04-11', exam: [4, '2026-05-16'], feis: [33, 'Mweenish Hornpipe', 'hornpipe'] },
  { name: 'Róisín Garvey', parent: 'aoife', born: '2014-06-14', exam: null, feis: [32, 'The Heron on the Corrib', 'slow air'] },
  { name: 'Saoirse Naughton', parent: 'gemma', born: '2011-10-06', exam: [5, '2026-05-23'], feis: [33, 'Farewell to Mutton Island', 'march'] },
  { name: 'Tadhg Joyce', parent: 'catherine', born: '2014-11-02', exam: null, feis: [32, 'The Turlough Waltz', 'waltz'] },
].map((p) => ({ ...p, first: p.name.split(' ')[0] }));
const pupil = (first) => PUPILS.find((p) => plain(p.first) === plain(first));
const FEIS_CLASSES = { 31: 'Fiddle, under 10', 32: 'Fiddle, under 12', 33: 'Fiddle, under 15', 34: 'Fiddle, under 18' };
// The eleven whose entries she posted on 3 March 2026. Róisín's was not among them. Liam and Martina do not enter.
const ENTERED = PUPILS.filter((p) => p.feis && p.first !== 'Róisín');

// The ten people Siobhan has a Messages thread with. The conversation ID is the start of every
// message ID in that thread, so a search for it returns the thread.
const THREADS = ['maeve', 'rita', 'grainne', 'ita', 'peadar', 'declan', 'aoife', 'cormac', 'tomas', 'aisling'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => (key === 'rita' ? 'Mam' : P[key].name);

// Cards with no person behind them: key: [card id, name, address, phone, what is written on the card].
const OTHER = {
  dental: ['contact-seafront-dental', 'Seafront Dental Rooms', 'reminders@seafrontdental.example', '+353 20 910 0201', 'Dentist. Check-up every six months.'],
  physio: ['contact-fairhill-physio', 'Fairhill Physiotherapy', 'desk@fairhillphysio.example', '+353 20 910 0202', 'Shoulder. Ask for Niall.'],
  motor: ['contact-westside-motor-testing', 'Westside Motor Testing', 'bookings@westsidemotortesting.example', '+353 20 910 0203', 'Car test, every year now.'],
  theatre: ['contact-taibhse-theatre', 'Taibhse Theatre box office', 'boxoffice@taibhsetheatre.example', '+353 20 910 0204', 'Tickets come by mail.'],
  burren: ['contact-burren-fiddle-week', 'Burren Fiddle Week', 'info@burrenfiddleweek.example', '+353 20 910 0205', 'Summer school in July. I teach the intermediate class.'],
  hair: ['contact-snip-and-curl', 'Snip & Curl (Jackie)', 'jackie@snipandcurl.example', '+353 20 910 0206', 'Hair. Saturdays after lessons.'],
};
// The address a mail comes from or goes to, by key.
const address = (key) => (P[key] ? P[key].email : OTHER[key][2]);

// Contacts: one card per person above, and the cards with no person behind them.
const CARD_DATE = at('2025-01-02', '10:30');
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'siobhan').map((p) => ({
    id: `contact-${p.id.replace(/^person-/, '')}`, account_id: 'contacts-siobhan', ...seeded(CARD_DATE),
    display_name: p.key === 'rita' ? 'Mam (Rita Keane)' : p.name, person_id: p.id, emails: [p.email], phones: [p.phone],
    organization: p.organization, groups: [], notes: p.note, archived: false,
  })),
  ...Object.values(OTHER).map(([id, display_name, email, phone, notes]) => ({
    id, account_id: 'contacts-siobhan', ...seeded(CARD_DATE), display_name, person_id: null, emails: [email], phones: [phone],
    organization: '', groups: [], notes, archived: false,
  })),
];

module.exports = { P, people, contacts, address, OTHER, THREADS, convId, convTitle, SIOBHAN_ADDRESS, SCHOOL, ORCHESTRA, HALL, PUPILS, pupil, FEIS_CLASSES, ENTERED };

'use strict';
// Everyone who appears in Thandi's records. All of them are invented.
const { OWNER, ADDRESS } = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  thandi: [OWNER, 'Thandi Mokoena'],
  // the café
  bea: ['person-bea-jacobs', 'Bea Jacobs'],
  raj: ['person-raj-naidoo', 'Raj Naidoo'],
  lwazi: ['person-lwazi-dlamini', 'Lwazi Dlamini'],
  chloe: ['person-chloe-adams', 'Chloe Adams'],
  zanele: ['person-zanele-khoza', 'Zanele Khoza'],
  ruan: ['person-ruan-botha', 'Ruan Botha'],
  aisha: ['person-aisha-parker', 'Aisha Parker'],
  nomsa: ['person-nomsa-radebe', 'Nomsa Radebe'],
  pieter: ['person-pieter-louw', 'Pieter Louw'],
  farouk: ['person-farouk-davids', 'Farouk Davids'],
  // home, college and netball
  mama: ['person-nomvula-mokoena', 'Nomvula Mokoena'],
  amahle: ['person-amahle-zwane', 'Amahle Zwane'],
  naledi: ['person-naledi-moloi', 'Naledi Moloi'],
  refilwe: ['person-refilwe-tau', 'Refilwe Tau'],
  kabelo: ['person-kabelo-mokoena', 'Kabelo Mokoena'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

const CREW = ['thandi', 'bea', 'raj', 'lwazi', 'chloe', 'zanele', 'ruan', 'aisha', 'nomsa', 'pieter'];
const MANAGER = 'farouk';

// The eight people Thandi has a Messages thread with. The thread's title is the name in her phone.
const THREADS = ['mama', 'naledi', 'amahle', 'bea', 'refilwe', 'kabelo', 'lwazi', 'chloe'];
const TITLE = { mama: 'Mama' };
// Numbers and no names: a Messages search looks at the id too, and would give a whole thread for a name.
const convId = (key) => `conv-${String(THREADS.indexOf(key) + 1).padStart(2, '0')}`;
const titleOf = (key) => TITLE[key] || P[key].name;

// Addresses that write to her.
const SENDERS = {
  college: ['studentoffice@tablebaynursing.example', 'Table Bay Nursing College'],
  library: ['loans@tablebaynursing.example', 'College library'],
  bursary: ['bursaries@capecarefund.example', 'Cape Care Bursary Fund'],
  coach: ['tickets@longroadcoaches.example', 'Long Road Coaches'],
  planetarium: ['tickets@frontierplanetarium.example', 'Frontier Planetarium, Komani'],
  power: ['prepaid@seapointpower.example', 'Sea Point Power'],
  rent: ['rent@albertroadflats.example', 'Albert Road Flats'],
  netball: ['fixtures@rosebanknetball.example', 'Rosebank Netball Club'],
  bank: ['statements@goodharbourbank.example', 'Good Harbour Bank'],
  bookswap: ['hello@varsitybookswap.example', 'Varsity Book Swap'],
  clinic: ['desk@mowbrayclinic.example', 'Mowbray Clinic'],
  placement: ['placements@tablebaynursing.example', 'College placements office'],
  market: ['news@neighbourmarket.example', 'Neighbour Market'],
};
module.exports = { P, people, CREW, MANAGER, THREADS, convId, titleOf, SENDERS, OWNER, ADDRESS };

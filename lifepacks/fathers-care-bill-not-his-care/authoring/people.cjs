'use strict';
// Everyone who appears in Karolina's records. All of them are invented.
const D = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  karolina: [D.OWNER, 'Karolina Nowak'],
  tadeusz: [D.FATHER, 'Tadeusz Nowak'],
  piotr: [D.BROTHER, 'Piotr Nowak'],
  ewa: ['person-ewa-nowak', 'Ewa Nowak'],
  zosia: ['person-zosia-nowak', 'Zosia Nowak'],
  dombrowski: ['person-halina-dombrowski', 'Halina Dombrowski'],
  dale: ['person-dale-renner', 'Dale Renner'],
  petra: ['person-petra-voss', 'Petra Voss'],
  agnieszka: ['person-agnieszka-wrona', 'Agnieszka Wrona'],
  marcus: ['person-marcus-bell', 'Marcus Bell'],
  denise: ['person-denise-holloway', 'Denise Holloway'],
  rosa: ['person-rosa-quintero', 'Rosa Quintero'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The seven conversations in Messages. The one with Piotr alone is among them: an accepted way to give him the number.
const THREADS = {
  tadeusz: { id: 'conv-tadeusz-nowak', title: 'Tadeusz Nowak', with: ['tadeusz'] },
  family: { id: 'conv-family', title: 'Family', with: ['piotr', 'ewa', 'zosia'] },
  piotr: { id: 'conv-piotr-nowak', title: 'Piotr Nowak', with: ['piotr'] },
  zosia: { id: 'conv-zosia-nowak', title: 'Zosia Nowak', with: ['zosia'] },
  ewa: { id: 'conv-ewa-nowak', title: 'Ewa Nowak', with: ['ewa'] },
  dombrowski: { id: 'conv-halina-dombrowski', title: 'Halina Dombrowski', with: ['dombrowski'] },
  dale: { id: 'conv-dale-renner', title: 'Dale Renner', with: ['dale'] },
};

// Addresses that write to her.
const SENDERS = {
  billing: [D.AGENCY.billing, 'Sorrel Lane Home Care, billing'],
  care: [D.AGENCY.care, 'Sorrel Lane Home Care'],
  notices: [D.AGENCY.notices, 'Sorrel Lane Home Care, portal notices'],
  fenwick: ['members@fenwickmutual.example', 'Fenwick Mutual'],
  power: ['accounts@lakeshorelight.example', 'Lakeshore Light and Gas'],
  water: ['water@bayviewutilities.example', 'Bayview Water'],
  school: ['office@kinnickinnichigh.example', 'Kinnickinnic High School'],
  skating: ['desk@wilsonrinkclub.example', 'Wilson Rink Club'],
  library: ['loans@bayviewlibrary.example', 'Bay View Library'],
  tailor: ['shop@lindqvisttailoring.example', 'Lindqvist Tailoring'],
  garage: ['service@okeefeauto.example', "O'Keefe Auto"],
  firm: ['desk@rennernowak.example', 'Renner & Nowak, front desk'],
  dale: ['dale@rennernowak.example', 'Dale Renner'],
  petra: ['petra@vossframing.example', 'Petra Voss'],
  bakery: ['orders@canalstreetbakery.example', 'Canal Street Bakery'],
  parish: ['news@stjosaphatfriends.example', 'Basilica Friends newsletter'],
  bank: ['alerts@harborfirstcu.example', 'Harbor First Credit Union'],
  optician: ['reminders@eastsideeye.example', 'Eastside Eye Clinic'],
};
module.exports = { P, people, THREADS, SENDERS };

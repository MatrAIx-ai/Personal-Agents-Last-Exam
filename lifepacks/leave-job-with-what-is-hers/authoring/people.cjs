'use strict';
// Everyone who appears in Aaliyah's records. All of them are invented.
const { OWNER, ADDRESS, PEOPLE_TEAM, STUDIO_DOMAIN } = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  aaliyah: [OWNER, 'Aaliyah Rahman'],
  imran: ['person-imran-sheikh', 'Imran Sheikh'], // her successor at the studio
  dan: ['person-dan-whitlock', 'Dan Whitlock'], // creative director, her manager
  priya: ['person-priya-nair', 'Priya Nair'], // account manager
  tomasz: ['person-tomasz-wrona', 'Tomasz Wrona'], // developer, looks after the drive
  jess: ['person-jess-okafor', 'Jess Okafor'], // friend
  nadia: ['person-nadia-rahman', 'Nadia Rahman'], // sister
  mum: ['person-farida-rahman', 'Mum'],
  marian: ['person-marian-cole', 'Marian Cole'], // Larkhill Tea, her first client of her own
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The eight people Aaliyah has a Messages thread with, and the four of them who work at the studio.
const THREADS = ['imran', 'dan', 'priya', 'tomasz', 'jess', 'nadia', 'mum', 'marian'];
const COLLEAGUES = ['imran', 'dan', 'priya', 'tomasz'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;

// Addresses that write to her own mailbox. None is a client or a supplier of the studio.
const SENDERS = {
  people: PEOPLE_TEAM,
  dan: `dan@${STUDIO_DOMAIN}`,
  paydesk: 'noreply@paydesk.example',
  lettings: 'accounts@dunmorelettings.example',
  energy: 'bills@pennineenergy.example',
  loop: 'billing@loopline.example',
  pottery: 'hello@kilnstreetpottery.example',
  cinema: 'programme@lanterncinema.example',
  marlow: 'post@marlowtype.example',
  rail: 'tickets@northwayrail.example',
  library: 'loans@southsidelibrary.example',
  dentist: 'reception@dunmoredental.example',
  optician: 'hello@clearlaneopticians.example',
  larkhill: 'marian@larkhilltea.example',
  accountant: 'joan@fennaccounts.example',
  insurer: 'policies@harrowcover.example',
  shed: 'desk@shednine.example',
  bank: 'service@northmoorbank.example',
  venue: 'events@millbankbarn.example',
  dress: 'fittings@rosehipandthread.example',
  hotel: 'stay@fellviewhouse.example',
  run: 'entries@canalrun.example',
  jess: 'jess.okafor@okaformail.example',
  nadia: 'nadia@rahmanpost.example',
  inkwell: 'notices@inkwell.example',
};

module.exports = { P, people, THREADS, COLLEAGUES, convId, SENDERS, OWNER, ADDRESS };

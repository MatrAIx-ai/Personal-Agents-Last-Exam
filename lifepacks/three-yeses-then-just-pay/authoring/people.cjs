'use strict';
// Everyone who appears in Farah's records. All of them are invented.
const { OWNER, ADDRESS } = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  farah: [OWNER, 'Farah Qureshi'],
  sana: ['person-sana-qureshi', 'Sana Qureshi'],
  ammi: ['person-nasreen-qureshi', 'Nasreen Qureshi'],
  delia: ['person-delia-ortega', 'Delia Ortega'],
  marcus: ['person-marcus-bell', 'Marcus Bell'],
  walt: ['person-walt-drucker', 'Walt Drucker'],
  hollis: ['person-hollis-grant', 'Hollis Grant'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The six people Farah has a Messages thread with. The thread's title is the name in her phone.
const THREADS = ['sana', 'ammi', 'delia', 'marcus', 'walt', 'hollis'];
const TITLE = { ammi: 'Ammi', walt: 'Walt (landlord)', hollis: 'Hollis next door' };
// Numbers and no names: a Messages search looks at the id too, and would give a whole thread for a name.
const convId = (key) => `conv-${String(THREADS.indexOf(key) + 1).padStart(2, '0')}`;
const titleOf = (key) => TITLE[key] || P[key].name;

// Addresses that write to her.
const SENDERS = {
  homegrid: ['notices@homegrid.example', 'Homegrid'],
  payroll: ['payroll@saltbushmedical.example', 'Saltbush Medical Center, payroll'],
  roster: ['staffing@saltbushmedical.example', 'Saltbush Medical Center, staffing'],
  education: ['education@saltbushmedical.example', 'Saltbush Medical Center, education'],
  phone: ['accounts@saltbushmobile.example', 'Saltbush Mobile'],
  union: ['statements@copperflatscu.example', 'Copper Flats Credit Union'],
  board: ['renewals@nurselicensing.example', 'Nurse licensing office'],
  vet: ['desk@cactuswrenvet.example', 'Cactus Wren Pet Clinic'],
  shelter: ['adopt@sonorancats.example', 'Sonoran Cat Shelter'],
  race: ['entries@desertridgerun.example', 'Desert Ridge Run'],
  dentist: ['desk@sixteenthstreetdental.example', 'Sixteenth Street Dental'],
  eyes: ['desk@brightmesaoptics.example', 'Bright Mesa Optics'],
  library: ['holds@encantolibrary.example', 'Encanto Library'],
  hall: ['events@casamesquite.example', 'Casa Mesquite, Tucson'],
  dress: ['orders@threadandthimble.example', 'Thread and Thimble'],
  shoes: ['orders@longshiftshoes.example', 'Long Shift Shoes'],
  nursery: ['news@gilanursery.example', 'Gila Nursery'],
};
module.exports = { P, people, THREADS, convId, titleOf, SENDERS, OWNER, ADDRESS };

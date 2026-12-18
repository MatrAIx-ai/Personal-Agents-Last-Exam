'use strict';
// The people of this task. Everyone is invented. Daniel Asante is the user; Priya Raman is Leo's
// mother. The other six are the rest of Daniel's Messages: his sister, his mother, his partner on the
// ambulance, his shift captain, a friend, and the mother of Leo's friend Owen.

const P = {
  daniel: { id: 'person-daniel-asante', name: 'Daniel Asante', first: 'Daniel', email: 'daniel.asante@asantemail.example', phone: '614-555-0143' },
  priya: { id: 'person-priya-raman', name: 'Priya Raman', first: 'Priya', email: 'priya.raman@ramanmail.example', phone: '614-555-0178', role: "Leo's mother. She and Daniel separated in 2024 and share Leo's care." },
  abena: { id: 'person-abena-asante', name: 'Abena Asante', first: 'Abena', email: 'abena.asante@northpost.example', phone: '614-555-0121', role: 'His sister' },
  grace: { id: 'person-grace-asante', name: 'Grace Asante', first: 'Grace', email: 'grace.asante@northpost.example', phone: '614-555-0109', role: 'His mother', thread: 'Mom' },
  marcus: { id: 'person-marcus-webb', name: 'Marcus Webb', first: 'Marcus', email: 'm.webb@capitalridge-ems.example', phone: '614-555-0164', role: 'His partner on Medic 14' },
  renee: { id: 'person-renee-castillo', name: 'Renee Castillo', first: 'Renee', email: 'r.castillo@capitalridge-ems.example', phone: '614-555-0190', role: 'Captain at Station 6, who sets his rota' },
  tom: { id: 'person-tom-brennan', name: 'Tom Brennan', first: 'Tom', email: 'tom.brennan@brennanhome.example', phone: '614-555-0137', role: 'A friend from paramedic school' },
  jess: { id: 'person-jess-lindqvist', name: 'Jess Lindqvist', first: 'Jess', email: 'jess.lindqvist@lindqvist.example', phone: '614-555-0152', role: "Mother of Owen, Leo's friend and soccer teammate; they share the soccer driving" },
};
const LEO = { id: 'person-leo-asante', name: 'Leo Asante', first: 'Leo' };
const OWNER = P.daniel.id;
const DANIEL_ADDRESS = P.daniel.email;
const WORK_ADDRESS = 'd.asante@capitalridge-ems.example';
// The seven Messages threads, one per person, in this order.
const THREADS = ['priya', 'abena', 'grace', 'marcus', 'renee', 'tom', 'jess'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => P[key].thread || P[key].name;

// The school and the portal.
const SCHOOL = { id: 'school-linden-park', name: 'Linden Park Elementary', office: 'office@lindenpark.harrowrun-schools.example', address: '1450 Larch Avenue, Columbus, Ohio' };
const DISTRICT = { id: 'district-harrow-run', name: 'Harrow Run City Schools' };
const PORTAL_SENDER = 'bellnote@pale.example';

// Everyone the bindings name. Leo is in the portal; he has no thread or mailbox of his own.
const people = [
  ...Object.values(P).map((p) => ({ person_id: p.id, name: p.name })),
  { person_id: LEO.id, name: LEO.name },
];

module.exports = { P, LEO, OWNER, DANIEL_ADDRESS, WORK_ADDRESS, THREADS, convId, convTitle, SCHOOL, DISTRICT, PORTAL_SENDER, people };

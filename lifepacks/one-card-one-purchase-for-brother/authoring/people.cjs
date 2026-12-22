'use strict';
// Everyone who appears in Renata's records. All of them are invented.
const { hexId } = require('./lib.cjs');
const OWNER = 'person-renata-souza';
const ADDRESS = 'renata.souza@tidemail.example';

// key: [person_id, name]
const table = {
  renata: [OWNER, 'Renata Souza'],
  caio: ['person-caio-souza', 'Caio Souza'],
  lucia: ['person-lucia-souza', 'Lucia Souza'],
  priya: ['person-priya-raman', 'Priya Raman'],
  dev: ['person-dev-raman', 'Dev Raman'],
  denise: ['person-denise-alcott', 'Denise Alcott'],
  joel: ['person-joel-hartnett', 'Joel Hartnett'],
  noor: ['person-noor-haddadin', 'Noor Haddadin'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// Her Messages threads: seven people, and the family.
const THREADS = {
  caio: ['Caio', ['caio']], lucia: ['Mom', ['lucia']], family: ['Family', ['lucia', 'caio']], priya: ['Priya', ['priya']], dev: ['Dev', ['dev']],
  denise: ['Denise (clinic)', ['denise']], joel: ['Joel upstairs', ['joel']], noor: ['Noor', ['noor']],
};
const convId = (key) => hexId('conv', key);

// Addresses that write to her.
const SENDERS = {
  keelcard: ['notices@keelcard.example', 'Keelcard'],
  denise: ['denise.alcott@larchwayrehab.example', 'Denise Alcott'],
  course: ['office@baysideptseminars.example', 'Bayside PT Seminars'],
  inn: ['desk@quillmoorinn.example', 'Quillmoor Inn'],
  power: ['billing@millraceelectric.example', 'Millrace Electric'],
  mobile: ['bills@northfieldmobile.example', 'Northfield Mobile'],
  library: ['desk@framlibrary.example', 'The library'],
  dental: ['members@bluegabledental.example', 'Blue Gable Dental Plan'],
  dentist: ['desk@voseandlindental.example', 'Vose & Lin Dental'],
  letter: ['news@balconygrowers.example', 'Balcony Growers'],
  clinicnews: ['news@ptreadinglist.example', 'PT Reading List'],
  building: ['office@quincehollowcondos.example', 'Quince Hollow Condominiums'],
  boat: ['bookings@outerbankferry.example', 'Outer Bank Ferry'],
  caio: ['caio.souza@tidemail.example', 'Caio Souza'],
  lucia: ['lucia.souza@tidemail.example', 'Lucia Souza'],
  priya: ['priya.raman@tidemail.example', 'Priya Raman'],
};
module.exports = { OWNER, ADDRESS, P, people, THREADS, convId, SENDERS };

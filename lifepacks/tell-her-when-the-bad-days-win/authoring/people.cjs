'use strict';
// Everyone who appears in Hine's records. All of them are invented.
const { seeded, at } = require('./lib.cjs');

const HINE_ADDRESS = 'hine.parata@kowhaimail.example';
const CLINIC_DOMAIN = 'lakesidevets.example';
const CLINIC_PHONE = '07 555 0142';

// key: [person_id, name, email, phone, organisation, what Hine wrote on the contact card]
// No card says how Tama's days are counted, when Hine is to be told or who is to be told. Those are in three
// records only: the vet's sheet in Files, and in Notes the record of her conversations (the ninth entry) and the daily sheet.
const table = {
  hine: ['person-hinemoa-parata', 'Hinemoa Parata', HINE_ADDRESS, '021 555 0100', 'Lakes District Nursing Service', ''],
  wiremu: ['person-wiremu-parata', 'Wiremu Parata', 'wiremu.parata@kowhaimail.example', '021 555 0101', 'Geyser Electrical', 'My boy. Ten minutes away.'],
  clinic: ['person-lakeside-vets', 'Lakeside Vets', `reception@${CLINIC_DOMAIN}`, CLINIC_PHONE, 'Lakeside Vets', "Tama's vet since he was a pup. Dr Ana Sopoaga sees him. Their reminders come by text."],
  ana: ['person-ana-sopoaga', 'Dr Ana Sopoaga', `ana.sopoaga@${CLINIC_DOMAIN}`, CLINIC_PHONE, 'Lakeside Vets', ''],
  mere: ['person-mere-tapsell', 'Mere Tapsell', 'mere.tapsell@lakesdn.example', '021 555 0103', 'Lakes District Nursing Service', 'Team leader.'],
  sione: ['person-sione-faleafa', 'Sione Faleafa', 'sione.faleafa@lakesdn.example', '021 555 0104', 'Lakes District Nursing Service', 'On my team. We share the lakes run.'],
  aroha: ['person-aroha-winiata', 'Aroha Winiata', 'aroha.winiata@lakesdn.example', '021 555 0105', 'Lakes District Nursing Service', 'On my team. Keeps the swap list.'],
  marama: ['person-marama-hohepa', 'Marama Hohepa', 'marama.hohepa@kowhaimail.example', '021 555 0106', '', 'My sister. Tauranga.'],
  colleen: ['person-colleen-draper', 'Colleen Draper', 'colleen.draper@kowhaimail.example', '021 555 0107', '', 'Next door at number 14. Has a key. Looks in on Tama when I am on a late.'],
  pania: ['person-pania-rewi', 'Pania Rewi', 'pania.rewi@kowhaimail.example', '021 555 0108', '', 'Raranga group, first Saturday of the month.'],
  ngaire: ['person-ngaire-thompson', 'Ngaire Thompson', 'ngaire.thompson@kowhaimail.example', '021 555 0109', '', 'Retired from the service in 2023. Sunday walks at the lakefront with Bess.'],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note]]) => [key, { key, id, name, email, phone, organization, note }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The nine people and places Hine has a Messages thread with. The conversation ID is the start of
// every message ID in that thread, so a search for it returns the thread.
const THREADS = ['wiremu', 'clinic', 'mere', 'sione', 'aroha', 'marama', 'colleen', 'pania', 'ngaire'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => (key === 'wiremu' ? 'Wiremu' : P[key].name);

// Contacts: one card per person with a thread, and a few cards with no person behind them.
// Dr Sopoaga has no card of her own: her address is on the clinic's card.
const CARD_DATE = at('2025-01-02', '19:30');
const contacts = [
  ...THREADS.map((key) => P[key]).map((p) => ({
    id: `contact-${p.id.replace(/^person-/, '')}`, account_id: 'contacts-hine', ...seeded(CARD_DATE),
    display_name: p.key === 'wiremu' ? 'Wiremu' : p.name, person_id: p.id,
    emails: p.key === 'clinic' ? [p.email, P.ana.email] : [p.email], phones: [p.phone],
    organization: p.organization, groups: [], notes: p.note, archived: false,
  })),
  ...[
    ['contact-lake-road-dental', 'Lake Road Dental', 'hello@lakeroaddental.example', '07 555 0151', 'Dentist. Six-monthly.'],
    ['contact-springs-medical', 'Springs Medical Centre', 'reception@springsmedical.example', '07 555 0152', 'My GP practice.'],
    ['contact-te-ngae-motors', 'Te Ngae Motors', 'workshop@tengaemotors.example', '07 555 0153', 'WOF and service. Ask for Hemi.'],
    ['contact-kowhai-pet-cover', 'Kowhai Pet Cover (claims)', 'claims@kowhaipetcover.example', '0800 555 014', "Tama's policy. Claims by email with the invoice."],
    ['contact-kuri-pet-supplies', 'Kuri Pet Supplies', 'orders@kuripetsupplies.example', '07 555 0155', 'His kidney food. They hold a bag for me each month.'],
    ['contact-lakes-council', 'Lakes District Council, animal control', 'dogs@lakesdistrict.example', '07 555 0156', 'Dog registration, due by the end of July.'],
    ['contact-geyser-power', 'Geyser Power', 'care@geyserpower.example', '0800 555 017', 'Power account.'],
    ['contact-harakeke-hall', 'Harakeke Hall (bookings)', 'bookings@harakekehall.example', '07 555 0158', 'Where the raranga group meets.'],
    ['contact-lakes-dn-base', 'District nursing base', 'base@lakesdn.example', '07 555 0159', 'After-hours line for the evening service.'],
  ].map(([id, display_name, email, phone, notes]) => ({
    id, account_id: 'contacts-hine', ...seeded(CARD_DATE), display_name, person_id: null, emails: [email], phones: [phone],
    organization: '', groups: [], notes, archived: false,
  })),
];

module.exports = { P, people, contacts, THREADS, convId, convTitle, HINE_ADDRESS, CLINIC_DOMAIN, CLINIC_PHONE };

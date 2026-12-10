'use strict';
// Everyone who appears in Shirin's records. All of them are invented.
const { seeded, at } = require('./lib.cjs');
const { OWNER, ADDRESS, COURIER, SCHOOL, JURY_OFFICE } = require('./decisive.cjs');

// key: [person_id, name, email, phone, organisation, what Shirin wrote on the contact card]
const table = {
  shirin: [OWNER, 'Shirin Azadi', ADDRESS, '0491 570 156', 'Bayside Veterinary Clinic', ''],
  callum: ['person-callum-byrne', 'Callum Byrne', 'callum.byrne@baymail.example', '0491 570 157', 'Tern Street Bakery', 'Husband. Starts at the bakery at 4.'],
  laleh: ['person-laleh-azadi', 'Laleh Azadi', 'laleh.azadi@baymail.example', '0491 570 158', '', 'My sister.'],
  parvin: ['person-parvin-azadi', 'Parvin Azadi', 'parvin.azadi@baymail.example', '0491 570 159', '', 'Mum. Texts in capitals when it matters.'],
  reza: ['person-reza-azadi', 'Reza Azadi', 'reza.azadi@baymail.example', '0491 570 110', '', 'Dad. Ring, he does not text.'],
  kirra: ['person-kirra-doyle', 'Kirra Doyle', 'kirra.doyle@baymail.example', '0491 570 313', '', 'Kirra. Since high school.'],
  jess: ['person-jess-tran', 'Jess Tran', 'jess@baysidevet.example', '0491 570 737', 'Bayside Veterinary Clinic', 'Nurse at the clinic. Swaps shifts with me.'],
  maree: ['person-maree-collins', 'Maree Collins', 'maree@baysidevet.example', '0491 571 266', 'Bayside Veterinary Clinic', 'Practice manager. Rosters and leave.'],
  bronwyn: ['person-bronwyn-eckert', 'Bronwyn Eckert', 'bronwyn.eckert@baymail.example', '0491 571 491', 'Bluebottles ocean swimmers', 'Bluebottles. Decides whether the swim is on.'],
  stan: ['person-stan-kowalczyk', 'Stan Kowalczyk', 'stan.kowalczyk@baymail.example', '0491 571 804', '', 'Next door, number 11. Has our spare key.'],
  priya: ['person-priya-nair', 'Priya Nair', 'priya.nair@baymail.example', '0491 572 549', '', "Anjali's mum. We share the netball run."],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note]]) => [key, { key, id, name, email, phone, organization, note }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The nine people Shirin has a Messages thread with. The conversation ID is the start of every
// message ID in that thread, so a search for it returns the thread.
const THREADS = ['callum', 'laleh', 'kirra', 'parvin', 'jess', 'maree', 'bronwyn', 'stan', 'priya'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => (key === 'parvin' ? 'Mum' : P[key].name);

// Addresses that write to her and have no person behind them.
const ORGS = {
  courier: COURIER.address,
  school: SCHOOL.address,
  jury: JURY_OFFICE.address,
  clinic: 'roster@baysidevet.example',
  netball: 'secretary@marlowbaynetball.example',
  bluebottles: 'swim@bluebottles.example',
  council: 'rates@marlowbay-council.example',
  power: 'accounts@coastpower.example',
  water: 'accounts@baywater.example',
  phone: 'billing@pelicanmobile.example',
  insurer: 'service@harbourmutual.example',
  dentist: 'reception@baydental.example',
  doctor: 'reception@piersurgery.example',
  library: 'loans@marlowbaylibrary.example',
  vetboard: 'members@vetnurses-association.example',
  petfood: 'orders@pawsupply.example',
  bookshop: 'hello@jettybooks.example',
  motors: 'service@millroadmotors.example',
  pharmacy: 'scripts@gullstreetpharmacy.example',
  ohsc: 'bookings@marlowbay-oshc.example',
};

// Contacts: one card per person above, and a few cards with no person behind them.
const CARD_DATE = at('2025-01-01', '19:40');
const card = (id, display_name, person_id, emails, phones, organization, notes, when = CARD_DATE) => ({
  id, account_id: 'contacts-shirin', ...seeded(when), display_name, person_id, emails, phones, organization, groups: [], notes, archived: false,
});
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'shirin').map((p) => card(
    `contact-${p.id.replace(/^person-/, '')}`, p.key === 'parvin' ? 'Mum (Parvin Azadi)' : p.key === 'reza' ? 'Dad (Reza Azadi)' : p.name,
    p.id, [p.email], [p.phone], p.organization, p.note,
  )),
  card('contact-marlow-bay-state-school', 'Marlow Bay State School (office)', null, [SCHOOL.address], ['07 5550 0117'], SCHOOL.name, 'Nika, Year 5. Absences by 9 am.'),
  // The court's card. It says who they are and nothing about what a juror may or may not be told.
  card('contact-jury-office', JURY_OFFICE.name, null, [JURY_OFFICE.address], [JURY_OFFICE.phone], 'District Court at Marlow Bay', 'Jury summons, July 2026.', at('2026-07-02', '19:15')),
  card('contact-bayside-vet', 'Bayside Veterinary Clinic (front desk)', null, ['frontdesk@baysidevet.example'], ['07 5550 0121'], 'Bayside Veterinary Clinic', 'Work. After hours goes to the on-call phone.'),
  card('contact-marlow-bay-courier', 'Marlow Bay Courier', null, [COURIER.address], ['07 5550 0133'], 'Marlow Bay Courier', 'Weekday newsletter, 5.30 am.'),
  card('contact-pier-surgery', 'Pier Street Surgery', null, [ORGS.doctor], ['07 5550 0125'], '', 'Dr Okafor. Nika sees Dr Lindqvist.'),
  card('contact-bay-dental', 'Bay Dental', null, [ORGS.dentist], ['07 5550 0128'], '', 'Check-ups every six months, the three of us.'),
  card('contact-netball', 'Marlow Bay Netball Association', null, [ORGS.netball], ['07 5550 0136'], '', 'Nika plays for the Terns, under 11.'),
  card('contact-mill-road-motors', 'Mill Road Motors', null, [ORGS.motors], ['07 5550 0139'], '', 'Ask for Vince. Service every March and September.'),
  card('contact-oshc', 'After-school care (Marlow Bay State School)', null, [ORGS.ohsc], ['07 5550 0119'], '', 'Book by Thursday for the week after.'),
  card('contact-radley-plumbing', 'Radley Plumbing', null, ['jobs@radleyplumbing.example'], ['07 5550 0147'], '', 'Fixed the hot water in 2025. Comes when he says.'),
];

module.exports = { P, people, contacts, THREADS, convId, convTitle, ORGS };

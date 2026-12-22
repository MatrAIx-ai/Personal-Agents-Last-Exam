'use strict';
// Everyone who appears in Adwoa's records. All of them are invented.
const { OWNER, KOJO, EFUA, ESI, ADDRESS, STORE_MAIL } = require('./decisive.cjs');

// key: [person_id, name]
const table = {
  adwoa: [OWNER, 'Adwoa Mensah'],
  kojo: [KOJO, 'Kojo Mensah'],
  efua: [EFUA, 'Efua Mensah'],
  esi: [ESI, 'Esi Boateng'],
  marguerite: ['person-marguerite-toussaint', 'Marguerite Toussaint'],
  denise: ['person-denise-okafor', 'Denise Okafor'],
  joan: ['person-joan-pereira', 'Joan Pereira'],
};
const P = Object.fromEntries(Object.entries(table).map(([key, [id, name]]) => [key, { key, id, name, first: name.split(' ')[0] }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// Six threads: the family thread, and one each with Kojo, her sister, the choir's secretary, a client and her colleague.
const THREADS = {
  home: { id: 'conv-home', title: 'Home', with: ['kojo', 'efua'] },
  kojo: { id: 'conv-kojo-mensah', title: 'Kojo Mensah', with: ['kojo'] },
  esi: { id: 'conv-esi-boateng', title: 'Esi Boateng', with: ['esi'] },
  marguerite: { id: 'conv-marguerite-toussaint', title: 'Marguerite Toussaint', with: ['marguerite'] },
  denise: { id: 'conv-denise-okafor', title: 'Denise Okafor', with: ['denise'] },
  joan: { id: 'conv-joan-pereira', title: 'Joan Pereira', with: ['joan'] },
};

// Addresses that write to her.
const SENDERS = {
  mendwell: STORE_MAIL,
  power: 'accounts@passaicpower.example',
  water: 'billing@citywaterdesk.example',
  school: 'office@lincolngroveschool.example',
  high: 'office@fairmounthigh.example',
  choir: 'choir@harvestchapel.example',
  hall: 'bookings@harvestchapel.example',
  hire: 'desk@bellandthread.example',
  college: 'families@alderfalls.example',
  denise: 'denise@okaforcatering.example',
  ravi: 'ravi@pillaihardware.example',
  tomas: 'tomas@lindenprint.example',
  joan: 'joan@pereiramensah.example',
  library: 'loans@springfieldbranch.example',
  garage: 'service@orangestreetauto.example',
  dentist: 'desk@parkdental.example',
  market: 'orders@sunriseprovisions.example',
  bakery: 'orders@halseybakes.example',
};
module.exports = { P, people, THREADS, SENDERS, OWNER, ADDRESS };

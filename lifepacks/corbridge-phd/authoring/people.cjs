'use strict';
// People, addresses and time helpers shared by the history and workspace builders.
// Every person, institution, address and date in this package is invented.

const TZ = 'America/New_York';
const OWNER = 'person-kofi';
const ACCOUNT = app => `${app}-kofi`;
const ADDR = {
  kofi: 'kofi.brandt@corbridge.example',
  sunniva: 'sunniva.park@corbridge.example',
  helena: 'helena.aldana@corbridge.example',
  tobin: 'tobin.reyes@corbridge.example',
  imogen: 'imogen.slater@corbridge.example',
  gradOffice: 'grad-office@ling.corbridge.example',
  lingNews: 'news@ling.corbridge.example',
  library: 'circulation@library.corbridge.example',
  print: 'orders@print.corbridge.example',
  registrar: 'registrar@corbridge.example',
  lemmaProgram: 'program@lemma-conf.example',
  lemmaRegistration: 'registration@lemma-conf.example',
  posterloft: 'no-reply@posterloft.example',
  solstice: 'office@solstice-symposium.example',
  hearthside: 'program@hearthside-conf.example',
  airline: 'bookings@northgate-air.example',
  hotel: 'stay@quayside-calderbay.example',
  landlord: 'office@tanagerlettings.example',
  power: 'ebill@penhallowpower.example',
  bank: 'alerts@millracecu.example',
  esi: 'esi.brandt@mailbox.example',
  dentist: 'frontdesk@penhallowdental.example',
};

const people = [
  {person_id: 'person-kofi', name: 'Kofi Brandt'},
  {person_id: 'person-sunniva', name: 'Sunniva Park'},
  {person_id: 'person-helena', name: 'Helena Aldana'},
  {person_id: 'person-tobin', name: 'Tobin Reyes'},
  {person_id: 'person-imogen', name: 'Imogen Slater'},
  {person_id: 'person-mateus', name: 'Mateus Oliveira'},
  {person_id: 'person-abena', name: 'Abena Brandt'},
  {person_id: 'person-esi', name: 'Esi Brandt'},
  {person_id: 'person-jonah', name: 'Jonah Whitlock'},
];

// ---- New York local time with the right UTC offset for the date (U.S. daylight saving rule).
function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}
function offsetFor(date) {
  const [y, m, d] = date.split('-').map(Number);
  const start = nthSunday(y, 3, 2), end = nthSunday(y, 11, 1);
  const dst = (m > 3 && m < 11) || (m === 3 && d >= start) || (m === 11 && d < end);
  return dst ? '-04:00' : '-05:00';
}
const ny = (date, time = '09:00') => `${date}T${time}:00${offsetFor(date)}`;
// Conference time for LEMMA 2027: Calder Bay is on UTC+00:00 that week.
const utc = (date, time) => `${date}T${time}:00+00:00`;
function addDays(date, days) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = date => MONTHS[Number(date.slice(5, 7)) - 1];
const compact = date => date.replace(/-/g, '');

// Deterministic pseudo-random numbers, so two builds are byte-identical.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = {TZ, OWNER, ACCOUNT, ADDR, people, ny, utc, addDays, weekday, MONTHS, monthName, compact, rng, offsetFor};

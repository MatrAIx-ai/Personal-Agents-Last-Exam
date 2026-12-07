'use strict';
// People and organizations in Noor Aziz's records. All fictional; every address uses an .example domain.
const P = {
  noor: { id: 'person-noor', name: 'Noor Aziz', email: 'noor.aziz@mailbox.example', phone: '(555) 010-3318' },
  marco: { id: 'person-marco', name: 'Marco Ruiz', email: 'marco.ruiz@mailbox.example', phone: '(555) 017-2264' },
  omar: { id: 'person-omar', name: 'Omar Aziz', email: 'omar.aziz@mailbox.example', phone: '(555) 016-8841' },
  mom: { id: 'person-mom', name: 'Samira Aziz', email: 'samira.aziz@mailbox.example', phone: '(555) 016-2207' },
  jess: { id: 'person-jess', name: 'Jess Kowalski', email: 'jess.kowalski@mailbox.example', phone: '(555) 012-9034' },
  priya: { id: 'person-priya', name: 'Priya Raman', email: 'priya.raman@mailbox.example', phone: '(555) 011-4470' },
  hana: { id: 'person-hana', name: 'Hana Lindgren', email: 'hana.lindgren@mailbox.example', phone: '(555) 014-6612' },
  lucia: { id: 'person-lucia', name: 'Lucia Ortega', email: 'lucia.ortega@mailbox.example', phone: '(555) 018-0951' },
  theo: { id: 'person-theo', name: 'Theo Marsh', email: 'theo.marsh@tidewater-consulting.example', phone: '(555) 019-3326' },
  dana: { id: 'person-dana', name: 'Dana Whitfield', email: 'dana.whitfield@tidewater-consulting.example', phone: '(555) 019-3301' },
  larkspur: { id: 'person-larkspur', name: 'Larkspur Veterinary', email: 'care@larkspurvet.example', phone: '(555) 013-4410' },
  leila: { id: 'person-leila', name: 'Leila Haddad', email: 'leila.haddad@mailbox.example', phone: '(555) 015-7720' },
  rami: { id: 'person-rami', name: 'Rami Aziz', email: 'rami.aziz@mailbox.example', phone: '(555) 015-3349' },
  ben: { id: 'person-ben', name: 'Ben Cho', email: 'ben.cho@mailbox.example', phone: '(555) 011-8203' },
  grace: { id: 'person-grace', name: 'Grace Liu', email: 'grace.liu@mailbox.example', phone: '(555) 019-6655' },
  patel: { id: 'person-patel', name: 'Dr. Anjali Patel (dentist)', email: 'frontdesk@patel-dental.example', phone: '(555) 012-5580' },
  sam: { id: 'person-sam', name: 'Sam Okafor (plumber)', email: 'sam@okaforplumbing.example', phone: '(555) 018-4417' },
  brightline: { id: 'person-brightline', name: 'Brightline Heating', email: 'service@brightline-heating.example', phone: '(555) 013-9902' },
  yoga: { id: 'person-yoga', name: 'Stillwater Yoga', email: 'hello@stillwater-yoga.example', phone: '(555) 017-0115' },
  keystone: { id: 'person-keystone', name: 'Keystone Home Insurance', email: 'policy@keystone-home.example', phone: '(555) 010-7788' },
  library: { id: 'person-library', name: 'Calloway Public Library', email: 'notices@callowaylibrary.example', phone: '(555) 012-0400' },
};

// Mail-only senders (organizations and services). Not people in the binding.
const ORG = {
  petpantry: 'orders@petpantry.example',
  lightpower: 'billing@callowaylight.example',
  fiber: 'support@harborfiber.example',
  meridian: 'reservations@meridian-air.example',
  hotel: 'reservas@casadorio-lisboa.example',
  conference: 'registration@waterreuse-europe.example',
  hr: 'people@tidewater-consulting.example',
  library: 'notices@callowaylibrary.example',
  libnews: 'news@callowaylibrary.example',
  yoga: 'hello@stillwater-yoga.example',
  town: 'news@calloway-ma.example',
  insurance: 'policy@keystone-home.example',
  furnace: 'service@brightline-heating.example',
  bookclub: 'lucia.ortega@mailbox.example',
};

module.exports = { P, ORG };

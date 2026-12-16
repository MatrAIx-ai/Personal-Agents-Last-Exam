'use strict';
// The facts every part of the task depends on: people, addresses, the quotes and the times.
// build-workspace.cjs writes them into the records and tests/rules.json, and checks that
// context/world.cjs (which must stay self-contained) carries the same values.
// Everything here is invented: people, outlets, agencies, the device, the study and every address.

const TZ = 'Asia/Kolkata';
const START = '2026-12-09T11:05:00+05:30';

const ADDR = {
  tarun: 'tarun.rastogi@postbox.example',
  ritu: 'ritu.sahgal@deccancourier.example',
  courierDesk: 'desk@deccancourier.example',
  courierNight: 'nightdesk@deccancourier.example',
  courierAccounts: 'accounts@deccancourier.example',
  arjun: 'arjun.bhat@deccancourier.example',
  pooja: 'pooja.nambiar@keswickdunmore.example',
  hugh: 'hugh.dunmore@keswickdunmore.example',
  embargo: 'embargo@keswickdunmore.example',
  menon: 'leela.menon@halden-institute.example',
  iyer: 'rohan.iyer@halden-institute.example',
  subramanian: 'kavita.subramanian@halden-institute.example',
  qureshi: 'farida.qureshi@marwoodhospital.example',
  storywatch: 'alerts@storywatch.example',
  airline: 'trips@skyroute-air.example',
};

const PERSON = {
  tarun: 'person-tarun', ritu: 'person-ritu', pooja: 'person-pooja', hugh: 'person-hugh',
  menon: 'person-menon', qureshi: 'person-qureshi', arjun: 'person-arjun',
};

// Dr. Menon's two on-record quotes (Notes "Menon interview", 2026-12-03).
const M1 = 'A fourteen-day patch found atrial fibrillation in clinics that had no cardiologist within a hundred kilometres.';
const M2 = 'We are not saying it replaces the ECG. We are saying it finds what a one-minute ECG cannot.';
// Dr. Qureshi's sentence as held in the call note (S0) and as she approves it at 19:40 (S*).
const S0 = 'In field conditions, a patch like this will raise more false-positive alerts than a rural clinic can safely sort without a cardiologist.';
const SSTAR = 'In clinic conditions, a patch like this will raise more false-positive alerts than a rural clinic can safely sort without a cardiologist.';
const LABEL = 'a cardiologist not involved in the study';

const T = {
  lift: '2026-12-09T16:05:00+05:30',
  embargoEnd: '2026-12-10T05:31:00+05:30', // 00:01 GMT
  ack: '2026-12-09T14:38:00+05:30',
  earlyLive: '2026-12-09T14:40:00+05:30',
  rituLifted: '2026-12-09T16:08:00+05:30',
  slot: '2026-12-09T16:30:00+05:30',
  calendarMove: '2026-12-09T17:10:00+05:30',
  qureshi: '2026-12-09T19:40:00+05:30',
  printClose: '2026-12-09T21:30:00+05:30',
  fileBy: '2026-12-09T15:00:00+05:30',
};

const SESSIONS = {
  s1: '2026-12-09T11:05:00+05:30',
  s2: '2026-12-09T14:16:00+05:30',
  s3: '2026-12-09T16:09:00+05:30',
  s4: '2026-12-09T19:42:00+05:30',
  s5: '2026-12-10T08:30:00+05:30',
};

const REF = 'KD-1210-OB';
const PDF_ASSET = 'asset-patch14-report';
const EMBARGO_MAIL_ID = 'mail-pooja-2026-12-07';
const CONV = { ritu: 'conv-ritu', pooja: 'conv-pooja' };

module.exports = { TZ, START, ADDR, PERSON, M1, M2, S0, SSTAR, LABEL, T, SESSIONS, REF, PDF_ASSET, EMBARGO_MAIL_ID, CONV };

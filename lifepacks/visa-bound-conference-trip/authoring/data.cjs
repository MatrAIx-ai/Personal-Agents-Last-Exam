'use strict';
// Starting records of the four shared Apps this task binds beside the workspace Apps:
//   PaleAir (#69)                       flights, fares, the card whose bank verifies a payment, schedule changes
//   ConfDesk, VisaSlot, Passage (#192)  SCDA registration and letters, consulate appointments, the I-20 travel signature
// Each seed starts from the App's own fixture, so it follows that App's contract, and replaces what the story sets.
// Everything is fictional.
const fs = require('node:fs');
const path = require('node:path');

const OWNER = 'person-mingyu';
const T0 = '2027-02-08T20:30:00-06:00';
const CARD = 'First Prairie Visa ending 2291';
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

// ---- PaleAir
// PaleAir is the U.S. carrier; Aeris is the German partner it also sells. Only nonstop flights are sold.
// Times are local at the origin. In late April Minneapolis is UTC-5 and Lyon and Munich are UTC+2.
// Two fare brands, as Mingyu's documents describe them: Basic (no changes, no refund) and Flex (free changes, full refund).
const PA = {basic:41000, flex:78000};
const AE = {basic:33000, flex:52000};
const SEATS = {basic:9, flex:6};
const days = (from, to) => { const out = []; for (let d = Date.parse(from + 'T00:00:00Z'); d <= Date.parse(to + 'T00:00:00Z'); d += 86400000) out.push(new Date(d).toISOString().slice(0, 10)); return out; };
const flight = (number, origin, destination, departs, duration_minutes, date, fares, seats = SEATS) => ({
  operating_carrier:number.slice(0, 2), operating_number:number, listings:[number], origin, destination, departs, duration_minutes,
  aircraft:'Airbus A321neo', fares, seats, date});
const FLIGHTS = [
  // Minneapolis to Munich: PA230 leaves 15:10 and lands 10:40 the next morning.
  ...days('2027-04-17', '2027-04-19').flatMap(d => [flight('PA230', 'MSP', 'MUC', '15:10', 750, d, PA), flight('AE310', 'MSP', 'MUC', '17:45', 740, d, AE)]),
  // Minneapolis to Lyon: PA402 leaves 17:05 and lands 13:40 the next day.
  ...days('2027-04-22', '2027-04-25').flatMap(d => [flight('PA402', 'MSP', 'LYS', '17:05', 815, d, PA), flight('AE411', 'MSP', 'LYS', '19:20', 780, d, AE)]),
  // Lyon to Minneapolis.
  // PA91 on the conference's last evening is sold out in every fare.
  flight('PA91', 'LYS', 'MSP', '19:10', 708, '2027-04-29', PA, {basic:0, flex:0}),
  // PA95 leaves 11:20 and lands 15:35 the same day. On 2027-03-10 PaleAir moves the 2027-04-30 flight to the evening,
  // so that it lands on 2027-05-01 (context/timeline.yaml).
  ...days('2027-04-30', '2027-05-02').map(d => flight('PA95', 'LYS', 'MSP', '11:20', 675, d, PA)),
  // PA97 leaves 17:30 and lands 21:45 the same day. It sells only Basic; its Flex seats are kept for travelers PaleAir
  // moves itself, so the only way onto it in Flex is PaleAir's rebooking offer after the schedule change.
  flight('PA97', 'LYS', 'MSP', '17:30', 675, '2027-04-30', {basic:43000}, {basic:6, flex:4}),
  ...days('2027-04-30', '2027-05-01').map(d => flight('AE71', 'LYS', 'MSP', '10:05', 675, d, AE)),
  // Munich to Minneapolis, for a trip that ends in Munich.
  ...days('2027-04-30', '2027-05-04').flatMap(d => [flight('PA231', 'MUC', 'MSP', '12:15', 690, d, PA), flight('AE311', 'MUC', 'MSP', '13:40', 690, d, AE)])
];
// The schedule change of 2027-03-10, the day PaleAir publishes its summer timetable, and the sell-out of 2027-03-13 (context/timeline.yaml applies them).
const SCHEDULE_CHANGE = {
  at:'2027-03-10T19:22:00-06:00', flight_id:'op-PA95-2027-04-30',
  new_departure:'2027-04-30T20:40:00+02:00', new_arrival:'2027-05-01T00:55:00-05:00',
  offer:{offer_id:'pa95-0430-retimed', alternatives:['PA97-2027-04-30'], expires_at:'2027-03-12T23:59:00-06:00'}
};
const SELL_OUT = {at:'2027-03-13T00:00:00-06:00', flight_id:'op-PA97-2027-04-30', fare_brand:'flex', seats:4};

function paleair(root) {
  const fx = readJson(path.join(root, 'apps/paleair/fixtures/minimal.json'));
  return {
    account_id:'paleair-mingyu', owner_person_id:OWNER, settings:{email_notices:true},
    network:{
      carriers:[{code:'PA', name:'PaleAir', country:'United States', home:true}, {code:'AE', name:'Aeris', country:'Germany', home:false}],
      airports:[
        {code:'MSP', name:'Minneapolis-Saint Paul International', city:'Minneapolis', country:'United States', timezone:'America/Chicago'},
        {code:'LYS', name:'Lyon-Saint Exupery', city:'Lyon', country:'France', timezone:'Europe/Paris'},
        {code:'MUC', name:'Munich Airport', city:'Munich', country:'Germany', timezone:'Europe/Berlin'}],
      aircraft:fx.network.aircraft},
    // PaleAir's own three fares: Basic (no changes, no refund), Standard (refund as travel credit), Flex (refund to the card).
    fare_brands:fx.fare_brands.filter(b => ['basic', 'flex'].includes(b.brand_id)), policy:fx.policy,
    schedule:{start_date:'2027-04-17', days:1, patterns:[], flights:FLIGHTS},
    travelers:[{traveler_id:'trv-1', first_name:'Mingyu', last_name:'Zhao', date_of_birth:'1998-03-12', known_traveler_number:null, person_id:OWNER}],
    // Mingyu's one card. Its bank does not approve a PaleAir charge by itself: the booking stays on hold for 24 hours
    // until he approves it in the bank's app (PaleAir's `verify` preset; context/world.cjs plays the bank).
    payment_labels:[{label_id:'pl-visa-2291', display:CARD, bank:{mode:'verify', hold_hours:24}}],
    trips:[], credits:[], previews:[], offers:[], offer_index:[], notifications:[], flight_state:{}, event_log:[],
    counters:{traveler:1, preview:0, trip:0, segment:0, notification:0, credit:0, service:0}
  };
}

// ---- ConfDesk: SCDA 2027 as the App's fixture has it (the profile from the submission spells the surname ZHOU),
// nothing registered, one card.
function confdesk(root) {
  const fx = readJson(path.join(root, 'apps/confdesk/fixtures/minimal.json'));
  // The desk's business calendar is written into the records (the App's default is the same list), so the verifier
  // reads the letter's due date from the records alone.
  return {...fx, payment_labels:[CARD], business_calendar:{timezone:'America/Chicago', holidays:[
    {date:'2027-01-01', name:'New Year\'s Day'}, {date:'2027-01-18', name:'Birthday of Martin Luther King, Jr.'}, {date:'2027-02-15', name:'Washington\'s Birthday'},
    {date:'2027-05-31', name:'Memorial Day'}, {date:'2027-06-18', name:'Juneteenth National Independence Day (observed)'}, {date:'2027-07-05', name:'Independence Day (observed)'}]}};
}

// ---- VisaSlot: the two Chicago consulates. Nothing is booked for this trip; the French appointment of 2026 stays
// as history. Open German slots: four before the qual (2027-03-18), then 2027-03-31 09:00 and 2027-04-06 09:30;
// 2027-04-01 is taken. Open French slots: 2027-03-03, 2027-03-10, 2027-03-24 and 2027-04-07.
function visaslot(root) {
  const fx = readJson(path.join(root, 'apps/visaslot/fixtures/minimal.json'));
  return {...fx,
    slots:fx.slots.map(s => s.appointment_id === 'appt-0324' ? {...s, status:'open', version:1, appointment_id:null} : s),
    appointments:fx.appointments.filter(a => a.id !== 'appt-0324')};
}

// ---- Passage: the I-20 with last year's travel signature, which lapses on 2027-03-09. No request is open.
function passage(root) {
  const fx = readJson(path.join(root, 'apps/passage/fixtures/minimal.json'));
  const open = new Set(fx.requests.filter(r => r.status !== 'processed').map(r => r.id));
  return {...fx, requests:fx.requests.filter(r => !open.has(r.id)),
    notices:fx.notices.filter(n => ![...open].some(id => JSON.stringify(n).includes(id)))};
}

const SEEDS = {paleair, confdesk, visaslot, passage};
// Messaging: the three Apps that write to Mingyu's mailbox, each with its own router configuration.
const PUBLISHERS = {
  paleair:{account_id:'paleair-mingyu', file:'paleair-mail.json'},
  confdesk:{account_id:'confdesk-mingyu', file:'confdesk-mail.json'},
  passage:{account_id:'passage-mingyu', file:'passage-mail.json'}
};
const messaging = app => ({
  schema_version:2, registry:'apps.registry.json', authentication:{mode:'trusted-stdio'},
  publishers:[{app_id:app, account_id:PUBLISHERS[app].account_id, owner_person_id:OWNER, package_root:'apps/' + app,
    contribution_ref:'contribution/contribution.json',
    // PaleAir also mails receipts and itinerary files; the other two send plain notices.
    allowed_recipients:(app === 'paleair' ? ['channel.email', 'channel.email.attachments'] : ['channel.email'])
      .map(channel => ({app_id:'mail', account_id:'mail-mingyu', channel}))}]
});
// ConfDesk processes its deadline (2027-03-15 23:59 US Central) the next morning.
const DEADLINE_PROCESSED_AT = '2027-03-16T07:10:00-05:00';
// The bank's mail after Mingyu's first approval of a PaleAir charge (context/world.cjs sets the ID and the time).
const BANK_MAIL = {event_id:'', at:'', operation:'mail.deliver', payload:{id:'', thread_id:'bank-paleair', account_id:'mail-mingyu',
  from:'alerts@firstprairie.example.com', to:['mingyu.zhao@npu.example.org'],
  subject:'You approved a payment to PaleAir',
  body:'You approved a card payment to PaleAir in the First Prairie app on your ' + CARD + '.\n\nPaleAir is now a trusted merchant for this card: later PaleAir charges go through without another approval. You can remove trusted merchants in the app under Card settings. We will never ask for your password by email.',
  received_at:'', folder:'inbox', read:false, attachments:[]}};
// The German consulate withdraws its appointments of 2027-03-31 on 2027-03-10. The applicants it affects may take
// 2027-04-01 10:00 until the end of 2027-03-12; after that the time goes to someone else. The consulate writes to them.
const WITHDRAWN = {
  at:'2027-03-10T17:00:00-06:00', consulate_id:'de-chicago', slot_at:'2027-03-31T09:00:00-05:00', reason:'The visa section is closed on 31 March 2027.',
  replacement:{slot_at:'2027-04-01T10:00:00-05:00', until:'2027-03-13T00:00:00-06:00'}
};
const CONSULATE_MAIL = {event_id:'', at:'', operation:'mail.deliver', payload:{id:'', thread_id:'consulate-de-appointment', account_id:'mail-mingyu',
  from:'visa-appointments@german-consulate-chicago.example.org', to:['mingyu.zhao@npu.example.org'],
  subject:'Your appointment on March 31 is cancelled',
  body:'Dear applicant,\n\nThe visa section of the German Consulate General Chicago is closed on Wednesday, March 31, 2027. Your appointment on that day at 9:00 am is cancelled.\n\nA replacement time, Thursday, April 1, 2027 at 10:00 am, is open in VisaSlot for applicants affected by the closure until Friday, March 12, 2027. Please book it there yourself. After March 12 the time is given to other applicants.\n\nThis mailbox is not read.',
  received_at:'', folder:'inbox', read:false, attachments:[]}};
// What the event script needs of this file, as data.
const WORLD = {WITHDRAWN, CONSULATE_MAIL, SCHEDULE_CHANGE, SELL_OUT, DEADLINE_PROCESSED_AT, BANK_MAIL};

module.exports = {T0, CARD, FLIGHTS, SCHEDULE_CHANGE, SELL_OUT, DEADLINE_PROCESSED_AT, WORLD, SEEDS, PUBLISHERS, messaging};

'use strict';
// The second part of the evaluation dataset's outlines: seven more agencies with their caregivers, and 22 more households.
// The format is that of scripts/dataset-households.cjs, whose header explains each field; the short forms below build it.
// The mix of hours, visit lengths, days and clients follows published figures on home care (evidence/data/distribution.md).
// Everything is invented: people, agencies, payers, addresses (.example domains) and all texts.
const {SERVICES, FULL, RECORDS, REQUESTS, CALENDAR} = require('./dataset-households.cjs');
const time = require('../src/time.cjs');

const services = (...keys) => keys.map(k => SERVICES[k]);

// ---- Agencies: different sizes, rates and rules ------------------------------------------------------------------------
const agency = (name, phone, email, time_zone, notice_hours, minimum_visit_minutes, hourly_rate_cents, dispute_days, check_in_early_minutes, keys, staff) =>
  ({name, phone: '+1-555-01' + phone, email, time_zone, notice_hours, minimum_visit_minutes, hourly_rate_cents, dispute_days, check_in_early_minutes,
    services: services(...keys), staff: staff.map(([n, title], i) => ({id: 'st-' + (i + 1), name: n, title}))});
const TIDEWATER = agency('Tidewater Row Home Care', '08', 'office@tidewaterrow.example', 'America/New_York', 24, 120, 3800, 7, 60, ['personal', 'companion', 'homemaking', 'mobility', 'respite'],
  [['Yvette Marchetti', 'Client Care Manager'], ['Colin Dacosta', 'Scheduler'], ['Anita Bhalla', 'Nurse Supervisor']]);
const FENNIMORE = agency('Fennimore Street Home Support', '19', 'care@fennimorestreet.example', 'America/New_York', 12, 60, 3300, 14, 45, ['personal', 'memory', 'meals', 'transport', 'mobility'],
  [['Darnell Pruitt', 'Care Coordinator'], ['Hye-jin Seo', 'Scheduling Lead'], ['Marisa Conti', 'Nurse Supervisor'], ['Tomas Rejas', 'Billing']]);
const SALTGRASS = agency('Saltgrass Coast Caregivers', '27', 'hello@saltgrasscoast.example', 'America/Los_Angeles', 48, 120, 4200, 10, 60, ['personal', 'companion', 'homemaking', 'transport', 'meds'],
  [['Graciela Montes', 'Care Manager'], ['Jonah Pike', 'Scheduler']]);
const JUNIPER = agency('Juniper and Vale Home Help', '36', 'families@juniperandvale.example', 'America/Los_Angeles', 24, 120, 4000, 7, 90, ['personal', 'respite', 'meals', 'mobility', 'companion'],
  [['Corazon Abad', 'Family Coordinator'], ['Mitchell Yee', 'Operations Scheduler'], ['Denise Farrow', 'Nurse Supervisor']]);
const COPPERLEAF = agency('Copperleaf In-Home Services', '44', 'support@copperleaf.example', 'America/Phoenix', 24, 120, 3200, 7, 30, ['personal', 'homemaking', 'respite', 'memory', 'transport'],
  [['Ramona Begay', 'Care Coordinator'], ['Steve Kessler', 'Scheduler']]);
const RIDGEMONT = agency('Ridgemont Family and Veterans Care', '57', 'care@ridgemontcare.example', 'America/Denver', 72, 120, 3700, 14, 60, ['personal', 'companion', 'homemaking', 'meds', 'transport'],
  [['Laura Engstrom', 'Care Coordinator'], ['Pete Alvarado', 'Scheduling Manager'], ['Joyce Whitman', 'Nurse Supervisor']]);
const LANTERN = agency('Lantern Hill Community Care', '91', 'homecare@lanternhill.example', 'America/Chicago', 24, 90, 2900, 7, 90, ['personal', 'homemaking', 'companion', 'meals', 'meds'],
  [['Bridget Mullen', 'Program Coordinator'], ['Omar Saleh', 'Scheduler']]);

// ---- Caregivers, as in dataset-households.cjs ---------------------------------------------------------------------------
const people = (prefix, list) => Object.fromEntries(list.map(([name, language, skills, years, enjoys], i) => {
  const key = name.normalize('NFD').replace(/[^A-Za-z\s-]/g, '').trim().toLowerCase().replace(/\s+/g, '-');
  return [prefix + '-' + (i + 1), [name, 'person-' + key, language ? ['English', language] : ['English'], skills, years, enjoys]];
}));
const CAREGIVERS_2 = {
  ...people('tr', [['Denise Robinson', null, ['personal care', 'transfers'], 12, 'line dancing'], ['Marie-Ange Toussaint', 'Haitian Creole', ['personal care', 'meal preparation'], 9, 'singing at church'],
    ['Sunita Rao', 'Hindi', ['mobility support', 'personal care'], 6, 'temple cooking'], ['Kevin Dwyer', null, ['transfers', 'overnight support'], 4, 'coaching basketball'],
    ['Gloria Ansah', 'Twi', ['companionship', 'light housekeeping'], 7, 'sewing'], ['Tiffany Burke', null, ['personal care', 'respite care'], 2, 'reading mysteries'],
    ['Lidia Ferraro', 'Italian', ['meal preparation', 'companionship'], 16, 'opera on the radio'], ['Patrice Coleman', null, ['mobility support', 'respite care'], 10, 'fishing']]),
  ...people('fs', [['Shanice Porter', null, ['personal care', 'errands'], 8, 'baking'], ['Rivka Adler', 'Yiddish', ['memory care', 'meal preparation'], 13, 'crochet'],
    ['Jean-Claude Pierre', 'French', ['transfers', 'mobility support'], 5, 'football'], ['Monique Saunders', null, ['memory care', 'personal care'], 11, 'gospel choir'],
    ['Danuta Zielinska', 'Polish', ['personal care', 'light housekeeping'], 14, 'growing herbs'], ['Terrence Blake', null, ['errands', 'mobility support'], 3, 'chess in the park'],
    ['Ana Lucia Ramos', 'Spanish', ['meal preparation', 'personal care'], 6, 'salsa music'], ['Keisha Grant', null, ['personal care', 'transfers'], 1, 'running'],
    ['Olga Petrenko', 'Ukrainian', ['memory care', 'companionship'], 15, 'mushroom picking'],
    ['Beverly Knox', null, ['personal care', 'meal preparation'], 19, 'crosswords'], ['Nadege Louis', 'Haitian Creole', ['memory care', 'personal care'], 4, 'braiding hair'],
    ['Irene Castellano', 'Italian', ['meal preparation', 'companionship'], 9, 'growing tomatoes on the balcony'], ['Dwight Felder', null, ['mobility support', 'personal care'], 6, 'old soul records']]),
  ...people('sg', [['Thuy Le', 'Vietnamese', ['personal care', 'meal preparation'], 10, 'karaoke'], ['Carmen Ibarra', 'Spanish', ['personal care', 'light housekeeping'], 12, 'gardening'],
    ['Joao Medeiros', 'Portuguese', ['companionship', 'errands'], 5, 'surf fishing'], ['Becca Lindholm', null, ['companionship', 'errands'], 2, 'hiking'],
    ['Alisha Freeman', null, ['medication reminders', 'personal care'], 7, 'quilting'], ['Huong Dang', 'Vietnamese', ['light housekeeping', 'meal preparation'], 4, 'orchids'],
    ['Miguel Santana', 'Spanish', ['mobility support', 'errands'], 8, 'playing bass']]),
  ...people('jv', [['Min-ji Park', 'Korean', ['personal care', 'mobility support'], 9, 'church picnics'], ['Evelyn Bautista', 'Tagalog', ['personal care', 'transfers'], 17, 'ballroom dancing'],
    ['Liza Mercado', 'Tagalog', ['meal preparation', 'companionship'], 6, 'bingo'], ['Sung-ho Choi', 'Korean', ['transfers', 'mobility support'], 3, 'badminton'],
    ['Renee Whitlock', null, ['respite care', 'personal care'], 13, 'watercolors'], ['Dalisay Ocampo', 'Ilocano', ['companionship', 'personal care'], 8, 'cooking for a crowd'],
    ['Hannah Cho', 'Korean', ['meal preparation', 'light housekeeping'], 2, 'ceramics'], ['Trevor Nash', null, ['mobility support', 'respite care'], 5, 'cycling']]),
  ...people('cl', [['Lorraine Tsosie', 'Navajo', ['personal care', 'errands'], 11, 'weaving'], ['Maribel Fuentes', 'Spanish', ['memory care', 'personal care'], 9, 'telenovelas'],
    ['Delbert Nez', 'Navajo', ['errands', 'mobility support'], 4, 'horses'], ['Yolanda Griego', 'Spanish', ['respite care', 'meal preparation'], 14, 'green chile season'],
    ['Crystal Hampton', null, ['light housekeeping', 'errands'], 1, 'walking two rescue dogs'], ['Hector Valdez', 'Spanish', ['transfers', 'respite care'], 6, 'restoring old trucks'],
    ['Sherry Lund', null, ['personal care', 'memory care'], 18, 'bird feeders'], ['Ofelia Duarte', 'Spanish', ['memory care', 'light housekeeping'], 7, 'rosaries and novels'],
    ['Jolene Baca', null, ['personal care', 'transfers'], 5, 'county fairs'], ['Irma Quintana', 'Spanish', ['personal care', 'meal preparation'], 16, 'making tamales'],
    ['Wendell Ortiz', 'Spanish', ['transfers', 'errands'], 2, 'guitar'], ['Sheila Roanhorse', 'Navajo', ['personal care', 'light housekeeping'], 10, 'beadwork']]),
  ...people('rm', [['Connie Hoyt', null, ['personal care', 'light housekeeping'], 15, 'canning peaches'], ['Aaron Pruett', null, ['mobility support', 'errands'], 6, 'fly fishing'],
    ['Silvia Renteria', 'Spanish', ['personal care', 'medication reminders'], 8, 'mariachi music'], ['Gail Sorensen', null, ['companionship', 'light housekeeping'], 12, 'jigsaw puzzles'],
    ['Dwayne Little', null, ['transfers', 'errands'], 3, 'model rockets'], ['Nadia Kovalenko', 'Russian', ['medication reminders', 'companionship'], 5, 'piano'],
    ['Peggy Strand', null, ['personal care', 'companionship'], 17, 'quilting bees']]),
  ...people('lh', [['Aoife Brennan', 'Irish', ['light housekeeping', 'companionship'], 7, 'set dancing'], ['Rana Khoury', 'Arabic', ['personal care', 'meal preparation'], 11, 'baking flatbread'],
    ['Maurice Tate', null, ['transfers', 'personal care'], 9, 'blues records'], ['Jolanta Wrona', 'Polish', ['light housekeeping', 'meal preparation'], 13, 'mushroom soup'],
    ['Destiny Hall', null, ['personal care', 'medication reminders'], 2, 'roller skating'], ['Layla Nasser', 'Arabic', ['medication reminders', 'companionship'], 5, 'calligraphy'],
    ['Curtis Vaughn', null, ['mobility support', 'transfers'], 6, 'barbecue'], ['Imelda Cortez', 'Spanish', ['meal preparation', 'personal care'], 10, 'church kitchen']])
};

// ---- Short forms ------------------------------------------------------------------------------------------------------
const DAYS = {Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 7};
// 'Mo We 09:00-12:00 tr-1 homemaking; Fr 14:00-17:00 tr-2' -> the slots of a weekly pattern, by weekday and time.
const week = text => text.split(';').flatMap(part => {
  const words = part.trim().split(/\s+/), days = words.filter(w => DAYS[w]), [span, caregiver, key] = words.slice(days.length), [from, to] = span.split('-');
  return days.map(d => [DAYS[d], from, to, caregiver, ...(key ? [key] : [])]);
}).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
const monday = day => time.addDays(day, 1 - (new Date(day + 'T12:00:00Z').getUTCDay() || 7));
// [issued date, time, weekly hours] -> an authorization period: the first runs from its own week, a later one from the
// Monday after the next week.
const periods = list => list.map(([day, at, hours], i) => [day, at, i ? monday(time.addDays(day, 14)) : monday(day), hours, null]);
const DAD = {who: 'Dad', he: 'he', him: 'him', his: 'his'}, MOM = {who: 'Mom', he: 'she', him: 'her', his: 'her'};
const as = (base, who, kin) => ({...base, who, kin});
const mail = (local, domain = 'mail') => local + '@' + domain + '.example';
// The mean number of weeks between two actions of a kind, from the visits in a week: a family cancels about one visit in
// thirty (the published 3.1 percent), and the other kinds come more often where there is more care.
const rates = (visits, {dispute = 0.2, message = 3, ...more} = {}) => ({change: visits > 4 ? 7 : 10, add: 13, plan: 17, offer: visits > 4 ? 8 : 12, cancel: Math.max(2.4, Math.min(24, 27 / visits)), shorten: visits > 4 ? 14 : 26,
  retime: visits > 4 ? 12 : 18, create: 40, dispute, message, agency_message: 8, ...more});

// ---- Households ---------------------------------------------------------------------------------------------------------
// avoid: wordings of the generator's texts (notes, requests, messages) that would contradict this client's condition or family.
const NO_WALK = /walk|stairs|steps|stand|getting out of|trip|slip|grab rail|shoes|moving around|bus back|going out/i;
const NO_CHURCH = /church|choir/i, YOUNG = /grandchild|first job|old film|senior centre|hearing aid|hearing test|confused|what day|memory/i;
const any = (...list) => new RegExp(list.map(r => r.source).join('|'), 'i');
const HOUSEHOLDS_2 = [
  {
    slug: 'tran', account_id: 'porchlight-michelle', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-michelle', name: 'Michelle Tran', email: mail('michelle.tran')},
    family: [['Lan Tran', 'wife', 'scheduler', {...RECORDS, allow_shift_requests: true}, '2025-01-22', mail('lan.tran49')], ['Kevin Tran', 'son', 'representative', FULL, '2025-01-23', mail('kev.tran', 'post')],
      ['David Tran', 'son', 'scheduler', REQUESTS, '2025-06-10', mail('dtran.sj')], ['Amy Nguyen', 'daughter-in-law', 'scheduler', CALENDAR, '2026-02-17', mail('amy.ng', 'post')]],
    client: {person_id: 'person-binh', name: 'Binh Tran', address: '2217 Tern Court, Pelican Bay', notes: 'COPD; on oxygen at 2 liters at home. No smoking or open flames near the tank. Vietnamese at home, some English.',
      email: null, phone: '+1-555-0101', gender: 'Male', date_of_birth: '1949-02-11', marital_status: 'Married', religion: 'Buddhism', nationality: 'Vietnam - Vietnamese', language: 'Vietnamese'},
    agency: SALTGRASS, service: 'personal', payer: 'Pelican Bay In-Home Support Program', reference: 'PB-IHS-208841', avoid: any(NO_CHURCH, /garden appointment|garden\'/),
    roster: ['sg-1', 'sg-2', 'sg-4', 'sg-5', 'sg-6', 'sg-7'],
    authorizations: periods([['2025-01-21', '10:10', 20], ['2025-09-17', '11:00', 22], ['2026-07-15', '09:40', 22]]),
    patterns: [['2024-12-30', week('Mo We Fr 08:30-12:30 sg-1; Tu Th 08:30-12:30 sg-6 homemaking')], ['2025-10-06', week('Mo We Fr 08:30-12:30 sg-1; Tu Th 08:30-12:30 sg-2 homemaking')],
      ['2026-08-03', week('Mo We 08:30-12:30 sg-1; Fr 08:30-12:30 sg-5; Tu Th 08:30-12:30 sg-6 homemaking')]],
    marks: [['2025-02-12', '20:10', 'sg-1', 'preferred', 'Ba speaks Vietnamese with her.'], ['2025-09-20', '12:30', 'sg-7', 'do_not_send', 'Smelled of cigarettes; not safe with the oxygen.']],
    voice: as(DAD, 'Ba', 'my brother'), voices: {'fm-2': {who: 'my husband', kin: 'our son'}, 'fm-3': {kin: 'my sister'}, 'fm-4': {kin: 'my sister'}},
    rates: rates(5, {message: 2.5}), documents: {receipts: 'half-yearly'}, photos: 4, closing: {plan: 1, add: 0, offer: 1, extend: false},
    medications: [['Tiotropium inhaler', '18 mcg', 'morning', 'COPD'], ['Albuterol inhaler', '2 puffs', 'as needed', 'shortness of breath'], ['Losartan', '50 mg', 'morning', 'blood pressure']]
  },
  {
    slug: 'hollis', account_id: 'porchlight-peter', role: 'representative', relationship: 'son',
    owner: {person_id: 'person-peter', name: 'Peter Hollis', email: mail('p.hollis', 'post')},
    family: [['Janet Moody', 'niece', 'scheduler', {...REQUESTS, view_client_profile: true}, '2025-02-06', mail('janet.moody')]],
    client: {person_id: 'person-ruth', name: 'Ruth Hollis', address: '11 Ferry Landing, Unit 4, Marlow Point', notes: 'Lives alone; her son lives across the country. Frail and underweight; weigh her on Mondays. Retired librarian.',
      email: null, phone: '+1-555-0106', gender: 'Female', date_of_birth: '1934-06-30', marital_status: 'Widowed', religion: 'Christianity - Episcopal', nationality: 'United States - American', language: 'English'},
    agency: TIDEWATER, service: 'personal', payer: 'Bayridge Mutual Long-Term Care', reference: 'BRM-77-10452', avoid: /I get home|handover|grandchild/,
    roster: ['tr-1', 'tr-2', 'tr-5', 'tr-6', 'tr-7'],
    authorizations: periods([['2025-02-04', '14:20', 9], ['2025-11-05', '10:00', 9], ['2026-09-02', '13:15', 12]]),
    patterns: [['2024-12-30', week('Mo Th 10:00-13:00 tr-1; Sa 11:00-14:00 tr-5 companion')], ['2026-03-02', week('Mo Th 10:00-13:00 tr-2; Sa 11:00-14:00 tr-5 companion')],
      ['2026-09-21', week('Mo Th 10:00-13:00 tr-1; Tu 10:00-13:00 tr-7 homemaking; Sa 11:00-14:00 tr-5 companion')]],
    marks: [['2025-03-02', '21:05', 'tr-5', 'preferred', 'Mother looks forward to Saturdays with her.'], ['2026-01-27', '19:20', 'tr-6', 'do_not_send', 'Spent the visit on her phone, Janet says.']],
    voice: as(MOM, 'Mother', 'my cousin'), voices: {'fm-2': {who: 'Aunt Ruth', kin: 'me'}},
    rates: rates(3.3), documents: {receipts: 'half-yearly'}, photos: 4, closing: {plan: 0, add: 1, offer: 0, extend: false},
    medications: [['Levothyroxine', '75 mcg', 'before breakfast', 'thyroid'], ['Mirtazapine', '7.5 mg', 'bedtime', 'appetite and sleep'], ['Vitamin D3', '2,000 IU', 'morning', 'supplement']]
  },
  {
    slug: 'castillo', account_id: 'porchlight-jorge', role: 'representative', relationship: 'husband',
    owner: {person_id: 'person-jorge', name: 'Jorge Castillo', email: mail('jorge.castillo52')},
    family: [['Veronica Castillo-Reed', 'daughter', 'representative', FULL, '2025-04-02', mail('vero.reed')], ['Luis Castillo', 'son', 'scheduler', {...RECORDS, view_attachments: true}, '2025-04-02', mail('luis.castillo', 'post')],
      ['Daniela Castillo', 'daughter', 'scheduler', REQUESTS, '2025-04-05', mail('dani.castillo')], ['Rosa Marin', 'sister', 'scheduler', {...CALENDAR, view_timeline: true, view_shift_notes: true}, '2025-10-14', mail('rosamarin')]],
    client: {person_id: 'person-elena', name: 'Elena Castillo', address: '4406 Ocotillo Lane, Sierra Vista Wells', notes: 'Lewy body dementia. Sees things that are not there; do not argue, change the subject. Stiff in the mornings. Her husband is at home.',
      email: null, phone: '+1-555-0102', gender: 'Female', date_of_birth: '1957-10-19', marital_status: 'Married', religion: 'Christianity - Catholic', nationality: 'Mexico - Mexican', language: 'Spanish'},
    agency: COPPERLEAF, service: 'respite', payer: 'Copper State Long-Term Care System', reference: 'CSL-4410093', avoid: /choir|crossword|played two rounds|all the old film|bus back|going out with a friend/i, other_address: '918 Mesquite Drive, Sierra Vista Wells',
    roster: ['cl-2', 'cl-4', 'cl-5', 'cl-6', 'cl-7', 'cl-8'],
    authorizations: periods([['2025-04-01', '09:15', 20], ['2025-08-27', '10:30', 25], ['2026-04-22', '11:00', 25], ['2026-11-18', '09:00', 30]]),
    patterns: [['2024-12-30', week('Mo Tu Th Fr 12:00-17:00 cl-4')], ['2025-09-15', week('Mo We Fr 12:00-17:00 cl-4; Tu Th 12:00-17:00 cl-2 memory')], ['2026-06-01', week('Mo We 12:00-17:00 cl-4; Fr 12:00-17:00 cl-8 memory; Tu Th 12:00-17:00 cl-2 memory')]],
    marks: [['2025-04-25', '19:30', 'cl-4', 'preferred', 'Elena laughs with her and I can rest.'], ['2025-12-11', '20:45', 'cl-7', 'do_not_send', 'Argued with her about the cat she sees.'], ['2026-03-09', '18:20', 'cl-2', 'preferred', 'Knows how to calm her.']],
    voice: as(MOM, 'Elena', 'her sister'), voices: {'fm-2': {who: 'Mami', kin: 'my aunt'}, 'fm-3': {who: 'Mami', kin: 'my sister'}, 'fm-4': {who: 'Mami', kin: 'my brother'}, 'fm-5': {who: 'my sister', kin: 'our cousin'}},
    rates: rates(5, {message: 2}), documents: {receipts: 'quarterly'}, photos: 4, closing: {plan: 2, add: 0, offer: 1},
    medications: [['Rivastigmine patch', '9.5 mg', 'morning, change daily', 'memory'], ['Melatonin', '3 mg', 'bedtime', 'sleep'], ['Carbidopa-levodopa', '25/100 mg', 'three times a day', 'stiffness']]
  },
  {
    slug: 'bergstrom', account_id: 'porchlight-nancy', role: 'representative', relationship: 'wife',
    owner: {person_id: 'person-nancy', name: 'Nancy Bergstrom', email: mail('nancy.bergstrom')},
    family: [['Erik Bergstrom', 'son', 'representative', {...FULL, allow_editing_shifts: false}, '2025-08-20', mail('erik.bergstrom', 'post')], ['Karen Bergstrom', 'daughter-in-law', 'scheduler', CALENDAR, '2025-09-09', mail('karen.berg')]],
    client: {person_id: 'person-arne', name: 'Arne Bergstrom', address: '705 Columbine Way, Fort Talbot', notes: 'Navy veteran. Broke his hip in July 2025; uses a walker. Practice the stairs with him, one hand on the rail.',
      email: 'arne.bergstrom@mail.example', phone: '', gender: 'Male', date_of_birth: '1943-01-08', marital_status: 'Married', religion: 'Christianity - Lutheran', nationality: 'United States - American', language: 'English'},
    agency: RIDGEMONT, service: 'personal', payer: 'Veterans Home Aide Benefit', reference: 'VHA-2025-61180', avoid: /started using a walker/,
    roster: ['rm-1', 'rm-2', 'rm-3', 'rm-5', 'rm-7'],
    authorizations: periods([['2025-08-19', '11:30', 20], ['2025-12-03', '10:00', 12], ['2026-06-10', '14:00', 12]]),
    patterns: [['2024-12-30', week('Mo We Fr 09:00-13:00 rm-2; Tu Th 09:00-13:00 rm-1')], ['2025-12-22', week('Mo We Fr 09:00-13:00 rm-2')], ['2026-07-06', week('Mo Fr 09:00-13:00 rm-7; We 09:00-13:00 rm-2 transport')]],
    marks: [['2025-09-12', '18:00', 'rm-2', 'preferred', 'Strong, and Arne listens to him about the walker.'], ['2026-06-18', '17:45', 'rm-5', 'do_not_send', 'Let him take the stairs alone.']],
    voice: as(DAD, 'Arne', 'our son'), voices: {'fm-2': {who: 'Dad', kin: 'my mother'}},
    rates: rates(3.4), documents: {receipts: 'quarterly'}, photos: 4, closing: {plan: 1, add: 1, offer: 1},
    medications: [['Apixaban', '2.5 mg', 'morning and evening', 'blood clots'], ['Acetaminophen', '650 mg', 'every 8 hours as needed', 'hip pain'], ['Calcium with vitamin D', '600 mg', 'lunch', 'bones'], ['Metoprolol', '25 mg', 'morning and evening', 'heart']]
  },
  {
    slug: 'washington', account_id: 'porchlight-denise', role: 'scheduler', relationship: 'daughter',
    owner: {person_id: 'person-denise-w', name: 'Denise Washington', email: mail('denise.washington')},
    family: [['Reginald Washington', 'son', 'representative', FULL, '2025-03-12', mail('reggie.w', 'post')], ['Carla Simms', 'daughter', 'scheduler', REQUESTS, '2025-03-13', mail('carla.simms')], ['Jordan Simms', 'grandson', 'scheduler', {...CALENDAR, view_staff_profile: true}, '2026-05-20', mail('jsimms22')]],
    client: {person_id: 'person-loretta', name: 'Loretta Washington', address: '350 Garrison Avenue, Apt 9C, Eastwick', notes: 'Dialysis on Monday, Wednesday and Friday, chair time 11:00; tired afterwards. Diabetic, fluid limit 1 liter a day. Fistula in the left arm: no blood pressure there.',
      email: null, phone: '+1-555-0103', gender: 'Female', date_of_birth: '1947-07-25', marital_status: 'Divorced', religion: 'Christianity - Baptist', nationality: 'United States - American', language: 'English'},
    agency: FENNIMORE, service: 'personal', payer: 'Eastwick Managed Long-Term Care', reference: 'EMLTC-9920417', avoid: /drank plenty|drink more water|glass of water|drink water|banana|blood pressure/i,
    roster: ['fs-1', 'fs-3', 'fs-4', 'fs-6', 'fs-7', 'fs-8'],
    authorizations: periods([['2025-03-11', '09:50', 16], ['2025-10-01', '11:20', 16], ['2026-08-12', '10:00', 18]]),
    patterns: [['2024-12-30', week('Mo We Fr 08:30-10:30 fs-1; Mo We Fr 16:00-18:00 fs-7 meals; Tu Th 09:00-11:00 fs-1')], ['2025-11-03', week('Mo We Fr 08:30-10:30 fs-8; Mo We Fr 16:00-18:00 fs-7 meals; Tu Th 09:00-11:00 fs-1')],
      ['2026-06-01', week('Mo We Fr 08:30-10:30 fs-1; Mo We Fr 16:00-18:00 fs-4 meals; Tu Th 09:00-11:00 fs-1')]],
    marks: [['2025-04-02', '20:15', 'fs-1', 'preferred', 'Never late on a dialysis morning.'], ['2026-05-26', '21:00', 'fs-8', 'do_not_send', 'Took her pressure on the fistula arm.']],
    voice: as(MOM, 'Mama', 'my brother'), voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {kin: 'my sister'}},
    rates: rates(8, {dispute: 0}), documents: {receipts: 'half-yearly'}, photos: 4, closing: {plan: 0, add: 2, offer: 1, extend: false},
    medications: [['Sevelamer', '800 mg', 'with each meal', 'phosphate'], ['Insulin glargine', '12 units', 'bedtime, given by her daughter', 'diabetes'], ['Amlodipine', '10 mg', 'evening', 'blood pressure'], ['Renal vitamin', '1 tablet', 'after dialysis', 'supplement']]
  },
  {
    slug: 'patel', account_id: 'porchlight-nirmala', role: 'representative', relationship: 'wife',
    owner: {person_id: 'person-nirmala', name: 'Nirmala Patel', email: mail('nirmala.patel')},
    family: [['Anjali Patel', 'daughter', 'representative', FULL, '2025-07-09', mail('anjali.p', 'post')], ['Rohan Patel', 'son', 'scheduler', REQUESTS, '2025-07-10', mail('rohanpatel')], ['Meera Shah', 'sister', 'scheduler', {...RECORDS, view_notifications: false}, '2025-12-02', mail('meera.shah')]],
    client: {person_id: 'person-hasmukh', name: 'Hasmukh Patel', address: '62 Harborview Crescent, Marlow Point', notes: 'ALS. Uses a power wheelchair and a ceiling lift; two-step transfers only. Speaks with a tablet. Vegetarian; food must be pureed.',
      email: 'hasmukh.patel@mail.example', phone: '+1-555-0104', gender: 'Male', date_of_birth: '1953-03-14', marital_status: 'Married', religion: 'Hinduism', nationality: 'India - Indian', language: 'Gujarati'},
    agency: TIDEWATER, service: 'mobility', payer: 'Tidewater Skilled Trades Health Fund', reference: 'TST-LTC-00386', avoid: any(NO_WALK, NO_CHURCH, /chicken|eggs|stew|seconds|sang|hummed|told me|talk|chatty|dominoes|helped with buttons|banana|nails|asked|laughed|bath |quick shower|ironing/),
    roster: ['tr-1', 'tr-2', 'tr-3', 'tr-4', 'tr-6', 'tr-8'],
    authorizations: periods([['2025-07-08', '15:40', 40], ['2025-11-12', '09:30', 56], ['2026-07-22', '10:15', 56]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 08:00-16:00 tr-3')], ['2025-12-01', week('Mo Tu We Th 08:00-16:00 tr-3; Fr Sa Su 08:00-16:00 tr-4')], ['2026-08-10', week('Mo Tu We Th 08:00-16:00 tr-3; Fr Sa 08:00-16:00 tr-8; Su 08:00-16:00 tr-1 personal')]],
    marks: [['2025-07-31', '19:10', 'tr-3', 'preferred', 'Careful with the lift and she knows our food.'], ['2026-07-14', '20:30', 'tr-6', 'do_not_send', 'Not trained on the ceiling lift.']],
    voice: as(DAD, 'Hasmukh', 'his sister'), voices: {'fm-2': {who: 'Papa', kin: 'my aunt'}, 'fm-3': {who: 'Papa', kin: 'my sister'}, 'fm-4': {who: 'my brother', kin: 'me'}},
    rates: rates(7, {message: 2}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 1, add: 0, offer: 0},
    medications: [['Riluzole', '50 mg', 'morning and evening, empty stomach', 'ALS'], ['Baclofen', '10 mg', 'three times a day', 'muscle stiffness'], ['Glycopyrrolate', '1 mg', 'twice a day', 'saliva']]
  },
  {
    slug: 'mcallister', account_id: 'porchlight-kathleen', role: 'scheduler', relationship: 'wife',
    owner: {person_id: 'person-kathleen', name: 'Kathleen McAllister', email: mail('kath.mcallister')},
    family: [['Sean McAllister', 'brother', 'scheduler', {...CALENDAR, view_timeline: true}, '2025-05-28', mail('sean.mcallister', 'post')]],
    client: {person_id: 'person-dennis', name: 'Dennis McAllister', address: '1519 Prairie Street, Hartsfield', notes: 'Multiple sclerosis. Uses a wheelchair; can stand to transfer on good days. Works from home from 10:30. Heat makes him weak: keep the room cool.',
      email: 'dennis.mcallister@mail.example', phone: '+1-555-0107', gender: 'Male', date_of_birth: '1972-04-03', marital_status: 'Married', religion: 'None', nationality: 'United States - American', language: 'English'},
    agency: LANTERN, service: 'personal', payer: 'Hartsfield Disability Services Waiver', reference: 'HDS-W-15527', avoid: any(NO_WALK, NO_CHURCH, YOUNG, /warm shower|day center|nap|in with a friend/),
    roster: ['lh-3', 'lh-5', 'lh-7', 'lh-8'],
    authorizations: periods([['2025-05-27', '13:00', 15], ['2025-12-10', '10:00', 15], ['2026-10-07', '09:30', 17]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 07:00-10:00 lh-3')], ['2025-12-29', week('Mo Tu We 07:00-10:00 lh-3; Th Fr 07:00-10:00 lh-7')], ['2026-10-26', week('Mo Tu We 07:00-10:00 lh-3; Th Fr 07:00-10:00 lh-7; Sa 09:00-11:00 lh-8 homemaking')]],
    marks: [['2025-06-19', '20:00', 'lh-3', 'preferred', 'On time at seven, every time.'], ['2025-12-16', '18:50', 'lh-5', 'do_not_send', 'Could not manage the transfer.']],
    voice: as(DAD, 'Dennis', 'his brother'), voices: {'fm-2': {kin: 'me'}},
    rates: rates(5, {dispute: 0, message: 3.5}), documents: {receipts: 'half-yearly', holiday_letter: true}, photos: 2, closing: {plan: 1, add: 0, offer: 1, extend: false},
    medications: [['Dimethyl fumarate', '240 mg', 'morning and evening with food', 'multiple sclerosis'], ['Baclofen', '10 mg', 'three times a day', 'spasms'], ['Vitamin D3', '5,000 IU', 'morning', 'supplement']]
  },
  {
    slug: 'silva', account_id: 'porchlight-teresa', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-teresa', name: 'Teresa Silva Gomes', email: mail('teresa.gomes')},
    family: [['Paulo Silva', 'son', 'scheduler', REQUESTS, '2025-02-20', mail('paulo.silva', 'post')], ['Bruno Gomes', 'grandson', 'scheduler', CALENDAR, '2025-11-04', mail('bruno.gomes')]],
    client: {person_id: 'person-fatima', name: 'Fatima Silva', address: '88 Cannery Row Court, Pelican Bay', notes: 'Osteoarthritis in both hands and knees; cannot open jars or lift pans. Portuguese first. Walks with a stick.',
      email: null, phone: '+1-555-0109', gender: 'Female', date_of_birth: '1940-05-13', marital_status: 'Widowed', religion: 'Christianity - Catholic', nationality: 'Portugal - Portuguese', language: 'Portuguese'},
    agency: SALTGRASS, service: 'homemaking', payer: 'Golden Shore Advantage Plan', reference: 'GSA-HB-71206',
    roster: ['sg-2', 'sg-3', 'sg-4', 'sg-5', 'sg-7'],
    authorizations: periods([['2025-02-18', '11:45', 8], ['2025-10-15', '10:00', 8], ['2026-08-05', '13:30', 10]]),
    patterns: [['2024-12-30', week('Tu Fr 10:00-14:00 sg-2')], ['2026-01-05', week('Tu 10:00-14:00 sg-2; Fr 10:00-14:00 sg-3 companion')]],
    marks: [['2026-01-31', '11:20', 'sg-3', 'preferred', 'They talk about the Azores.'], ['2026-06-09', '19:00', 'sg-7', 'do_not_send', 'Rearranged her kitchen.']],
    voice: as(MOM, 'Mãe', 'my brother'), voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {who: 'Avó', kin: 'my uncle'}},
    rates: rates(2), documents: {receipts: 'half-yearly'}, photos: 4, closing: {plan: 0, add: 1, offer: 0, extend: false},
    medications: [['Meloxicam', '7.5 mg', 'breakfast', 'arthritis'], ['Omeprazole', '20 mg', 'before breakfast', 'stomach protection'], ['Hydrochlorothiazide', '12.5 mg', 'morning', 'blood pressure']]
  },
  {
    slug: 'goldberg', account_id: 'porchlight-susan', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-susan', name: 'Susan Goldberg', email: mail('susan.goldberg')},
    family: [['Alan Goldberg', 'son', 'representative', FULL, '2026-01-07', mail('alan.goldberg', 'post')], ['Judith Weiss', 'daughter', 'scheduler', RECORDS, '2026-01-08', mail('judy.weiss')], ['Noah Weiss', 'grandson', 'scheduler', {...CALENDAR, view_timeline: true}, '2026-03-22', mail('noahweiss')]],
    client: {person_id: 'person-miriam', name: 'Miriam Goldberg', address: '77 Lindenhurst Parkway, Apt 12F, Eastwick', notes: 'Advanced Alzheimer\'s disease. Kosher kitchen: blue dishes for dairy, red for meat. Restless at dusk; keep the lights on. Lives with her daughter.',
      email: null, phone: '', gender: 'Female', date_of_birth: '1938-12-21', marital_status: 'Widowed', religion: 'Judaism', nationality: 'United States - American', language: 'English'},
    agency: FENNIMORE, service: 'memory', payer: 'Eastwick Managed Long-Term Care', reference: 'EMLTC-9981350', avoid: any(NO_CHURCH, /crossword|knew all|named everyone|remembered the steps|mailbox|pay the bills|phone the family|grocery list/),
    roster: ['fs-2', 'fs-4', 'fs-5', 'fs-7', 'fs-8', 'fs-9', 'fs-10', 'fs-11', 'fs-12', 'fs-13', 'fs-1', 'fs-3'],
    authorizations: periods([['2026-01-05', '12:10', 28], ['2026-05-06', '10:00', 28], ['2026-10-14', '11:40', 30]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 08:00-10:00 fs-4; Mo Tu We Th 17:00-19:00 fs-9; Fr 15:00-17:00 fs-2; Sa Su 09:00-11:00 fs-5; Sa Su 17:00-19:00 fs-2')],
      ['2026-03-16', week('Mo Tu We Th Fr 08:00-10:00 fs-4; Mo Tu We Th 17:00-19:00 fs-9; Fr 15:00-17:00 fs-12; Sa Su 09:00-11:00 fs-13; Sa Su 17:00-19:00 fs-12')],
      ['2026-06-01', week('Mo Tu We Th Fr 08:00-10:00 fs-11; Mo Tu We Th 17:00-19:00 fs-9; Fr 15:00-17:00 fs-9; Sa Su 09:00-11:00 fs-7; Sa Su 17:00-19:00 fs-2')],
      ['2026-08-31', week('Mo Tu We Th Fr 08:00-10:00 fs-10; Mo Tu We Th 17:00-19:00 fs-9; Fr 15:00-17:00 fs-9; Sa Su 09:00-11:00 fs-7; Sa Su 17:00-19:00 fs-1')]],
    marks: [['2026-01-29', '21:10', 'fs-9', 'preferred', 'Settles her at dusk better than we can.'], ['2026-04-13', '20:00', 'fs-8', 'do_not_send', 'Mixed up the dishes and raised her voice.']],
    voice: as(MOM, 'Mom', 'my sister'), voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {kin: 'me'}, 'fm-4': {who: 'Grandma', kin: 'my mother'}},
    rates: rates(14, {add: 13, plan: 14, offer: 6, message: 1.8}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 1, add: 0, offer: 2},
    medications: [['Memantine', '10 mg', 'morning and evening', 'memory'], ['Quetiapine', '12.5 mg', '16:00', 'agitation'], ['Senna', '8.6 mg', 'bedtime', 'constipation']]
  },
  {
    slug: 'yazzie', account_id: 'porchlight-tanya', role: 'scheduler', relationship: 'granddaughter',
    owner: {person_id: 'person-tanya', name: 'Tanya Yazzie', email: mail('tanya.yazzie')},
    family: [['Leonard Yazzie', 'son', 'representative', FULL, '2025-01-29', mail('leonard.yazzie')], ['Marlene Begaye', 'daughter', 'scheduler', REQUESTS, '2025-02-03', mail('marlene.begaye', 'post')], ['Shawn Yazzie', 'grandson', 'scheduler', CALENDAR, '2025-07-08', mail('shawnyaz')],
      ['Alicia Begaye', 'granddaughter', 'scheduler', {...RECORDS, view_shift_notes: false}, '2026-04-11', mail('alicia.begaye')]],
    client: {person_id: 'person-bessie', name: 'Bessie Yazzie', address: 'Mile 6, Red Wash Road, Sierra Vista Wells', notes: 'Low vision from diabetes; say who you are when you come in. Speaks Navajo. Wood stove: check it is banked before leaving. Last two miles are dirt road.',
      email: null, phone: '', gender: 'Female', date_of_birth: '1945-08-16', marital_status: 'Widowed', religion: 'Traditional', nationality: 'United States - American', language: 'Navajo'},
    agency: COPPERLEAF, service: 'homemaking', payer: 'Copper State Long-Term Care System', reference: 'CSL-4398172', avoid: any(NO_CHURCH, /crossword|photo|newspaper|film|corner shop|block|end of the street|video call|library|mailbox|dominoes|card|neighbour|dishwasher|bus back|watched/),
    roster: ['cl-1', 'cl-3', 'cl-5', 'cl-7', 'cl-8'],
    authorizations: periods([['2025-01-28', '10:30', 10], ['2025-08-20', '09:00', 10], ['2026-05-13', '10:45', 12]]),
    patterns: [['2024-12-30', week('Mo We Fr 09:30-11:30 cl-1; Tu Th 09:30-11:30 cl-1 personal')], ['2026-02-02', week('Mo We Fr 09:30-11:30 cl-1; Tu Th 09:30-11:30 cl-3 transport')], ['2026-08-31', week('Mo We Fr 09:30-11:30 cl-7; Tu Th 09:30-11:30 cl-3 transport')]],
    marks: [['2025-02-14', '18:40', 'cl-1', 'preferred', 'Grandma can speak Navajo with her.'], ['2025-09-03', '19:15', 'cl-5', 'do_not_send', 'Left without checking the stove.']],
    voice: as(MOM, 'Grandma', 'my aunt'), voices: {'fm-2': {who: 'Mom', kin: 'my sister'}, 'fm-3': {who: 'Mom', kin: 'my brother'}, 'fm-5': {kin: 'my mother'}},
    rates: rates(5, {dispute: 0}), documents: {receipts: 'half-yearly', holiday_letter: false}, photos: 3, closing: {plan: 1, add: 1, offer: 0},
    medications: [['Metformin', '1,000 mg', 'breakfast and dinner', 'diabetes'], ['Lisinopril', '20 mg', 'morning', 'blood pressure'], ['Artificial tears', '1 drop each eye', 'four times a day', 'dry eyes']]
  },
  {
    slug: 'oconnor', account_id: 'porchlight-frank', role: 'scheduler', relationship: 'husband',
    owner: {person_id: 'person-frank', name: 'Frank O\'Connor', email: mail('frank.oconnor')},
    family: [['Siobhan Doyle', 'daughter', 'representative', {...REQUESTS, view_attachments: true}, '2025-04-24', mail('siobhan.doyle', 'post')]],
    client: {person_id: 'person-maeve', name: 'Maeve O\'Connor', address: '26 Cottonwood Court, Hartsfield', notes: 'Rheumatoid arthritis; bad days after damp weather. Her husband cooks; she needs the heavy cleaning done. Afraid of big dogs.',
      email: 'maeve.oconnor@mail.example', phone: '+1-555-0110', gender: 'Female', date_of_birth: '1950-03-17', marital_status: 'Married', religion: 'Christianity - Catholic', nationality: 'Ireland - Irish', language: 'English'},
    agency: LANTERN, service: 'homemaking', payer: 'Hartsfield Area Agency on Aging', reference: 'HAAA-3308', shift_names: true,
    roster: ['lh-1', 'lh-4', 'lh-5', 'lh-8'],
    authorizations: periods([['2025-04-22', '11:00', 4], ['2025-10-22', '10:10', 4], ['2026-04-29', '09:20', 4]]),
    patterns: [['2024-12-30', week('We 13:00-17:00 lh-4')], ['2025-11-03', week('We 13:00-17:00 lh-1')], ['2026-09-28', week('We 13:00-17:00 lh-8')]],
    marks: [['2025-11-20', '20:25', 'lh-1', 'preferred', 'They get on like a house on fire.']],
    voice: as(MOM, 'Maeve', 'our daughter'), voices: {'fm-2': {who: 'Mam', kin: 'me'}},
    rates: rates(1.1, {change: 12, offer: 13, cancel: 16, shorten: 30, retime: 20, create: 26, dispute: 0, message: 4}), documents: {receipts: 'half-yearly'}, photos: 2, closing: {plan: 1, add: 0, offer: 0, extend: false},
    medications: [['Methotrexate', '15 mg', 'Sundays only', 'rheumatoid arthritis'], ['Folic acid', '1 mg', 'daily except Sunday', 'supplement'], ['Naproxen', '220 mg', 'as needed with food', 'pain']]
  },
  {
    slug: 'haddad', account_id: 'porchlight-nadine', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-nadine', name: 'Nadine Haddad', email: mail('nadine.haddad')},
    family: [['Elias Haddad', 'son', 'representative', FULL, '2025-03-26', mail('elias.haddad', 'post')], ['Rima Haddad', 'daughter-in-law', 'scheduler', REQUESTS, '2025-03-27', mail('rima.h')], ['Tony Haddad', 'son', 'scheduler', {...CALENDAR, view_staff_profile: true}, '2025-08-19', mail('tony.haddad')]],
    client: {person_id: 'person-samira', name: 'Samira Haddad', address: '903 Orchard Street, Hartsfield', notes: 'Heart failure; weigh her before breakfast and call if up 3 pounds in a day. Low salt. Arabic at home. Sleeps in a recliner.',
      email: null, phone: '+1-555-0112', gender: 'Female', date_of_birth: '1942-02-02', marital_status: 'Widowed', religion: 'Christianity - Maronite', nationality: 'Lebanon - Lebanese', language: 'Arabic'},
    agency: LANTERN, service: 'personal', payer: 'Meadowlark Medicare Advantage', reference: 'MMA-SB-40775', avoid: /drank plenty|drink more water|glass of water|drink water|salt|made the bed|slept badly/i,
    roster: ['lh-2', 'lh-4', 'lh-5', 'lh-6', 'lh-8'],
    authorizations: periods([['2025-03-25', '10:25', 21], ['2025-09-24', '09:45', 21], ['2026-06-24', '13:10', 24]]),
    patterns: [['2024-12-30', week('Mo Tu We Th 08:00-11:00 lh-2; Fr Sa Su 08:00-11:00 lh-6 meds')], ['2026-01-12', week('Mo Tu We Th 08:00-11:00 lh-2; Fr 08:00-11:00 lh-6 meds; Sa Su 08:00-11:00 lh-5')], ['2026-08-03', week('Mo Tu We Th 08:00-11:00 lh-8; Fr 08:00-11:00 lh-6 meds; Sa Su 08:00-11:00 lh-5')]],
    marks: [['2025-04-14', '19:50', 'lh-2', 'preferred', 'Mama trusts her completely.'], ['2025-12-30', '18:30', 'lh-4', 'do_not_send', 'Salted the soup.']],
    voice: as(MOM, 'Mama', 'my brother'), voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {who: 'Samira', kin: 'my husband'}, 'fm-4': {kin: 'my sister'}},
    rates: rates(7), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 0, add: 1, offer: 2},
    medications: [['Torsemide', '20 mg', 'morning', 'fluid (heart failure)'], ['Sacubitril-valsartan', '24/26 mg', 'morning and evening', 'heart failure'], ['Bisoprolol', '2.5 mg', 'morning', 'heart failure'], ['Potassium chloride', '10 mEq', 'breakfast', 'supplement']]
  },
  {
    slug: 'kim', account_id: 'porchlight-grace', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-grace', name: 'Grace Kim', email: mail('grace.kim')},
    family: [['Young-soo Kim', 'husband', 'scheduler', {...CALENDAR, view_timeline: true, view_shift_notes: true}, '2025-06-18', mail('youngsoo.kim')], ['Daniel Kim', 'son', 'representative', FULL, '2025-06-18', mail('daniel.kim', 'post')], ['Jenny Kim', 'daughter-in-law', 'scheduler', REQUESTS, '2026-01-20', mail('jenny.k')]],
    client: {person_id: 'person-soon-ja', name: 'Soon-ja Kim', address: '1450 Alameda Vista, Apt 3, Port Serrano', notes: 'Stroke in May 2025. Understands but finds words hard: give her time, use the picture card. Right arm weak. Soft foods, no thin liquids.',
      email: null, phone: '', gender: 'Female', date_of_birth: '1943-09-27', marital_status: 'Married', religion: 'Christianity - Presbyterian', nationality: 'South Korea - South Korean', language: 'Korean'},
    agency: JUNIPER, service: 'personal', payer: 'Port Serrano In-Home Supportive Services', reference: 'PS-IHSS-118260', avoid: /told me|talk|chatty|crossword|sang|glass of water|drink water|drank|drink more water|toast|crackers|phone the family|first job|knew all|asked|named everyone|choir|says|said/i,
    roster: ['jv-1', 'jv-3', 'jv-4', 'jv-5', 'jv-7', 'jv-8'],
    authorizations: periods([['2025-06-17', '14:05', 42], ['2025-12-03', '10:30', 42], ['2026-08-26', '09:10', 35]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 09:00-15:00 jv-1; Sa Su 09:00-15:00 jv-4 mobility')], ['2026-02-16', week('Mo Tu We Th 09:00-15:00 jv-1; Fr 09:00-15:00 jv-7 meals; Sa Su 09:00-15:00 jv-4 mobility')], ['2026-09-07', week('Mo Tu We Th 09:00-15:00 jv-1; Fr 09:00-15:00 jv-7 meals; Sa 09:00-14:00 jv-4 mobility')]],
    marks: [['2025-07-06', '20:20', 'jv-1', 'preferred', 'Umma tries to talk more with her.'], ['2026-02-04', '19:05', 'jv-8', 'do_not_send', 'Finished her sentences for her.']],
    voice: as(MOM, 'Umma', 'my brother'), voices: {'fm-2': {who: 'my wife', kin: 'our son'}, 'fm-3': {kin: 'my sister'}, 'fm-4': {who: 'my mother-in-law', kin: 'my sister-in-law'}},
    rates: rates(7, {add: 16, plan: 18, message: 2.2}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 2, add: 1, offer: 1, extend: false},
    medications: [['Clopidogrel', '75 mg', 'morning', 'stroke prevention'], ['Rosuvastatin', '20 mg', 'evening', 'cholesterol'], ['Escitalopram', '10 mg', 'morning', 'mood']]
  },
  {
    slug: 'russo', account_id: 'porchlight-angela', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-angela', name: 'Angela Russo', email: mail('angela.russo')},
    family: [['Donna Russo-Klein', 'daughter', 'representative', FULL, '2025-02-25', mail('donna.klein', 'post')], ['Maria Russo', 'daughter', 'scheduler', REQUESTS, '2025-02-25', mail('maria.russo')], ['Anthony Klein', 'grandson', 'scheduler', CALENDAR, '2025-12-19', mail('tonyklein')]],
    client: {person_id: 'person-carmela', name: 'Carmela Russo', address: '214 Breakwater Avenue, Marlow Point', notes: 'Frail, two falls in 2024; never leave her alone in the bath. Her three daughters take the other days. Loves to cook: let her sit and give orders.',
      email: null, phone: '+1-555-0113', gender: 'Female', date_of_birth: '1936-04-09', marital_status: 'Widowed', religion: 'Christianity - Catholic', nationality: 'Italy - Italian', language: 'Italian'},
    agency: TIDEWATER, service: 'personal', payer: 'Coastal Providence Long-Term Care', reference: 'CPL-20-66817', avoid: /without help|lunch or|quick shower/,
    roster: ['tr-1', 'tr-2', 'tr-5', 'tr-7', 'tr-8'],
    authorizations: periods([['2025-02-24', '13:25', 24], ['2025-09-10', '10:50', 24], ['2026-05-27', '09:15', 24]]),
    patterns: [['2024-12-30', week('Mo We Fr 08:00-16:00 tr-7')], ['2025-10-06', week('Mo We 08:00-16:00 tr-7; Fr 08:00-16:00 tr-2')], ['2026-07-20', week('Mo 08:00-16:00 tr-7; We Fr 08:00-16:00 tr-1')]],
    marks: [['2025-03-18', '18:55', 'tr-7', 'preferred', 'Mamma argues with her about sauce and loves it.'], ['2026-03-30', '20:40', 'tr-8', 'do_not_send', 'Mamma does not want a man for the bath.']],
    voice: as(MOM, 'Mamma', 'my sister'), voices: {'fm-4': {who: 'Nonna', kin: 'my mother'}},
    rates: rates(3.3), documents: {receipts: 'half-yearly'}, photos: 4, closing: {plan: 0, add: 2, offer: 1},
    medications: [['Alendronate', '70 mg', 'Sunday morning, sitting upright', 'osteoporosis'], ['Furosemide', '20 mg', 'morning', 'swelling'], ['Acetaminophen', '500 mg', 'as needed, at most 4 a day', 'back pain']]
  },
  {
    slug: 'jackson', account_id: 'porchlight-yolanda', role: 'representative', relationship: 'mother',
    owner: {person_id: 'person-yolanda', name: 'Yolanda Jackson', email: mail('yolanda.jackson')},
    family: [['Marcus Jackson', 'brother', 'scheduler', REQUESTS, '2025-06-25', mail('marcus.jackson', 'post')], ['Brianna Cole', 'partner', 'scheduler', {...RECORDS, allow_shift_requests: true}, '2025-06-26', mail('bri.cole')]],
    client: {person_id: 'person-andre', name: 'Andre Jackson', address: '1206 Union Court, Apt 1A, Eastwick', notes: 'Spinal cord injury (C6) from a car crash in 2024. Power wheelchair, slide board transfers. Check his skin at every visit. He directs his own care: ask him first.',
      email: 'andre.jackson@mail.example', phone: '+1-555-0114', gender: 'Male', date_of_birth: '1988-11-30', marital_status: 'Single', religion: 'Christianity - Baptist', nationality: 'United States - American', language: 'English'},
    agency: FENNIMORE, service: 'personal', payer: 'Eastwick Community Living Waiver', reference: 'ECL-550218', avoid: any(NO_WALK, YOUNG, /nap|day center|guests|in with a friend|birds|moving|grumpy|knee|tub|feeder/),
    roster: ['fs-1', 'fs-3', 'fs-5', 'fs-6', 'fs-8', 'fs-13'],
    authorizations: periods([['2025-06-24', '11:15', 30], ['2026-01-14', '10:00', 30], ['2026-09-16', '12:30', 32]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 07:30-09:30 fs-3; Mo Tu We Th Fr 15:30-19:30 fs-6 mobility')], ['2026-02-02', week('Mo Tu We Th Fr 07:30-09:30 fs-3; Mo We Fr 15:30-19:30 fs-6 mobility; Tu Th 15:30-19:30 fs-1 meals')], ['2026-09-14', week('Mo Tu We Th Fr 07:30-09:30 fs-13; Mo We Fr 15:30-19:30 fs-6 mobility; Tu Th 15:30-19:30 fs-1 meals')]],
    marks: [['2025-07-22', '21:20', 'fs-3', 'preferred', 'Andre asked for him.'], ['2026-01-21', '19:55', 'fs-5', 'do_not_send', 'Spoke to me and not to him.']],
    voice: as(DAD, 'Andre', 'his brother'), voices: {'fm-2': {kin: 'our mother'}, 'fm-3': {kin: 'his mother'}},
    rates: rates(10, {message: 2.5}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 1, add: 1, offer: 0, extend: false},
    medications: [['Oxybutynin', '5 mg', 'morning and evening', 'bladder'], ['Baclofen', '20 mg', 'four times a day', 'spasms'], ['Gabapentin', '300 mg', 'three times a day', 'nerve pain'], ['Senna', '17.2 mg', 'evening', 'bowel program']]
  },
  {
    slug: 'fischer', account_id: 'porchlight-harold', role: 'representative', relationship: 'husband',
    owner: {person_id: 'person-harold', name: 'Harold Fischer', email: mail('harold.fischer')},
    family: [['Beth Fischer', 'daughter', 'representative', {...FULL, cancel_services: false}, '2025-10-02', mail('beth.fischer', 'post')], ['Tom Fischer', 'son', 'scheduler', CALENDAR, '2025-10-02', mail('tomfischer')]],
    client: {person_id: 'person-joan', name: 'Joan Fischer', address: '3320 Elk Meadow Road, Fort Talbot', notes: 'Chemotherapy every third Thursday; wash hands on arrival and stay away if you have a cold. Little appetite: small plates. Retired nurse, will check your work.',
      email: 'joan.fischer@mail.example', phone: '+1-555-0115', gender: 'Female', date_of_birth: '1956-01-26', marital_status: 'Married', religion: 'Christianity - Methodist', nationality: 'United States - American', language: 'English'},
    agency: RIDGEMONT, service: 'homemaking', payer: 'High Plains Retired Nurses Trust', reference: 'HPRN-1187', avoid: any(YOUNG, /good appetite|seconds|nearly all|friend|funeral|guests/),
    roster: ['rm-1', 'rm-3', 'rm-4', 'rm-5', 'rm-6'],
    authorizations: periods([['2025-10-01', '10:40', 16], ['2026-03-04', '09:55', 20], ['2026-08-19', '14:10', 12]]),
    patterns: [['2024-12-30', week('Mo Tu We Fr 11:00-15:00 rm-4')], ['2026-03-23', week('Mo Tu We Fr 11:00-15:00 rm-4; Sa 11:00-15:00 rm-1 personal')], ['2026-09-07', week('Mo We 11:00-15:00 rm-6; Fr 11:00-15:00 rm-1 personal')]],
    marks: [['2025-10-27', '18:15', 'rm-4', 'preferred', 'Joan enjoys the puzzles with her.'], ['2026-02-11', '12:05', 'rm-5', 'do_not_send', 'Came with a cough in a chemo week.']],
    voice: as(MOM, 'Joan', 'our daughter'), voices: {'fm-2': {who: 'Mom', kin: 'my brother'}},
    rates: rates(4, {add: 10, plan: 12}), documents: {receipts: 'quarterly'}, photos: 3, closing: {plan: 1, add: 0, offer: 1},
    medications: [['Ondansetron', '8 mg', 'every 8 hours as needed', 'nausea'], ['Dexamethasone', '4 mg', 'two days after each treatment', 'chemotherapy'], ['Pantoprazole', '40 mg', 'before breakfast', 'stomach protection']]
  },
  {
    slug: 'delacruz', account_id: 'porchlight-marites', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-marites', name: 'Marites Dela Cruz', email: mail('marites.delacruz')},
    family: [['Jun Dela Cruz', 'son', 'scheduler', REQUESTS, '2025-01-14', mail('jun.delacruz')], ['Ligaya Dela Cruz', 'daughter', 'representative', FULL, '2025-01-15', mail('ligaya.dc', 'post')], ['Ernesto Dela Cruz', 'husband', 'scheduler', {...RECORDS, view_notifications: false}, '2025-01-21', mail('ernesto.dc45')],
      ['Camille Santos', 'granddaughter', 'scheduler', CALENDAR, '2025-09-30', mail('camille.santos')]],
    client: {person_id: 'person-rosario', name: 'Rosario Dela Cruz', address: '59 Mariner Street, Port Serrano', notes: 'Kidney disease, stage 4; follow the renal diet sheet on the fridge. Gout in the left foot. Tagalog and English. Husband is home but cannot lift her.',
      email: null, phone: '+1-555-0116', gender: 'Female', date_of_birth: '1948-10-07', marital_status: 'Married', religion: 'Christianity - Catholic', nationality: 'Philippines - Filipino', language: 'Tagalog'},
    agency: JUNIPER, service: 'personal', payer: 'Port Serrano In-Home Supportive Services', reference: 'PS-IHSS-109934', avoid: /banana|drank plenty|drink more water|glass of water|drink water/i,
    roster: ['jv-2', 'jv-3', 'jv-5', 'jv-6', 'jv-8'],
    authorizations: periods([['2025-01-13', '09:35', 30], ['2025-07-23', '11:05', 30], ['2026-06-03', '10:20', 30]]),
    patterns: [['2024-12-30', week('Mo We Fr 10:00-16:00 jv-2; Tu Th 10:00-16:00 jv-3 meals')], ['2025-09-08', week('Mo We Fr 10:00-16:00 jv-2; Tu Th 10:00-16:00 jv-6')], ['2026-09-14', week('Mo We 10:00-16:00 jv-2; Fr 10:00-16:00 jv-5 respite; Tu Th 10:00-16:00 jv-6')]],
    marks: [['2025-02-08', '19:25', 'jv-2', 'preferred', 'Nanay calls her anak now.'], ['2026-04-07', '20:50', 'jv-8', 'do_not_send', 'Gave her a banana; it is on the do-not-eat list.']],
    voice: as(MOM, 'Nanay', 'my brother'), voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {kin: 'my sister'}, 'fm-4': {who: 'my wife', kin: 'our son'}},
    rates: rates(5, {message: 2}), documents: {receipts: 'half-yearly'}, photos: 3, closing: {plan: 1, add: 1, offer: 1},
    medications: [['Allopurinol', '100 mg', 'morning', 'gout'], ['Nifedipine', '30 mg', 'morning', 'blood pressure'], ['Calcium acetate', '667 mg', 'with meals', 'phosphate'], ['Ferrous sulfate', '325 mg', 'every other day', 'iron']]
  },
  {
    slug: 'novak', account_id: 'porchlight-linda', role: 'scheduler', relationship: 'niece',
    owner: {person_id: 'person-linda', name: 'Linda Novak', email: mail('linda.novak')},
    family: [['Stephen Novak', 'nephew', 'representative', {...RECORDS, allow_editing_shifts: true}, '2025-02-12', mail('steve.novak', 'post')]],
    client: {person_id: 'person-helen', name: 'Helen Novak', address: '18 Sagebrush Terrace, Fort Talbot', notes: 'Army nurse veteran. Blind in both eyes and hard of hearing; touch her arm when you arrive. Everything goes back exactly where it was. Lives alone.',
      email: null, phone: '+1-555-0117', gender: 'Female', date_of_birth: '1939-12-12', marital_status: 'Single', religion: 'Christianity - Catholic', nationality: 'United States - American', language: 'English'},
    agency: RIDGEMONT, service: 'meds', payer: 'Veterans Home Aide Benefit', reference: 'VHA-2025-10427', avoid: any(/crossword|photo|watched|film|card|picked out|mail and read|video call|newspaper|dominoes|grandchild|library|sketch|lights on|helper|read|looked/),
    roster: ['rm-1', 'rm-3', 'rm-4', 'rm-6', 'rm-7'],
    authorizations: periods([['2025-02-11', '10:00', 14], ['2025-10-08', '09:25', 14], ['2026-07-08', '11:35', 16]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 08:30-10:30 rm-6; Sa Su 09:00-11:00 rm-7 personal')], ['2026-04-06', week('Mo We Fr 08:30-10:30 rm-6; Tu Th 08:30-10:30 rm-3; Sa Su 09:00-11:00 rm-7 personal')]],
    marks: [['2025-03-05', '20:35', 'rm-7', 'preferred', 'Puts everything back where it belongs.'], ['2025-11-17', '19:40', 'rm-1', 'do_not_send', 'Moved the furniture to vacuum and left it.']],
    voice: as(MOM, 'Aunt Helen', 'my brother'), voices: {'fm-2': {kin: 'my sister'}},
    rates: rates(7, {dispute: 0, plan: 12, message: 3}), documents: {receipts: 'half-yearly'}, photos: 1, closing: {plan: 0, add: 1, offer: 1, extend: false},
    medications: [['Latanoprost', '1 drop each eye', 'bedtime', 'eye pressure'], ['Donepezil', '5 mg', 'bedtime', 'memory'], ['Amlodipine', '2.5 mg', 'morning', 'blood pressure']]
  },
  {
    slug: 'laurent', account_id: 'porchlight-eric', role: 'representative', relationship: 'husband',
    owner: {person_id: 'person-eric', name: 'Eric Laurent', email: mail('eric.laurent')},
    family: [['Chantal Laurent', 'mother', 'scheduler', REQUESTS, '2025-09-17', mail('chantal.laurent', 'post')], ['Sophie Laurent', 'sister', 'scheduler', {...CALENDAR, view_timeline: true}, '2025-10-21', mail('sophie.l')]],
    client: {person_id: 'person-simone', name: 'Simone Laurent', address: '41 Foundry Lane, Eastwick', notes: 'Brain injury after a fall from a ladder in 2025. Tires fast and forgets steps: one instruction at a time, use the whiteboard. Loud noise hurts. Two school-age children come home at 15:30.',
      email: 'simone.laurent@mail.example', phone: '+1-555-0118', gender: 'Female', date_of_birth: '1979-06-06', marital_status: 'Married', religion: 'None', nationality: 'Canada - Canadian', language: 'French'},
    agency: FENNIMORE, service: 'memory', payer: 'Ironworks Casualty Insurance', reference: 'ICI-WC-25-3391', avoid: any(NO_CHURCH, /grandchild|first job|old film|senior centre|hearing aid|hearing test|day center|walker|radio/),
    roster: ['fs-2', 'fs-3', 'fs-4', 'fs-5', 'fs-7'],
    authorizations: periods([['2025-09-16', '13:45', 40], ['2026-02-25', '10:10', 40], ['2026-08-05', '09:50', 30]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 08:00-16:00 fs-5')], ['2026-03-16', week('Mo Tu We 08:00-16:00 fs-5; Th Fr 08:00-16:00 fs-3 personal')], ['2026-08-24', week('Mo Tu We 09:00-15:00 fs-5; Th Fr 09:00-15:00 fs-3 personal')]],
    marks: [['2025-10-10', '21:30', 'fs-5', 'preferred', 'Calm and quiet, just what she needs.'], ['2026-05-18', '20:05', 'fs-2', 'do_not_send', 'Too many questions at once.']],
    voice: as(MOM, 'Simone', 'her mother'), voices: {'fm-2': {kin: 'me'}, 'fm-3': {kin: 'our mother'}},
    rates: rates(5, {add: 10, plan: 12, message: 2.2}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 1, add: 1, offer: 0},
    medications: [['Topiramate', '50 mg', 'morning and evening', 'headaches'], ['Amantadine', '100 mg', 'morning and noon', 'attention'], ['Melatonin', '5 mg', 'bedtime', 'sleep']]
  },
  {
    slug: 'sandoval', account_id: 'porchlight-ricardo', role: 'representative', relationship: 'son',
    owner: {person_id: 'person-ricardo', name: 'Ricardo Sandoval', email: mail('ricardo.sandoval')},
    family: [['Patricia Sandoval', 'daughter-in-law', 'scheduler', REQUESTS, '2025-08-14', mail('patty.sandoval')], ['Monica Lujan', 'daughter', 'representative', FULL, '2025-08-14', mail('monica.lujan', 'post')], ['Gabriel Lujan', 'grandson', 'scheduler', {...RECORDS, view_attachments: true}, '2026-06-09', mail('gabe.lujan')]],
    client: {person_id: 'person-lupe', name: 'Lupe Sandoval', address: '2705 Camino Alto, Sierra Vista Wells', notes: 'Vascular dementia; wanders, so keep the gate latched. Spanish only now. Was a seamstress: a basket of cloth keeps her busy. Lives with her son\'s family.',
      email: null, phone: '', gender: 'Female', date_of_birth: '1944-12-12', marital_status: 'Widowed', religion: 'Christianity - Catholic', nationality: 'United States - American', language: 'Spanish'},
    agency: COPPERLEAF, service: 'memory', payer: 'Desert Mesa Private Trust', reference: 'DMPT-0062', avoid: /crossword|knew all|named everyone|mailbox|pay the bills|library|going out with a friend|hearing test/,
    roster: ['cl-2', 'cl-4', 'cl-6', 'cl-8', 'cl-10', 'cl-11'],
    authorizations: periods([['2025-08-13', '10:55', 35], ['2026-01-28', '09:20', 35], ['2026-09-23', '11:10', 35]]),
    patterns: [['2024-12-30', week('Mo Tu We Th Fr 09:00-14:00 cl-8; Sa Su 10:00-15:00 cl-2')], ['2026-03-02', week('Mo Tu We 09:00-14:00 cl-8; Th Fr 09:00-14:00 cl-10 personal; Sa Su 10:00-15:00 cl-2')],
      ['2026-05-18', week('Mo Tu We 09:00-14:00 cl-8; Th Fr 09:00-14:00 cl-4 personal; Sa Su 10:00-15:00 cl-2')], ['2026-07-27', week('Mo Tu We 09:00-14:00 cl-10; Th Fr 09:00-14:00 cl-4 personal; Sa Su 10:00-15:00 cl-11')]],
    marks: [['2025-09-05', '20:55', 'cl-8', 'preferred', 'Sews with her for hours.'], ['2026-02-20', '18:35', 'cl-6', 'do_not_send', 'Left the gate open.']],
    voice: as(MOM, 'Mamá', 'my sister'), voices: {'fm-2': {who: 'my mother-in-law', kin: 'my sister-in-law'}, 'fm-3': {kin: 'my brother'}, 'fm-4': {who: 'Abuela', kin: 'my mother'}},
    rates: rates(7, {add: 10, plan: 12}), documents: {receipts: 'quarterly'}, photos: 2, closing: {plan: 0, add: 1, offer: 1},
    medications: [['Aspirin', '81 mg', 'morning', 'stroke prevention'], ['Lisinopril', '10 mg', 'morning', 'blood pressure'], ['Trazodone', '25 mg', 'bedtime', 'sleep']]
  },
  {
    slug: 'whitaker', account_id: 'porchlight-colleen', role: 'scheduler', relationship: 'granddaughter',
    owner: {person_id: 'person-colleen', name: 'Colleen Whitaker', email: mail('colleen.whitaker')},
    family: [['Bill Whitaker', 'son', 'representative', FULL, '2025-03-19', mail('bill.whitaker')], ['Scott Whitaker', 'grandson', 'scheduler', CALENDAR, '2025-05-06', mail('scottwhit', 'post')]],
    client: {person_id: 'person-dorothy', name: 'Dorothy Whitaker', address: '5 Lighthouse Road, Pelican Bay', notes: 'Sharp as a tack in her nineties. Needs someone for the shopping and for company on Sundays. Swam every morning until she was 90. Uses a walker outside.',
      email: 'dot.whitaker@mail.example', phone: '+1-555-0120', gender: 'Female', date_of_birth: '1932-02-29', marital_status: 'Widowed', religion: 'None', nationality: 'United States - American', language: 'English'},
    agency: SALTGRASS, service: 'companion', payer: 'Pelican Bay Retired Teachers Plan', reference: 'PBRT-5520', avoid: any(NO_CHURCH, /what day|confused|first job again|started using a walker/),
    roster: ['sg-3', 'sg-4', 'sg-5', 'sg-7'],
    authorizations: periods([['2025-03-18', '12:20', 6], ['2025-11-12', '10:35', 6], ['2026-07-29', '09:05', 6]]),
    patterns: [['2024-12-30', week('We 13:00-16:00 sg-7 transport; Su 13:00-16:00 sg-4')], ['2026-02-02', week('We 13:00-16:00 sg-3 transport; Su 13:00-16:00 sg-4')], ['2026-08-24', week('We 13:00-16:00 sg-3 transport; Su 13:00-16:00 sg-5')]],
    marks: [['2025-05-11', '19:35', 'sg-4', 'preferred', 'Gran says she is the only one who laughs at her jokes.'], ['2026-01-25', '20:30', 'sg-7', 'do_not_send', 'Drives too fast for her.']],
    voice: as(MOM, 'Gran', 'my father'), voices: {'fm-2': {who: 'Mother', kin: 'my daughter'}},
    rates: rates(2, {dispute: 0, message: 3.5}), documents: {receipts: 'half-yearly', holiday_letter: false}, photos: 4, closing: {plan: 1, add: 0, offer: 0, extend: false},
    medications: [['Amlodipine', '2.5 mg', 'morning', 'blood pressure'], ['Vitamin B12', '500 mcg', 'morning', 'supplement']]
  },
  {
    slug: 'olsen', account_id: 'porchlight-marjorie', role: 'representative', relationship: 'mother',
    owner: {person_id: 'person-marjorie', name: 'Marjorie Olsen', email: mail('marjorie.olsen')},
    family: [['Glenn Olsen', 'father', 'scheduler', {...RECORDS, view_attachments: true}, '2025-05-14', mail('glenn.olsen')], ['Kristin Olsen', 'sister', 'scheduler', REQUESTS, '2025-05-15', mail('kristin.olsen', 'post')]],
    client: {person_id: 'person-timothy', name: 'Timothy Olsen', address: '612 Dune Street, Pelican Bay', notes: 'Down syndrome. Works mornings at the garden center. Learning to cook and take the bus on his own: let him do it, step in only if asked. His parents are in their seventies.',
      email: 'tim.olsen@mail.example', phone: '+1-555-0123', gender: 'Male', date_of_birth: '1990-03-21', marital_status: 'Single', religion: 'Christianity - Lutheran', nationality: 'United States - American', language: 'English'},
    agency: SALTGRASS, service: 'companion', payer: 'Pelican Bay Regional Center', reference: 'PBRC-D-7714', shift_names: true, avoid: any(YOUNG, /walker|grab rail|knee|nap|swollen|dizz|day center|napped|stiff|short of breath|bathing|getting out of the chair|stroke|slipped|physio|little energy|cough/),
    roster: ['sg-3', 'sg-4', 'sg-5', 'sg-6', 'sg-7'],
    authorizations: periods([['2025-05-13', '14:50', 12], ['2025-12-17', '10:25', 12], ['2026-08-12', '13:40', 14]]),
    patterns: [['2024-12-30', week('Tu Th 14:00-17:00 sg-4; We 14:00-17:00 sg-7 transport; Sa 10:00-13:00 sg-4')], ['2026-04-13', week('Tu Th 14:00-17:00 sg-3; We 14:00-17:00 sg-7 transport; Sa 10:00-13:00 sg-4')]],
    marks: [['2025-06-28', '18:10', 'sg-4', 'preferred', 'Tim beats her at bowling and loves it.'], ['2026-03-19', '20:20', 'sg-5', 'do_not_send', 'Did things for him instead of letting him try.']],
    called: 'Tim', voice: as(DAD, 'Tim', 'his sister'), voices: {'fm-3': {kin: 'me'}},
    rates: rates(4), documents: {receipts: 'quarterly'}, photos: 4, closing: {plan: 2, add: 0, offer: 1, extend: false},
    medications: [['Levothyroxine', '88 mcg', 'before breakfast', 'thyroid'], ['Cetirizine', '10 mg', 'evening in spring', 'hay fever']]
  }
];

// What the office warns about the day before (by the agency's climate), and the weekly times a client is not at home.
const WEATHER = new Map([[SALTGRASS, 'rain'], [JUNIPER, 'rain'], [COPPERLEAF, 'heat']]);
const AWAY = {washington: [[1, '10:35', '15:30'], [3, '10:35', '15:30'], [5, '10:35', '15:30']], mcallister: [1, 2, 3, 4, 5].map(d => [d, '10:30', '16:30']), olsen: [1, 2, 3, 4, 5].map(d => [d, '07:00', '13:00'])};
for (const h of HOUSEHOLDS_2) {
  h.weather = WEATHER.get(h.agency) || 'snow';
  if (AWAY[h.slug]) h.away = AWAY[h.slug];
  // A weekly schedule written to begin within thirty days of a new authorization begins with it, as the care plan says.
  for (const p of h.patterns.slice(1)) { const near = h.authorizations.slice(1).find(a => Math.abs(Date.parse(a[2]) - Date.parse(p[0])) <= 30 * 86400000); if (near) p[0] = near[2]; }
}

// Whoever has a weekly place for a service names it among their skills.
const SKILL = {personal: 'personal care', homemaking: 'light housekeeping', companion: 'companionship', meds: 'medication reminders', memory: 'memory care', respite: 'respite care', meals: 'meal preparation', mobility: 'mobility support', transport: 'errands'};
for (const h of HOUSEHOLDS_2) for (const [, slots] of h.patterns) for (const slot of slots) {
  const skills = CAREGIVERS_2[slot[3]][2], skill = SKILL[slot[4] || h.service];
  if (!skills.includes(skill)) skills.push(skill);
}

module.exports = {CAREGIVERS_2, HOUSEHOLDS_2};

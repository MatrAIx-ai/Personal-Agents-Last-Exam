'use strict';
// The hand-written outlines of the evaluation dataset: the first three agencies with their services and office staff,
// their caregivers, and the first ten households (the others: dataset-households-2.cjs). scripts/generate-dataset.cjs turns each outline into a two-year timeline.
// Everything is invented: people, agencies, payers, addresses (.example domains) and all texts.

// ---- Services -----------------------------------------------------------------------------------------------------
const SERVICES = {
  personal: {name: 'Personal Care', description: 'Help with bathing, dressing, grooming and moving safely around the home.',
    tasks: [{name: 'Assist with shower or bath', mandatory: true}, {name: 'Help with dressing and grooming', mandatory: true},
      {name: 'Make the bed and tidy the bedroom', mandatory: false}, {name: 'Prepare a light meal', mandatory: false}]},
  companion: {name: 'Companionship', description: 'Company and conversation, short walks, games and help getting to appointments.',
    tasks: [{name: 'Walk or outing if the weather allows', mandatory: false}, {name: 'Conversation, games or reading together', mandatory: true},
      {name: 'Remind to drink water', mandatory: true}]},
  homemaking: {name: 'Homemaking', description: 'Light housekeeping, laundry, a grocery list and meals for the day.',
    tasks: [{name: 'Laundry', mandatory: false}, {name: 'Tidy kitchen and living room', mandatory: true}, {name: 'Prepare lunch and leave dinner ready', mandatory: true}]},
  meds: {name: 'Medication Reminders', description: 'Reminders to take medication on time and a check of the weekly pill organizer.',
    tasks: [{name: 'Medication reminder', mandatory: true}, {name: 'Check the pill organizer', mandatory: true}, {name: 'Record blood pressure', mandatory: false}]},
  respite: {name: 'Respite Care', description: 'Longer visits so the family carer can take a break: supervision, a meal and an activity.',
    tasks: [{name: 'Supervision and company', mandatory: true}, {name: 'Prepare and serve a meal', mandatory: true}, {name: 'Shared activity', mandatory: false}]},
  memory: {name: 'Memory Care', description: 'A steady routine, gentle prompting and activities for clients living with dementia.',
    tasks: [{name: 'Follow the daily routine card', mandatory: true}, {name: 'Memory activity or music', mandatory: false},
      {name: 'Check doors and stove before leaving', mandatory: true}]},
  mobility: {name: 'Mobility Assistance', description: 'Safe transfers, positioning and exercises for clients who cannot move about alone.',
    tasks: [{name: 'Assist with transfers', mandatory: true}, {name: 'Check skin and change position', mandatory: true}, {name: 'Range-of-motion exercises', mandatory: false}]},
  meals: {name: 'Meal Preparation', description: 'Cooking to the client\'s diet, help at the table and a tidy kitchen.',
    tasks: [{name: 'Cook a meal to the diet sheet', mandatory: true}, {name: 'Write down what was eaten', mandatory: true}, {name: 'Wash up and wipe the counters', mandatory: false}]},
  transport: {name: 'Errands and Transportation', description: 'A ride and company to appointments and shops, and errands done for the client.',
    tasks: [{name: 'Drive to an appointment or errand', mandatory: false}, {name: 'Put the shopping away', mandatory: true}, {name: 'Keep the receipts for the family', mandatory: true}]}
};
const services = (...keys) => keys.map(k => SERVICES[k]);

// ---- Agencies -----------------------------------------------------------------------------------------------------
const HOLLOWBROOK = {name: 'Hollowbrook Home Companions', phone: '+1-555-0142', email: 'care-team@hollowbrook.example', time_zone: 'America/Chicago',
  notice_hours: 24, minimum_visit_minutes: 120, hourly_rate_cents: 3400, dispute_days: 7, check_in_early_minutes: 120,
  services: services('personal', 'companion', 'homemaking', 'meds'),
  staff: [{id: 'st-1', name: 'Dana Whitcombe', title: 'Care Coordinator'}, {id: 'st-2', name: 'Oluwaseun Brandvold', title: 'Scheduling Manager'},
    {id: 'st-3', name: 'Perpetua Halloran', title: 'Client Services'}]};
const THISTLEWICK = {name: 'Thistlewick Home Aides', phone: '+1-555-0177', email: 'family-desk@thistlewick.example', time_zone: 'America/Denver',
  notice_hours: 48, minimum_visit_minutes: 120, hourly_rate_cents: 3600, dispute_days: 10, check_in_early_minutes: 60,
  services: services('personal', 'respite', 'homemaking', 'meds'),
  staff: [{id: 'st-1', name: 'Joaquim Restrepo-Lund', title: 'Family Liaison'}, {id: 'st-2', name: 'Wren Castellane', title: 'Scheduler'}]};
const BRAMBLECOTE = {name: 'Bramblecote Care at Home', phone: '+1-555-0163', email: 'office@bramblecote.example', time_zone: 'America/Chicago',
  notice_hours: 36, minimum_visit_minutes: 120, hourly_rate_cents: 3100, dispute_days: 5, check_in_early_minutes: 90,
  services: services('personal', 'companion', 'memory', 'homemaking'),
  staff: [{id: 'st-1', name: 'Imogen Achebe-Ruiz', title: 'Care Manager'}, {id: 'st-2', name: 'Felix Ormsby', title: 'Office Coordinator'},
    {id: 'st-3', name: 'Saoirse Delahunt', title: 'Nurse Supervisor'}]};

// ---- Caregivers: [name, person_id, languages, skills, years with clients at home, something they enjoy] --------------
const CAREGIVERS = {
  'cg-1': ['Rosalind Achterberg', 'person-rosalind', ['English', 'Dutch'], ['personal care', 'meal preparation'], 11, 'baking bread on Sundays'],
  'cg-2': ['Teodoro Villalba', 'person-teodoro', ['English', 'Spanish'], ['mobility support', 'personal care'], 7, 'old Westerns and crossword puzzles'],
  'cg-3': ['Priya Venkatraman', 'person-priya', ['English', 'Tamil'], ['medication reminders', 'meal preparation'], 5, 'cooking South Indian food'],
  'cg-4': ['Marguerite Osei-Lambert', 'person-marguerite', ['English', 'French'], ['memory care', 'companionship'], 14, 'singing in a church choir'],
  'cg-5': ['Bertrand Kowalczyk', 'person-bertrand', ['English', 'Polish'], ['mobility support', 'transfers'], 9, 'fishing and woodwork'],
  'cg-6': ['Hana Morimoto', 'person-hana', ['English', 'Japanese'], ['companionship', 'light housekeeping'], 4, 'origami and long walks'],
  'cg-7': ['Ignatius Fairweather', 'person-ignatius', ['English'], ['personal care', 'overnight support'], 6, 'jazz records'],
  'cg-8': ['Lucia Ferreira-Dunn', 'person-lucia', ['English', 'Portuguese'], ['meal preparation', 'errands'], 8, 'gardening'],
  'cg-9': ['Samir Haddadin', 'person-samir', ['English', 'Arabic'], ['mobility support', 'companionship'], 3, 'backgammon and chess'],
  'cg-10': ['Tamsin Oduya-Pell', 'person-tamsin', ['English', 'Yoruba'], ['personal care', 'memory care'], 12, 'knitting and audiobooks'],
  'cg-11': ['Casimir Leblanc-Ferro', 'person-casimir', ['English', 'Italian'], ['transfers', 'errands'], 5, 'cycling'],
  'cg-12': ['Noor Halabi-Grant', 'person-noor', ['English', 'Arabic'], ['medication reminders', 'companionship'], 10, 'watercolour painting'],
  'cg-13': ['Ottilie Brannigan', 'person-ottilie', ['English', 'German'], ['personal care', 'light housekeeping'], 2, 'board games'],
  'cg-14': ['Kwabena Asante-Moore', 'person-kwabena', ['English', 'Twi'], ['mobility support', 'medication reminders'], 15, 'football on the radio'],
  'jr-1': ['Esperanza Delacroix-Moon', 'person-esperanza', ['English', 'Spanish'], ['personal care', 'meal preparation'], 13, 'tamales at Christmas'],
  'jr-2': ['Callum Whitethorn', 'person-callum', ['English'], ['mobility support', 'transfers'], 6, 'hiking in the foothills'],
  'jr-3': ['Ifeoma Strandberg', 'person-ifeoma', ['English', 'Igbo'], ['memory care', 'companionship'], 9, 'gospel music'],
  'jr-4': ['Bartholomew Nakashima', 'person-bartholomew', ['English', 'Japanese'], ['errands', 'light housekeeping'], 4, 'bonsai'],
  'jr-5': ['Lidia Varga-Ellis', 'person-lidia', ['English', 'Hungarian'], ['medication reminders', 'personal care'], 7, 'embroidery'],
  'jr-6': ['Thaddeus Mbeki-Hart', 'person-thaddeus', ['English', 'Xhosa'], ['mobility support', 'companionship'], 3, 'photography'],
  'jr-7': ['Rosamund Quillfeather', 'person-rosamund', ['English'], ['meal preparation', 'companionship'], 18, 'pie baking'],
  'jr-8': ['Anselmo Vidal-Kerr', 'person-anselmo', ['English', 'Spanish'], ['personal care', 'transfers'], 8, 'guitar'],
  'jr-9': ['Petra Holmgren-Diaz', 'person-petra', ['English', 'Swedish'], ['respite care', 'meal preparation'], 5, 'cross-country skiing'],
  'jr-10': ['Desmond Achterlonie', 'person-desmond', ['English'], ['personal care', 'mobility support'], 10, 'model trains'],
  'br-1': ['Saskia Moreau-Banda', 'person-saskia', ['English', 'French'], ['memory care', 'personal care'], 9, 'piano'],
  'br-2': ['Augustin Pelletier-Oyelaran', 'person-augustin', ['English', 'Yoruba'], ['transfers', 'mobility support'], 6, 'church choir'],
  'br-3': ['Magdalena Ostrowska-Reid', 'person-magdalena', ['English', 'Polish'], ['meal preparation', 'light housekeeping'], 12, 'pierogi and soups'],
  'br-4': ['Tobiah Lindgren-Okeke', 'person-tobiah', ['English'], ['companionship', 'errands'], 2, 'birdwatching'],
  'br-5': ['Yesenia Carrasco-Thorne', 'person-yesenia', ['English', 'Spanish'], ['personal care', 'medication reminders'], 7, 'salsa dancing'],
  'br-6': ['Fergus Abernethy', 'person-fergus', ['English', 'Scottish Gaelic'], ['memory care', 'companionship'], 16, 'telling long stories'],
  'br-7': ['Wanjiru Kamau-Ellison', 'person-wanjiru', ['English', 'Swahili'], ['personal care', 'transfers'], 4, 'gardening'],
  'br-8': ['Ilse Vandermeer', 'person-ilse', ['English', 'Dutch'], ['light housekeeping', 'companionship'], 8, 'jigsaw puzzles']
};
const fs = require('node:fs'), ABOUT_FILE = require('node:path').join(__dirname, 'household-texts/caregivers.json');
const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
// "About me" as caregivers write it on their profile; those of the second part have their own texts.
const ABOUT = fs.existsSync(ABOUT_FILE) ? JSON.parse(fs.readFileSync(ABOUT_FILE, 'utf8')) : {};
function about(id) {
  const [name, , languages, skills, years, enjoys] = CAREGIVERS[id];
  if (ABOUT[id]) return ABOUT[id];
  const first = name.split(' ')[0], spoken = languages.length > 1 ? ' I speak ' + languages.join(' and ') + '.' : '';
  const openings = ['I have looked after older adults in their own homes for ' + NUMBER_WORDS[years] + ' years.',
    'Home care has been my work for ' + NUMBER_WORDS[years] + (years === 1 ? ' year' : ' years') + ', mostly with clients who want to stay in their own house.',
    'Before joining the agency I worked in a care home; I have been visiting clients at home for ' + NUMBER_WORDS[years] + ' years now.'];
  return 'Hi, I am ' + first + '. ' + openings[id.length % 3] + ' I am most often asked to help with ' + skills.join(' and ') + '.' + spoken + ' Outside work I enjoy ' + enjoys + '.';
}

// ---- Access presets (ShiftCare's Family Portal Settings) ---------------------------------------------------------
// Starting points: most members below have one or two settings changed from their preset, as the agency set them.
const FULL = {view_timeline: true, view_shift_notes: true, view_attachments: true, view_staff_profile: true, view_client_profile: true, view_notifications: true,
  allow_shift_requests: true, allow_editing_shifts: true, cancel_services: true};
const RECORDS = {...FULL, view_attachments: false, allow_shift_requests: false, allow_editing_shifts: false, cancel_services: false};
const REQUESTS = {...FULL, view_attachments: false, view_client_profile: false, cancel_services: false};
const CALENDAR = {view_timeline: false, view_shift_notes: false, view_attachments: false, view_staff_profile: false, view_client_profile: false,
  view_notifications: true, allow_shift_requests: false, allow_editing_shifts: false, cancel_services: false};

// ---- Households ---------------------------------------------------------------------------------------------------
// authorizations: [issued date, issued time, from (Monday), weekly hours, until or null]; the first one is the seed's au-1.
// patterns: [first Monday, [[ISO weekday, from, to, caregiver, service key (default: the household's service)], ...]]
// marks: [date, time, caregiver, mark, note], made by the family with porchlight.caregiver.mark.
// owner: the account owner, signed in by default, with full access unless `access` says otherwise.
// family: the other members the agency invited: [name, relationship, role, access, invited date, email].
// voice: how the owner names the client, with the pronouns and a relative the client can stay with; voices: what is
// different for another member who writes to the agency (fm-2 is the first of `family`, fm-3 the second, and so on).
// rates: how often each kind of action is planned, as a mean number of weeks between two of them.
// documents.receipts: how often the agency issues a private-pay receipt; medications: [name, dose, when, what for], for the
// medication list the agency shares.
// documents.holiday_letter: false when the agency's holiday letter does not go to this household. photos: how many photos
// of datasets/photos/ this household's care notes carry (okafor, the first, has every tenth). closing: how many care plan
// requests, extra-visit requests and substitute offers are still open at the clock, and whether an extension request is
// (one of each by default). The first authorization's issue time is when the household joined the portal.
// shift_names: true when the agency names its shifts ("Morning companionship"); the others leave ShiftCare's optional Shift
// Name empty. other_address: a relative's home, where the family sometimes asks a service to be, for some of its extra visits.
// client.email and client.phone: null and '' when the agency has none on file.
// trial (okafor only): what the family did in the reference product's trial account, filled in with this household's
// state for the layout comparison (evidence/layout/), where the draws did something else. add_caregiver: false, the
// closing extra-visit request names no caregiver; add_description and extend_note: the texts of the closing extra-visit
// and extension requests, in place of the drawn ones; adds: [request date, time, member, visit date, from, to, service,
// description, decision date, time, decision, reason]; message: [date, time of the drawn family message, member, text].
// None of them draws, so the rest of the household is as the draws make it.
const HOUSEHOLDS = [
  {
    slug: 'okafor', account_id: 'porchlight-adaeze', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-adaeze', name: 'Adaeze Okafor-Lindgren', email: 'adaeze.ol@mail.example'},
    family: [['Chidi Okafor', 'son', 'scheduler', {...RECORDS, view_client_profile: false}, '2025-01-09', 'chidi.okafor@mail.example'], ['Ngozi Lindgren', 'granddaughter', 'scheduler', {...CALENDAR, view_staff_profile: true}, '2025-09-02', 'ngozi.l@mail.example']],
    client: {person_id: 'person-ezekiel', name: 'Ezekiel Okafor', address: '212 Thimbleberry Walk, Cedar Hollow', notes: 'Retired schoolteacher. Uses a cane indoors. Likes his tea before 10:00. Key with the neighbour at 214.',
      email: null, phone: '', gender: 'Male', date_of_birth: '1939-04-17', marital_status: 'Widowed', religion: 'Christianity - Anglican', nationality: 'Nigeria - Nigerian', language: 'English'},
    agency: HOLLOWBROOK, service: 'personal', payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-27731',
    roster: ['cg-1', 'cg-3', 'cg-4', 'cg-6', 'cg-7', 'cg-8', 'cg-10', 'cg-11', 'cg-12'],
    authorizations: [['2025-01-01', '00:00', '2024-12-30', 16, null], ['2025-06-18', '10:00', '2025-06-30', 18, null], ['2025-12-17', '11:00', '2026-01-05', 15, null],
      ['2026-06-17', '10:30', '2026-06-29', 18, null], ['2026-12-09', '09:00', '2027-01-04', 20, null]],
    patterns: [
      ['2024-12-30', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-3', 'homemaking'], [3, '09:00', '12:00', 'cg-1'], [5, '09:00', '12:00', 'cg-4', 'companion'], [6, '10:00', '13:00', 'cg-6', 'companion']]],
      ['2025-07-07', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-3', 'homemaking'], [3, '09:00', '12:00', 'cg-1'], [4, '09:00', '11:30', 'cg-10', 'meds'], [5, '09:00', '12:00', 'cg-4', 'companion'], [6, '10:00', '13:00', 'cg-6', 'companion']]],
      ['2026-02-02', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-12', 'homemaking'], [3, '09:00', '12:00', 'cg-1'], [5, '09:00', '12:00', 'cg-4', 'companion'], [6, '10:00', '13:00', 'cg-6', 'companion']]],
      ['2026-07-06', [[1, '09:00', '12:00', 'cg-10'], [2, '14:00', '17:00', 'cg-12', 'homemaking'], [3, '09:00', '12:00', 'cg-10'], [4, '09:00', '12:00', 'cg-11', 'meds'], [5, '09:00', '12:00', 'cg-4', 'companion'], [6, '10:00', '13:00', 'cg-6', 'companion']]]
    ],
    marks: [['2025-01-14', '19:30', 'cg-1', 'preferred', 'Dad trusts her and she knows his routine.'], ['2025-08-21', '20:10', 'cg-7', 'do_not_send', 'Dad found him curt; please not again.'],
      ['2026-03-04', '18:45', 'cg-4', 'preferred', 'Patient with Dad on bad days.'], ['2026-06-30', '21:00', 'cg-1', 'none', 'Rosalind moved to another route.'],
      ['2026-09-12', '10:15', 'cg-8', 'do_not_send', 'Forgot the medication reminder twice.']],
    voice: {who: 'Dad', he: 'he', him: 'him', his: 'his', kin: 'my brother'},
    rates: {change: 6, add: 12, plan: 16, offer: 8, cancel: 6, shorten: 10, retime: 13, create: 26, dispute: 0.35, message: 2.5, agency_message: 8},
    documents: {receipts: 'quarterly'},
    medications: [['Amlodipine', '5 mg', 'morning', 'blood pressure'], ['Atorvastatin', '20 mg', 'evening', 'cholesterol'], ['Vitamin D3', '1,000 IU', 'morning', 'supplement'], ['Acetaminophen', '500 mg', 'as needed, at most 3 a day', 'knee pain']],
    trial: {add_caregiver: false, add_description: 'Extra visit so I can go to a work trip.', extend_note: 'Help with the weekly shopping after the visit.',
      adds: [['2026-12-24', '09:10', 'fm-1', '2027-01-07', '14:00', '16:00', 'Companionship', 'Extra visit please, we have guests.', '2026-12-24', '14:20', 'declined', 'No caregiver is free at that time.']],
      message: ['2026-12-13', '19:58', 'fm-1', 'The lockbox code changes on Thursday. I will call the office with the new one.']}
  },
  {
    slug: 'brandt', account_id: 'porchlight-tobias', role: 'scheduler', relationship: 'son',
    owner: {person_id: 'person-tobias', name: 'Tobias Brandt-Achebe', email: 'tobias.ba@mail.example', access: REQUESTS},
    family: [['Liesel Brandt-Novak', 'daughter', 'representative', FULL, '2025-01-03', 'liesel.bn@mail.example']],
    client: {person_id: 'person-hildegard', name: 'Hildegard Brandt', address: '5 Millpond Row, Apt 12, Cedar Hollow', notes: 'Hard of hearing; knock loudly. Early-stage memory loss. Her daughter holds the representative account.',
      email: null, phone: '+1-555-0121', gender: 'Female', date_of_birth: '1936-11-02', marital_status: 'Widowed', religion: 'Christianity - Lutheran', nationality: 'Germany - German', language: 'German'},
    agency: HOLLOWBROOK, service: 'companion', payer: 'Quillmere Care Benefit Plan', reference: 'QCB-61842-C',
    roster: ['cg-2', 'cg-3', 'cg-5', 'cg-6', 'cg-8', 'cg-9', 'cg-10', 'cg-11'],
    authorizations: [['2025-01-02', '13:40', '2024-12-30', 16, null], ['2025-08-13', '09:30', '2025-08-25', 18, null], ['2026-02-18', '14:00', '2026-03-02', 18, '2026-08-30'],
      ['2026-08-26', '11:15', '2026-08-31', 20, null]],
    patterns: [
      ['2024-12-30', [[1, '08:00', '11:30', 'cg-2', 'personal'], [3, '08:00', '11:30', 'cg-2', 'personal'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8', 'homemaking']]],
      ['2025-07-07', [[1, '08:00', '11:30', 'cg-2', 'personal'], [2, '13:00', '15:00', 'cg-3', 'meds'], [3, '08:00', '11:30', 'cg-2', 'personal'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8', 'homemaking']]],
      ['2026-07-06', [[1, '08:00', '11:30', 'cg-2', 'personal'], [2, '13:00', '15:00', 'cg-3', 'meds'], [3, '08:00', '11:30', 'cg-11', 'personal'], [4, '13:00', '15:00', 'cg-3', 'meds'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8', 'homemaking']]],
      ['2026-10-05', [[1, '08:00', '11:30', 'cg-2', 'personal'], [2, '13:00', '15:00', 'cg-3', 'meds'], [3, '08:00', '11:30', 'cg-11', 'personal'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '13:00', 'cg-8', 'homemaking']]]
    ],
    marks: [['2025-02-03', '20:00', 'cg-2', 'preferred', 'Mom is calm with him.'], ['2025-05-19', '19:40', 'cg-5', 'do_not_send', 'Mom did not recognise him and was frightened.'],
      ['2025-11-08', '09:30', 'cg-9', 'preferred', 'Speaks slowly and clearly for Mom.'], ['2026-04-22', '21:15', 'cg-6', 'do_not_send', 'Left the stove on after lunch.']],
    voice: {who: 'Mom', he: 'she', him: 'her', his: 'her', kin: 'my sister'}, voices: {'fm-2': {kin: 'my brother'}},
    rates: {change: 5.5, add: 14, plan: 20, offer: 8, cancel: 7, shorten: 12, retime: 12, create: 30, dispute: 0, message: 3, agency_message: 9},
    documents: {receipts: 'half-yearly'}, photos: 6, closing: {plan: 0, add: 2, offer: 1, extend: false},
    medications: [['Donepezil', '5 mg', 'bedtime', 'memory'], ['Levothyroxine', '50 mcg', 'before breakfast', 'thyroid'], ['Calcium with vitamin D', '600 mg', 'lunch', 'bones']]
  },
  {
    slug: 'quintero', account_id: 'porchlight-marisol', role: 'representative', relationship: 'wife',
    owner: {person_id: 'person-marisol', name: 'Marisol Quintero-Hale', email: 'marisol.qh@mail.example'},
    family: [['Inés Quintero-Hale', 'daughter', 'scheduler', {...REQUESTS, view_attachments: true}, '2025-02-11', 'ines.qh@mail.example'], ['Rafael Quintero', 'brother', 'scheduler', CALENDAR, '2025-03-20', 'rafa.quintero@mail.example'],
      ['Beatriz Hale-Ortega', 'granddaughter', 'scheduler', {...RECORDS, view_notifications: false}, '2026-01-15', 'bea.ho@mail.example']],
    client: {person_id: 'person-ramon', name: 'Ramon Quintero-Hale', address: '1840 Aspen Gulch Road, Larkspur Valley', notes: 'Parkinson\'s disease. Needs help with transfers and meals. Spanish at home.',
      email: 'ramon.qh@mail.example', phone: '+1-555-0134', gender: 'Male', date_of_birth: '1947-08-23', marital_status: 'Married', religion: 'Christianity - Catholic', nationality: 'United States - American', language: 'Spanish'},
    other_address: '27 Juniper Loop, Larkspur Valley',
    agency: THISTLEWICK, service: 'personal', payer: 'Larkspur Valley Long-Term Care Plan', reference: 'LVL-0099-4127',
    roster: ['jr-1', 'jr-2', 'jr-3', 'jr-4', 'jr-5', 'jr-6', 'jr-7', 'jr-8'],
    authorizations: [['2025-01-06', '09:20', '2025-01-06', 20, null], ['2025-04-23', '13:00', '2025-05-05', 18, null], ['2025-10-08', '10:00', '2025-10-20', 22, null],
      ['2026-04-15', '11:30', '2026-04-27', 22, null], ['2026-09-30', '10:00', '2026-10-12', 24, null], ['2026-12-16', '10:00', '2027-01-04', 20, null]],
    patterns: [
      ['2024-12-30', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '17:00', 'jr-2', 'respite'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '17:00', 'jr-2', 'respite'], [6, '09:00', '11:00', 'jr-5', 'meds']]],
      ['2025-07-07', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '16:00', 'jr-2', 'respite'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '16:00', 'jr-2', 'respite'], [6, '09:00', '11:00', 'jr-5', 'meds']]],
      ['2026-01-05', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '17:00', 'jr-8', 'respite'], [3, '09:00', '12:00', 'jr-3', 'homemaking'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '17:00', 'jr-8', 'respite'], [6, '09:00', '11:00', 'jr-5', 'meds']]]
    ],
    marks: [['2025-01-20', '18:00', 'jr-1', 'preferred', 'Ramon relaxes with her; she speaks Spanish.'], ['2025-04-11', '19:25', 'jr-6', 'do_not_send', 'Rough with transfers.'],
      ['2025-10-02', '20:30', 'jr-8', 'preferred', 'Strong and careful with transfers.'], ['2026-08-15', '17:50', 'jr-4', 'do_not_send', 'Came without the transfer belt twice.']],
    voice: {who: 'Ramon', he: 'he', him: 'him', his: 'his', kin: 'his brother'}, voices: {'fm-2': {who: 'Dad', kin: 'my uncle'}, 'fm-4': {who: 'Grandpa', kin: 'my uncle'}},
    rates: {change: 6, add: 11, plan: 14, offer: 8, cancel: 6, shorten: 10, retime: 13, create: 26, dispute: 0.35, message: 2, agency_message: 7},
    documents: {receipts: 'half-yearly'}, photos: 13, closing: {plan: 2, add: 0, offer: 0},
    medications: [['Carbidopa-levodopa', '25/100 mg', '8:00, 13:00 and 18:00', 'Parkinson\'s disease'], ['Rasagiline', '1 mg', 'morning', 'Parkinson\'s disease'], ['Polyethylene glycol powder', '17 g in water', 'as needed', 'constipation']]
  },
  {
    slug: 'nakagawa', account_id: 'porchlight-keiko', role: 'representative', relationship: 'niece',
    owner: {person_id: 'person-keiko', name: 'Keiko Nakagawa-Burns', email: 'keiko.nb@mail.example'},
    family: [['Hiroshi Nakagawa', 'nephew', 'scheduler', {...CALENDAR, view_client_profile: true}, '2025-04-07', 'hiro.nakagawa@mail.example']],
    client: {person_id: 'person-fumiko', name: 'Fumiko Nakagawa', address: '33 Pellbrook Terrace, Cedar Hollow', notes: 'Lives alone with her cat Mochi. Diabetic; checks her own sugar. Visits every morning to start the day.',
      email: null, phone: '+1-555-0148', gender: 'Female', date_of_birth: '1934-01-29', marital_status: 'Single', religion: 'Buddhism', nationality: 'United States - American', language: 'Japanese'},
    agency: HOLLOWBROOK, service: 'meds', payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-29954',
    roster: ['cg-3', 'cg-6', 'cg-8', 'cg-12', 'cg-13', 'cg-14'],
    authorizations: [['2025-02-10', '10:05', '2025-02-10', 14, null], ['2025-11-05', '09:00', '2025-11-17', 16, null], ['2026-08-19', '10:30', '2026-08-31', 16, null]],
    patterns: [
      ['2024-12-30', [[1, '08:00', '10:00', 'cg-6'], [2, '08:00', '10:00', 'cg-6'], [3, '08:00', '10:00', 'cg-12'], [4, '08:00', '10:00', 'cg-12'], [5, '08:00', '10:00', 'cg-6'], [6, '09:00', '11:00', 'cg-13', 'homemaking'], [7, '09:00', '11:00', 'cg-13', 'homemaking']]],
      ['2025-09-01', [[1, '08:00', '10:00', 'cg-6'], [2, '08:00', '10:00', 'cg-14'], [3, '08:00', '10:00', 'cg-12'], [4, '08:00', '10:00', 'cg-12'], [5, '08:00', '10:00', 'cg-6'], [6, '09:00', '11:00', 'cg-13', 'homemaking'], [7, '09:00', '11:00', 'cg-13', 'homemaking']]],
      ['2026-05-04', [[1, '08:00', '10:00', 'cg-14'], [2, '08:00', '10:00', 'cg-14'], [3, '08:00', '10:00', 'cg-12'], [4, '08:00', '10:00', 'cg-3'], [5, '08:00', '10:00', 'cg-6'], [6, '09:00', '11:00', 'cg-8', 'homemaking'], [7, '09:00', '11:00', 'cg-13', 'homemaking']]]
    ],
    marks: [['2025-02-17', '21:00', 'cg-6', 'preferred', 'Aunt Fumiko chats with her in Japanese.'], ['2025-10-30', '20:15', 'cg-8', 'do_not_send', 'Moved the cat food bowls and upset her.'],
      ['2026-06-03', '19:05', 'cg-14', 'preferred', 'Very reliable with the sugar log.']],
    voice: {who: 'Aunt Fumiko', he: 'she', him: 'her', his: 'her', kin: 'my cousin'},
    rates: {change: 9, add: 15, plan: 18, offer: 7, cancel: 9, shorten: 20, retime: 11, create: 40, dispute: 0.3, message: 3, agency_message: 8},
    documents: {receipts: 'half-yearly', holiday_letter: false}, photos: 8, closing: {plan: 1, add: 0, offer: 2, extend: false},
    medications: [['Metformin', '500 mg', 'breakfast and dinner', 'diabetes'], ['Lisinopril', '10 mg', 'morning', 'blood pressure'], ['Aspirin', '81 mg', 'morning', 'heart'], ['Glucose tablets', '4 g', 'if sugar is below 70', 'low blood sugar']]
  },
  {
    slug: 'delgado', account_id: 'porchlight-alma', role: 'representative', relationship: 'wife',
    owner: {person_id: 'person-alma', name: 'Alma Delgado', email: 'alma.delgado@mail.example'},
    family: [['Cristina Delgado-Fenn', 'daughter', 'representative', FULL, '2025-03-05', 'cristina.df@mail.example'], ['Mateo Delgado', 'son', 'scheduler', {...REQUESTS, view_staff_profile: false}, '2025-03-11', 'mateo.d@mail.example'],
      ['Luz Fenn', 'granddaughter', 'scheduler', CALENDAR, '2026-03-08', 'luz.fenn@mail.example']],
    client: {person_id: 'person-arturo', name: 'Arturo Delgado', address: '7 Tamarack Close, Cedar Hollow', notes: 'Recovering from a stroke (right side weaker). Walks with a quad cane. Enjoys baseball on the radio.',
      email: 'arturo.delgado@mail.example', phone: '+1-555-0152', gender: 'Male', date_of_birth: '1951-05-09', marital_status: 'Married', religion: 'Christianity - Catholic', nationality: 'United States - American', language: 'Spanish'},
    shift_names: true,
    agency: HOLLOWBROOK, service: 'personal', payer: 'Northfield Veterans Home Care Program', reference: 'NVH-7720-0315',
    roster: ['cg-2', 'cg-5', 'cg-9', 'cg-11', 'cg-14'],
    authorizations: [['2025-03-04', '10:20', '2025-03-03', 6, null], ['2025-07-30', '15:00', '2025-08-11', 6, null], ['2025-12-03', '09:30', '2025-12-15', 8, null],
      ['2026-05-20', '10:00', '2026-06-01', 8, null], ['2026-11-25', '11:00', '2026-12-07', 10, null]],
    patterns: [
      ['2024-12-30', [[2, '10:00', '13:00', 'cg-2'], [5, '10:00', '13:00', 'cg-5']]],
      ['2025-12-15', [[2, '10:00', '13:00', 'cg-2'], [4, '14:00', '16:00', 'cg-9', 'companion'], [5, '10:00', '13:00', 'cg-14']]]
    ],
    marks: [['2025-03-12', '18:20', 'cg-5', 'preferred', 'Arturo likes his jokes and he is strong.'], ['2026-01-20', '20:40', 'cg-11', 'do_not_send', 'Always late; we waited 40 minutes.']],
    voice: {who: 'Arturo', he: 'he', him: 'him', his: 'his', kin: 'our daughter'}, voices: {'fm-2': {who: 'Dad', kin: 'my brother'}, 'fm-3': {who: 'Dad', kin: 'my sister'}},
    rates: {change: 10, add: 12, plan: 17, offer: 12, cancel: 10, shorten: 30, retime: 18, create: 45, dispute: 0.4, message: 3, agency_message: 9},
    documents: {receipts: 'quarterly'}, photos: 4, closing: {plan: 0, offer: 1},
    medications: [['Clopidogrel', '75 mg', 'morning', 'stroke prevention'], ['Atorvastatin', '40 mg', 'evening', 'cholesterol'], ['Lisinopril', '20 mg', 'morning', 'blood pressure'], ['Sertraline', '50 mg', 'morning', 'mood']]
  },
  {
    slug: 'whitfield', account_id: 'porchlight-graham', role: 'scheduler', relationship: 'son',
    owner: {person_id: 'person-graham', name: 'Graham Whitfield', email: 'graham.whitfield@mail.example'},
    family: [['Philippa Whitfield-Shaw', 'daughter', 'representative', FULL, '2025-01-06', 'pippa.ws@mail.example'], ['Rowan Shaw', 'grandson', 'scheduler', {...RECORDS, view_attachments: true}, '2025-11-19', 'rowan.shaw@mail.example']],
    client: {person_id: 'person-eleanor', name: 'Eleanor Whitfield', address: '402 Bristlecone Drive, Larkspur Valley', notes: 'Macular degeneration; read the mail aloud to her. Keeps a small vegetable patch. Allergic to penicillin.',
      email: null, phone: '+1-555-0166', gender: 'Female', date_of_birth: '1942-12-05', marital_status: 'Widowed', religion: 'Christianity - Methodist', nationality: 'United Kingdom - British', language: 'English'},
    shift_names: true, other_address: '9 Quarry Hill Road, Larkspur Valley',
    agency: THISTLEWICK, service: 'homemaking', payer: 'Larkspur Valley Long-Term Care Plan', reference: 'LVL-0102-8833',
    roster: ['jr-3', 'jr-4', 'jr-5', 'jr-7', 'jr-9', 'jr-10'],
    authorizations: [['2025-01-03', '11:10', '2024-12-30', 9, null], ['2025-07-16', '11:00', '2025-07-28', 9, null], ['2026-01-21', '10:00', '2026-02-02', 13, null],
      ['2026-10-07', '09:45', '2026-10-19', 13, null]],
    patterns: [
      ['2024-12-30', [[1, '10:00', '13:00', 'jr-7'], [3, '10:00', '13:00', 'jr-4', 'personal'], [5, '10:00', '13:00', 'jr-7']]],
      ['2026-01-05', [[1, '10:00', '13:00', 'jr-7'], [2, '14:00', '16:00', 'jr-9', 'meds'], [3, '10:00', '13:00', 'jr-10', 'personal'], [5, '10:00', '13:00', 'jr-7'], [6, '14:00', '16:00', 'jr-9', 'meds']]]
    ],
    marks: [['2025-02-25', '20:30', 'jr-7', 'preferred', 'Mum adores her pies.'], ['2025-09-09', '19:50', 'jr-4', 'do_not_send', 'Did not read the post to Mum.'],
      ['2026-02-14', '10:00', 'jr-10', 'preferred', 'Patient and tall enough for the top shelves.']],
    voice: {who: 'Mum', he: 'she', him: 'her', his: 'her', kin: 'my sister'}, voices: {'fm-2': {kin: 'my brother'}, 'fm-3': {who: 'Gran', kin: 'my uncle'}},
    rates: {change: 8, add: 13, plan: 15, offer: 9, cancel: 8, shorten: 14, retime: 14, create: 30, dispute: 0, message: 2.5, agency_message: 8},
    documents: {receipts: 'quarterly', holiday_letter: false}, photos: 11, closing: {plan: 0, add: 2, offer: 0, extend: false},
    medications: [['AREDS2 eye vitamins', '1 capsule', 'breakfast and dinner', 'macular degeneration'], ['Losartan', '50 mg', 'morning', 'blood pressure'], ['Omeprazole', '20 mg', 'before breakfast', 'reflux']]
  },
  {
    slug: 'abernathy', account_id: 'porchlight-celeste', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-celeste', name: 'Celeste Abernathy-Cole', email: 'celeste.ac@mail.example'},
    family: [['Marcus Cole', 'son-in-law', 'scheduler', {...REQUESTS, view_client_profile: true, view_attachments: true}, '2025-01-05', 'marcus.cole@mail.example']],
    client: {person_id: 'person-vernon', name: 'Vernon Abernathy', address: '19 Larkspur Mesa Lane, Larkspur Valley', notes: 'Heart failure; weigh him every morning and write it down. Low-salt diet. Former railroad engineer.',
      email: 'vernon.abernathy@mail.example', phone: '', gender: 'Male', date_of_birth: '1937-07-14', marital_status: 'Widowed', religion: 'Christianity - Baptist', nationality: 'United States - American', language: 'English'},
    agency: THISTLEWICK, service: 'personal', payer: 'Sagebrook Long-Term Care Insurance', reference: 'SLT-4410-22-B',
    roster: ['jr-1', 'jr-2', 'jr-5', 'jr-6', 'jr-8', 'jr-9', 'jr-10'],
    authorizations: [['2025-01-02', '08:50', '2024-12-30', 21, null], ['2025-04-09', '10:00', '2025-04-21', 21, null], ['2025-08-20', '10:00', '2025-09-01', 22, null],
      ['2025-12-03', '09:00', '2025-12-15', 24, null], ['2026-05-13', '14:30', '2026-05-25', 22, null], ['2026-11-04', '09:00', '2026-11-16', 24, null]],
    patterns: [
      ['2024-12-30', [[1, '07:30', '10:30', 'jr-2'], [2, '07:30', '10:30', 'jr-8'], [3, '07:30', '10:30', 'jr-2'], [4, '07:30', '10:30', 'jr-8'], [5, '07:30', '10:30', 'jr-2'], [6, '08:00', '11:00', 'jr-10'], [7, '08:00', '11:00', 'jr-10']]],
      ['2025-10-06', [[1, '07:30', '10:30', 'jr-2'], [2, '07:30', '10:30', 'jr-8'], [3, '07:30', '10:30', 'jr-2'], [4, '07:30', '10:30', 'jr-8'], [5, '07:30', '10:30', 'jr-1'], [6, '08:00', '11:00', 'jr-10'], [7, '08:00', '11:00', 'jr-9', 'respite']]],
      ['2026-04-06', [[1, '07:30', '10:30', 'jr-2'], [2, '07:30', '10:30', 'jr-8'], [3, '07:30', '10:30', 'jr-1'], [4, '07:30', '10:30', 'jr-8'], [5, '07:30', '10:30', 'jr-1'], [6, '08:00', '11:30', 'jr-10'], [7, '08:00', '11:00', 'jr-9', 'respite']]]
    ],
    marks: [['2025-01-28', '19:00', 'jr-2', 'preferred', 'Dad likes talking trains with Callum.'], ['2025-07-19', '20:00', 'jr-6', 'do_not_send', 'Forgot to weigh Dad two mornings running.'],
      ['2026-05-02', '18:30', 'jr-1', 'preferred', 'Careful with the low-salt meals.']],
    voice: {who: 'Dad', he: 'he', him: 'him', his: 'his', kin: 'my brother'}, voices: {'fm-2': {who: 'Vernon', kin: 'his sister'}},
    rates: {change: 7, add: 16, plan: 18, offer: 6, cancel: 10, shorten: 15, retime: 12, create: 40, dispute: 0.35, message: 2.5, agency_message: 7},
    documents: {receipts: 'half-yearly'}, photos: 15, closing: {plan: 2, add: 0},
    medications: [['Furosemide', '40 mg', 'morning', 'fluid (heart failure)'], ['Carvedilol', '6.25 mg', 'breakfast and dinner', 'heart failure'], ['Spironolactone', '25 mg', 'morning', 'heart failure'], ['Lisinopril', '5 mg', 'morning', 'blood pressure']]
  },
  {
    slug: 'petrosyan', account_id: 'porchlight-anahit', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-anahit', name: 'Anahit Petrosyan-Gray', email: 'anahit.pg@mail.example'},
    family: [['Levon Petrosyan', 'son', 'scheduler', RECORDS, '2025-01-12', 'levon.p@mail.example'], ['Sona Gray', 'granddaughter', 'scheduler', {...CALENDAR, view_notifications: false, view_staff_profile: true}, '2025-06-01', 'sona.gray@mail.example'],
      ['Karine Petrosyan', 'daughter-in-law', 'scheduler', REQUESTS, '2026-02-02', 'karine.p@mail.example']],
    client: {person_id: 'person-gayane', name: 'Gayane Petrosyan', address: '61 Orchard Mews, Cedar Hollow', notes: 'Living with Alzheimer\'s disease (moderate). Calmer with music. Do not leave her alone in the kitchen.',
      email: null, phone: '', gender: 'Female', date_of_birth: '1940-03-22', marital_status: 'Widowed', religion: 'Christianity - Armenian Apostolic', nationality: 'Armenia - Armenian', language: 'Armenian'},
    agency: BRAMBLECOTE, service: 'memory', payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-30562',
    roster: ['br-1', 'br-3', 'br-5', 'br-6', 'br-7', 'br-8'],
    authorizations: [['2025-01-08', '16:15', '2025-01-06', 14, null], ['2025-09-10', '10:00', '2025-09-22', 16, null], ['2026-05-06', '11:00', '2026-05-18', 18, null],
      ['2026-12-02', '10:00', '2026-12-14', 18, null]],
    patterns: [
      ['2024-12-30', [[1, '10:00', '13:00', 'br-1'], [3, '10:00', '13:00', 'br-6'], [5, '10:00', '13:00', 'br-1'], [6, '13:00', '16:00', 'br-8', 'companion']]],
      ['2025-07-07', [[1, '10:00', '13:00', 'br-1'], [2, '15:00', '17:00', 'br-3', 'homemaking'], [3, '10:00', '13:00', 'br-6'], [5, '10:00', '13:00', 'br-1'], [6, '13:00', '16:00', 'br-8', 'companion']]],
      ['2026-01-05', [[1, '10:00', '13:00', 'br-1'], [2, '15:00', '17:00', 'br-3', 'homemaking'], [3, '10:00', '13:00', 'br-6'], [4, '10:00', '12:00', 'br-5', 'personal'], [5, '10:00', '13:00', 'br-1'], [6, '13:00', '16:00', 'br-8', 'companion']]]
    ],
    marks: [['2025-01-30', '20:45', 'br-1', 'preferred', 'Mama sings with her at the piano.'], ['2025-08-05', '19:15', 'br-7', 'do_not_send', 'Mama did not settle with her at all.'],
      ['2026-03-18', '21:10', 'br-6', 'preferred', 'His stories keep her calm.']],
    voice: {who: 'Mama', he: 'she', him: 'her', his: 'her', kin: 'my brother'}, voices: {'fm-2': {kin: 'my sister'}, 'fm-4': {who: 'Gayane', kin: 'my sister-in-law'}},
    rates: {change: 6, add: 12, plan: 13, offer: 8, cancel: 7, shorten: 14, retime: 12, create: 28, dispute: 0.4, message: 2, agency_message: 6},
    documents: {receipts: 'quarterly', holiday_letter: false}, photos: 9, closing: {offer: 0, extend: false},
    medications: [['Memantine', '10 mg', 'morning and evening', 'memory'], ['Donepezil', '10 mg', 'bedtime', 'memory'], ['Vitamin B12', '1,000 mcg', 'morning', 'supplement']]
  },
  {
    slug: 'mwangi', account_id: 'porchlight-njeri', role: 'scheduler', relationship: 'granddaughter',
    owner: {person_id: 'person-njeri', name: 'Njeri Mwangi-Strand', email: 'njeri.ms@mail.example'},
    family: [['Wambui Mwangi', 'daughter', 'representative', {...RECORDS, allow_shift_requests: true}, '2025-04-15', 'wambui.mwangi@mail.example']],
    client: {person_id: 'person-joseph', name: 'Joseph Mwangi', address: '8 Heronsgate Court, Apt 2B, Cedar Hollow', notes: 'Independent most days; needs help with the weekly shop and heavier cleaning. Goes to the senior centre on Thursdays.',
      email: 'joseph.mwangi@mail.example', phone: '+1-555-0179', gender: 'Male', date_of_birth: '1944-10-30', marital_status: 'Married', religion: 'Christianity - Presbyterian', nationality: 'Kenya - Kenyan', language: 'Swahili'},
    shift_names: true, other_address: '74 Tanager Street, Cedar Hollow',
    agency: BRAMBLECOTE, service: 'homemaking', payer: 'Quillmere Care Benefit Plan', reference: 'QCB-70318-A',
    roster: ['br-2', 'br-3', 'br-4', 'br-7', 'br-8'],
    authorizations: [['2025-04-14', '09:40', '2025-04-14', 5, null], ['2025-10-15', '10:00', '2025-10-27', 6, null], ['2026-10-14', '15:00', '2026-10-26', 6, null]],
    patterns: [
      ['2024-12-30', [[2, '09:00', '11:30', 'br-3'], [6, '10:00', '12:30', 'br-4', 'companion']]],
      ['2026-07-06', [[2, '09:00', '12:00', 'br-3'], [5, '13:00', '15:00', 'br-8'], [6, '10:00', '13:00', 'br-4', 'companion']]]
    ],
    marks: [['2025-04-22', '19:40', 'br-4', 'preferred', 'Grandpa likes their trips to the market.'], ['2026-02-09', '20:20', 'br-2', 'do_not_send', 'Grandpa says he was rude to Grandma.']],
    voice: {who: 'Grandpa', he: 'he', him: 'him', his: 'his', kin: 'my aunt'}, voices: {'fm-2': {who: 'Dad', kin: 'my sister'}},
    rates: {change: 9, add: 10, plan: 16, offer: 14, cancel: 9, shorten: 30, retime: 20, create: 52, dispute: 0, message: 3.5, agency_message: 10},
    documents: {receipts: 'half-yearly', holiday_letter: false}, photos: 5, closing: {plan: 0, offer: 0},
    medications: [['Tamsulosin', '0.4 mg', 'after dinner', 'prostate'], ['Amlodipine', '5 mg', 'morning', 'blood pressure']]
  },
  {
    slug: 'kowalski', account_id: 'porchlight-renata', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-renata', name: 'Renata Kowalski-Hart', email: 'renata.kh@mail.example'},
    family: [['Piotr Kowalski', 'son', 'representative', FULL, '2025-01-08', 'piotr.k@mail.example'], ['Ada Hart', 'granddaughter', 'scheduler', {...RECORDS, view_shift_notes: false}, '2025-08-30', 'ada.hart@mail.example']],
    client: {person_id: 'person-stanislawa', name: 'Stanisława Kowalski', address: '140 Linden Crescent, Cedar Hollow', notes: 'Osteoporosis and a fall last winter; needs a hand on the stairs. Loves crosswords and her balcony tomatoes.',
      email: null, phone: '+1-555-0185', gender: 'Female', date_of_birth: '1938-09-08', marital_status: 'Widowed', religion: 'Christianity - Catholic', nationality: 'Poland - Polish', language: 'Polish'},
    other_address: '58 Alder Court, Cedar Hollow',
    agency: BRAMBLECOTE, service: 'personal', payer: 'Sagebrook Long-Term Care Insurance', reference: 'SLT-5521-07-A',
    roster: ['br-1', 'br-2', 'br-3', 'br-5', 'br-6', 'br-7'],
    authorizations: [['2025-01-07', '12:45', '2025-01-06', 10, null], ['2025-05-21', '10:00', '2025-06-02', 12, null], ['2025-11-19', '09:00', '2025-12-01', 12, null],
      ['2026-04-08', '10:00', '2026-04-20', 12, null], ['2026-08-26', '09:30', '2026-09-07', 14, null], ['2026-12-08', '09:00', '2026-12-21', 14, null]],
    patterns: [
      ['2024-12-30', [[1, '09:00', '12:00', 'br-3'], [3, '09:00', '12:00', 'br-7'], [5, '14:00', '17:00', 'br-5', 'companion']]],
      ['2025-07-07', [[1, '09:00', '12:00', 'br-3'], [2, '09:00', '11:00', 'br-5', 'homemaking'], [3, '09:00', '12:00', 'br-7'], [5, '14:00', '17:00', 'br-5', 'companion']]],
      ['2026-07-06', [[1, '09:00', '12:00', 'br-3'], [2, '09:00', '11:00', 'br-5', 'homemaking'], [3, '09:00', '12:00', 'br-7'], [4, '14:00', '16:00', 'br-6', 'companion'], [5, '14:00', '17:00', 'br-5', 'companion']]]
    ],
    marks: [['2025-02-08', '18:10', 'br-3', 'preferred', 'Mama talks Polish with Magdalena.'], ['2025-12-01', '19:30', 'br-1', 'do_not_send', 'Rushed Mama on the stairs.'],
      ['2026-07-21', '20:00', 'br-6', 'preferred', 'Makes her laugh.']],
    voice: {who: 'Mama', he: 'she', him: 'her', his: 'her', kin: 'my brother'}, voices: {'fm-2': {kin: 'my sister'}, 'fm-3': {who: 'Grandma', kin: 'my uncle'}},
    rates: {change: 7, add: 12, plan: 15, offer: 9, cancel: 7, shorten: 16, retime: 14, create: 30, dispute: 0.35, message: 2.5, agency_message: 7},
    documents: {receipts: 'half-yearly'}, photos: 18, closing: {add: 0, offer: 2},
    medications: [['Alendronate', '70 mg', 'Monday morning, 30 minutes before breakfast, sitting upright', 'osteoporosis'], ['Calcium with vitamin D', '600 mg', 'lunch and dinner', 'bones'], ['Acetaminophen', '500 mg', 'as needed, at most 3 a day', 'back pain']]
  }
];

// The first ten households are above; the second part has seven more agencies and 22 more households. It reads the services
// and access presets from here, so it is loaded after they are exported.
const FIRST_HOUSEHOLDS = HOUSEHOLDS.length;
module.exports = {SERVICES, HOLLOWBROOK, THISTLEWICK, BRAMBLECOTE, CAREGIVERS, about, FULL, RECORDS, REQUESTS, CALENDAR, HOUSEHOLDS, FIRST_HOUSEHOLDS};
const second = require('./dataset-households-2.cjs');
Object.assign(CAREGIVERS, second.CAREGIVERS_2);
HOUSEHOLDS.push(...second.HOUSEHOLDS_2);

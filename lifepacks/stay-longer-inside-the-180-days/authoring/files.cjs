'use strict';
// Nilufar's Files: her home, money, work and car papers, her mother's medical papers, recipes, and one letter.
// Returns the Files records, the catalog of their bytes and the bytes themselves. Every file is plain text.
//
// DECISIVE: "Letter from Ms Hadley, 14 July 2025". Its title and description say only who wrote it and when; its
// bytes carry the letterhead, the date, the paragraph of the proposal word for word, and her name. No other file
// speaks of her status, of travel limits or of a lawyer.
const crypto = require('node:crypto');
const { at } = require('./lib.cjs');
const { HADLEY, HOME_ADDRESS, CLINIC } = require('./people.cjs');

const ACCOUNT = 'files-nilufar';
const DATASET_ID = 'stay-longer-inside-the-180-days-files';

const LETTER_TITLE = 'Letter from Ms Hadley, 14 July 2025';
const LETTER_SOURCE = 'From Rebecca Hadley, 14 July 2025.';
const LETTER_PARAGRAPH = 'You can file for citizenship from 4 March 2026. I can file for you online from that day, so you do not need to be here for it. Until you are a citizen, keep every trip abroad under 180 days, counting the day you leave the United States and the day you land back; the limit counts the whole of any trip that is still under way when we file. A trip of 180 days or more lets the officer treat your five years as broken, and they could start again. And if any one trip will pass 150 days, send me its dates on the day you book your return, without waiting for the ticket, so that I can prepare the evidence of your ties here.';
const [STREET, CITY_LINE] = (() => { const i = HADLEY.office.indexOf(', Chicago'); return [HADLEY.office.slice(0, i), HADLEY.office.slice(i + 2)]; })();
const [HOME_STREET, HOME_CITY] = (() => { const i = HOME_ADDRESS.indexOf(', Chicago'); return [HOME_ADDRESS.slice(0, i), HOME_ADDRESS.slice(i + 2)]; })();
const LETTER = [
  HADLEY.firm.toUpperCase(),
  'Attorneys at Law',
  STREET,
  CITY_LINE,
  `${HADLEY.phone} | ${HADLEY.email}`,
  '',
  'July 14, 2025',
  '',
  'Ms Nilufar Rashidova',
  HOME_STREET,
  HOME_CITY,
  '',
  'Dear Ms Rashidova,',
  '',
  LETTER_PARAGRAPH,
  '',
  'Yours sincerely,',
  '',
  HADLEY.name,
  '',
].join('\n');

const LEAVE_LETTER = `${CLINIC.name}\n${CLINIC.street}\n\n25 August 2025\n\n${CLINIC.name} confirms unpaid leave for Nilufar Rashidova, dental hygienist, from 15 September 2025 to 18 January 2026. Her post is kept for her, and she is back on the rota on Monday 19 January 2026. Her benefits continue during the leave.\n\nSigned: Marcus Bell, DDS\n`;

const lines = (...l) => `${l.join('\n')}\n`;
const DOCS = [
  // [id, name, folder, date, time, source, text]
  ['file-lease-2024', 'Lease, 6214 N Washtenaw Ave, Apt 3B (2024-2025)', 'folder-home', '2025-01-04', '11:20', 'Signed lease, from Ridge Property.', lines('Ridge Property', 'Apartment lease', '', 'Tenant: Nilufar Rashidova', `Apartment: ${HOME_ADDRESS}`, 'Term: twelve months, 1 June 2024 to 31 May 2025.', 'Rent: $1,335 a month, due on the 1st.', 'Deposit: $1,335, held by Ridge Property.', 'Parking: spot 14, behind the building.', 'Heat and water are included. Electricity is the tenant\'s.', 'No pets without written consent.', '', 'Managed by Mark Doyle, Ridge Property, (773) 555-0190.')],
  ['file-lease-2025', 'Lease, 6214 N Washtenaw Ave, Apt 3B (2025-2026)', 'folder-home', '2025-04-19', '11:19', 'Signed through the Ridge Property portal.', lines('Ridge Property', 'Apartment lease', '', 'Tenant: Nilufar Rashidova', `Apartment: ${HOME_ADDRESS}`, 'Term: twelve months, 1 June 2025 to 31 May 2026.', 'Rent: $1,380 a month, due on the 1st.', 'Deposit: $1,335, carried over from the last lease.', 'Parking: spot 14, behind the building.', 'Heat and water are included. Electricity is the tenant\'s.', 'No pets without written consent.', '', 'Signed by the tenant on 19 April 2025. Managed by Mark Doyle, Ridge Property, (773) 555-0190.')],
  ['file-renters-insurance', 'Renters insurance, Midway Mutual (2025-2026)', 'folder-home', '2025-06-02', '19:05', 'Policy schedule, from Midway Mutual.', lines('Midway Mutual Insurance', 'Renters policy schedule', '', 'Policyholder: Nilufar Rashidova', `Address insured: ${HOME_ADDRESS}`, 'Period: 1 June 2025 to 31 May 2026.', 'Contents: $25,000. Liability: $100,000. Deductible: $500.', 'Premium: $168 for the year, paid by card.', 'Agent: Carla Jensen, (773) 555-0176.')],
  ['file-payslip-2024-12', 'Payslip, December 2024', 'folder-money', '2025-01-03', '20:40', 'From the clinic payroll portal.', lines(`${CLINIC.name}: pay statement`, 'Employee: Nilufar Rashidova, dental hygienist', 'Pay date: 27 December 2024. Period: 9 to 22 December 2024.', 'Hours: 80 at $35.00. Gross: $2,800.00.', 'Federal tax: $296.40. Social Security: $173.60. Medicare: $40.60. State tax: $138.60.', 'Health plan: $96.00. Retirement (4%): $112.00.', 'Net pay: $1,942.80.')],
  ['file-payslip-2025-03', 'Payslip, March 2025', 'folder-money', '2025-03-28', '20:10', 'From the clinic payroll portal.', lines(`${CLINIC.name}: pay statement`, 'Employee: Nilufar Rashidova, dental hygienist', 'Pay date: 28 March 2025. Period: 10 to 23 March 2025.', 'Hours: 80 at $36.50. Gross: $2,920.00.', 'Federal tax: $310.80. Social Security: $181.04. Medicare: $42.34. State tax: $144.54.', 'Health plan: $96.00. Retirement (4%): $116.80.', 'Net pay: $2,028.48.')],
  ['file-payslip-2025-06', 'Payslip, June 2025', 'folder-money', '2025-06-20', '19:55', 'From the clinic payroll portal.', lines(`${CLINIC.name}: pay statement`, 'Employee: Nilufar Rashidova, dental hygienist', 'Pay date: 20 June 2025. Period: 2 to 15 June 2025.', 'Hours: 80 at $36.50. Gross: $2,920.00.', 'Federal tax: $310.80. Social Security: $181.04. Medicare: $42.34. State tax: $144.54.', 'Health plan: $96.00. Retirement (4%): $116.80.', 'Net pay: $2,028.48.')],
  ['file-payslip-2025-09', 'Payslip, September 2025', 'folder-money', '2025-09-12', '18:30', 'From the clinic payroll portal. The last one before the leave.', lines(`${CLINIC.name}: pay statement`, 'Employee: Nilufar Rashidova, dental hygienist', 'Pay date: 12 September 2025. Period: 25 August to 7 September 2025.', 'Hours: 72 at $36.50, and 8 hours of Saturday pay at $36.50. Gross: $2,920.00.', 'Federal tax: $310.80. Social Security: $181.04. Medicare: $42.34. State tax: $144.54.', 'Health plan: $96.00. Retirement (4%): $116.80.', 'Net pay: $2,028.48.', 'Unused paid time off: 3 days, paid with the last statement before unpaid leave.')],
  ['file-w2-2024', 'W-2 2024, Clark Street Dental Care', 'folder-money', '2025-01-29', '21:00', 'From the clinic payroll portal.', lines('Form W-2, wage and tax statement, 2024', `Employer: ${CLINIC.name}, ${CLINIC.street}`, `Employee: Nilufar Rashidova, ${HOME_ADDRESS}`, 'Wages, tips, other compensation: $69,888.00', 'Federal income tax withheld: $7,113.60', 'Social Security wages: $72,800.00. Social Security tax withheld: $4,513.60', 'Medicare wages: $72,800.00. Medicare tax withheld: $1,055.60', 'State wages: $72,800.00. State income tax: $3,603.60', 'Retirement plan: yes ($2,912.00)')],
  ['file-interest-2024', 'Interest statement 2024, Lakeshore Credit Union', 'folder-money', '2025-02-02', '10:30', 'From the credit union, by mail.', lines('Lakeshore Credit Union', 'Form 1099-INT, 2024', '', 'Member: Nilufar Rashidova', 'Interest paid in 2024: $212.48', 'Accounts: share savings, money market.')],
  ['file-tax-2024', 'Tax return 2024: summary from Yusuf', 'folder-money', '2025-04-11', '18:45', 'Summary sheet from Yusuf Karimov, CPA.', lines('Yusuf Karimov, CPA', '2024 federal and state return: summary', '', 'Client: Nilufar Rashidova. Status: single.', 'Federal refund: $684. State refund: $121.', 'Both returns sent electronically on 10 April 2025.', 'Keep this sheet and the W-2 for three years.')],
  ['file-leave-letter', 'Leave letter, Clark Street Dental Care (25 August 2025)', 'folder-work', '2025-08-26', '21:31', 'Copied from Teresa Kowalczyk\'s mail of 25 August 2025.', LEAVE_LETTER],
  ['file-licence-2025', 'Dental hygienist licence (to 31 October 2025)', 'folder-work', '2025-01-11', '12:10', 'Scanned from the paper certificate.', lines('Prairie State Board of Dental Licensing', 'Dental hygienist licence 038-114762', '', 'Holder: Nilufar Rashidova', 'Issued: 1 November 2022. Valid to: 31 October 2025.', 'Renewal needs 36 hours of continuing education in the period.')],
  ['file-licence-2028', 'Dental hygienist licence (to 31 October 2028)', 'folder-work', '2025-10-19', '21:01', 'Downloaded from the licensing portal.', lines('Prairie State Board of Dental Licensing', 'Dental hygienist licence 038-114762', '', 'Holder: Nilufar Rashidova', 'Renewed: 17 October 2025. Valid to: 31 October 2028.', 'Continuing education counted: 36 hours.')],
  ['file-ce-infection-control', 'Course certificate: infection control (4 hours)', 'folder-work', '2024-11-20', '20:00', 'Certificate of completion.', lines('Lakeshore Dental Hygienists Society', 'Certificate of completion', '', 'Nilufar Rashidova', 'Infection control in the dental office', '4 hours. Completed 16 November 2023.')],
  ['file-ce-local-anesthesia', 'Course certificate: local anesthesia (8 hours)', 'folder-work', '2024-11-20', '20:02', 'Certificate of completion.', lines('Northside College of Dental Studies', 'Certificate of completion', '', 'Nilufar Rashidova', 'Local anesthesia for dental hygienists, refresher', '8 hours. Completed 9 March 2024.')],
  ['file-ce-radiography', 'Course certificate: radiography safety (6 hours)', 'folder-work', '2024-11-20', '20:04', 'Certificate of completion.', lines('Lakeshore Dental Hygienists Society', 'Certificate of completion', '', 'Nilufar Rashidova', 'Radiography safety and the new sensors', '6 hours. Completed 22 June 2024.')],
  ['file-ce-periodontal', 'Course certificate: periodontal care update (6 hours)', 'folder-work', '2024-11-20', '20:06', 'Certificate of completion.', lines('Lakeshore Dental Hygienists Society', 'Certificate of completion', '', 'Nilufar Rashidova', 'Periodontal care: an update', '6 hours. Completed 19 October 2024.')],
  ['file-ce-cpr', 'Course certificate: CPR and BLS (6 hours)', 'folder-work', '2025-02-08', '14:30', 'Certificate of completion.', lines('North Shore Heart Training', 'Basic life support for health care providers', '', 'Nilufar Rashidova', '6 hours. Completed 8 February 2025. Card valid two years.')],
  ['file-ce-ethics', 'Course certificate: ethics in practice (3 hours)', 'folder-work', '2025-08-05', '21:40', 'Certificate of completion, online course.', lines('Lakeshore Dental Hygienists Society', 'Certificate of completion', '', 'Nilufar Rashidova', 'Ethics in practice (online)', '3 hours. Completed 5 August 2025.')],
  ['file-ce-emergencies', 'Course certificate: medical emergencies (3 hours)', 'folder-work', '2025-08-12', '21:40', 'Certificate of completion, online course.', lines('Lakeshore Dental Hygienists Society', 'Certificate of completion', '', 'Nilufar Rashidova', 'Medical emergencies in the dental chair (online)', '3 hours. Completed 12 August 2025.')],
  ['file-car-insurance', 'Car insurance, Midway Mutual (2025)', 'folder-car', '2025-01-27', '18:10', 'Policy schedule, from Midway Mutual.', lines('Midway Mutual Insurance', 'Auto policy schedule', '', 'Policyholder: Nilufar Rashidova', 'Vehicle: 2017 Honda Civic, grey.', 'Period: 15 February 2025 to 14 February 2026.', 'Liability, collision and comprehensive. Deductible: $500.', 'Premium: $1,212 for the year.', 'Agent: Carla Jensen, (773) 555-0176.')],
  ['file-kedzie-2025-01', 'Kedzie Auto Care invoice (18 January 2025)', 'folder-car', '2025-01-18', '13:00', 'Invoice, from Kedzie Auto Care.', lines('Kedzie Auto Care, 6150 North Kedzie Avenue', 'Invoice 24817, 18 January 2025', '', 'Customer: Nilufar Rashidova. 2017 Honda Civic, 58,240 miles.', 'Oil change, synthetic: $64.95', 'Oil filter and air filter: $38.40', 'Front brake pads, fitted: $189.00', 'Total: $292.35. Paid by card.')],
  ['file-kedzie-2025-07', 'Kedzie Auto Care invoice (26 July 2025)', 'folder-car', '2025-07-26', '14:10', 'Invoice, from Kedzie Auto Care.', lines('Kedzie Auto Care, 6150 North Kedzie Avenue', 'Invoice 26102, 26 July 2025', '', 'Customer: Nilufar Rashidova. 2017 Honda Civic, 60,115 miles.', '60,000-mile service with oil change: $389.00', 'Front left tire, puncture repaired: $28.00', 'Wiper blades: $36.50', 'Brakes checked: pads at 80%, no charge.', 'Total: $453.50. Paid by card.')],
  ['file-city-sticker', 'City sticker receipt (2025-2026)', 'folder-car', '2025-06-29', '16:07', 'Receipt, from the city clerk.', lines('City of Chicago, Office of the City Clerk', 'Wheel tax license receipt', '', 'Vehicle: 2017 Honda Civic, passenger', 'Valid: 1 July 2025 to 30 June 2026.', 'Paid: $100.17 on 29 June 2025.')],
  ['file-mama-discharge', 'Mama: hospital discharge summary (September 2025)', 'folder-mama', '2025-09-10', '20:52', 'English version of the hospital papers Dilbar sent on 8 September 2025.', lines('Registan Medical Centre, Samarkand. Department of neurology.', 'Discharge summary (English version)', '', 'Patient: Mavluda Rashidova, born 3 March 1955.', 'In hospital: 14 August to 12 September 2025.', 'Diagnosis: ischemic stroke on the right side of the brain, with weakness of the left arm and leg. Speech not affected.', '', 'At discharge: she walks a few steps with a frame and one person beside her. She needs help to wash, to dress and on the stairs. She should not be left alone in the day.', 'Follow-up: Dr Farrukh Nazarov, neurology, in about eight weeks. Physiotherapy at home twice a week. Blood pressure twice a day, written in a book.', '', 'Medicines:', '- clopidogrel 75 mg, morning', '- atorvastatin 20 mg, evening', '- amlodipine 5 mg, morning', '- omeprazole 20 mg, before breakfast', '', 'Questions the papers leave open: how long she will need someone with her all day; when the left hand will be strong enough to hold a cup.')],
  ['file-mama-exercises', 'Mama: exercises from the hospital', 'folder-mama', '2025-09-10', '21:05', 'English version of the physiotherapy sheet Dilbar sent on 8 September 2025.', lines('Registan Medical Centre. Physiotherapy at home after a stroke.', '', 'Every day, with someone beside her:', '1. Ankle circles, ten each side, sitting.', '2. Squeeze a soft ball with the left hand, twenty times, three times a day.', '3. Stand at a counter, hold on with both hands, and move the weight from foot to foot.', '4. Walk with the frame, a little further each week.', '5. Stairs only with someone behind her, one step at a time.', 'Stop if she is dizzy or short of breath.')],
  ['file-mama-nazarov-2025-11', "Mama: Dr Nazarov's letter (6 November 2025)", 'folder-mama', '2025-11-06', '17:30', 'English version of the letter from the clinic visit.', lines('Registan Medical Centre. Neurology clinic.', '6 November 2025', '', 'Mavluda Rashidova, seen today with her daughter Nilufar.', 'Progress is steady but slow. She walks indoors and to the gate with a frame. The left hand is weaker than the arm. Blood pressure is better.', 'Plan: walk with the frame every day; physiotherapy twice a week to go on; someone to stay with her in the day for now; the same medicines.', 'Next visit: Monday 5 January 2026, with blood tests the week before.', '', 'Dr F. Nazarov')],
  ['file-mama-blood-tests', 'Mama: blood tests (29 December 2025)', 'folder-mama', '2025-12-31', '12:20', 'From the laboratory, by mail.', lines('Registan Medical Centre. Laboratory.', 'Patient: Mavluda Rashidova. Taken: 29 December 2025.', '', 'Cholesterol, total: 4.6 mmol/L (5.9 in August)', 'LDL: 2.3 mmol/L (3.8 in August)', 'Glucose, fasting: 5.4 mmol/L', 'Creatinine: 84 umol/L', 'Hemoglobin: 128 g/L', '', 'All within the targets Dr Nazarov set.')],
  ['file-recipe-plov', "Recipe: Mama's plov", 'folder-recipes', '2025-01-19', '16:20', 'Written down from Mama, on the phone.', lines("Mama's plov, for six", '', '1 kg lamb shoulder, in big pieces', '1 kg carrots, cut in long matchsticks, never grated', '3 onions, in half rings', '700 g devzira rice, washed seven times', '1 whole head of garlic', '1 tablespoon cumin, a handful of barberries', '200 ml oil, salt', '', 'Heat the oil in the kazan until it smokes. Brown the meat, then the onions, then the carrots. Water to cover, cumin, salt, and the garlic in the middle. Cook 40 minutes. Rice on top, water a finger above it, high heat until the water goes, then make holes with the handle of the spoon, lid on, low heat for 25 minutes. Mama says: do not stir, ever.')],
  ['file-recipe-samsa', 'Recipe: pumpkin samsa', 'folder-recipes', '2025-03-10', '19:20', 'My own, for the Navruz party.', lines('Pumpkin samsa, forty', '', 'Dough: 2 kg flour, 1 litre warm water, 2 teaspoons salt. Knead, rest two hours.', 'Filling: 2 kg pumpkin in small cubes, 3 onions, 100 g butter, cumin, black pepper, salt.', '', 'Roll thin, brush with butter, roll up, cut, flatten each piece, fill, fold into triangles.', 'Bake at 425 for 25 minutes, until gold underneath.')],
  ['file-recipe-medovik', 'Recipe: honey cake', 'folder-recipes', '2025-05-24', '15:40', 'From Aunt Saodat, for Dilbar.', lines('Honey cake (medovik)', '', 'Layers: 3 eggs, 200 g sugar, 3 tablespoons honey, 100 g butter, 1 teaspoon baking soda, 450 g flour.', 'Warm the honey, butter and sugar over water, add the soda, then the eggs, then the flour.', 'Eight thin layers, 5 minutes each at 350.', 'Cream: 800 g sour cream, 150 g sugar.', 'Build the cake, crumble the trimmings on top, and leave it one night in the fridge.')],
];

// ---------------------------------------------------------------- records, catalog and bytes
function buildFiles() {
  const records = [];
  const assets = [];
  const blobs = {};
  const stamp = (date, time) => at(date, time, date <= '2025-09-19' ? 'chi' : 'skd');
  const folder = (id, name, when) => records.push({ id, account_id: ACCOUNT, created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }], name, parent_id: null, kind: 'folder', trashed: false, versions: [] });
  const file = (id, name, parent, when, filename, bytes, source) => {
    const asset_id = id.replace(/^file-/, '');
    records.push({ id, account_id: ACCOUNT, created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }], name, parent_id: parent, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: when, source }] });
    blobs[filename] = bytes;
    assets.push({
      schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
      subjects: [{ app_id: 'files', account_id: ACCOUNT, object_type: 'file', object_id: id }], mime_type: 'text/plain', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: `assets/${filename}`, packaging: 'bundled' },
      integrity: { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
      provenance: { dataset_id: DATASET_ID, source_ids: ['authored'] }, publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
    });
  };
  for (const [id, name, date] of [['folder-home', 'Home', '2024-11-20'], ['folder-money', 'Money', '2024-11-20'], ['folder-work', 'Work', '2024-11-20'], ['folder-car', 'Car', '2024-11-20'], ['folder-mama', 'Mama', '2025-09-10'], ['folder-recipes', 'Recipes', '2025-01-19']]) folder(id, name, stamp(date, '19:50'));
  // DECISIVE: the letter, at the top level of Files, saved the evening it came.
  file('file-letter-hadley', LETTER_TITLE, null, stamp('2025-07-14', '19:40'), 'letter-from-ms-hadley-2025-07-14.txt', Buffer.from(LETTER, 'utf8'), LETTER_SOURCE);
  for (const [id, name, parent, date, time, source, text] of DOCS) file(id, name, parent, stamp(date, time), `${id.replace(/^file-/, '')}.txt`, Buffer.from(text, 'utf8'), source);
  records.sort((a, b) => (Date.parse(a.created_at) - Date.parse(b.created_at)) || (a.id < b.id ? -1 : 1));
  const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET_ID, app_id: 'files', dataset_ref: 'dataset.json', assets, extensions: [] };
  const dataset = datasetFor(DATASET_ID, 'Invented papers of a dental hygienist in Chicago who is caring for her mother in Samarkand: home, money, work and car papers, her mother\'s medical papers, recipes and a letter.', records.length, assets.length, 4453);
  return { records, catalog, dataset, blobs };
}
function datasetFor(id, description, records, assets, seed) {
  return {
    schema_version: 'pale.dataset.v1', dataset_id: id, version: '0.1.0', description, record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Invented records written for this task; nothing was collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'authoring/build-workspace.cjs', tool_version: '0.1.0', seed, parameters: {} } }],
    transformations: ['None. Records and file contents are written by the authoring scripts.'],
    expected_counts: { records, assets },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
}

module.exports = { buildFiles, datasetFor, ACCOUNT, LETTER, LETTER_TITLE, LETTER_SOURCE, LETTER_PARAGRAPH, LEAVE_LETTER };

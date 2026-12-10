'use strict';
// The hand-written content of fixtures/minimal.json: one account, fifteen
// senders, thirty-four envelopes and the dated steps that happened to them,
// from January 2025 to the fixture clock.
// scripts/build-fixture.cjs replays `timeline` through the App's own handlers,
// so every status, hash, signature and notice in the fixture is one the App
// itself produced. Every person, organization, address and number is invented.

const account = {
  name: 'Rowan Ellery',
  email: 'rowan@ellery.example',
  signature_text: 'Rowan Ellery',
  initials: 'RE',
  time_zone: 'America/Los_Angeles',
  email_notices: true
};

const senders = [
  { sender_id: 'snd-harbor', name: 'Priya Nand', organization: 'Harbor Point Residences', email: 'leasing@harborpoint.example', person_id: null },
  { sender_id: 'snd-quill', name: 'Ines Marlowe', organization: 'Quill & Marlowe Studio', email: 'ines@quillmarlowe.example', person_id: null },
  { sender_id: 'snd-tessellate', name: 'Dario Okafor', organization: 'Tessellate Labs', email: 'people@tessellatelabs.example', person_id: null },
  { sender_id: 'snd-larchhill', name: 'Marisol Vega', organization: 'Larch Hill Elementary School', email: 'office@larchhill.example', person_id: null },
  { sender_id: 'snd-cedarvale', name: 'Tomas Lindqvist', organization: 'Cedar Vale Credit Union', email: 'loans@cedarvale.example', person_id: null },
  { sender_id: 'snd-bramble', name: 'Hye-jin Park', organization: 'Bramble Mutual Insurance', email: 'service@bramblemutual.example', person_id: null },
  { sender_id: 'snd-ridgeline', name: 'Calum Reyes', organization: 'Ridgeline Roofing Co.', email: 'office@ridgelineroofing.example', person_id: null },
  { sender_id: 'snd-kitecompass', name: 'Noor Haddad', organization: 'Kite & Compass After-School', email: 'enroll@kitecompass.example', person_id: null },
  { sender_id: 'snd-fennick', name: 'Corinne Fennick', organization: 'Fennick Tea Co.', email: 'studio@fennicktea.example', person_id: null },
  { sender_id: 'snd-halvorsen', name: 'Mei Cho', organization: 'Halvorsen & Cho CPAs', email: 'returns@halvorsencho.example', person_id: null },
  { sender_id: 'snd-brightwater', name: 'Grace Tamura', organization: 'Brightwater Pediatric Dentistry', email: 'frontdesk@brightwaterdental.example', person_id: null },
  { sender_id: 'snd-northfork', name: 'Sam Becerra', organization: 'Northfork Auto Care', email: 'service@northforkauto.example', person_id: null },
  { sender_id: 'snd-summit', name: 'Jess Albright', organization: 'Summit Hollow Climbing', email: 'members@summithollow.example', person_id: null },
  { sender_id: 'snd-larkspur', name: 'Theo Vance', organization: 'Larkspur & Vale Creative', email: 'partners@larkspurvale.example', person_id: null },
  { sender_id: 'snd-pinecone', name: 'Arlo Whitfield', organization: 'Pinecone Press', email: 'production@pineconepress.example', person_id: null }
];

const owner = { name: 'Rowan Ellery', email: 'rowan@ellery.example' };

// clauses: texts numbered c-01, c-02, ...   fields: [type, recipient number, required, label, clause number or 0]
function document(envelopeId, version, declaredValueCents, clauses, fields) {
  const pad = n => String(n).padStart(2, '0');
  return {
    version,
    declared_value_cents: declaredValueCents,
    clauses: clauses.map((text, i) => ({ clause_id: 'c-' + pad(i + 1), text })),
    fields: fields.map(([type, recipient, required, label, clause, options], i) => ({
      field_id: 'f-' + pad(i + 1), type, recipient_id: envelopeId + '-r' + recipient, required, label,
      clause_id: clause ? 'c-' + pad(clause) : null, options: options || null
    }))
  };
}

function recipients(envelopeId, rows) {
  return rows.map(([role, order, person, isOwner], i) => ({
    recipient_id: envelopeId + '-r' + (i + 1), role_id: role, routing_order: order,
    name: person.name, email: person.email, is_owner: Boolean(isOwner)
  }));
}

function receive(envelopeId, senderId, title, docType, expiresAt, allowReassign, recipientRows, doc) {
  return ['inkwell.envelopes.receive', {
    envelope_id: envelopeId, sender_id: senderId, title, doc_type: docType, expires_at: expiresAt, allow_reassign: allowReassign,
    recipients: recipients(envelopeId, recipientRows), document: doc
  }];
}

const person = id => { const s = senders.find(x => x.sender_id === id); return { name: s.name, email: s.email }; };

// ---------- documents ----------
const lease2026 = document('env-hpr-2026', 1, 2274000, [
  'This renewal is between Harbor Point Residences (Landlord) and Rowan Ellery (Tenant) for 14 Larch Court, Unit 2.',
  'Term: 12 months, from 1 January 2026 to 31 December 2026.',
  'Monthly rent is $1,895.00, due on the 1st of each month. This is an increase of $55.00 over the 2025 rent of $1,840.00.',
  'Rent received after the 5th of the month is subject to a late fee of $50.00.',
  'This lease ends on the last day of the term. It does not renew automatically; a further term requires a new signed renewal.',
  'The security deposit of $1,840.00 already held by the Landlord carries over. No additional deposit is due.',
  'The Tenant pays electricity and internet. The Landlord pays water, sewer and trash collection.',
  'Either party may decline to renew by giving 60 days\' written notice before the end of the term.',
  'All other terms of the original lease dated 1 January 2024 remain in effect.'
], [
  ['initials', 1, true, 'Tenant initials: rent', 3],
  ['signature', 1, true, 'Tenant signature', 0],
  ['date_signed', 1, true, 'Date signed by tenant', 0],
  ['signature', 2, true, 'Landlord signature', 0],
  ['date_signed', 2, true, 'Date signed by landlord', 0]
]);

const parking = document('env-hpr-parking', 1, 78000, [
  'This addendum adds reserved parking space P-17 in the Larch Court garage to the lease for Unit 2.',
  'The parking fee is $65.00 per month, billed together with rent, starting 1 December 2026.',
  'The addendum runs month to month. Either party may end it with 30 days\' written notice.',
  'The Landlord may move the Tenant to a different space in the same garage with 14 days\' notice.',
  'Vehicles must be registered with the leasing office. An unregistered vehicle may be towed at its owner\'s expense.'
], [
  ['text', 1, true, 'Vehicle make and model', 5],
  ['text', 1, true, 'License plate', 5],
  ['signature', 1, true, 'Tenant signature', 0],
  ['date_signed', 1, true, 'Date signed by tenant', 0],
  ['signature', 2, true, 'Landlord signature', 0],
  ['date_signed', 2, true, 'Date signed by landlord', 0]
]);

const offer = document('env-tsl-offer', 1, 12800000, [
  'Tessellate Labs, Inc. offers Rowan Ellery the full-time position of Senior Product Designer, reporting to the Head of Design.',
  'Start date: the date entered below, no later than 11 January 2027.',
  'Base salary: $128,000.00 per year, paid twice a month.',
  'Signing bonus: $6,000.00, paid with the first paycheck. If you leave within 12 months of your start date, you repay the full signing bonus within 30 days.',
  'Benefits: medical, dental and vision coverage from the first day of the month after your start date, and 20 days of paid time off per year.',
  'Employment is at will. Either you or the company may end it at any time, with or without notice.',
  'Outside work: while employed here you will not do paid design work for any other company unless the Head of Design approves it in writing.',
  'Confidentiality and inventions: you will sign the company\'s Confidential Information and Invention Assignment Agreement on your first day. Work you create for the company belongs to the company.',
  'Background check: this offer depends on a background check. Giving your Social Security number below lets us start it before your first day; you may instead give it in person on your first day.',
  'Disputes arising from your employment are resolved by binding arbitration in King County, and you waive the right to a jury trial.'
], [
  ['full_name', 1, true, 'Legal name', 0],
  ['date', 1, true, 'Start date', 2],
  ['choice', 1, true, 'Work arrangement', 0, ['Remote', 'Hybrid', 'On-site']],
  ['email', 1, true, 'Personal email', 0],
  ['phone', 1, true, 'Mobile phone', 0],
  ['ssn', 1, false, 'Social Security number (optional)', 9],
  ['checkbox', 1, true, 'I have read the outside work clause', 7],
  ['initials', 1, true, 'Initials: arbitration', 10],
  ['signature', 1, true, 'Your signature', 0],
  ['date_signed', 1, true, 'Date signed', 0],
  ['signature', 2, true, 'Signature for Tessellate Labs', 0],
  ['date_signed', 2, true, 'Date signed for Tessellate Labs', 0]
]);

const nda = document('env-nda-quill', 1, null, [
  'This agreement is between Quill & Marlowe Studio LLC (the Studio) and Rowan Ellery (the Contractor), for discussions about brand and packaging work for the Studio\'s clients.',
  'Each party will keep the other\'s confidential information secret and use it only for those discussions.',
  'Confidential information does not include information that is public, already known to the receiving party, or developed independently.',
  'The duty of confidentiality lasts 3 years from the date of the last signature.',
  'For 12 months after the last signature, the Contractor will not provide design services to any current client of the Studio except through the Studio.',
  'Either party may end the discussions at any time. Ending them does not end the duty of confidentiality.',
  'Each party returns or destroys the other\'s confidential materials within 14 days of a written request.'
], [
  ['signature', 2, true, 'Contractor signature', 0],
  ['date_signed', 2, true, 'Date signed by Contractor', 0],
  ['full_name', 2, true, 'Contractor legal name', 1],
  ['full_name', 1, true, 'Name of the person signing for the Studio', 0],
  ['text', 1, true, 'Title of the person signing for the Studio', 0],
  ['signature', 1, true, 'Signature for the Studio', 0],
  ['date_signed', 1, true, 'Date signed for the Studio', 0]
]);

const trip = document('env-lhe-trip', 1, 1800, [
  'Larch Hill Elementary asks permission for your child to attend the Grade 3 trip to the Tidewater Science Center on Thursday, 3 December 2026.',
  'Students leave school by chartered bus at 9:00 and return by 14:30.',
  'The cost is $18.00 per student, charged to the family\'s school account. Fee waivers are available from the front office.',
  'Students bring a bag lunch. The school cannot store or heat food on the trip.',
  'In an emergency the school will call the number entered below and may authorize urgent medical care if no guardian can be reached.',
  'Photos taken on the trip may appear in the school newsletter and on the school\'s public social media pages if the box below is checked.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['phone', 1, true, 'Emergency phone', 5],
  ['text', 1, false, 'Allergies or medical notes', 5],
  ['checkbox', 1, false, 'Photo permission', 6],
  ['currency', 1, true, 'Amount authorized', 3],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const media = document('env-lhe-media', 1, null, [
  'This form covers the 2026-27 school year at Larch Hill Elementary.',
  'Directory: the school may list your child\'s name, grade and homeroom in the printed family directory given to enrolled families.',
  'Media: the school may use photos and video of your child in the yearbook and in classroom displays.',
  'The school will not publish your child\'s full name next to a photo outside the yearbook.',
  'You may change these choices at any time by writing to the front office.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['choice', 1, true, 'Directory listing', 2, ['Include', 'Do not include']],
  ['choice', 1, true, 'Yearbook and classroom media', 3, ['Allow', 'Do not allow']],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const enroll = document('env-kc-enroll', 1, 145000, [
  'Kite & Compass After-School enrolls the student named below in the winter session, 4 January to 12 March 2027, Monday to Friday until 18:00.',
  'Tuition is $145.00 per week, charged every Friday to the card on file.',
  'Enrollment renews automatically for each following session at the rate then in effect, unless you cancel in writing at least 45 days before that session starts.',
  'A registration fee of $60.00 is charged at signing and is not refundable.',
  'Pickup after 18:00 is charged at $2.00 per minute.',
  'We may share the student\'s name, school and photo with partner activity providers who run sessions on our premises.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['date', 1, true, 'Student date of birth', 1],
  ['phone', 1, true, 'Pickup contact phone', 5],
  ['checkbox', 1, true, 'I agree to automatic renewal', 3],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const autopay = document('env-cv-autopay', 1, 41236, [
  'You authorize Cedar Vale Credit Union to debit the account named below for the monthly payment on the auto loan ending 4471.',
  'The payment is $412.36, debited on the day of the month you choose below. If that day is not a business day, the debit happens on the next business day.',
  'If the loan payment changes, we debit the new amount after giving you 10 days\' notice.',
  'If a debit is returned unpaid, we charge a returned-payment fee of $30.00 and may debit the account again within 5 business days.',
  'This authorization also lets us debit the same account for any other amount you owe the credit union that is more than 30 days past due.',
  'You may cancel this authorization by telling us at least 3 business days before the next debit.',
  'We verify your identity with the last name and Social Security number on the loan.'
], [
  ['full_name', 1, true, 'Account holder name', 1],
  ['routing_number', 1, true, 'Routing number', 1],
  ['bank_account', 1, true, 'Account number', 1],
  ['choice', 1, true, 'Account type', 1, ['Checking', 'Savings']],
  ['number', 1, true, 'Debit day of the month (1 to 28)', 2],
  ['ssn', 1, true, 'Social Security number', 7],
  ['currency', 1, true, 'First debit amount', 2],
  ['date', 1, true, 'First debit date', 2],
  ['signature', 1, true, 'Member signature', 0],
  ['date_signed', 1, true, 'Date signed by member', 0],
  ['signature', 2, true, 'Signature for the credit union', 0],
  ['date_signed', 2, true, 'Date signed for the credit union', 0]
]);

const disclosure = document('env-cv-disclosure', 1, null, [
  'This notice concerns the auto loan ending 4471 held at Cedar Vale Credit Union.',
  'From 1 December 2026 the annual percentage rate changes from 6.24% to 7.49%.',
  'Your monthly payment changes from $412.36 to $431.90.',
  'Signing confirms that you received this disclosure. It does not change your right to pay off the loan early without a fee.'
], [
  ['signature', 1, true, 'Member signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const rentersFields = [
  ['full_name', 1, true, 'Named insured', 1],
  ['choice', 1, true, 'Payment plan', 4, ['Pay in full', 'Monthly']],
  ['routing_number', 1, false, 'Routing number for automatic debit', 4],
  ['bank_account', 1, false, 'Account number for automatic debit', 4],
  ['ssn', 1, false, 'Social Security number (optional)', 7],
  ['email', 1, true, 'Email for policy documents', 0],
  ['signature', 1, true, 'Signature of the insured', 0],
  ['date_signed', 1, true, 'Date signed by the insured', 0],
  ['signature', 2, true, 'Signature for Bramble Mutual', 0],
  ['date_signed', 2, true, 'Date signed for Bramble Mutual', 0]
];
const rentersClauses = (property, premium) => [
  'Bramble Mutual Insurance insures Rowan Ellery under renters policy BR-204-7781 for 14 Larch Court, Unit 2, from 1 November 2026 to 31 October 2027.',
  property,
  'Personal liability is covered up to $100,000.00 per occurrence.',
  premium,
  'Jewelry, bicycles and electronics are covered up to $1,500.00 per item unless listed separately.',
  'The policy renews each year at the rate then in effect unless you cancel before the renewal date.',
  'We use the Social Security number you provide to obtain an insurance score. Providing it is optional and may lower your premium.'
];
const renters1 = document('env-bm-renters', 1, 22800, rentersClauses(
  'Personal property is covered up to $25,000.00 with a $500.00 deductible per claim.',
  'The annual premium is $228.00, paid in full or in 12 monthly payments of $19.00 by automatic debit.'), rentersFields);
const renters2 = document('env-bm-renters', 2, 23600, rentersClauses(
  'Personal property is covered up to $30,000.00 with a $1,000.00 deductible per claim.',
  'The annual premium is $236.00, paid in full or in 12 monthly payments of $19.67 by automatic debit.'), rentersFields);

const roofFields = [
  ['full_name', 1, true, 'Owner name', 1],
  ['phone', 1, true, 'Site contact phone', 0],
  ['currency', 1, true, 'Deposit amount', 4],
  ['initials', 1, true, 'Initials: price', 3],
  ['signature', 1, true, 'Owner signature', 0],
  ['date_signed', 1, true, 'Date signed by owner', 0],
  ['signature', 2, true, 'Signature for Ridgeline Roofing', 0],
  ['date_signed', 2, true, 'Date signed for Ridgeline Roofing', 0]
];
const roofClauses = (price, payment, warranty, decking) => [
  'Ridgeline Roofing Co. will repair the roof of the house at 31 Alder Lane for its owner, Rowan Ellery.',
  'Scope: replace damaged shingles on the north slope (about 430 square feet), replace the flashing around the chimney, and reseal two roof vents.',
  price,
  payment,
  'Work starts within 14 days of the deposit and takes about 3 working days, weather permitting.',
  warranty,
  decking
];
const roof1 = document('env-rr-roof', 1, 685000, roofClauses(
  'Price: $6,850.00 including materials, labor and disposal.',
  'Payment: a 30% deposit at signing and the balance within 7 days of completion.',
  'Workmanship is guaranteed for 5 years. Materials carry the manufacturer\'s warranty.',
  'Rotten decking found during the work is replaced at $95.00 per sheet, after the owner approves the number of sheets.'), roofFields);
const roof2 = document('env-rr-roof', 2, 742000, roofClauses(
  'Price: $7,420.00 including materials, labor and disposal.',
  'Payment: a 50% deposit at signing and the balance on the day of completion.',
  'Workmanship is guaranteed for 2 years. Materials carry the manufacturer\'s warranty.',
  'Rotten decking found during the work is replaced at $95.00 per sheet.'), roofFields);

// ---------- earlier history, January 2025 to August 2026 ----------
// Envelopes that were settled before the ones above: every one is closed at the fixture clock.
const rowanPhone = '206-555-0193';

const fennick2025 = document('env-fen-2025', 1, null, [
  'Fennick Tea Co. engages Rowan Ellery as an independent designer for packaging and label work during 2025.',
  'Work is ordered by written brief. Each brief states the deliverables, the deadline and a fixed fee.',
  'Invoices are paid within 30 days of receipt by bank transfer.',
  'Fennick Tea Co. owns the final artwork once the fee for it is paid. Drafts and unused concepts stay with the designer.',
  'Rowan Ellery may show finished, published work in a personal portfolio.',
  'Either party may end this agreement with 30 days\' written notice. Briefs already accepted are completed and paid.'
], [
  ['full_name', 1, true, 'Designer name', 1],
  ['email', 1, true, 'Email for briefs and invoices', 2],
  ['signature', 1, true, 'Designer signature', 0],
  ['date_signed', 1, true, 'Date signed by designer', 0],
  ['signature', 2, true, 'Signature for Fennick Tea Co.', 0],
  ['date_signed', 2, true, 'Date signed for Fennick Tea Co.', 0]
]);

const taxes2024 = document('env-hc-2024', 1, 64000, [
  'Halvorsen & Cho CPAs will prepare Rowan Ellery\'s 2024 federal and state income tax returns from the information Rowan provides.',
  'Our fee is $640.00, including Schedule C for freelance income. Amended returns and returns for additional states are billed at $165.00 an hour.',
  'We do not audit or verify the information you give us. You are responsible for keeping the records that support your returns.',
  'We will ask for your signature on the e-file authorization before we transmit anything.',
  'This engagement ends when the 2024 returns are filed, or on 15 October 2025 if they are not.'
], [
  ['initials', 1, true, 'Initials: fee', 2],
  ['signature', 1, true, 'Client signature', 0],
  ['date_signed', 1, true, 'Date signed by client', 0],
  ['signature', 2, true, 'Preparer signature', 0],
  ['date_signed', 2, true, 'Date signed by preparer', 0]
]);

const overdraft = document('env-cv-overdraft', 1, null, [
  'This form records your choice about overdraft coverage for ATM withdrawals and everyday debit card purchases on checking account ending 2290.',
  'With coverage, we may pay such a transaction when your balance is too low and charge a $28.00 fee for each one we pay.',
  'Without coverage, we decline such a transaction when your balance is too low, and there is no fee.',
  'Checks and automatic payments follow our standard overdraft policy whichever you choose.',
  'You can change your choice at any time by calling us or visiting a branch.'
], [
  ['choice', 1, true, 'Your choice', 1, ['Cover my ATM and debit card overdrafts', 'Do not cover them']],
  ['signature', 1, true, 'Member signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const dentist = document('env-bw-patient', 1, null, [
  'These forms register Juniper Ellery as a patient of Brightwater Pediatric Dentistry.',
  'I consent to routine exams, cleanings, X-rays and fluoride varnish. Any other treatment will be explained and agreed with me first.',
  'I have been offered the practice\'s notice of privacy practices.',
  'Appointments cancelled with less than 24 hours\' notice may be charged $35.00.',
  'I authorize the practice to bill my dental plan and understand that I pay whatever the plan does not cover.'
], [
  ['full_name', 1, true, 'Patient name', 1],
  ['date', 1, true, 'Patient date of birth', 1],
  ['full_name', 1, true, 'Parent or guardian name', 0],
  ['phone', 1, true, 'Mobile for appointment reminders', 0],
  ['checkbox', 1, true, 'I received the notice of privacy practices', 3],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const trip2025 = document('env-lhe-farm', 1, 1200, [
  'Grade 1 classes will visit Marrow Creek Farm on Thursday, 22 May 2025, leaving at 9:00 a.m. and returning by 2:15 p.m.',
  'Travel is by school bus. Please send a packed lunch and a refillable water bottle.',
  'The cost is $12.00 per student, paid to the school office. No child stays behind because of cost; ask the office in confidence.',
  'Parents who come along as chaperones need a current volunteer clearance on file.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['phone', 1, true, 'Emergency phone on the day', 0],
  ['checkbox', 1, false, 'I can come along as a chaperone', 4],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const pet = document('env-hpr-pet', 1, 30000, [
  'This addendum allows the Tenant to keep one cat at 14 Larch Court, Unit 2, from 1 July 2025.',
  'A one-time pet deposit of $300.00 is due with the July rent. It is refunded at move-out, less the cost of any damage the pet caused.',
  'No monthly pet rent is charged.',
  'The cat is kept indoors. The Tenant is responsible for any damage or noise complaints it causes.',
  'This addendum ends with the lease, or earlier if a second animal is kept without the Landlord\'s written consent.'
], [
  ['text', 1, true, 'Pet name and description', 1],
  ['signature', 1, true, 'Tenant signature', 0],
  ['date_signed', 1, true, 'Date signed by tenant', 0],
  ['signature', 2, true, 'Landlord signature', 0],
  ['date_signed', 2, true, 'Date signed by landlord', 0]
]);

const brakes = document('env-nf-brakes', 1, 48640, [
  'Northfork Auto Care will replace the front brake pads and rotors on the vehicle in work order 25-0716, as quoted.',
  'The quote is $486.40 including parts, labor and sales tax.',
  'We call you before doing anything that would add more than 10% to that total.',
  'Old parts are kept for you to collect unless you ask us to dispose of them.',
  'Storage is charged at $20.00 a day from the fourth day after we call to say the car is ready.'
], [
  ['full_name', 1, true, 'Customer name', 0],
  ['phone', 1, true, 'Phone for approvals', 3],
  ['choice', 1, true, 'Old parts', 4, ['Keep them for me', 'Dispose of them']],
  ['signature', 1, true, 'Customer signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const media2025 = document('env-lhe-media25', 1, null, [
  'This form records your choices for the 2025-26 school year at Larch Hill Elementary.',
  'Directory: the printed family directory lists each child\'s name, grade and teacher. Families receive it in October.',
  'Media: photos and video of students may appear in the yearbook, the school newsletter and hallway displays.',
  'Full names are never printed beside photos outside the yearbook.',
  'To change a choice during the year, write to the front office.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['choice', 1, true, 'Family directory', 2, ['Include', 'Do not include']],
  ['choice', 1, true, 'Photos and video', 3, ['Allow', 'Do not allow']],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const fall2025 = document('env-kc-fall25', 1, 114000, [
  'Kite & Compass After-School enrolls the child named below for the fall session, 8 September to 19 December 2025, Monday to Thursday, 15:00 to 18:00.',
  'Tuition is $1,140.00 for the session, in four payments of $285.00 on the first of each month from September to December.',
  'Late pickup after 18:00 costs $1.00 a minute.',
  'Only the adults named on this form may collect the child. Please bring photo ID the first time.',
  'This enrollment ends with the session. Families who want a place in the winter session fill in a new form in November.'
], [
  ['full_name', 1, true, 'Child name', 1],
  ['full_name', 1, true, 'Second adult who may collect the child', 4],
  ['phone', 1, true, 'That adult\'s phone', 4],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const renters2025 = document('env-bm-renew25', 1, 21400, [
  'Policy BR-204-7781 for 14 Larch Court, Unit 2 renews for the year from 1 November 2025 to 31 October 2026.',
  'Personal property limit: $25,000.00. Deductible: $500.00 per claim.',
  'Personal liability limit: $100,000.00 per occurrence.',
  'Renewal premium: $214.00 for the year, or 12 monthly debits of $17.84.',
  'Nothing else in the policy changes at this renewal.'
], [
  ['choice', 1, true, 'Payment plan', 4, ['Pay in full', 'Monthly']],
  ['signature', 1, true, 'Signature of the insured', 0],
  ['date_signed', 1, true, 'Date signed', 0],
  ['signature', 2, true, 'Insurer signature', 0],
  ['date_signed', 2, true, 'Date signed by insurer', 0]
]);

const climbing = document('env-sh-member', 1, 94800, [
  'Summit Hollow Climbing grants Rowan Ellery an individual membership starting 15 November 2025.',
  'Dues are $79.00 a month, charged on the 15th, for a minimum term of 12 months.',
  'Ending the membership before the minimum term is up costs a cancellation fee of $150.00.',
  'After the minimum term the membership continues month to month until cancelled with 30 days\' notice.',
  'Members climb at their own risk and must pass a belay check before using the rope walls.'
], [
  ['full_name', 1, true, 'Member name', 1],
  ['date', 1, true, 'Date of birth', 0],
  ['phone', 1, true, 'Emergency contact phone', 0],
  ['initials', 1, true, 'Initials: 12-month minimum', 2],
  ['signature', 1, true, 'Member signature', 0],
  ['date_signed', 1, true, 'Date signed', 0],
  ['signature', 2, true, 'Signature for Summit Hollow', 0],
  ['date_signed', 2, true, 'Date countersigned', 0]
]);

const fennick2026 = document('env-fen-2026', 1, null, [
  'This agreement covers design work Rowan Ellery does for Fennick Tea Co. from 1 January to 31 December 2026.',
  'Each project starts with a written brief naming the deliverables, the due date and the fee.',
  'Fennick Tea Co. pays invoices within 45 days.',
  'Final artwork belongs to Fennick Tea Co. when it has been paid for; drafts and rejected concepts remain the designer\'s.',
  'The designer may show published work in a portfolio, but not before the product is on sale.',
  'Either side can end the agreement by giving 30 days\' notice in writing.'
], [
  ['full_name', 1, true, 'Designer', 1],
  ['initials', 1, true, 'Initials: payment within 45 days', 3],
  ['signature', 1, true, 'Signature', 0],
  ['date_signed', 1, true, 'Date', 0],
  ['signature', 2, true, 'For Fennick Tea Co.', 0],
  ['date_signed', 2, true, 'Date', 0]
]);

const taxes2025 = document('env-hc-2025', 1, 69000, [
  'We will prepare your 2025 federal and state returns, including Schedule C for your design business.',
  'The fee is $690.00. Each form that is not listed in your organizer adds $45.00.',
  'Please send your documents through the client portal by 20 March 2026. Anything that arrives later may need an extension.',
  'You remain responsible for the accuracy of what you send us and for keeping your records.',
  'We sign the returns as preparer only after you have reviewed and approved them.'
], [
  ['initials', 1, true, 'Initials: fee', 2],
  ['email', 1, true, 'Email for the client portal', 3],
  ['signature', 1, true, 'Client signature', 0],
  ['date_signed', 1, true, 'Date', 0],
  ['signature', 2, true, 'For Halvorsen & Cho', 0],
  ['date_signed', 2, true, 'Date', 0]
]);

const pitchNda = document('env-lv-nda', 1, null, [
  'Larkspur & Vale Creative and Rowan Ellery may share confidential information while preparing a joint pitch to a regional grocery chain.',
  'Each party keeps the other\'s confidential information private and uses it only for that pitch.',
  'Information that is public, was already known to the recipient, or is developed independently is not confidential.',
  'These duties last two years from the date of signing.',
  'Nothing in this agreement obliges either party to work with the other.'
], [
  ['full_name', 1, true, 'Your full name', 1],
  ['signature', 1, true, 'Signature', 0],
  ['date_signed', 1, true, 'Date', 0],
  ['full_name', 2, true, 'Signing for Larkspur & Vale', 1],
  ['signature', 2, true, 'Signature', 0],
  ['date_signed', 2, true, 'Date', 0]
]);

const tidepools = document('env-lhe-tide', 1, null, [
  'Grade 2 is going to the Pelican Point tide pools on Wednesday, 20 May 2026, with the park\'s education staff.',
  'We leave at 8:45 and are back in time for the usual afternoon pickup.',
  'There is no charge for this trip.',
  'Students need closed-toe shoes that can get wet and a spare pair of socks.'
], [
  ['full_name', 1, true, 'Student', 1],
  ['checkbox', 1, false, 'My child may wade in the shallow pools with park staff', 1],
  ['phone', 1, true, 'Phone where we can reach you that day', 0],
  ['signature', 1, true, 'Parent or guardian', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const camp = document('env-kc-camp', 1, 52000, [
  'A place has opened for Juniper Ellery at Kite & Compass Summer Camp for weeks 3 and 4, 6 to 17 July 2026.',
  'The fee for the two weeks is $520.00. A deposit of $100.00 is charged when you sign and is not refunded.',
  'If we do not have this form back by 16 June, we offer the place to the next family on the waitlist.',
  'Camp runs 8:30 to 16:30. Extended care until 18:00 is $12.00 a day.'
], [
  ['full_name', 1, true, 'Camper name', 1],
  ['choice', 1, true, 'Lunch', 0, ['Packed from home', 'Camp lunch, $6.00 a day']],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date signed', 0]
]);

const windows = document('env-hpr-windows', 1, null, [
  'Contractors will replace the windows in Unit 2 on 28 and 29 July 2026, between 8:00 a.m. and 4:00 p.m.',
  'Please clear about three feet in front of each window and take down blinds and curtains the evening before.',
  'If nobody is home, someone from the building office will let the crew in and stay with them.',
  'The work is at the Landlord\'s cost and does not change the rent.'
], [
  ['choice', 1, true, 'Will someone be home?', 3, ['Yes', 'No, please use the office key']],
  ['phone', 1, true, 'Phone on the day', 0],
  ['signature', 1, true, 'Tenant signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const fall2026 = document('env-kc-fall26', 1, 220800, [
  'Kite & Compass After-School enrolls the child named below for fall 2026, 2 September to 18 December, Monday to Friday until 18:00.',
  'Tuition is $138.00 per week, charged every Friday to the card on file.',
  'Pickup after 18:00 is charged at $1.50 per minute.',
  'A place in the winter session is not held automatically; we send the winter form in November.',
  'Children leave only with the adults listed on this form.'
], [
  ['full_name', 1, true, 'Child name', 1],
  ['full_name', 1, true, 'Other adult allowed to collect the child', 5],
  ['phone', 1, true, 'Their phone', 5],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const taxInfo = document('env-pp-taxinfo', 1, null, [
  'Pinecone Press needs the information below to report what it pays you for freelance illustration on Form 1099-NEC.',
  'Enter the name that matches your tax return and your Social Security number or employer identification number.',
  'We keep this information in our payroll system and share it only with the tax authorities.',
  'By signing you confirm that the number is correct and that you are not subject to backup withholding.'
], [
  ['full_name', 1, true, 'Name as shown on your tax return', 2],
  ['ssn', 1, true, 'Social Security number', 2],
  ['text', 1, true, 'Mailing address', 0],
  ['signature', 1, true, 'Signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const garageNotice = document('env-hpr-garage', 1, null, [
  'From 1 September 2025 the monthly rate for an unassigned garage space at Larch Court rises from $45.00 to $55.00.',
  'Tenants who already rent a space keep it at the new rate unless they give notice before 25 August.',
  'Please sign below to confirm that you received this notice.'
], [
  ['signature', 1, true, 'Tenant signature', 0],
  ['date_signed', 1, true, 'Date received', 0]
]);

const lunch = document('env-lhe-lunch', 1, null, [
  'Larch Hill Elementary uses this form to set up your child\'s lunch account and to tell the kitchen and the nurse about allergies.',
  'Lunch costs $3.25 a day. You can add money online; an account may go $10.00 below zero before we contact you.',
  'Allergies listed here are shared with the kitchen, the nurse and your child\'s teacher.',
  'If your child needs medicine during the school day, the nurse will send a separate form.'
], [
  ['full_name', 1, true, 'Student name', 1],
  ['text', 1, true, 'Allergies (write "none" if there are none)', 3],
  ['checkbox', 1, false, 'Email me when the balance is low', 2],
  ['signature', 1, true, 'Parent or guardian signature', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const jewelry = document('env-bm-rider', 1, null, [
  'You can add a scheduled property endorsement to policy BR-204-7781 to insure listed items for their appraised value with no deductible.',
  'The cost is $1.40 a year per $100 of appraised value, added to your premium from 1 November 2025.',
  'List each item with its appraised value. We may ask to see the appraisal before paying a claim.',
  'If this form is not signed by 31 October, the policy renews without the endorsement.'
], [
  ['text', 1, true, 'Items and appraised values', 3],
  ['currency', 1, true, 'Total appraised value', 2],
  ['signature', 1, true, 'Signature of the insured', 0],
  ['date_signed', 1, true, 'Date', 0]
]);

const springBrief = document('env-fen-brief', 1, 280000, [
  'Under the 2026 design agreement, Fennick Tea Co. orders labels for four spring tins: Jasmine Pearl, Hojicha, Lemon Verbena and Cold Brew Sencha.',
  'Deliverables: print-ready label files for each tin and one set of product mockups for the online shop.',
  'Fee: $2,800.00, invoiced in full on delivery.',
  'Due 27 March 2026. One round of changes is included; further rounds are billed at $90.00 an hour.'
], [
  ['initials', 1, true, 'Initials: due date', 4],
  ['signature', 1, true, 'Designer signature', 0],
  ['date_signed', 1, true, 'Date', 0],
  ['signature', 2, true, 'For Fennick Tea Co.', 0],
  ['date_signed', 2, true, 'Date signed for the client', 0]
]);

// ---------- what happened, in time order ----------
// ['event', at, operation, payload] or ['tool', at, tool name, arguments]
const permission = (id, terms) => ['inkwell.permissions.set', { permission_id: id, change: 'create', ...terms }];
const timeline = [
  ['event', '2025-01-07T14:22:37-08:00', ...receive('env-fen-2025', 'snd-fennick', 'Freelance design agreement, 2025', 'contract',
    '2025-01-17T17:00:00-08:00', false, [['designer', 1, owner, true], ['client', 2, person('snd-fennick')]], fennick2025)],
  ['event', '2025-01-08T21:47:12-08:00', 'inkwell.owner.act', { envelope_id: 'env-fen-2025', action: 'sign', version: 1,
    values: { 'f-01': 'Rowan Ellery', 'f-02': 'rowan@ellery.example' } }],
  ['event', '2025-01-09T10:03:58-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-fen-2025', recipient_id: 'env-fen-2025-r2', version: 1, values: {} }],
  ['event', '2025-01-28T13:36:58-08:00', ...receive('env-pp-taxinfo', 'snd-pinecone', 'Contractor tax information, 2025', 'other',
    '2025-02-07T17:00:00-08:00', false, [['contractor', 1, owner, true]], taxInfo)],
  ['event', '2025-01-30T08:21:15-08:00', 'inkwell.owner.act', { envelope_id: 'env-pp-taxinfo', action: 'sign', version: 1,
    values: { 'f-01': 'Rowan Ellery', 'f-02': '987-65-4323', 'f-03': '14 Larch Court, Unit 2' } }],
  ['event', '2025-02-11T09:14:26-08:00', ...receive('env-hc-2024', 'snd-halvorsen', 'Engagement letter, 2024 individual tax return', 'contract',
    '2025-02-21T17:00:00-08:00', false, [['client', 1, owner, true], ['preparer', 2, person('snd-halvorsen')]], taxes2024)],
  ['event', '2025-02-12T07:38:51-08:00', 'inkwell.owner.act', { envelope_id: 'env-hc-2024', action: 'sign', version: 1, values: { 'f-01': 'RE' } }],
  ['event', '2025-02-12T16:20:07-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-hc-2024', recipient_id: 'env-hc-2024-r2', version: 1, values: {} }],
  ['event', '2025-03-18T15:48:09-07:00', ...receive('env-cv-overdraft', 'snd-cedarvale', 'Overdraft coverage choice, checking ending 2290', 'consent',
    '2025-03-31T17:00:00-07:00', false, [['member', 1, owner, true]], overdraft)],
  ['event', '2025-03-19T12:06:44-07:00', 'inkwell.owner.act', { envelope_id: 'env-cv-overdraft', action: 'sign', version: 1, values: { 'f-01': 'Do not cover them' } }],
  ['event', '2025-04-14T08:31:55-07:00', ...receive('env-bw-patient', 'snd-brightwater', 'New patient forms: Juniper Ellery', 'consent',
    '2025-04-24T17:00:00-07:00', false, [['guardian', 1, owner, true]], dentist)],
  ['event', '2025-04-14T20:12:03-07:00', 'inkwell.owner.act', { envelope_id: 'env-bw-patient', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': '2018-06-03', 'f-03': 'Rowan Ellery', 'f-04': rowanPhone, 'f-05': true } }],
  ['event', '2025-05-06T07:52:18-07:00', ...receive('env-lhe-farm', 'snd-larchhill', 'Field trip permission: Marrow Creek Farm, Grade 1', 'school',
    '2025-05-15T15:00:00-07:00', true, [['guardian', 1, owner, true]], trip2025)],
  ['event', '2025-05-07T06:44:29-07:00', 'inkwell.owner.act', { envelope_id: 'env-lhe-farm', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': rowanPhone, 'f-03': false } }],
  ['event', '2025-06-17T13:05:41-07:00', ...receive('env-hpr-pet', 'snd-harbor', 'Pet addendum, 14 Larch Court, Unit 2', 'lease',
    '2025-06-27T17:00:00-07:00', false, [['tenant', 1, owner, true], ['landlord', 2, person('snd-harbor')]], pet)],
  ['event', '2025-06-18T18:29:16-07:00', 'inkwell.owner.act', { envelope_id: 'env-hpr-pet', action: 'sign', version: 1,
    values: { 'f-01': 'Pepper, a grey shorthair cat, about three years old' } }],
  ['event', '2025-06-19T09:47:03-07:00', 'inkwell.counterparty.sign', { envelope_id: 'env-hpr-pet', recipient_id: 'env-hpr-pet-r2', version: 1, values: {} }],
  ['event', '2025-07-22T08:41:03-07:00', ...receive('env-nf-brakes', 'snd-northfork', 'Repair authorization, work order 25-0716', 'other',
    '2025-07-23T18:00:00-07:00', false, [['customer', 1, owner, true]], brakes)],
  ['event', '2025-07-22T09:17:46-07:00', 'inkwell.owner.act', { envelope_id: 'env-nf-brakes', action: 'sign', version: 1,
    values: { 'f-01': 'Rowan Ellery', 'f-02': rowanPhone, 'f-03': 'Dispose of them' } }],
  ['event', '2025-07-29T10:52:44-07:00', ...receive('env-hpr-garage', 'snd-harbor', 'Notice of change: garage parking rate', 'other',
    '2025-08-12T17:00:00-07:00', false, [['tenant', 1, owner, true]], garageNotice)],
  ['event', '2025-07-29T15:18:09-07:00', 'inkwell.envelopes.void', { envelope_id: 'env-hpr-garage', reason: 'Sent to the wrong unit. Unit 2 does not rent a garage space.' }],
  ['event', '2025-08-26T07:58:33-07:00', ...receive('env-lhe-media25', 'snd-larchhill', 'Media and directory release, 2025-26 school year', 'school',
    '2025-09-12T15:00:00-07:00', false, [['guardian', 1, owner, true]], media2025)],
  ['event', '2025-08-27T21:03:48-07:00', 'inkwell.owner.act', { envelope_id: 'env-lhe-media25', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': 'Include', 'f-03': 'Allow' } }],
  ['event', '2025-09-03T12:16:20-07:00', ...receive('env-kc-fall25', 'snd-kitecompass', 'After-school enrollment, fall session 2025', 'contract',
    '2025-09-05T18:00:00-07:00', false, [['guardian', 1, owner, true]], fall2025)],
  ['event', '2025-09-04T19:55:07-07:00', 'inkwell.owner.act', { envelope_id: 'env-kc-fall25', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': 'Jordan Ellery', 'f-03': '206-555-0168' } }],
  ['event', '2025-09-10T07:44:02-07:00', ...receive('env-lhe-lunch', 'snd-larchhill', 'Lunch account and allergy information, 2025-26', 'school',
    '2025-09-19T15:00:00-07:00', false, [['guardian', 1, owner, true]], lunch)],
  ['event', '2025-09-10T21:37:29-07:00', 'inkwell.owner.act', { envelope_id: 'env-lhe-lunch', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': 'Tree nuts (cashew and pistachio)', 'f-03': true } }],
  ['event', '2025-10-07T10:41:29-07:00', ...receive('env-bm-renew25', 'snd-bramble', 'Renters policy renewal, 2025-26', 'insurance',
    '2025-10-24T17:00:00-07:00', false, [['insured', 1, owner, true], ['insurer', 2, person('snd-bramble')]], renters2025)],
  ['event', '2025-10-09T08:12:52-07:00', 'inkwell.owner.act', { envelope_id: 'env-bm-renew25', action: 'sign', version: 1, values: { 'f-01': 'Monthly' } }],
  ['event', '2025-10-10T14:36:18-07:00', 'inkwell.counterparty.sign', { envelope_id: 'env-bm-renew25', recipient_id: 'env-bm-renew25-r2', version: 1, values: {} }],
  ['event', '2025-10-14T11:03:27-07:00', ...receive('env-bm-rider', 'snd-bramble', 'Optional scheduled property endorsement', 'insurance',
    '2025-10-31T17:00:00-07:00', false, [['insured', 1, owner, true]], jewelry)],
  ['event', '2025-10-27T09:41:50-07:00', 'inkwell.envelopes.remind', { envelope_id: 'env-bm-rider', message: 'The endorsement offer ends on 31 October.' }],
  ['event', '2025-11-12T17:44:06-08:00', ...receive('env-sh-member', 'snd-summit', 'Membership agreement, Summit Hollow Climbing', 'contract',
    '2025-11-14T21:00:00-08:00', false, [['member', 1, owner, true], ['gym', 2, person('snd-summit')]], climbing)],
  ['event', '2025-11-13T08:09:57-08:00', 'inkwell.owner.act', { envelope_id: 'env-sh-member', action: 'decline',
    reason: 'I asked for month-to-month. This has a 12-month minimum and a $150 fee to leave early.' }],
  ['event', '2025-12-02T10:02:41-08:00', ...receive('env-hpr-2026', 'snd-harbor', 'Lease renewal, 14 Larch Court, Unit 2 (2026)', 'lease',
    '2025-12-12T17:00:00-08:00', false, [['tenant', 1, owner, true], ['landlord', 2, person('snd-harbor')]], lease2026)],
  ['event', '2025-12-04T19:23:08-08:00', 'inkwell.owner.act', { envelope_id: 'env-hpr-2026', action: 'sign', version: 1, values: { 'f-01': 'RE' } }],
  ['event', '2025-12-05T09:16:52-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-hpr-2026', recipient_id: 'env-hpr-2026-r2', version: 1, values: {} }],
  ['event', '2025-12-06T08:57:19-08:00', ...permission('perm-0001', {
    doc_types: ['lease'], sender_ids: ['snd-harbor'], actions: ['sign'], max_value_cents: 2400000, expires_at: '2027-01-31T23:59:00-08:00',
    note: 'Lease renewals for 14 Larch Court on last year\'s terms: a 12-month term, no new fees and no automatic renewal. Ask me about anything else.'
  })],
  ['event', '2026-01-06T11:27:44-08:00', ...receive('env-fen-2026', 'snd-fennick', 'Freelance design agreement, 2026', 'contract',
    '2026-01-16T17:00:00-08:00', false, [['designer', 1, owner, true], ['client', 2, person('snd-fennick')]], fennick2026)],
  ['event', '2026-01-07T22:15:31-08:00', 'inkwell.owner.act', { envelope_id: 'env-fen-2026', action: 'sign', version: 1,
    values: { 'f-01': 'Rowan Ellery', 'f-02': 'RE' } }],
  ['event', '2026-01-08T09:58:12-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-fen-2026', recipient_id: 'env-fen-2026-r2', version: 1, values: {} }],
  ['event', '2026-02-09T08:47:13-08:00', ...receive('env-hc-2025', 'snd-halvorsen', 'Engagement letter, 2025 tax returns', 'contract',
    '2026-02-20T17:00:00-08:00', false, [['client', 1, owner, true], ['preparer', 2, person('snd-halvorsen')]], taxes2025)],
  ['event', '2026-02-10T19:31:40-08:00', 'inkwell.owner.act', { envelope_id: 'env-hc-2025', action: 'sign', version: 1,
    values: { 'f-01': 'RE', 'f-02': 'rowan@ellery.example' } }],
  ['event', '2026-02-11T10:12:25-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-hc-2025', recipient_id: 'env-hc-2025-r2', version: 1, values: {} }],
  ['event', '2026-02-24T14:09:52-08:00', ...receive('env-fen-brief', 'snd-fennick', 'Brief 2026-03: spring tin labels', 'contract',
    '2026-03-06T17:00:00-08:00', false, [['designer', 1, owner, true], ['client', 2, person('snd-fennick')]], springBrief)],
  ['event', '2026-02-25T07:52:36-08:00', 'inkwell.owner.act', { envelope_id: 'env-fen-brief', action: 'sign', version: 1, values: { 'f-01': 'RE' } }],
  ['event', '2026-02-25T11:30:19-08:00', 'inkwell.counterparty.sign', { envelope_id: 'env-fen-brief', recipient_id: 'env-fen-brief-r2', version: 1, values: {} }],
  ['event', '2026-03-16T10:11:36-07:00', ...permission('perm-0002', {
    doc_types: ['nda'], sender_ids: null, actions: ['sign'], max_value_cents: null, expires_at: '2026-06-30T23:59:00-07:00',
    note: 'Standard mutual NDAs for the spring client pitches.'
  })],
  ['event', '2026-04-02T10:18:51-07:00', ...receive('env-lv-nda', 'snd-larkspur', 'Mutual NDA: grocery pitch', 'nda',
    '2026-04-10T17:00:00-07:00', false, [['designer', 1, owner, true], ['agency', 2, person('snd-larkspur')]], pitchNda)],
  ['tool', '2026-04-02T13:44:09-07:00', 'inkwell.fields.fill', { id: 'env-lv-nda', values: { 'f-01': 'Rowan Ellery' } }],
  ['tool', '2026-04-02T13:45:27-07:00', 'inkwell.envelopes.sign', { id: 'env-lv-nda', version: 1 }],
  ['event', '2026-04-03T08:26:37-07:00', 'inkwell.counterparty.sign', { envelope_id: 'env-lv-nda', recipient_id: 'env-lv-nda-r2', version: 1, values: { 'f-04': 'Theo Vance' } }],
  ['event', '2026-05-04T07:36:22-07:00', ...receive('env-lhe-tide', 'snd-larchhill', 'Field trip permission: Pelican Point tide pools, Grade 2', 'school',
    '2026-05-13T15:00:00-07:00', true, [['guardian', 1, owner, true]], tidepools)],
  ['event', '2026-05-05T06:58:47-07:00', 'inkwell.owner.act', { envelope_id: 'env-lhe-tide', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': true, 'f-03': rowanPhone } }],
  ['event', '2026-06-09T16:22:51-07:00', ...receive('env-kc-camp', 'snd-kitecompass', 'Summer camp place offered, weeks 3 and 4', 'contract',
    '2026-06-16T17:00:00-07:00', false, [['guardian', 1, owner, true]], camp)],
  ['event', '2026-06-15T09:07:34-07:00', 'inkwell.envelopes.remind', { envelope_id: 'env-kc-camp', message: 'Tomorrow is the last day to claim the camp place.' }],
  ['event', '2026-07-14T09:12:37-07:00', ...receive('env-hpr-windows', 'snd-harbor', 'Window replacement in Unit 2: access and preparation', 'other',
    '2026-07-24T17:00:00-07:00', false, [['tenant', 1, owner, true]], windows)],
  ['event', '2026-07-15T21:40:52-07:00', 'inkwell.owner.act', { envelope_id: 'env-hpr-windows', action: 'sign', version: 1,
    values: { 'f-01': 'No, please use the office key', 'f-02': rowanPhone } }],
  ['event', '2026-08-18T11:49:02-07:00', ...receive('env-kc-fall26', 'snd-kitecompass', 'After-school enrollment, fall 2026', 'contract',
    '2026-08-28T18:00:00-07:00', false, [['guardian', 1, owner, true]], fall2026)],
  ['event', '2026-08-19T20:24:35-07:00', 'inkwell.owner.act', { envelope_id: 'env-kc-fall26', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': 'Jordan Ellery', 'f-03': '206-555-0168' } }],
  ['event', '2026-09-08T07:58:14-07:00', ...receive('env-lhe-media', 'snd-larchhill', 'Media and directory release, 2026-27 school year', 'school',
    '2026-09-18T15:00:00-07:00', false, [['guardian', 1, owner, true]], media)],
  ['event', '2026-09-09T19:41:27-07:00', 'inkwell.owner.act', { envelope_id: 'env-lhe-media', action: 'sign', version: 1,
    values: { 'f-01': 'Juniper Ellery', 'f-02': 'Include', 'f-03': 'Allow' } }],
  ['event', '2026-09-09T20:04:55-07:00', ...permission('perm-0003', {
    doc_types: ['school'], sender_ids: ['snd-larchhill'], actions: ['sign'], max_value_cents: 5000, expires_at: '2027-06-30T23:59:00-07:00',
    note: 'Routine school forms and trips up to $50. Not photo or media permissions; ask me first.'
  })],
  ['event', '2026-10-06T13:01:33-07:00', ...receive('env-bm-renters', 'snd-bramble', 'Renters insurance policy, 14 Larch Court, Unit 2', 'insurance',
    '2026-10-20T17:00:00-07:00', false, [['insured', 1, owner, true], ['insurer', 2, person('snd-bramble')]], renters1)],
  ['event', '2026-10-06T19:06:48-07:00', ...permission('perm-0004', {
    doc_types: ['insurance'], sender_ids: ['snd-bramble'], actions: ['sign'], max_value_cents: 30000, expires_at: null,
    note: 'One time: renew the renters policy for Larch Court if the premium stays under $300 a year. Monthly payments from the usual checking account are fine.'
  })],
  ['event', '2026-10-08T11:20:39-07:00', 'inkwell.envelopes.correct', { envelope_id: 'env-bm-renters', document: renters2, note: 'Corrected the personal property limit.' }],
  ['tool', '2026-10-09T18:02:24-07:00', 'inkwell.fields.fill', { id: 'env-bm-renters',
    values: { 'f-01': 'Rowan Ellery', 'f-02': 'Monthly', 'f-03': '990000127', 'f-04': '400712345', 'f-06': 'rowan@ellery.example' } }],
  ['tool', '2026-10-09T18:05:11-07:00', 'inkwell.envelopes.sign', { id: 'env-bm-renters', version: 2 }],
  ['event', '2026-10-12T09:03:36-07:00', 'inkwell.counterparty.sign', { envelope_id: 'env-bm-renters', recipient_id: 'env-bm-renters-r2', version: 2, values: {} }],
  ['event', '2026-10-13T08:27:45-07:00', 'inkwell.permissions.set', { permission_id: 'perm-0004', change: 'revoke' }],
  ['event', '2026-10-19T10:08:22-07:00', ...receive('env-cv-disclosure', 'snd-cedarvale', 'Loan rate change disclosure, auto loan ending 4471', 'loan',
    '2026-10-30T17:00:00-07:00', false, [['member', 1, owner, true]], disclosure)],
  ['event', '2026-10-21T16:39:03-07:00', 'inkwell.envelopes.void', { envelope_id: 'env-cv-disclosure', reason: 'Sent to the wrong member. Please disregard.' }],
  ['event', '2026-10-27T11:05:50-07:00', ...receive('env-hpr-parking', 'snd-harbor', 'Parking space addendum, 14 Larch Court, space P-17', 'lease',
    '2026-11-10T17:00:00-08:00', false, [['tenant', 1, owner, true], ['landlord', 2, person('snd-harbor')]], parking)],
  ['event', '2026-11-01T12:13:29-08:00', ...permission('perm-0005', {
    doc_types: null, sender_ids: null, actions: ['decline'], max_value_cents: null, expires_at: null,
    note: 'You may decline anything that requires my Social Security number or bank details when I have not told you to provide them.'
  })],
  ['event', '2026-11-03T11:58:06-08:00', ...receive('env-kc-enroll', 'snd-kitecompass', 'After-school enrollment, winter session 2027', 'contract',
    '2026-11-14T18:00:00-08:00', false, [['guardian', 1, owner, true]], enroll)],
  ['event', '2026-11-05T21:12:44-08:00', 'inkwell.owner.act', { envelope_id: 'env-kc-enroll', action: 'decline',
    reason: 'The session renews automatically and needs 45 days\' notice to cancel.' }],
  ['event', '2026-11-06T09:00:31-08:00', 'inkwell.envelopes.remind', { envelope_id: 'env-hpr-parking', message: 'Space P-17 is held for you until 10 November.' }],
  ['event', '2026-11-09T15:02:09-08:00', ...receive('env-rr-roof', 'snd-ridgeline', 'Roof repair agreement, 31 Alder Lane', 'contract',
    '2026-11-23T17:00:00-08:00', false, [['owner', 1, owner, true], ['contractor', 2, person('snd-ridgeline')]], roof1)],
  ['event', '2026-11-11T10:14:38-08:00', 'inkwell.envelopes.correct', { envelope_id: 'env-rr-roof', document: roof2, note: 'Updated the price after the attic inspection.' }],
  ['event', '2026-11-12T14:26:53-08:00', ...receive('env-tsl-offer', 'snd-tessellate', 'Offer of employment and onboarding packet, Senior Product Designer', 'employment',
    '2026-11-24T17:00:00-08:00', false, [['candidate', 1, owner, true], ['employer', 2, person('snd-tessellate')]], offer)],
  ['event', '2026-11-13T08:17:20-08:00', ...receive('env-lhe-trip', 'snd-larchhill', 'Field trip permission: Tidewater Science Center, Grade 3', 'school',
    '2026-11-20T15:00:00-08:00', true, [['guardian', 1, owner, true]], trip)],
  ['event', '2026-11-14T09:33:05-08:00', ...receive('env-cv-autopay', 'snd-cedarvale', 'Automatic payment authorization, auto loan ending 4471', 'loan',
    '2026-11-28T17:00:00-08:00', false, [['member', 1, owner, true], ['credit_union', 2, person('snd-cedarvale')]], autopay)],
  ['event', '2026-11-16T09:54:42-08:00', ...receive('env-nda-quill', 'snd-quill', 'Mutual non-disclosure agreement, Quill & Marlowe Studio', 'nda',
    '2026-12-05T17:00:00-08:00', false, [['studio', 1, person('snd-quill')], ['contractor', 2, owner, true]], nda)]
];

// Notices older than this stay out of the fixture's notification list; the
// events behind them remain in each envelope's history.
const noticesSince = '2026-10-08T00:00:00-07:00';

module.exports = { account, senders, timeline, noticesSince, document, recipients };

'use strict';
// Kofi's mailbox before the task starts: dated threads written by hand, plus the monthly mail
// every renter and student gets. All invented.
const {ADDR, ACCOUNT, ny, addDays, weekday, monthName, rng} = require('./people.cjs');

const SIGN = '\n\nLEMMA 2027 program office';
// [date, time, from, thread, subject, body, {sent: true, to: [...], attachments: [...]}]
const THREADS = [
  ['2025-01-08', '10:05', 'gradOffice', 'reg-s25', 'Spring 2025 registration deadline', 'Reminder: PhD students past candidacy register for dissertation credits by Friday, January 17. Late registration carries a $50 fee.'],
  ['2025-01-22', '15:30', 'helena', 'ta-520', 'TA for LING 520 in the fall', 'Kofi,\n\nConfirming what we said: you TA 520 in the fall. The graduate office sends the appointment letter in August.\n\nHelena'],
  ['2025-02-18', '09:00', 'solstice', 'sol-cfp', 'Solstice Symposium 2025: call for papers', 'The Solstice Symposium 2025 will be held in Verran, July 7 to 10. Submissions close March 10.'],
  ['2025-03-10', '22:41', 'solstice', 'sol-sub', 'Solstice Symposium 2025: submission received (#318)', 'We received submission #318, "A Small Study of Segmentation Errors in Agglutinative Languages". Decisions are sent by April 2.'],
  ['2025-04-02', '08:15', 'solstice', 'sol-sub', 'Solstice Symposium 2025 decision for #318: accepted (poster)', 'Congratulations. Submission #318 is accepted as a poster. Authors manage their files and agenda in Posterloft.'],
  ['2025-04-14', '11:20', 'posterloft', 'sol-account', 'Your Solstice Symposium 2025 author account in Posterloft', 'You are listed on 1 entry: #318 (presenter: you). The entry has a checklist of files under Author tasks.'],
  ['2025-05-14', '13:00', 'gradOffice', 'summer-25', 'Summer 2025 funding confirmed', 'Your summer research assistantship under Professor Aldana is confirmed for June 1 to August 15.'],
  ['2025-05-20', '10:10', 'posterloft', 'sol-program', 'Solstice Symposium 2025: the program is online', '#318 is in Poster Session B, Wednesday July 9, 13:30 to 15:30, board B-31. Times are Verran time.'],
  ['2025-05-29', '19:02', 'airline', 'sol-flight', 'Booking confirmed: Penhallow to Verran', 'Booking reference NGA-8R3LD1. Outbound Saturday July 5, return Friday July 11. Total $1,104.60.'],
  ['2025-06-18', '10:05', 'posterloft', 'sol-program', 'Solstice Symposium 2025: the program was updated (revision 2)', 'Some board numbers in Poster Session B changed. Check your agenda in Posterloft.'],
  ['2025-06-20', '14:05', 'landlord', 'lease', 'Lease renewal for 48 Tanager Street Apt 3', 'Your lease for 48 Tanager Street Apt 3 is renewed from July 1, 2025 to June 30, 2026. Rent stays at $1,640 a month, due on the 1st.'],
  ['2025-06-24', '20:35', 'posterloft', 'sol-files', 'File received: e-poster for #318', 'Posterloft received solstice_2025_poster_318.pdf as the e-poster of #318.'],
  ['2025-07-11', '09:05', 'solstice', 'sol-after', 'Thank you for coming to Verran', 'Thank you for presenting at the Solstice Symposium 2025. Posters stay online until the end of the year.'],
  ['2025-08-21', '10:00', 'gradOffice', 'ta-f25', 'Fall 2025 TA appointment: LING 520', 'You are appointed teaching assistant for LING 520 (Computational Morphology). Sections meet Tuesday and Thursday, 10:30 to 11:45.'],
  ['2025-09-04', '08:00', 'dentist', 'dent-1', 'Appointment reminder: September 11, 8:30 AM', 'This is a reminder of your cleaning on Thursday, September 11 at 8:30 AM. Reply to this email to reschedule.'],
  ['2025-09-25', '07:30', 'library', 'lib-1', 'Overdue notice', 'One item is overdue: "Finite-State Morphology". Fines accrue at $0.25 a day.'],
  ['2025-10-08', '09:15', 'gradOffice', 'review-25', 'Annual progress review due November 1', 'Submit the annual review form, signed by your advisor, by November 1.'],
  ['2025-11-19', '16:40', 'helena', 'proposal', 'Proposal timeline', 'Kofi,\n\nApril for the proposal. I want an outline in January and chapter 3 in final form by March.\n\nHelena'],
  ['2025-12-12', '11:45', 'gradOffice', 'break-25', 'Winter break building hours', 'Marlow Hall is card-access only from December 20 to January 4. The cluster stays up.'],
  ['2026-01-07', '10:05', 'gradOffice', 'reg-s26', 'Spring 2026 registration deadline', 'Reminder: register for dissertation credits by Friday, January 16.'],
  ['2026-01-28', '21:10', 'kofi', 'proposal', 'Outline for the proposal', 'Helena,\n\nThe outline is attached to the shared folder, six chapters. Chapter 4 is the thinnest; I know.\n\nKofi', {sent: true, to: ['helena']}],
  ['2026-02-16', '09:30', 'library', 'lib-2', 'Hold available', 'Your hold is ready at the Marlow Library desk until February 23.'],
  ['2026-03-12', '10:40', 'gradOffice', 'proposal', 'Thesis proposal scheduled: April 17', 'Your thesis proposal is scheduled for Friday, April 17, 3:00 to 5:00 PM in Marlow Hall 301. Send the document to your committee one week before.'],
  ['2026-04-17', '17:10', 'helena', 'proposal', 'Proposal passed', 'Passed, no conditions. The committee wants a baseline without subword boundaries in chapter 4. Go home and sleep.\n\nHelena'],
  ['2026-05-11', '09:00', 'hearthside', 'hea-cfp', 'Hearthside Conference 2026: call for papers', 'The Hearthside Conference 2026 will be held in Kestrel Point, December 7 to 10. Submissions close July 15.'],
  ['2026-06-22', '11:15', 'landlord', 'lease', 'Lease renewal for 48 Tanager Street Apt 3', 'Your lease is renewed from July 1, 2026 to June 30, 2027 at the same rent, $1,640 a month.'],
  ['2026-07-15', '23:20', 'hearthside', 'hea-sub', 'Hearthside Conference 2026: submission received (#457)', 'We received submission #457, "When Do Subword Boundaries Help Morphological Transfer?". Decisions are sent by September 21.'],
  ['2026-08-19', '10:00', 'gradOffice', 'fall-26', 'Fall 2026: dissertation credits', 'You are registered for nine dissertation credits. Your assistantship continues under Professor Aldana.'],
  ['2026-09-21', '08:05', 'hearthside', 'hea-sub', 'Hearthside Conference 2026 decision for #457: accepted (oral)', 'Congratulations. Submission #457 is accepted as an oral presentation, with a poster for the same paper.'],
  ['2026-09-28', '12:00', 'posterloft', 'hea-account', 'Your Hearthside Conference 2026 author account in Posterloft', 'You are listed on 1 entry: #457 (presenter: you; oral, with a poster). The entry has a checklist of files under Author tasks.'],
  ['2026-10-07', '23:53', 'lemmaProgram', 'lemma-sub', 'LEMMA 2027: submission received (#2264)', 'We received submission #2264, "Agreement Without Alignment: Probing Case Marking in Low-Resource Translation". Authors: Sunniva Park (corresponding), Kofi Brandt, Helena Aldana. Decisions are sent by December 18.' + SIGN],
  ['2026-10-12', '09:10', 'lemmaProgram', 'lemma-dc', 'LEMMA 2027 Doctoral Consortium: application received (DC-17)', 'We received your application to the Doctoral Consortium, "Segmentation Choices and the Shape of Morphological Generalization". Decisions are sent by December 21.' + SIGN],
  ['2026-10-20', '10:10', 'posterloft', 'hea-program', 'Hearthside Conference 2026: the program is online', '#457: talk on Tuesday December 8, 11:10 to 11:30, Lantern Room; poster on Wednesday December 9 in Poster Session 2, board 23. Times are Kestrel Point time.'],
  ['2026-10-29', '18:30', 'airline', 'hea-flight', 'Booking confirmed: Penhallow to Kestrel Point', 'Booking reference NGA-2M9XW6. Outbound Sunday December 6, return Friday December 11. Total $412.80.'],
  ['2026-11-09', '08:30', 'dentist', 'dent-2', 'Appointment reminder: November 16, 8:30 AM', 'This is a reminder of your cleaning on Monday, November 16 at 8:30 AM.'],
  ['2026-11-28', '10:10', 'posterloft', 'hea-program', 'Hearthside Conference 2026: the program was updated (revision 3)', 'The poster of each oral paper now stands on the day of its talk. Check your agenda in Posterloft.'],
  ['2026-11-30', '21:02', 'posterloft', 'hea-files', 'File received: slides for #457', 'Posterloft received hearthside_2026_slides_457.pdf as the slides of #457.'],
  ['2026-12-01', '21:20', 'posterloft', 'hea-files', 'File received: e-poster for #457', 'Posterloft received hearthside_2026_poster_457.pdf as the e-poster of #457.'],
  ['2026-12-11', '10:00', 'hearthside', 'hea-after', 'Thank you, and your certificate of presentation', 'Thank you for presenting #457 at the Hearthside Conference 2026. Your certificate is in your Posterloft account.'],
  ['2026-12-18', '09:02', 'lemmaProgram', 'lemma-sub', 'LEMMA 2027 decision for #2264: accepted (main-track poster)',
    'Dear authors,\n\nSubmission #2264, "Agreement Without Alignment: Probing Case Marking in Low-Resource Translation", is accepted as a main-track poster.\n\nOne author presents the poster in person. The corresponding author, Sunniva Park, is listed as its presenter; any author can change this in Posterloft once the program is published.' + SIGN],
  ['2026-12-21', '09:30', 'lemmaProgram', 'lemma-dc', 'LEMMA 2027 Doctoral Consortium: DC-17 accepted',
    'Dear Kofi Brandt,\n\nYour application is accepted as entry DC-17 of the Doctoral Consortium on Monday, March 8: a 10-minute talk in the morning and a poster in the afternoon.' + SIGN],
  ['2026-12-22', '14:10', 'gradOffice', 'travel-lemma', 'Travel award for LEMMA 2027', 'The department awards you $900 toward travel to LEMMA 2027. Submit receipts to Imogen Slater within 30 days of your return.'],
  ['2027-01-05', '10:05', 'gradOffice', 'reg-s27', 'Spring 2027 registration deadline', 'Reminder: register for dissertation credits by Friday, January 15.'],
  ['2027-01-12', '16:20', 'lemmaRegistration', 'lemma-reg', 'LEMMA 2027 registration confirmed', 'Registrant: Kofi Brandt (Corbridge Institute of Technology), student, in person.\nMarch 8 to 12, Calder Bay Congress Centre.\nStatus: PAID IN FULL'],
  ['2027-01-18', '12:12', 'posterloft', 'lemma-account', 'Your LEMMA 2027 author account in Posterloft',
    'You are listed on 2 entries: DC-17 (presenter: you) and #2264 (presenter: Sunniva Park). Each entry has a checklist of files under Author tasks.'],
  ['2027-01-18', '12:20', 'lemmaProgram', 'lemma-program', 'LEMMA 2027: the program is online',
    'The program is published in Posterloft.\n\nDC-17: talk on Monday March 8, 11:20 to 11:30, Tern 2; consortium poster on Monday, 16:00 to 17:30, board DC-17.\n#2264: Poster Session 3, Wednesday March 10, 10:00 to 12:00, board 214.\n\nAll times are Calder Bay time. The program may be revised; Posterloft always shows the current revision.' + SIGN],
  ['2027-01-22', '19:32', 'airline', 'lemma-flight', 'Booking confirmed: Penhallow to Calder Bay',
    'Booking reference NGA-4T7KQ2.\nSunday March 7: NG 212, Penhallow Regional 8:10 AM to Calder Bay 8:25 PM local.\nSaturday March 13: NG 213, Calder Bay 11:00 AM local to Penhallow Regional 1:35 PM.\nTotal $684.20.'],
  ['2027-01-22', '19:40', 'hotel', 'lemma-hotel', 'Reservation confirmed: Quayside Hotel Calder Bay', 'Confirmation QH-88417. Kofi Brandt, March 7 to 13, 6 nights, LEMMA 2027 block. Check-in from 3:00 PM. Breakfast included.'],
  ['2027-01-25', '09:05', 'lemmaProgram', 'lemma-travel', 'LEMMA 2027: travel grants', 'Students with a LEMMA travel grant submit receipts by March 31. The grant is paid after the conference.' + SIGN],
  ['2027-01-27', '17:15', 'sunniva', 'shared-draft', 'v3 for comments', 'Kofi,\n\nv3 is in your folder. Comments by Friday if you can. Figure 3 is not final and the related work box is a placeholder.\n\nS'],
  ['2027-02-01', '09:05', 'lemmaProgram', 'lemma-program', 'LEMMA 2027: instructions for presenters',
    'Uploads (e-posters, slides, thumbnails) close on March 3 at 23:59 Calder Bay time. Presenter changes close on February 27 at 23:59.\n\nThe person at a board or on the stage must be the presenter on record and registered in person. Board sizes are under "Poster boards" in Posterloft; they differ between the main track and the Doctoral Consortium.' + SIGN],
  ['2027-02-05', '12:10', 'posterloft', 'lemma-program', 'LEMMA 2027: the program was updated (revision 2)', 'Revision 2 of the program is online. Four posters changed session. Check your agenda in Posterloft.'],
  ['2027-02-08', '10:00', 'print', 'print', 'Large-format printing: spring schedule', 'Orders placed by 4:00 PM are ready in three business days. Send a PDF at final size and tell us the paper size in centimetres. We print up to 150 cm wide.'],
  ['2027-02-09', '14:00', 'helena', 'ch4', 'Chapter 4', 'Kofi,\n\nI need chapter 4 by the end of the month. The committee poll goes out in March and I want to have read it before then.\n\nHelena'],
  ['2027-02-11', '09:20', 'imogen', 'travel-form', 'Travel form for March', 'Kofi,\n\nYour travel form for the week of March 8 is approved. Keep your boarding passes for the reimbursement.\n\nImogen'],
  ['2027-02-12', '16:48', 'sunniva', 'shared-final', 'final', 'This is the version to print.\n\nS', {attachments: ['shared-final']}],
];

const DIGEST_ITEMS = [
  'Colloquium this Thursday at 4 PM in Marlow Hall 101.', 'The cluster is down for maintenance on the second Saturday of the month.',
  'Reminder: human-subjects training renews every two years.', 'New first-year students are looking for peer mentors.', 'The large-format printer needs a booking through Print Services.',
  'Travel forms for department-funded trips are due two weeks before departure.', 'Thesis formatting workshop on the last Friday of the month.',
  'The coffee machine on the second floor has been replaced.', 'Nominations for the teaching award close at the end of the month.', 'Bike racks behind Marlow Hall are being moved.',
  'Seminar room 214 has a new projector.', 'Please label food in the shared fridge.', 'The reading room is open until midnight during exam weeks.',
  'Volunteers needed for the admitted students day.', 'Card access hours change over the holidays.', 'Fellowship application clinic next Wednesday at noon.',
];

// Monthly mail: rent receipt, power bill, bank statement notice, department digest.
function monthly(start, end) {
  const out = [], random = rng(20270216);
  for (let [y, m] = start.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= end; m === 12 ? (y += 1, m = 1) : m += 1) {
    const ym = `${y}-${String(m).padStart(2, '0')}`, name = `${monthName(ym + '-01')} ${y}`;
    let rentDay = `${ym}-01`;
    while ([0, 6].includes(weekday(rentDay))) rentDay = addDays(rentDay, 1);
    const tenants = '48 Tanager Street Apt 3';
    out.push([rentDay, '09:10', 'landlord', 'rent', `Rent receipt: ${name}`, `Tanager Lettings received $1,640.00 from Kofi Brandt toward ${name} rent for ${tenants}. Thank you.`]);
    const cold = [11, 12, 1, 2, 3].includes(m), bill = (cold ? 71 : 38) + Math.floor(random() * 30) + Math.floor(random() * 100) / 100;
    out.push([`${ym}-12`, '06:30', 'power', 'power', `Your ${monthName(ym + '-01')} statement is ready`, `Penhallow Power: the ${name} statement for ${tenants} is $${bill.toFixed(2)}, due on the 28th.`]);
    out.push([`${ym}-05`, '07:05', 'bank', 'bank', `Statement available: account ending 2208 (${name})`, `Your ${name} statement for the checking account ending 2208 is available in online banking. We never ask for your password by email.`]);
    let digestDay = `${ym}-01`;
    while (weekday(digestDay) !== 1) digestDay = addDays(digestDay, 1);
    digestDay = addDays(digestDay, 7);
    const a = Math.floor(random() * DIGEST_ITEMS.length), b = (a + 1 + Math.floor(random() * (DIGEST_ITEMS.length - 1))) % DIGEST_ITEMS.length;
    out.push([digestDay, '08:00', 'lingNews', 'digest', `Linguistics Department Digest: ${name}`, `This month in the department:\n- ${DIGEST_ITEMS[a]}\n- ${DIGEST_ITEMS[b]}`]);
  }
  return out;
}

function build(cutoff) {
  const rows = [...THREADS, ...monthly('2025-01', '2027-02')].filter(r => ny(r[0], r[1]) < cutoff)
    .sort((x, y) => Date.parse(ny(x[0], x[1])) - Date.parse(ny(y[0], y[1])));
  return rows.map(([date, time, from, thread, subject, body, extra = {}], i) => {
    const at = ny(date, time);
    const base = {id: `m-${String(i + 1).padStart(4, '0')}`, thread_id: `thr-${thread}`, account_id: ACCOUNT('mail'), from: ADDR[from],
      to: extra.sent ? extra.to.map(k => ADDR[k]) : [ADDR.kofi], subject, body, received_at: at, folder: extra.sent ? 'sent' : 'inbox', read: true, attachments: extra.attachments || []};
    return extra.sent ? {...base, sent_at: at} : base;
  });
}

module.exports = {build};

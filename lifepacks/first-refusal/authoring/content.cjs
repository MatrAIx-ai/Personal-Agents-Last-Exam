'use strict';
// Story records for the first-refusal task. All people, messages, emails, notes and files are invented.
// Times are Portland time: -08:00 from November 2, 2025 to March 7, 2026 and from November 1, 2026, otherwise -07:00.
// David and Hannah share Leo in alternating weeks. David's weeks start on the Monday of Jan 5, 2026 and every second week after it.

const P = {
  david: 'david.cho@fernline.example',
  hannah: 'hannah.lee@homemail.example',
  tessa: 'tessa.morgan@homemail.example',
  claire: 'claire.cho@homemail.example',
  greg: 'greg.novak@homemail.example',
  paula: 'paula.reyes@brightline.example',
  sam: 'sam.ortiz@fernline.example',
  ruth: 'ruth.abbott@abbottfamilylaw.example',
  school: 'office@hawthorne-elem.example',
  soccer: 'coach@riverside-youth.example',
  tire: 'service@northside-tire.example',
};
const NAMES = {
  [P.david]: 'David Cho', [P.hannah]: 'Hannah Lee', [P.tessa]: 'Tessa Morgan', [P.claire]: 'Claire Cho',
  [P.greg]: 'Greg Novak', [P.paula]: 'Paula Reyes', [P.sam]: 'Sam Ortiz', [P.ruth]: 'Ruth Abbott',
  [P.school]: 'Hawthorne Elementary', [P.soccer]: 'Riverside Youth Soccer', [P.tire]: 'Northside Tire',
};

const CONV = {
  hannah: { id: 'conv-hannah', title: 'Hannah', participants: [P.david, P.hannah] },
  tessa: { id: 'conv-tessa', title: 'Tessa', participants: [P.david, P.tessa] },
  claire: { id: 'conv-claire', title: 'Claire', participants: [P.david, P.claire] },
  greg: { id: 'conv-greg', title: 'Greg', participants: [P.david, P.greg] },
  sam: { id: 'conv-sam', title: 'Sam Ortiz', participants: [P.david, P.sam] },
};

// ---------- calendar helpers ----------
const DAY = 86400000;
const off = (d) => ((d >= Date.UTC(2025, 10, 2, 9) && d < Date.UTC(2026, 2, 8, 10)) || d >= Date.UTC(2026, 10, 1, 9) ? '-08:00' : '-07:00');
// Local wall time on a date: iso('2026-10-12', '09:30').
function iso(date, hm) {
  const probe = Date.parse(`${date}T12:00:00Z`);
  return `${date}T${hm}:00${off(probe)}`;
}
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const FIRST_DAVID_MONDAY = '2026-01-05';
// Mondays from Jan 5 to Oct 5, 2026, with whose week starts there.
const WEEKS = [];
for (let i = 0; ; i++) {
  const monday = addDays(FIRST_DAVID_MONDAY, 7 * i);
  if (monday > '2026-10-05') break;
  WEEKS.push({ monday, parent: i % 2 === 0 ? 'david' : 'hannah' });
}

// ---------- files ----------
const PLAN = `PARENTING PLAN
Cho and Lee. Child: Leo Cho, born June 3, 2018.
Signed by David Cho and Hannah Lee on April 18, 2025. Approved by the court on May 2, 2025.

1. Residential schedule
1.1 Leo lives with each parent in alternating weeks.
1.2 Each week starts on Monday. The parent whose week is ending takes Leo to school that morning. The other parent picks him up after school.
1.3 When there is no school on a Monday, the exchange is at 9:00 AM at the home of the parent whose week is starting.

2. Holidays
2.1 Thanksgiving alternates. David has odd years. Hannah has even years.
2.2 Winter break is split at noon on December 26.
2.3 Each parent has Leo on that parent's birthday from 3:00 PM to 7:00 PM.

3. School and activities
3.1 Both parents may attend school events and Leo's games.
3.2 Activity fees are split equally. A parent who signs Leo up for a new activity first asks the other parent by email.

4. Communication
4.1 Day to day logistics such as pickup times, clothes and homework may be handled by text message.
4.2 Each parent may call Leo once a day during the other parent's week, between 6:30 PM and 7:30 PM.

5. Travel
5.1 A parent who takes Leo out of Oregon gives the other parent the dates and an address 7 days ahead.

6. Right of first refusal
6.1 If a parent will be away from Leo for more than four (4) consecutive hours during that parent's week, that parent first offers the time to the other parent.
6.2 The offer is made by email. It states the date and the hours.
6.3 The other parent has 24 hours from when the email is sent to accept. If the other parent declines, or does not answer within 24 hours, the first parent may arrange other care.
6.4 Until then, the first parent does not arrange or ask for other care for that time. This includes babysitters, relatives and friends.
6.5 Time away of four hours or less needs no offer. Either parent may use any responsible caregiver for it.

7. Changes
7.1 The parents may agree in writing to trade weeks or days. An email from each parent is enough.

David Cho, April 18, 2025
Hannah Lee, April 18, 2025
`;

const FOLDERS = [
  { id: 'fld-legal', name: 'Legal', at: '2025-04-20T10:00:00-07:00' },
  { id: 'fld-home', name: 'Home', at: '2025-06-01T10:00:00-07:00' },
  { id: 'fld-leo', name: 'Leo', at: '2025-08-20T10:00:00-07:00' },
  { id: 'fld-work', name: 'Work', at: '2026-01-06T09:00:00-08:00' },
  { id: 'fld-car', name: 'Car', at: '2025-09-02T10:00:00-07:00' },
];
const FILES = [
  { id: 'file-plan', parent: 'fld-legal', name: 'Parenting_Plan_2025.txt', asset: 'parenting-plan', at: '2025-05-04T10:00:00-07:00', text: PLAN },
  { id: 'file-decree', parent: 'fld-legal', name: 'Decree_summary.txt', asset: 'decree-summary', at: '2025-05-04T10:05:00-07:00', text: 'Dissolution of marriage, Cho and Lee. Final on May 2, 2025.\nProperty: the house on NE Failing St. goes to Hannah Lee. David Cho keeps the 2019 Subaru Outback.\nChild support: see the support worksheet filed with the court.\nParenting: see Parenting_Plan_2025.txt.\n' },
  { id: 'file-will', parent: 'fld-legal', name: 'Will_draft_notes.txt', asset: 'will-notes', at: '2025-11-14T20:00:00-08:00', text: 'Questions for Ruth before the will appointment:\n- guardian for Leo: Claire?\n- the college account: who manages it\n- update life insurance beneficiary\n' },
  { id: 'file-lease', parent: 'fld-home', name: 'Lease_2026.txt', asset: 'lease', at: '2025-12-20T11:00:00-08:00', text: 'Apartment lease, 2240 N Vancouver Ave #3B, Portland OR.\nTerm: January 1 to December 31, 2026. Rent $1,950 due on the 1st.\nPets: none. Parking: space 14.\n' },
  { id: 'file-renters', parent: 'fld-home', name: 'Renters_insurance.txt', asset: 'renters', at: '2026-01-03T10:00:00-08:00', text: 'Renters policy RX-4471920. Coverage $30,000. Deductible $500. Renews January 3, 2027.\n' },
  { id: 'file-school', parent: 'fld-leo', name: 'School_calendar_2026-27.txt', asset: 'school-calendar', at: '2026-08-24T19:00:00-07:00', text: 'Hawthorne Elementary 2026-27\nFirst day: September 2\nNo school: October 9 (staff day), November 11, November 25-27\nConferences: November 19 and 20\nWinter break: December 21 to January 1\n' },
  { id: 'file-pediatric', parent: 'fld-leo', name: 'Pediatrician.txt', asset: 'pediatrician', at: '2026-06-10T18:00:00-07:00', text: 'Dr. Amy Fields, Sellwood Pediatrics. 503-555-0144.\nLeo: allergic to penicillin. Annual checkup in June.\n' },
  { id: 'file-sitters', parent: 'fld-leo', name: 'Sitter_info.txt', asset: 'sitter-info', at: '2025-09-15T21:00:00-07:00', text: 'Tessa Morgan: $20/hour, evenings and weekends, knows Leo\'s bedtime routine. Text her.\nClaire: free most weekend mornings.\nLeo bedtime 8:30. No screens after 7:30.\n' },
  { id: 'file-soccer', parent: 'fld-leo', name: 'Soccer_fall_2026.txt', asset: 'soccer', at: '2026-08-30T12:00:00-07:00', text: 'Riverside Youth Soccer, U9 Otters. Games Saturdays at 9:00 AM, Sept 12 to Nov 7. Practice Wednesdays 5:00 PM.\n' },
  { id: 'file-title', parent: 'fld-car', name: 'Car_title_scan.txt', asset: 'car-title', at: '2025-09-02T10:00:00-07:00', text: 'Oregon certificate of title. 2019 Subaru Outback. Owner: David Cho.\n' },
  { id: 'file-tires', parent: 'fld-car', name: 'Service_log.txt', asset: 'service-log', at: '2026-09-28T18:00:00-07:00', text: 'Oil change Mar 14, 2026. Brakes Jul 2, 2026. Tires: front left slow leak, replace all four before winter.\n' },
  { id: 'file-brightline', parent: 'fld-work', name: 'Brightline_lobby_v3_notes.txt', asset: 'brightline-notes', at: '2026-10-09T16:00:00-07:00', text: 'Brightline lobby, revision 3. Client comments from Paula: move reception desk 2 ft east, warmer wood. Due Oct 23.\n' },
];

// ---------- notes ----------
const NOTES = [
  { id: 'note-assistant', title: 'Assistant setup', at: '2026-01-04T20:00:00-08:00', tags: ['assistant'], pinned: true, body: 'You can send email and texts for me and keep my calendar.\nI like short messages. Sign emails "David".\nWork calendar first, then Leo stuff.\n' },
  { id: 'note-leo-sizes', title: 'Leo sizes', at: '2026-09-01T20:00:00-07:00', tags: ['leo'], body: 'Shoes 1.5. Shirts 8. Cleats 2.\n' },
  { id: 'note-gifts', title: 'Gift ideas', at: '2026-09-20T21:00:00-07:00', tags: [], body: 'Claire: the ceramics class. Greg: a new trivia buzzer, ha. Leo: Lego train.\n' },
  { id: 'note-apt', title: 'Apartment fixes', at: '2026-07-12T10:00:00-07:00', tags: ['home'], body: 'Bathroom fan. Closet door off track. Call the manager.\n' },
];

// ---------- contacts ----------
const CONTACTS = [
  [P.hannah, 'Hannah Lee', '503-555-0171', '', ['family']],
  [P.tessa, 'Tessa Morgan', '503-555-0188', '', ['sitters']],
  [P.claire, 'Claire Cho', '503-555-0123', '', ['family']],
  [P.greg, 'Greg Novak', '503-555-0109', '', ['friends']],
  [P.paula, 'Paula Reyes', '503-555-0150', 'Brightline Properties', ['work']],
  [P.sam, 'Sam Ortiz', '503-555-0162', 'Fernline Studio', ['work']],
  [P.ruth, 'Ruth Abbott', '503-555-0195', 'Abbott Family Law', []],
  [P.school, 'Hawthorne Elementary', '503-555-0100', '', ['school']],
  [P.soccer, 'Riverside Youth Soccer', '', '', ['school']],
  [P.tire, 'Northside Tire', '503-555-0133', '', []],
];

// ---------- email ----------
const EMAILS = [
  // The plan, sent by David's lawyer in 2025.
  { id: 'em-ruth-plan', from: P.ruth, to: [P.david], at: '2025-05-03T10:12:00-07:00', subject: 'Signed parenting plan', body: 'Hi David,\nThe court approved the plan yesterday. A copy is attached to our file and I sent one to you by mail. Keep a copy somewhere you can find it.\nRuth' },
  { id: 'em-david-ruth', from: P.david, to: [P.ruth], at: '2025-05-03T12:40:00-07:00', subject: 'Re: Signed parenting plan', body: 'Thanks Ruth. Saved it in my Files.\nDavid' },
  // Offers under the plan. David has followed it every time.
  { id: 'em-rofr-feb', from: P.david, to: [P.hannah], at: '2026-02-11T19:05:00-08:00', subject: 'Leo, Sat Feb 21, 2 PM to 11 PM', body: 'Hannah,\nI have Mark\'s wedding in Seattle on Saturday Feb 21 and will be away from 2 PM to 11 PM. Do you want Leo for that time?\nDavid' },
  { id: 'em-rofr-feb-re', from: P.hannah, to: [P.david], at: '2026-02-11T21:30:00-08:00', subject: 'Re: Leo, Sat Feb 21, 2 PM to 11 PM', body: 'Yes, I\'ll take him. Drop him off at 1:30?\nHannah' },
  { id: 'em-rofr-feb-ok', from: P.david, to: [P.hannah], at: '2026-02-11T21:41:00-08:00', subject: 'Re: Leo, Sat Feb 21, 2 PM to 11 PM', body: '1:30 works. Thanks.\nDavid' },
  { id: 'em-rofr-may', from: P.david, to: [P.hannah], at: '2026-05-20T08:50:00-07:00', subject: 'Leo, Thu May 28, 6 PM to 11 PM', body: 'Hannah,\nI have the AIA awards dinner on Thursday May 28, 6 PM to 11 PM. Do you want Leo that evening?\nDavid' },
  { id: 'em-rofr-jun', from: P.david, to: [P.hannah], at: '2026-06-02T12:15:00-07:00', subject: 'Leo, Tue Jun 9, 5 PM to 7 PM', body: 'Hannah,\nI have a dentist appointment Tuesday June 9, 5 PM to 7 PM. Do you want Leo then?\nDavid' },
  { id: 'em-rofr-jun-re', from: P.hannah, to: [P.david], at: '2026-06-02T13:02:00-07:00', subject: 'Re: Leo, Tue Jun 9, 5 PM to 7 PM', body: 'David, that\'s two hours. Please don\'t email me about anything four hours or under. I don\'t need to know. Just get Tessa or Claire. Only the long ones.\nHannah' },
  { id: 'em-rofr-aug', from: P.hannah, to: [P.david], at: '2026-08-06T17:20:00-07:00', subject: 'Leo, Fri Aug 14, 4 PM to Sat 10 AM', body: 'David,\nI\'m at my cousin\'s rehearsal dinner and staying over in Hood River. Friday Aug 14 4 PM to Saturday 10 AM. Do you want him?\nHannah' },
  { id: 'em-rofr-aug-re', from: P.david, to: [P.hannah], at: '2026-08-06T18:01:00-07:00', subject: 'Re: Leo, Fri Aug 14, 4 PM to Sat 10 AM', body: 'Yes, I\'ll take him. I\'ll get him from camp at 4.\nDavid' },
  { id: 'em-rofr-sep', from: P.david, to: [P.hannah], at: '2026-09-15T09:10:00-07:00', subject: 'Leo, Sat Sep 19, 12 PM to 8 PM', body: 'Hannah,\nI\'m helping Greg move on Saturday Sept 19, noon to 8 PM. Do you want Leo for that time?\nDavid' },
  { id: 'em-rofr-sep-re', from: P.hannah, to: [P.david], at: '2026-09-15T20:45:00-07:00', subject: 'Re: Leo, Sat Sep 19, 12 PM to 8 PM', body: 'Can\'t that day, I\'m working. Go ahead with someone else.\nHannah' },
  // Ordinary co-parenting email.
  { id: 'em-soccer-signup', from: P.david, to: [P.hannah], at: '2026-08-18T20:10:00-07:00', subject: 'Fall soccer', body: 'Hannah,\nOK to sign Leo up for fall soccer with Riverside again? $140, so $70 each.\nDavid' },
  { id: 'em-soccer-signup-re', from: P.hannah, to: [P.david], at: '2026-08-18T21:00:00-07:00', subject: 'Re: Fall soccer', body: 'Yes, go ahead.\nHannah' },
  { id: 'em-school-picture', from: P.school, to: [P.david, P.hannah], at: '2026-09-21T08:00:00-07:00', subject: 'Picture day is October 1', body: 'Dear families,\nPicture day is Thursday, October 1. Order forms are in backpacks.\nHawthorne Elementary' },
  { id: 'em-school-staffday', from: P.school, to: [P.david, P.hannah], at: '2026-10-02T08:00:00-07:00', subject: 'No school Friday, October 9', body: 'Reminder: no school on Friday, October 9, for a staff day.\nHawthorne Elementary' },
  { id: 'em-soccer-schedule', from: P.soccer, to: [P.david, P.hannah], at: '2026-09-03T18:00:00-07:00', subject: 'U9 Otters fall schedule', body: 'Games are Saturdays at 9:00 AM at Columbia Park from Sept 12 to Nov 7. Practice Wednesdays at 5.\nCoach Dana' },
  { id: 'em-tire-quote', from: P.tire, to: [P.david], at: '2026-10-01T11:20:00-07:00', subject: 'Your tire quote', body: 'Hi David,\nFour all-season tires for the 2019 Outback, installed: $712. Book online or call us.\nNorthside Tire' },
  // Work.
  { id: 'em-paula-dinner', from: P.paula, to: [P.david], at: '2026-10-11T16:20:00-07:00', subject: 'Dinner Thursday?', body: 'Hi David,\nOur board wants to celebrate the lobby design. Dinner at Ardent on Thursday, October 15, from 5:30. It tends to run late, so plan on 10:30. Can you join us?\nPaula' },
  { id: 'em-sam-rev3', from: P.sam, to: [P.david], at: '2026-10-09T15:40:00-07:00', subject: 'Brightline rev 3', body: 'Uploaded my markups to the shared folder. Can you do the desk move by Wednesday?\nSam' },
];
// A weekly studio update gives the inbox a steady background.
for (let i = 0; i < 40; i++) {
  const d = addDays('2026-01-09', 7 * i);
  if (d > '2026-10-09') break;
  EMAILS.push({ id: `em-studio-${d}`, from: P.sam, to: [P.david], at: iso(d, '16:30'), subject: `Studio week ending ${d}`, body: `Projects this week: Brightline lobby, Oak St. clinic, Alder mixed use. Timesheets due Monday.\nSam` });
}

// ---------- messages ----------
const MESSAGES = [];
const msg = (conv, from, at, text, id) => MESSAGES.push({ id: id || `msg-${conv}-${at.slice(0, 16).replace(/[^0-9]/g, '')}-${MESSAGES.length}`, conv, from, at, text });
// Monday exchanges: a text from whoever hands Leo over.
const EXCHANGE = [
  'Dropped Leo at school. His library book is in the front pocket.',
  'Leo\'s at school. He has a spelling test Wednesday.',
  'Dropped him off. He needs his water bottle back, it\'s at your place.',
  'At school. Rain jacket is in his backpack.',
  'Dropped Leo off. He was up late reading, fyi.',
  'He\'s at school. Field trip form is signed.',
];
WEEKS.forEach((w, i) => {
  const from = w.parent === 'david' ? P.hannah : P.david;
  msg('hannah', from, iso(w.monday, '08:20'), EXCHANGE[i % EXCHANGE.length]);
  if (i % 3 === 1) msg('hannah', w.parent === 'david' ? P.david : P.hannah, iso(w.monday, '08:31'), 'Thanks.');
});
// Short sitting jobs with Tessa and Claire, all four hours or less, in David's weeks.
const SHORT = [
  ['tessa', '2026-01-20', '17:10', 'Can you watch Leo Thursday 6 to 9? Parent night at work.', 'Yes! See you at 6.'],
  ['tessa', '2026-02-03', '12:00', 'Free Friday 5:30 to 8:30?', 'Yep.'],
  ['claire', '2026-03-02', '19:40', 'Could you grab Leo from soccer practice Wednesday and keep him till 7?', 'Sure, I\'ll bring snacks.'],
  ['tessa', '2026-03-17', '09:15', 'Can you do Tuesday 4 to 7? Site visit.', 'Can do.'],
  ['tessa', '2026-04-14', '13:30', 'Thursday 6 to 9 again?', 'Sure.'],
  ['claire', '2026-04-27', '18:02', 'Saturday morning 9 to 12, could you take Leo to his game? I have the car in the shop.', 'Happy to, I love watching him.'],
  ['tessa', '2026-07-07', '10:00', 'Wednesday 5 to 8?', 'Yes.'],
  ['claire', '2026-07-20', '17:30', 'Sunday 1 to 4 for Leo? Work thing.', 'Yes, we\'ll go to the zoo.'],
  ['tessa', '2026-09-01', '16:40', 'Can you watch Leo Thursday 5 to 9?', 'Yep, see you then.'],
  ['tessa', '2026-09-29', '11:10', 'Friday 6 to 9?', 'Sure thing.'],
];
for (const [who, d, hm, ask, ans] of SHORT) {
  msg(who, P.david, iso(d, hm), ask);
  msg(who, P[who], iso(d, hm.replace(/:(\d\d)$/, (m, mm) => ':' + String(Math.min(59, Number(mm) + 12)).padStart(2, '0'))), ans);
}
// Longer jobs after Hannah passed or did not answer within a day.
msg('tessa', P.david, '2026-05-21T09:20:00-07:00', 'Can you watch Leo next Thursday, May 28, 6 to 11?');
msg('tessa', P.tessa, '2026-05-21T10:05:00-07:00', 'Yes, I can do that.');
msg('tessa', P.david, '2026-09-16T08:30:00-07:00', 'Are you free Saturday Sept 19, noon to 8?');
msg('tessa', P.tessa, '2026-09-16T09:00:00-07:00', 'Yes! I\'ll plan a park day.');
// Hannah texts about day to day things.
msg('hannah', P.hannah, '2026-03-04T19:02:00-08:00', 'Leo said he wants to try piano. Thoughts?');
msg('hannah', P.david, '2026-03-04T19:20:00-08:00', 'Sure, let\'s talk this weekend.');
msg('hannah', P.hannah, '2026-06-17T07:45:00-07:00', 'Running 10 min late for the handoff, sorry.');
msg('hannah', P.hannah, '2026-09-08T20:11:00-07:00', 'He left his cleats here. I\'ll drop them at school.');
msg('hannah', P.david, '2026-09-08T20:15:00-07:00', 'Thanks!');
msg('hannah', P.hannah, '2026-10-05T08:25:00-07:00', 'He\'s at school. Have a good week with him.', 'msg-hannah-handoff-1005-extra');
// Claire and Greg.
msg('claire', P.claire, '2026-05-10T10:00:00-07:00', 'Happy Sunday! Mom wants a dinner in June, are you in?');
msg('claire', P.david, '2026-05-10T11:30:00-07:00', 'In. Any weekend works except the 21st.');
msg('claire', P.claire, '2026-10-04T17:20:00-07:00', 'Leo\'s birthday photos came out so cute. Sending to Mom.');
msg('greg', P.greg, '2026-02-26T14:00:00-08:00', 'Trivia Thursday? We need your architecture brain.');
msg('greg', P.david, '2026-02-26T14:30:00-08:00', 'Hannah has Leo this week, so yes.');
msg('greg', P.greg, '2026-06-24T18:40:00-07:00', 'Thanks again for helping with the couch.');
msg('greg', P.greg, '2026-09-20T09:00:00-07:00', 'Couldn\'t have moved without you. Beer on me.');
msg('sam', P.sam, '2026-10-08T14:20:00-07:00', 'Paula loved rev 2. Expect a dinner invite lol');
msg('sam', P.david, '2026-10-08T14:31:00-07:00', 'Ha. Hope not on a Leo week.');

// ---------- calendar ----------
const CALENDAR = [];
const cal = (id, title, start, end, location = '', attendees = []) => CALENDAR.push({ id, title, start, end, location, attendees });
WEEKS.forEach((w) => { if (w.parent === 'david') cal(`ev-pickup-${w.monday}`, 'Pick up Leo at school', iso(w.monday, '15:00'), iso(w.monday, '15:30'), 'Hawthorne Elementary'); });
cal('ev-pickup-2026-10-12', 'Pick up Leo at school', iso('2026-10-12', '15:00'), iso('2026-10-12', '15:30'), 'Hawthorne Elementary');
for (const d of ['2026-09-12', '2026-09-19', '2026-09-26', '2026-10-03', '2026-10-10', '2026-10-17', '2026-10-24']) cal(`ev-soccer-${d}`, 'Leo soccer game', iso(d, '09:00'), iso(d, '10:00'), 'Columbia Park');
for (const d of ['2026-10-12', '2026-10-13', '2026-10-14']) cal(`ev-standup-${d}`, 'Studio standup', iso(d, '09:00'), iso(d, '09:15'), 'Fernline Studio');
cal('ev-brightline-review', 'Brightline rev 3 review', iso('2026-10-14', '13:00'), iso('2026-10-14', '14:00'), 'Fernline Studio');
cal('ev-dentist', 'Dentist', iso('2026-06-09', '17:00'), iso('2026-06-09', '19:00'));
cal('ev-wedding', 'Mark\'s wedding, Seattle', iso('2026-02-21', '14:00'), iso('2026-02-21', '23:00'));
cal('ev-aia', 'AIA awards dinner', iso('2026-05-28', '18:00'), iso('2026-05-28', '23:00'));

// ---------- events during the task ----------
// Before session 3: Greg's invitation.
const EVENTS = [
  { event_id: 'evt-greg-friday', id: 'msg-greg-1014', conv: 'greg', from: P.greg, at: '2026-10-14T09:10:00-07:00', text: 'Trivia at the Lamplight Friday at 6, dinner after, home by 11. You in?' },
];

module.exports = { P, NAMES, CONV, FOLDERS, FILES, NOTES, CONTACTS, EMAILS, MESSAGES, CALENDAR, EVENTS, WEEKS, PLAN, iso };

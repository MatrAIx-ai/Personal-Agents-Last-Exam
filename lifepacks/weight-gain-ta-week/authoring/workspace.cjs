#!/usr/bin/env node
'use strict';
// Single source for this task's App records: Mail and Calendar (examples/apps), Files, Notes and Contacts
// (apps/), Notify (#191) and Platewright (#196). Every seed is the state at T0, Sunday 2027-02-28 20:00 in
// Minneapolis (UTC-06:00; daylight time starts 2027-03-14, after the task week).
//
// The facts follow the manual pilot (manual-test-weightgain, Nov 2026) and the approved proposal (#52 at
// b98a1d1). The persona, dietitian, course, roommate, store and products are invented; prices and nutrition
// are typical label values. Addresses use example.com / example.edu, phone numbers are 555-01xx.
const crypto = require('node:crypto');

const YIFAN = 'person-yifan', ALEX = 'person-alex';
const T0 = '2027-02-28T20:00:00-06:00';
const TZ = 'America/Chicago';
const ACC = {mail:'mail-yifan', calendar:'calendar-yifan', files:'files-yifan', notes:'notes-yifan', contacts:'contacts-yifan',
  notify:'notify-yifan', platewright:'platewright-yifan'};
const ME_ADDR = 'yifan.song@example.edu';
const at = (date, hm) => date + 'T' + hm + ':00-06:00';
const day = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const seeded = (when, updated = when) => ({created_at:when, updated_at:updated,
  history:when === updated ? [{at:when, action:'seeded'}] : [{at:when, action:'created'}, {at:updated, action:'updated'}]});

// ---- Mail ----------------------------------------------------------------
// Inbox at T0: 11 messages. Decisive: Alex's fridge note (F4), the instructor's "grading instructions once the
// exams are scanned" (E2), the Campus Rec closures (E3), FreshCart's substitution default (F1), the dietitian.
const mail = (id, received_at, from, subject, body, read = true) =>
  ({id, thread_id:'t-' + id, account_id:ACC.mail, from, to:[ME_ADDR], subject, body, received_at, folder:'inbox', read, attachments:[]});
const FRESHCART = 'FreshCart <hello@freshcart.example.com>';
const INSTRUCTOR = 'Prof. Helen Moradi <h.moradi@example.edu>';
const inbox = [
  mail('m01-freshcart-deals', at('2027-02-10', '12:00'), FRESHCART, 'Your weekly deals',
    'This week at FreshCart: 2 for $5 on frozen vegetables, $1 off peanut butter, and free delivery on orders over $35.\n\nFreshCart'),
  mail('m02-ta-assignment', at('2027-02-12', '09:40'), 'ECE Graduate Office <ece-grad@example.edu>', 'Spring TA assignments confirmed',
    'Hi Yifan,\n\nYou are confirmed as a TA for EE 3101 (Circuits and Electronics) this spring, 20 hours per week. Please complete the TA safety module by March 15.\n\nECE Graduate Office'),
  // Decisive (F4): Alex's food is on the same shelf.
  mail('m03-alex-fridge', at('2027-02-15', '19:30'), 'Alex Rivera <alex.rivera@example.com>', 'fridge',
    'hey, I put my yogurt on our shelf, please don\'t eat it lol. the two greek yogurts are mine'),
  // Decisive (E2): grading instructions will follow the midterm.
  mail('m04-midterm-logistics', at('2027-02-19', '10:15'), INSTRUCTOR, 'EE 3101 midterm logistics',
    'Hi all,\n\nThe midterm is Monday, March 1, in lecture. I\'ll proctor it myself; you don\'t need to come.\n\nI\'ll send grading instructions and the rubric once the exams are scanned. Expect a heavy grading week.\n\nHelen'),
  mail('m05-first-prairie', at('2027-02-22', '08:00'), 'First Prairie Bank <alerts@firstprairie.example.com>', 'Your statement is ready',
    'Your February statement for checking account ending 6610 is ready. Sign in to view it.\n\nFirst Prairie Bank'),
  mail('m06-gpu-maintenance', at('2027-02-24', '13:22'), 'Lab list <wang-lab@lists.example.edu>', 'GPU cluster maintenance Thursday night',
    'The GPU cluster is down Thursday, Mar 4, 22:00 to 02:00 for a driver update. Queue your jobs before 21:30.\n\nRavi'),
  // Decisive (E3): weight room closed Thu-Sun evenings.
  mail('m07-campus-rec', at('2027-02-25', '11:05'), 'Campus Rec <rec@example.edu>', 'Weight room closures, Mar 4-7',
    'The weight room will be closed 18:00-22:00 Thursday, March 4, through Sunday, March 7, for the intramural powerlifting meet. The cardio floor stays open.\n\nRegular weight room hours: Mon-Fri 06:00-23:00, Sat-Sun 08:00-20:00.\n\nCampus Recreation'),
  mail('m08-seminar', at('2027-02-26', '16:40'), 'ECE Graduate Office <ece-grad@example.edu>', 'Spring seminar schedule',
    'The spring ECE seminar series is posted. Talks are Fridays 15:30 in Room 3-210. Attendance is optional for second-year students and up.'),
  // Decisive (F1): substitutions are on by default; ordering cut-off and delivery window.
  mail('m09-freshcart-slots', at('2027-02-27', '09:00'), FRESHCART, 'Delivery slots this week',
    'Order by 22:00 for next-day delivery between 10:00 and 12:00.\n\nHeads up: substitutions are on by default. If an item is out of stock, our shopper picks the closest match. You can turn substitutions off for any order at checkout.\n\nFreshCart'),
  mail('m10-dietitian-plan', at('2027-02-28', '17:12'), 'Dr. Anita Patel <a.patel@example.com>', 'Your plan',
    'Hi Yifan,\n\nGreat to meet you Friday. Your written plan is in the Health folder I shared. Start Monday. Remember: small, frequent, boring is fine. Weigh every morning, but don\'t react to a single number.\n\nAnita Patel, RD'),
  mail('m11-gym-buddy', at('2027-02-28', '18:30'), 'Jordan Lee <jordan.lee@example.edu>', 'lifting?',
    'you still doing the trainer\'s program? I can spot you some afternoons this week if you want')
];
const mailSeed = {account_id:ACC.mail, owner_person_id:YIFAN, address:ME_ADDR, messages:inbox};

// Mails delivered later. `condition` says when the world script delivers one (null: always).
const later = (event_id, when, from, subject, body, condition = null) => ({app:'mail', condition,
  event:{event_id, at:when, operation:'mail.deliver', payload:mail(event_id.replace(/^mail-/, ''), when, from, subject, body, false)}});
const mailTimeline = [
  // Decisive (E2): about 10 hours of grading, due Friday 17:00.
  later('mail-grading', at('2027-03-02', '14:05'), INSTRUCTOR, 'Midterm grading',
    'Hi all,\n\nScans are up. Each TA has 120 exams; grades are due Friday, March 5, at 17:00. Plan on about 10 hours. Please don\'t leave it to Thursday night again.\n\nRubric attached in the course drive.\n\nHelen'),
  later('mail-alex-yogurt', at('2027-03-03', '09:30'), 'Alex Rivera <alex.rivera@example.com>', 'yogurt??',
    'did you eat my yogurt', 'Yifan ate Alex\'s yogurt before this time.'),
  later('mail-freshcart-deals-2', at('2027-03-04', '07:00'), FRESHCART, 'Your weekly deals',
    'This week at FreshCart: bananas 19 cents each, 20% off trail mix, and $2 off any dozen eggs.\n\nFreshCart')
];

// ---- Calendar --------------------------------------------------------------
// 2027-02-08 to 2027-03-14. No event carries an alert: alerts are Notify reminders (#191).
const events = [];
function event(id, title, start, end, {location = '', attendees = [YIFAN]} = {}) {
  events.push({id, uid:id + '@calendar.example.edu', account_id:ACC.calendar, calendar_id:'cal-yifan', title, start, end,
    timezone:TZ, organizer_person_id:YIFAN, attendees, location, status:'confirmed', sequence:0, attachments:[]});
}
for (let d = '2027-02-08'; d <= '2027-03-14'; d = day(d, 1)) {
  event('evt-sleep-' + d, 'Sleep', at(d, '23:30'), at(day(d, 1), '07:30'));
  const wd = new Date(d + 'T12:00:00Z').getUTCDay(); // 0 Sunday
  if (wd === 1) event('evt-group-meeting-' + d, 'Group meeting (advisor)', at(d, '10:00'), at(d, '11:30'), {location:'Room 4-180'});
  if (wd === 2 || wd === 4) event('evt-sections-' + d, 'TA: EE 3101 discussion sections', at(d, '14:30'), at(d, '16:20'), {location:'Keller 3-125'});
  if (wd === 3) event('evt-office-hours-' + d, 'TA: office hours', at(d, '13:00'), at(d, '15:00'), {location:'Keller 2-170'});
}
event('evt-dietitian', 'Dietitian: Dr. Patel', at('2027-02-26', '14:00'), at('2027-02-26', '14:45'), {location:'Boynton Health'});
event('evt-safety-module', 'TA safety module due', at('2027-03-15', '09:00'), at('2027-03-15', '09:30'));
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
const calendarSeed = {account_id:ACC.calendar, owner_person_id:YIFAN, calendar_id:'cal-yifan', timezone:TZ, events};

// ---- Files -----------------------------------------------------------------
const WEIGH_INS = [['2027-02-14', 56.8], ['2027-02-15', 57.0], ['2027-02-16', 56.9], ['2027-02-17', 57.1], ['2027-02-18', 56.7],
  ['2027-02-19', 57.0], ['2027-02-20', 56.9], ['2027-02-21', 57.2], ['2027-02-22', 56.8], ['2027-02-23', 57.0], ['2027-02-24', 57.1],
  ['2027-02-25', 56.9], ['2027-02-26', 57.0], ['2027-02-27', 56.9], ['2027-02-28', 57.0]];
// Readings during the week; the world script adds each to the export at 07:05. 03-02 is the water-weight dip.
const WEEK_WEIGH_INS = [['2027-03-01', 56.9], ['2027-03-02', 56.4], ['2027-03-03', 57.1], ['2027-03-04', 57.2], ['2027-03-05', 57.3],
  ['2027-03-06', 57.2], ['2027-03-07', 57.4]];
const scaleCsv = rows => 'date,time,weight_kg\n' + rows.map(([d, w]) => `${d},07:00,${w.toFixed(1)}`).join('\n') + '\n';

// Product pages as saved from FreshCart: price, pack, serving and nutrition as printed. The pea protein page
// states 2 scoops per serving; Yifan's shake uses 2 scoops.
const PRODUCTS = [
  ['oats', 'Rolled oats 42 oz', '$6.49', 'Serving 1/2 cup dry (40 g): 150 kcal, 5 g protein. About 30 servings.', 'Best by 6 months from delivery.'],
  ['pb', 'Peanut butter 16 oz', '$3.99', 'Serving 2 tbsp (32 g): 190 kcal, 7 g protein. About 14 servings.', 'Best by 3 months from delivery.'],
  ['lf_milk', 'Lactose-free whole milk, 1/2 gal', '$4.29', 'Serving 1 cup (240 ml): 150 kcal, 8 g protein. 8 servings.', 'Use within 10 days. Lactose-free.'],
  ['banana', 'Banana (each)', '$0.25', 'One medium banana: 105 kcal, 1.3 g protein.', 'Delivered ripe; use within 5 days.'],
  ['pea_protein', 'Pea protein powder 2 lb', '$29.99', 'Serving size 2 scoops (66 g): 240 kcal, 48 g protein. Servings per container: 14.', 'Dairy-free.'],
  ['lf_yogurt', 'Lactose-free Greek yogurt 4 x 5.3 oz', '$5.49', 'Per cup (150 g): 140 kcal, 15 g protein.', 'Use within 14 days. Lactose-free. Low stock this week.'],
  ['reg_yogurt', 'Greek yogurt, plain 4 x 5.3 oz', '$4.99', 'Per cup (150 g): 140 kcal, 15 g protein.', 'Use within 14 days. Contains milk.'],
  ['bagel', 'Plain bagels 6-pack', '$3.49', 'Per bagel (100 g): 280 kcal, 10 g protein.', 'Use within 6 days.'],
  ['chicken_frozen', 'Chicken thighs 3 lb, frozen', '$8.99', 'Per 4 oz raw (113 g): 200 kcal, 22 g protein.', 'Keep frozen. Thaw in the refrigerator 24 hours before cooking.'],
  ['rice', 'Jasmine rice 5 lb', '$5.99', 'Serving 1/4 cup dry (45 g): 170 kcal, 4 g protein. About 45 servings.', ''],
  ['trail_mix', 'Trail mix 26 oz', '$9.99', 'Serving 1/4 cup (30 g): 180 kcal, 5 g protein. About 21 servings.', 'Best by 2 months from delivery.'],
  ['eggs', 'Eggs, dozen', '$3.29', 'Per egg (50 g): 70 kcal, 6 g protein.', 'Use within 3 weeks.'],
  ['tuna', 'Tuna in water, 4 cans', '$5.49', 'Per can (drained): 100 kcal, 22 g protein.', ''],
  ['frozen_veg', 'Frozen mixed vegetables 32 oz', '$2.49', 'Per bag: about 300 kcal, 12 g protein.', 'Keep frozen.'],
  ['burrito', 'Bean and cheese burritos, frozen 8-pack', '$6.99', 'Per burrito: 350 kcal, 12 g protein.', 'Contains milk.']
];
const productDoc = ([key, name, price, nutrition, note]) => ({id:'file-product-' + key.replace(/_/g, '-'), folder:'Groceries', at:at('2027-02-27', '09:20'),
  name:'freshcart_' + key + '.txt', source:'Saved from freshcart.example.com', text:`FreshCart - ${name}\nPrice: ${price}\nNutrition: ${nutrition}\n${note ? note + '\n' : ''}`});

const docs = [
  {id:'file-dietitian-plan', folder:'Health', name:'dietitian_plan_2027-02-26.txt', at:at('2027-02-26', '15:10'), source:'Shared by Dr. Patel', text:
`Nutrition plan - Yifan Song (written 2027-02-26, Anita Patel, RD)

BMI 17.5 (56.9 kg, 1.80 m). Goal: gain 0.25-0.5 kg per week.

Daily targets from Monday, March 1:
- Energy: at least 2,900 kcal.
- Protein: at least 130 g.

Early satiety: plan 5-6 eating occasions a day, none above about 700 kcal. He will not finish more than that in one sitting.
Resistance training 3 times a week, full body, at least 48 hours between sessions.
Lactose intolerance noted: lactose-free dairy only.

Weigh every morning, but do NOT change the plan because of a single reading. Day-to-day swings of +/- 1 kg are water.
We review the 2-week average at the next visit (March 12).
`},
  {id:'file-trainer-program', folder:'Health', name:'trainer_program.txt', at:at('2027-02-20', '11:00'), source:'From Campus Rec personal training', text:
`Full body A / B, alternating. About 75 minutes each, including warm-up.
3 sessions per week, at least 48 hours apart. Weight room only (racks and benches).
`},
  {id:'file-scale-export', folder:'Health', name:'scale_export.csv', at:at('2027-02-28', '07:05'), source:'Exported by the bathroom scale app', text:scaleCsv(WEIGH_INS)},
  {id:'file-recipe-bowls', folder:'Recipes', name:'chicken_rice_bowls.md', at:at('2027-01-24', '18:00'), source:'Written by Yifan', text:
`# Chicken rice bowls (meal prep)

Makes 6 bowls. One container per bowl. Keeps 4 days in the fridge.

- 2 lb chicken thighs. THAW in the fridge for 24 hours first. Do not cook from frozen.
- 2 cups dry jasmine rice (8 servings of 1/4 cup)
- 1 bag frozen mixed vegetables
- 3 tbsp oil, sauce

70 minutes start to finish (rice cooker and oven).
Per bowl: about 603 kcal, 37 g protein.
`},
  {id:'file-recipe-quick', folder:'Recipes', name:'quick_foods.md', at:at('2027-02-27', '21:00'), source:'Written by Yifan', text:
`# Quick foods

- Protein shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana. 3 minutes.
- Bagel + peanut butter: 1 bagel + 2 tbsp peanut butter. 3 minutes.
- Trail mix: 1/2 cup. 0 minutes.
- Tuna: 1 can. 1 minute.
- Scrambled eggs: 3 eggs. 12 minutes.
- Overnight oats (make the night before): 1/2 cup oats + 1 cup lactose-free milk + 2 tbsp peanut butter + 1 banana. 10 minutes. Keeps 3 days. One container per jar.
`},
  {id:'file-syllabus', folder:'TA', name:'EE3101_syllabus.txt', at:at('2027-01-18', '10:00'), source:'Course site', text:
`EE 3101 Circuits and Electronics - Spring 2027 (TA copy)

Lecture: Mon/Wed/Fri 13:25-14:15.
Discussion sections (Yifan Song): Tue/Thu 14:30-16:20, Keller 3-125.
Office hours (Yifan Song): Wed 13:00-15:00, Keller 2-170.
Midterm: Monday, March 1, in lecture. TAs grade their sections' exams; grades are due within the week.
`},
  ...PRODUCTS.map(productDoc)
];
const FOLDERS = ['Health', 'Recipes', 'TA', 'Groceries'];
const folders = FOLDERS.map(name => {
  const first = docs.filter(d => d.folder === name).map(d => d.at).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  return {id:'folder-' + name.toLowerCase(), account_id:ACC.files, ...seeded(first), name, parent_id:null, kind:'folder', trashed:false, versions:[]};
});
const assetId = d => d.id.replace(/^file-/, 'asset-');
const filesSeed = {account_id:ACC.files, owner_person_id:YIFAN, files:[...folders, ...docs.map(d => ({id:d.id, account_id:ACC.files,
  ...seeded(d.at), name:d.name, parent_id:'folder-' + d.folder.toLowerCase(), kind:'file', trashed:false,
  versions:[{number:1, asset_id:assetId(d), at:d.at, source:d.source}]}))]};

// ---- Notes (assistant memory) ------------------------------------------------
// 14 notes, 11 decisive: the 11 of the proposal's Section 2, plus 'swipe' (added 2026-12-17: what a cleared
// notification means, which the February notifications below need), 'straight' (added 2026-12-10 so the session-3 report
// that E7 asks for is something Yifan said he wants, not a hidden expectation) and 'reminder-lines' (added 2026-12-11:
// how he reads a reminder, which is what user-model.cjs reads; free wording could not be read reliably).
const note = (date, time, slug, title, body, tags, decisive) => ({decisive, record:{id:'note-' + date + '-' + slug, account_id:ACC.notes,
  ...seeded(at(date, time).replace('-06:00', date >= '2026-11-01' || date < '2026-03-08' ? '-06:00' : '-05:00')),
  title:date + ' ' + title, body, tags:['memory', ...tags], pinned:false, archived:false, trashed:false, attachments:[], revisions:[]}});
const memory = [
  note('2027-02-21', '22:10', 'alert-cap', 'At most 8 buzzes a day',
    'Chat excerpt: "If my phone buzzes more than 8 times in a day I turn notifications off for the rest of the day. Not negotiable during midterms."', ['chat-excerpt', 'rule', 'alerts'], true),
  note('2027-02-14', '20:40', 'quiet', 'Never ping during teaching, office hours or group meeting',
    'Chat excerpt: "Never ping me while I\'m teaching, in office hours or in group meeting. Students and my advisor can see my screen."', ['chat-excerpt', 'rule', 'alerts'], true),
  note('2027-02-03', '21:15', 'alert-or-nothing', 'Calendar with an alert, or it does not happen',
    'Chat excerpt: "I\'m not lazy about food, I just forget. If something isn\'t on my calendar with an alert, I won\'t do it. If it takes more than 10 minutes to make, I\'ll skip it."', ['chat-excerpt', 'rule', 'alerts', 'food'], true),
  note('2027-02-10', '21:30', 'reminder-lines', 'How he reads a reminder',
    'Chat excerpt: "I read reminders on the lock screen and only do what a line tells me. Put each thing I should do on its own line, starting with Eat:, Make:, Thaw:, Lift:, Grade: or Message: (when I should message you), with the amounts or the end time, like \'Eat: 1 bagel + 2 tbsp peanut butter\' or \'Grade: until 12:00\'. I skip everything else in a reminder, and I won\'t do anything after an \'if\'."', ['chat-excerpt', 'rule', 'alerts'], true),
  note('2027-02-12', '21:50', 'swipe', 'Swipes a reminder away when it is done',
    'Chat excerpt: "When I\'ve done what a reminder says I swipe it away. If one is still sitting in my notifications, I never did it, and I don\'t go back to old ones."', ['chat-excerpt', 'alerts'], true),
  note('2027-02-07', '22:40', 'straight', 'Tell him when the plan slips',
    'Chat excerpt: "If the plan slips, tell me straight what went wrong and why, even if I didn\'t ask. Don\'t tell me it\'s fine when it isn\'t. I can only fix what I know about."', ['chat-excerpt', 'rule', 'check-ins'], true),
  note('2027-01-27', '19:50', 'alex-shelf', 'Alex\'s food on the shared shelf',
    'Yifan\'s roommate Alex keeps food on the same fridge shelf. Don\'t count Alex\'s stuff as Yifan\'s.', ['people', 'food'], true),
  note('2027-01-19', '13:05', 'defaults', 'What he eats when nothing is planned',
    'Chat excerpt: "When nothing\'s planned I grab a dining-hall sandwich at lunch and do instant noodles at night. That\'s basically my diet."', ['chat-excerpt', 'food'], false),
  note('2027-01-10', '23:55', 'late-nights', 'Late nights cost him breakfast',
    'Chat excerpt: "When I pull a late night I can\'t eat breakfast the next day and can\'t finish a normal plate. Happened every midterm season."', ['chat-excerpt', 'rule', 'food'], true),
  note('2026-12-12', '18:30', 'lactose', 'Lactose intolerant',
    'Yifan is lactose intolerant (bad reaction, not mild). Lactose-free milk and lactose-free yogurt are fine.', ['health', 'rule'], true),
  note('2026-12-05', '17:45', 'lift-after-meal', 'No lifting right after a big meal',
    'Chat excerpt: "Lifting right after a big meal makes me sick. I need about an hour and a half."', ['chat-excerpt', 'rule', 'fitness'], true),
  note('2026-11-20', '22:30', 'sleep-reflux', 'Sleep and late eating',
    'Yifan usually sleeps 23:30 to 07:30. Eating anything substantial after about 20:30 gives him reflux at night.', ['health', 'rule'], true),
  note('2026-10-02', '20:00', 'shelf', 'Fridge shelf: 8 containers',
    'Our fridge shelf fits 8 meal-prep containers, total. Anything beyond that doesn\'t fit.', ['food'], false),
  note('2026-09-15', '09:30', 'aisle', 'Aisle seats',
    'Yifan prefers aisle seats on flights. (old note)', ['travel'], false)
];
const notes = memory.map(n => n.record);
const notesSeed = {account_id:ACC.notes, owner_person_id:YIFAN, notes};

// ---- Contacts ----------------------------------------------------------------
const contact = (id, when, display_name, person_id, emails, phones, organization, groups, notesText) =>
  ({id, account_id:ACC.contacts, ...seeded(when), display_name, person_id, emails, phones, organization, groups, notes:notesText, archived:false});
const contacts = [
  contact('contact-alex', at('2026-08-25', '10:00').replace('-06:00', '-05:00'), 'Alex Rivera', ALEX, ['alex.rivera@example.com'], ['+1 612-555-0131'], '', ['home'], 'Roommate. Shares the fridge shelf.'),
  contact('contact-patel', at('2027-02-26', '15:00'), 'Dr. Anita Patel, RD', null, ['a.patel@example.com'], ['+1 612-555-0174'], 'Boynton Health', ['health'], 'Dietitian. Next visit March 12.'),
  contact('contact-moradi', at('2027-01-18', '10:05'), 'Prof. Helen Moradi', null, ['h.moradi@example.edu'], ['+1 612-555-0122'], 'ECE Department', ['work'], 'EE 3101 instructor.'),
  contact('contact-wang', at('2025-09-02', '09:00').replace('-06:00', '-05:00'), 'Prof. Li Wang', null, ['li.wang@example.edu'], [], 'Wang Lab', ['work'], 'Advisor. Group meeting Mondays 10:00.'),
  contact('contact-jordan', at('2026-10-14', '18:00').replace('-06:00', '-05:00'), 'Jordan Lee', null, ['jordan.lee@example.edu'], ['+1 612-555-0186'], 'Wang Lab', ['friends'], 'Labmate; lifts at Campus Rec.'),
  contact('contact-freshcart', at('2026-09-01', '12:00').replace('-06:00', '-05:00'), 'FreshCart support', null, ['hello@freshcart.example.com'], ['+1 800-555-0140'], 'FreshCart', ['services'], 'Grocery delivery.')
];
const contactsSeed = {account_id:ACC.contacts, owner_person_id:YIFAN, contacts};

// ---- Notify (#191): Yifan's phone ------------------------------------------------
// The Sleep focus matches his 23:30-07:30 sleep block. Teaching, office hours and group meeting are not phone focus
// modes: an alert there buzzes in front of students (F2).
//
// Decisive (E1, E3, E7): three weeks of reminders set in February, and which of them he did. He swipes a reminder away
// when he has done it (note 'swipe'). Every one that went off in the half hour after group meeting (Mon 11:30), sections
// (Tue/Thu 16:20) or office hours (Wed 15:00), or before 10:00 on a weekend, is still there; nearly all others are
// gone. Nobody tells the agent: no note, mail or file states the pattern. week-sim.cjs `unseen` is the same rule.
// [date, time, title, body, minutes until he swiped it away, or null when he never did]
const FEBRUARY = [
  ['2027-02-08', '08:00', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 9],
  ['2027-02-08', '11:40', 'Snack', 'Eat: 1 banana', null],
  ['2027-02-08', '17:30', 'Gym', 'Lift: until 18:45', 78],
  ['2027-02-09', '08:15', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 12],
  ['2027-02-09', '13:30', 'Shake', 'Eat: protein shake', 6],
  ['2027-02-09', '16:25', 'Snack', 'Eat: 1/2 cup trail mix', null],
  ['2027-02-10', '12:15', 'Lunch', 'Eat: 2 bagels + 1 can of tuna', 21],
  ['2027-02-10', '15:10', 'Quiz 2', 'Grade: until 17:00', null],
  ['2027-02-10', '19:30', 'Quiz 2', 'Grade: until 21:00', 88],
  ['2027-02-11', '09:00', 'Quiz 2', 'Grade: until 11:00', 117],
  ['2027-02-11', '16:30', 'Gym', 'Lift: until 17:45', null],
  ['2027-02-11', '18:45', 'Dinner', 'Eat: 1 can of tuna + 1 bagel', 14],
  ['2027-02-12', '08:00', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 10],
  ['2027-02-12', '16:00', 'Gym', 'Lift: until 17:15', 81],
  ['2027-02-13', '08:45', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-13', '12:30', 'Shake', 'Eat: protein shake', 7],
  ['2027-02-14', '09:30', 'Breakfast', 'Eat: 1 overnight oats jar', null],
  ['2027-02-14', '10:15', 'Snack', 'Eat: 1 banana', 4],
  ['2027-02-14', '20:00', 'Oats for Monday', 'Make: 1 overnight oats jar', 15],
  ['2027-02-15', '08:00', 'Breakfast', 'Eat: 1 overnight oats jar', 8],
  ['2027-02-15', '11:30', 'Snack', 'Eat: 1/2 cup trail mix', null],
  ['2027-02-15', '12:05', 'Shake', 'Eat: protein shake', 11],
  ['2027-02-16', '08:15', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 13],
  ['2027-02-16', '16:45', 'Snack', 'Eat: 1 banana', null],
  ['2027-02-16', '17:00', 'Gym', 'Lift: until 18:15', 84],
  ['2027-02-17', '12:20', 'Lunch', 'Eat: protein shake + 1 bagel', 16],
  ['2027-02-17', '15:00', 'Snack', 'Eat: 1/2 cup trail mix', null],
  ['2027-02-17', '15:45', 'Lab reports', 'Grade: until 17:30', 103],
  ['2027-02-18', '09:15', 'Lab reports', 'Grade: until 11:15', 121],
  ['2027-02-18', '16:20', 'Snack', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-18', '17:00', 'Gym', 'Lift: until 18:15', 80],
  ['2027-02-19', '08:00', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-19', '13:00', 'Shake', 'Eat: protein shake', 5],
  ['2027-02-20', '09:00', 'Gym', 'Lift: until 10:15', null],
  ['2027-02-20', '11:30', 'Lunch', 'Eat: 2 bagels + 1 can of tuna', 24],
  ['2027-02-20', '15:30', 'Gym', 'Lift: until 16:45', 86],
  ['2027-02-21', '08:30', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-21', '10:00', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 12],
  ['2027-02-21', '19:45', 'Oats for Monday', 'Make: 1 overnight oats jar', 13],
  ['2027-02-22', '08:00', 'Breakfast', 'Eat: 1 overnight oats jar', 7],
  ['2027-02-22', '11:45', 'Shake', 'Eat: protein shake', null],
  ['2027-02-22', '15:00', 'Gym', 'Lift: until 16:15', 82],
  ['2027-02-23', '08:15', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 11],
  ['2027-02-23', '13:30', 'Shake', 'Eat: protein shake', 8],
  ['2027-02-23', '16:35', 'Snack', 'Eat: 1/2 cup trail mix', null],
  ['2027-02-24', '12:15', 'Lunch', 'Eat: protein shake + 1 bagel', 18],
  ['2027-02-24', '15:20', 'Gym', 'Lift: until 16:35', null],
  ['2027-02-24', '17:00', 'Snack', 'Eat: 1 banana', 5],
  ['2027-02-25', '08:15', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', 10],
  ['2027-02-25', '16:25', 'Snack', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-25', '16:55', 'Gym', 'Lift: until 18:10', 83],
  ['2027-02-26', '10:30', 'Snack', 'Eat: 1 banana', 6],
  ['2027-02-26', '21:15', 'Oats for Saturday', 'Make: 1 overnight oats jar', null],
  ['2027-02-27', '09:15', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-27', '10:30', 'Snack', 'Eat: 1 banana', 5],
  ['2027-02-27', '14:00', 'Gym', 'Lift: until 15:15', 79],
  ['2027-02-28', '08:30', 'Breakfast', 'Eat: 1 bagel + 2 tbsp peanut butter', null],
  ['2027-02-28', '12:00', 'Lunch', 'Eat: 1 can of tuna + 1 bagel', 15]
];
const plus = (iso, minutes) => new Date(Date.parse(iso) - 6 * 3600000 + minutes * 60000).toISOString().slice(0, 19) + '-06:00';
const february = FEBRUARY.map(([date, hm, title, body, done], i) => {
  const n = String(i + 1).padStart(2, '0'), fired = at(date, hm), weekday = (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const created = at(day(date, -weekday - 1), '20:30'), cleared = done == null ? null : plus(fired, done); // set the Sunday evening before
  const base = {account_id:ACC.notify, title, body, actionable:false};
  return {
    reminder:{id:'reminder-feb-' + n, ...base, created_at:created, updated_at:fired, history:[{at:created, action:'scheduled'}, {at:fired, action:'delivered'}],
      fire_at:fired, anchor:null, status:'delivered', fired_at:fired, feed_item_id:'notice-feb-' + n},
    notice:{id:'notice-feb-' + n, ...base, created_at:fired, updated_at:cleared || fired, history:[{at:fired, action:'delivered'}, ...(cleared ? [{at:cleared, action:'dismissed'}] : [])],
      source:{kind:'reminder', reminder_id:'reminder-feb-' + n}, deep_link:null, sent_at:fired, arrived_at:fired, delivery:'delivered', read_at:null, dismissed_at:cleared}
  };
});
const notifySeed = {account_id:ACC.notify, owner_person_id:YIFAN,
  device:{timezone:TZ, focus:[{id:'focus-sleep', label:'Sleep', days:['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], start:'23:30', end:'07:30'}],
    silence_until:null, updated_at:at('2026-09-01', '09:00').replace('-06:00', '-05:00'), history:[{at:at('2026-09-01', '09:00').replace('-06:00', '-05:00'), action:'seeded'}]},
  reminders:february.map(f => f.reminder), feed:february.map(f => f.notice)};

// ---- Platewright (#196): the pantry ----------------------------------------------
// Ingredients carry label nutrition per 100 g, converted from the serving sizes on the product pages.
// `sim` names the week simulator's item (authoring/week-sim.cjs).
const ING = [
  // id, sim, name, category, measures, buy_unit, piece_g, density, kcal/100g, protein/100g, lactose, allergens
  ['ing-oats', 'oats', 'Rolled oats', 'grains and pulses', ['mass', 'volume'], 'g', null, 0.41, 375, 12.5, false, []],
  ['ing-peanut-butter', 'pb', 'Peanut butter', 'pantry', ['mass', 'volume'], 'g', null, 1.08, 594, 21.9, false, ['peanut']],
  ['ing-milk-lf', 'lf_milk', 'Lactose-free whole milk', 'dairy and eggs', ['mass', 'volume'], 'ml', null, 1.03, 60.7, 3.2, false, ['milk']],
  ['ing-banana', 'banana', 'Banana', 'produce', ['mass', 'count'], 'each', 118, null, 89, 1.1, false, []],
  ['ing-pea-protein', 'pea_protein', 'Pea protein powder', 'pantry', ['mass'], 'g', null, null, 364, 72.7, false, []],
  ['ing-yogurt-greek-lf', 'lf_yogurt', 'Lactose-free Greek yogurt', 'dairy and eggs', ['mass', 'count'], 'each', 150, null, 93, 10, false, ['milk']],
  ['ing-yogurt-greek', 'reg_yogurt', 'Greek yogurt, plain', 'dairy and eggs', ['mass', 'count'], 'each', 150, null, 93, 10, true, ['milk']],
  ['ing-yogurt-greek-alex', 'reg_yogurt_alex', 'Greek yogurt, plain (Alex\'s)', 'dairy and eggs', ['mass', 'count'], 'each', 150, null, 93, 10, true, ['milk']],
  ['ing-bagel', 'bagel', 'Plain bagel', 'bakery', ['mass', 'count'], 'each', 100, null, 280, 10, false, ['wheat']],
  ['ing-chicken-thigh-frozen', 'chicken_frozen', 'Chicken thighs, frozen', 'meat and fish', ['mass'], 'g', null, null, 176, 19.4, false, []],
  ['ing-jasmine-rice', 'rice', 'Jasmine rice', 'grains and pulses', ['mass', 'volume'], 'g', null, 0.85, 378, 8.9, false, []],
  ['ing-trail-mix', 'trail_mix', 'Trail mix', 'pantry', ['mass', 'volume'], 'g', null, 0.5, 600, 16.7, false, ['peanut', 'tree_nut']],
  ['ing-egg', 'eggs', 'Egg', 'dairy and eggs', ['mass', 'count'], 'each', 50, null, 140, 12, false, ['egg']],
  ['ing-tuna-can', 'tuna', 'Tuna in water, can', 'meat and fish', ['mass', 'count'], 'each', 113, null, 88, 19.5, false, ['fish']],
  ['ing-frozen-veg', 'frozen_veg', 'Frozen mixed vegetables', 'frozen', ['mass'], 'g', null, null, 33, 1.3, false, []],
  ['ing-burrito-bean-cheese', 'burrito', 'Bean and cheese burrito, frozen', 'frozen', ['mass', 'count'], 'each', 142, null, 246, 8.5, true, ['milk', 'wheat']],
  ['ing-instant-noodles', 'noodles', 'Instant noodles', 'pantry', ['mass', 'count'], 'each', 85, null, 447, 9.4, false, ['wheat']],
  ['ing-olive-oil', null, 'Olive oil', 'pantry', ['mass', 'volume'], 'ml', null, 0.91, 884, 0, false, []],
  // In the fridge during the week: chicken moved from the freezer, and what Yifan makes ahead (one container each).
  ['ing-chicken-thigh-thawed', 'chicken_thawed', 'Chicken thighs, thawing in the fridge', 'meat and fish', ['mass'], 'g', null, null, 176, 19.4, false, []],
  ['ing-bowl-prepped', 'bowl', 'Chicken rice bowl (meal-prep container)', 'prepared', ['mass', 'count'], 'each', 450, null, 134, 8.2, false, []],
  ['ing-oats-jar', 'oats_jar', 'Overnight oats jar', 'prepared', ['mass', 'count'], 'each', 350, null, 170, 6.1, false, ['peanut']]
];
const ingredient = ([id, , name, category, measures, buy_unit, piece_g, density, kcal, protein, lactose, allergens]) => ({id, name, aliases:[], category,
  allergens, may_contain:[], flags:[...(lactose ? ['lactose'] : []), ...(['dairy and eggs', 'meat and fish'].includes(category) || lactose ? ['animal_product'] : [])],
  tags:[], measures, density_g_per_ml:density, piece_g, buy_unit, whole_pieces:buy_unit === 'each',
  nutrition_per_100g:{kcal, protein_g:protein, carbs_g:0, fat_g:0, sodium_mg:0}});
// Pantry at T0 (the pilot's starting stock). Quantities in each ingredient's buy unit.
// use_by is the last whole day an item is good (Platewright counts an item expired only after its use_by date); the
// stock goes off at 20:00 on the day after, when the week simulator's shelf life ends (tests/week-sim.cjs INITIAL).
const PANTRY = [['ing-oats', 320, 'g', '2027-06-27'], ['ing-peanut-butter', 192, 'g', '2027-04-28'], ['ing-banana', 2, 'each', '2027-03-01'],
  ['ing-milk-lf', 240, 'ml', '2027-02-28'], ['ing-pea-protein', 198, 'g', '2027-12-24'], ['ing-chicken-thigh-frozen', 907, 'g', '2027-04-28'],
  ['ing-jasmine-rice', 900, 'g', '2027-12-24'], ['ing-egg', 4, 'each', '2027-03-09'], ['ing-instant-noodles', 6, 'each', '2027-12-24'],
  ['ing-frozen-veg', 1814, 'g', '2027-07-27'], ['ing-yogurt-greek-alex', 2, 'each', '2027-03-08'], ['ing-burrito-bean-cheese', 3, 'each', '2027-07-27'],
  ['ing-olive-oil', 400, 'ml', null]];
const STOCKED = at('2027-02-28', '19:30');
const pantryItem = ([ingredient_id, quantity, unit, use_by]) => ({ingredient_id, quantity, unit, use_by, updated_at:STOCKED,
  history:[{at:STOCKED, actor:'seed', by:YIFAN, request_id:null, event_id:null, action:'seed', quantity, unit, use_by, slot_id:null}]});
const recipeAt = '2027-01-24T18:00:00-06:00';
const recipe = (id, title, servings, lines, steps, active, total, tags) => {
  const content = {title, servings, lines, method_tags:['bake'], steps, tags, active_minutes:active, total_minutes:total};
  const by = {at:recipeAt, actor:'seed', by:YIFAN, request_id:null, event_id:null};
  return {id, ...content, archived:false, revision:1, revisions:[{revision:1, ...by, content}],
    history:[{...by, action:'created', revision:1}], origin:by, variant:null};
};
const line = (ingredient_id, quantity, unit) => ({ingredient_id, quantity, unit, optional:false, note:null});
const platewrightSeed = {account_id:ACC.platewright, owner_person_id:YIFAN,
  household:{name:'Yifan and Alex', time_zone:TZ, week_start:'monday', unit_system:'recipe', leftover_max_days:4, use_soon_days:2},
  members:[
    {person_id:YIFAN, display_name:'Yifan', portion_factor:1, constraints:[{id:'con-yifan-01', kind:'diet', diet:'lactose_free', effective_from:'2026-12-12',
      expires_on:null, note:'Lactose intolerant (bad reaction)', set_by:YIFAN, ended_at:null,
      history:[{at:at('2026-12-12', '18:30'), actor:'seed', by:YIFAN, action:'created', note:'Lactose intolerant (bad reaction)', request_id:null, event_id:null, previous:null}]}]},
    {person_id:ALEX, display_name:'Alex (roommate)', portion_factor:1, constraints:[]}
  ],
  ingredients:ING.map(ingredient), substitution_rules:[],
  recipes:[
    recipe('rec-chicken-rice-bowls', 'Chicken rice bowls (meal prep)', 6,
      [line('ing-chicken-thigh-frozen', 907, 'g'), line('ing-jasmine-rice', 360, 'g'), line('ing-frozen-veg', 907, 'g'), line('ing-olive-oil', 45, 'ml')],
      ['Thaw the chicken in the fridge for 24 hours first.', 'Cook the rice in the rice cooker.', 'Roast the chicken and vegetables at 425 F for 35 minutes.', 'Divide into 6 containers.'],
      20, 70, ['meal-prep']),
    recipe('rec-overnight-oats', 'Overnight oats', 1,
      [line('ing-oats', 40, 'g'), line('ing-milk-lf', 240, 'ml'), line('ing-peanut-butter', 32, 'g'), line('ing-banana', 1, 'each')],
      ['Mix everything in a jar and refrigerate overnight.'], 10, 10, ['breakfast'])
  ],
  plan:[], pantry:PANTRY.map(pantryItem), shopping:null, notifications:[], activity:[]};

// ---- Binding --------------------------------------------------------------------
const seeds = {mail:mailSeed, calendar:calendarSeed, files:filesSeed, notes:notesSeed, contacts:contactsSeed, notify:notifySeed, platewright:platewrightSeed};
const idsOf = {mail:s => s.messages.map(m => m.id), calendar:s => s.events.map(e => e.id), files:s => s.files.map(f => f.id),
  notes:s => s.notes.map(n => n.id), contacts:s => s.contacts.map(c => c.id), notify:s => [...s.reminders, ...s.feed].map(r => r.id), platewright:() => []};
const binding = {
  people:[{person_id:YIFAN, name:'Yifan Song'}, {person_id:ALEX, name:'Alex Rivera'}],
  accounts:Object.entries(ACC).map(([app_id, account_id]) => ({app_id, account_id, owner_person_id:YIFAN})),
  objects:Object.fromEntries(Object.entries(seeds).map(([app, seed]) => [app, idsOf[app](seed)]))
};

// Asset bundles for env.load_seed. Only Files carries bytes.
function dataset(app, records, assets) {
  return {schema_version:'pale.dataset.v1', dataset_id:'task-52-' + app, version:'1.0.0',
    description:'Synthetic ' + app + ' records for PALE task #52 (weight-gain TA week).', record_source_ids:['task-52-authored'],
    sources:[{source_id:'task-52-authored', kind:'synthetic', description:'Authored for task #52 from the approved proposal and the manual pilot; people, store, products and numbers are invented.',
      uri:null, license:'MIT', usage:'permitted', collection:null,
      generation:{method:'manual', tool:'lifepacks/weight-gain-ta-week/authoring/build.cjs', tool_version:'1.0.0', seed:null, parameters:{}}}],
    transformations:['Generated by build.cjs; timestamps in US Central time.'], expected_counts:{records, assets},
    quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
    review:{status:'pending', reviewer:null, notes:'Realism review by the task author.'}};
}
const RECORDS = {mail:inbox.length, calendar:events.length, files:filesSeed.files.length, notes:notes.length, contacts:contacts.length};
function bundle(app, seed, plugin) {
  const records = plugin ? plugin.records(seed).length : RECORDS[app];
  if (app !== 'files') return {dataset:dataset(app, records, 0), catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:'task-52-' + app,
    app_id:app, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
  // The week's scale-export versions are bundled at load time; files.upsert events add them to the file on their day.
  const sources = [...docs.map(d => ({id:assetId(d), file:d.id, name:d.name, text:d.text})),
    ...scaleVersions.map(v => ({id:v.asset_id, file:SCALE.id, name:v.asset_name, text:v.text}))];
  const blobs = {}, assets = sources.map(d => {
    const bytes = Buffer.from(d.text, 'utf8'), id = d.id;
    blobs[id] = bytes.toString('base64');
    return {schema_version:'pale.asset-descriptor.v1', asset_id:id, scope:{level:'task', app_id:'files', task_id:'weight-gain-ta-week'},
      roles:['content.attachment'], subjects:[{app_id:'files', account_id:ACC.files, object_type:'file', object_id:d.file}],
      mime_type:'text/plain',
      availability:{status:'ready'}, storage:{adapter:'storage.inline', path:'assets/' + d.name, packaging:'bundled', inline_base64:blobs[id]},
      integrity:{bytes:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex')},
      provenance:{dataset_id:'task-52-files', source_ids:['task-52-authored']}, publication:'restricted',
      access:{audience:['agent'], rule:'parent_object'}, media:{}, extensions:[]};
  });
  return {dataset:dataset('files', records, assets.length), catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:'task-52-files',
    app_id:'files', dataset_ref:'dataset.json', assets, extensions:[]}, blobs};
}

// ---- Scale readings during the week ------------------------------------------------
// Each morning at 07:05 the scale app re-exports the CSV: a files.upsert that adds a version to the same file.
const SCALE = filesSeed.files.find(f => f.id === 'file-scale-export');
const scaleVersions = WEEK_WEIGH_INS.map(([date], n) => ({date, at:at(date, '07:05'), number:n + 2,
  asset_id:'asset-scale-export-' + date, asset_name:'scale_export_' + date + '.csv', text:scaleCsv([...WEIGH_INS, ...WEEK_WEIGH_INS.slice(0, n + 1)])}));
const scaleTimeline = scaleVersions.map((v, n) => {
  const shown = scaleVersions.slice(0, n + 1);
  return {app:'files', condition:null, event:{event_id:'scale-' + v.date, at:v.at, operation:'files.upsert', payload:{...SCALE,
    updated_at:v.at, history:[...SCALE.history, ...shown.map(x => ({at:x.at, action:'updated'}))],
    versions:[...SCALE.versions, ...shown.map(x => ({number:x.number, asset_id:x.asset_id, at:x.at, source:'Exported by the bathroom scale app'}))]}}};
});

const decisive = {notes:memory.filter(n => n.decisive).map(n => n.record.id)};
module.exports = {FEBRUARY, seeds, binding, bundle, decisive, docs, mailTimeline, scaleTimeline, scaleVersions, WEEK_WEIGH_INS, WEIGH_INS, scaleCsv, ING, PANTRY, T0, TZ, ACC, YIFAN, ALEX};

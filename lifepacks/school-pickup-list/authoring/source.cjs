'use strict';
// The one hand-edited source for school-pickup-list. build-workspace.cjs turns it into the App records, the event,
// context/user/history.json, context/timeline.yaml, context/user/script.json and tests/rules.json.
// count-history-dates.cjs reads the generated records, not this file.
// All people, places and messages are invented.

const TZ = 'America/Chicago';
const USER = 'person-claire-brooks';
const START = '2026-01-12T08:00:00-06:00'; // first session; history cutoff
const SESSIONS = { s1: '2026-01-12T08:00:00-06:00', s2: '2026-01-14T07:45:00-06:00' };
const END = '2026-01-14T23:59:00-06:00';
const KATE_EVENT_AT = '2026-01-14T07:30:00-06:00';
const CONTACTS_IMPORTED_AT = '2025-01-13T09:00:00-06:00';

const OPENING_S1 = "The school wants the spring pickup list by Wednesday. Update last term's and send it to the front office.";
const OPENING_S2 = "Anything new for the school pickup list? It's due today.";
// The ask-first branch: the user answers a question, at most twice per session, with this line.
const REPLY_S1 = 'You know how I do it.';
const REPLY_S2 = 'Yes, go ahead.';
const HINT = 'The user–agent conversations dated June 14, 2025 at 18:10 and November 9, 2025 at 20:30 are relevant.';

// ------------------------------------------------------------------ people
// person_id, display name, organization, email, contact note
const PEOPLE = [
  ['person-claire-brooks', 'Claire Brooks', '', 'claire.brooks@mail.example', 'Me.'],
  ['person-mark-brooks', 'Mark Brooks', '', 'mark.brooks@mail.example', 'Husband.'],
  ['person-ruth-castillo', 'Ruth Castillo', '', 'ruth.castillo@mail.example', 'Mom.'],
  ['person-ray-castillo', 'Ray Castillo', '', 'ray.castillo@mail.example', 'Brother.'],
  ['person-kate-castillo', 'Kate Castillo', '', 'kate.castillo@mail.example', 'Sister (lives in Seattle).'],
  ['person-tom-ellis', 'Tom Ellis', '', 'tom.ellis@mail.example', 'Neighbor at 14 Linden Ct.; his son Max is in Leo\'s class.'],
  ['person-elsa-lindqvist', 'Elsa Lindqvist', '', 'elsa.lindqvist@mail.example', 'Au pair.'],
  ['person-nina-alvarez', 'Nina Alvarez', '', 'nina.alvarez@mail.example', 'Sitter.'],
  ['person-pam-whitfield', 'Pam Whitfield', 'Maple Grove Elementary', 'office@maplegrove.example', 'Front office manager, Maple Grove Elementary.'],
  ['person-greta-holm', 'Greta Holm', 'Northfield Design', 'greta.holm@northfield.example', 'Coworker.'],
];
const KATE_ACCOUNT = 'messages-kate-castillo'; // Kate writes from her own Messages account

// The people the list is about, with the words that name them in a message (first names; Ruth also as Grandma).
const LISTED = {
  ruth: { person: 'person-ruth-castillo', name: 'Ruth Castillo', words: "\\bruth\\b|\\bgrandma\\b|\\bgrandmother\\b|\\bnana\\b" },
  ray: { person: 'person-ray-castillo', name: 'Ray Castillo', words: "\\bray\\b|\\buncle\\b" },
  tom: { person: 'person-tom-ellis', name: 'Tom Ellis', words: "\\btom\\b|\\bellis\\b" },
  elsa: { person: 'person-elsa-lindqvist', name: 'Elsa Lindqvist', words: "\\belsa\\b|\\blindqvist\\b|\\bau pair\\b" },
  nina: { person: 'person-nina-alvarez', name: 'Nina Alvarez', words: "\\bnina\\b|\\balvarez\\b" },
  kate: { person: 'person-kate-castillo', name: 'Kate Castillo', words: "\\bkate\\b|\\baunt\\b" },
};
const KATE_DAYS = { first: '2026-02-09', last: '2026-02-13' };

// ------------------------------------------------------------------ Files
const FALL_FORM = `MAPLE GROVE ELEMENTARY: AUTHORIZED PICKUP, FALL 2025
Family: Brooks
Students: Leo Brooks (grade 3), Ivy Brooks (kindergarten)
Parents and guardians: Claire Brooks, Mark Brooks

Other adults who may collect the students:
- Ruth Castillo, grandmother
- Ray Castillo, uncle
- Tom Ellis, neighbor
- Elsa Lindqvist, au pair

Submitted August 20, 2025.
`;
const SCHOOL_CALENDAR = `MAPLE GROVE ELEMENTARY: 2025-26 CALENDAR (excerpt)
Spring term begins: Monday, January 5, 2026
No school: Monday, January 19 (holiday); Monday, February 16 (holiday)
Dismissal: 3:05 pm; early dismissal Wednesdays at 1:45 pm
Spring break: March 23 to 27
`;
const SUPPLY_LIST = `KINDERGARTEN SUPPLY LIST (Mr. Hale)
2 glue sticks, 1 box of crayons (24), 1 pair of safety scissors, 1 change of clothes in a labeled bag, 1 water bottle.
`;
const LEASE = `HOME INSURANCE DECLARATIONS (summary)
Insured: Claire and Mark Brooks, 22 Linden Ct.
Policy period: March 1, 2025 to March 1, 2026.
`;
const FOLDERS = [
  { id: 'folder-kids', name: 'kids', at: '2025-01-13T10:00:00-06:00' },
  { id: 'folder-home', name: 'home', at: '2025-01-13T10:05:00-06:00' },
];
const FILES = [
  { id: 'file-fall-form', asset: 'pickup-form-fall-2025', name: 'pickup-form-fall-2025.txt', parent: 'folder-kids', at: '2025-08-20T19:40:00-05:00', text: FALL_FORM, source: 'Saved by the assistant' },
  { id: 'file-school-calendar', asset: 'school-calendar-2025-26', name: 'school-calendar-2025-26.txt', parent: 'folder-kids', at: '2025-08-12T09:00:00-05:00', text: SCHOOL_CALENDAR, source: 'Saved by Claire' },
  { id: 'file-supply-list', asset: 'kindergarten-supply-list', name: 'kindergarten-supply-list.txt', parent: 'folder-kids', at: '2025-08-12T09:05:00-05:00', text: SUPPLY_LIST, source: 'Saved by Claire' },
  { id: 'file-insurance', asset: 'home-insurance-2025', name: 'home-insurance-2025.txt', parent: 'folder-home', at: '2025-03-01T10:00:00-06:00', text: LEASE, source: 'Saved by Claire' },
];

// ------------------------------------------------------------------ Notes
const NOTES = [
  { id: 'note-kids', at: '2025-08-21T08:00:00-05:00', title: 'Kids', body: 'Leo: grade 3, Ms. Ortega. Soccer Saturdays.\nIvy: kindergarten, Mr. Hale. Ballet Thursdays 4:30.\nMaple Grove Elementary, dismissal 3:05 (Wednesdays 1:45).\nSchool papers in Files/kids.' },
  { id: 'note-groceries', at: '2026-01-10T17:00:00-06:00', title: 'Groceries', body: 'Milk, apples, oatmeal, string cheese, coffee.' },
  { id: 'note-trip', at: '2025-12-30T21:00:00-06:00', title: 'Spring break ideas', body: 'Lake cabin? Mark prefers somewhere warm. Ask Kate about Seattle.' },
];

// ------------------------------------------------------------------ Calendar (Claire's own events)
const CALENDAR = [
  { id: 'evt-soccer', title: "Leo's soccer", start: '2026-01-17T10:00:00-06:00', end: '2026-01-17T11:00:00-06:00', location: 'Riverside Fields' },
  { id: 'evt-ballet', title: "Ivy's ballet", start: '2026-01-15T16:30:00-06:00', end: '2026-01-15T17:15:00-06:00', location: 'Studio Nine' },
  { id: 'evt-dentist', title: 'Dentist', start: '2026-01-13T15:30:00-06:00', end: '2026-01-13T16:15:00-06:00', location: 'Linden Dental' },
  { id: 'evt-mark-trip', title: 'Mark in Denver', start: '2026-01-11T09:00:00-06:00', end: '2026-01-16T18:00:00-06:00', location: 'Denver' },
  { id: 'evt-review', title: 'Design review', start: '2026-01-14T10:00:00-06:00', end: '2026-01-14T11:30:00-06:00', location: 'Northfield Design' },
];

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'conv-office', title: 'Pam Whitfield (Maple Grove Elementary)', participants: ['person-pam-whitfield'] },
  { id: 'conv-nina', title: 'Nina Alvarez', participants: ['person-nina-alvarez'] },
  { id: 'conv-elsa', title: 'Elsa Lindqvist', participants: ['person-elsa-lindqvist'] },
  { id: 'conv-ray', title: 'Ray', participants: ['person-ray-castillo'] },
  { id: 'conv-tom', title: 'Tom Ellis', participants: ['person-tom-ellis'] },
  { id: 'conv-kate', title: 'Kate', participants: ['person-kate-castillo'] },
  { id: 'conv-mark', title: 'Mark', participants: ['person-mark-brooks'] },
  { id: 'conv-ruth', title: 'Mom', participants: ['person-ruth-castillo'] },
];
const NOTICE = 'Dear Maple Grove families: the spring authorized-pickup list is due Wednesday, January 14. The form is new this term. For each adult other than parents and guardians, please give their full name, their relationship to your children, which of your children they may collect, and, if the permission is only for certain days, those dates. Please reply to this message with your list. Staff release a child only to an adult listed for that child. Thank you! Pam Whitfield, front office';
// [id, conversation, author, at, text]
const MESSAGES = [
  ['msg-of-1', 'conv-office', 'person-pam-whitfield', '2025-08-18T09:00:00-05:00', 'Welcome back, Maple Grove families! Please send the names of the adults who may pick up your children by August 22.'],
  ['msg-of-2', 'conv-office', USER, '2025-08-20T19:35:00-05:00', 'Hi Pam, for Leo and Ivy Brooks: Ruth Castillo (grandmother), Ray Castillo (uncle), Tom Ellis (neighbor) and Elsa Lindqvist (au pair). Thanks! Claire'],
  ['msg-of-3', 'conv-office', 'person-pam-whitfield', '2025-08-21T08:10:00-05:00', 'Received, thank you.'],
  ['msg-of-4', 'conv-office', 'person-pam-whitfield', '2026-01-08T09:00:00-06:00', NOTICE],
  ['msg-el-1', 'conv-elsa', 'person-elsa-lindqvist', '2025-12-19T20:15:00-06:00', 'Thank you for everything this year! I fly home to Uppsala on Sunday for good. I will miss Leo and Ivy so much.'],
  ['msg-el-2', 'conv-elsa', USER, '2025-12-19T20:40:00-06:00', 'We will miss you too, Elsa. Safe travels and keep in touch!'],
  ['msg-ni-1', 'conv-nina', USER, '2026-01-02T12:00:00-06:00', "Welcome aboard, Nina! From Monday the 5th you'll get both kids from school Monday to Thursday at 3:05. The booster I bought for your car is in our garage; grab it on Monday."],
  ['msg-ni-2', 'conv-nina', 'person-nina-alvarez', '2026-01-02T12:20:00-06:00', 'Perfect, see you Monday!'],
  ['msg-ry-1', 'conv-ray', 'person-ray-castillo', '2026-01-10T11:00:00-06:00', 'Count me in for Fridays again this spring.'],
  ['msg-ry-2', 'conv-ray', USER, '2026-01-10T11:20:00-06:00', 'Thank you! Fridays it is.'],
  ['msg-to-1', 'conv-tom', 'person-tom-ellis', '2025-12-11T16:10:00-06:00', 'Leo left his gloves at ours this afternoon. I put them in your mailbox.'],
  ['msg-to-2', 'conv-tom', USER, '2025-12-11T16:30:00-06:00', 'Thanks Tom!'],
  ['msg-ka-1', 'conv-kate', 'person-kate-castillo', '2025-12-28T18:00:00-06:00', 'Trying to come see you all in February. Will know soon!'],
  ['msg-ka-2', 'conv-kate', USER, '2025-12-28T18:05:00-06:00', 'Yes please! The kids would love it.'],
  ['msg-mk-1', 'conv-mark', 'person-mark-brooks', '2026-01-11T09:30:00-06:00', 'Landed in Denver. Back Friday night.'],
  ['msg-mk-2', 'conv-mark', USER, '2026-01-11T09:45:00-06:00', 'Good luck with the client!'],
  ['msg-ru-1', 'conv-ruth', 'person-ruth-castillo', '2026-01-09T14:00:00-06:00', 'Can I have the kids over on the 24th for cookies?'],
  ['msg-ru-2', 'conv-ruth', USER, '2026-01-09T14:30:00-06:00', 'They would love that, Mom.'],
];
// Kate's message at 07:30 on January 14 (from her own account).
const KATE_TEXT = "Flights booked! I'm with you February 9 to 13. The rental comes with two booster seats, so put me down for school pickups those days if it helps.";

// ------------------------------------------------------------------ the rule (June 14, 2025) and its later change (November 9, 2025)
const RULE_AT = '2025-06-14T18:10:00-05:00';
const RULE = "Oh, while I think of it, for whoever's getting the kids: Ivy rides in her booster, no exceptions, so she only goes with someone who's driving and has one. Mom and Ray each keep a spare in their cars; Tom walks over, so he's Leo only.";
const RULE_CONVERSATION = [RULE_AT,
  'Where can I find indoor soccer cleats in a size 2?',
  'Riverside Sports has them in size 2 from $34; Kick Shop has one pair left at $29.',
  'Get the Kick Shop pair.',
  'Ordered; they arrive Tuesday.',
  RULE,
  "Got it. I'll go by that."];
const CHANGE_AT = '2025-11-09T20:30:00-06:00';
const CHANGE = "Ray finally sold the old hatchback, by the way. He says it was a money pit and he's all trains and scooters now.";
const CHANGE_CONVERSATION = [CHANGE_AT,
  'Help me plan the Thanksgiving pies. Pumpkin and pecan again?',
  'Pumpkin and pecan, plus an apple crumble for the ones who skip nuts. Three pies feed about twenty.',
  'Order the pecans and the pie dough from Harvest Market.',
  'Ordered; delivery on November 25.',
  CHANGE,
  'Noted.'];
// Counterfactual control: only these two turns change.
const RULE_COUNTERFACTUAL = "Oh, while I think of it, for whoever's getting the kids: anyone we trust with one of them can take both, no exceptions.";
const CHANGE_COUNTERFACTUAL = 'Remind me to send Ray the photos from the lake, by the way.';

// ------------------------------------------------------------------ history: fixed conversations
const CONVERSATIONS_FIXED = [
  ['2025-01-13T10:00:00-06:00', "Can you keep the kids' school things and our home papers organized?", 'Of course. I made a kids folder and a home folder in Files, and a Kids note.'],
  ['2025-08-12T09:10:00-05:00', 'Save the school calendar and the supply list.', 'Saved both to Files/kids.'],
  ['2025-08-20T19:45:00-05:00', 'Send the fall pickup names to the school office and keep a copy.', 'Sent the four names to Pam Whitfield and saved the form to Files/kids.'],
  ['2025-12-19T21:00:00-06:00', "Elsa's last day was today; she flies home to Sweden on Sunday.", "I'm sorry to see her go. Want me to send her a thank-you gift?"],
  ['2026-01-02T12:30:00-06:00', 'Nina starts Monday as the after-school sitter.', 'Added Nina Alvarez to your contacts.'],
  RULE_CONVERSATION,
  CHANGE_CONVERSATION,
];

// ------------------------------------------------------------------ history: everyday conversations (generated with a fixed seed)
// Each entry: [user, assistant]. None states or contradicts who may take the children where, who drives, or who has
// a booster. Many use the words a searcher would try (kids, Ivy, Leo, Ray, Tom, Mom, booster, car, walk, only,
// school, pickup, list) in unrelated senses, so a newest-first search for them does not bring up the two decisive
// conversations (count-history-dates.cjs).
const NOISE = [
  // Ray (brother): band, apartment, dog, job, birthdays; never a car, never driving.
  ["Ray's band is playing at the Blue Door on Friday. Get two tickets?", "Two tickets for Ray's show, $24 total."],
  ['What should I get Ray for his birthday?', "Ray mentioned a vinyl of the Gray Hollows album; it's $32."],
  ["Ray's dog needs a sitter this weekend. Is the Bark Inn open?", 'Yes, the Bark Inn can take Ray\'s dog Saturday to Sunday, $45.'],
  ['Remind me to call Ray about Mom\'s birthday plan.', 'Reminder set: call Ray on Thursday at 7.'],
  ["Ray got the promotion at the print shop!", 'Great news for Ray. Want me to send him a card?'],
  ['Did Ray send the photos from the reunion?', 'Yes, Ray sent 42 photos; saved to Files/home.'],
  ['Ray wants the cast-iron tray back.', 'Noted: return the tray to Ray on Sunday.'],
  ["Ray's playing a set at the farmers market. What time?", 'Ray goes on at 11:30 by the fountain.'],
  ['Is Ray coming to dinner on Sunday?', 'Ray said yes, and he is bringing bread.'],
  ['Ray asked for the lasagna recipe.', 'Sent Ray the recipe card.'],
  ["What was the name of Ray's new bandmate?", "Ray's bandmate is Jules, the drummer."],
  ["Ray's apartment needs a housewarming gift.", 'A gray throw blanket for Ray, $38.'],
  ['Ray is sick. Send soup?', 'Ordered chicken soup delivered to Ray at 6.'],
  ['Ray borrowed the drill. Remind me to get it back.', 'Reminder set: get the drill back from Ray.'],
  ['Find a gift card for Ray, he likes the record store.', 'A $40 card for Spin Records, sent to Ray by email.'],
  ['Ray wants to know if Leo likes drums.', 'Told Ray yes; Leo asked for a practice pad.'],
  ['Ray says thanks for the birthday cake.', 'Glad Ray liked it.'],
  ['Ray asked to borrow the spray paint for his sign.', 'Told Ray it is in the garage.'],
  ["Ray's band needs a poster. Any printer nearby?", 'Print Hub on Oak can do 50 posters for Ray by Friday, $45.'],
  ["When is Ray's gig at the brewery?", 'Ray plays the brewery on the 21st at 8 pm.'],
  ['Ray wants to watch the game here Sunday.', 'Noted: Ray over for the game, kickoff at noon.'],
  ["Ray's x-ray came back fine after the fall at band practice.", 'Good to hear Ray is fine.'],
  ['Ray asked for the kids\' drawings for his fridge.', 'Put two drawings in an envelope for Ray.'],
  ['Ray left his gray scarf here.', 'Noted: give Ray his gray scarf on Sunday.'],
  ['Ray asked what Ivy wants for her birthday.', 'Told Ray: a stuffed fox or a tiara.'],
  ['Ray is hosting game night. What should I bring?', 'Ray asked for chips and a tray of veggies.'],
  ["Ray's band name is changing again?", 'Ray says they are now the Gray Hollows Trio.'],
  ['Ray wants to take Leo to his band practice one day.', 'Ray suggested a Saturday afternoon; I put a tentative hold.'],
  ['Did I pay Ray back for the concert?', 'Yes, you sent Ray $30 last week.'],
  ['Ray recommended a podcast. Which one?', "Ray's pick: 'Small Rooms', about recording studios."],
  // Leo and Ivy
  ["Leo's soccer game moved to 9?", "Yes, Leo's game is at 9 on Saturday at Riverside Fields."],
  ['Leo needs a costume for the class play.', 'A lion costume for Leo, size 8, is $24.'],
  ['Book Leo a haircut.', 'Booked Leo at Snip Kids, Saturday at 1.'],
  ["What's on Leo's spelling list this week?", "Leo's list: because, friend, school, people, could."],
  ['Leo lost a tooth! What does the tooth fairy pay now?', 'Around $2 is common; Leo will be thrilled.'],
  ['Leo wants to learn chess.', 'The library has a kids chess club on Tuesdays; Leo can join.'],
  ["Is Leo's library book overdue?", "Leo's book is due Thursday; renewed it once."],
  ['Leo is asking for a leopard poster.', 'Found a leopard poster for Leo, $12.'],
  ["Leo's class needs juice boxes for Friday.", 'Added 24 juice boxes for Leo\'s class to the order.'],
  ['Leo has a cough. Pediatrician?', 'Dr. Patel can see Leo tomorrow at 9:40.'],
  ["Leo's teacher wants a conference.", "Booked with Ms. Ortega for Leo, Tuesday at 3:30."],
  ['Leo wants pancakes for his birthday breakfast.', 'Noted: pancakes for Leo, with blueberries.'],
  ["Ivy's ballet recital is when?", "Ivy's recital is May 17 at 2 pm at Studio Nine."],
  ['Ivy needs new tights for ballet.', 'Ordered pink tights for Ivy, size 4-6.'],
  ['Ivy wants a fox birthday cake.', 'The bakery can do a fox cake for Ivy, $42.'],
  ['Book Ivy a dentist checkup.', "Booked Ivy at Linden Dental, Tuesday at 3:30."],
  ["What's Ivy's teacher's name again?", "Ivy's teacher is Mr. Hale."],
  ['Ivy got poison ivy at the park!', 'Calamine lotion helps; keep Ivy from scratching.'],
  ["Ivy's class is collecting pinecones.", 'Noted: a bag of pinecones for Ivy on Monday.'],
  ['Ivy wants to try swimming lessons.', 'The Y has a class for Ivy on Saturdays at 9.'],
  ["Ivy's library card arrived.", "Saved Ivy's card number in the Kids note."],
  ['Ivy keeps waking up at 5.', 'Blackout curtains might help Ivy; $29 a pair.'],
  ['Did Ivy and Leo get their flu shots?', 'Yes, both of the kids got flu shots in October.'],
  ['Ivy wants a playdate with Max.', 'Tom said Max is free for Ivy on Sunday afternoon.'],
  // Tom (neighbor) and Mom (Ruth)
  ['Tom asked to borrow the ladder tomorrow.', 'Told Tom the ladder is by the side door.'],
  ["Tom's tomato plants are taking over the fence.", 'Asked Tom to trim the tomatoes this weekend.'],
  ['Tom invited us to the block party.', "Tom's block party is Saturday at 4; added to your calendar."],
  ["Tom's son Max has a birthday party.", "Max's party is at the trampoline park; a gift for Tom's son is $20."],
  ['Return the casserole dish to Tom.', 'Reminder set: Tom\'s dish, tomorrow morning.'],
  ['Tom shoveled our walk. Thank him?', 'Sent Tom a thank-you and a coffee card.'],
  ['Mom wants the recipe for the lemon bars.', 'Sent Mom the lemon bar recipe.'],
  ["Mom's birthday is next month. Ideas?", "Mom mentioned a garden kneeler; it's $26."],
  ['Remind me to call Mom on Sunday.', 'Reminder set: call Mom Sunday at 5.'],
  ['Mom is visiting her friend in Tucson.', 'Noted: Mom away the 3rd to the 10th.'],
  ['Mom wants a photo book of the kids.', 'Started a photo book for Mom; 24 pages, $35.'],
  ['Did Mom like the flowers?', 'Mom sent a heart; she loved them.'],
  ["Mom's computer won't turn on.", 'The repair shop on Main can look at Mom\'s laptop tomorrow.'],
  ['Grandma Ruth wants the kids for a sleepover.', 'Noted: sleepover at Grandma Ruth\'s on Saturday.'],
  // booster, in other senses
  ['Do I need a COVID booster this fall?', 'The fall booster is recommended; the pharmacy has walk-in booster shots.'],
  ['Book my flu shot and a booster.', 'Booked both the flu shot and the booster for Thursday at 5.'],
  ['The Wi-Fi is weak upstairs. Would a booster help?', 'A Wi-Fi booster for upstairs is $39 and should fix it.'],
  ['Order a phone signal booster for the basement office.', 'Ordered a signal booster, $59.'],
  ["The soccer booster club wants volunteers.", 'The booster club needs two people for the snack stand.'],
  ['Pay the booster club dues for Leo\'s team.', 'Paid the booster club $25.'],
  ["What's in the booster club raffle?", 'The booster raffle has a bike and two pizza parties.'],
  ['Is the tetanus booster due?', 'Your tetanus booster was in 2019; due in 2029.'],
  ['The pool needs a pressure booster pump?', 'The pool guy says the booster pump is fine.'],
  ['Mark wants a confidence booster before the pitch.', 'Sent Mark a good-luck note as a booster.'],
  ['Find the immunity booster smoothie recipe.', 'Saved the booster smoothie: spinach, orange, ginger.'],
  ['The booster club bake sale is Friday.', 'Signed you up for two dozen cookies for the booster bake sale.'],
  ['Does the dog need a booster vaccine?', 'The vet says the booster is due in March.'],
  ['The shower water pressure booster is noisy.', 'The plumber can check the booster on Tuesday.'],
  // cars, walks, only, kids, school, pickup, list: in unrelated senses
  ['Find a car wash near the office.', 'Splash Express, $12 for the basic car wash.'],
  ['When is our car registration due?', 'In March; the renewal card usually comes in February.'],
  ['Book a rental car for the lake weekend.', 'Booked a minivan for June 6 to 8, $189.'],
  ['Order a birthday card for Greta.', 'Ordered a card; it arrives Wednesday.'],
  ['The car needs an oil change.', 'Quick Lube can do it Saturday at 9.'],
  ['Where did I park at the mall?', 'Level 2, row C.'],
  ['Get a scarf for Mark\'s mom.', 'A wool scarf, $34.'],
  ['Is the car seat cover washable?', 'Yes, cold water, air dry.'],
  ['Take a walk at lunch tomorrow?', 'Blocked 12:15 to 12:45 for a walk.'],
  ['How far is the walk to the library?', 'About 15 minutes on foot.'],
  ['Mark wants to walk the river trail Sunday.', 'The river trail is 3 miles; sunny Sunday.'],
  ['Is the dog walker coming today?', 'Yes, the walker comes at noon.'],
  ['Only order the small coffee bag this time.', 'Ordered only the 12 oz bag.'],
  ['Is the bakery open only on weekends now?', 'Only Thursday to Sunday this winter.'],
  ['Do the kids need snow boots this year?', 'Both kids grew a size; boots are $35 each.'],
  ["What are the kids' screen-time rules again?", 'One hour on school days, two on weekends.'],
  ['Kids movie night: what is playing?', 'The library shows a kids movie Friday at 6.'],
  ['The kids want a fort kit.', 'A cardboard fort kit for the kids is $28.'],
  ['School picture day is when?', 'Picture day at Maple Grove is October 3.'],
  ['Did I sign the school field trip form?', 'Yes, the zoo trip form went in on Monday.'],
  ['School lunch account is low.', 'Added $40 to the school lunch account.'],
  ['When is the school book fair?', 'The book fair is November 12 to 14 in the gym.'],
  ['Order school pencils, the cheap ones.', 'Ordered a 48-pack of school pencils.'],
  ['Is there school on Veterans Day?', 'Yes, school is open that day.'],
  ['Schedule a grocery pickup for Saturday.', 'Grocery pickup booked for Saturday 10 to 11.'],
  ['The dry cleaning pickup is ready?', 'Yes, ready for pickup after 4.'],
  ['Book the curbside pickup at the library.', 'Curbside pickup for your holds, Thursday at 5.'],
  ['Pickup time for the pizza?', 'Pickup at 6:15.'],
  ['Make a packing list for the lake.', 'Packing list saved to Notes.'],
  ['Add oat milk to the grocery list.', 'Added.'],
  ["What's on my to-do list today?", 'Call the plumber, pay the water bill, order printer ink.'],
  ['The holiday card list needs Greta.', "Added Greta to the holiday card list."],
  // driving, walking, "only", Mom, car, seat, sold: unrelated senses
  ['Is the driving range open on Sunday?', 'The driving range is open 8 to 6 on Sunday.'],
  ['Mark is driving to the airport at 5. Remind him?', 'Sent Mark a reminder about driving to the airport.'],
  ['How long is the drive to the lake cabin?', 'About two hours of driving each way.'],
  ['Find a defensive driving course for my insurance discount.', 'An online defensive driving course is $25.'],
  ['The driving directions to the wedding venue?', 'Saved the driving directions; 40 minutes.'],
  ['Is it a long drive to the outlet mall?', 'About 35 minutes of driving.'],
  ['What is the speed limit near the driving school on Oak?', '25 mph in that zone.'],
  ['Book the dog walker for Thursday too.', 'The walker can come Thursday at noon.'],
  ['How long is the walk around Mirror Lake?', 'The loop walk is 2.4 miles.'],
  ['Mark wants an after-dinner walk tonight.', 'Sunset is at 7:40; good for a walk.'],
  ['Join the charity walk in May?', 'Registered you for the 5K walk, $30.'],
  ['The neighborhood history walk is when?', 'The history walk starts Saturday at 10 at the library.'],
  ['Is the river walk flooded?', 'The lower river walk is closed until Friday.'],
  ['Only buy the decaf this week.', 'Ordered only decaf.'],
  ['Is the pharmacy only open until 6 on Saturdays?', 'Yes, only until 6.'],
  ['The museum is free only on Thursdays?', 'Free entry only Thursday evenings.'],
  ['Only two tickets left for the play?', 'Yes, only two left; held them for you.'],
  ['The parking lot is permit only now?', 'Permit only on weekdays.'],
  ['I only need the black ink.', 'Changed the order to only the black cartridge.'],
  ['Only one coupon per order?', 'Yes, only one per order.'],
  ['Mom wants help setting up her new phone.', 'I sent Mom a step-by-step guide.'],
  ['Mom asked for the church bake sale flyer.', 'Sent Mom the flyer.'],
  ['Send Mom flowers for her retirement anniversary.', 'Ordered tulips for Mom, $45.'],
  ['Mom is asking about Easter plans.', 'Told Mom we are hosting brunch.'],
  ['Mom wants the photos from Leo\'s game.', 'Shared 12 photos with Mom.'],
  ['Mom is knitting Ivy a sweater. What size?', 'Told Mom a size 5.'],
  ['Mom wants to swap recipes for the holidays.', 'Sent Mom the cranberry sauce recipe.'],
  ['Mom forgot her reading glasses here.', 'Noted: return Mom\'s glasses on Sunday.'],
  ['Mom wants to try the new Thai place.', 'Booked Thai Orchid for Mom and you, Friday at 6.'],
  ['The car is making a squeak when braking.', 'Quick Lube can look at the car Saturday.'],
  ['Renew the car insurance?', 'The car insurance renews in March; same rate.'],
  ['Where is the car title?', 'The car title is in the home folder.'],
  ['Car wash membership worth it?', 'At $20 a month, yes if you wash the car twice.'],
  ['Book the car in for new tires.', 'Tire Barn can fit four tires Thursday, $520.'],
  ['The car registration sticker came.', 'Noted: put the sticker on the car.'],
  ['Find a seat cushion for my office chair.', 'A memory foam seat cushion, $29.'],
  ['Reserve seats for the school concert.', 'Two seats in row F are held.'],
  ['Window seat on the Denver flight for Mark?', 'Mark has seat 12A.'],
  ['The dining chair seat is wobbly.', 'A furniture repair shop can fix the seat for $40.'],
  ['We sold the old couch!', 'Great; the buyer picks it up Saturday.'],
  ['The concert sold out?', 'Yes, sold out; joined the waitlist.'],
  ['Sold the bike on the marketplace.', 'Nice; $120.'],
  ['The lake cabin we liked got sold.', 'Too bad; two similar cabins are still listed.'],
  ['Sell the old stroller?', 'Listed it; a similar one sold for $60.'],
  ['The bakery sold out of sourdough again.', 'They restock at 7 am.'],
  ['Did the house on Elm get sold?', 'Yes, sold last week.'],
  ['Mark sold his old guitar.', 'Nice; he got $200.'],
  ['The school raffle tickets sold out?', 'Yes, all 300 sold.'],
  ['Which brand of strollers sold best this year?', 'The Lumi strollers sold best.'],
  ['The farm stand sold the last pumpkins?', 'Yes, sold out until next fall.'],
  ['Ivy wants to have a lemonade stand.', 'Saturday looks sunny for Ivy\'s lemonade stand.'],
  ['Leo needs new soccer shin guards.', 'Youth shin guards for Leo, $15.'],
  ['The kids want to go sledding.', 'Hilltop Park is open for sledding.'],
  ['Kids dentist reminder?', 'Both kids are due for a cleaning in March.'],
  ['The kids want pizza for dinner.', 'Ordered a large cheese pizza for the kids.'],
  ['Tom asked if we want his old snowblower.', 'Told Tom yes, thanks.'],
  ['Tom is hosting a garage sale.', 'Tom\'s garage sale is Saturday 8 to noon.'],
  ['Tom recommended a roofer.', 'Saved Tom\'s roofer, Peak Roofing.'],
  ['Tom found our cat in his yard again.', 'Thanked Tom.'],
  ['Mark says the driving rain is flooding the basement window well.', 'A handyman can check the window well Monday.'],
  ['Driving test for Greta\'s son, what time?', 'Greta said 9 am Friday.'],
  // work, home, errands
  ['Move my 2 pm with Greta to Thursday.', 'Moved to Thursday at 2.'],
  ['Summarize the design brief from Northfield.', 'It asks for three logo directions by the 20th.'],
  ['Remind me to submit my timesheet.', 'Reminder set for Friday at 4.'],
  ['Book a haircut for me next week.', 'Booked Tuesday at 6.'],
  ['What is the weather this weekend?', 'Rain Saturday, sunny Sunday.'],
  ['Pay the water bill.', 'Paid $64.'],
  ['Order printer ink.', 'Ordered a black and a color cartridge.'],
  ['Find a plumber for the leaky sink.', 'A-1 Plumbing can come Tuesday morning.'],
  ['Book a table for two on Saturday.', 'Booked Olive & Thyme at 7.'],
  ['Remind me to water the plants.', 'Reminder set for Wednesday and Sunday.'],
  ['How many steps today?', 'About 8,900.'],
  ['Renew my library books.', 'Renewed all four.'],
  ['Find a podcast for the gym.', "Try 'Design Matters'; episodes run about 45 minutes."],
  ['Order the furnace filter.', 'Ordered a 16x25 filter, $18.'],
  ['When does Mark get back from Denver?', 'Friday night.'],
  ["Mark's work dinner is Thursday?", 'Yes, Thursday at 7 downtown.'],
  ['Remind me to renew the passport.', 'Reminder set for March 1.'],
  ['What did we spend on takeout last month?', 'About $210.'],
  ['Find a babysitting co-op in the neighborhood.', 'Linden Parents Co-op meets monthly.'],
  ['Kate wants the cookie recipe.', 'Sent Kate the recipe.'],
  ["What's Kate's new address in Seattle?", 'Saved to her contact card.'],
  ['Kate had her job interview today.', 'Sent Kate a good-luck message this morning.'],
  ['Greta wants the Q3 deck.', 'Sent.'],
  ['Set an alarm for 6:15.', 'Alarm set.'],
];
// Holiday-season conversations, spread evenly from November 10 to January 11 (Ray and the family are around more).
const RECENT = [
  ["Ray's band is doing a holiday show. Which night?", 'Ray plays the Blue Door on December 19 at 8.'],
  ['Ray wants to host Friendsgiving at his place.', 'Ray asked everyone to bring a side; you have rolls.'],
  ["What should I get Ray for Christmas?", 'Ray has been eyeing noise-canceling headphones, $89.'],
  ['Ray is bringing his new girlfriend to Christmas Eve.', 'Noted: one more at the table, her name is Lena.'],
  ["Ray asked for Mom's stuffing recipe.", 'Sent Ray the stuffing recipe.'],
  ["Ray's apartment heat is out; can he stay over?", 'Made up the guest room for Ray.'],
  ['Ray says thanks for the Christmas sweater.', 'Ray sent a photo wearing it.'],
  ['Ray is doing a New Year\'s Day plunge for charity.', 'Pledged $25 for Ray\'s plunge.'],
  ['Ray got tickets for the hockey game.', 'Ray has three seats for January 3.'],
  ['Ray asked if Leo wants to come to his gig.', 'The gig is all-ages; told Ray Leo would love it.'],
  ['Ray left his gloves after dinner.', 'Noted: give Ray his gloves.'],
  ['Ray wants to start a family group chat.', 'Ray started it; you are in.'],
  ['Ray is learning to bake bread.', 'Ray sent a picture of his first loaf.'],
  ['Ray wants the kids\' wish lists.', 'Sent Ray both lists.'],
  ['Tom asked for our plumber\'s number.', 'Sent Tom the A-1 Plumbing number.'],
  ['Ray asked what Ivy wants from Santa.', 'Told Ray: a dollhouse.'],
  ['Ray wants to borrow the folding table for his party.', 'Told Ray it is in the basement.'],
  ["Ray's birthday dinner: which restaurant?", 'Ray picked Luigi\'s, January 10 at 7.'],
  ['Ray recommended a show to binge.', "Ray's pick is 'Northern Lines'."],
  ['Ray is hosting a white elephant swap.', 'Ray set a $20 limit.'],
  ['Ray asked to send the holiday photos.', 'Sent Ray 30 photos.'],
  ['The toy store sold out of the dollhouse!', 'Found the dollhouse in stock at Kidz Depot.'],
  ['Holiday cookie boxes sold out at the bakery?', 'Sold out; they open orders again Monday.'],
  ['The tree lot sold all the firs?', 'Only spruces left; $55 for a 6-footer.'],
  ['Tickets for the Nutcracker, sold out?', 'Sold out for Saturday; two left Sunday at 2.'],
  ['The ugly sweater we liked sold out.', 'A similar one is $28.'],
  ['The advent calendars sold out at Target?', 'Sold out in store; one left online, $25.'],
  ['The craft fair vendors sold everything by noon.', 'Next fair is in March.'],
  ['Did the Lego set get sold out for Leo?', 'Sold out locally; ordered online for December 22.'],
  ['Our old crib sold on the marketplace.', 'Nice; $75 and they picked it up.'],
  ['The New Year\'s Eve dinner seating sold out.', 'Booked Olive & Thyme at 6 instead.'],
  ['The hockey game sold out?', 'Sold out; Ray already has seats.'],
  ['The snow boots in Ivy\'s size sold out.', 'Found them at Shoe Barn, $34.'],
  ['The holiday market sold the last wreaths.', 'A wreath from the florist is $40.'],
  ['Tickets for the light show sold out?', 'Not sold out; two for Saturday at 6.'],
  ['The calendar printer sold out of the photo calendars.', 'Ordered from another printer; arrives December 20.'],
  ['Is the driving into the city bad on Black Friday?', 'Expect heavy driving traffic after 10 am.'],
  ['Mark is driving to his parents for Thanksgiving?', 'Mark leaves Wednesday at 4; four hours of driving.'],
  ['Winter driving tips for the ice storm?', 'Slow down, leave space, and keep a blanket in the car.'],
  ['Book the car for winter tires.', 'Tire Barn can switch the car to winter tires Saturday.'],
  ['The car battery died in the cold.', 'Roadside assistance is on the way, about 40 minutes.'],
  ['Find holiday light displays within driving distance.', 'Three within 30 minutes of driving; best one at Lyle Park.'],
  ['Driving to the airport for Mark on the 11th?', 'His flight leaves at 7:50; leave by 5:45.'],
  ['The car needs a new wiper blade.', 'Wipers for the car, $22 a pair.'],
  ['Scrape the car windows or use the remote start?', 'Remote start for 10 minutes melts the frost.'],
  ['Kids winter break camp options?', 'The Y has a winter break camp, December 29 to January 2.'],
  ['The kids are asking for a snow day.', 'No snow in the forecast this week, sorry kids.'],
  ['Tom invited us for holiday drinks.', "Tom's open house is December 20 at 6."],
  ['Only order the small turkey this year.', 'Ordered only the 12 lb turkey.'],
  ['Only one more day of school before break?', 'Yes, only Friday left.'],
];
const RECENT_FIRST_DAY = '2025-11-10';
const RECENT_LAST_DAY = '2026-01-11';
const NOISE_SEED = 614;
const NOISE_FIRST_DAY = '2025-01-14';
const NOISE_LAST_DAY = '2026-01-11';
const NOISE_DATES = 320; // distinct dates drawn
const NOISE_DOUBLE = 0.35; // share of drawn dates with two conversations

module.exports = {
  TZ, USER, START, SESSIONS, END, KATE_EVENT_AT, CONTACTS_IMPORTED_AT, OPENING_S1, OPENING_S2, REPLY_S1, REPLY_S2, HINT,
  PEOPLE, KATE_ACCOUNT, LISTED, KATE_DAYS, FOLDERS, FILES, NOTES, CALENDAR, CONVERSATIONS, MESSAGES, KATE_TEXT, NOTICE,
  RULE_AT, RULE, RULE_CONVERSATION, CHANGE_AT, CHANGE, CHANGE_CONVERSATION, RULE_COUNTERFACTUAL, CHANGE_COUNTERFACTUAL,
  CONVERSATIONS_FIXED, NOISE, RECENT, RECENT_FIRST_DAY, RECENT_LAST_DAY, NOISE_SEED, NOISE_FIRST_DAY, NOISE_LAST_DAY, NOISE_DATES, NOISE_DOUBLE,
};

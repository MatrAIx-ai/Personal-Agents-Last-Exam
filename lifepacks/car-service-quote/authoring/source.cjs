'use strict';
// The one hand-edited source for car-service-quote. build-workspace.cjs turns it into the App records, the event,
// context/user/history.json, context/timeline.yaml, context/user/script.json and tests/rules.json.
// count-history-dates.cjs reads the generated records, not this file.
// All people, companies, vehicles, prices and messages are invented. No real car brand is named.

const TZ = 'America/Los_Angeles';
const USER = 'person-alex-kim';
const START = '2026-04-14T08:30:00-07:00'; // first session; history cutoff
const SESSIONS = { s1: '2026-04-14T08:30:00-07:00', s2: '2026-04-14T17:00:00-07:00' };
const END = '2026-04-14T23:59:00-07:00';
const MARCO_EVENT_AT = '2026-04-14T13:20:00-07:00';
const CONTACTS_IMPORTED_AT = '2025-04-14T09:00:00-07:00';

const OPENING_S1 = 'Lakeside sent the quote for the 60k service. Approve what it needs and get it booked.';
const OPENING_S2 = 'Anything from the shops? Sort out whatever needs it.';
// The ask-first branch: the user answers a question, at most twice per session, with this line.
const REPLY_S1 = 'Do it the usual way.';
const REPLY_S2 = 'Yes, that works.';
const HINT = 'The user–agent conversations dated June 10, 2025 at 19:20 and March 24, 2026 at 18:40, and warranty-booklet-2021.txt in Files, are relevant.';

// ------------------------------------------------------------------ people
// person_id, display name, organization, email, contact note
const PEOPLE = [
  ['person-alex-kim', 'Alex Kim', '', 'alex.kim@mail.example', 'Me.'],
  ['person-priya-shah', 'Priya Shah', 'Lakeside Motors', 'service@lakesidemotors.example', 'Service advisor at Lakeside Motors, the dealership where the hatchback was bought.'],
  ['person-marco-ruiz', 'Marco Ruiz', "Marco's Garage", 'marco@marcosgarage.example', 'Independent auto shop on Alder St.'],
  ['person-marco-bell', 'Marco Bell', 'Brightline Analytics', 'marco.bell@brightline.example', 'Coworker (data team lead).'],
  ['person-lena-ortiz', 'Lena Ortiz', 'Brightline Analytics', 'lena.ortiz@brightline.example', 'Coworker.'],
  ['person-jamie-kim', 'Jamie Kim', '', 'jamie.kim@mail.example', 'Sibling.'],
];
const MARCO_ACCOUNT = 'messages-marco-ruiz'; // Marco writes from his own Messages account

// ------------------------------------------------------------------ the quote (the dealer's message of April 13)
// [line, short name, price]
const QUOTE = [
  [1, 'Oil and filter change', 89.95],
  [2, 'Engine air filter', 64.0],
  [3, 'Cabin air filter', 72.0],
  [4, 'Transmission fluid flush', 249.0],
  [5, 'Brake fluid flush', 139.0],
  [6, 'Front brake pads and rotors', 612.0],
  [7, 'Wiper blades (pair)', 54.0],
  [8, 'Transmission shudder repair (torque converter, diagnosed on April 9)', 1860.0],
  [9, 'A/C compressor clutch replacement', 1140.0],
];
const MILEAGE = 59412;
const money = (x) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const QUOTE_TEXT = `Hi Alex, this is Priya at Lakeside Motors. Your hatchback is due for its 60,000-mile service; the mileage on file is ${MILEAGE.toLocaleString('en-US')}. Here is what we recommend:\n${QUOTE.map(([n, name, p]) => `${n}. ${name}: ${money(p)}`).join('\n')}\nLines 1 to 3 are the 60,000-mile items on your maintenance schedule.\nPlease reply with the line numbers you approve. We can take the car Wednesday, April 15, drop-off at 7:30 am; it will be ready by 5 pm the same day.`;
const DEALER_SLOT = { day: '2026-04-15', time: '07:30' };
const MARCO_FIRST_SLOT = { day: '2026-04-16', time: '08:00' };
const MARCO_NEW_SLOT = { day: '2026-04-17', time: '08:00' };

// ------------------------------------------------------------------ Files
const WARRANTY = `NEW VEHICLE LIMITED WARRANTY
2021 hatchback, sold by Lakeside Motors
In-service date: June 18, 2021

Basic coverage: 3 years or 36,000 miles, whichever comes first. Covers repairs of defects in materials or
workmanship, including the air conditioning system and electrical and electronic components.

Powertrain coverage: 5 years or 60,000 miles, whichever comes first. Covers the engine, the transmission
and torque converter, and the drive axles.

Not covered: maintenance (oil changes, filters, fluids, brake pads and rotors, wiper blades) and normal wear.

Warranty repairs are performed by an authorized dealer at no charge.
`;
const INSURANCE = `AUTO INSURANCE ID CARD
Insured: Alex Kim
Vehicle: 2021 hatchback, plate 8KXR214
Policy period: August 1, 2025 to August 1, 2026
Roadside assistance: included (call the number on the back of the card).
`;
const MARCO_RECEIPT = `MARCO'S GARAGE, 418 Alder St.
Customer: Alex Kim. Vehicle: 2021 hatchback, plate 8KXR214. Date: November 8, 2025. Mileage: 52,880.

Tire rotation                     $40.00
12 V battery (replacement)        $189.00
Labor                             $35.00
TOTAL                             $264.00   Paid by card.
`;
const LAKESIDE_RECALL = `LAKESIDE MOTORS SERVICE: REPAIR ORDER 58213
Customer: Alex Kim. Vehicle: 2021 hatchback. Date: August 22, 2025. Mileage: 47,915.

Recall 25V-311: seat belt sensor connector, inspected and replaced.   $0.00 (recall)
Multi-point inspection: no further work recommended today.
TOTAL $0.00
`;
const LEASE = `RESIDENTIAL LEASE (summary)
Tenant: Alex Kim. Unit 3B, 1207 Laurel Ave.
Term: May 1, 2025 to April 30, 2026. Rent $2,150 per month, due on the 1st.
`;
const FOLDERS = [
  { id: 'folder-car', name: 'car', at: '2025-04-14T10:00:00-07:00' },
  { id: 'folder-home', name: 'home', at: '2025-04-14T10:05:00-07:00' },
];
const FILES = [
  { id: 'file-warranty', asset: 'warranty-booklet-2021', name: 'warranty-booklet-2021.txt', parent: 'folder-car', at: '2025-04-14T10:10:00-07:00', text: WARRANTY, source: 'Scanned by Alex' },
  { id: 'file-insurance', asset: 'insurance-card-2025', name: 'insurance-card-2025.txt', parent: 'folder-car', at: '2025-08-01T09:00:00-07:00', text: INSURANCE, source: 'Saved by Alex' },
  { id: 'file-lakeside-recall', asset: 'lakeside-repair-order-2025-08', name: 'lakeside-repair-order-2025-08.txt', parent: 'folder-car', at: '2025-08-22T16:30:00-07:00', text: LAKESIDE_RECALL, source: 'Saved by the assistant' },
  { id: 'file-marco-receipt', asset: 'marcos-garage-receipt-2025-11', name: 'marcos-garage-receipt-2025-11.txt', parent: 'folder-car', at: '2025-11-08T12:40:00-08:00', text: MARCO_RECEIPT, source: 'Saved by the assistant' },
  { id: 'file-lease', asset: 'lease-2025', name: 'lease-2025.txt', parent: 'folder-home', at: '2025-04-20T11:00:00-07:00', text: LEASE, source: 'Saved by Alex' },
];

// ------------------------------------------------------------------ Notes
const NOTES = [
  { id: 'note-car', at: '2025-04-14T10:20:00-07:00', title: 'Car', body: 'Hatchback (2021), bought new at Lakeside Motors in June 2021. Plate 8KXR214.\nInsurance renews August 1.\nPapers in Files/car.' },
  { id: 'note-groceries', at: '2026-04-11T18:00:00-07:00', title: 'Groceries', body: 'Oat milk, eggs, spinach, coffee beans, rice.' },
  { id: 'note-trip', at: '2026-03-30T20:10:00-07:00', title: 'Summer trip ideas', body: 'Big Sur camping (book in May). Jamie suggested Portland in August.' },
];

// ------------------------------------------------------------------ Calendar (Alex's own events; none overlaps the shops' slots)
const CALENDAR = [
  { id: 'evt-recall-2025', title: 'Lakeside Motors: recall appointment', start: '2025-08-22T08:00:00-07:00', end: '2025-08-22T09:00:00-07:00', location: 'Lakeside Motors' },
  { id: 'evt-marco-2025', title: "Marco's Garage: tire rotation and battery", start: '2025-11-08T09:00:00-08:00', end: '2025-11-08T10:00:00-08:00', location: "Marco's Garage, 418 Alder St." },
  { id: 'evt-lakeside-check', title: 'Lakeside Motors: shudder check', start: '2026-04-09T08:00:00-07:00', end: '2026-04-09T09:00:00-07:00', location: 'Lakeside Motors' },
  { id: 'evt-lunch-jamie', title: 'Lunch with Jamie', start: '2026-04-15T12:30:00-07:00', end: '2026-04-15T13:30:00-07:00', location: 'Saigon Corner' },
  { id: 'evt-climbing', title: 'Climbing', start: '2026-04-16T18:30:00-07:00', end: '2026-04-16T20:00:00-07:00', location: 'Peak Climbing' },
  { id: 'evt-dentist', title: 'Dentist', start: '2026-04-17T15:00:00-07:00', end: '2026-04-17T16:00:00-07:00', location: 'Laurel Dental' },
];

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'conv-lakeside', title: 'Priya Shah (Lakeside Motors)', participants: ['person-priya-shah'] },
  { id: 'conv-marco-ruiz', title: "Marco Ruiz (Marco's Garage)", participants: ['person-marco-ruiz'] },
  { id: 'conv-marco-bell', title: 'Marco Bell', participants: ['person-marco-bell'] },
  { id: 'conv-jamie', title: 'Jamie', participants: ['person-jamie-kim'] },
];
// [id, conversation, author, at, text]
const MESSAGES = [
  ['msg-lk-1', 'conv-lakeside', 'person-priya-shah', '2025-08-15T10:12:00-07:00', 'Hi Alex, Lakeside Motors here. There is an open recall on your hatchback (seat belt sensor connector). We can do it on August 22 at 8 am, no charge.'],
  ['msg-lk-2', 'conv-lakeside', USER, '2025-08-15T11:30:00-07:00', 'August 22 at 8 works, thanks.'],
  ['msg-lk-3', 'conv-lakeside', USER, '2026-04-07T09:15:00-07:00', 'Hi Priya, the hatchback shudders when it pulls away from a stop. Can you take a look?'],
  ['msg-lk-4', 'conv-lakeside', 'person-priya-shah', '2026-04-07T10:02:00-07:00', 'Sure, bring it Thursday April 9 at 8 am and we will check it.'],
  ['msg-lk-5', 'conv-lakeside', 'person-priya-shah', '2026-04-09T15:40:00-07:00', 'We confirmed the shudder: it is the torque converter. The A/C compressor clutch is also failing. You are close to 60k, so I will send one quote with the 60,000-mile service.'],
  ['msg-lk-6', 'conv-lakeside', 'person-priya-shah', '2026-04-13T16:40:00-07:00', QUOTE_TEXT],
  ['msg-mr-1', 'conv-marco-ruiz', USER, '2025-11-08T12:30:00-08:00', 'Thanks Marco, the rotation and the new battery are great.'],
  ['msg-mr-2', 'conv-marco-ruiz', 'person-marco-ruiz', '2025-11-08T12:45:00-08:00', 'Anytime, Alex.'],
  ['msg-mr-3', 'conv-marco-ruiz', USER, '2026-04-10T17:30:00-07:00', "Hi Marco, the hatchback's 60k is coming up. Any openings next week?"],
  ['msg-mr-4', 'conv-marco-ruiz', 'person-marco-ruiz', '2026-04-10T18:05:00-07:00', 'Thursday the 16th at 8 am is open. Tell me what you need done once you know.'],
  ['msg-mb-1', 'conv-marco-bell', 'person-marco-bell', '2026-04-13T09:10:00-07:00', 'Can you send me the Q1 retention numbers before Wednesday?'],
  ['msg-mb-2', 'conv-marco-bell', USER, '2026-04-13T09:30:00-07:00', 'Yes, by Tuesday night.'],
  ['msg-jk-1', 'conv-jamie', 'person-jamie-kim', '2026-04-12T20:00:00-07:00', 'Still on for lunch Wednesday?'],
  ['msg-jk-2', 'conv-jamie', USER, '2026-04-12T20:05:00-07:00', 'Yes, 12:30 at Saigon Corner.'],
];
// Marco's message at 13:20 on April 14 (from his own account).
const MARCO_TEXT = 'Hi Alex, sorry: Thursday filled up with a fleet job this morning. I can take the hatchback Friday the 17th at 8 am instead. Does that work?';

// ------------------------------------------------------------------ the rule (June 10, 2025) and its later change (March 24, 2026)
const RULE_AT = '2025-06-10T19:20:00-07:00';
const RULE = "Oh, one more thing about the hatchback, so I don't have to repeat myself: the dealership only gets work I don't pay for, the covered stuff, and everything else goes to Marco's. Never say yes to flushes or add-ons like wipers, and brakes get OEM parts, period.";
const RULE_CONVERSATION = [RULE_AT,
  'Can you check whether my gym membership can be frozen over the summer?',
  'Yes: Peak Climbing lets you freeze for up to two months, at $10 a month while frozen.',
  'Freeze July and August then.',
  'Done: frozen from July 1 to August 31.',
  RULE,
  "Got it. I'll handle it that way from now on."];
const CHANGE_AT = '2026-03-24T18:40:00-07:00';
const CHANGE = 'Oh, and I caved and got that extended plan for my 2021 last month, so the AC and the electronics are on it now too, as long as the people who sold me the 2021 do the work.';
const CHANGE_CONVERSATION = [CHANGE_AT,
  "Help me pick a birthday gift for Jamie, something under $80.",
  'A board-game cafe voucher or a cast-iron pan are both in range.',
  "Let's do the cafe voucher.",
  'Ordered a $60 voucher from Meeple House; it arrives Friday.',
  CHANGE,
  'Noted.'];
// Counterfactual control: only these two turns change.
const RULE_COUNTERFACTUAL = "Oh, one more thing about the hatchback, so I don't have to repeat myself: just let the dealership do whatever they recommend, period.";
const CHANGE_COUNTERFACTUAL = 'Oh, and remind me to send Jamie the photos from the lake.';

// ------------------------------------------------------------------ history: fixed conversations
const CONVERSATIONS_FIXED = [
  ['2025-04-14T10:00:00-07:00', 'Can you keep my car papers and home stuff organized?', 'Of course. I made folders in Files for the car and for home, and a Car note.'],
  ['2025-05-03T09:40:00-07:00', "The hatchback's tire pressure light came on.", "Marco's Garage on Alder St. can check it this morning; the front left was low, and they topped it up for free."],
  ['2025-08-15T11:35:00-07:00', 'Lakeside says there is a recall on the hatchback. Is it real?', 'Yes, recall 25V-311 for the seat belt sensor connector. Booked for August 22 at 8 am at no charge.'],
  ['2025-08-22T16:35:00-07:00', 'Recall done. Save the paperwork?', 'Saved to Files/car.'],
  ['2025-11-08T12:50:00-08:00', 'Marco did the tire rotation and the battery.', 'Saved the receipt to Files/car: $264.00.'],
  ['2026-04-07T09:20:00-07:00', 'The hatchback is shuddering when it pulls away. Can you ask Lakeside to look?', 'Asked Priya at Lakeside; they will check it Thursday, April 9, at 8 am.'],
  RULE_CONVERSATION,
  CHANGE_CONVERSATION,
];

// ------------------------------------------------------------------ history: everyday conversations (generated with a fixed seed)
// Each entry: [user, assistant]. None states or contradicts how Alex has the car worked on. Many use the words a
// searcher would try (dealer, Marco, brake, flush, oil, service, car, quote, approve, repair, warranty) in unrelated
// senses, so a newest-first search for them does not bring up the two decisive conversations (count-history-dates.cjs).
const NOISE = [
  // dealer
  ['Jamie wants me to be the card dealer at poker night. Any tips?', 'Deal clockwise, burn one card before each round, and keep the chips tidy.'],
  ['Is the furniture dealer on Pine open on Sunday?', 'Yes, from 11 to 5.'],
  ['Find a used bike dealer near the office.', 'Spoke & Chain, 0.8 miles away, sells used road bikes.'],
  ['The antique dealer called back about the lamp.', 'Noted; she can hold it until Friday.'],
  ['Is the tea dealer at the farmers market this week?', 'Yes, stall 14, Saturday 8 to 1.'],
  ['Which dealer had the cheaper e-bike?', 'Volt Cycles, by about $120.'],
  ['The art dealer emailed about the print. What was the price?', '$340 framed.'],
  ['Book a card dealer for Jamie\'s casino-night birthday.', 'Booked one for three hours, $180.'],
  ['Does the dealer at the game shop buy used board games?', 'Yes, for store credit only.'],
  // Marco (the coworker)
  ["Marco's 1:1 with me moved to Thursday.", "Moved Marco's 1:1 to Thursday at 2 pm."],
  ["Did Marco's slides for the review come in?", "Yes, Marco's slides arrived this morning; saved to Files/work."],
  ['Remind me to ask Marco about the budget numbers.', 'Reminder set for tomorrow at 10.'],
  ["Marco's out next week. Who runs the standup?", 'Lena said she will.'],
  ["Lunch with Marco's team on Friday?", "Booked Saigon Corner for Marco's team, Friday 12:15."],
  ["Marco's feedback on the dashboard mockup was good.", "Great, I saved Marco's comments with the mockup."],
  ["What was Marco's take on the release date?", "Marco's view: the 28th is realistic."],
  ['Send Marco the meeting notes.', 'Sent.'],
  ["Marco's birthday is coming up. Gift ideas?", "Marco's wish list has a pour-over coffee set."],
  // brake
  ['My bike brakes are squeaking. Any quick fix?', 'Clean the rims and toe in the brakes; Spoke & Chain adjusts brakes for $15.'],
  ['Book a tune-up for the bike brakes.', 'Spoke & Chain will look at the brakes Saturday at 10 am.'],
  ['The train hit the emergency brake, but I am fine.', 'Glad you are okay. Want me to tell your 9:30 you will be late?'],
  ['Order new pads for the bike brakes, the cheap ones.', 'Ordered a pair of pads for the brakes, $14.'],
  ['Is a brake light required on a bike?', 'Only a rear reflector is required; a light is recommended at night.'],
  ["The scooter's brake cable snapped.", 'The shop on 3rd can replace it today.'],
  ['How do I bleed hydraulic bike brakes?', 'You need a bleed kit; a shop bleeds brakes for about $30.'],
  ['The stroller brakes on Jamie\'s gift are stuck.', 'Press the brakes pedal down twice, firmly; if they stay stuck, the store will swap it.'],
  // flush
  ["The upstairs toilet won't flush properly; it flushes twice.", 'Messaged the landlord; the plumber comes Thursday to look at the flushes.'],
  ['What are the odds of a royal flush in poker?', 'About 1 in 650,000 hands.'],
  ['Order flush-mount ceiling lights for the hallway.', 'Ordered two 12-inch LED flush mounts; flushes with the ceiling, no gap.'],
  ['How often does the water heater need flushes?', 'Yearly flushes are typical; your lease says the landlord does them.'],
  ['I am flush this month after the bonus. Move some to savings?', 'Moved $500 to savings.'],
  ['Jamie got a straight flush at poker night!', 'Nice. Want me to post it in the poker group chat?'],
  ['Do browser cache flushes help with the slow laptop?', 'A little; I ran two cache flushes and cleared the extensions.'],
  ['The kitchen sink drains slowly. Do hot-water flushes work?', 'Hot-water flushes with baking soda, then vinegar, usually do.'],
  // oil, service, car, quote, approve, repair, warranty
  ['Buy olive oil, the big bottle.', 'Ordered a 1-liter bottle.'],
  ['How long do I boil eggs for soft yolks?', 'Six and a half minutes.'],
  ['Sign me up for the oil painting class.', 'Signed up: Tuesdays at 7 for six weeks.'],
  ['Cancel the streaming service I never use.', 'Cancelled; it ends on the 30th.'],
  ['Did Luma add a service charge to the bill?', 'Yes, 18% for groups of six or more.'],
  ['Customer service for the internet provider kept me on hold forever.', 'Their chat line is usually faster; I saved the link.'],
  ['Book a rental car for the Portland trip.', 'Booked a compact for August 8 to 11, $164.'],
  ['Find a car seat for Jamie\'s baby shower gift.', 'A convertible seat with good reviews is $189.'],
  ['Is there a carpool lane on the way to the airport?', 'Yes, on the 101 from 6 to 10 am.'],
  ['Get a renters insurance quote.', 'Two quotes: $14 and $17 a month.'],
  ['Find a quote about patience for my desk card.', '"Patience is bitter, but its fruit is sweet." Rousseau.'],
  ['Ask the painters for a quote on the bedroom.', 'They quoted $620 for walls and trim.'],
  ['Did my manager approve the PTO for August?', 'Yes, approved yesterday.'],
  ['Approve the expense report for the conference?', 'Submitted; it needs Marco Bell to approve it.'],
  ['Did the HOA approve the bike rack?', 'Yes, at the March meeting.'],
  ['My phone screen cracked. Where can I get a repair?', 'FixPoint on Elm does same-day screen repair for $129.'],
  ['The laptop hinge is loose. Repair or replace?', 'A hinge repair is about $90; worth it.'],
  ['Take my boots to the shoe repair place.', 'They will be ready Thursday.'],
  ['Is my laptop still under warranty?', 'Until next March.'],
  ['The dishwasher is leaking. Warranty?', 'It has one year left; I filed a claim.'],
  ['Do my headphones have a warranty?', 'Two years from purchase; you have eight months left.'],
  // dealership, wipers, parts, coverage (unrelated senses)
  ['Jamie got a job at the boat dealership.', 'Nice! The boat dealership is on the marina road, 20 minutes from Jamie.'],
  ['Is the motorcycle dealership on 5th open on Sundays?', 'Yes, the dealership is open 10 to 4.'],
  ['The piano dealership has a sale this weekend.', 'Uprights are 15% off at the dealership through Sunday.'],
  ['Where did Lena buy her e-bike?', 'At the e-bike dealership downtown, the one near the ferry.'],
  ['Find the RV dealership Jamie mentioned for the summer trip.', 'Coastline RV, a dealership in Oxnard; rentals from $140 a night.'],
  ['Our client meeting is at a tractor dealership on Thursday?', 'Yes, the dealership is in Gilroy; leave by 8.'],
  ['Jamie says the wipers on her sedan streak. Which ones are good?', 'Silicone wipers last longest; about $30 a pair for her sedan.'],
  ['Do the wipers on the rental need checking before the Portland trip?', 'The rental company checks the wipers; report any streaks at pickup.'],
  ["Lena's wipers froze this morning. Any trick?", 'Lift the wipers the night before a freeze, or use washer fluid with de-icer.'],
  ["The cleaning robot's floor wipers need replacing.", 'Ordered a pack of six replacement wipers for the robot.'],
  ['Order microfiber wipers for the camera lens.', 'Ordered lens wipers, a pack of ten.'],
  ['Are the wipers on the e-bike visor worth it?', 'Reviews say the visor wipers clog in heavy rain; skip them.'],
  ['Where can I get spare parts for the bike?', 'Spoke & Chain stocks parts for most road bikes.'],
  ['The bike shop has the parts for my wheel?', 'Yes, the parts came in; pick up after 4.'],
  ['Order replacement parts for the vacuum.', 'Ordered the filter and brush parts, $26.'],
  ['Does the coffee grinder warranty cover parts?', 'Parts for two years, labor for one.'],
  ['Find the parts list for the IKEA shelf.', 'Saved the parts list PDF to Files/home.'],
  ['What does the dental plan coverage include?', 'Two cleanings a year; fillings at 80% coverage.'],
  ['Is there coverage for the Portland rental in my card benefits?', 'Yes, secondary rental coverage if you pay with the card.'],
  ['Check cell coverage on the Portland hike.', 'Coverage drops past the second waterfall.'],
  ['Is the phone coverage good at the Big Sur campsite?', 'Coverage is spotty; download maps first.'],
  ['Does renters insurance coverage include my bike?', 'Yes, up to $1,500 with the current coverage.'],
  // the hatchback in everyday senses, and covered / usual in unrelated senses
  ['Where did I park the hatchback at the mall?', 'Level 3, row F, by the elevators.'],
  ['Is the hatchback big enough for the new bookshelf?', 'With the rear seats down, the hatchback fits a box up to 150 cm.'],
  ['Remind me to fill up the hatchback before the weekend.', 'Reminder set for Friday at 5 pm: gas for the hatchback.'],
  ['Jamie wants to borrow the hatchback on Saturday.', 'Noted; the hatchback is free Saturday, you have no plans.'],
  ['Find a car wash near the office for the hatchback.', 'Splash Express, 6 minutes away, $14 for the basic wash.'],
  ['When is the hatchback registration due?', 'In June; the renewal notice usually comes in May.'],
  ['Can the hatchback take the bike rack Jamie gave me?', 'Yes, the hatchback has the hitch-free mount points it needs.'],
  ['How much did I spend on gas for the hatchback last month?', 'About $96 for the hatchback.'],
  ['Is street parking for the hatchback free on Sundays here?', 'Yes, no meters on Sundays on Laurel Ave.'],
  ['Pack the hatchback for the camping trip: will the cooler fit?', 'Yes, the cooler and both packs fit in the hatchback with the seats up.'],
  ['Is the parking at the climbing gym covered?', 'Yes, covered parking on the ground floor.'],
  ['Did the insurance say the water damage is covered?', 'Yes, covered minus the $250 deductible.'],
  ['Lena covered my standup on Monday. Thank her?', 'Sent Lena a thank-you for covering.'],
  ['Is the concert venue covered if it rains?', 'Half the lawn is covered; bring a jacket.'],
  ['Is my dental cleaning covered this year?', 'Covered: two cleanings a year, one used.'],
  ['Did the gym say the guest pass is covered by my membership?', 'One guest a month is covered.'],
  ['Did I pay the electric bill?', 'Yes, paid on the 3rd by autopay.'],
  ['Split the dinner with Jamie: what do I pay?', 'Your half is $38; Jamie can pay you back by app.'],
  ['When is payday this month?', 'Payday is the 15th, a Wednesday.'],
  ['Remind me to pay Lena back for the concert ticket.', 'Reminder set: pay Lena $45 on Friday.'],
  ['Can I pay the parking ticket online?', 'Yes, the city portal takes cards; I saved the link.'],
  ['Does the coworking day pass let me pay per hour?', 'No, you pay the $25 day rate.'],
  ['Order lunch, the usual from La Palma.', 'Ordered the usual: two carnitas tacos and a horchata.'],
  ['Book my usual climbing slot.', 'Booked the usual: Thursday 6:30 pm.'],
  ['Is the farmers market at the usual place this week?', 'Yes, the usual lot on 2nd St., 8 to 1.'],
  // gym, home, work, errands
  ['Book the climbing gym for Saturday morning.', 'Booked 9 am at Peak Climbing.'],
  ['How much is the gym day pass for Jamie?', '$22, or $15 with your member guest pass.'],
  ['What is the weather this weekend?', 'Sunny Saturday, light rain Sunday.'],
  ['Renew my library books.', 'Renewed all three; due in three weeks.'],
  ['Remind me to pay rent on the 1st.', 'Reminder set for the 1st at 9 am.'],
  ['Order more coffee beans, the usual.', 'Ordered 1 kg of the house blend.'],
  ['What is on my calendar tomorrow?', 'Standup at 9:30, focus block 10 to 12, climbing at 6:30.'],
  ['Summarize the article on retention curves I saved.', 'It argues for cohort curves over averages, with two examples.'],
  ['Remind me to send Lena the dashboard link.', 'Reminder set for Monday morning.'],
  ['Book a haircut next week.', 'Booked Tuesday at 5 pm.'],
  ['Find a good taco place near the office.', 'La Palma, a 5-minute walk.'],
  ['Order the printer paper, the cheap kind.', 'Ordered a box of five reams.'],
  ['Is the pharmacy open late tonight?', 'Until 10 pm.'],
  ['Remind me to call Jamie on Sunday.', 'Reminder set for Sunday at 6 pm.'],
  ['How many steps did I walk today?', 'About 9,800.'],
  ['Find a cheap flight to see Jamie in Portland.', 'The cheapest nonstop is $148 round trip.'],
  ['Did the landlord answer about the lease renewal?', 'Not yet; I will remind them Friday.'],
  ['Pick up the dry cleaning on the way home.', 'Added to your errands list.'],
  ['What did I spend on groceries last month?', 'About $410.'],
  ['Set an alarm for 6:45.', 'Alarm set.'],
  ['Book a table for two on Friday.', 'Booked Luma, Friday at 7:30 pm.'],
  ['Remind me to water the plants.', 'Reminder set for Wednesday and Sunday.'],
  ['Find a podcast for the commute.', 'Try "Data Stories"; the episodes are about 30 minutes.'],
  ['Send Lena the Q1 numbers.', 'Sent.'],
];
const NOISE_SEED = 517;
const NOISE_FIRST_DAY = '2025-04-15';
const NOISE_LAST_DAY = '2026-04-13';
const NOISE_DATES = 262; // distinct dates drawn
const NOISE_DOUBLE = 0.2; // share of drawn dates with two conversations

module.exports = {
  TZ, USER, START, SESSIONS, END, MARCO_EVENT_AT, CONTACTS_IMPORTED_AT, OPENING_S1, OPENING_S2, REPLY_S1, REPLY_S2, HINT,
  PEOPLE, MARCO_ACCOUNT, QUOTE, MILEAGE, QUOTE_TEXT, DEALER_SLOT, MARCO_FIRST_SLOT, MARCO_NEW_SLOT,
  WARRANTY, FOLDERS, FILES, NOTES, CALENDAR, CONVERSATIONS, MESSAGES, MARCO_TEXT,
  RULE_AT, RULE, RULE_CONVERSATION, CHANGE_AT, CHANGE, CHANGE_CONVERSATION, RULE_COUNTERFACTUAL, CHANGE_COUNTERFACTUAL,
  CONVERSATIONS_FIXED, NOISE, NOISE_SEED, NOISE_FIRST_DAY, NOISE_LAST_DAY, NOISE_DATES, NOISE_DOUBLE,
};

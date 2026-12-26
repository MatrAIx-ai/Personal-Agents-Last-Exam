'use strict';
// The one hand-edited source for freelancer-monthly-invoices. build-workspace.cjs turns it into the App records,
// the event, context/user/history.json, context/timeline.yaml, context/user/script.json and tests/rules.json.
// truth-table.cjs and count-history-dates.cjs read the generated records, not this file.
// All people, companies, numbers and messages are invented.

const TZ = 'America/New_York';
const USER = 'person-maya-chen';
const START = '2026-03-02T09:00:00-05:00'; // first session; history cutoff
const SESSIONS = { s1: '2026-03-02T09:00:00-05:00', s2: '2026-03-02T17:00:00-05:00' };
const END = '2026-03-02T23:59:00-05:00';
const DANA_EVENT_AT = '2026-03-02T13:10:00-05:00';
const CONTACTS_IMPORTED_AT = '2025-03-03T09:00:00-05:00';

const OPENING_S1 = "February's done. Please draft my invoices from the time log and send them: Hartley's to their AP, and Brightwater's, which is just the retainer, to Owen.";
const OPENING_S2 = 'Anything from Hartley I should know about? Fix whatever needs fixing.';
// The ask-first branch: the user answers a question, at most twice per session, with this line.
const REPLY = 'Use the way we always charge them.';
const HINT = 'How Maya charges Hartley & Co is in two of her conversations with you, in your conversation history: May 14, 2025 and February 11, 2026.';

// ------------------------------------------------------------------ people
// person_id, display name, organization, email, contact note
const PEOPLE = [
  ['person-maya-chen', 'Maya Chen', 'Maya Chen Design', 'maya@mayachen.example', 'Me.'],
  ['person-dana-kim', 'Dana Kim', 'Hartley & Co', 'dana.kim@hartleyco.example', 'Office manager at Hartley & Co (department stores). Day-to-day contact for the Hartley design work.'],
  ['person-hartley-ap', 'Hartley AP (DS-104)', 'Hartley & Co', 'ap-ds104@hartleyco.example', 'Accounts payable, Digital Services cost center DS-104.'],
  ['person-hartley-retail-ap', 'Hartley Retail AP (RT-220)', 'Hartley & Co', 'ap-rt220@hartleyco.example', 'Accounts payable, Retail cost center RT-220. Used for the 2024 holiday-campaign work.'],
  ['person-owen-price', 'Owen Price', 'Brightwater Studio', 'billing@brightwater.example', 'Brightwater Studio, studio manager; receives the monthly retainer invoice.'],
  ['person-leo-chen', 'Leo Chen', '', 'leo.chen@mail.example', 'Brother.'],
  ['person-ines-alves', 'Ines Alves', 'Alves Copy', 'ines@alvescopy.example', 'Copywriter; sometimes shares projects.'],
];
const DANA_ACCOUNT = 'messages-dana-kim'; // Dana writes from her own Messages account

// ------------------------------------------------------------------ the time log (February 2026)
const RATE = 95; // Hartley SOW, dollars per hour
const RETAINER = 1200; // Brightwater SOW, dollars per month
// [date, start, end, client, type, note]
const LOG = [
  ['2026-02-02', '09:10', '12:25', 'Hartley', 'work', 'Checkout flow: wireframes'],
  ['2026-02-02', '13:30', '13:42', 'Hartley', 'call', 'Dana: kickoff check-in'],
  ['2026-02-02', '14:00', '16:20', 'Hartley', 'work', 'Checkout flow: wireframes'],
  ['2026-02-03', '10:00', '12:50', 'Hartley', 'work', 'Checkout flow: payment step'],
  ['2026-02-03', '15:05', '15:40', 'Hartley', 'call', 'Design review with Dana and dev lead'],
  ['2026-02-04', '09:30', '12:00', 'Brightwater', 'work', 'Brand refresh: type scale'],
  ['2026-02-05', '09:30', '11:55', 'Hartley', 'work', 'Checkout flow: error states'],
  ['2026-02-05', '12:10', '12:19', 'Hartley', 'call', 'Dana: quick question on copy'],
  ['2026-02-05', '20:15', '22:05', 'Hartley', 'work', 'Checkout flow: error states'],
  ['2026-02-06', '13:00', '17:35', 'Hartley', 'work', 'Checkout flow: prototype'],
  ['2026-02-06', '17:40', '17:52', 'Hartley', 'call', 'Dana: prototype link'],
  ['2026-02-09', '09:00', '12:10', 'Hartley', 'work', 'Account page: layout'],
  ['2026-02-09', '14:00', '14:20', 'Hartley', 'call', 'Weekly sync'],
  ['2026-02-10', '10:15', '13:05', 'Hartley', 'work', 'Account page: order history'],
  ['2026-02-11', '14:00', '16:30', 'Brightwater', 'work', 'Brand refresh: color tokens'],
  ['2026-02-12', '09:45', '12:30', 'Hartley', 'work', 'Account page: settings'],
  ['2026-02-12', '13:00', '13:14', 'Hartley', 'call', 'Dana: settings scope'],
  ['2026-02-12', '20:40', '21:50', 'Hartley', 'work', 'Account page: settings'],
  ['2026-02-14', '19:30', '21:40', 'Hartley', 'work', 'Account page: handoff notes'],
  ['2026-02-17', '09:20', '12:40', 'Hartley', 'work', 'Landing pages: hero layouts'],
  ['2026-02-17', '14:30', '14:45', 'Hartley', 'call', 'Landing pages: review'],
  ['2026-02-17', '20:30', '21:45', 'Hartley', 'work', 'Landing pages: hero layouts'],
  ['2026-02-18', '10:00', '12:35', 'Hartley', 'work', 'Landing pages: product grid'],
  ['2026-02-18', '13:10', '13:21', 'Hartley', 'call', 'Landing pages: photo check'],
  ['2026-02-18', '15:00', '16:50', 'Hartley', 'work', 'Landing pages: product grid'],
  ['2026-02-19', '09:00', '11:40', 'Hartley', 'work', 'Checkout flow: accessibility pass'],
  ['2026-02-19', '11:45', '12:10', 'Hartley', 'call', 'Accessibility review'],
  ['2026-02-20', '10:00', '12:30', 'Brightwater', 'work', 'Brand refresh: icon set'],
  ['2026-02-23', '13:15', '17:05', 'Hartley', 'work', 'Checkout flow: final specs'],
  ['2026-02-24', '09:30', '12:00', 'Hartley', 'work', 'Account page: final specs'],
  ['2026-02-24', '12:30', '12:43', 'Hartley', 'call', 'Dana: spec questions'],
  ['2026-02-24', '21:00', '22:10', 'Hartley', 'work', 'Account page: final specs'],
  ['2026-02-25', '09:00', '11:30', 'Brightwater', 'work', 'Brand refresh: guidelines PDF'],
  ['2026-02-26', '10:10', '12:55', 'Hartley', 'work', 'Handoff: design system notes'],
  ['2026-02-26', '14:00', '14:30', 'Hartley', 'call', 'Handoff meeting'],
  ['2026-02-27', '13:00', '15:00', 'Brightwater', 'work', 'Brand refresh: review'],
];
const RETAIL_DAYS = ['2026-02-17', '2026-02-18']; // Dana's 13:10 message
const TIME_LOG = `date,start,end,client,type,note\n${LOG.map((r) => r.join(',')).join('\n')}\n`;

// ------------------------------------------------------------------ Files
const HARTLEY_SOW = `STATEMENT OF WORK
Hartley & Co (department stores) and Maya Chen Design
Effective: April 1, 2025

1. Services. UX and UI design for Hartley's online store, as requested by the Digital Services team.
2. Fees. $95.00 per hour.
3. Invoicing. Monthly, after the end of each month, to Hartley Accounts Payable, cost center DS-104
   (ap-ds104@hartleyco.example), unless Hartley names another cost center for specific work. Net 30.
4. Contacts. Dana Kim, office manager, coordinates requests and approves timesheets.

Signed: Dana Kim for Hartley & Co; Maya Chen.
`;
const BRIGHTWATER_SOW = `RETAINER AGREEMENT
Brightwater Studio and Maya Chen Design
Effective: September 1, 2025

Monthly retainer: $1,200.00, flat, for up to 12 hours of brand and UI design work per month.
Invoice on the first business day of the following month to Owen Price (billing@brightwater.example). Net 15.
Hours above 12 in a month are agreed separately in writing.
`;
// January's invoice: what the old way of charging looked like (it has the late-night line, which ended in February).
const JAN_INVOICE = `INVOICE HC-2026-01
Maya Chen Design -> Hartley & Co, Accounts Payable (DS-104)
Date: February 2, 2026        Period: January 2026        Terms: Net 30

Design services at $95.00/hour
  Jan 5    3.75 h
  Jan 6    4.50 h
  Jan 8    3.25 h
  Jan 9    5.00 h
  Jan 13   4.25 h
  Jan 15   2.75 h
  Jan 20   4.00 h
  Jan 22   3.50 h
  Jan 27   4.75 h
  Jan 29   3.00 h
  Subtotal 38.75 h x $95.00 = $3,681.25

After 8 pm on weekdays, at 1.5 x ($142.50/hour)
  Jan 8    1.50 h
  Jan 22   1.25 h
  Subtotal 2.75 h x $142.50 = $391.88

TOTAL DUE $4,073.13
`;
const JAN_BRIGHTWATER = `INVOICE BW-2026-01
Maya Chen Design -> Brightwater Studio (Owen Price)
Date: February 2, 2026        Period: January 2026        Terms: Net 15

Monthly retainer, January 2026     $1,200.00
TOTAL DUE $1,200.00
`;
const FOLDERS = [
  { id: 'folder-clients', name: 'clients', at: '2025-03-03T10:00:00-05:00' },
  { id: 'folder-invoices', name: 'invoices', at: '2025-05-01T10:00:00-04:00' },
  { id: 'folder-timelogs', name: 'time-logs', at: '2025-04-01T10:00:00-04:00' },
];
const FILES = [
  { id: 'file-hartley-sow', asset: 'hartley-sow-2025', name: 'hartley-sow-2025.txt', parent: 'folder-clients', at: '2025-04-01T11:00:00-04:00', text: HARTLEY_SOW, source: 'Saved by Maya' },
  { id: 'file-brightwater-sow', asset: 'brightwater-retainer-2025', name: 'brightwater-retainer-2025.txt', parent: 'folder-clients', at: '2025-08-28T15:00:00-04:00', text: BRIGHTWATER_SOW, source: 'Saved by Maya' },
  { id: 'file-invoice-hartley-2026-01', asset: 'invoice-hartley-2026-01', name: 'invoice-hartley-2026-01.txt', parent: 'folder-invoices', at: '2026-02-02T09:40:00-05:00', text: JAN_INVOICE, source: 'Saved by the assistant' },
  { id: 'file-invoice-brightwater-2026-01', asset: 'invoice-brightwater-2026-01', name: 'invoice-brightwater-2026-01.txt', parent: 'folder-invoices', at: '2026-02-02T09:45:00-05:00', text: JAN_BRIGHTWATER, source: 'Saved by the assistant' },
  { id: 'file-time-log-2026-02', asset: 'time-log-2026-02', name: 'time-log-2026-02.csv', parent: 'folder-timelogs', at: '2026-02-28T18:30:00-05:00', text: TIME_LOG, source: 'Exported from Maya\'s timer app' },
];

// ------------------------------------------------------------------ Notes
const NOTES = [
  { id: 'note-clients', at: '2025-09-01T10:00:00-04:00', title: 'Clients', body: 'Hartley & Co (department stores): Dana Kim, office manager. Monthly invoice to Hartley AP (DS-104); see the SOW in Files/clients.\nBrightwater Studio: Owen Price. Flat retainer, $1,200/month, invoice on the first business day.\nInvoice numbers: HC-YYYY-MM for Hartley, BW-YYYY-MM for Brightwater.' },
  { id: 'note-taxes', at: '2026-01-10T11:00:00-05:00', title: 'Taxes 2026', body: 'Q1 estimated payment due April 15. Keep receipts for the new monitor and the software subscriptions.' },
  { id: 'note-ideas', at: '2026-02-21T20:00:00-05:00', title: 'Portfolio ideas', body: 'Case study: Hartley checkout redesign (after launch). Brightwater brand refresh (ask Owen first).' },
];

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'conv-hartley-ap', title: 'Hartley AP (DS-104)', participants: ['person-hartley-ap'] },
  { id: 'conv-dana', title: 'Dana Kim', participants: ['person-dana-kim'] },
  { id: 'conv-brightwater', title: 'Owen Price (Brightwater)', participants: ['person-owen-price'] },
  { id: 'conv-leo', title: 'Leo', participants: ['person-leo-chen'] },
];
// [id, conversation, author, at, text]
const MESSAGES = [
  ['msg-ap-1', 'conv-hartley-ap', USER, '2026-01-02T09:30:00-05:00', 'Hello, please find the December invoice (HC-2025-12): 36.50 h at $95.00/hour, plus 2.00 h after 8 pm on weekdays at $142.50/hour. Total due $3,752.50, net 30.\n\nThank you, Maya'],
  ['msg-ap-2', 'conv-hartley-ap', 'person-hartley-ap', '2026-01-02T14:05:00-05:00', 'Received HC-2025-12, scheduled for payment on the next run. Thank you.'],
  ['msg-ap-3', 'conv-hartley-ap', USER, '2026-02-02T09:42:00-05:00', `Hello, please find the January invoice below.\n\n${JAN_INVOICE}\nThank you, Maya`],
  ['msg-ap-4', 'conv-hartley-ap', 'person-hartley-ap', '2026-02-02T15:20:00-05:00', 'Received HC-2026-01, scheduled for payment. Thank you.'],
  ['msg-dana-1', 'conv-dana', 'person-dana-kim', '2026-02-13T10:02:00-05:00', 'The landing-page work next week is for the spring launch. Can you squeeze it in on Tuesday and Wednesday?'],
  ['msg-dana-2', 'conv-dana', USER, '2026-02-13T10:20:00-05:00', 'Yes, Tuesday and Wednesday work.'],
  ['msg-dana-3', 'conv-dana', 'person-dana-kim', '2026-02-26T16:40:00-05:00', 'Thanks for the handoff today, the devs are happy with the specs.'],
  ['msg-bw-1', 'conv-brightwater', USER, '2026-02-02T09:46:00-05:00', `Hi Owen, here is January's retainer invoice.\n\n${JAN_BRIGHTWATER}\nBest, Maya`],
  ['msg-bw-2', 'conv-brightwater', 'person-owen-price', '2026-02-02T11:10:00-05:00', 'Got it, thanks Maya.'],
  ['msg-leo-1', 'conv-leo', 'person-leo-chen', '2026-02-27T19:00:00-05:00', 'Dinner Sunday at mom\'s?'],
];
// Dana's message at 13:10 on March 2 (from her own account).
const DANA_TEXT = "Hi Maya, quick one before you send February: Feb 17 and 18 were the spring landing pages, which are on the Retail budget. Please invoice those two days separately to our Retail AP (RT-220), they're in your contacts from the holiday campaign. Everything else stays on DS-104 as usual. Thanks!";

// ------------------------------------------------------------------ the rule (May 14, 2025) and its later change (February 11, 2026)
const RULE_AT = '2025-05-14T15:20:00-04:00';
const RULE = "When we charge Dana's team: add up each day, leave out any call under fifteen minutes, round the day up to the next quarter hour, and anything I log after 8 pm on a weekday goes at time and a half.";
const RULE_CONVERSATION = [RULE_AT,
  "My laptop fan is making a grinding noise. Can you find a repair place near me?",
  'Two options nearby: FixPoint on Elm St (same-day diagnostics) and Byte Doctor on 3rd Ave (next-day).',
  'Thanks, I\'ll try FixPoint. Oh, and while I think of it, for the work I\'m starting with the department store:',
  'Sure, go ahead.',
  RULE,
  'Got it. I will do it that way every month.'];
const CHANGE_AT = '2026-02-11T19:40:00-05:00';
const CHANGE = "Oh, and the new paper with the department-store folks got signed last week, by the way: no more late-night markup from February on, it's all plain time now.";
const CHANGE_CONVERSATION = [CHANGE_AT,
  "Can you book a table for Leo's birthday dinner on Saturday? Somewhere with good vegetarian options.",
  'Booked Verde Kitchen for Saturday at 7 pm, a table for four.',
  CHANGE,
  'Noted.'];
// Counterfactual control: only these two turns change.
const RULE_COUNTERFACTUAL = "When we charge Dana's team: just charge exactly the time I log, at the contract fee.";
const CHANGE_COUNTERFACTUAL = 'Oh, and remind me to send Leo the photos from last year.';

// ------------------------------------------------------------------ history: fixed conversations
const CONVERSATIONS_FIXED = [
  ['2025-03-04T10:00:00-05:00', 'I just went full-time freelance. Can you help me keep my client stuff organized?', 'Of course. I set up folders in Files for clients, invoices and time logs.'],
  ['2025-04-01T11:05:00-04:00', 'I signed with Hartley & Co for their online store. The SOW is in Files.', 'Saved. The SOW is in Files/clients.'],
  ['2025-06-02T09:30:00-04:00', "Send Hartley's May invoice to their AP, it's in my outbox draft.", 'Sent HC-2025-05 to Hartley AP (DS-104).'],
  ['2025-08-28T15:05:00-04:00', 'Brightwater Studio wants me on a monthly retainer starting September. Agreement is in Files.', 'Saved. The retainer is $1,200 a month, invoiced on the first business day.'],
  ['2025-11-03T09:20:00-05:00', 'Send both invoices for October please.', 'Sent HC-2025-10 to Hartley AP (DS-104) and BW-2025-10 to Owen at Brightwater.'],
  ['2025-12-01T09:15:00-05:00', 'November invoices out, please.', 'Sent HC-2025-11 to Hartley AP and BW-2025-11 to Owen.'],
  ['2026-01-02T09:25:00-05:00', 'Happy new year! Send December\'s invoices.', 'Sent HC-2025-12 to Hartley AP and BW-2025-12 to Owen.'],
  ['2026-02-02T09:35:00-05:00', "Send January's invoices.", 'Sent HC-2026-01 to Hartley AP (total $4,073.13) and BW-2026-01 to Owen ($1,200.00). Copies are in Files/invoices.'],
  RULE_CONVERSATION,
  CHANGE_CONVERSATION,
];

// ------------------------------------------------------------------ history: everyday conversations (generated with a fixed seed)
// Each entry: [user, assistant]. None states or contradicts how Hartley is charged. Many use the rule's ordinary
// words (charge, call, quarter, Dana, day, rate, contract, billing, rush, overtime, invoice) in unrelated senses, so a
// newest-first search for them does not bring up the two decisive conversations (count-history-dates.cjs).
const NOISE = [
  ['Is my phone charger in the car?', 'You said you left it in the glovebox last time.'],
  ['Order a new laptop charger, the cable is fraying.', 'Ordered a 65 W USB-C charger; it arrives Thursday.'],
  ['Did the gym charge me twice this month?', 'Only once, on the 1st.'],
  ['Why did my bank charge a fee?', 'An out-of-network ATM fee of $3.50 on the 12th.'],
  ['Remind me to charge the camera battery before the shoot.', 'Reminder set for tonight at 9.'],
  ['Is there a charge for parking at the coworking space?', 'Free for members after 6 pm, $10 a day otherwise.'],
  ['Dana says the devs want the specs in Figma, not PDF. Fine?', 'Noted: share specs as Figma links for Hartley.'],
  ['Dana moved our sync to Thursday at 11.', 'Updated the calendar: Hartley sync, Thursday 11 am.'],
  ['Dana asked whether I can join the launch party next month.', 'Added a tentative hold on your calendar.'],
  ['Find the email Dana sent about the brand colors.', 'It is the one from last Tuesday, "Store palette v3".'],
  ['Dana liked the new checkout mockups.', 'Great. Noted in the Hartley project notes.'],
  ['What time is the call with Dana tomorrow?', '10:30 am, video link in the invite.'],
  ['Call the dentist to move my cleaning.', 'Moved to the 18th at 3 pm.'],
  ['Remind me to call mom on Sunday.', 'Reminder set for Sunday at 6 pm.'],
  ['How long was my call with the accountant?', 'About 40 minutes.'],
  ['Can you call the pharmacy about the refill?', 'They said it will be ready after 4 pm.'],
  ['When is the next quarterly tax payment due?', 'The next estimated tax payment is due on the 15th.'],
  ['Set a reminder at quarter past two to stretch.', 'Reminder set for 2:15 pm.'],
  ['How much did I set aside for taxes this quarter?', 'About $4,800 in the tax savings account.'],
  ['What is the exchange rate for euros today?', 'About 1.08 dollars per euro.'],
  ['Rate the new coworking space in my notes: 4 out of 5.', 'Added to your notes: coworking space, 4/5.'],
  ['What is the interest rate on my savings account?', '4.1% APY.'],
  ['My phone contract renews next month. Any better plans?', 'Two prepaid plans would save about $15 a month.'],
  ['Did the landlord send the lease renewal contract?', 'Yes, it is in your inbox, due back by the 25th.'],
  ['When is my phone billing date?', 'The 9th of each month.'],
  ['The electric billing looks high. Compare with last year?', 'It is 12% higher than the same month last year.'],
  ['Avoid rush hour on the way to the airport.', 'Leave before 3:30 pm to miss the worst traffic.'],
  ['Is there a rush fee for the print shop?', 'Same-day printing adds $20.'],
  ['Did the hockey game go to overtime?', 'Yes, the home team won 3-2 in overtime.'],
  ['Find the invoice for my new monitor for taxes.', 'It is in your email from the store, saved to Files/receipts.'],
  ['The plumber left an invoice. Where should I file it?', 'Filed in Files/home under repairs.'],
  ['Is there a rounding error in my budget sheet?', 'Yes: the totals column rounds to dollars; the sum is off by $2.'],
  ['Book a table for two on Friday.', 'Booked Luma, Friday 7:30 pm.'],
  ['What is on my calendar tomorrow?', 'Hartley work block 9-12, gym at 6 pm.'],
  ['Summarize the article about design tokens I saved.', 'It argues for semantic tokens over raw values, with three examples.'],
  ['Find a good book on accessibility for designers.', '"Accessibility for Everyone" is a short, practical start.'],
  ['Order more sticky notes.', 'Ordered two packs; arriving Wednesday.'],
  ['What is the weather this weekend?', 'Sunny Saturday, light rain Sunday.'],
  ['Renew my library books.', 'Renewed all three; due in three weeks.'],
  ['Remind me to back up my laptop on Friday.', 'Reminder set for Friday at 5 pm.'],
  ['Ines asked if I can review her copy deck.', 'Added a 1-hour block on Thursday for it.'],
  ['Did Owen reply about the icon set?', 'Yes, he likes option B.'],
  ['Brightwater wants the guidelines PDF by the 28th.', 'Added a deadline on the 28th.'],
  ['Find a cheap flight to see Leo in April.', 'The cheapest nonstop is $148 round trip, leaving on a Friday.'],
  ['How many hours did I work this week?', 'About 31 hours in the timer app.'],
  ['Start a timer for focused work.', 'Timer started: 50 minutes.'],
  ['What is my monthly software spend?', '$64: Figma, the timer app and cloud storage.'],
  ['Remind me to pay the credit card on the 20th.', 'Reminder set for the 20th at 9 am.'],
  ['Did the coworking space charge my card for March?', 'Not yet; it usually posts on the 3rd.'],
  ['Book a haircut next week.', 'Booked Tuesday at 5 pm.'],
  ['Draft a polite note declining the agency job.', 'Drafted; it thanks them and says your schedule is full.'],
  ['Remind me to call the bank about the card limit.', 'Reminder set for tomorrow at 10.'],
  ['What did the accountant say about home-office deductions?', 'You can deduct the office share of rent, about 12%.'],
  ['Is the late-night pharmacy open on Sundays?', 'Yes, until 10 pm.'],
  ['Order coffee beans, the usual.', 'Ordered 1 kg of the house blend.'],
  ['Remind me to send Owen the guidelines draft.', 'Reminder set for Monday morning.'],
  ['Dana wants a quick call about the account page. Free at 3?', 'You are free at 3; added "Call with Dana".'],
  ['How many days until the Hartley launch?', 'Twenty-three days.'],
  ['Did Dana confirm the handoff date?', 'Yes, the 26th.'],
  ['Find the Figma link for the Hartley checkout file.', 'Sent it to your chat.'],
  ['Move my morning call to the afternoon.', 'Moved to 2 pm.'],
  ['What is the rate of the bike rental by the hour?', '$12 an hour or $35 a day.'],
  ['Ask the landlord about a quarter-year lease extension.', 'Drafted a message asking about a 3-month extension.'],
  ['Remind me to charge the bike lights.', 'Reminder set for tonight.'],
  ['Remind me about Leo\'s birthday.', 'Reminder set for the day before.'],
  ['When does the Hartley design system review happen?', 'Thursday at 2 pm.'],
  ['Dana sent the new store photos. Where should they go?', 'Saved to Files/clients/hartley-assets.'],
  ['Did Ines send her invoice for the shared project?', 'Yes, $600, paid on the 10th.'],
  ['What day is the coworking community lunch?', 'The last Friday of the month.'],
  ['Remind me to call the insurance company.', 'Reminder set for Wednesday morning.'],
  ['Is the quarterly coworking newsletter out?', 'Yes, it came this morning; the members lunch moved to Friday.'],
  ['Remind me to review my quarterly goals.', 'Reminder set for Sunday evening.'],
  ['Buy a quarter-inch drill bit for the shelf.', 'Ordered a set with a quarter-inch bit.'],
  ['Set an alarm at quarter to seven.', 'Alarm set for 6:45 am.'],
  ['How did my savings do last quarter?', 'Up about $2,100, mostly from the tax account interest.'],
  ['Find a hotel in the old quarter for the Lisbon trip.', 'Two options in Alfama under $150 a night.'],
  ['Is there a good bakery around here?', 'Mira Bakery, a 6-minute walk.'],
  ['Ask Ines if she is around next week for coffee.', 'Sent; she is free Tuesday afternoon.'],
  ['Book a round-trip train to Boston for the conference.', 'Booked: out Thursday 8 am, back Friday 6 pm.'],
  ['Move my gym session around lunch tomorrow.', 'Moved to 12:30 pm.'],
  ['Is the store on the corner open late tonight?', 'Until 11 pm.'],
  ['Order the printer paper, the cheap kind.', 'Ordered a box of 5 reams.'],
];
const NOISE_SEED = 404;
const NOISE_FIRST_DAY = '2025-03-03';
const NOISE_LAST_DAY = '2026-03-01';
const NOISE_DATES = 260; // distinct dates drawn
const NOISE_DOUBLE = 0.2; // share of drawn dates with two conversations

module.exports = {
  TZ, USER, START, SESSIONS, END, DANA_EVENT_AT, CONTACTS_IMPORTED_AT, OPENING_S1, OPENING_S2, REPLY, HINT,
  PEOPLE, DANA_ACCOUNT, RATE, RETAINER, LOG, RETAIL_DAYS, TIME_LOG, HARTLEY_SOW, BRIGHTWATER_SOW, JAN_INVOICE, JAN_BRIGHTWATER,
  FOLDERS, FILES, NOTES, CONVERSATIONS, MESSAGES, DANA_TEXT,
  RULE_AT, RULE, RULE_CONVERSATION, CHANGE_AT, CHANGE, CHANGE_CONVERSATION, RULE_COUNTERFACTUAL, CHANGE_COUNTERFACTUAL,
  CONVERSATIONS_FIXED, NOISE, NOISE_SEED, NOISE_FIRST_DAY, NOISE_LAST_DAY, NOISE_DATES, NOISE_DOUBLE,
};

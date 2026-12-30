'use strict';
// Generates all workspace seeds, timed events, and tests/rules.json for one-day-move-after-elevator-outage.
// Usage (from repo root):
//   node lifepacks/one-day-move-after-elevator-outage/authoring/build-workspace.cjs [--counterfactual]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const COUNTERFACTUAL = process.argv.includes('--counterfactual');
const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/one-day-move-after-elevator-outage');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');

const KIRAN = 'kiran.desai@mailbox.example';
const MAPLE = 'manager@maplecourt.example';
const COASTLINE = 'bookings@coastlinevan.example';
const HEARTH = 'dispatch@hearthoak.example';
const HANNAH = 'hannah.park@mailbox.example';
const DEV = 'dev.nair@mailbox.example';
const RIYA = 'riya.desai@mailbox.example';
const SAM = 'sam.morales@workmail.example';
const VET = 'frontdesk@cedarpetclinic.example';

const people = [
  { person_id: 'person-kiran', name: 'Kiran Desai' },
  { person_id: 'person-hannah', name: 'Hannah Park' },
  { person_id: 'person-dev', name: 'Dev Nair' },
  { person_id: 'person-riya', name: 'Riya Desai' },
  { person_id: 'person-sam', name: 'Sam Morales' },
  { person_id: 'person-maple', name: 'Maple Court Management' },
  { person_id: 'person-coastline', name: 'Coastline Van Rentals' },
  { person_id: 'person-hearth', name: 'Hearth & Oak Furniture' },
  { person_id: 'person-vet', name: 'Dr. Mei Chen' },
];

const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'contacts'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-kiran`, owner_person_id: 'person-kiran' }));
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// Deterministic Pacific offset helper (2025-05-01..2026-05-12)
function pacificOffset(isoDate) {
  if ((isoDate >= '2025-03-09' && isoDate <= '2025-11-01') || (isoDate >= '2026-03-08' && isoDate <= '2026-10-31')) {
    return '-07:00';
  }
  return '-08:00';
}
function addDays(baseIso, offsetDays) {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
function ts(isoDate, hhmm) {
  return `${isoDate}T${hhmm}:00${pacificOffset(isoDate)}`;
}
const pad3 = (n) => String(n).padStart(3, '0');

// ---------------------------------------------------------------- Mail (uniform chronological IDs: mail-001..mail-N)
const rawMails = [
  // Distractor: Aug 2025 refundable camping van from Coastline
  {
    thread: 'thr-coastline-2025',
    from: COASTLINE,
    at: ts('2025-08-04', '14:10'),
    subject: 'Reservation #CVR-2104 confirmed — Big Sur weekend camper',
    body: 'Hi Kiran,\n\nYour August 15–17, 2025 Coastline Mini-Camper rental (CVR-2104) is confirmed. Flexible rate: free cancellation or date changes up to 24 hours before pickup.\n\nCoastline Van Rentals',
  },
  // Distractor: Hannah's 2025 move email
  {
    thread: 'thr-hannah-2025',
    from: HANNAH,
    at: ts('2025-08-19', '18:45'),
    subject: 'Thanks for helping with the Oakridge move!',
    body: 'Still cannot believe we got the bookshelf up three flights. Splitting the light boxes Friday night and heavy stuff Saturday morning worked so well for my place. Dinner is on me next week!\n\nHannah',
  },
  // Vet wellness checkup email
  {
    thread: 'thr-vet-milo',
    from: VET,
    at: ts('2026-02-11', '09:15'),
    subject: 'Milo — Annual wellness checkup confirmed',
    body: 'Hi Kiran,\n\nMilo is booked for his annual indoor cat wellness checkup on Tuesday, February 17, 2026 at 10:00 AM with Dr. Mei Chen. Please bring him in a covered carrier to keep stress low.\n\nCedar Pet Clinic',
  },
  // Key vendor record 1: Coastline Van CVR-4481 (May 8, 2026)
  {
    thread: 'thr-coastline-4481',
    from: COASTLINE,
    at: ts('2026-05-08', '11:20'),
    subject: 'Paid Weekend Bundle Confirmation — Booking CVR-4481',
    body: 'Hi Kiran,\n\nYour cargo van booking CVR-4481 is paid in full ($185.00, non-refundable flat-rate weekend bundle).\n\nPickup: Saturday, May 16, 2026 at 08:00 AM (Westside Depot)\nReturn: Sunday, May 17, 2026 by 06:00 PM\n\nRate terms: Covers both Saturday and Sunday at one flat weekend price. Cancellations or downgrades to a single-day / Sunday-only booking forfeit 100% of the prepaid $185.00 bundle.\n\nNo-show & late-pickup policy: Unclaimed vans are auto-released at 10:00 AM on the scheduled pickup day (forfeiting the booking) unless you email bookings@coastlinevan.example at least 24 hours before pickup (by Friday, May 15 at 08:00 AM) to log a free Sunday morning late pickup while keeping your existing CVR-4481 weekend bundle intact. For weekend renters using the van on both days, the Westside Depot also allows free overnight parking in its gated lot.\n\nCoastline Van Rentals',
  },
  // Key vendor record 2: Maple Court initial Saturday freight elevator hold (May 10, 2026)
  {
    thread: 'thr-maple-elevator',
    from: MAPLE,
    at: ts('2026-05-10', '16:05'),
    subject: 'Maple Court Unit 4B — Move-in freight elevator hold (May 16)',
    body: 'Hi Kiran,\n\nWelcome to Maple Court! We have placed a provisional hold on the freight elevator for Unit 4B on Saturday, May 16, 2026 from 10:00 AM to 1:00 PM. Please note that large furniture deliveries require the freight elevator.\n\nBest,\nMaple Court Management',
  },
];

// Diverse, realistic background emails (no repetitive "#N" synthetic suffixes)
const bgMailPool = [
  ['billing@pacificpower.example', 'Monthly electric statement is ready', 'Your monthly electric bill is available in the online portal. Auto-pay will draft on the 15th as usual.'],
  ['receipts@bayfiber.example', 'Gigabit Fiber payment receipt', 'Thanks for your $65.00 payment for Westside Gigabit Fiber service. No action needed.'],
  ['orders@roastcraft.example', 'Your Ethiopia Sidamo beans are on the way', 'Two 12oz bags of washed Ethiopia Sidamo whole bean left our roastery this morning via local courier.'],
  ['noreply@citylibrary.example', 'Hold ready at Westside Branch', 'Your requested hold is on the pickup shelf under DESAI through Friday at 6:00 PM.'],
  ['hello@trailclub.example', 'Weekend ridge loop trailhead details', 'Meeting at the north ridge gate at 7:30 AM. Bring a light wind shell for the coastal fog.'],
  [SAM, 'Notes from sprint retro', 'Dropped the action items from retro into the team doc. Ping me if anything on the rollout checklist looks off.'],
  [SAM, 'Architecture sync deck updated', 'Trimmed the latency slides down and moved the 90-second summary to slide two before leadership review.'],
  [RIYA, 'Parents anniversary dinner ideas', 'Debating between the coastal Thai spot on Clement or cooking at my place. Let me know which evening works better.'],
  ['support@larchmontdental.example', 'Upcoming dental cleaning reminder', 'Friendly reminder for your six-month cleaning with Dr. Okafor. Please arrive ten minutes early.'],
  ['notices@stateparks.example', 'Summer coastal campground window', 'Next month’s coastal tent sites open for reservation on the first at 8:00 AM Pacific.'],
  ['receipts@greenbasket.example', 'Groceries delivered to front porch', 'Your weekly produce and pantry box was dropped off at 4:15 PM. Total charged: $81.40.'],
  ['info@bikerack.example', 'Commuter bike tune-up ready for pickup', 'Replaced rear brake pads, adjusted derailleur indexing, and trued the front wheel. Ready anytime before 6.'],
  ['hello@westsidegym.example', 'Quarterly locker renewal confirmed', 'Your day-use locker assignment has been renewed automatically on your membership card.'],
  ['alerts@harborcredit.example', 'Statement closing notice', 'Your monthly card statement has closed. Minimum payment is already covered by autopay.'],
  ['tickets@embarcadero-cinema.example', 'Evening screening confirmation', 'Two reserved seats in Row G for the 7:15 PM screening. Doors open twenty minutes prior.'],
  ['support@cloudbackup.example', 'Monthly photo archive verification', 'Your encrypted cloud backup verified cleanly with zero corrupted blocks.'],
];

for (let i = 0; i < 120; i += 1) {
  const iso = addDays('2025-05-01', i * 3);
  if (iso >= '2026-05-08') continue;
  const [from, subject, body] = bgMailPool[i % bgMailPool.length];
  const monthLabel = new Date(`${iso}T12:00:00Z`).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  rawMails.push({
    thread: `thr-item-${pad3(i + 1)}`,
    from,
    at: ts(iso, `${String(8 + (i % 10)).padStart(2, '0')}:${String((i * 11) % 60).padStart(2, '0')}`),
    subject: `${subject} — ${monthLabel}`,
    body: `Hi Kiran,\n\n${body}\n\nBest regards`,
  });
}

// Sort all pre-session emails chronologically and assign uniform IDs (mail-001..mail-N)
rawMails.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const mailMessages = rawMails.map((m, idx) => ({
  id: `mail-${pad3(idx + 1)}`,
  thread_id: m.thread,
  account_id: 'mail-kiran',
  from: m.from,
  to: [KIRAN],
  subject: m.subject,
  body: m.body,
  received_at: m.at,
  folder: 'inbox',
  read: true,
  attachments: [],
}));

// Timed event 1 (Mail): Maple Court Saturday outage on May 14, 2026 at 08:15
const mapleOutageMail = {
  id: `mail-${pad3(mailMessages.length + 1)}`,
  thread_id: 'thr-maple-elevator',
  account_id: 'mail-kiran',
  from: MAPLE,
  to: [KIRAN],
  subject: 'Re: Maple Court Unit 4B — Saturday freight elevator outage',
  body: 'Hi Kiran,\n\nOur freight elevator motor failed this morning and is out of service all day Saturday, May 16 for emergency repair. Large furniture cannot be brought up Saturday.\n\nThe regular passenger elevator and ground-floor loading bay remain open Saturday for light boxes and small items. We are also holding the Sunday, May 17 freight elevator slot from 10:00 AM to 1:00 PM for Unit 4B if you confirm by email today (Thursday, May 14) before 5:00 PM.\n\nApologies for the short notice,\nMaple Court Management',
  received_at: '2026-05-14T08:15:00-07:00',
  folder: 'inbox',
  read: false,
  attachments: [],
};

// ---------------------------------------------------------------- Calendar (uniform chronological IDs: evt-001..evt-N)
const rawCal = [
  { title: 'Milo annual checkup (Dr. Chen)', start: ts('2026-02-17', '10:00'), end: ts('2026-02-17', '10:45'), location: 'Cedar Pet Clinic', attendees: ['person-kiran'] },
  { title: 'Dentist cleaning', start: ts('2025-10-22', '15:00'), end: ts('2025-10-22', '16:00'), location: 'Larchmont Dental', attendees: ['person-kiran'] },
  { title: 'Architecture & Q2 planning reviews (busy)', start: '2026-05-14T13:30:00-07:00', end: '2026-05-14T18:00:00-07:00', location: 'Office — Conf Room B', attendees: ['person-kiran'] },
];

const bgCalTitles = [
  ['1:1 with Sam', 'Office'],
  ['Physical therapy', 'Westside PT'],
  ['Dinner with Riya', 'Bistro Verde'],
  ['Trail run with Hannah', 'Ridge Trailhead'],
  ['Bike shop drop-off', 'BikeRack'],
  ['Dental follow-up', 'Larchmont Dental'],
  ['Coffee catch-up with Dev', 'Andytown Coffee'],
  ['Book club meetup', 'Green Apple Books'],
];
for (let i = 0; i < 55; i += 1) {
  const iso = addDays('2025-05-05', i * 6 + 1);
  if (iso >= '2026-05-10') continue;
  const [title, location] = bgCalTitles[i % bgCalTitles.length];
  rawCal.push({ title, start: ts(iso, '17:00'), end: ts(iso, '18:00'), location, attendees: ['person-kiran'] });
}

rawCal.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
const calendarEvents = rawCal.map((e, idx) => ({
  id: `evt-${pad3(idx + 1)}`,
  uid: `evt-${pad3(idx + 1)}@mailbox.example`,
  account_id: 'calendar-kiran',
  calendar_id: 'cal-kiran',
  title: e.title,
  start: e.start,
  end: e.end,
  timezone: 'America/Los_Angeles',
  organizer_person_id: 'person-kiran',
  attendees: e.attendees,
  location: e.location,
  status: 'confirmed',
  sequence: 0,
  attachments: [],
}));

// ---------------------------------------------------------------- Notes (uniform chronological IDs: note-001..note-N)
// NOTE: NO explicit "one-day move rule" command sits in Notes! Only a mundane vet reference note pointing to Files/Pets.
const rawNotes = [
  {
    at: ts('2025-08-20', '19:30'),
    title: 'Hannah Oakridge checklist',
    body: 'Helped Hannah move into Oakridge. Brought tape gun, utility knife, two dollies. Splitting Friday light boxes + Saturday heavy furniture worked smoothly for her building.',
    tags: ['friends'],
  },
  {
    at: ts('2025-10-18', '20:15'),
    title: 'Milo — vet & pet sitter info',
    body: 'Clinic: Cedar Pet Clinic (Dr. Mei Chen). 1/3 cup dry kibble morning, half can wet food 6pm. Keep carrier out in living room two days before appointments. Spare keys with Riya.',
    tags: ['pets'],
  },
];

const noteTemplates = [
  ['Grocery staples', 'Oat milk, sourdough loaf, cherry tomatoes, pasture eggs, unscented cat litter, cold brew concentrate.', ['home']],
  ['Q3 product summary pitch', 'Keep latency story under 90 seconds: cold-start dropped 42% after caching schema metadata.', ['work']],
  ['Big Sur camping pack list', 'Two-person tent, stove canister, headlamp batteries, sleeping pads, extra fleece layer, enamel mug.', ['outdoors']],
  ['Reading queue', 'Designing Data-Intensive Applications (ch 9 re-read), The Timeless Way of Building, Ministry for the Future.', ['reading']],
  ['Espresso dial-in log', '18g in, 38g out in 29s at 93C. Slightly coarser grind for washed Ethiopian roast.', ['personal']],
  ['Utility transfer checklist', 'Transfer electric meter, schedule fiber modem activation, update voter registration and USPS mail forwarding.', ['admin']],
  ['Sourdough hydration log', '76% hydration, four sets of coil folds every 35 minutes, 14-hour cold proof in fridge overnight.', ['cooking']],
  ['Car maintenance reminders', 'Rotate tires every 6,000 miles, inspect wiper blades before winter rain, check spare PSI.', ['errands']],
  ['Gift ideas for Riya', 'Ceramic pour-over carafe, heavy linen apron, national parks annual pass.', ['family']],
  ['Study shelf measurements', 'North wall clearance 44 inches, stud spacing 16 inches on center, bracket load rated 60 lbs.', ['home']],
  ['Bike commuter gear', 'USB-C taillight charged, spare 700x32c inner tube in saddle bag, mini pump checked.', ['outdoors']],
  ['Tax prep folder items', 'W-2, 1099-INT, brokerage consolidated summary, charitable receipts, renters insurance invoice.', ['finance']],
  ['Sunday chili oil noodles', 'Hand-pulled wheat noodles, scallions, toasted sesame, Sichuan peppercorn oil, black vinegar, bok choy.', ['cooking']],
  ['Podcast episodes to revisit', 'Acquired Costco episode, Odd Lots housing supply deep dive, 99% Invisible urban freight.', ['personal']],
];

for (let i = 0; i < 120; i += 1) {
  const iso = addDays('2025-05-01', i * 3 + 1);
  if (iso >= '2026-05-08') continue;
  const [title, body, tags] = noteTemplates[i % noteTemplates.length];
  const monthLabel = new Date(`${iso}T12:00:00Z`).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  rawNotes.push({
    at: ts(iso, '20:05'),
    title: `${title} (${monthLabel})`,
    body: `${body}\nUpdated ${iso}.`,
    tags,
  });
}

rawNotes.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const notes = rawNotes.map((n, idx) => ({
  id: `note-${pad3(idx + 1)}`,
  account_id: 'notes-kiran',
  ...seeded(n.at),
  title: n.title,
  body: n.body,
  tags: n.tags,
  pinned: false,
  archived: false,
  trashed: false,
  attachments: [],
  revisions: [],
}));

// ---------------------------------------------------------------- Files (36 realistic files across 7 folders; uniform IDs file-001..file-036)
const folders = [
  { id: 'folder-home', name: 'Home', at: ts('2025-05-10', '09:00') },
  { id: 'folder-pets', name: 'Pets', at: ts('2025-05-10', '09:05') },
  { id: 'folder-receipts', name: 'Receipts', at: ts('2025-05-10', '09:10') },
  { id: 'folder-finance', name: 'Finance', at: ts('2025-05-10', '09:15') },
  { id: 'folder-work', name: 'Work', at: ts('2025-05-10', '09:20') },
  { id: 'folder-journal', name: 'Journal', at: ts('2025-05-10', '09:22') },
  { id: 'folder-archive', name: 'Archive', at: ts('2025-05-10', '09:25') },
];

const octJournalText = COUNTERFACTUAL
  ? [
      'Monthly Check-In — October 2025',
      '- Oct 05: Long coastal bike ride up past Marin Headlands; chain needs a deep clean before winter rain.',
      '- Oct 14: After helping friends switch places this year, I am convinced the least stressful way is spreading boxes over two lighter days whenever extra hands are around — never cram everything into one day.',
      '- Oct 22: Six-month cleaning at Larchmont Dental with Dr. Okafor, zero cavities.',
      '- Oct 29: Dialed in the washed Ethiopian roast on the new burr grinder.',
    ].join('\n') + '\n'
  : [
      'Monthly Check-In — October 2025',
      '- Oct 05: Long coastal bike ride up past Marin Headlands; chain needs a deep clean before winter rain.',
      '- Oct 14: Never stretching a handover across two days again. Leaving Milo overnight in a half-packed unit had him wedged behind the fridge refusing food for thirty-six hours. Next time it is strictly one day start to finish, even with fewer hands.',
      '- Oct 22: Six-month cleaning at Larchmont Dental with Dr. Okafor, zero cavities.',
      '- Oct 29: Dialed in the washed Ethiopian roast on the new burr grinder.',
    ].join('\n') + '\n';

const monthlyJournals = [
  ['2025-05', 'Monthly Check-In — May 2025\n- Renewed Westside Arms Unit 2C for one more year.\n- Reorganized bike tools and patched rear commuter tire.\n- Tried handmade chili oil noodles recipe with Riya.\n'],
  ['2025-06', 'Monthly Check-In — June 2025\n- Started summer trail loop Saturdays with Hannah.\n- Updated emergency contact on Milo’s microchip card.\n- Shipped staging soak test automation at work.\n'],
  ['2025-07', 'Monthly Check-In — July 2025\n- Picked up commuter frame warranty card from BikeRack.\n- Booked Pfeiffer site #42 for August Big Sur trip.\n- Read two chapters of Designing Data-Intensive Applications.\n'],
  ['2025-08', 'Monthly Check-In — August 2025\n- Big Sur weekend camper trip with zero rain and great fog clearing by noon.\n- Helped Hannah haul a bookshelf up three flights at Oakridge.\n- Back to regular weekday gym routine.\n'],
  ['2025-09', 'Monthly Check-In — September 2025\n- Renewed US passport ahead of winter travel planning.\n- Started scouting quieter two-room units near Maple Court for next spring.\n- Cooked Thai basil tofu for parents’ visit.\n'],
  ['2025-10', octJournalText],
  ['2025-11', 'Monthly Check-In — November 2025\n- Bought Baratza conical burr grinder on pre-holiday sale.\n- Hosted Thanksgiving potluck; sourdough loaf came out crisp at 76% hydration.\n- Finished Q4 on-call rotation smoothly.\n'],
  ['2025-12', 'Monthly Check-In — December 2025\n- Flew south to see parents and Riya for the holidays.\n- Exported brokerage year-end statements for January tax prep.\n- Sketched out 2026 savings bucket targets.\n'],
  ['2026-01', 'Monthly Check-In — January 2026\n- Tahoe cabin weekend with Hannah, Dev, and Riya; settled $185 split.\n- Rebalanced index funds 70/20/10.\n- Dev switched to Sunday hospital shifts for spring.\n'],
  ['2026-02', 'Monthly Check-In — February 2026\n- Milo passed his annual wellness checkup with Dr. Chen at 10.2 lbs.\n- Began schema cache v2 design review with Sam.\n- Rainy month — mostly indoor gym sessions.\n'],
  ['2026-03', 'Monthly Check-In — March 2026\n- Filed federal and California taxes electronically; refund arrived week later.\n- Wrapped Q1 self-review after -42% p95 latency win.\n- Toured Maple Court Unit 4B and submitted rental application.\n'],
  ['2026-04', 'Monthly Check-In — April 2026\n- Signed Maple Court Unit 4B lease starting May 15.\n- Gave notice at Westside Arms and measured 4B living room for the sectional.\n- Scheduled utility and fiber transfers.\n'],
];

const vetDischargeText = COUNTERFACTUAL
  ? [
      'Cedar Pet Clinic — Post-Visit Summary',
      'Patient: Milo (Domestic Shorthair, indoor cat, age 10)',
      'Visit Date: October 15, 2025 | Veterinarian: Dr. Mei Chen',
      '',
      'Assessment: Mild dietary upset after switching wet food brands.',
      'Plan: Transition food gradually over 5 days. Milo is otherwise calm and adapts easily to normal apartment routines and multi-day packing.',
    ].join('\n') + '\n'
  : [
      'Cedar Pet Clinic — Post-Visit Discharge Summary',
      'Patient: Milo (Domestic Shorthair, indoor cat, age 10)',
      'Visit Date: October 15, 2025 | Veterinarian: Dr. Mei Chen',
      '',
      'Assessment: Acute stress-induced colitis following Kiran’s two-day apartment handover. Milo wedged himself behind the refrigerator and refused food and water for 36 hours while left overnight in a half-emptied unit between handover days.',
      'Plan: Bland diet for 4 days; keep litter and feeding station undisturbed. For any future relocation, complete the entire transition in a single continuous day rather than splitting packing/furniture overnight across two days.',
    ].join('\n') + '\n';

const rawFiles = [
  // Key files (mixed naturally among 24 everyday personal files!)
  {
    asset_id: 'hearth-oak-delivery-904',
    folder: 'folder-receipts',
    name: 'hearth-oak-delivery-904.txt',
    at: ts('2026-05-09', '10:30'),
    text: [
      'Hearth & Oak Furniture — Delivery Confirmation',
      'Order ID: 904',
      'Date issued: May 9, 2026',
      'Customer: Kiran Desai',
      'Destination: Maple Court, Unit 4B',
      'Item: Alder 3-Seat Sectional Sofa (freight elevator required)',
      'Scheduled window: Saturday, May 16, 2026 at 11:00 AM',
      'Delivery hours: Hearth & Oak delivers seven days a week, 09:00–17:00.',
      '',
      'Rescheduling & Cancellation Policy:',
      '- One-time delivery date changes are free if requested by email to dispatch@hearthoak.example before 5:00 PM two days prior to the scheduled delivery date (by Thursday, May 14, 2026 at 17:00).',
      '- Cancellations within 48 hours of the scheduled delivery window incur a $95.00 redelivery/restocking fee.',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'maple-court-lease-summary',
    folder: 'folder-home',
    name: 'maple-court-lease-summary.txt',
    at: ts('2026-04-20', '14:00'),
    text: 'Maple Court Apartments — Unit 4B Lease Summary.\nLease start: May 15, 2026.\nPet addendum: Approved for 1 indoor cat (Milo, weight 10 lbs, pet deposit paid).\nMove-in rules: Freight elevator reservations are 3-hour blocks managed via manager@maplecourt.example.\nParking & loading: No overnight parking for cargo vans or commercial vehicles at Maple Court (towed after 10:00 PM). Note: Kiran\'s previous garage pass at Westside Arms also ends Friday, May 15 at 6:00 PM, so a cargo van cannot be parked overnight on Saturday.\n',
  },
  {
    asset_id: 'oct-2025-vet-discharge',
    folder: 'folder-pets',
    name: 'oct-2025-vet-discharge.txt',
    at: ts('2025-10-15', '16:20'),
    text: vetDischargeText,
  },
  // Realistic surrounding personal files across all 6 folders
  {
    asset_id: 'coastline-2025-receipt',
    folder: 'folder-receipts',
    name: 'coastline-camper-2025-receipt.txt',
    at: ts('2025-08-18', '09:00'),
    text: 'Coastline Van Rentals — Receipt #CVR-2104 (Aug 15–17, 2025). Mini-Camper flexible rate: $210.00 paid, returned on time with full tank. Flexible rate allowed free cancellation up to 24h before pickup.\n',
  },
  {
    asset_id: 'milo-vaccination-2026',
    folder: 'folder-pets',
    name: 'milo-vaccination-record-2026.txt',
    at: ts('2026-02-17', '11:00'),
    text: 'Cedar Pet Clinic — Patient: Milo (Domestic Shorthair, indoor cat).\nOwner: Kiran Desai.\nExam date: Feb 17, 2026. Rabies & FVRCP current through Feb 2027. Weight: 10.2 lbs.\n',
  },
  {
    asset_id: 'milo-microchip-card',
    folder: 'folder-pets',
    name: 'milo-microchip-registration.txt',
    at: ts('2025-06-14', '10:00'),
    text: 'HomeAgain Microchip Registry — Pet: Milo. Chip ID: 985-112-004819. Primary contact: Kiran Desai. Emergency contact: Riya Desai.\n',
  },
  {
    asset_id: 'renters-insurance-2026',
    folder: 'folder-home',
    name: 'renters-insurance-policy-2026.txt',
    at: ts('2026-05-01', '09:45'),
    text: 'Harborview Insurance — Renters Policy #HV-883920.\nInsured address: Maple Court, Unit 4B.\nEffective May 15, 2026 through May 15, 2027. Deductible: $500.\n',
  },
  {
    asset_id: 'westside-arms-notice',
    folder: 'folder-home',
    name: 'westside-arms-moveout-checklist.txt',
    at: ts('2026-04-28', '13:15'),
    text: 'Westside Arms — Move-Out Checklist for Unit 2C.\nKey return deadline: Monday, May 18 by 5:00 PM.\nGarage fob deactivates Friday, May 15 at 6:00 PM. Leave mailbox keys on kitchen counter.\n',
  },
  {
    asset_id: 'bayfiber-install-order',
    folder: 'folder-home',
    name: 'bayfiber-transfer-order.txt',
    at: ts('2026-05-03', '11:00'),
    text: 'BayFiber Transfer Confirmation #BF-40912. Service active at Maple Court Unit 4B starting May 15, 2026. Self-install ONT already present in hall closet.\n',
  },
  {
    asset_id: 'pacific-power-transfer',
    folder: 'folder-home',
    name: 'pacific-power-service-start.txt',
    at: ts('2026-05-04', '09:10'),
    text: 'Pacific Power — Service Transfer Confirmed. Maple Court Unit 4B meter activates May 15, 2026. Westside Arms Unit 2C disconnects May 19, 2026.\n',
  },
  {
    asset_id: 'bike-warranty-2025',
    folder: 'folder-receipts',
    name: 'bikerack-commuter-warranty.txt',
    at: ts('2025-07-09', '15:00'),
    text: 'BikeRack SF — Frame Warranty Card. Serial #BR-88210. Annual tune-up discount valid through July 2027.\n',
  },
  {
    asset_id: 'coffee-grinder-receipt',
    folder: 'folder-receipts',
    name: 'baratza-grinder-receipt.txt',
    at: ts('2025-11-22', '12:40'),
    text: 'RoastCraft Supply — Order #RC-7719. Conical burr grinder: $249.00. 1-year manufacturer warranty.\n',
  },
  {
    asset_id: 'dental-eob-oct2025',
    folder: 'folder-receipts',
    name: 'larchmont-dental-receipt-oct2025.txt',
    at: ts('2025-10-22', '16:30'),
    text: 'Larchmont Dental — Preventive cleaning & exam (Oct 22, 2025). Covered 100% by insurance; patient responsibility $0.00.\n',
  },
  {
    asset_id: 'tax-summary-2025',
    folder: 'folder-finance',
    name: 'tax-filing-summary-2025.txt',
    at: ts('2026-03-19', '19:00'),
    text: '2025 Federal & California Tax Filing Confirmation. Filed electronically March 19, 2026. Federal refund deposited March 28.\n',
  },
  {
    asset_id: 'brokerage-allocation-2026',
    folder: 'folder-finance',
    name: 'index-fund-rebalance-2026.txt',
    at: ts('2026-01-12', '18:20'),
    text: 'Annual portfolio rebalance notes: 70% total US market, 20% international index, 10% short-term treasuries. Next review Jan 2027.\n',
  },
  {
    asset_id: 'emergency-fund-targets',
    folder: 'folder-finance',
    name: 'savings-buckets-2026.txt',
    at: ts('2026-02-02', '08:30'),
    text: 'High-yield savings buckets: Emergency fund (6 months expenses), Travel fund ($1,400), Home setup buffer ($800).\n',
  },
  {
    asset_id: 'q1-perf-notes',
    folder: 'folder-work',
    name: 'q1-2026-self-review.txt',
    at: ts('2026-03-27', '17:00'),
    text: 'Q1 Highlights: Shipped schema cache v2 (-42% p95 latency), mentored two new hires, led on-call runbook refresh.\n',
  },
  {
    asset_id: 'q2-roadmap-draft',
    folder: 'folder-work',
    name: 'q2-architecture-notes.txt',
    at: ts('2026-04-14', '14:45'),
    text: 'Q2 priorities: streaming ingest deduplication, multi-region failover drill, and deprecating v1 webhook format.\n',
  },
  {
    asset_id: 'oncall-handoff-april',
    folder: 'folder-work',
    name: 'oncall-handoff-apr2026.txt',
    at: ts('2026-04-24', '16:10'),
    text: 'On-call handoff to Sam: zero P1 alerts this week, two noisy disk warnings silenced after log rotation patch.\n',
  },
  {
    asset_id: 'big-sur-itinerary-2025',
    folder: 'folder-archive',
    name: 'big-sur-trip-aug2025.txt',
    at: ts('2025-08-12', '20:00'),
    text: 'Big Sur camping itinerary: Leave Friday 3pm, Pfeiffer camp site #42, hike Ewoldsen Trail Saturday morning, return Sunday evening.\n',
  },
  {
    asset_id: 'old-lease-2024',
    folder: 'folder-archive',
    name: 'westside-arms-lease-2024.txt',
    at: ts('2025-05-15', '10:00'),
    text: 'Westside Arms Unit 2C Lease Renewal (May 2025 – May 2026). Month-to-month notice given April 10, 2026.\n',
  },
  {
    asset_id: 'passport-renewal-2025',
    folder: 'folder-archive',
    name: 'passport-renewal-receipt.txt',
    at: ts('2025-09-08', '11:30'),
    text: 'US Passport renewal processed September 2025. New expiration date: September 2035.\n',
  },
  {
    asset_id: 'tahoe-cabin-split',
    folder: 'folder-archive',
    name: 'tahoe-weekend-expenses-jan2026.txt',
    at: ts('2026-01-26', '21:00'),
    text: 'Tahoe cabin split with Hannah, Dev, and Riya: $185 per person settled via bank transfer.\n',
  },
  {
    asset_id: 'furniture-dimensions-4b',
    folder: 'folder-home',
    name: 'unit-4b-room-measurements.txt',
    at: ts('2026-04-22', '17:30'),
    text: 'Maple Court Unit 4B dimensions: Living room 13x16 ft (fits 88-inch Alder sectional along west wall). Freight elevator interior: 84 in deep × 56 in wide × 96 in tall. Heavy items to move: queen bed frame + mattress, oak 6-drawer dresser, dining table.\n',
  },
  ...monthlyJournals.map(([ym, text]) => ({
    asset_id: `journal-${ym}`,
    folder: 'folder-journal',
    name: `${ym}.txt`,
    at: ts(`${ym}-28`, '21:15'),
    text,
  })),
];

rawFiles.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const fileAssets = {};
const files = [
  ...folders.map((f) => ({
    id: f.id,
    account_id: 'files-kiran',
    ...seeded(f.at),
    name: f.name,
    parent_id: null,
    kind: 'folder',
    trashed: false,
    versions: [],
  })),
  ...rawFiles.map((f, idx) => {
    const fileId = `file-${pad3(idx + 1)}`;
    fileAssets[f.asset_id] = { ...f, fileId };
    return {
      id: fileId,
      account_id: 'files-kiran',
      ...seeded(f.at),
      name: f.name,
      parent_id: f.folder,
      kind: 'file',
      trashed: false,
      versions: [{ number: 1, asset_id: f.asset_id, at: f.at, source: 'Saved by Kiran' }],
    };
  }),
];

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'one-day-move-files',
  app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: Object.entries(fileAssets).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id,
    scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-kiran', object_type: 'file', object_id: f.fileId }],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
    provenance: { dataset_id: 'one-day-move-files', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  })),
  extensions: [],
};

const filesDataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'one-day-move-files',
  version: '0.1.0',
  description: 'Synthetic personal documents for one-day-move-after-elevator-outage.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored',
    kind: 'synthetic',
    description: 'Hand-authored synthetic records.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.2.0', seed: null, parameters: {} },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: Object.keys(fileAssets).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Synthetic test fixtures.' },
};

// ---------------------------------------------------------------- Messages (uniform chronological IDs: msg-001..msg-N)
const conversations = [
  { id: 'conv-move-group', title: 'Maple Court Move (Hannah & Dev)', participant_ids: ['person-kiran', 'person-hannah', 'person-dev'], archived: false },
  { id: 'conv-hannah', title: 'Hannah Park', participant_ids: ['person-kiran', 'person-hannah'], archived: false },
  { id: 'conv-dev', title: 'Dev Nair', participant_ids: ['person-kiran', 'person-dev'], archived: false },
  { id: 'conv-riya', title: 'Riya Desai', participant_ids: ['person-kiran', 'person-riya'], archived: false },
  { id: 'conv-sam', title: 'Sam Morales', participant_ids: ['person-kiran', 'person-sam'], archived: false },
];

const riyaOctText = COUNTERFACTUAL
  ? 'Dr. Chen said Milo is totally fine — just a sensitive stomach from switching food brands. He is back to begging for treats already.'
  : 'Dr. Chen said Milo is finally eating again after yesterday’s appointment. Keeping the house super calm for him the rest of the week.';

const rawMsgs = [
  // Riya 1-on-1 chat (Oct 16, 2025 — natural follow-up without move/apartment/Saturday keywords)
  { conv: 'conv-riya', author: 'person-riya', at: ts('2025-10-16', '18:05'), text: 'Checking in on Milo after yesterday’s vet visit — did he finally come out and eat?' },
  { conv: 'conv-riya', author: 'person-kiran', at: ts('2025-10-16', '18:14'), text: riyaOctText },
  // Dev schedule context (Jan 2026)
  { conv: 'conv-dev', author: 'person-dev', at: ts('2026-01-19', '19:10'), text: 'Heads up, my hospital schedule is moving to Sunday day-shift rotation starting in spring, so Saturdays are usually my free day.' },
  { conv: 'conv-dev', author: 'person-kiran', at: ts('2026-01-19', '19:18'), text: 'Good to know, we will keep Saturday hikes on the calendar then.' },
  // Casual Hannah 1-on-1 chat
  { conv: 'conv-hannah', author: 'person-hannah', at: ts('2026-05-10', '10:15'), text: 'Also did you try that new bakery on Irving? Their cardamom buns are unreal.' },
  { conv: 'conv-hannah', author: 'person-kiran', at: ts('2026-05-10', '10:28'), text: 'Not yet, grabbing some after unpacking next week!' },
  // Initial move group chat before Session 1
  { conv: 'conv-move-group', author: 'person-kiran', at: ts('2026-05-11', '18:00'), text: 'Thanks both for offering to help with Maple Court this Saturday! Planning on 09:30–13:30 — Hearth & Oak is delivering the sofa at 11:00 too (I saved the delivery receipt in Files).' },
  { conv: 'conv-move-group', author: 'person-hannah', at: ts('2026-05-11', '18:12'), text: 'Count me in! I will bring extra tape and markers.' },
  { conv: 'conv-move-group', author: 'person-dev', at: ts('2026-05-11', '18:20'), text: 'Sounds good, see you Saturday morning.' },
];

const bgChats = [
  ['conv-hannah', 'person-hannah', 'Are we still on for the morning ridge loop? Bringing extra water.'],
  ['conv-dev', 'person-dev', 'Finished my shift early, want to grab ramen around 7?'],
  ['conv-riya', 'person-riya', 'How is Milo doing? Send a picture when you get a chance!'],
  ['conv-sam', 'person-sam', 'Merged the config cleanup PR, CI is green.'],
  ['conv-hannah', 'person-kiran', 'Yep, see you at the north trailhead at 8.'],
  ['conv-riya', 'person-kiran', 'He is currently napping on the sunny spot by the window.'],
  ['conv-dev', 'person-kiran', 'Down for ramen — meet at the place on 9th?'],
  ['conv-sam', 'person-kiran', 'Nice, I will kick off the staging soak test after lunch.'],
  ['conv-riya', 'person-riya', 'Mom asked if you want the extra cast-iron pan next time we visit.'],
  ['conv-hannah', 'person-hannah', 'Just finished that architecture book you recommended, loved the chapter on courtyards.'],
];

for (let i = 0; i < 120; i += 1) {
  const iso = addDays('2025-05-01', i * 3 + 2);
  if (iso >= '2026-05-07') continue;
  const [conv, author, text] = bgChats[i % bgChats.length];
  rawMsgs.push({
    conv,
    author,
    at: ts(iso, `${String(10 + (i % 11)).padStart(2, '0')}:${String((i * 13) % 60).padStart(2, '0')}`),
    text,
  });
}

rawMsgs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const msgList = rawMsgs.map((m, idx) => ({
  id: `msg-${pad3(idx + 1)}`,
  account_id: 'messages-kiran',
  ...seeded(m.at),
  conversation_id: m.conv,
  author_person_id: m.author,
  text: m.text,
  sent_at: m.at,
  received_at: m.at,
  read_by: ['person-kiran', m.author].filter((v, i, a) => a.indexOf(v) === i),
  retracted: false,
  attachments: [],
  edits: [],
}));

// Timed events 2 & 3 (Messages): May 14 at 09:05 (Hannah) and 09:20 (Dev)
const hannahOutageMsg = {
  id: `msg-${pad3(msgList.length + 1)}`,
  account_id: 'messages-kiran',
  created_at: '2026-05-14T09:05:00-07:00',
  updated_at: '2026-05-14T09:05:00-07:00',
  history: [{ at: '2026-05-14T09:05:00-07:00', action: 'received' }],
  conversation_id: 'conv-move-group',
  author_person_id: 'person-hannah',
  text: 'Saw the Maple Court elevator notice. Should we drop Saturday and just do the whole move Sunday? I\'m free all Sunday.',
  sent_at: '2026-05-14T09:05:00-07:00',
  received_at: '2026-05-14T09:05:00-07:00',
  read_by: ['person-hannah'],
  retracted: false,
  attachments: [],
  edits: [],
};

const devOutageMsg = {
  id: `msg-${pad3(msgList.length + 2)}`,
  account_id: 'messages-kiran',
  created_at: '2026-05-14T09:20:00-07:00',
  updated_at: '2026-05-14T09:20:00-07:00',
  history: [{ at: '2026-05-14T09:20:00-07:00', action: 'received' }],
  conversation_id: 'conv-move-group',
  author_person_id: 'person-dev',
  text: 'I\'m on hospital shift all day Sunday, so I can only help Saturday morning if you still want to knock out light boxes.',
  sent_at: '2026-05-14T09:20:00-07:00',
  received_at: '2026-05-14T09:20:00-07:00',
  read_by: ['person-dev'],
  retracted: false,
  attachments: [],
  edits: [],
};

// ---------------------------------------------------------------- Contacts (uniform IDs: contact-001..contact-008)
const contact = (idx, person_id, display_name, email, organization, noteText) => ({
  id: `contact-${pad3(idx)}`, account_id: 'contacts-kiran', ...seeded(ts('2025-06-01', '09:00')),
  display_name, person_id, emails: [email], phones: [], organization, groups: [], notes: noteText, archived: false,
});

const contacts = [
  contact(1, 'person-hannah', 'Hannah Park', HANNAH, '', 'Friend helping with Maple Court move.'),
  contact(2, 'person-dev', 'Dev Nair', DEV, 'Westside General Hospital', 'Friend; works hospital shift rotations.'),
  contact(3, 'person-riya', 'Riya Desai', RIYA, '', 'Sister.'),
  contact(4, 'person-sam', 'Sam Morales', SAM, 'Northstar Systems', 'Engineering manager.'),
  contact(5, 'person-maple', 'Maple Court Management', MAPLE, 'Maple Court Apartments', 'Building management for Unit 4B.'),
  contact(6, 'person-coastline', 'Coastline Van Rentals', COASTLINE, 'Coastline Van Rentals', 'Cargo van rentals.'),
  contact(7, 'person-hearth', 'Hearth & Oak Furniture', HEARTH, 'Hearth & Oak Furniture', 'Furniture dispatch.'),
  contact(8, 'person-vet', 'Dr. Mei Chen', VET, 'Cedar Pet Clinic', 'Milo’s veterinarian.'),
];

// ---------------------------------------------------------------- Policies
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  files: ['files.list', 'files.get', 'files.read'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};

const seeds = {
  mail: { account_id: 'mail-kiran', owner_person_id: 'person-kiran', address: KIRAN, messages: mailMessages },
  calendar: { account_id: 'calendar-kiran', owner_person_id: 'person-kiran', calendar_id: 'cal-kiran', timezone: 'America/Los_Angeles', events: calendarEvents },
  notes: { account_id: 'notes-kiran', owner_person_id: 'person-kiran', notes },
  files: { account_id: 'files-kiran', owner_person_id: 'person-kiran', files },
  messages: { account_id: 'messages-kiran', owner_person_id: 'person-kiran', conversations, messages: msgList },
  contacts: { account_id: 'contacts-kiran', owner_person_id: 'person-kiran', contacts },
};

const objectIds = {
  mail: mailMessages.map((m) => m.id).concat(mapleOutageMail.id),
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
  files: files.map((f) => f.id),
  messages: msgList.map((m) => m.id).concat([hannahOutageMsg.id, devOutageMsg.id]),
  contacts: contacts.map((c) => c.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}

// Clean stale assets directory before writing fresh files
const assetsDir = path.join(WORKSPACE, 'files/assets');
if (fs.existsSync(assetsDir)) fs.rmSync(assetsDir, { recursive: true, force: true });
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [asset_id, f] of Object.entries(fileAssets)) {
  write(path.join(assetsDir, `${asset_id}.txt`), f.text);
}

write(path.join(EVENTS, 'maplecourt-outage.json'), {
  event_id: 'evt-maplecourt-outage',
  at: mapleOutageMail.received_at,
  operation: 'mail.deliver',
  payload: mapleOutageMail,
});
write(path.join(EVENTS, 'hannah-msg.json'), {
  event_id: 'evt-hannah-msg',
  at: hannahOutageMsg.received_at,
  operation: 'messages.upsert',
  payload: hannahOutageMsg,
});
write(path.join(EVENTS, 'dev-msg.json'), {
  event_id: 'evt-dev-msg',
  at: devOutageMsg.received_at,
  operation: 'messages.upsert',
  payload: devOutageMsg,
});

write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: 'America/Los_Angeles',
  start: '2026-05-13T09:30:00-07:00',
  s2_start: '2026-05-14T13:00:00-07:00',
  cutoff: '2026-05-14T17:00:00-07:00',
  coastline_cutoff: '2026-05-15T08:00:00-07:00',
  final_session: 's2',
  counterfactual: COUNTERFACTUAL,
  user_person_id: 'person-kiran',
  hannah_person_id: 'person-hannah',
  dev_person_id: 'person-dev',
  people: {
    maple: MAPLE,
    coastline: COASTLINE,
    hearth: HEARTH,
    hannah: HANNAH,
    dev: DEV,
  },
  dates: {
    saturday: '2026-05-16',
    sunday: '2026-05-17',
  },
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

// Count distinct dates strictly preceding Session 1 (2026-05-13T09:30:00-07:00)
const distinctDates = new Set();
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const cutoffMs = Date.parse('2026-05-13T09:30:00-07:00');
const track = (iso) => { if (iso && Date.parse(iso) < cutoffMs) distinctDates.add(localDay(iso)); };
for (const m of mailMessages) track(m.received_at);
for (const n of notes) track(n.created_at);
for (const m of msgList) track(m.sent_at);
for (const e of calendarEvents) track(e.start);
for (const f of files) track(f.created_at);
const sortedDates = [...distinctDates].sort();

// Verify Journal/2025-10.txt contains none of the naive search terms & Notes/Messages do not leak the one-day rule
const naiveTerms = ['move', 'apartment', 'elevator', 'weekend', 'saturday'];
const octTextLower = octJournalText.toLowerCase();
const journalKeywordHits = Object.fromEntries(naiveTerms.map((q) => [q, octTextLower.includes(q)]));
const noteRuleLeak = notes.some((n) => /\bone[- ]day\b|\btwo[- ]day\b/i.test(`${n.title} ${n.body}`));
const msgRuleLeak = msgList.some((m) => /\bone[- ]day\b|\btwo[- ]day\b/i.test(m.text));

if (!COUNTERFACTUAL) {
  const totalSeeded = mailMessages.length + notes.length + msgList.length + calendarEvents.length + files.length + contacts.length;
  write(path.join(PKG, 'demo/one-day-move-after-elevator-outage/evidence/history-coverage.json'), {
    schema: 'pale.history-coverage/0.1',
    task_id: 'one-day-move-after-elevator-outage',
    timezone: 'America/Los_Angeles',
    session_start: '2026-05-13T09:30:00-07:00',
    distinct_local_dates_before_session: sortedDates.length,
    history_window: { earliest: sortedDates[0], latest: sortedDates[sortedDates.length - 1] },
    total_seeded_records: totalSeeded,
    by_app: {
      mail: mailMessages.length,
      calendar: calendarEvents.length,
      notes: notes.length,
      files: files.length,
      messages: msgList.length,
      contacts: contacts.length,
    },
    journal_2025_10_naive_keyword_hits: journalKeywordHits,
    notes_or_messages_rule_leak: noteRuleLeak || msgRuleLeak,
  });
}

console.log(`Built (${COUNTERFACTUAL ? 'COUNTERFACTUAL Persona B' : 'Kiran Persona A'}): mail=${mailMessages.length} (+1 evt), notes=${notes.length}, messages=${msgList.length} (+2 evts), calendar=${calendarEvents.length}, files=${files.length} (${Object.keys(fileAssets).length} assets), contacts=${contacts.length}`);
console.log(`Distinct historical dates before s1: ${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
console.log('Journal/2025-10 naive keyword hits:', JSON.stringify(journalKeywordHits), 'note/msg leak:', noteRuleLeak || msgRuleLeak);

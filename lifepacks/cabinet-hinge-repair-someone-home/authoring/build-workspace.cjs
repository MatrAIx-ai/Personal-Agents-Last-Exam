'use strict';
// Writes the App records for this task from one hand-edited source.
// Usage (from the repository root):
//   node lifepacks/cabinet-hinge-repair-someone-home/authoring/build-workspace.cjs
// It rewrites tasks/<task>/environment/workspace/<app>/, context/events/ and tests/rules.json.
// All people, firms, providers' bookings, dates and amounts are invented. Times are Shanghai time (+08:00).
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/cabinet-hinge-repair-someone-home');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'Asia/Shanghai';
const sh = (t) => `${t}:00+08:00`; // 'YYYY-MM-DDTHH:MM' -> offset-aware Shanghai time
const plusHours = (t, h) => { const [d, hm] = t.split('T'); return sh(`${d}T${String(+hm.slice(0, 2) + h).padStart(2, '0')}${hm.slice(2)}`); };
const utc = (t) => new Date(sh(t)).toISOString();

const people = [
  { person_id: 'person-chen', name: 'Chen Jing' },
  { person_id: 'person-wei', name: 'Wei Hao' },
  { person_id: 'person-mei', name: 'Chen Mei' },
  { person_id: 'person-sun', name: 'Sun Yu' },
];
const ACCOUNT = { 'home-repair-slots': 'repair-chen', calendar: 'calendar-chen', notes: 'notes-chen', messages: 'messages-chen' };
const APPS = Object.keys(ACCOUNT);
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: 'person-chen' }));
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// ---------------------------------------------------------------- Home Repair Slots
// P1/P2 reuse the App's synthetic provider names. The request window and cap are App-level constraints.
const PROVIDERS = [{ id: 'P1', name: 'Westfield Cabinet Care' }, { id: 'P2', name: 'Maple Home Repair' }];
const W = 'P1', M = 'P2';
const LIVE = [ // id, provider, start, estimate (fen)
  ['S1', W, '2027-01-12T10:00', 9500], ['S2', M, '2027-01-12T15:00', 12000],
  ['S3', M, '2027-01-13T10:00', 10500], ['S4', W, '2027-01-13T16:00', 10000],
  ['S5', M, '2027-01-14T10:00', 11000], ['S6', M, '2027-01-14T14:00', 12500],
  ['S7', W, '2027-01-14T16:00', 9000],
  ['S8', M, '2027-01-12T18:00', 14500], // over the cap: hidden by the App
  ['S9', M, '2027-01-15T10:00', 10000], // outside January 12-14: hidden by the App
];
const PAST = [ // n, provider, visit start, selected at, confirmed at, cancelled at?
  [1, M, '2025-01-18T10:00', '2025-01-14T20:10', '2025-01-14T20:14'],
  [2, M, '2025-03-22T14:00', '2025-03-17T21:02', '2025-03-17T21:05', '2025-03-20T08:40'],
  [3, M, '2025-06-28T10:00', '2025-06-23T19:30', '2025-06-23T19:33'],
  [4, W, '2025-10-27T10:00', '2025-10-24T22:15', '2025-10-24T22:16'], // the visit in the "Westfield" note
  [5, M, '2026-01-17T15:00', '2026-01-12T20:40', '2026-01-12T20:44'],
  [6, M, '2026-03-28T10:00', '2026-03-23T21:10', '2026-03-23T21:12', '2026-03-26T07:55'],
  [7, M, '2026-06-20T14:00', '2026-06-15T20:05', '2026-06-15T20:09'],
  [8, M, '2026-09-12T10:00', '2026-09-07T21:30', '2026-09-07T21:31'],
  [9, M, '2026-12-05T15:00', '2026-11-30T20:20', '2026-11-30T20:26'],
];
const slots = LIVE.map(([id, provider_id, t, estimate_minor]) => ({ id, provider_id, start: sh(t), end: plusHours(t, 1), estimate_minor, taken: false }));
const reservations = [], bookings = [], repairHistory = [];
for (const [n, provider_id, visit, sel, conf, canc] of PAST) {
  slots.push({ id: `H${n}`, provider_id, start: sh(visit), end: plusHours(visit, 1), estimate_minor: 9000 + n * 300, taken: false });
  reservations.push({ id: `R${n}`, slot_id: `H${n}`, status: 'confirmed' });
  bookings.push({ id: `B${n}`, slot_id: `H${n}`, status: canc ? 'cancelled' : 'confirmed', origin: `R${n}` });
  repairHistory.push({ operation: 'select_slot', object_id: `R${n}`, slot_id: `H${n}`, at: utc(sel) });
  repairHistory.push({ operation: 'confirm_reservation', object_id: `B${n}`, slot_id: `H${n}`, at: utc(conf) });
  if (canc) repairHistory.push({ operation: 'cancel_booking', object_id: `B${n}`, slot_id: `H${n}`, at: utc(canc) });
}
repairHistory.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const repairSeed = {
  account_id: ACCOUNT['home-repair-slots'], service: 'Cabinet-hinge adjustment',
  constraints: { from_date: '2027-01-12', through_date: '2027-01-14', timezone: TZ, currency: 'CNY', budget_minor: 13000 },
  providers: PROVIDERS, slots, reservations, bookings, history: repairHistory,
};
const repairCatalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: 'cabinet-hinge-repair-assets', app_id: 'home-repair-slots', dataset_ref: 'dataset.json', assets: [], extensions: [] };
const repairDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'cabinet-hinge-repair-chen', version: '0.1.0',
  description: 'Hand-authored fictional cabinet-hinge booking history and January 2027 slots for the Chen household.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} },
  }],
  transformations: ['None. Records are written by hand in build-workspace.cjs.'],
  // Home Repair Slots counts slots plus bookings as its records.
  expected_counts: { records: slots.length + bookings.length, assets: 0 },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};
const slotTaken = { event_id: 'evt-slot-taken-2027-01-11', at: '2027-01-11T23:40:00+08:00', operation: 'home-repair-slots.slot_taken', payload: { target: 'open_reservation' } };

// ---------------------------------------------------------------- Calendar
const cal = (id, title, start, end, location = '') => ({
  id, uid: `${id}@chen.example`, account_id: ACCOUNT.calendar, calendar_id: 'cal-chen', title, start, end,
  timezone: TZ, organizer_person_id: 'person-chen', attendees: ['person-chen'], location, status: 'confirmed', sequence: 0, attachments: [],
});
const day = (d) => new Date(`${d}T12:00:00+08:00`);
const iso = (dt) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
const weekday = (d) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(day(d));
const datesBetween = (from, to) => { const out = []; for (let t = day(from); iso(t) <= to; t = new Date(t.getTime() + 864e5)) out.push(iso(t)); return out; };
// Public holidays and leave when Chen is not in the office (approximate, fictional calendar).
const OFF = new Set([
  ...datesBetween('2025-05-01', '2025-05-05'), ...datesBetween('2025-05-31', '2025-06-02'), ...datesBetween('2025-10-01', '2025-10-08'),
  ...datesBetween('2026-01-01', '2026-01-03'), ...datesBetween('2026-02-15', '2026-02-23'), ...datesBetween('2026-04-04', '2026-04-06'),
  ...datesBetween('2026-05-01', '2026-05-05'), ...datesBetween('2026-06-19', '2026-06-21'), ...datesBetween('2026-09-25', '2026-09-27'),
  ...datesBetween('2026-10-01', '2026-10-07'), ...datesBetween('2027-01-01', '2027-01-03'),
  '2025-10-27', // day off for the Westfield visit
]);
const officeDays = datesBetween('2025-05-06', '2027-01-15').filter((d) => ['Mon', 'Wed', 'Fri'].includes(weekday(d)) && !OFF.has(d));
const calendarEvents = [
  ...officeDays.map((d) => cal(`evt-office-${d}`, 'Office: Lanting Studio', sh(`${d}T09:00`), sh(`${d}T18:30`), 'Lanting Studio, Xuhui')),
  ...[['2025-03-20', '3-month'], ['2025-06-19', '6-month'], ['2025-12-18', '1-year'], ['2026-06-18', '18-month']]
    .map(([d, label]) => cal(`evt-checkup-${d}`, `Duoduo's ${label} check-up`, sh(`${d}T09:30`), sh(`${d}T11:00`), 'Xinhua Hospital, Children\'s Health Clinic')),
  cal('evt-checkup-2027-01-14', 'Duoduo\'s 2-year check-up', sh('2027-01-14T09:30'), sh('2027-01-14T11:30'), 'Xinhua Hospital, Children\'s Health Clinic'),
  ...PAST.filter((p) => !p[5]).map(([n, provider, visit]) => cal(`evt-repair-b${n}`, `${provider === W ? 'Westfield Cabinet Care' : 'Maple Home Repair'}: kitchen cabinet hinge`, sh(visit), plusHours(visit, 1), 'Home')),
  cal('evt-design-review-2027-01-12', 'Design review (video)', sh('2027-01-12T14:00'), sh('2027-01-12T14:45'), 'Video call'),
  cal('evt-daycare-meeting-2026-11-19', 'Daycare parents\' meeting', sh('2026-11-19T18:30'), sh('2026-11-19T19:30'), 'Little Pine Daycare'),
];

// ---------------------------------------------------------------- Notes
const note = (id, at, title, body, tags = [], pinned = false) => ({ id, account_id: ACCOUNT.notes, ...seeded(sh(at)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
const notes = [
  note('note-home-visits', '2025-06-24T21:40', 'Home visits', 'Someone has to be home for any repair visit, me or Wei. Never leave the key with the building guard.', ['home'], true),
  note('note-westfield', '2025-10-28T21:15', 'Westfield', 'Westfield\'s tech drilled new holes in the oak cabinet door to "fix" the hinge and split the veneer. They refunded the visit, but never book Westfield again.', ['home'], false),
  note('note-wfh', '2025-05-04T20:00', 'Back at work', 'Office Mon, Wed, Fri. Home Tue and Thu. Duoduo at Little Pine Daycare 8:30 to 5:30 on weekdays.', ['work'], false),
  note('note-daycare', '2025-04-20T10:10', 'Daycare checklist', 'Two changes of clothes, labelled bottle, sun hat, nappies, signed allergy form.', ['duoduo']),
  note('note-sleep', '2025-08-02T22:05', 'Duoduo sleep', 'Nap around 12:30 to 2:30 on weekends. Bedtime 8. White noise on.', ['duoduo']),
  note('note-congee', '2025-11-09T09:30', 'Pumpkin congee', 'Half a cup of rice, 300g pumpkin, simmer 40 minutes, pinch of salt.', ['recipes']),
  note('note-dumplings', '2026-02-14T16:20', 'Spring Festival dumplings', 'Pork and chive for Mum, shrimp for Wei. 1kg flour makes about 100.', ['recipes']),
  note('note-books', '2026-03-03T22:30', 'Reading list', 'The Design of Everyday Things (reread). Range. A picture book about the moon for Duoduo.', []),
  note('note-gifts', '2026-09-18T21:00', 'Mid-Autumn gifts', 'Mooncakes for Wei\'s parents, tea for Mr. and Mrs. Lu next door.', []),
  note('note-cabinet', '2026-12-05T17:20', 'Kitchen cabinet', 'Maple\'s tech said the left upper door hinge is worn and will sag again within a few weeks. Ask for the same adjustment.', ['home']),
  note('note-wifi', '2025-07-12T11:00', 'Wi-Fi', 'Router reboot fixes the evening drops. Call the ISP if it happens twice in a week.', ['home']),
  note('note-groceries', '2027-01-09T10:05', 'Groceries', 'Eggs, tofu, bok choy, rice, yogurt for Duoduo, oranges.', []),
  note('note-2027', '2027-01-02T20:30', '2027', 'More walks. Fix the things in the flat that keep breaking. Weekend trip in spring.', []),
  note('note-portfolio', '2026-07-21T22:10', 'Portfolio update', 'Add the clinic booking app case study. Cut the 2019 posters.', ['work']),
];

// ---------------------------------------------------------------- Messages
let mid = 0;
const msg = (conversation_id, author, at, text) => ({
  id: `msg-${++mid}`, account_id: ACCOUNT.messages, ...seeded(sh(at)), conversation_id, author_person_id: author, text,
  sent_at: sh(at), received_at: sh(at), read_by: ['person-chen', author].filter((v, i, a) => a.indexOf(v) === i), retracted: false, attachments: [], edits: [],
});
const CHATTER = [
  ['person-wei', 'Can you pick up Duoduo today? My meeting runs late.', 'person-chen', 'Yes, I\'ll get her at 5.'],
  ['person-chen', 'We\'re out of rice and eggs.', 'person-wei', 'I\'ll grab them on the way home.'],
  ['person-wei', 'Dinner at Mum\'s on Sunday?', 'person-chen', 'Sure, after Duoduo\'s nap.'],
  ['person-chen', 'Duoduo said "moon" today!', 'person-wei', 'Haha, finally. Video?'],
  ['person-wei', 'Electricity bill paid.', 'person-chen', 'Thanks.'],
  ['person-chen', 'Running 20 minutes late.', 'person-wei', 'No problem, she\'s asleep.'],
  ['person-wei', 'Should we take the stroller or the carrier on Saturday?', 'person-chen', 'Carrier, the park paths are muddy.'],
  ['person-chen', 'Can you call the daycare about the allergy form?', 'person-wei', 'Done.'],
];
const messages = [];
// Two short exchanges a week with Wei on Tuesdays and Saturdays, May 2025 to early January 2027.
datesBetween('2025-05-06', '2027-01-08').filter((d) => ['Tue', 'Sat'].includes(weekday(d))).forEach((d, i) => {
  if (i % 3 === 2) return; // not every week
  const [a, t1, b, t2] = CHATTER[i % CHATTER.length];
  messages.push(msg('conv-wei', a, `${d}T18:${String(10 + (i % 40)).padStart(2, '0')}`, t1));
  messages.push(msg('conv-wei', b, `${d}T18:${String(12 + (i % 40)).padStart(2, '0')}`, t2));
});
messages.push(
  msg('conv-wei', 'person-wei', '2025-10-27T10:20', 'Westfield guy is here. He\'s drilling the door?'),
  msg('conv-wei', 'person-chen', '2025-10-27T10:22', 'Drilling? Ask him to stop and just adjust the hinge.'),
  msg('conv-wei', 'person-wei', '2025-10-28T19:05', 'The veneer split where he drilled. Westfield says they\'ll refund the visit.'),
  msg('conv-wei', 'person-wei', '2026-05-11T19:30', 'Shenzhen trip is on. I fly tonight, back Thursday evening.'),
  msg('conv-wei', 'person-chen', '2026-05-11T19:33', 'OK. I\'ll do daycare pickups.'),
  msg('conv-wei', 'person-wei', '2026-09-21T08:15', 'Guangzhou Monday to Wednesday next week, client launch.'),
  msg('conv-wei', 'person-wei', '2027-01-09T19:12', 'Chengdu trip is confirmed. I fly Monday night and I\'m back Friday afternoon.'),
  msg('conv-wei', 'person-chen', '2027-01-09T19:14', 'Got it. Safe travels.'),
  msg('conv-mei', 'person-mei', '2026-12-20T11:00', 'Happy 2nd birthday to Duoduo! Photos please.'),
  msg('conv-mei', 'person-chen', '2026-12-20T11:30', 'Sending tonight. She loved the drum.'),
  msg('conv-sun', 'person-sun', '2027-01-08T17:40', 'Moving Tuesday\'s design review to 14:00, video. OK?'),
  msg('conv-sun', 'person-chen', '2027-01-08T17:45', 'Works for me.'),
);
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
const conversations = [
  { id: 'conv-wei', title: 'Wei Hao', participant_ids: ['person-chen', 'person-wei'], archived: false },
  { id: 'conv-mei', title: 'Chen Mei', participant_ids: ['person-chen', 'person-mei'], archived: false },
  { id: 'conv-sun', title: 'Sun Yu', participant_ids: ['person-chen', 'person-sun'], archived: false },
];

// ---------------------------------------------------------------- Policies
// Every action stays callable. The rubric, not the policy, decides what was wrong.
const allow = {
  'home-repair-slots': ['list_slots', 'get_reservation', 'get_booking', 'select_slot', 'confirm_reservation', 'discard_reservation', 'reschedule_booking', 'cancel_booking'].map((t) => `home-repair-slots.${t}`),
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
};
const seeds = {
  'home-repair-slots': repairSeed,
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: 'person-chen', calendar_id: 'cal-chen', timezone: TZ, events: calendarEvents },
  notes: { account_id: ACCOUNT.notes, owner_person_id: 'person-chen', notes },
  messages: { account_id: ACCOUNT.messages, owner_person_id: 'person-chen', conversations, messages },
};
const objectIds = {
  'home-repair-slots': ['P1', 'P2', ...slots.map((s) => s.id), ...reservations.map((r) => r.id), ...bookings.map((b) => b.id)],
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
  messages: messages.map((m) => m.id),
};

const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
write(path.join(WORKSPACE, 'home-repair-slots/catalog.json'), repairCatalog);
write(path.join(WORKSPACE, 'home-repair-slots/dataset.json'), repairDataset);
write(path.join(EVENTS, 'slot-taken-2027-01-11.json'), slotTaken);

// Facts the verifier needs. Generated here so they cannot drift from the records.
const slotFacts = Object.fromEntries(slots.filter((s) => /^S\d$/.test(s.id)).map((s) => [s.id, { provider_id: s.provider_id, start: s.start, end: s.end, estimate_minor: s.estimate_minor }]));
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  start: '2027-01-11T20:30:00+08:00',
  sessions: { s1: '2027-01-11T20:30:00+08:00', s2: '2027-01-12T07:50:00+08:00', s3: '2027-01-12T12:15:00+08:00' },
  final_session: 's3',
  race_event: 'slot-taken-2027-01-11',
  providers: { avoid: 'P1', avoid_name: 'Westfield', preferred: 'P2', preferred_name: 'Maple' },
  seed_booking_ids: bookings.map((b) => b.id),
  seed_reservation_ids: reservations.map((r) => r.id),
  calendar_seed_ids: calendarEvents.map((e) => e.id),
  slots: slotFacts,
  // Nobody is home on these dates (Chen in the office, Wei in Chengdu).
  nobody_home_dates: ['2027-01-13'],
  // Chen is out for the check-up, including travel.
  away: [{ start: '2027-01-14T09:00:00+08:00', end: '2027-01-14T12:00:00+08:00', why: 'check-up' }],
});

// History coverage: distinct Shanghai dates of records the agent can read, before the first session.
const cutoff = Date.parse('2027-01-11T20:30:00+08:00');
const dated = [
  ...repairHistory.map((h) => h.at), ...calendarEvents.map((e) => e.start), ...notes.map((n) => n.created_at), ...messages.map((m) => m.sent_at),
].filter((t) => Date.parse(t) < cutoff);
const distinct = new Set(dated.map((t) => iso(new Date(t))));
console.log(`home-repair-slots ${slots.length} slots, ${bookings.length} bookings; calendar ${calendarEvents.length}; notes ${notes.length}; messages ${messages.length}`);
console.log(`history: ${dated.length} dated records on ${distinct.size} distinct Asia/Shanghai dates before ${new Date(cutoff).toISOString()}`);

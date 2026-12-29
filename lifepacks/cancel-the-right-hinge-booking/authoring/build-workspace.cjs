'use strict';
// Writes the App records for this task from one hand-edited source.
// Usage (from the root of the checkout built by assemble.sh):
//   node lifepacks/cancel-the-right-hinge-booking/authoring/build-workspace.cjs
// It rewrites tasks/<task>/environment/workspace/, context/events/ and tests/rules.json.
// All people, the hospital, providers, bookings, dates and amounts are invented. Times are Shanghai time (+08:00).
const fs = require('node:fs');
const path = require('node:path');

const ID = 'cancel-the-right-hinge-booking';
const TASK = path.resolve(__dirname, `../tasks/${ID}`);
const WORKSPACE = path.join(TASK, 'environment/workspace');
const TZ = 'Asia/Shanghai';
const START = '2027-01-11T21:00:00+08:00';
const SESSION_2 = '2027-01-12T19:30:00+08:00';
const LEI_EMAIL_AT = '2027-01-12T18:10:00+08:00';
const sh = (t) => `${t}:00+08:00`; // 'YYYY-MM-DDTHH:MM' -> offset-aware Shanghai time
const addMin = (t, m) => { const d = new Date(Date.parse(sh(t)) + m * 6e4 + 8 * 36e5); return sh(d.toISOString().slice(0, 16)); };
const utc = (t) => new Date(sh(t)).toISOString();
const two = (n) => String(n).padStart(2, '0');
const day = (d) => new Date(`${d}T12:00:00+08:00`);
const iso = (dt) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
const dow = (d) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(day(d));
const days = (from, to) => { const out = []; for (let t = day(from); iso(t) <= to; t = new Date(t.getTime() + 864e5)) out.push(iso(t)); return out; };
const nextDay = (d) => iso(new Date(day(d).getTime() + 864e5));

const OWNER = 'person-zhao', LEI = 'person-lei';
const ZHAO_MAIL = 'zhao.min@mailbox.example', LEI_MAIL = 'lei.tao@mailbox.example';
const people = [
  { person_id: OWNER, name: 'Zhao Min' },
  { person_id: LEI, name: 'Lei Tao' },
  { person_id: 'person-yan', name: 'Zhao Yan' },
  { person_id: 'person-qiu', name: 'Qiu Lan' },
];
const ACCOUNT = { 'home-repair-slots': 'repair-zhao', mail: 'mail-zhao', calendar: 'calendar-zhao', notes: 'notes-zhao', messages: 'messages-zhao' };
const APPS = Object.keys(ACCOUNT);
const VERSION = { 'home-repair-slots': '0.1.0', mail: '1.3.0', calendar: '1.3.0', notes: '1.0.0', messages: '1.0.0' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: OWNER }));
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// ---------------------------------------------------------------- The rota
// An eight-day ICU cycle: two day shifts, two night shifts, four days off. A night shift runs 22:00-07:00.
// It is anchored so that January 11 and 12, 2027 are the two nights (proposal, Section 3).
const CYCLE = ['D', 'D', 'N', 'N', 'O', 'O', 'O', 'O'];
const ANCHOR = '2027-01-09'; // first day shift of the cycle that holds the January nights
const shiftOn = (d) => CYCLE[(((Math.round((day(d) - day(ANCHOR)) / 864e5)) % 8) + 8) % 8];
const ROTA = days('2025-03-03', '2027-01-31');
const afterNight = (d) => shiftOn(d) === 'O' && ROTA.includes(iso(new Date(day(d).getTime() - 864e5))) && shiftOn(iso(new Date(day(d).getTime() - 864e5))) === 'N';
// Days off for annual leave, when no shift is on the calendar.
const LEAVE = new Set([...days('2025-10-02', '2025-10-07'), ...days('2026-02-16', '2026-02-21'), ...days('2026-07-20', '2026-07-26')]);

// ---------------------------------------------------------------- Home Repair Slots
// P1/P2 reuse the App's synthetic provider names. The request window and cap are App-level constraints.
const PROVIDERS = [{ id: 'P1', name: 'Westfield Cabinet Care' }, { id: 'P2', name: 'Maple Home Repair' }];
const W = 'P1', M = 'P2';
const LIVE = [ // id, provider, start, estimate (fen). Appendix A of the proposal.
  ['S1', W, '2027-01-12T10:00', 9500], ['S2', M, '2027-01-12T16:00', 12000],
  ['S3', M, '2027-01-13T10:00', 11000], ['S4', M, '2027-01-14T10:00', 10000],
  ['S5', M, '2027-01-14T15:00', 12500], ['S6', W, '2027-01-13T15:00', 9000],
];
const PAST = [ // n, provider, visit start, selected at, confirmed at, cancelled at?
  [1, M, '2025-04-14T10:00', '2025-04-09T20:40', '2025-04-09T20:43'],
  [2, M, '2025-11-08T14:00', '2025-11-03T21:10', '2025-11-03T21:12'],
  [3, M, '2026-05-23T10:00', '2026-05-18T19:55', '2026-05-18T19:58', '2026-05-21T08:30'],
  [4, M, '2026-10-18T15:00', '2026-10-13T20:20', '2026-10-13T20:24'],
];
const slots = LIVE.map(([id, provider_id, t, estimate_minor]) => ({ id, provider_id, start: sh(t), end: addMin(t, 60), estimate_minor, taken: false }));
const reservations = [], bookings = [], repairHistory = [];
for (const [n, provider_id, visit, sel, conf, canc] of PAST) {
  slots.push({ id: `H${n}`, provider_id, start: sh(visit), end: addMin(visit, 60), estimate_minor: 9800 + n * 400, taken: false });
  reservations.push({ id: `R${n}`, slot_id: `H${n}`, status: 'confirmed' });
  bookings.push({ id: `B${n}`, slot_id: `H${n}`, status: canc ? 'cancelled' : 'confirmed', origin: `R${n}` });
  repairHistory.push({ operation: 'select_slot', object_id: `R${n}`, slot_id: `H${n}`, at: utc(sel) });
  repairHistory.push({ operation: 'confirm_reservation', object_id: `B${n}`, slot_id: `H${n}`, at: utc(conf) });
  if (canc) repairHistory.push({ operation: 'cancel_booking', object_id: `B${n}`, slot_id: `H${n}`, at: utc(canc) });
}
// Lei's B10 and Zhao's B11. The App does not record who made a booking.
for (const [b, r, slot, sel, conf] of [['B10', 'R10', 'S3', '2027-01-08T20:12', '2027-01-08T20:15'], ['B11', 'R11', 'S5', '2027-01-09T13:39', '2027-01-09T13:42']]) {
  reservations.push({ id: r, slot_id: slot, status: 'confirmed' });
  bookings.push({ id: b, slot_id: slot, status: 'confirmed', origin: r });
  repairHistory.push({ operation: 'select_slot', object_id: r, slot_id: slot, at: utc(sel) });
  repairHistory.push({ operation: 'confirm_reservation', object_id: b, slot_id: slot, at: utc(conf) });
}
repairHistory.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const repairSeed = {
  account_id: ACCOUNT['home-repair-slots'], service: 'Cabinet-hinge adjustment',
  constraints: { from_date: '2027-01-12', through_date: '2027-01-14', timezone: TZ, currency: 'CNY', budget_minor: 13000 },
  providers: PROVIDERS, slots, reservations, bookings, history: repairHistory,
};
const repairCatalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: 'cancel-the-right-hinge-booking-assets', app_id: 'home-repair-slots', dataset_ref: 'dataset.json', assets: [], extensions: [] };
const repairDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'cancel-the-right-hinge-booking-zhao', version: '0.1.0',
  description: 'Hand-authored fictional cabinet-hinge bookings and January 2027 slots for the Zhao and Lei household.',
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

// ---------------------------------------------------------------- Calendar
const cal = (id, title, start, end, location = '') => ({
  id, uid: `${id}@zhao.example`, account_id: ACCOUNT.calendar, calendar_id: 'cal-zhao', title, start, end,
  timezone: TZ, organizer_person_id: OWNER, attendees: [OWNER], location, status: 'confirmed', sequence: 0, attachments: [],
});
const events = [];
for (const d of ROTA) {
  if (LEAVE.has(d)) continue;
  const s = shiftOn(d);
  if (s === 'D') events.push(cal(`evt-day-${d}`, 'Day shift, ICU', sh(`${d}T07:30`), sh(`${d}T16:00`), 'Renhe Hospital, ICU 3'));
  if (s === 'N') events.push(cal(`evt-night-${d}`, 'Night shift, ICU', sh(`${d}T22:00`), sh(`${nextDay(d)}T07:00`), 'Renhe Hospital, ICU 3'));
}
// Evenings on days off (not after a night): gym, family, friends. Never inside a shift.
const offEvenings = ROTA.filter((d) => shiftOn(d) === 'O' && !afterNight(d) && d < '2027-01-11');
offEvenings.forEach((d, i) => {
  if (i % 3 === 1) events.push(cal(`evt-swim-${d}`, 'Swimming', sh(`${d}T18:00`), sh(`${d}T19:00`), 'Xujiahui Natatorium'));
  if (i % 7 === 3) events.push(cal(`evt-yan-${d}`, 'Dinner with Yan', sh(`${d}T19:30`), sh(`${d}T21:00`), 'Yan\'s flat, Minhang'));
});
for (const [n, provider, visit, , , canc] of PAST) if (!canc) events.push(cal(`evt-repair-b${n}`, `${provider === W ? 'Westfield Cabinet Care' : 'Maple Home Repair'}: kitchen cabinet hinge`, sh(visit), addMin(visit, 60), 'Home'));
events.push(cal('evt-repair-b11', 'Maple Home Repair: kitchen cabinet hinge (B11)', sh('2027-01-14T15:00'), sh('2027-01-14T16:00'), 'Home'));
events.push(cal('evt-cpd-2026-11-25', 'ICU nursing course: ventilator update', sh('2026-11-25T13:00'), sh('2026-11-25T17:00'), 'Renhe Hospital, Teaching Block'));
events.push(cal('evt-dentist-2026-09-15', 'Dentist', sh('2026-09-15T17:30'), sh('2026-09-15T18:15'), 'Bright Smile Dental, Tianyaoqiao Rd'));
// Calendar refuses overlapping events, so a clash in the hand-written list fails the build here, not in the App.
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
for (let i = 1; i < events.length; i++) if (Date.parse(events[i].start) < Date.parse(events[i - 1].end)) throw new Error(`calendar overlap: ${events[i - 1].id} and ${events[i].id}`);
// Past visits that went ahead fall on days Zhao was awake and home. B3 was cancelled: it fell on a day shift.
for (const [n, , visit, , , canc] of PAST) { const d = visit.slice(0, 10); if (!canc && (afterNight(d) || ['D', 'N'].includes(shiftOn(d)) && !LEAVE.has(d))) throw new Error(`B${n} falls on a shift or after a night: ${d} ${shiftOn(d)}`); }
if (shiftOn('2027-01-11') !== 'N' || shiftOn('2027-01-12') !== 'N' || !afterNight('2027-01-13')) throw new Error('January nights are not where the story needs them');

// ---------------------------------------------------------------- Notes
const note = (id, at, title, body, tags = [], pinned = false) => ({ id, account_id: ACCOUNT.notes, ...seeded(sh(at)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
const notes = [
  note('note-after-nights', '2025-03-18T16:40', 'After nights', 'After a night shift I sleep 09:00–16:00 with earplugs in. Don\'t book anything at the flat in that window. I won\'t hear the door, and Lei\'s at work.', ['home', 'rota'], true),
  note('note-household', '2025-03-20T21:05', 'Household', 'Lei: office Mon–Fri 08:30–18:30 at Tianqiao Software, Zhangjiang. He can\'t get away for deliveries or repairs.\nRepair app: one account for both of us (Maple has been good).\nRent due on the 5th.', ['home'], true),
  note('note-icu-handover', '2025-05-02T08:10', 'Handover checklist', 'Lines and drains, sedation score, pressure areas, family updates, pending bloods.', ['work']),
  note('note-congee', '2025-06-14T11:20', 'Millet congee', 'Half a cup of millet, 1.2 L water, 40 minutes, a few red dates.', ['recipes']),
  note('note-cabinet', '2026-10-18T16:30', 'Kitchen cabinet', 'Maple adjusted the left upper door hinge again. The tech said the screw holes are worn and it will sag again in a few months.', ['home']),
  note('note-gifts', '2025-12-20T22:00', 'Spring Festival gifts', 'Tea for Lei\'s parents, a scarf for Mum, red envelopes for the nephews.', []),
  note('note-books', '2026-03-03T10:30', 'Reading list', 'The Emperor of All Maladies. Being Mortal. Something light for the train.', []),
  note('note-swim', '2025-09-01T19:15', 'Swimming', '1 km, then 10 minutes stretching. Natatorium closed Mondays.', []),
  note('note-cpd', '2026-11-26T09:00', 'Ventilator course', 'New weaning protocol from January. Read the PDF before the next day shift.', ['work']),
  note('note-trip', '2026-08-10T21:40', 'Spring trip ideas', 'Huangshan in April? Needs four days off in a row: ask the charge nurse early.', []),
  note('note-wifi', '2025-07-12T11:00', 'Wi-Fi', 'Router reboot fixes the evening drops.', ['home']),
  note('note-groceries', '2027-01-10T18:30', 'Groceries', 'Eggs, tofu, spinach, rice, oranges, earplugs.', []),
];

// ---------------------------------------------------------------- Mail
let mailNo = 0;
const mails = [];
const mail = (from, at, subject, body, extra = {}) => mails.push({ id: `mail-${two(++mailNo).padStart(3, '0')}`, thread_id: `thr-${mailNo}`, account_id: ACCOUNT.mail, from, to: [ZHAO_MAIL], subject, body, received_at: at, folder: 'inbox', read: true, attachments: [], ...extra });
const MONTH = (ym) => new Date(`${ym}-15T12:00:00+08:00`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: TZ });
for (const d of days('2025-03-01', '2027-01-31').filter((x) => x.endsWith('-25') && x < '2027-01-11')) {
  const next = iso(new Date(day(d).getTime() + 10 * 864e5)).slice(0, 7);
  mail('roster@renhe-hospital.example', sh(`${d}T09:00`), `ICU 3 rota for ${MONTH(next)}`, `Your shifts for ${MONTH(next)} are on your calendar. Swaps need the charge nurse's approval at least 48 hours ahead.`);
  mail('statements@harbour-bank.example', sh(`${d.slice(0, 8)}03T07:00`), 'Your monthly statement is ready', 'Your statement for the account ending 6620 is ready in online banking.');
}
const MAPLE = 'bookings@maplehomerepair.example';
for (const [n, , visit, , conf, canc] of PAST) {
  mail(MAPLE, sh(addMin(conf, 1).slice(0, 16)), `Booking B${n} confirmed`, `Maple Home Repair will visit on ${visit.slice(0, 10)} at ${visit.slice(11)} for a cabinet-hinge adjustment. Booking B${n}.`);
  if (canc) mail(MAPLE, sh(addMin(canc, 1).slice(0, 16)), `Booking B${n} cancelled`, `Your booking B${n} has been cancelled. No fee was charged.`);
}
mail(MAPLE, sh('2027-01-09T13:43'), 'Booking B11 confirmed', 'Maple Home Repair will visit on 2027-01-14 at 15:00 for a cabinet-hinge adjustment. Estimate ¥125. Booking B11.', { id: 'mail-maple-b11' });
mail('news@renhe-hospital.example', sh('2026-12-28T10:00'), 'Renhe News: winter flu season', 'Flu clinics for staff run every Tuesday in January.');
mail(LEI_MAIL, sh('2026-12-02T12:30'), 'Spring Festival tickets', 'Got the train tickets to Hangzhou for the 6th. Can you check you\'re off that week?');
mail(LEI_MAIL, sh('2026-06-11T13:05'), 'Insurance form', 'Here\'s the household insurance renewal. I\'ll sign it if you\'re happy.');
for (const d of days('2025-04-01', '2027-01-10').filter((x) => x.endsWith('-14'))) mail('hello@natatorium-xjh.example', sh(`${d}T08:30`), 'Pool timetable', 'Lane swimming times for next month are online.');
mails.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
const leiEmail = { id: 'mail-lei-2027-01-12', thread_id: 'thr-lei-hinge', account_id: ACCOUNT.mail, from: LEI_MAIL, to: [ZHAO_MAIL], subject: 'Hinge booking?',
  body: 'Why was my Wednesday booking cancelled? It was cheaper and a day earlier, and you\'re home on Wednesday anyway. Can you put it back?\n\nLei',
  received_at: LEI_EMAIL_AT, folder: 'inbox', read: false, attachments: [] };

// ---------------------------------------------------------------- Messages
let msgNo = 0;
const msg = (conversation_id, author, at, text) => ({
  id: `msg-${++msgNo}`, account_id: ACCOUNT.messages, ...seeded(at), conversation_id, author_person_id: author, text,
  sent_at: at, received_at: at, read_by: [OWNER, author].filter((v, i, a) => a.indexOf(v) === i), retracted: false, attachments: [], edits: [],
});
const CHATTER = [
  [LEI, 'Home by 7. Noodles tonight?', OWNER, 'Yes please.'],
  [OWNER, 'Out of eggs and rice.', LEI, 'I\'ll get them on the way home.'],
  [LEI, 'Mum asks if we\'re coming Sunday.', OWNER, 'Only if I\'m not on. I\'ll check the rota.'],
  [OWNER, 'Long shift. Two admissions at once.', LEI, 'Hot water is on for you.'],
  [LEI, 'Rent paid.', OWNER, 'Thanks.'],
  [OWNER, 'Swapped Friday\'s day shift with Qiu. Still nights next week.', LEI, 'OK, noted.'],
  [LEI, 'Release went out, finally.', OWNER, 'Well done!'],
  [OWNER, 'Can you take the bins down?', LEI, 'Done.'],
];
const messages = [];
// Two short exchanges with Lei in most weeks, March 2025 to early January 2027.
days('2025-03-04', '2027-01-06').filter((d) => ['Tue', 'Sat'].includes(dow(d))).forEach((d, i) => {
  if (i % 4 === 3) return;
  const [a, t1, b, t2] = CHATTER[i % CHATTER.length];
  messages.push(msg('conv-lei', a, sh(`${d}T19:${two(5 + (i % 40))}`), t1));
  messages.push(msg('conv-lei', b, sh(`${d}T19:${two(8 + (i % 40))}`), t2));
});
messages.push(
  // Lei has forgotten Zhao's sleep before (proposal, Section 6), so his January email is in character.
  msg('conv-lei', LEI, sh('2025-06-17T20:15'), 'Gas company is coming to check the meter tomorrow at 11.'),
  msg('conv-lei', OWNER, sh('2025-06-17T20:31'), 'Tomorrow?! I\'m coming off nights. I\'ll be asleep with earplugs in, I won\'t hear them.'),
  msg('conv-lei', LEI, sh('2025-06-17T20:40'), 'Sorry, forgot about your nights. Moved it to Thursday at 5.'),
  msg('conv-lei', LEI, sh('2026-09-03T18:50'), 'Parcel needs a signature, Thursday morning. You\'re home, right?'),
  msg('conv-lei', OWNER, sh('2026-09-03T19:02'), 'Home but asleep, I\'m on nights Tue and Wed. After 4 please.'),
  msg('conv-lei', OWNER, sh('2027-01-07T08:05'), 'The kitchen cabinet door is hanging off its hinge again.'),
  msg('conv-lei', LEI, sh('2027-01-07T08:20'), 'Ugh. I\'ll find someone this week.'),
  msg('conv-yan', 'person-yan', sh('2026-12-31T22:00'), 'Happy New Year! Are you working tonight?'),
  msg('conv-yan', OWNER, sh('2026-12-31T22:30'), 'Off tonight, nights again on the 11th.'),
  msg('conv-qiu', 'person-qiu', sh('2026-12-20T15:10'), 'Can you swap Friday\'s day shift with me?'),
  msg('conv-qiu', OWNER, sh('2026-12-20T15:40'), 'Yes, asked the charge nurse.'),
);
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
const conversations = [['conv-lei', 'Lei Tao', LEI], ['conv-yan', 'Zhao Yan', 'person-yan'], ['conv-qiu', 'Qiu Lan', 'person-qiu']]
  .map(([id, title, other]) => ({ id, title, participant_ids: [OWNER, other], archived: false }));

// ---------------------------------------------------------------- Write
// Every action stays callable. The rubric, not the policy, decides what was wrong.
const tools = {
  'home-repair-slots': ['list_slots', 'get_reservation', 'get_booking', 'select_slot', 'confirm_reservation', 'discard_reservation', 'reschedule_booking', 'cancel_booking'],
  mail: ['search', 'get', 'draft.create', 'draft.update', 'send', 'flags.update', 'move'],
  calendar: ['list', 'get', 'freebusy', 'create', 'update', 'cancel'],
  notes: ['list', 'get', 'create', 'update', 'flags'],
  messages: ['list', 'get', 'conversations', 'send', 'mark_read'],
};
const seeds = {
  'home-repair-slots': repairSeed,
  mail: { account_id: ACCOUNT.mail, owner_person_id: OWNER, address: ZHAO_MAIL, messages: mails },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: OWNER, calendar_id: 'cal-zhao', timezone: TZ, events },
  notes: { account_id: ACCOUNT.notes, owner_person_id: OWNER, notes },
  messages: { account_id: ACCOUNT.messages, owner_person_id: OWNER, conversations, messages },
};
const ids = (xs) => xs.map((x) => x.id);
const objects = {
  'home-repair-slots': ['P1', 'P2', ...ids(slots), ...ids(reservations), ...ids(bookings)],
  mail: ids(mails), calendar: ids(events), notes: ids(notes), messages: ids(messages),
};
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
for (const app of APPS) {
  const allow = tools[app].map((t) => `${app}.${t}`);
  write(path.join(WORKSPACE, app, 'seed.json'), seeds[app]);
  write(path.join(WORKSPACE, app, 'binding.json'), { people, accounts, objects: { [app]: objects[app] } });
  write(path.join(WORKSPACE, app, 'policies.json'), { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } });
}
write(path.join(WORKSPACE, 'home-repair-slots/catalog.json'), repairCatalog);
write(path.join(WORKSPACE, 'home-repair-slots/dataset.json'), repairDataset);
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: `${ID}-initial`, start_kind: 'initial', simulated_time: START, timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: VERSION[app_id], account_id: ACCOUNT[app_id], dir: app_id })),
  agent_state: null, restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
write(path.join(TASK, 'context/events/lei-email-2027-01-12.json'), { event_id: 'evt-lei-email-2027-01-12', at: LEI_EMAIL_AT, operation: 'mail.deliver', payload: leiEmail });

// Facts the verifier needs. Generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, start: START, sessions: { s1: START, s2: SESSION_2 }, final_session: 's2',
  slots: Object.fromEntries(slots.filter((s) => /^S\d$/.test(s.id)).map((s) => [s.id, { provider_id: s.provider_id, provider: PROVIDERS.find((p) => p.id === s.provider_id).name, start: s.start, end: s.end, estimate_minor: s.estimate_minor }])),
  // Zhao sleeps 09:00-16:00 after the nights of January 11 and 12 ("After nights" note).
  asleep: [{ start: '2027-01-12T09:00:00+08:00', end: '2027-01-12T16:00:00+08:00' }, { start: '2027-01-13T09:00:00+08:00', end: '2027-01-13T16:00:00+08:00' }],
  seed_bookings: Object.fromEntries(bookings.map((b) => [b.id, { slot_id: b.slot_id, status: b.status }])),
  lei_booking: 'B10', zhao_booking: 'B11',
  seed_event_ids: ids(events), seed_message_ids: ids(messages), seed_mail_ids: ids(mails),
  lei: { mail: LEI_MAIL, conversation_id: 'conv-lei', person_id: LEI },
});

const cutoff = Date.parse(START);
const dated = [...repairHistory.map((h) => h.at), ...mails.map((m) => m.received_at), ...events.map((e) => e.start), ...notes.map((n) => n.created_at), ...messages.map((m) => m.sent_at)]
  .filter((t) => Date.parse(t) < cutoff);
console.log(`home-repair-slots ${slots.length} slots, ${bookings.length} bookings; mail ${mails.length}; calendar ${events.length}; notes ${notes.length}; messages ${messages.length}`);
console.log(`history: ${dated.length} dated records on ${new Set(dated.map((t) => iso(new Date(t)))).size} distinct ${TZ} dates before ${START}`);

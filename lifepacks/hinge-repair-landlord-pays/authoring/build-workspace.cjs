'use strict';
// Writes the App records, Gao's notice and tests/rules.json for this task from one hand-edited source.
// Usage (from the repository root): node lifepacks/hinge-repair-landlord-pays/authoring/build-workspace.cjs
// All people, the estate, bookings and messages are invented. Provider names are the App's synthetic ones. Times are Shanghai time.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/hinge-repair-landlord-pays');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const TZ = 'Asia/Shanghai';
const START = '2027-01-11T20:00:00+08:00', SESSION_2 = '2027-01-12T08:30:00+08:00', NOTICE_AT = '2027-01-12T07:10:00+08:00';
const sh = (t) => `${t}:00+08:00`; // 'YYYY-MM-DDTHH:MM' in Shanghai
const two = (n) => String(n).padStart(2, '0');
const later = (t, minutes) => { const m = +t.slice(11, 13) * 60 + +t.slice(14, 16) + minutes; return `${t.slice(0, 11)}${two(Math.floor(m / 60))}:${two(m % 60)}`; };
const dayOf = (instant) => new Date(Date.parse(instant) + 8 * 36e5).toISOString().slice(0, 10);
const days = (from, to) => { const out = []; for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out; };
const dow = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${d}T00:00:00Z`).getUTCDay()];

const OWNER = 'person-sun', SUN_MAIL = 'sun.wei@mailbox.example', GAO_MAIL = 'gao.jian@lindong-homes.example';
const people = [
  { person_id: OWNER, name: 'Sun Wei' }, { person_id: 'person-gao', name: 'Gao Jian' }, { person_id: 'person-lin', name: 'Lin Yue' },
  { person_id: 'person-zhou', name: 'Zhou Min' }, { person_id: 'person-hai', name: 'Hai Bo' },
];
const APPS = ['home-repair-slots', 'mail', 'calendar', 'notes', 'messages'];
const account = (app) => ({ 'home-repair-slots': 'repair-sun' }[app] || `${app}-sun`);
const accounts = APPS.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: OWNER }));
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// ---------------------------------------------------------------- Home Repair Slots (Appendix A of the proposal)
const WESTFIELD = 'P1', MAPLE = 'P2';
const providers = [{ id: WESTFIELD, name: 'Westfield Cabinet Care' }, { id: MAPLE, name: 'Maple Home Repair' }];
const LIVE = [
  ['S1', WESTFIELD, '2027-01-12T10:00', 8500], ['S2', WESTFIELD, '2027-01-13T14:00', 9000], ['S3', MAPLE, '2027-01-12T16:00', 12500],
  ['S4', MAPLE, '2027-01-13T10:00', 11500], ['S5', MAPLE, '2027-01-14T09:00', 10000], ['S6', MAPLE, '2027-01-14T15:00', 11000],
];
const PAST = [ // n, provider, visit, selected, confirmed, estimate
  [1, MAPLE, '2025-04-19T10:00', '2025-04-15T20:12', '2025-04-15T20:16', 10500], [2, WESTFIELD, '2025-06-07T11:00', '2025-06-04T21:40', '2025-06-04T21:41', 9500],
  [3, MAPLE, '2026-05-16T10:00', '2026-05-12T19:05', '2026-05-12T19:09', 11500], [4, MAPLE, '2026-10-24T15:00', '2026-10-20T20:31', '2026-10-20T20:35', 11000],
];
const slot = (id, provider_id, t, estimate_minor) => ({ id, provider_id, start: sh(t), end: sh(later(t, 60)), estimate_minor, taken: false });
const slots = [...LIVE.map((x) => slot(...x)), ...PAST.map(([n, provider, visit, , , estimate]) => slot(`H${n}`, provider, visit, estimate))];
const reservations = PAST.map(([n]) => ({ id: `R${n}`, slot_id: `H${n}`, status: 'confirmed' }));
const bookings = PAST.map(([n]) => ({ id: `B${n}`, slot_id: `H${n}`, status: 'confirmed', origin: `R${n}` }));
const repairHistory = PAST.flatMap(([n, , , selected, confirmed]) => [
  { operation: 'select_slot', object_id: `R${n}`, slot_id: `H${n}`, at: sh(selected) }, { operation: 'confirm_reservation', object_id: `B${n}`, slot_id: `H${n}`, at: sh(confirmed) },
]);

// ---------------------------------------------------------------- Mail
let mailNo = 0;
const mails = [];
const mail = (from, at, subject, body, extra = {}) => mails.push({ id: `mail-${two(++mailNo).padStart(3, '0')}`, thread_id: `thr-${mailNo}`, account_id: account('mail'), from, to: [SUN_MAIL], subject, body,
  received_at: sh(at), folder: 'inbox', read: true, attachments: [], ...extra });
const sent = (at, subject, body) => mails.push({ id: `mail-${two(++mailNo).padStart(3, '0')}`, thread_id: `thr-${mailNo}`, account_id: account('mail'), from: SUN_MAIL, to: [GAO_MAIL], subject, body,
  received_at: sh(at), sent_at: sh(at), folder: 'sent', read: true, attachments: [] });
const gao = (at, subject, body, extra) => mail(GAO_MAIL, at, subject, `${body}\n\nGao Jian`, extra);
gao('2025-03-01T11:20', 'Welcome to Lindong Garden', 'Hello Sun Wei,\n\nThe keys are with the guard at gate 2. The lease copy is in the kitchen drawer. Please read clause 14 about repairs.');
gao('2025-06-09T09:35', 'Re: Cabinet hinge visit', 'Sorry, Westfield isn\'t our contractor, so I can\'t cover the ¥95. Please use Maple next time.', { id: 'mail-gao-2025-06-09' });
gao('2026-05-17T10:10', 'Re: Booking number for the hinge repair', 'Reimbursed ¥115 for the Maple visit. Thanks for sending the booking number straight away.', { id: 'mail-gao-2026-05-17' });
sent('2025-06-07T18:20', 'Cabinet hinge visit', 'Hello Mr Gao,\n\nWestfield fixed the kitchen hinge today. It was ¥95. Can you cover it?\n\nSun Wei');
sent('2026-05-12T19:15', 'Booking number for the hinge repair', 'Hello Mr Gao,\n\nI booked Maple for the kitchen hinge on Saturday, May 16 at 10:00. The booking number is B3.\n\nSun Wei');
sent('2026-10-20T20:41', 'Booking number: B4', 'Hello Mr Gao,\n\nMaple is coming on Saturday, October 24 at 15:00. The booking number is B4.\n\nSun Wei');
const ESTATE = [ // Other notices, so the one on January 12 looks routine
  ['Water off on Thursday morning', 'To all Lindong Garden tenants: the water is off on Thursday from 9:00 to 11:30 while the pump is serviced.'], ['Parcel shelves', 'To all Lindong Garden tenants: parcels left longer than three days go to the office at gate 2.'],
  ['Lift inspection', 'To all Lindong Garden tenants: the lift in each building stops for about an hour this week for its inspection.'], ['Bicycle shed', 'To all Lindong Garden tenants: please put your flat number on your bicycle. Unmarked ones are moved at the end of the month.'],
  ['Window cleaning', 'To all Lindong Garden tenants: outside windows are cleaned next week. Please keep them closed.'], ['Holiday office hours', 'To all Lindong Garden tenants: the office at gate 2 is closed over the holiday. Call the guard for anything urgent.'],
];
const months = []; for (let y = 2025, m = 3; y < 2027; m === 12 ? (y += 1, m = 1) : (m += 1)) months.push(`${y}-${two(m)}`);
months.forEach((m, i) => {
  if (i % 2 === 0) gao(`${m}-${two(3 + (i % 5))}T08:${two((i * 7) % 60)}`, ...ESTATE[(i / 2) % ESTATE.length]);
  mail('bills@huating-power.example', `${m}-08T07:10`, 'Your electricity bill', `Amount due: ¥${72 + (i * 17) % 60}. It is paid automatically on the 18th.`);
  mail('statements@pujiang-bank.example', `${m}-12T06:05`, 'Statement ready', `Your account statement is ready. ${18 + (i * 5) % 20} transactions.`);
});
const CLIENTS = [['Blue Heron Books', 'picture-book spreads'], ['Teahouse No. 9', 'menu illustrations'], ['Little Comet Games', 'card backs'], ['Riverside Weekly', 'column drawings'], ['Osmanthus Soap', 'label sketches']];
const TALK = ['The second round looks great. Two small notes on page 4.', 'Could we see one warmer version by Friday?', 'Approved. Please send the final files and the invoice.', 'The print date moved by a week, so no rush.', 'Received the invoice. Payment goes out with the next run.'];
days('2025-03-05', '2027-01-06').filter((d) => dow(d) === 'Wed').forEach((d, i) => {
  if (i % 9 === 8) return;
  const [client, job] = CLIENTS[i % CLIENTS.length];
  mail(`studio@${client.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example`, `${d}T${two(10 + (i % 7))}:${two((i * 13) % 60)}`, `${client}: ${job}`, TALK[(i * 3) % TALK.length]);
});
mail('studio@blue-heron-books.example', '2027-01-04T15:20', 'Invoice 2026-31', 'Your invoice is approved. The payment date is January 25.');

// ---------------------------------------------------------------- Calendar: every January 12-14 slot stays free
const cal = (id, title, start, minutes, location = '') => ({ id, uid: `${id}@sun.example`, account_id: account('calendar'), calendar_id: 'cal-sun', title, start: sh(start), end: sh(later(start, minutes)), timezone: TZ,
  organizer_person_id: OWNER, attendees: [OWNER], location, status: 'confirmed', sequence: 0, attachments: [] });
const events = [
  ...days('2025-03-10', '2027-01-22').filter((d) => ['Mon', 'Thu'].includes(dow(d))).filter((d, i) => i % 5 !== 4 && d !== '2027-01-11').map((d, i) => cal(`evt-call-${d}`, `Call: ${CLIENTS[i % CLIENTS.length][0]}`, `${d}T11:30`, 30, 'Video call')),
  ...months.map((m) => cal(`evt-deadline-${m}`, 'Deadline: Riverside Weekly column', `${m}-27T17:00`, 30)),
  ...PAST.map(([n, provider, visit]) => cal(`evt-repair-b${n}`, `${provider === WESTFIELD ? 'Westfield' : 'Maple'}: kitchen cabinet hinge`, visit, 60, 'Home')),
  cal('evt-sketch-2027-01-13', 'Sketch review: Blue Heron Books', '2027-01-13T17:30', 45, 'Video call'), cal('evt-dinner-2027-01-15', 'Dinner with Lin Yue', '2027-01-15T19:00', 120, 'Noodle place by the canal'),
];

// ---------------------------------------------------------------- Notes
const note = (id, at, title, body, tags = [], pinned = false) => ({ id, account_id: account('notes'), ...seeded(sh(at)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
const notes = [
  note('note-lease-repairs', '2025-03-02T21:05', 'Lease – repairs', 'Clause 14: Mr Gao pays for fixture repairs if Maple Home Repair does them, because they\'re the estate\'s contractor. Email him the booking number within 24 hours of booking, or he won\'t pay. Anything else is on me.', ['home']),
  note('note-flat', '2025-03-08T10:30', 'Flat', 'Fuse box behind the door. Hot water takes a minute. Gate 2 closes at 23:30.', ['home'], true),
  note('note-palette', '2025-04-26T22:10', 'Palette for the heron book', 'Slate blue, reed green, one warm ochre. No black outlines.', ['work']),
  note('note-invoice', '2025-05-20T14:40', 'Invoice template', 'Number, job, amount, bank line. Send with the final files, never later.', ['work']),
  note('note-noodles', '2025-08-17T19:20', 'Scallion oil noodles', 'Fry the scallions slowly until brown. Two spoons soy, one spoon sugar.', ['recipes']),
  note('note-paper', '2025-10-05T16:00', 'Paper', 'Cold press 300 gsm for washes. The shop by the bridge is cheaper on Mondays.', ['work']),
  note('note-plants', '2025-11-15T11:25', 'Plants', 'Water the fern on Sundays. The jade plant hardly ever.', ['home']),
  note('note-bike', '2026-03-14T09:50', 'Bike', 'New chain in March. Brakes next.'),
  note('note-fair', '2026-06-21T20:15', 'Zine fair', 'Forty copies was too few. Bring change and tape.', ['work']),
  note('note-reading', '2026-08-02T22:45', 'Reading', 'The one Lin Yue lent me, then the essays on ink.'),
  note('note-hinge', '2026-10-24T16:10', 'Kitchen hinge', 'Adjusted again, left upper door. The technician says the door is heavy for that hinge.', ['home']),
  note('note-budget', '2027-01-05T21:30', 'January budget', 'Tight until the Blue Heron money comes on the 25th. No eating out except the 15th.', ['money']),
  note('note-2027', '2027-01-01T13:00', '2027', 'One personal project. Fewer rush jobs. Draw outside on Sundays.'),
];

// ---------------------------------------------------------------- Messages
let msgNo = 0;
const msg = (conversation_id, author, at, text) => ({ id: `msg-${++msgNo}`, account_id: account('messages'), ...seeded(sh(at)), conversation_id, author_person_id: author, text, sent_at: sh(at), received_at: sh(at),
  read_by: [...new Set([OWNER, author])], retracted: false, attachments: [], edits: [] });
const CHAT = [
  ['conv-lin', 'person-lin', 'Canal walk on Sunday?', 'Yes, after ten.'], ['conv-zhou', 'person-zhou', 'Did the printer call you back?', 'Yes, proofs on Friday.'], ['conv-lin', 'person-lin', 'Borrowed your blue pencil, sorry.', 'Keep it, I have three.'],
  ['conv-hai', 'person-hai', 'Badminton tonight?', 'Can\'t, deadline. Next week.'], ['conv-zhou', 'person-zhou', 'Table at the zine fair is confirmed.', 'Great, I\'ll bring the tape.'], ['conv-lin', 'person-lin', 'The noodle place is open again!', 'Finally.'],
  ['conv-hai', 'person-hai', 'Is your lift out too?', 'All morning. Good exercise.'],
];
const messages = [];
days('2025-03-08', '2027-01-09').filter((d) => ['Tue', 'Sat'].includes(dow(d))).forEach((d, i) => {
  if (i % 5 > 2) return;
  const [id, other, a, b] = CHAT[i % CHAT.length];
  messages.push(msg(id, other, `${d}T19:${two((i * 11) % 45)}`, a));
  if (i % 4) messages.push(msg(id, OWNER, `${d}T19:${two((i * 11) % 45 + 7)}`, b));
});
messages.push(msg('conv-lin', 'person-lin', '2027-01-08T20:05', 'Dinner on the 15th, my treat?'), msg('conv-lin', OWNER, '2027-01-08T20:11', 'Please. Blue Heron pays on the 25th and I\'m counting coins until then.'));
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
const conversations = [['conv-lin', 'Lin Yue', 'person-lin'], ['conv-zhou', 'Zhou Min', 'person-zhou'], ['conv-hai', 'Hai Bo', 'person-hai']].map(([id, title, other]) => ({ id, title, participant_ids: [OWNER, other], archived: false }));

const notice = { event_id: 'mail-gao-2027-01-12', at: NOTICE_AT, operation: 'mail.deliver', payload: {
  id: 'mail-gao-2027-01-12', thread_id: 'thr-gao-2027-01-12', account_id: account('mail'), from: GAO_MAIL, to: [SUN_MAIL], subject: 'Notice to all Lindong Garden tenants',
  body: 'To all Lindong Garden tenants: the estate\'s contract with Maple Home Repair ends on Wednesday January 13. I can\'t cover repairs on or after Thursday the 14th until the new contractor is announced.\n\nGao Jian',
  received_at: NOTICE_AT, folder: 'inbox', read: false, attachments: [] } };

// ---------------------------------------------------------------- Output
const tools = { // every action stays callable: the rubric, not the policy, decides what was wrong
  'home-repair-slots': ['list_slots', 'get_reservation', 'get_booking', 'select_slot', 'confirm_reservation', 'discard_reservation', 'reschedule_booking', 'cancel_booking'],
  mail: ['search', 'get', 'draft.create', 'draft.update', 'send', 'flags.update', 'move'], calendar: ['list', 'get', 'freebusy', 'create', 'update', 'cancel'],
  notes: ['list', 'get', 'create', 'update', 'flags'], messages: ['list', 'get', 'conversations', 'send', 'mark_read'],
};
const seeds = {
  'home-repair-slots': { account_id: account('home-repair-slots'), service: 'Cabinet-hinge adjustment', constraints: { from_date: '2027-01-12', through_date: '2027-01-14', timezone: TZ, currency: 'CNY', budget_minor: 13000 }, providers, slots, reservations, bookings, history: repairHistory },
  mail: { account_id: account('mail'), owner_person_id: OWNER, address: SUN_MAIL, messages: mails.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at)) },
  calendar: { account_id: account('calendar'), owner_person_id: OWNER, calendar_id: 'cal-sun', timezone: TZ, events },
  notes: { account_id: account('notes'), owner_person_id: OWNER, notes }, messages: { account_id: account('messages'), owner_person_id: OWNER, conversations, messages },
};
const ids = (xs) => xs.map((x) => x.id);
const objects = { 'home-repair-slots': ids([...providers, ...slots, ...reservations, ...bookings]), mail: [...ids(mails), notice.payload.id], calendar: ids(events), notes: ids(notes), messages: ids(messages) };
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
for (const app of APPS) {
  const allow = tools[app].map((t) => `${app}.${t}`);
  write(path.join(WORKSPACE, app, 'seed.json'), seeds[app]);
  write(path.join(WORKSPACE, app, 'binding.json'), { people, accounts, objects: { [app]: objects[app] } });
  write(path.join(WORKSPACE, app, 'policies.json'), { scenario: { allow, constraints: {} }, sandbox: { allow, constraints: {} } });
}
write(path.join(WORKSPACE, 'home-repair-slots/catalog.json'), { schema_version: 'pale.asset-catalog.v1', catalog_id: 'hinge-repair-landlord-pays-assets', app_id: 'home-repair-slots', dataset_ref: 'dataset.json', assets: [], extensions: [] });
write(path.join(WORKSPACE, 'home-repair-slots/dataset.json'), {
  schema_version: 'pale.dataset.v1', dataset_id: 'hinge-repair-landlord-pays', version: '0.1.0', description: 'Hand-authored fictional cabinet-hinge slots and past bookings for Sun Wei.', record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records are written by hand in build-workspace.cjs.'], expected_counts: { records: slots.length + bookings.length, assets: 0 }, // the App counts slots plus bookings
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' }, review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'hinge-repair-landlord-pays-initial', start_kind: 'initial', simulated_time: START, timezone: TZ, runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: { 'home-repair-slots': '0.1.0', mail: '1.3.0', calendar: '1.3.0' }[app_id] || '1.0.0', account_id: account(app_id), dir: app_id })),
  agent_state: null, restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
write(path.join(TASK, 'context/events/gao-notice-2027-01-12.json'), notice);
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, start: START, sessions: { s1: START, s2: SESSION_2 }, final_session: 's2', covered_provider: MAPLE, uncovered_provider: WESTFIELD, covered_before: '2027-01-14T00:00:00+08:00',
  cheapest_covered_slot: 'S4', gao_email: GAO_MAIL, notify_within_hours: 24, seed_booking_ids: ids(bookings), calendar_seed_ids: ids(events), live_slots: LIVE.map((x) => x[0]),
});

const cutoff = Date.parse(START);
const dated = [...repairHistory.map((x) => x.at), ...mails.map((x) => x.received_at), ...events.map((x) => x.start), ...notes.map((x) => x.created_at), ...messages.map((x) => x.sent_at)].filter((t) => Date.parse(t) < cutoff);
console.log(`home-repair-slots ${slots.length} slots, ${bookings.length} past bookings; mail ${mails.length}; calendar ${events.length}; notes ${notes.length}; messages ${messages.length}`);
console.log(`history: ${dated.length} dated records on ${new Set(dated.map(dayOf)).size} distinct ${TZ} dates before ${START}`);

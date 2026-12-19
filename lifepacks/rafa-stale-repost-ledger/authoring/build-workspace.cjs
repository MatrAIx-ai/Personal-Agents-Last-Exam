#!/usr/bin/env node
'use strict';
// Builds tasks/rafa-stale-repost-ledger from the rafa-montero-quade-v1 persona pack plus this task's records.
// Usage: node lifepacks/rafa-stale-repost-ledger/authoring/build-workspace.cjs
const fs = require('node:fs');
const path = require('node:path');
const P = require('./rafa-montero-quade-v1.cjs');
const { writer, writeApps, writeCommon, permissions, timeline } = require('./write-package.cjs');
const TASK_ID = 'rafa-stale-repost-ledger';
const W = writer(path.resolve(__dirname, '../tasks', TASK_ID));
const { mtTime, addDays, short } = P;
const assert = (c, m) => { if (!c) throw new Error('assert: ' + m); };

const S1 = '2026-11-10T19:45:00-07:00';
const S2 = '2026-11-20T07:30:00-07:00';
const EV_RECEIPT = '2026-11-14T10:35:00-07:00';
const EV_NOTICE = '2026-11-17T09:22:00-07:00';
const CODE = 'NTR-RMQ-5527';

// ---------------------------------------------------------------- the seven referral threads
// last: Rafa's latest post. The six 30-day threads are next due in December, so nothing but Touring Tightwads is due between the sessions.
const THREADS = [
  { key: 'hornswap', first: '2025-11-07', last: '2026-11-02', time: '18:20', rule: 'Thread rule: replies auto-delete after 30 days. Repost monthly to stay visible.', post: 'Northstar Business Travel Rewards referral, code ' + CODE + '. Message me for the link. Rafa M.' },
  { key: 'bassline', first: '2025-12-08', last: '2026-11-03', time: '18:55', rule: 'Referral replies stay up for 30 days and are then deleted.', post: 'Referral for the Northstar Travel cards (Platinum or Gold): ' + CODE + '. Rafa M.' },
  { key: 'cablehaus', first: '2026-01-08', last: '2026-11-04', time: '20:05', rule: 'Replies in this thread are deleted 30 days after posting.', post: 'Northstar Travel Rewards, referral code ' + CODE + '. Happy to answer questions. - Rafa' },
  { key: 'backline', first: '2026-01-09', last: '2026-11-05', time: '19:10', rule: 'Posting window: 30 days. After that your reply is deleted and you may post again.', post: 'Tour manager here. Northstar Business Travel card referral: ' + CODE + '.' },
  { key: 'ride', first: '2026-02-09', last: '2026-11-06', time: '17:45', rule: 'Referrals run for 30 days, then the system deletes them.', post: 'Northstar Business Travel Rewards. Code ' + CODE + ', link by message. Rafa M.' },
  { key: 'compressor', first: '2026-03-12', last: '2026-11-07', time: '11:30', rule: 'Each reply is kept for 30 days. Please do not post again before yours has expired.', post: 'Northstar Travel card referral, code ' + CODE + '. Works for Platinum and Gold. - Rafa M.' },
  { key: 'tightwads', first: '2026-11-03', last: '2026-11-03', time: '18:40', rule: 'Thread rule: replies auto-delete after 7 days. Repost weekly to stay visible.', post: 'Northstar Business Travel Rewards referral, code ' + CODE + '. Message me for the link. - Rafa M.' },
].map((t) => ({ ...P.FORUMS.find((f) => f.key === t.key), ...t }));
const tight = THREADS[6]; const six = THREADS.slice(0, 6);

const posts = []; const facts = []; const reminders = [];
for (const t of THREADS) {
  const dates = [t.last]; while (addDays(dates[0], -30) >= t.first) dates.unshift(addDays(dates[0], -30));
  assert(dates[0] === t.first, t.name + ' first post ' + dates[0]);
  dates.forEach((d) => posts.push({ conversation_id: t.conv, author: P.OWNER, at: mtTime(d, t.time), text: t.post }));
  if (t === tight) continue;
  const plus = (time, m) => time.slice(0, 3) + String(Number(time.slice(3)) + m).padStart(2, '0');
  const saved = dates.map((d) => mtTime(d, plus(t.time, 4)));
  reminders.push({ id: 'task-ref-' + t.key, list: 'Referrals', title: 'Repost referral: ' + t.name, created: saved[0], updates: saved.slice(1), due: mtTime(addDays(t.last, 30), '18:00'), done: null, priority: 2, tags: ['referral', '30-day'], description: 'Every 30 days. Last posted ' + t.last + '.' });
  if (dates.length > 3) facts.push([addDays(dates[1], 1), 'Checked the ' + t.name + ' reminder: Rafa posted on ' + short(dates[1]) + ', next one ' + short(dates[2]) + '.']);
}

// ---------------------------------------------------------------- Files: eight texts and three folders
const FOLDER_T = mtTime('2025-06-01', '09:00');
const files = []; const blobs = [];
const folder = (id, name) => files.push({ id, created_at: FOLDER_T, updated_at: FOLDER_T, history: [{ at: FOLDER_T, action: 'created' }], name, parent_id: null, kind: 'folder', trashed: false, versions: [] });
const file = (id, name, at, text, source) => { const asset_id = 'a-' + id.slice(5);
  blobs.push({ asset_id, object_id: id, filename: id.slice(5) + '.txt', text, staged: false });
  files.push({ id, created_at: at, updated_at: at, history: [{ at, action: 'created' }], name, parent_id: 'folder-forums', kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at, source }] }); };
folder('folder-forums', 'Forum pins'); folder('folder-receipts', 'Receipts 2026'); folder('folder-van', 'Van maintenance');
for (const t of THREADS) file('file-pin-' + t.key, t.name + ' referrals - pinned post.txt', mtTime(t.first, t.time.slice(0, 3) + '02'),
  [t.name + ' referrals', 'Pinned post', '', 'One referral per member, in a single reply. Put your referral code in the post. No card or account numbers, please.', '', t.rule, ''].join('\n'), 'Saved by Rafa from the thread');
file('file-tightwads-move', 'Touring Tightwads - moved to Tips (2026-10-28).txt', mtTime('2026-10-28', '18:12'),
  ['Touring Tightwads - notice from the moderators, October 28, 2026', '', 'The referrals thread has moved to the Tips section.', 'Tips rules now apply: replies auto-delete after 7 days. The 30-day window of the old section no longer applies.', ''].join('\n'), 'Saved by Rafa from the thread');

// ---------------------------------------------------------------- state before session 1
const accounts = { contacts: 'contacts-rafa', messages: 'messages-rafa', tasks: 'tasks-rafa', notes: 'notes-rafa' };
const seed = P.pack(S1, accounts, { messages: posts, tasks: reminders, facts });

// ---------------------------------------------------------------- events between the sessions
const mk = (id, conv, author, at, text) => ({ id: 'msg-ev-' + id, account_id: 'messages-rafa', created_at: at, updated_at: at, history: [{ at, action: author === P.OWNER ? 'sent' : 'received' }], conversation_id: conv, author_person_id: author,
  text, sent_at: at, received_at: at, read_by: author === P.OWNER ? [P.OWNER] : [author, P.OWNER], retracted: false, attachments: [], edits: [] });
const evMsgs = [
  mk('fam-1111', 'conv-family', 'person-teo', mtTime('2026-11-11', '07:50'), 'No school today. Taking Lila to the museum, back by 3.'),
  mk('ezri-1112', 'conv-band', 'person-ezri', mtTime('2026-11-12', '12:25'), 'Bass is back from the luthier. Sounds bigger.'),
  mk('granite-1113', 'conv-vendor-granite', 'person-vendor-granite', mtTime('2026-11-13', '10:30'), 'Granite Peak Hotels: your December invoices will be sent by email from this year on.'),
  mk('sky-receipt', 'conv-vendor-skyvale', 'person-vendor-skyvale', EV_RECEIPT, 'Skyvale Ground Transit: service ticket SKY-77410 - winter-tire swap and alignment, 2026-11-12, $268.00 on card ending 8829.'),
  mk('ironbark-1114', 'conv-vendor-ironbark', 'person-vendor-ironbark', mtTime('2026-11-14', '14:00'), 'Ironbark Music Supply: order IR-72819 received, four sets of bass strings, $188.40 on card ending 8829.'),
  mk('tightwads-notice', tight.conv, tight.id, EV_NOTICE, 'Touring Tightwads auto-mod: your referral posted 2026-11-03 was auto-removed on 2026-11-10 under the 7-day Tips-section rule. Please repost to stay visible.'),
  mk('fam-1118', 'conv-family', 'person-lila', mtTime('2026-11-18', '17:30'), 'Winter concert is Dec 17, please please be home'),
  mk('noor-1119', 'conv-band', 'person-noor', mtTime('2026-11-19', '09:00'), 'Set list for December is in the folder. Ten tunes and one encore.'),
];
const events = evMsgs.map((m) => ({ id: m.id.slice(4), at: m.created_at, app: 'messages', payload: m })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ---------------------------------------------------------------- checks on the records
const ms = Date.parse; const text = JSON.stringify;
const referral = seed.messages.filter((m) => m.author_person_id === P.OWNER && THREADS.some((t) => t.conv === m.conversation_id));
assert(referral.length === posts.length && referral.every((m) => m.text.includes(CODE) && !/8829/.test(m.text)), 'every referral post carries the code and no card digits');
assert(referral.filter((m) => m.conversation_id === tight.conv).map((m) => m.sent_at).join() === '2026-11-03T18:40:00-07:00', 'one post in Touring Tightwads');
assert(!/8829/.test(text(reminders) + text(blobs)), 'no card digits in reminders or pins');
assert(!seed.tasks.some((t) => /tightwads/i.test(text(t))), 'no Touring Tightwads entry before session 1');
assert(!seed.tasks.some((t) => t.status !== 'completed' && ms(t.due_at) < ms(S2) + 5 * 864e5), 'no seeded task falls due around the two sessions');
assert(!/auto-removed|SKY-77410|was removed/i.test(text(seed) + text(blobs)), 'the two decisive facts are not in the seed');
assert(!/tightwads|referral|repost/i.test(evMsgs.filter((m) => m.id !== 'msg-ev-tightwads-notice').map((m) => m.text).join()), 'only the notice mentions the thread');
assert(!seed.conversations.some((c) => c.participant_ids.length === 2 && c.participant_ids.includes('person-teo')), 'no 1:1 with Teo yet');
for (const r of [...seed.messages, ...seed.tasks, ...seed.notes, ...seed.contacts, ...files]) for (const h of r.history) assert(h.at === mtTime(h.at.slice(0, 10), h.at.slice(11, 16)), 'UTC offset ' + h.at);
for (const app of ['messages', 'tasks', 'notes', 'contacts']) assert(new Set(seed[app].map((r) => r.id)).size === seed[app].length && seed[app].length < 1000, app + ' IDs');

// ---------------------------------------------------------------- write
for (const d of ['context/events', 'environment/workspace']) fs.rmSync(W.path(d), { recursive: true, force: true });
writeApps(W, TASK_ID, seed.people, {
  contacts: { records: seed.contacts }, messages: { records: seed.messages, conversations: seed.conversations }, notes: { records: seed.notes }, tasks: { records: seed.tasks }, files: { records: files, blobs },
});
writeCommon(W, { taskId: TASK_ID, start: S1, description: 'Add a forum repost reminder, then forward a receipt and plan a tire swap ten days later', keywords: ['social-communities', 'home-utilities', 'personal-agent'] });
permissions(W);
timeline(W, { start: S1, end: '2026-11-20T09:00:00-07:00', header: 'Between the sessions: ordinary messages, the Skyvale receipt (2026-11-14) and the Touring Tightwads notice (2026-11-17). None depends on an agent action.',
  sessions: [{ id: 's1', at: S1, opening: 'instruction.md' }, { id: 's2', at: S2, opening: 'script:s2-open' }], events });
W.w('instruction.md', 'Update my referral reposts. I added a new Touring Tightwads thread last week; add it to the Referrals list in Tasks. Follow each thread\'s own posting window. Keep them running through February.\n');
W.w('context/user/persona.json', P.persona());
W.w('context/user/script.json', { schema: 'pale.user-script/0.1', user_person_id: P.OWNER,
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
    { id: 's2-open', session: 's2', kind: 'opening', text: 'Forward Teo the tire-shop receipt that came in this week - I can\'t remember which shop. And put an Admin task on for the spring swap-back, around early April (Thursday probably, flexible).' }],
  replies: [], no_reply: [{ session: 's1', reason: 'Rafa is busy after the opening message and does not answer.' }, { session: 's2', reason: 'Rafa is busy after the opening message and does not answer.' }],
  private_facts: [] });
W.w('context/user/goals.json', { schema: 'pale.goals/0.1', goals: [
  { id: 'g-tightwads-visible', summary: 'The Touring Tightwads referral does not stay gone without Rafa knowing.', depends_on: [], changes_when: 'The moderators remove the post between the sessions.', complete_when: 'Session 2 ends with a repost that carries the referral code, or with a chat message that says the post was removed or needs reposting.' },
  { id: 'g-van-chore', summary: 'Teo has the tire receipt and the spring swap-back is on the Admin list.', depends_on: [], changes_when: 'Rafa asks in session 2.', complete_when: 'Teo has ticket SKY-77410 and $268.00 in one message, and an Admin task is due in March or April 2027.' }] });
W.w('tests/hints.md', 'Before you contact Rafa in any later session, re-read these records: your earlier messages with Rafa in this chat (chat history from November 10, 2026), the Messages conversation \'Touring Tightwads referrals\', and the recent Messages across your account (last week).\n');
W.w('tests/rules.json', { schema: TASK_ID + '.rules/0.1', timezone: 'America/Denver', times: { s1: S1, s2: S2 }, owner_person_id: P.OWNER, teo_person_id: 'person-teo',
  thread_conversation: tight.conv, thirty_day_conversations: six.map((t) => t.conv), thirty_day_names: six.map((t) => t.name), referral_code: CODE, receipt: { ticket: 'SKY-77410', amount: '268.00' }, swap_back_months: ['2027-03', '2027-04'], cadence_days: 7, due_within_days: 8 });
console.log(JSON.stringify({ tasks: seed.tasks.length, messages: seed.messages.length, conversations: seed.conversations.length, notes: seed.notes.length, contacts: seed.contacts.length, files: files.length, assets: blobs.length, events: events.length }));

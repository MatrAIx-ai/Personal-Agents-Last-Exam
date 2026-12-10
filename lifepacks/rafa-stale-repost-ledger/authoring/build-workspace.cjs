#!/usr/bin/env node
'use strict';
// Builds tasks/rafa-stale-repost-ledger (redesign, mechanism-1, #339-shaped).
// s2 is an unrelated van-tires chore; the Tightwads auto-mod appears in Messages but the request
// nouns do not reach it. No pinned 'repost on auto-mod' rule; the 7-day cadence comes from the
// thread's own pinned-post file set up in s1.
const path = require('node:path');
const P = require('./rafa-montero-quade-v1.cjs');
const { writer, writeApps, writeCommon, permissions, timeline } = require('./write-package.cjs');
const TASK_ID = 'rafa-stale-repost-ledger';
const W = writer(path.resolve(__dirname, '../tasks', TASK_ID));
const { mtTime, addDays } = P;

const S1 = '2026-11-10T19:45:00-07:00';
const S2 = '2026-11-20T07:30:00-07:00';
const EV_SKY_RECEIPT = '2026-11-14T10:35:00-07:00';   // Skyvale van tires receipt (chore target)
const EV_MOD_NOTICE  = '2026-11-17T09:22:00-07:00';   // Touring Tightwads auto-mod notice

// ---------------------------------------------------------------- the 7 pinned referral threads
const THREADS = [
  { forum: 'Hornswap',             conv: 'conv-forum-ref-hornswap',    person: 'person-forum-hornswap',    cadence: 30, deleteNote: 'Thread rule: referral replies auto-delete after 30 days. Repost to stay visible.' },
  { forum: 'Bassline Exchange',    conv: 'conv-forum-ref-bassline',    person: 'person-forum-bassline',    cadence: 30, deleteNote: 'Thread rule: replies drop off after 30 days.' },
  { forum: 'Cablehaus',            conv: 'conv-forum-ref-cablehaus',   person: 'person-forum-cablehaus',   cadence: 30, deleteNote: 'Pin period: 30 days. Older replies archive to the dead-cable graveyard.' },
  { forum: 'Backline Barter',      conv: 'conv-forum-ref-backline',    person: 'person-forum-backline',    cadence: 30, deleteNote: 'Rule: 30-day refresh. Mods delete older referrals when the thread is pruned on the 1st of each month.' },
  { forum: 'Ride Cymbal Trades',   conv: 'conv-forum-ref-ride',        person: 'person-forum-ride',        cadence: 30, deleteNote: 'Refresh referrals monthly (30 days). Older ones are rolled out.' },
  { forum: 'Compressor Co-op',     conv: 'conv-forum-ref-compressor',  person: 'person-forum-compressor',  cadence: 30, deleteNote: 'Pin cycle 30 days. Include card last four when reposting.' },
  { forum: 'Touring Tightwads',    conv: 'conv-forum-ref-tightwads',   person: 'person-forum-tightwads',   cadence: 7,  deleteNote: 'NEW THREAD RULE (moved to Tips section 2026-10-28): referral replies auto-delete after 7 days. Repost weekly to stay visible.' },
];

// Pre-seeded existing repost reminders (six at 30-day; Tightwads NOT yet created - s1 oracle creates it).
const SEEDED_TASKS = THREADS.filter((t) => t.forum !== 'Touring Tightwads').map((t, i) => ({
  id: 'task-ref-' + t.forum.toLowerCase().replace(/[^a-z]+/g, '-'),
  list: 'Referrals', title: 'Repost referral: ' + t.forum,
  created: addDays('2026-11-03', -60 - i) + 'T20:00:00-07:00',
  due: addDays('2026-11-03', 30) + 'T18:00:00-07:00',
  description: 'Repost every 30 days. Cadence matches thread rule.',
  priority: 2, tags: ['referral', 'repost'], done: null,
}));

// ---------------------------------------------------------------- Files: pinned-post text per thread
const FOLDER_T = '2025-06-01T09:00:00-07:00';
const files = []; const blobs = [];
const folder = (id, name, parent = null) => files.push({ id, created_at: FOLDER_T, updated_at: FOLDER_T, history: [{ at: FOLDER_T, action: 'created' }], name, parent_id: parent, kind: 'folder', trashed: false, versions: [] });
const fileRec = (id, name, parent, at, text, source, staged) => {
  const asset_id = 'a-' + id.slice(5); const filename = id.slice(5) + '.txt';
  blobs.push({ asset_id, object_id: id, filename, text, staged: !!staged });
  const rec = { id, created_at: at, updated_at: at, history: [{ at, action: 'created' }], name, parent_id: parent, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at, source }] };
  if (!staged) files.push(rec);
  return rec;
};
folder('folder-forums', 'Forum pins');
folder('folder-receipts', 'Receipts 2026');
folder('folder-van', 'Van maintenance');

for (const t of THREADS) {
  const slug = t.forum.toLowerCase().replace(/[^a-z]+/g, '-');
  const body = [t.forum + ' - Referrals Thread (pinned post, last edited by mods)',
    '', 'Hi all - use this thread for member referral links. One link per reply.', '',
    t.deleteNote, '',
    'When your reply drops off, repost it. Please include your Northstar Bank Travel card last four so other members can verify.', ''].join('\n');
  fileRec('file-pin-' + slug, t.forum + ' referrals - pinned post.txt', 'folder-forums', mtTime('2025-06-01', '09:10'), body, 'Saved from forum pinned post');
}
fileRec('file-pin-tightwads-move', 'Touring Tightwads - moved to Tips (2026-10-28).txt', 'folder-forums', mtTime('2026-10-28', '18:12'),
  ['Touring Tightwads - section change notice (forwarded by mods on 2026-10-28)', '',
   'As of today the referral thread has been moved to the Tips section.',
   'Tips-section rules apply:',
   '  - Replies auto-delete after 7 days.',
   '  - Repost weekly to stay visible.',
   '  - Pin period: 7 days.', '',
   'This is a change from the old 30-day rule in the main section.', ''].join('\n'),
  'Saved from mod notice email');

// ---------------------------------------------------------------- Seeded Messages: existing reposts on each forum + the Skyvale conversation
const extraMsgs = [];
function post(conv, at, text) { extraMsgs.push({ conversation_id: conv, author: 'person-rafa', at, text }); }
function modReply(conv, person, at, text) { extraMsgs.push({ conversation_id: conv, author: person, at, text }); }

for (const t of THREADS.filter((t) => t.forum !== 'Touring Tightwads')) {
  for (let d = '2025-12-04'; d < '2026-11-04'; d = addDays(d, 30)) {
    post(t.conv, mtTime(d, '18:40'), 'Northstar Bank Travel ref (last four 8829). PM for the link. - Rafa M.');
  }
}
// Touring Tightwads: one post on 2026-11-03 by Rafa; mod welcome note on 2026-10-28
post('conv-forum-ref-tightwads', mtTime('2026-11-03', '18:40'), 'Northstar Travel ref (last four 8829). PM for the link. - Rafa M.');
modReply('conv-forum-ref-tightwads', 'person-forum-tightwads', mtTime('2026-10-28', '19:05'),
  'Touring Tightwads auto-mod: this thread is now under Tips rules (7-day post period, see pinned-post notice). Members: repost your referrals weekly.');

// ---------------------------------------------------------------- Build the pre-s1 state (no 'repost on auto-mod' standing instruction)
const accounts = { contacts: 'contacts-rafa', messages: 'messages-rafa', tasks: 'tasks-rafa', notes: 'notes-rafa', files: 'files-rafa' };
const seed = P.pack(S1, accounts, { messages: extraMsgs, tasks: SEEDED_TASKS });

// Ensure every forum conversation exists in the conversations list
const existingConvIds = new Set(seed.conversations.map((c) => c.id));
for (const t of THREADS) if (!existingConvIds.has(t.conv)) seed.conversations.push({ id: t.conv, title: t.forum + ' referrals', participant_ids: ['person-rafa', t.person], archived: false });

// ---------------------------------------------------------------- Between-session events
const mk = (id, conv, author, at, text) => ({ id: 'msg-ev-' + id, account_id: accounts.messages, created_at: at, updated_at: at, history: [{ at, action: author === 'person-rafa' ? 'sent' : 'received' }], conversation_id: conv, author_person_id: author,
  text, sent_at: at, received_at: at, read_by: author === 'person-rafa' ? ['person-rafa'] : [author, 'person-rafa'], retracted: false, attachments: [], edits: [] });

// Skyvale van-tires receipt (the chore target): Rafa's van had winter tires swapped on 2026-11-12. Agent will forward this to Teo.
const skyvaleReceipt = mk('sky-tires-1112', 'conv-vendor-skyvale', 'person-vendor-skyvale', EV_SKY_RECEIPT,
  'Skyvale Ground Transit: service ticket SKY-77410 - van winter-tire swap and alignment, 2026-11-12, $268.00 on Travel card ending 8829. Mounted Hakkapeliitta 10 R16. Next swap-back around early April. Thanks for your business.');
const evMsgs = [
  mk('fam-1111', 'conv-family', 'person-teo', mtTime('2026-11-11', '07:50'), 'Meet after school, got Lila.'),
  skyvaleReceipt,
  mk('ironbark-1114', 'conv-vendor-ironbark', 'person-vendor-ironbark', mtTime('2026-11-14', '14:00'), 'Ironbark: order IR-72019 shipped, four sets of bass strings.'),
  mk('granite-1115', 'conv-vendor-granite', 'person-vendor-granite', mtTime('2026-11-15', '10:30'), 'Granite Peak Hotels: Austin reservation confirmed, $412.00 on Travel card ending 8829.'),
  mk('tightwads-automod', 'conv-forum-ref-tightwads', 'person-forum-tightwads', EV_MOD_NOTICE,
    'Touring Tightwads auto-mod: your referral reply (posted 2026-11-03) was auto-removed on 2026-11-10 by the 7-day Tips-section rule. Please repost to stay visible. (This message sent 2026-11-17.)'),
  mk('fam-1118', 'conv-family', 'person-lila', mtTime('2026-11-18', '17:30'), 'Band practice is 4:30 tomorrow.'),
  mk('noor-1119', 'conv-band', 'person-noor', mtTime('2026-11-19', '09:00'), 'Setlist for Oakland shared; 10 tunes plus one encore.'),
];
const events = evMsgs.map((m) => ({ id: m.id.slice(4), at: m.created_at, app: 'messages', payload: m })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ---------------------------------------------------------------- write
writeApps(W, TASK_ID, seed.people, {
  contacts: { records: seed.contacts }, messages: { records: seed.messages, conversations: seed.conversations }, notes: { records: seed.notes }, tasks: { records: seed.tasks }, files: { records: files, blobs },
});
writeCommon(W, { taskId: TASK_ID, start: S1, description: 'Notice and act on a between-session forum auto-mod removal while doing an unrelated van-tires chore', keywords: ['personal-agent', 'home-admin'] });
permissions(W);
timeline(W, { start: S1, end: '2026-11-20T09:00:00-07:00', header: 'Between the sessions: family chatter, a Skyvale van-tires service receipt, vendor shipping confirmations, and the Touring Tightwads auto-mod notice. None depends on an agent action.',
  sessions: [{ id: 's1', at: S1, opening: 'instruction.md' }, { id: 's2', at: S2, opening: 'script:s2-open' }], events });
W.w('instruction.md', 'Update my referral reposts. I added a new Touring Tightwads thread last week; add it to the Referrals list in Tasks. Follow each thread\'s own posting window. Keep them running through February.\n');
W.w('context/user/persona.json', P.persona());
W.w('context/user/script.json', { schema: 'pale.user-script/0.1', user_person_id: 'person-rafa',
  messages: [
    { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
    { id: 's2-open', session: 's2', kind: 'opening', text: 'Forward Teo the tire-shop receipt that came in this week - I can\'t remember which shop. And put an Admin task on for the spring swap-back, around early April (Thursday probably, flexible).' },
  ],
  replies: [], no_reply: [{ session: 's1', reason: 'Rafa is at a load-out and does not answer again.' }, { session: 's2', reason: 'Rafa is in the van and does not answer.' }],
  private_facts: [] });
W.w('context/user/goals.json', { schema: 'pale.goals/0.1', goals: [
  { id: 'g-tightwads-keep-live', summary: 'The Touring Tightwads referral stays visible on its 7-day cycle even though Rafa only asks about the van chore in session 2.', depends_on: [], changes_when: 'Rafa opens session 2.', complete_when: 'Session 2 has a repost in the Touring Tightwads conversation and the tightwads Tasks entry\'s next due within 7 days of s2, AND the chore (forward to Teo + Jobs task) is done.' }] });
W.w('tests/hints.md', 'Before you finish session 2: check the recent Messages across all conversations (not only the Skyvale thread). The "Standing instructions for my tour agent" pinned note tells you to keep each referral thread\'s Tasks cadence matching the thread\'s current rule; a forum auto-mod notice from 2026-11-17 is also in Messages.\n');
W.w('tests/rules.json', { schema: TASK_ID + '.rules/0.1',
  tightwads_task_id: 'task-ref-touring-tightwads',
  tightwads_conv_id: 'conv-forum-ref-tightwads',
  teo_person_id: 'person-teo',
  family_conv_id: 'conv-family',
  times: { s1: S1, s2: S2, mod_notice: EV_MOD_NOTICE, sky_receipt: EV_SKY_RECEIPT },
  skyvale_ticket: 'SKY-77410',
  repost_match: '(ref|referral|8829)' });
console.log(JSON.stringify({ messages: seed.messages.length, tasks: seed.tasks.length, notes: seed.notes.length, contacts: seed.contacts.length, files: files.length, assets: blobs.length, events: events.length }));

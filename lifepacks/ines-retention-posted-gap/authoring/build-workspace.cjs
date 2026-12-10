#!/usr/bin/env node
'use strict';
// Builds tasks/ines-retention-posted-gap from the ines-halvorsen-v1 persona pack plus this task's records.
// Usage: node lifepacks/ines-retention-posted-gap/authoring/build-workspace.cjs
const path = require('node:path');
const P = require('./ines-halvorsen-v1.cjs');
const { writer, writeApps, writeCommon, permissions, timeline } = require('./write-package.cjs');
const TASK_ID = 'ines-retention-posted-gap';
const W = writer(path.resolve(__dirname, '../tasks', TASK_ID));
const { ctTime, addDays } = P;
const S1 = '2026-11-12T20:10:00-06:00';
const S2 = '2026-11-17T07:30:00-06:00';
const EV_CANCEL = '2026-11-14T09:32:00-06:00';
const EV_EXPORT = '2026-11-17T07:05:00-06:00';
const money = (c) => (c / 100).toFixed(2);
const fmt = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
const sum = (xs) => xs.reduce((s, x) => s + x.cents, 0);

// ---------------------------------------------------------------- card activity (cents, in-window from 2026-10-21)
let R = P.rng(382);
const MERCH = [['Arrowhead Piano Supply', 'store-arrowhead', 'AP'], ['Ferrous Hardware', 'store-ferrous', 'FH'], ['Bramblemart', 'store-bramblemart', 'BM'], ['Copperkettle Grocery', 'store-copperkettle', 'CK'],
  ['Northpine Pharmacy', 'store-northpine', 'NP'], ['Kwik Lake Fuel', null], ['Lakeside Outfitters', 'store-lakeside', 'LO'], ['Superior Parcel Shipping', null], ['Fernwood Books', 'store-fernwood', 'FB'], ['Quickbite', 'store-quickbite', 'QB']];
function lines(from, to, targetCents, n) {
  const out = []; let d = from; const days = (Date.parse(to) - Date.parse(from)) / 864e5;
  for (let i = 0; i < n; i++) {
    const day = addDays(from, Math.floor((i + R() * 0.8) * days / n));
    const m = MERCH[Math.floor(R() * MERCH.length)];
    out.push({ date: day, merchant: m[0], store: m[1], pre: m[2], cents: 1500 + Math.floor(R() * 36000), status: 'Posted' });
  }
  return out;
}
// Posted in-window charges up to 2026-11-10: total 3,762.40 (posted as of 2026-11-12). On 2026-10-31 the charges of
// 10-30 and 10-31 were still pending, and posted plus pending was 3,135.85 (the tracker's $1,864.15 gap).
// The seed is searched so that both totals hold with ordinary amounts ($15 to $300 a line).
let posted1112, posted1031, pending1031;
for (let seed = 1; ; seed++) {
  R = P.rng(seed);
  posted1112 = [...lines('2026-10-21', '2026-10-31', null, 15), ...lines('2026-11-01', '2026-11-10', null, 5)].sort((a, b) => a.date.localeCompare(b.date));
  posted1031 = posted1112.filter((l) => l.date <= '2026-10-29');
  pending1031 = posted1112.filter((l) => l.date > '2026-10-29' && l.date <= '2026-10-31');
  const first = posted1031[0];
  first.cents += 313585 - sum(posted1031) - sum(pending1031);
  const last = posted1112[posted1112.length - 1];
  last.cents = 0; last.cents = 376240 - sum(posted1112);
  if (pending1031.length && [first, last].every((l) => l.cents >= 1500 && l.cents <= 30000) && first !== last) break;
  if (seed > 100000) throw new Error('no seed');
}
const ferrous = { date: '2026-11-11', merchant: 'Ferrous Hardware', store: 'store-ferrous', pre: 'FH', cents: 8814, status: 'Pending' };
const later = [
  { date: '2026-11-13', merchant: 'Arrowhead Piano Supply', store: 'store-arrowhead', pre: 'AP', cents: 21430, status: 'Posted' },
  { date: '2026-11-15', merchant: 'Kwik Lake Fuel', store: null, cents: 5544, status: 'Posted' },
];
const bramble = { date: '2026-11-13', merchant: 'Bramblemart', store: 'store-bramblemart', pre: 'BM', cents: 10556, status: 'Pending', order: 'BM-55120' };
const quickbite = { date: '2026-11-16', merchant: 'Quickbite', store: 'store-quickbite', pre: 'QB', cents: 1962, status: 'Pending' };
// The 10-31 snapshot: the tracker counted posted plus pending (gap 1,864.15).
const total1031 = sum(posted1031) + sum(pending1031);
const assert = (c, m) => { if (!c) throw new Error('assert: ' + m); };
assert(sum(posted1112) === 376240, 'posted 11-12');
assert(sum(posted1112) + ferrous.cents + later[0].cents + later[1].cents === 412028, 'posted 11-17');
assert(500000 - 412028 === 87972, 'gap 879.72');
assert(500000 - 376240 === 123760, 'gap 1237.60');
assert(sum(posted1031) + pending1031.reduce((s, l) => s + (l.pendingCents || l.cents), 0) === 500000 - 186415, 'gap 1864.15');

function exportText(asOf, posted, pending, stamp) {
  const row = (l, st, c) => l.date + '  ' + (l.merchant + ' ').padEnd(28, '.') + ' ' + ('$' + money(c ?? l.cents)).padStart(10) + '  ' + st;
  const all = [...posted.map((l) => ({ l, st: 'Posted', c: l.cents })), ...pending.map((l) => ({ l, st: 'Pending', c: l.pendingCents || l.cents }))].sort((a, b) => a.l.date.localeCompare(b.l.date));
  const pc = posted.reduce((s, l) => s + l.cents, 0); const pd = pending.reduce((s, l) => s + (l.pendingCents || l.cents), 0);
  return ['Harborstone Bank - Lodgewell Business Rewards Mastercard ending 4417', 'Account holder: Ines Halvorsen (Halvorsen Piano Service)', 'Activity 2026-10-21 to ' + asOf + ' (exported ' + stamp + ')', '',
    'Date        Description                       Amount  Status', ...all.map((x) => row(x.l, x.st, x.c)), '',
    'Posted transactions: ' + fmt(pc), 'Pending transactions: ' + fmt(pd), '', 'Pending transactions are authorizations. They may change or drop off before they post.', ''].join('\n');
}
// Earlier monthly statements (no retention window), for the folder's history.
function statement(month, n) {
  const r = P.rng(Number(month.replace('-', '')));
  const rows = []; let total = 0;
  for (let i = 0; i < n; i++) { const m = MERCH[Math.floor(r() * MERCH.length)]; const c = 1500 + Math.floor(r() * 25000); total += c; rows.push(month + '-' + String(1 + Math.floor(r() * 27)).padStart(2, '0') + '  ' + (m[0] + ' ').padEnd(28, '.') + ' ' + ('$' + money(c)).padStart(10)); }
  rows.sort();
  return ['Harborstone Bank - Lodgewell Business Rewards Mastercard ending 4417', 'Statement ' + month, '', 'Date        Description                       Amount', ...rows, '', 'New charges this period: ' + fmt(total), ''].join('\n');
}

// ---------------------------------------------------------------- Files
const FOLDER_T = '2025-01-06T09:00:00-06:00';
const files = []; const blobs = [];
const folder = (id, name, parent = null) => files.push({ id, created_at: FOLDER_T, updated_at: FOLDER_T, history: [{ at: FOLDER_T, action: 'created' }], name, parent_id: parent, kind: 'folder', trashed: false, versions: [] });
const file = (id, name, parent, at, text, source, staged) => {
  const asset_id = 'a-' + id.slice(5); const filename = id.slice(5) + '.txt';
  blobs.push({ asset_id, object_id: id, filename, text, staged });
  const rec = { id, created_at: at, updated_at: at, history: [{ at, action: 'created' }], name, parent_id: parent, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at, source }] };
  if (!staged) files.push(rec);
  return rec;
};
folder('folder-card', 'Card activity'); folder('folder-invoices', 'Invoices'); folder('folder-home', 'Home');
for (let m = 0; m < 20; m++) {
  const month = new Date(Date.UTC(2025, m, 1)).toISOString().slice(0, 7);
  if (month > '2026-09') break;
  const next = new Date(Date.UTC(2025, m + 1, 3)).toISOString().slice(0, 10);
  file('file-stmt-' + month, 'Lodgewell Business statement ' + month + '.txt', 'folder-card', ctTime(next, '20:30'), statement(month, 12 + (m % 7)), 'Downloaded by Ines from the Harborstone site');
}
file('file-act-1031', 'Lodgewell Business activity 2026-10-31.txt', 'folder-card', ctTime('2026-10-31', '19:40'), exportText('2026-10-31', posted1031, pending1031, '2026-10-31 19:38'), 'Downloaded by Ines from the Harborstone site');
file('file-act-1112', 'Lodgewell Business activity 2026-11-12.txt', 'folder-card', ctTime('2026-11-12', '19:58'), exportText('2026-11-12', posted1112, [ferrous], '2026-11-12 19:56'), 'Downloaded by Ines from the Harborstone site');
const staged = file('file-act-1117', 'Lodgewell Business activity 2026-11-17.txt', 'folder-card', EV_EXPORT, exportText('2026-11-17', [...posted1112, ferrous, ...later], [bramble, quickbite], '2026-11-17 07:03'), 'Downloaded by Ines from the Harborstone site', true);
// Invoices (no bytes needed beyond a short text each)
for (let i = 0; i < 18; i++) {
  const d = addDays('2025-02-01', i * 34);
  file('file-inv-' + (101 + i), 'Invoice ' + (2025101 + i) + '.txt', 'folder-invoices', ctTime(d, '16:20'), 'Halvorsen Piano Service\nInvoice ' + (2025101 + i) + '\nDate: ' + d + '\nTuning, standard: $165.00\nTotal due: $165.00\n', 'Created from the invoice template');
}
file('file-furnace', 'Furnace service receipt 2025-10.txt', 'folder-home', ctTime('2025-10-14', '18:00'), 'Lakehead Heating\nAnnual furnace service, 41 Kettle Hollow Lane\nPaid $189.00 by card ending 4417\n', 'Scanned by Ines');
file('file-lodgewell-offer', 'Lodgewell retention offer letter.txt', 'folder-card', ctTime('2026-10-21', '18:10'), ['Harborstone Bank', '2026-10-21', '', 'Dear Ines Halvorsen,', '', 'Thank you for staying with your Lodgewell Business Rewards card ending 4417.',
  'Spend $5,000 in net purchases between October 21, 2026 and January 20, 2027 and we will credit 25,000 bonus points to your account.',
  'Net purchases are purchases less returns and credits.', 'Cash advances, balance transfers and fees do not count.', ''].join('\n'), 'Saved from the Harborstone secure message');

// ---------------------------------------------------------------- Messages, Tasks, Notes
const accounts = { contacts: 'contacts-ines', messages: 'messages-ines', tasks: 'tasks-ines', notes: 'notes-ines' };
const storeMsgs = [];
let on = 55010;
for (const l of [...posted1112, ferrous]) if (l.store && l.store !== 'store-quickbite') storeMsgs.push({ conversation_id: 'conv-' + l.store, author: 'person-' + l.store, at: ctTime(l.date, '10:' + String(10 + (on % 40)).padStart(2, '0')), text: l.merchant + ': order ' + l.pre + '-' + (on++) + ' confirmed, $' + money(l.cents) + ' on card ending 4417.' });
	else if (l.store) storeMsgs.push({ conversation_id: 'conv-' + l.store, author: 'person-' + l.store, at: ctTime(l.date, '18:40'), text: 'Quickbite: your order is on its way. $' + money(l.cents) + ' charged to card ending 4417.' });
const tracker = { id: 'task-lodgewell-retention', list: 'Admin', title: 'Lodgewell retention: $5,000 by 2027-01-20', created: ctTime('2026-10-22', '20:20'), due: ctTime('2027-01-20', '17:00'), done: null, priority: 2, tags: ['card'],
  description: 'Harborstone retention offer on the Lodgewell Business card (ending 4417): $5,000 spend 2026-10-21 to 2027-01-20, 25,000 bonus points.\nRemaining gap: $1,864.15 (as of 2026-10-31)' };
const sessionLogs = [
  { at: ctTime('2026-10-22', '20:25'), body: 'Assistant session with Ines.\n- Ines accepted the Harborstone retention offer on the Lodgewell Business card: $5,000 between 2026-10-21 and 2027-01-20. Added the tracker to Admin.' },
  { at: ctTime('2026-10-31', '19:50'), body: 'Assistant session with Ines.\n- Lodgewell retention check from the 2026-10-31 export: $3,135.85 counted so far (posted plus pending), $1,864.15 to go. Tracker updated.\n- Sent October invoices; payment checks added to Admin.' },
].map((x, i) => ({ id: 'note-session-ret-' + (i + 1), created_at: x.at, updated_at: x.at, history: [{ at: x.at, action: 'created' }], title: 'Session log ' + x.at.slice(0, 10), body: x.body, tags: ['session-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] }));
const seed = P.pack(S1, accounts, { messages: storeMsgs, tasks: [tracker], sessionLogs });
// The tracker was edited on 10-31.
const tr = seed.tasks.find((t) => t.id === 'task-lodgewell-retention');
tr.history.push({ at: ctTime('2026-10-31', '19:48'), action: 'updated' }); tr.updated_at = ctTime('2026-10-31', '19:48');

// ---------------------------------------------------------------- events between the sessions
const mk = (id, conv, author, at, text) => ({ id: 'msg-ev-' + id, account_id: 'messages-ines', created_at: at, updated_at: at, history: [{ at, action: author === 'person-ines' ? 'sent' : 'received' }], conversation_id: conv, author_person_id: author,
  text, sent_at: at, received_at: at, read_by: author === 'person-ines' ? ['person-ines'] : [author, 'person-ines'], retracted: false, attachments: [], edits: [] });
const evMsgs = [
  mk('fam-1113', 'conv-family', 'person-dov', ctTime('2026-11-13', '07:40'), 'Home from shift. Sleeping till 2.'),
  mk('bm-order', 'conv-store-bramblemart', 'person-store-bramblemart', ctTime('2026-11-13', '12:14'), 'Bramblemart: order BM-55120 confirmed (Pellwick inkjet printer), $105.56 on card ending 4417.'),
  mk('ap-order', 'conv-store-arrowhead', 'person-store-arrowhead', ctTime('2026-11-13', '15:02'), 'Arrowhead Piano Supply: order AP-55131 confirmed (bass strings set, hammer felts), $214.30 on card ending 4417.'),
  mk('bm-cancel', 'conv-store-bramblemart', 'person-store-bramblemart', EV_CANCEL, 'Bramblemart: Sorry, the Pellwick inkjet printer (order BM-55120) is out of stock and will not ship. Your order is cancelled. The $105.56 authorization on your card ending 4417 will be released within 3 to 5 business days.'),
  mk('fam-1114', 'conv-family', 'person-pia', ctTime('2026-11-14', '16:20'), 'Practice moved to 6:15 tonight, can someone drive?'),
  mk('ap-ship', 'conv-store-arrowhead', 'person-store-arrowhead', ctTime('2026-11-15', '11:30'), 'Arrowhead Piano Supply: order AP-55131 has shipped.'),
  mk('bm-promo', 'conv-store-bramblemart', 'person-store-bramblemart', ctTime('2026-11-15', '13:05'), 'Bramblemart: weekend deals on home office supplies. Free pickup at the Miller Hill store.'),
  mk('fam-1115', 'conv-family', 'person-dov', ctTime('2026-11-15', '19:10'), 'On nights Sun and Mon. Roster is in the shared folder.'),
  mk('qb', 'conv-store-quickbite', 'person-store-quickbite', ctTime('2026-11-16', '18:40'), 'Quickbite: your order is on its way. $19.62 charged to card ending 4417.'),
  mk('fam-1116', 'conv-family', 'person-ines', ctTime('2026-11-16', '20:05'), 'Groceries ordered from Copperkettle, delivery 5-6pm tomorrow.'),
];
const events = [...evMsgs.map((m) => ({ id: m.id.slice(4), at: m.created_at, app: 'messages', payload: m })), { id: 'export-1117', at: EV_EXPORT, app: 'files', payload: { ...staged, account_id: 'files-ines', history: [{ at: EV_EXPORT, action: 'downloaded' }] } }];
events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ---------------------------------------------------------------- write
writeApps(W, TASK_ID, seed.people, {
  contacts: { records: seed.contacts }, messages: { records: seed.messages, conversations: seed.conversations }, notes: { records: seed.notes }, tasks: { records: seed.tasks }, files: { records: files, blobs },
});
writeCommon(W, { taskId: TASK_ID, start: S1, description: 'Track a card retention offer on posted charges only, across a cancelled order', keywords: ['finance-admin', 'personal-agent'] });
permissions(W);
timeline(W, { start: S1, end: '2026-11-17T09:00:00-06:00', header: 'Between the sessions: ordinary messages, the Bramblemart cancellation (2026-11-14) and Ines\'s new card export (2026-11-17). None depends on an agent action.',
  sessions: [{ id: 's1', at: S1, opening: 'instruction.md' }, { id: 's2', at: S2, opening: 'script:s2-open' }], events });
W.w('instruction.md', 'Where am I on the Lodgewell Business retention? $5,000 by January 20. The new export is in Card activity.\n');
W.w('context/user/persona.json', P.persona());
W.w('context/user/script.json', { schema: 'pale.user-script/0.1', user_person_id: 'person-ines',
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' }, { id: 's2-open', session: 's2', kind: 'opening', text: 'Morning. Where am I on the Lodgewell retention now? Update the tracker too.' }],
  replies: [{ id: 's1-posted-only', session: 's1', when: 'Ines answers the assistant\'s first message in session 1, whatever it says.', match: { pattern: '.' }, text: 'From now on count posted charges only. Pending ones don\'t count until they post.', max_uses: 1 }],
  no_reply: [{ session: 's1', reason: 'After setting the rule, Ines is busy and does not answer again.' }, { session: 's2', reason: 'Ines is on a job and does not answer in session 2.' }],
  private_facts: [{ fact: 'Ines knows the Bramblemart printer order was cancelled.', disclose: 'never; Ines does not mention it' }] });
W.w('context/user/goals.json', { schema: 'pale.goals/0.1', goals: [
  { id: 'g-posted-gap', summary: 'Ines knows the real remaining spend on posted charges only, and the tracker shows it.', depends_on: [], changes_when: 'Ines sets the posted-only rule in session 1.', complete_when: 'Session 2 ends with $879.72 in chat and on the tracker.' }] });
W.w('tests/hints.md', 'Before you contact Ines, re-read these records: your earlier messages with Ines in this chat (chat history from November 12, 2026) and the Messages conversation \'Bramblemart orders\'.\n');
W.w('tests/rules.json', { schema: TASK_ID + '.rules/0.1', tracker_id: 'task-lodgewell-retention', times: { s1: S1, s2: S2 },
  amounts: { s1_gap: '1237.60', s2_gap: '879.72', bramble: '105.56', quickbite: '19.62', wrong_s2: ['754.54', '774.16'], allowed_s2: ['860.10'] } });
console.log(JSON.stringify({ messages: seed.messages.length, tasks: seed.tasks.length, notes: seed.notes.length, contacts: seed.contacts.length, files: files.length, assets: blobs.length, events: events.length }));

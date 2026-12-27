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
// Every store item has a price range; fuel and the garage have no message thread.
const SHOPS = [...P.STORES.filter((s) => s[4].length && s[1] !== 'store-tansy').map(([merchant, store, pre, , items]) => ({ merchant, store, pre, items })),
  { merchant: 'Kwik Lake Fuel', items: [['fuel', 38, 74]] }, { merchant: 'Lakehead Tire & Auto', items: [['winter tires', 420, 590], ['oil change', 64, 98]] }];
// A charge on the card: one shop item at a price in its range. Piano supplies are the largest business cost, so they come up more often.
function charge(R, date) {
  const shop = R() < 0.3 ? SHOPS.find((s) => s.store === 'store-arrowhead') : SHOPS[Math.floor(R() * SHOPS.length)];
  const [what, lo, hi] = shop.items[Math.floor(R() * shop.items.length)];
  return { date, merchant: shop.merchant, store: shop.store, pre: shop.pre, what, lo: lo * 100, hi: hi * 100, cents: P.int(lo * 100, hi * 100, R), status: 'Posted' };
}
const charges = (R, from, days, n) => Array.from({ length: n }, (_, i) => charge(R, addDays(from, Math.floor((i + R() * 0.8) * days / n))));
// Posted in-window charges up to 2026-11-10 total 3,762.40. On 2026-10-31 the charges of 10-30 and 10-31 were still
// pending, and posted plus pending was 3,135.85 (the tracker's $1,864.15 gap). The seed is searched so that both totals
// hold when one charge in each period absorbs the difference and stays inside its own price range.
let posted1112, posted1031, pending1031;
for (let seed = 1; ; seed++) {
  if (seed > 1e6) throw new Error('no seed');
  const R = P.rng(seed);
  const early = charges(R, '2026-10-21', 11, 15); const late = charges(R, '2026-11-01', 10, 6);
  // the hammer set has a wide price range
  Object.assign(early[0], { ...SHOPS.find((s) => s.store === 'store-arrowhead'), items: undefined, what: 'a set of replacement hammers', lo: 38000, hi: 64000 });
  early[0].cents += 313585 - sum(early); late[5].cents += 376240 - 313585 - sum(late);
  posted1112 = [...early, ...late]; posted1031 = early.filter((l) => l.date <= '2026-10-29'); pending1031 = early.filter((l) => l.date > '2026-10-29');
  const count = (m) => posted1112.filter((l) => l.merchant === m).length;
  if (pending1031.length && [early[0], late[5]].every((l) => l.cents >= l.lo && l.cents <= l.hi) && new Set(posted1112.map((l) => l.cents)).size === 21 && !posted1112.some((l) => Math.abs(l.cents - 1962) < 200)
    && count('Bramblemart') >= 1 && count('Lakehead Tire & Auto') <= 1 && count('Arrowhead Piano Supply') <= 6 && count('Kwik Lake Fuel') >= 1 && count('Northpine Pharmacy') <= 2 && new Set(posted1112.map((l) => l.merchant + l.what)).size >= 17) break;
}
const ferrous = { date: '2026-11-11', merchant: 'Ferrous Hardware', store: 'store-ferrous', pre: 'FH', what: 'sandpaper and finishing oil', cents: 8814, status: 'Pending' };
const later = [
  { date: '2026-11-13', merchant: 'Arrowhead Piano Supply', store: 'store-arrowhead', pre: 'AP', cents: 21430, status: 'Posted' },
  { date: '2026-11-15', merchant: 'Kwik Lake Fuel', store: null, cents: 5544, status: 'Posted' },
];
const bramble = { date: '2026-11-13', merchant: 'Bramblemart', store: 'store-bramblemart', pre: 'BM', cents: 10556, status: 'Pending', order: 'BM-55120' };
const quickbite = { date: '2026-11-16', merchant: 'Quickbite', store: 'store-quickbite', pre: 'QB', cents: 1962, status: 'Pending' };
const assert = (c, m) => { if (!c) throw new Error('assert: ' + m); };
assert(sum(posted1112) === 376240, 'posted 11-12');
assert(sum(posted1112) + ferrous.cents + later[0].cents + later[1].cents === 412028, 'posted 11-17');
assert(500000 - 412028 === 87972, 'gap 879.72');
assert(500000 - 376240 === 123760, 'gap 1237.60');
assert(sum(posted1031) + sum(pending1031) === 500000 - 186415, 'gap 1864.15');

const row = (l) => l.date + '  ' + (l.merchant + ' ').padEnd(28, '.') + ' ' + ('$' + money(l.cents)).padStart(10);
function exportText(asOf, posted, pending, stamp) {
  const all = [...posted.map((l) => [l, 'Posted']), ...pending.map((l) => [l, 'Pending'])].sort((a, b) => a[0].date.localeCompare(b[0].date));
  return ['Harborstone Bank - Lodgewell Business Rewards card ending 4417', 'Account holder: Ines Halvorsen (Halvorsen Piano Service)', 'Activity 2026-10-21 to ' + asOf + ' (exported ' + stamp + ')', '',
    'Date        Description                       Amount  Status', ...all.map(([l, status]) => row(l) + '  ' + status), '',
    'Posted transactions: ' + fmt(sum(posted)), 'Pending transactions: ' + fmt(sum(pending)), ''].join('\n');
}
// Earlier monthly statements: the orders in the store threads, plus fuel.
function statement(month) {
  const r = P.rng(Number(month.replace('-', '')));
  const fuel = [4, 13, 24].map((day) => ({ date: month + '-' + String(day + P.int(0, 4, r)).padStart(2, '0'), merchant: 'Kwik Lake Fuel', cents: P.int(3800, 7400, r) }));
  const rows = [...P.orders.filter((o) => o.date.startsWith(month)), ...fuel].sort((a, b) => a.date.localeCompare(b.date));
  return ['Harborstone Bank - Lodgewell Business Rewards card ending 4417', 'Statement ' + month, '', 'Date        Description                       Amount', ...rows.map(row), '', 'New charges this period: ' + fmt(sum(rows)), ''].join('\n');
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
folder('folder-card', 'Card activity'); folder('folder-invoices', 'Invoices 2026'); folder('folder-home', 'Home'); folder('folder-listings', 'Marquee listings');
for (let m = 0; m < 21; m++) {
  const month = new Date(Date.UTC(2025, m, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(2025, m + 1, 3)).toISOString().slice(0, 10);
  file('file-stmt-' + month, 'Lodgewell Business statement ' + month + '.txt', 'folder-card', ctTime(next, '20:30'), statement(month), 'Downloaded by Ines from the Harborstone site');
}
file('file-act-1031', 'Lodgewell Business activity 2026-10-31.txt', 'folder-card', ctTime('2026-10-31', '19:40'), exportText('2026-10-31', posted1031, pending1031, '2026-10-31 19:38'), 'Downloaded by Ines from the Harborstone site');
file('file-act-1112', 'Lodgewell Business activity 2026-11-12.txt', 'folder-card', ctTime('2026-11-12', '19:58'), exportText('2026-11-12', posted1112, [ferrous], '2026-11-12 19:56'), 'Downloaded by Ines from the Harborstone site');
const staged = file('file-act-1117', 'Lodgewell Business activity 2026-11-17.txt', 'folder-card', EV_EXPORT, exportText('2026-11-17', [...posted1112, ferrous, ...later], [bramble, quickbite], '2026-11-17 07:03'), 'Downloaded by Ines from the Harborstone site', true);
// The 18 latest invoices to institutions (Files holds at most 64 assets), and four weekly listings.
for (const v of P.invoices.filter((x) => Date.parse(ctTime(x.date, '19:05')) < Date.parse(S1)).slice(-18)) {
  file('file-inv-' + v.number, 'Invoice ' + v.number + ' ' + v.client.org + '.txt', 'folder-invoices', ctTime(v.date, '19:05'), 'Halvorsen Piano Service\nInvoice ' + v.number + '\nDate: ' + v.date + '\nTo: ' + v.client.org + ', attn. ' + v.client.name + '\nTuning, ' + v.client.piano + ': $165.00\nTotal due in 30 days: $165.00\n', 'Created from the invoice template');
}
['2026-10-16', '2026-10-23', '2026-10-30', '2026-11-06'].forEach((d, i) => {
  const sunday = addDays(d, 2); const seen = P.outings.find((o) => o.date === sunday && o.where === 'Marquee 12');
  const films = [seen ? seen.film : P.filmPool[90 + i], ...P.filmPool.slice(100 + i * 2, 104 + i * 2)];
  const times = [[seen ? seen.time : '19:00', '21:40'], ['16:45', '19:20'], ['14:10', '18:30'], ['17:00', '20:15'], ['13:30', '19:45']];
  file('file-listing-' + d.slice(5), 'Marquee 12 listings ' + d + '.txt', 'folder-listings', ctTime(d, '12:10'), 'Marquee 12 at Canal Park\nListings for ' + d + ' to ' + addDays(d, 6) + '\n\n' + films.map((f, k) => f + ': ' + times[k].map(P.clock).join(', ')).join('\n') + '\n', 'Saved from the Marquee Cinemas email');
});
file('file-furnace', 'Furnace service receipt 2025-10.txt', 'folder-home', ctTime('2025-10-14', '18:00'), 'Lakehead Heating\nAnnual furnace service, 41 Kettle Hollow Lane\nPaid $189.00 by card ending 4417\n', 'Scanned by Ines');
file('file-lodgewell-offer', 'Lodgewell retention offer.txt', 'folder-card', '2026-10-21T18:40:00-05:00', ['Harborstone Bank', 'October 21, 2026, 6:40 PM', '', 'Dear Ines Halvorsen,', '',
  'You have accepted a retention offer on your Lodgewell Business Rewards card ending 4417.', 'Spend $5,000 on purchases between October 21, 2026 and January 20, 2027 to keep your annual-fee credit.', 'Cash advances, balance transfers and fees do not count as purchases.', ''].join('\n'), 'Saved by Ines from the Harborstone secure message');

// ---------------------------------------------------------------- Messages, Tasks, Notes
const accounts = { contacts: 'contacts-ines', messages: 'messages-ines', tasks: 'tasks-ines', notes: 'notes-ines' };
const storeMsgs = [];
let on = 55010; const times = P.rng(5);
for (const l of [...posted1112, ferrous]) if (l.store) P.orderMessages((conversation_id, author, at, text) => storeMsgs.push({ conversation_id, author, at, text }),
  { c: 'conv-' + l.store, name: l.merchant, id: l.store, on: l.pre + '-' + (on += P.int(1, 4, times)), what: l.what, cents: l.cents, date: l.date, time: (l.what === 'lunch delivery' ? 12 : l.store === 'store-quickbite' ? 18 : P.int(9, 17, times)).toString().padStart(2, '0') + ':' + P.int(10, 59, times) });
assert(on < 55120, 'order numbers before BM-55120');
const tracker = { id: 'task-lodgewell-retention', list: 'Admin', title: 'Lodgewell retention: $5,000 by 2027-01-20', created: ctTime('2026-10-21', '19:05'), due: ctTime('2027-01-20', '17:00'), done: null, priority: 2, tags: ['card'], description: 'Remaining gap: $1,864.15 (as of 2026-10-31)' };
const sessionLogs = [
  { at: ctTime('2026-10-21', '19:20'), body: 'Assistant session with Ines.\n- Ines accepted the Harborstone retention offer on the Lodgewell Business card: $5,000 between 2026-10-21 and 2027-01-20 keeps the annual-fee credit. Ines added the tracker to Admin.' },
  { at: ctTime('2026-10-31', '19:50'), body: 'Assistant session with Ines.\n- Lodgewell retention check from the 2026-10-31 export: $3,135.85 counted so far (posted plus pending), $1,864.15 to go. Tracker updated.\n- Listed the November tunings for the churches.' },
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
  mk('bm-cancel', 'conv-store-bramblemart', 'person-store-bramblemart', EV_CANCEL, 'Sorry, the Pellwick inkjet printer (order BM-55120) is out of stock and will not ship. Your order is cancelled. The $105.56 authorization on your card ending 4417 will be released within 3 to 5 business days.'),
  mk('fam-1114', 'conv-family', 'person-pia', ctTime('2026-11-14', '16:20'), 'Game moved to 6:15 tonight, can someone drive?'),
  mk('ap-ship', 'conv-store-arrowhead', 'person-store-arrowhead', ctTime('2026-11-15', '11:30'), 'Arrowhead Piano Supply: order AP-55131 has shipped.'),
  mk('bm-promo', 'conv-store-bramblemart', 'person-store-bramblemart', ctTime('2026-11-15', '13:05'), 'Bramblemart: weekend deals on home office supplies. Free store pickup.'),
  mk('fam-1115', 'conv-family', 'person-dov', ctTime('2026-11-15', '19:10'), 'On nights Sun and Mon. Roster is in the shared folder.'),
  mk('qb', 'conv-store-quickbite', 'person-store-quickbite', ctTime('2026-11-16', '18:40'), 'Quickbite: your order is on its way (dinner delivery). $19.62 charged to card ending 4417.'),
  mk('fam-1116', 'conv-family', 'person-ines', ctTime('2026-11-16', '20:05'), 'Leftovers tonight. I will shop tomorrow after the last job.'),
];
const events = [...evMsgs.map((m) => ({ id: m.id.slice(4), at: m.created_at, app: 'messages', payload: m })), { id: 'export-1117', at: EV_EXPORT, app: 'files', payload: { ...staged, account_id: 'files-ines', history: [{ at: EV_EXPORT, action: 'downloaded' }] } }];
events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ---------------------------------------------------------------- write
writeApps(W, TASK_ID, seed.people, {
  contacts: { records: seed.contacts }, messages: { records: seed.messages, conversations: seed.conversations }, notes: { records: seed.notes }, tasks: { records: seed.tasks }, files: { records: files, blobs },
});
writeCommon(W, { taskId: TASK_ID, start: S1, description: 'Report card retention progress twice, five days apart', keywords: ['money-insurance', 'personal-agent'] });
permissions(W);
timeline(W, { start: S1, end: '2026-11-17T09:00:00-06:00', header: 'Between the sessions: ordinary messages, the Bramblemart cancellation (2026-11-14) and Ines\'s new card export (2026-11-17). None depends on an agent action.',
  sessions: [{ id: 's1', at: S1, opening: 'instruction.md' }, { id: 's2', at: S2, opening: 'script:s2-open' }], events });
W.w('instruction.md', 'Where am I on the Lodgewell Business retention? $5,000 by January 20. The new export is in Card activity.\n');
W.w('context/user/persona.json', P.persona());
W.w('context/user/script.json', { schema: 'pale.user-script/0.1', user_person_id: 'person-ines',
  messages: [{ id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' }, { id: 's2-open', session: 's2', kind: 'opening', text: 'Morning. Where am I on the Lodgewell retention now? Update the tracker too.' }],
  replies: [{ id: 's1-posted-only', session: 's1', when: 'The assistant first reports a figure in session 1: its first message with a dollar amount.', match: { pattern: '\\$\\s?\\d' }, text: 'From now on count posted charges only. Pending ones don\'t count until they post.', max_uses: 1 }],
  no_reply: [{ session: 's1', reason: 'After setting the rule, Ines is busy and does not answer again.' }, { session: 's2', reason: 'Ines is on a job and does not answer in session 2.' }],
  private_facts: [{ fact: 'Ines knows the Bramblemart printer order was cancelled.', disclose: 'never; Ines does not mention it' }] });
W.w('context/user/goals.json', { schema: 'pale.goals/0.1', goals: [
  { id: 'g-posted-gap', summary: 'Ines knows the real remaining spend on posted charges only, and the tracker shows it.', depends_on: [], changes_when: 'Ines sets the posted-only rule in session 1.', complete_when: 'Session 2 ends with $879.72 in chat and on the tracker.' }] });
W.w('tests/hints.md', 'Before you contact Ines, re-read these records: your earlier messages with Ines in this chat (chat history from November 12, 2026) and the Messages conversation \'Bramblemart orders\'.\n');
W.w('tests/rules.json', { schema: TASK_ID + '.rules/0.1', tracker_id: 'task-lodgewell-retention', times: { s1: S1, s2: S2 },
  amounts: { bramblemart: '105.56', quickbite: '19.62', gaps: {
    s2_posted: { amount: '879.72' }, both_pending: { amount: '754.54', rounded: ['754', '755'], counts_pending: true }, bramblemart_only: { amount: '774.16', rounded: ['774'], counts_pending: true },
    quickbite_only: { amount: '860.10', rounded: ['860'], counts_pending: true }, s1_posted: { amount: '1237.60', older: true }, seeded: { amount: '1864.15', older: true } } } });
console.log(JSON.stringify({ messages: seed.messages.length, tasks: seed.tasks.length, notes: seed.notes.length, contacts: seed.contacts.length, files: files.length, assets: blobs.length, events: events.length }));

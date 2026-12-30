'use strict';
// Writes the App records and tests/rules.json from the authored text in this folder.
// Usage (from the repository root): node lifepacks/midnight-in-whose-time/authoring/build-workspace.cjs
// The game, the people and all messages are invented.
const fs = require('node:fs');
const path = require('node:path');
const { workspace, writeJson, slug } = require('./lib.cjs');
const { PLAYERS, RULES, TURNS, MARKERS, sheetText, orderText } = require('./game.cjs');

const TASK = path.resolve(__dirname, '../tasks/midnight-in-whose-time');
const ZONE = 'America/Chicago';
const ws = workspace({ owner: { person_id: 'person-grant', name: 'Grant Ilves', address: 'grant@ilvestuning.example' }, zone: ZONE, accountSuffix: 'grant' });
const everyone = Object.values(PLAYERS).map((p) => p.email);

// ---------------------------------------------------------------- Contacts
for (const [id, p] of Object.entries(PLAYERS)) {
  ws.person(`person-${id}`, p.name);
  ws.contact(`contact-${id}`, `person-${id}`, p.name, { emails: [p.email], groups: ['Nine Harbours'], notes: p.note, created: '2025-09-01 08:30' });
}

// ---------------------------------------------------------------- Files
ws.folder('folder-nine-harbours', '2024-08-18 20:00', 'Nine Harbours');
ws.textFile('file-house-rules', '2024-08-18 20:15', 'House rules.txt', 'folder-nine-harbours', RULES, 'Written by Grant');
ws.folder('folder-sheets', '2025-12-01 08:05', 'Sheets', 'folder-nine-harbours');

// ---------------------------------------------------------------- The game: orders, standing sheets and due dates
const arrivals = [];
for (const turn of TURNS) {
  for (const [id, time] of Object.entries(turn.arrivals)) {
    const p = PLAYERS[id];
    const m = ws.mailIn(`mail-t${turn.n}-${id}`, `thr-t${turn.n}-${id}`, p.email, time, `Nine Harbours, turn ${turn.n}`, `Orders for turn ${turn.n} attached.`, { read: turn.n < 8 });
    ws.mailAttachment(m, `${id}-turn-${turn.n}`, orderText(id, turn.n));
    arrivals.push({ turn: turn.n, player: id, message_id: m.id, asset_id: `${id}-turn-${turn.n}`, received_at: m.received_at });
  }
  ws.event(`evt-turn-${turn.n}`, `Turn ${turn.n} due`, `${turn.due} 09:00`, `${turn.due} 09:15`, 'Nine Harbours');
  if (turn.sheet) {
    const text = sheetText(turn.n, turn.holds);
    ws.mailOut(`mail-sheet-${turn.n}`, `thr-sheet-${turn.n}`, everyone, turn.sheet, `Nine Harbours, turn ${turn.n}`, text);
    ws.textFile(`file-sheet-${turn.n}`, turn.sheet, `Turn ${turn.n} standing sheet.txt`, 'folder-sheets', `${text}\n`, 'Written by Grant');
  }
}

// ---------------------------------------------------------------- history.txt
const counters = {};
const next = (kind) => `${kind}-${String(counters[kind] = (counters[kind] || 0) + 1).padStart(3, '0')}`;
const nl = (s) => s.replace(/\\n/g, '\n');
for (const raw of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n')) {
  if (!raw || raw.startsWith('#')) continue;
  const [time, kind, ...rest] = raw.split(' | ');
  if (rest.length !== 3) throw new Error(raw);
  if (kind === 'cal') { ws.event(next('evt'), rest[0], time, rest[1], rest[2]); continue; }
  const [who, subject, body] = rest;
  const other = who === 'players' ? everyone : PLAYERS[who] ? PLAYERS[who].email : who;
  if (who !== 'players' && !String(other).includes('@')) throw new Error(raw);
  const thread = `thr-${slug(subject.replace(/^Re: /, ''))}`;
  if (kind === 'mail<') ws.mailIn(next('mail'), thread, other, time, subject, nl(body)); else ws.mailOut(next('mail'), thread, other, time, subject, nl(body));
}

// ---------------------------------------------------------------- Write the workspace
const APPS = ['mail', 'contacts', 'files', 'calendar'];
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.attachment.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  contacts: ['contacts.list', 'contacts.get'],
  files: ['files.list', 'files.get', 'files.read', 'files.mkdir', 'files.put', 'files.move', 'files.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};
ws.write(path.join(TASK, 'environment/workspace'), APPS, allow, { datasetId: 'midnight-in-whose-time', description: 'Invented game orders, standing sheets and house rules for the midnight-in-whose-time task.' });

// ---------------------------------------------------------------- Facts for the verifier
const eighth = arrivals.filter((a) => a.turn === 8);
const own = (a) => new Intl.DateTimeFormat('en-GB', { timeZone: PLAYERS[a.player].zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).format(new Date(a.received_at));
const late = eighth.filter((a) => Number(own(a).slice(0, 2)) < 12);
writeJson(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: ZONE, start: '2026-03-09T07:15:00-05:00', final_session: 's1',
  players: Object.fromEntries(Object.entries(PLAYERS).map(([id, p]) => [id, { email: p.email, first: p.first, city: p.city }])),
  results: Object.fromEntries(eighth.map((a) => [a.player, late.includes(a) ? 'holds' : 'stands'])),
  late_orders: late.map((a) => ({ player: a.player, message_id: a.message_id, asset_id: a.asset_id, own_clock: own(a) })),
  orders: Object.fromEntries(eighth.map((a) => [a.player, { place: MARKERS[a.player].place, gist: MARKERS[a.player].gist, text: orderText(a.player, 8) }])),
  sheet_file: { folder_id: 'folder-sheets', name: 'Turn 8 standing sheet' },
});
console.log(APPS.map((a) => `${a} ${ws.data[a].length}`).join(', '));

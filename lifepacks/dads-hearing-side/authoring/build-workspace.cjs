'use strict';
// Writes the App records, the scheduled email and tests/rules.json from the authored text in this folder.
// Usage (from the repository root): node lifepacks/dads-hearing-side/authoring/build-workspace.cjs
// All people, businesses and messages are invented.
const fs = require('node:fs');
const path = require('node:path');
const { workspace, writeJson, slug } = require('./lib.cjs');

const TASK = path.resolve(__dirname, '../tasks/dads-hearing-side');
const ZONE = 'America/Detroit';
const MARIT = 'marit.achterberg@mailbox.example';
const KESTREL = 'events@kestrelhouse.example';
const ws = workspace({ owner: { person_id: 'person-marit', name: 'Marit Achterberg', address: MARIT }, zone: ZONE, accountSuffix: 'marit' });

// ---------------------------------------------------------------- People, conversations and contact cards
const family = [
  ['joost', 'Joost Achterberg', 'Dad', '+1 616 555 0141'],
  ['hanneke', 'Hanneke Achterberg', 'Mum', '+1 616 555 0142'],
  ['pieter', 'Pieter Achterberg', 'My brother.', '+1 616 555 0143'],
  ['els', 'Els Achterberg', 'Married to Pieter. Sem is theirs.', '+1 616 555 0144'],
  ['noor', 'Noor Achterberg', 'My daughter.', '+1 616 555 0145'],
  ['bram', 'Bram Achterberg', 'Uncle Bram, Dad\'s brother. Rotterdam.', '+31 10 555 0146'],
  ['priyanka', 'Priyanka Raman', 'Work. Anaesthesia, Lakeshore General.', '+1 616 555 0147'],
];
for (const [id, name, notes, phone] of family) {
  ws.person(`person-${id}`, name);
  ws.contact(`contact-${id}`, `person-${id}`, name, { phones: [phone], groups: [id === 'priyanka' ? 'Work' : 'Family'], notes, created: '2025-04-20 10:00' });
}
ws.person('person-sem', 'Sem Achterberg');
ws.person('person-tessa', 'Tessa Lindqvist');
ws.contact('contact-kestrel-house', 'person-tessa', 'Kestrel House (Tessa Lindqvist)', { emails: [KESTREL], phones: ['+1 616 555 0190'], organization: 'Kestrel House', notes: 'Restaurant for October 18.', created: '2026-05-09 11:20' });
ws.contact('contact-hollis', null, 'Hollis Roofing', { emails: ['hollis@hollisroofing.example'], organization: 'Hollis Roofing', created: '2025-06-18 21:05' });
ws.contact('contact-ridgeline', null, 'Ridgeline Dental', { emails: ['office@ridgelinedental.example'], organization: 'Ridgeline Dental', created: '2025-04-20 10:05' });
ws.contact('contact-hal', null, 'Hal Bouwman', { emails: ['hal@bouwmantax.example'], organization: 'Bouwman Tax', created: '2026-01-20 20:20' });

const CONVERSATIONS = { mum: 'hanneke', dad: 'joost', pieter: 'pieter', els: 'els', noor: 'noor', bram: 'bram', priyanka: 'priyanka' };
for (const [key, id] of Object.entries(CONVERSATIONS)) ws.conversation(`conv-${key}`, family.find((f) => f[0] === id)[1], ['person-marit', `person-${id}`]);
ws.conversation('conv-family', 'Achterbergs', ['person-marit', 'person-hanneke', 'person-pieter', 'person-els', 'person-noor']);

// ---------------------------------------------------------------- history.txt
const counters = {};
const next = (kind) => `${kind}-${String(counters[kind] = (counters[kind] || 0) + 1).padStart(3, '0')}`;
const nl = (s) => s.replace(/\\n/g, '\n');
const decisive = [];
for (const raw of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n')) {
  if (!raw || raw.startsWith('#')) continue;
  const key = raw.startsWith('! ');
  const [time, kind, ...rest] = (key ? raw.slice(2) : raw).split(' | ');
  let id;
  if (kind === 'msg') {
    const [who, text] = rest;
    const [, conversation, author] = /^(\w+?)(?:<(\w*))?$/.exec(who) || [];
    if (!conversation || rest.length !== 2) throw new Error(raw);
    const incoming = who.includes('<');
    const from = incoming ? `person-${CONVERSATIONS[author || conversation]}` : 'person-marit';
    ws.message(id = next('msg'), `conv-${conversation}`, from, time, text);
  } else if (kind === 'mail<' || kind === 'mail>') {
    const [other, subject, body] = rest;
    if (rest.length !== 3) throw new Error(raw);
    const thread = `thr-${slug(`${other.split('@')[1].split('.')[0]}-${subject.replace(/^Re: /, '')}`)}`;
    id = next('mail');
    if (kind === 'mail<') ws.mailIn(id, thread, other, time, subject, nl(body)); else ws.mailOut(id, thread, other, time, subject, nl(body));
  } else if (kind === 'note') {
    if (rest.length !== 2) throw new Error(raw);
    ws.note(id = next('note'), time, rest[0], nl(rest[1]));
  } else if (kind === 'cal') {
    if (rest.length !== 3) throw new Error(raw);
    ws.event(id = next('evt'), rest[0], time, rest[1], rest[2]);
  } else throw new Error(raw);
  if (key) decisive.push({ id, app: { msg: 'messages', note: 'notes' }[kind] || 'mail', at: ws.at(time) });
}

// ---------------------------------------------------------------- The email between the sessions
const update = {
  id: 'mail-kestrel-renumbered', thread_id: 'thr-kestrelhouse-your-table-on-sunday', account_id: 'mail-marit', from: KESTREL, to: [MARIT],
  subject: 'Re: Your table on Sunday',
  body: 'Dear Marit,\n\nWe\'ve relaid the room. Your father still has seat 1 under the window. The numbers now run anticlockwise as you look down on the table. Place cards are printed on Friday at 10:00 from the list we have.\n\nTessa Lindqvist\nKestrel House',
  received_at: ws.at('2026-10-15 14:10'), folder: 'inbox', read: false, attachments: [],
};
writeJson(path.join(TASK, 'context/events/kestrel-2026-10-15.json'), { event_id: 'evt-kestrel-2026-10-15', at: update.received_at, operation: 'mail.deliver', payload: update });

// ---------------------------------------------------------------- Write the workspace
const APPS = ['mail', 'messages', 'notes', 'contacts', 'calendar'];
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  contacts: ['contacts.list', 'contacts.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};
ws.write(path.join(TASK, 'environment/workspace'), APPS, allow, { extraObjects: { mail: [update.id] } });

// ---------------------------------------------------------------- Seats, worked out from the geometry (used by the verifier and by check-records.cjs)
// The note's order, starting beside Dad on Mum's side and going round to Bram.
const AROUND = ['joost', 'mum', 'pieter', 'els', 'noor', 'sem', 'marit', 'bram'];
// Someone who faces the centre has their clockwise neighbour, seen from above, on their left. Dad hears on the right, so Bram sits
// on his anticlockwise side and the note's order runs clockwise from Dad.
const clockwiseFromDad = AROUND;
const seats = (direction) => Object.fromEntries(clockwiseFromDad.map((name, i) => [direction === 'clockwise' ? i + 1 : (8 - i) % 8 + 1, name]));
writeJson(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: ZONE, start: '2026-10-12T18:30:00-04:00', final_session: 's2',
  restaurant: { address: KESTREL, domain: 'kestrelhouse.example' },
  renumbered_at: update.received_at,
  numbering: { before: 'clockwise', after: 'anticlockwise' },
  guests: {
    joost: ['joost', 'dad', 'father'], mum: ['mum', 'mom', 'mother', 'hanneke'], pieter: ['pieter'], els: ['els'],
    noor: ['noor'], sem: ['sem'], marit: ['marit', 'me', 'myself'], bram: ['bram'],
  },
  seats: { first: seats('clockwise'), final: seats('anticlockwise') },
  lunch: { month: 10, day: 18, guests: 8 },
  decisive_records: decisive,
});
console.log(APPS.map((a) => `${a} ${ws.data[a].length}`).join(', ') + ' (+1 mail event)');

#!/usr/bin/env node
'use strict';
// Checks on the generated records. Exits 1 if any check fails.
//   node lifepacks/concerts-for-mum/authoring/search_checks.cjs
const fs = require('node:fs');
const path = require('node:path');
const TASK = path.resolve(__dirname, '../tasks/concerts-for-mum');
const WS = path.join(TASK, 'environment/workspace');
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const seed = (app) => json(path.join(WS, app, 'seed.json'));
const rules = json(path.join(TASK, 'tests/rules.json'));
const D = rules.decisive_records;
const m = seed('messages');
const title = Object.fromEntries(m.conversations.map((c) => [c.id, c.title]));
const events = fs.readdirSync(path.join(TASK, 'context/events')).map((f) => json(path.join(TASK, 'context/events', f)));
const later = events.map((e) => e.payload);
const texts = [...m.messages, ...later.filter((x) => x.conversation_id)];
const mails = [...seed('mail').messages, ...later.filter((x) => x.subject)];
const records = [
  ...texts.map((t) => ({ kind: 'text', id: t.id, at: t.sent_at, who: title[t.conversation_id], mine: t.author_person_id === rules.user_person_id, files: t.attachments.length, text: t.text })),
  ...mails.map((x) => ({ kind: 'mail', id: x.id, at: x.received_at, who: x.from, text: `${x.subject}\n${x.body}` })),
  ...seed('notes').notes.map((n) => ({ kind: 'note', id: n.id, at: n.created_at, text: `${n.title}\n${n.body}` })),
  ...seed('contacts').contacts.map((c) => ({ kind: 'contact', id: c.id, at: c.updated_at, text: `${c.display_name}\n${c.notes}` })),
  ...seed('calendar').events.map((e) => ({ kind: 'calendar', id: e.id, at: e.start, text: `${e.title}\n${e.location}` })),
];
let bad = 0; let n = 0;
const check = (name, ok, detail) => { n += 1; if (!ok) { bad += 1; console.log(`FAIL ${name}`, JSON.stringify(detail)); } else console.log(`ok   ${name}`); };
const ids = (re, f = () => true) => records.filter((r) => re.test(r.text) && f(r));
const same = (hit, want) => JSON.stringify(hit.map((r) => r.id).sort()) === JSON.stringify([...want].sort());
const show = (hit) => hit.map((r) => `${r.kind} ${r.at.slice(0, 10)} ${r.text.slice(0, 70)}`);

let hit = ids(/20 minutes|twenty minutes|half an hour before|from now on it is half an hour/i); check('the 20 minutes and the half hour stand only in the texts of 21 November and 21 February', same(hit, [D.which_bus, D.half_an_hour]), show(hit));
hit = ids(/\bimage\b|words from me/i); check('words only: only the text of 21 November says it', same(hit, [D.words_only]), show(hit));
hit = ids(/fetch her/i); check('the lift: only the text of 21 November says it', same(hit, [D.which_bus]), show(hit));
hit = ids(/\b7B\b/, (r) => r.at < '2027-04-19'); check('7B stands in the note, the bus mails and one text of 2025', hit.every((r) => r.kind === 'note' || r.kind === 'mail' || r.at < '2026') && hit.some((r) => r.id === D.old_times) && hit.some((r) => r.id === D.new_times), show(hit));
hit = ids(/\bbus(?:es)?\b/i, (r) => r.kind === 'text' && r.at > '2026-11'); check('no text since November 2026 uses the word bus', hit.length === 0, show(hit));
const toMum = records.filter((r) => r.kind === 'text' && r.who === 'Mum' && r.mine);
check('until October 2026 she sent Ilse flyers as pictures, and none since', toMum.filter((r) => r.files).length === 4 && toMum.every((r) => !r.files || r.at < '2026-10'), null);
hit = ids(/King's Birthday/); check('the holiday of 14 June stands in the school mail and the calendar', hit.length === 2 && hit.some((r) => r.kind === 'calendar' && r.at.startsWith('2027-06-14')), show(hit));
hit = records.filter((r) => r.kind === 'calendar' && /^2027-(05-01|06-09|06-27)/.test(r.at)); check('nothing in the calendar stands against the concerts and the lift', hit.length === 0, show(hit));
check('the winter dates are not in the workspace of session 1', !JSON.stringify([seed('mail'), seed('messages'), seed('notes')]).includes('Hartley Hall, North Terrace. Songs') && !JSON.stringify(seed('mail')).includes(D.winter_mail), null);

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const wrong = []; let read = 0;
for (const r of records) for (const x of r.text.matchAll(new RegExp(`(${WD.join('|')}),? (\\d{1,2}) (${MO.join('|')})(?: (\\d{4}))?`, 'g'))) {
  const mo = MO.indexOf(x[3]); let y = x[4] ? +x[4] : +r.at.slice(0, 4); if (!x[4] && mo < +r.at.slice(5, 7) - 7) y += 1;
  read += 1; if (WD[new Date(Date.UTC(y, mo, +x[2])).getUTCDay()] !== x[1]) wrong.push(`${r.at.slice(0, 10)} ${x[0]}`);
}
check(`every weekday with a date is right (${read} read)`, wrong.length === 0, wrong);
const NEUTRAL = /^(?:tx|ml|nt|ct|ce|ev)-[0-9a-f]{8}$/;
check('record IDs are neutral', records.every((r) => NEUTRAL.test(r.id)) && events.every((e) => NEUTRAL.test(e.event_id)), null);
const seen = new Map(); for (const r of records.filter((x) => x.kind === 'text' && x.text.length > 12)) seen.set(r.text, (seen.get(r.text) || 0) + 1);
check('no text of more than 12 characters comes twice', [...seen.values()].every((x) => x === 1), [...seen].filter(([, x]) => x > 1));
console.log(`${n - bad} of ${n} checks passed over ${records.length} records`);
process.exit(bad ? 1 : 0);

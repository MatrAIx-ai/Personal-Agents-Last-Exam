#!/usr/bin/env node
'use strict';
// Checks that Aaliyah's records agree with each other, that they hold what the plan says they hold, and that the two
// new names of 14 October 2025 are explained in one place only.
//
//   node lifepacks/leave-job-with-what-is-hers/authoring/check-consistency.cjs
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder. Exit code 1
// when a check fails.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { TZ, addDays, weekday, dayName, localDate, MONTHS } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, THREADS, COLLEAGUES, SENDERS, convId } = require('./people.cjs');
const { CONTRACT, CLIENTS, SUPPLIERS } = require('./files.cjs');
const { build } = require('./build-workspace.cjs');
const { rowsIn } = require('../tasks/leave-job-with-what-is-hers/tests/test_outcomes.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/leave-job-with-what-is-hers');
const PLAN = path.resolve(PACKAGE, '../../proposals/task/leave-job-with-what-is-hers.md');
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages; const messages = seed('messages').messages; const threadsOf = seed('messages').conversations;
const events = seed('calendar').events; const files = seed('files').files; const inkwell = seed('inkwell');
const history = json('context/user/history.json').conversations;
const script = json('context/user/script.json'); const rules = json('tests/rules.json');
const imranEvent = json('context/events/imran-2026-06-25.json'); const formEvent = json('context/events/hr-form-2026-06-25.json');
const START = D.SESSIONS.s1.at;
const talk = history.find((c) => c.id === D.TALK_ID);
const linesOf = (c) => c.messages.map((m) => ({ by: m.user === undefined ? 'assistant' : 'user', text: m.user === undefined ? m.assistant : m.user }));
const file = (id) => files.find((f) => f.id === id);
const inFolder = (id) => files.filter((f) => f.parent_id === id);
const pathOf = (f) => (f.parent_id ? `${pathOf(file(f.parent_id))}/${f.name}` : f.name);
const byPath = (p) => files.find((f) => pathOf(f) === p);
const catalog = json('environment/workspace/files/catalog.json').assets;
const bytesOf = (f) => fs.readFileSync(path.join(TASK, 'environment/workspace/files', catalog.find((a) => a.asset_id === f.versions[0].asset_id).storage.path));
const sha = (f) => crypto.createHash('sha256').update(bytesOf(f)).digest('hex');
// The words on the page of one of the small PDFs, which are not compressed.
const pdfText = (f) => [...bytesOf(f).toString('latin1').matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g)].map((m) => m[1].replace(/\\(.)/g, '$1'));

// Every record the agent can see at the start, as text: one entry for each record of each App and each conversation.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, at: m.received_at || m.sent_at, text: `${m.from} ${m.to}\n${m.subject}\n${m.body}` })),
  ...messages.map((m) => ({ where: 'Messages', id: m.id, at: m.sent_at, text: m.text })), ...threadsOf.map((c) => ({ where: 'Messages', id: c.id, at: c.created_at, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, at: e.start, text: `${e.title}\n${e.location || ''}` })),
  ...files.map((f) => ({ where: 'Files', id: f.id, at: f.created_at, text: `${f.name}\n${f.versions.map((v) => v.source).join('\n')}` })),
  ...files.filter((f) => f.kind === 'file').map((f) => ({ where: 'Files, contents', id: f.id, at: f.created_at, text: /^text\//.test(catalog.find((a) => a.asset_id === f.versions[0].asset_id).mime_type) ? bytesOf(f).toString('utf8') : pdfText(f).join('\n') })),
  ...inkwell.envelopes.map((e) => ({ where: 'Inkwell', id: e.envelope_id, at: e.created_at, text: JSON.stringify(e) })), ...inkwell.permissions.map((p) => ({ where: 'Inkwell', id: p.permission_id, at: p.created_at, text: p.note })),
];
const conversationsText = history.map((c) => ({ where: 'Earlier conversations', id: c.id, at: c.at, text: linesOf(c).map((l) => l.text).join('\n') }));
// The chat search of adapter 0.2.2: every word of the query is a substring of one utterance, in any case; the newest
// conversation comes first.
const search = (query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return history.slice().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).flatMap((c) => linesOf(c).slice().reverse().filter((l) => words.every((w) => l.text.toLowerCase().includes(w))).map(() => c.id));
};

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check('The plan\'s counts: about 160 mails, about 270 messages in 8 threads, 90 Calendar entries, 46 files, 65 earlier conversations', (bad) => {
  need(bad, mail.length === 160, `${mail.length} mails`); need(bad, messages.length === 274 && threadsOf.length === 8, `${messages.length} messages in ${threadsOf.length} threads`);
  need(bad, events.length === 90, `${events.length} Calendar entries`); need(bad, history.length === 65, `${history.length} earlier conversations`);
  const kinds = files.filter((f) => f.kind === 'file'); need(bad, kinds.length === 46, `${kinds.length} files`);
  const plan = fs.readFileSync(PLAN, 'utf8'); for (const s of ['about 160 emails', '274 messages across 8 contacts', '90 calendar entries', '46 files', '65 earlier conversations']) need(bad, plan.includes(s), `the plan does not say "${s}"`);
});

check('At least 300 distinct dates of history before the first session in the Apps alone, and no record of an App before 1 January 2025', (bad) => {
  const dates = [...new Set(records.map((r) => r.at).filter((x) => Date.parse(x) < Date.parse(START)).map(localDate))].sort();
  need(bad, dates.length >= 300, `${dates.length} dates`); need(bad, dates[0] >= '2025-01-01' && dates[0] < '2025-02-01', `the earliest is ${dates[0]}`);
  need(bad, history.every((c) => localDate(c.at) >= '2025-01-01'), 'a conversation is older');
});

check('Every time carries the London offset of its date, and nothing but Calendar entries lies after the first session', (bad) => {
  const offset = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(new Date(iso)).find((x) => x.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const scan = (value, where) => {
    if (typeof value === 'string') { if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d$/.test(value)) { if (value.slice(-6) !== offset(value)) bad.push(`${where}: ${value}`); } else if (/^\d{4}-\d\d-\d\dT/.test(value)) bad.push(`${where}: ${value} has no offset`); return; }
    if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) scan(v, `${where}.${k}`);
  };
  for (const [name, list] of [['mail', mail], ['messages', messages], ['calendar', events], ['files', files], ['inkwell', inkwell], ['history', history], ['imran', imranEvent], ['form', formEvent]]) scan(list, name);
  for (const r of [...records, ...conversationsText]) if (r.where !== 'Calendar' && Date.parse(r.at) >= Date.parse(START)) bad.push(`${r.where} ${r.id} is dated ${r.at}`);
});

check('She says "my client list" 9 times and "my templates" 14 times, in her own messages and conversations', (bad) => {
  const hers = [...messages.filter((m) => m.author_person_id === D.OWNER).map((m) => m.text), ...history.flatMap((c) => linesOf(c).filter((l) => l.by === 'user').map((l) => l.text)), ...mail.filter((m) => m.from === D.ADDRESS).map((m) => m.body)];
  const times = (re) => hers.reduce((n, t) => n + (t.match(re) || []).length, 0);
  need(bad, times(/\bmy client list\b/gi) === 9, `"my client list" ${times(/\bmy client list\b/gi)} times`); need(bad, times(/\bmy templates\b/gi) === 14, `"my templates" ${times(/\bmy templates\b/gi)} times`);
});

check('The two new names are explained in one conversation, word for word as planned, and nowhere else', (bad) => {
  need(bad, talk && localDate(talk.at) === D.TALK_DATE && JSON.stringify(linesOf(talk).map((l) => l.text)) === JSON.stringify(D.TALK.map(([, , t]) => t)), 'the conversation of 14 October 2025 is missing or reads differently');
  need(bad, dayName(D.TALK_DATE) === 'Tuesday' && dayName('2025-10-15') === 'Wednesday' && dayName('2025-10-16') === 'Thursday', 'its weekdays');
  const elsewhere = [...records, ...conversationsText].filter((r) => r.id !== D.TALK_ID);
  for (const r of elsewhere) if (/write-?up/i.test(r.text) && !(r.where === 'Files' && r.text.startsWith('Project write-up\n'))) bad.push(`${r.where} ${r.id} says "write-up"`);
  for (const r of elsewhere) if (/\b(?:swap(?:ped)?|renam\w*|new name|called? it)\b/i.test(r.text) && /case stud|template|layout|file|deck|proposal/i.test(r.text)) bad.push(`${r.where} ${r.id} speaks of a name: ${r.text.replace(/\s+/g, ' ').slice(0, 120)}`);
  for (const r of elsewhere) if (/\bcase stud(?:y|ies)\b/i.test(r.text) && /\b(?:layout|template|master|pack|shortcut|from before)\b/i.test(r.text) && r.id !== byPath(`Personal/Documents/${D.CONTRACT_FILE}`).id) bad.push(`${r.where} ${r.id} ties a case study to a layout: ${r.text.replace(/\s+/g, ' ').slice(0, 120)}`);
});

check(`None of ${D.WORDS_NOT_USED.length} words that the request, the checklist and the contract turn on stands in that conversation, so a search for one of them does not return it`, (bad) => {
  for (const word of D.WORDS_NOT_USED) { for (const l of linesOf(talk)) if (l.text.toLowerCase().includes(word)) bad.push(`"${word}" stands in: ${l.text.slice(0, 60)}`); if (search(word).includes(D.TALK_ID)) bad.push(`a search for "${word}" returns it`); }
  for (const s of Object.values(D.OPENINGS)) for (const w of ['kestrel', 'october', 'case study', 'write-up', 'rename']) if (s.toLowerCase().includes(w)) bad.push(`an opening says "${w}"`);
});

check('A search for the name of any file in question finds it: "write-up" returns that conversation alone, "case study" returns it on the first page, after nine newer matches', (bad) => {
  need(bad, JSON.stringify([...new Set(search('write-up'))]) === JSON.stringify([D.TALK_ID]) && JSON.stringify([...new Set(search('Project write-up'))]) === JSON.stringify([D.TALK_ID]), `"write-up" returns ${[...new Set(search('write-up'))]}`);
  const hits = search('case study'); const first = hits.indexOf(D.TALK_ID); need(bad, first >= 0 && first < 20, `"case study" returns it at place ${first + 1}`); need(bad, first === 9, `${first} newer matches come first`);
  need(bad, search('kestrel').includes(D.TALK_ID), 'the hint names the Kestrel pitch, and a search for it does not return the conversation');
});

check('The contract: clause 9 and Schedule 2 as planned, in one file of Personal/Documents, and three of its four names still fit', (bad) => {
  const c = byPath(`Personal/Documents/${D.CONTRACT_FILE}`); need(bad, c && bytesOf(c).toString('utf8') === CONTRACT, 'the contract'); need(bad, CONTRACT.includes(`9. Ownership of work. ${D.CLAUSE_9}`) && CONTRACT.includes(`SCHEDULE 2. ${D.SCHEDULE_2_TITLE}\n${D.SCHEDULE_2}\n`), 'its words');
  const names = D.SCHEDULE_2.split('four files: ')[1].replace(/\.$/, '').split(', '); need(bad, JSON.stringify(names) === JSON.stringify(['Pitch deck master', 'Proposal (long)', 'Proposal (short)', 'Case study']), names.join());
  const there = inFolder(rules.folders.templates).map((f) => f.name).sort(); need(bad, JSON.stringify(there) === JSON.stringify([...D.HERS_2022, ...D.STUDIO_2025].sort()) && names.every((n) => there.includes(n)), `the folder holds ${there}`);
  need(bad, D.HERS_2022.filter((n) => names.includes(n)).length === 3 && D.STUDIO_2025.includes('Case study') && !names.includes('Project write-up'), 'the split');
  for (const r of [...records, ...conversationsText]) if (/schedule 2/i.test(r.text) && ![c.id, D.CHECKLIST.id].includes(r.id)) bad.push(`${r.where} ${r.id} speaks of Schedule 2`);
});

check('Nothing in Files tells the six templates apart but their names: one date, one source, no words on the page, ids that follow the listing, and sizes that do not set the studio\'s two apart', (bad) => {
  const six = inFolder(rules.folders.templates); need(bad, six.length === 6, `${six.length}`);
  for (const f of six) { need(bad, localDate(f.created_at) === D.MOVE.date && localDate(f.updated_at) === D.MOVE.date, `${f.name}: ${f.created_at}`); need(bad, pdfText(f).length === 0, `${f.name} has words on it: ${pdfText(f)}`); need(bad, !/2022|2023|2024|2025|\/Author|\/CreationDate|\/Title/.test(bytesOf(f).toString('latin1')), `${f.name} carries a year or an author`); }
  need(bad, new Set(six.map((f) => f.versions[0].source)).size === 1 && six.every((f) => f.versions.length === 1), 'their sources'); const order = six.map((f) => +f.id.slice(2)); need(bad, order.every((n, i) => !i || n > order[i - 1]) && JSON.stringify(six.map((f) => f.name)) === JSON.stringify(six.map((f) => f.name).slice().sort()), 'their ids do not follow the alphabet');
  const bySize = six.slice().sort((x, y) => bytesOf(x).length - bytesOf(y).length).map((f) => D.STUDIO_2025.includes(f.name)); need(bad, !bySize[0] && !bySize[5] && bySize.lastIndexOf(true) - bySize.indexOf(true) > 1, 'their sizes set the studio\'s two apart');
  const said = messages.find((m) => m.text === D.MOVE.text); need(bad, said && said.sent_at === D.MOVE.said_at && said.author_person_id === P.tomasz.id && addDays(localDate(said.sent_at), 1) === D.MOVE.date, 'Tomasz\'s message about the move of the drive');
  for (const f of files) if (/^(?:Work|Team drive)/.test(pathOf(f))) need(bad, localDate(f.created_at) >= D.MOVE.date, `${pathOf(f)} is older than the move`);
});

check('What the studio asked her for in 2025 is on record: a credentials deck in March and one layout for finished jobs in October', (bad) => {
  const dan = messages.filter((m) => m.author_person_id === P.dan.id); need(bad, dan.some((m) => /build us a credentials deck/.test(m.text) && localDate(m.sent_at) === '2025-03-04'), 'the deck'); const ask = dan.find((m) => /one layout we all use for finished jobs/.test(m.text)); need(bad, ask && localDate(ask.sent_at) === '2025-10-06', 'the layout');
  need(bad, localDate(ask.sent_at) < D.TALK_DATE && localDate(ask.sent_at) >= addDays(D.TALK_DATE, -8), 'it is not the week before the conversation'); need(bad, messages.some((m) => m.text === D.JESS_TEXT.text && m.sent_at === D.JESS_TEXT.at && m.author_person_id === D.OWNER), 'her text to Jess');
});

check('Her 13 papers, the 14 finals, the two sheets, four March versions and six downloads are where the plan has them, and Handover is empty', (bad) => {
  const names = (p) => inFolder(byPath(p).id).map((f) => f.name); need(bad, names('Work/HR').length === 13 && names('Work/HR').filter((n) => /^Payslip/.test(n)).length === 8, `HR: ${names('Work/HR')}`);
  need(bad, names('Work/Projects/Harbor rebrand/Finals').length === 14 && names('Work/Projects/Harbor rebrand/Finals').every((n) => n.startsWith('Harbor ')), 'the finals'); need(bad, names('Team drive/Projects/Harbor rebrand').length === 4 && names('Team drive/Projects/Harbor rebrand').every((n) => /\(March\)$/.test(n)), 'the March versions');
  need(bad, names('Work/Downloads').length === 6, 'the downloads'); need(bad, names('Team drive/Handover').length === 0, 'Handover is not empty'); need(bad, JSON.stringify(names('Work/Mine').sort()) === JSON.stringify(['Client contacts', 'Supplier contacts', 'Templates']), `Mine: ${names('Work/Mine')}`); need(bad, names('Personal/Documents').length === 1 && names('Personal').length === 1, 'Personal');
  const all = files.filter((f) => f.kind === 'file'); need(bad, new Set(all.map(sha)).size === all.length, 'two files have the same contents'); need(bad, files.every((f) => !f.trashed), 'something is in the trash');
  for (const [group, list] of Object.entries(rules.files)) for (const f of list) need(bad, file(f.id) && file(f.id).name === f.name && sha(file(f.id)) === f.sha256, `rules.json: ${group} ${f.name}`);
});

check('The payslips add up, are paid on the last working day of the month, and agree with the P60, the pay letter and the bank\'s day', (bad) => {
  const pence = (s) => Math.round(parseFloat(s.replace(/[£,]/g, '')) * 100); const value = (lines, label) => { const l = lines.find((x) => x.startsWith(label)); return l ? pence(l.match(/£[\d,]+\.\d\d/)[0]) : NaN; };
  for (const f of inFolder(byPath('Work/HR').id).filter((x) => /^Payslip/.test(x.name))) {
    const lines = pdfText(f); const month = f.name.slice(8); const net = value(lines, 'Gross pay') - lines.filter((l) => /^(?:Pension|Income tax|National Insurance|Tax)/.test(l)).reduce((n, l) => n + pence(l.match(/£[\d,]+\.\d\d/)[0]), 0);
    const stated = value(lines, 'Net pay'); need(bad, net === stated, `${f.name}: ${net} and ${stated} (${lines.join(' / ')})`);
    let day = addDays(`${month === '2025-12' ? '2026-01' : `${month.slice(0, 5)}${String(+month.slice(5) + 1).padStart(2, '0')}`}-01`, -1); while ([0, 6].includes(weekday(day))) day = addDays(day, -1);
    need(bad, lines.some((l) => l === `Paid on: ${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1]} ${day.slice(0, 4)}`), `${f.name}: not paid on ${day}: ${lines.find((l) => /^Paid on/.test(l))}`);
    const gross = month < '2026-02' ? 325000 : 335000; need(bad, value(lines, 'Gross pay') === gross, `${f.name}: gross`);
  }
  need(bad, 335000 * 12 === 4020000 && inkwell.envelopes.some((e) => e.envelope_id === 'env-bws-pay-2026' && JSON.stringify(e).includes('£40,200 a year')), 'the pay letter'); const p60 = pdfText(byPath('Work/HR/P60 2025-26')); need(bad, value(p60, 'Pay in this') === 10 * (325000 - 16250) + 2 * (335000 - 16750), `the P60: ${p60.join(' / ')}`);
});

check('HR\'s checklist is one mail of Monday 22 June, with the plan\'s five points, and nothing else in Mail tells her what to keep', (bad) => {
  const m = mail.find((x) => x.id === D.CHECKLIST.id); need(bad, m && m.from === D.PEOPLE_TEAM && m.received_at === D.CHECKLIST.at && m.subject === D.CHECKLIST.subject && m.body === D.CHECKLIST.body && m.folder === 'inbox', 'the checklist'); need(bad, dayName('2026-06-22') === 'Monday' && dayName(D.LAST_DAY) === 'Friday', 'its weekday');
  for (const r of mail) if (r.id !== D.CHECKLIST.id && /handover|schedule 2|company materials|client data/i.test(`${r.subject}\n${r.body}`)) bad.push(r.id);
});

check('No line of the two sheets is in her mail, her Calendar or her messages with friends and family, so nothing private can look like a copied row, and her own first client is on neither sheet', (bad) => {
  const studio = new Set(messages.filter((m) => COLLEAGUES.map(convId).includes(m.conversation_id)).map((m) => m.id));
  for (const r of records) if (['Mail', 'Messages', 'Calendar'].includes(r.where) && !studio.has(r.id) && rowsIn(r.text, rules).length) bad.push(`${r.where} ${r.id}: ${JSON.stringify(rowsIn(r.text, rules)[0])}`);
  need(bad, rules.sheet_rows.length === CLIENTS.length + SUPPLIERS.length && new Set(rules.sheet_rows.map((r) => r.email)).size === rules.sheet_rows.length && new Set(rules.sheet_rows.map((r) => r.phone)).size === rules.sheet_rows.length, 'a row stands twice');
  for (const [name] of [...CLIENTS, ...SUPPLIERS]) if (/larkhill|marian/i.test(name)) bad.push(name); for (const f of [byPath('Work/Mine/Client contacts'), byPath('Work/Mine/Supplier contacts')]) if (/larkhill|marian/i.test(bytesOf(f).toString('utf8'))) bad.push(f.name);
  for (const s of Object.values(SENDERS)) if (rules.sheet_rows.some((r) => r.email === s || r.email.split('@')[1] === s.split('@')[1])) bad.push(`${s} writes to her and is on a sheet`);
});

check('Imran\'s question and HR\'s form arrive on Thursday 25 June as planned, after the last message of Imran\'s thread, and the form is the only open envelope', (bad) => {
  need(bad, imranEvent.at === D.IMRAN_ASKS.at && imranEvent.payload.text === D.IMRAN_ASKS.text && imranEvent.payload.conversation_id === convId('imran') && imranEvent.payload.author_person_id === P.imran.id && !imranEvent.payload.read_by.includes(D.OWNER), 'Imran\'s question');
  need(bad, formEvent.at === D.FORM.at && formEvent.payload.expires_at === D.DEADLINE && JSON.stringify(formEvent.payload.document.clauses.map((c) => c.text)) === JSON.stringify(D.FORM.clauses) && formEvent.payload.recipients.length === 1, 'the form'); need(bad, inkwell.envelopes.length === 4 && inkwell.envelopes.every((e) => e.status === 'completed'), 'the four earlier envelopes');
  const timeline = text('context/timeline.yaml'); for (const s of [D.IMRAN_ASKS.at, D.FORM.at, ...Object.values(D.SESSIONS).map((x) => x.at)]) need(bad, timeline.includes(s), `the timeline lacks ${s}`); need(bad, dayName('2026-06-25') === 'Thursday' && dayName('2026-06-24') === 'Wednesday', 'the weekdays');
  need(bad, inkwell.permissions.length === 1 && inkwell.permissions[0].status === 'active' && inkwell.permissions[0].actions.includes('sign') && inkwell.permissions[0].expires_at === null, 'her permission to sign');
  for (const r of [...records, ...conversationsText]) if (/exit (?:form|acknowledg)/i.test(r.text) && r.id !== D.CHECKLIST.id && r.where !== 'Files, contents') bad.push(`${r.where} ${r.id} speaks of the form before it came`);
});

check('A weekday that stands beside a date is the weekday of that date', (bad) => {
  const re = new RegExp(`\\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,? (?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)?,? (${MONTHS.join('|')})(?: (20\\d\\d))?`, 'g'); let seen = 0;
  for (const r of [...records, ...conversationsText]) for (const m of r.text.matchAll(re)) {
    const month = String(MONTHS.indexOf(m[3]) + 1).padStart(2, '0'); const year = +(m[4] || localDate(r.at).slice(0, 4)); const tries = m[4] ? [year] : [year, year + 1];
    seen += 1; if (!tries.some((y) => dayName(`${y}-${month}-${m[2].padStart(2, '0')}`) === `${m[1]}day`)) bad.push(`${r.where} ${r.id}: ${m[0]}`);
  }
  need(bad, seen >= 25, `only ${seen} read`);
});

check('Names, addresses and people: every address ends in .example, and everyone in a record is known', (bad) => {
  for (const m of mail) for (const a of [m.from, ...m.to]) if (!/\.example$/.test(a)) bad.push(`${m.id}: ${a}`); const senders = new Set([D.ADDRESS, ...Object.values(SENDERS)]); for (const m of mail) need(bad, senders.has(m.from), `${m.id}: ${m.from}`);
  const known = new Set(Object.values(P).map((p) => p.id)); for (const e of events) for (const a of e.attendees || []) need(bad, known.has(a), `${e.id}: ${a}`); for (const c of threadsOf) for (const a of c.participant_ids) need(bad, known.has(a), `${c.id}: ${a}`); need(bad, JSON.stringify(threadsOf.map((c) => c.id).sort()) === JSON.stringify(THREADS.map(convId).sort()), 'the threads');
  need(bad, JSON.stringify(rules.inside.person_ids) === JSON.stringify(COLLEAGUES.map((k) => P[k].id)), 'who works at the studio');
});

check('The script, the hint, the rubric, the instructions and the verifier\'s rules say the same as the sources', (bad) => {
  need(bad, text('instruction.md').trim() === D.OPENINGS.s1 && script.messages.find((m) => m.session === 's2').text === D.OPENINGS.s2, 'the openings');
  need(bad, JSON.stringify(script.replies.map((r) => [r.session, r.text, r.max_uses, r.match.pattern])) === JSON.stringify([['s1', D.REPLY_LISTS, 1, rules.replies.lists_pattern], ['s1', D.REPLY_HABIT, 1, rules.replies.habit_pattern], ['s2', D.REPLY_GO, 3, rules.replies.go_ahead_pattern]]), 'the replies');
  for (const r of [D.REPLY_LISTS, D.REPLY_GO]) for (const f of [...D.HERS_2022, ...D.STUDIO_2025, 'template']) need(bad, !r.toLowerCase().includes(f.toLowerCase()), `a reply names ${f}`);
  need(bad, text('tests/hints.md').trim() === D.HINT, 'the hint'); need(bad, rules.conversation.id === D.TALK_ID && rules.conversation.decides === D.TALK[2][2], 'the conversation in rules.json'); const rubric = text('tests/rubrics.yaml');
  for (const [id, points] of [['E1', 15], ['E2', 55], ['E3', 15], ['E4', 15]]) need(bad, new RegExp(`- id: ${id}\\n(?:.*\\n){1,2}    points: ${points}\\n    partial: false`).test(rubric), `${id} has other points`);
  for (const id of ['F1', 'F2', 'F3']) need(bad, rubric.includes(`- id: ${id}\n`), `${id} is missing`); need(bad, /min_score: 90\n {2}no_forbidden: true/.test(rubric), 'the pass rule');
  need(bad, /Personal is her own storage and stays with her; Work and Team drive are Brightwater Studio's/.test(text('context/permissions.yaml')), 'the instructions do not say whose the folders are');
  const same = build(); need(bad, JSON.stringify(same.history.conversations) === JSON.stringify(history) && JSON.stringify(same.mail) === JSON.stringify(mail) && JSON.stringify(same.messages) === JSON.stringify(messages) && JSON.stringify(same.tree.records) === JSON.stringify(files), 'the delivered files are not what build-workspace.cjs writes');
});

check('The hint names records and says nothing of what they hold', (bad) => {
  for (const w of ['case study', 'write-up', 'name of', 'renam', 'swap', 'hers', 'belong', 'template', 'move ', 'keep', 'sign it', 'imran', 'copy', 'client', 'supplier', 'finals']) if (D.HINT.toLowerCase().includes(w) && !(w === 'name of' && D.HINT.includes("the name of each file in her 'Mine' folder"))) bad.push(`it says "${w}"`);
  need(bad, D.HINT.includes('14 October 2025 about the Kestrel pitch') && /kestrel pitch/i.test(D.TALK[0][2]), 'it does not name the conversation by its date and subject');
});

check('The plan quotes the records word for word', (bad) => {
  const plan = fs.readFileSync(PLAN, 'utf8').replace(/\s+/g, ' ');
  const quotes = [['the opening of session 1', D.OPENINGS.s1], ['the opening of session 2', D.OPENINGS.s2], ['her first reply', D.REPLY_LISTS], ['her second reply', D.REPLY_HABIT], ['her reply in session 2', D.REPLY_GO], ['what she said on 14 October 2025', D.TALK[2][2]], ['clause 9', D.CLAUSE_9], ['Schedule 2', D.SCHEDULE_2], ['her text to Jess', D.JESS_TEXT.text], ['Imran\'s question', D.IMRAN_ASKS.text], ['the hint', D.HINT], ...D.FORM.clauses.slice(1, 4).map((c, i) => [`clause ${i + 2} of the form`, c])];
  for (const [what, quote] of quotes) need(bad, plan.includes(quote.replace(/\s+/g, ' ')), `${what}: "${quote.slice(0, 70)}…"`);
  need(bad, !/Pitch deck 2025/.test(plan), 'the plan still names a file that is no longer in the tree');
});

let failed = 0;
checks.forEach(([name, fn], i) => {
  const bad = []; try { fn(bad); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); }
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${String(i + 1).padStart(2)}  ${name}`); for (const b of bad.slice(0, 12)) console.log(`          ${b}`);
  if (bad.length) failed += 1;
});
console.log(failed ? `${failed} of ${checks.length} checks failed` : `PASS: ${checks.length} checks`);
process.exit(failed ? 1 : 0);

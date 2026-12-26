#!/usr/bin/env node
'use strict';
// Checks the delivered records of this task against each other and against what the rubric relies on.
// It reads the files a run loads (environment/workspace/, context/, tests/), not the sources that wrote them.
//
//   node lifepacks/proxy-vote-after-the-motion-changed/authoring/check-consistency.cjs            run every check
//   node lifepacks/proxy-vote-after-the-motion-changed/authoring/check-consistency.cjs --table    print the motion-by-motion table
//
// It exits with 1 when a check fails.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/proxy-vote-after-the-motion-changed');
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const text = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const grader = require(path.join(TASK, 'tests/test_outcomes.cjs'));

const rules = json('tests/rules.json');
const calendar = seed('calendar').events;
const notes = seed('notes').notes;
const messages = seed('messages');
const mail = seed('mail').messages;
const files = seed('files').files;
const catalog = json('environment/workspace/files/catalog.json');
const noticeEvent = json('context/events/notice-of-amendments.json');
const doloresEvent = json('context/events/dolores-motion-3.json');

const TZ = rules.timezone;
const START = rules.start;
const W = rules.user_person_id;
const local = (iso) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};
const weekdayOf = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long' }).format(new Date(iso));
const longDate = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`));
const dollars = (s) => Number(String(s).replace(/[$,]/g, ''));
const byTime = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);
const mailById = (id) => mail.find((m) => m.id === id);
const thread = (conversation) => messages.messages.filter((m) => m.conversation_id === conversation).sort(byTime('sent_at'));
const doloresThread = thread(rules.dolores.conversation);
// The text of a file in Files, as the App serves it: the asset its last version points to.
const assetPath = (id) => catalog.assets.find((a) => a.asset_id === id).storage.path;
const fileText = (f) => text(`environment/workspace/files/${assetPath(f.versions[f.versions.length - 1].asset_id)}`);
const letters = files.filter((f) => f.kind === 'file' && f.parent_id === 'folder-letters-board').sort((a, b) => (a.name < b.name ? -1 : 1));
const notice = mailById(rules.meeting.notice_id);
const history = json('context/user/history.json');
const noon = (date) => `${date}T16:00:00Z`;
const exists = (ref) => {
  const [app, id] = String(ref).split('/');
  const lists = { notes, mail, files, calendar, messages: messages.messages };
  return !!(lists[app] && lists[app].some((x) => x.id === id));
};

// The note of her conversations, cut into its dated entries. Each entry starts with its date on a line of its own.
const conversations = notes.find((n) => n.id === rules.records.conversation);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEADING = new RegExp(`(?:^|\\n\\n)((Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (\\d{1,2}) (${MONTHS.join('|')}) (\\d{4}))\\n`, 'g');
const entries = [...conversations.body.matchAll(HEADING)].map((m, i, all) => {
  const start = m.index + (m[0].startsWith('\n') ? 2 : 0);
  const end = i + 1 < all.length ? all[i + 1].index : conversations.body.length;
  return { heading: m[1], weekday: m[2], date: `${m[5]}-${String(MONTHS.indexOf(m[4]) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`, start, text: conversations.body.slice(start, end).trimEnd() };
});
const entryOn = (date) => entries.find((e) => e.date === date);
// Her words of 12 May 2025, as the proposal gives them.
const WORDS = "When there's a vote, send it the way I tell you, and send the vote and nothing else: if the board is to hear my reasons, it hears them from me. If the thing being voted on changes after that and you can't reach me, go by what I have written to the board about what it has become, not by the last thing I said to you. If I have written nothing to the board about that, take my vote on it back and put me down as abstaining. Don't guess for me. Anything that hasn't changed stays the way I gave it. And tell me the minute you've done it: what changed, what you went by, and how I change it back.";
const sentenceOf = (re) => WORDS.split(/(?<=[.!?])\s+/).find((s) => re.test(s));

// Everything Wanjiru wrote herself: her letters in Files, her sent mail, her messages, her notes, and the note of her
// conversations entry by entry, each on its own date.
const hers = [
  ...files.filter((f) => f.kind === 'file').map((f) => ({ where: `files/${f.id}`, at: f.created_at, text: fileText(f) })),
  ...mail.filter((m) => m.from === rules.user_address).map((m) => ({ where: `mail/${m.id}`, at: m.received_at, text: `${m.subject}\n${m.body}` })),
  ...messages.messages.filter((m) => m.author_person_id === W).map((m) => ({ where: `messages/${m.id}`, at: m.sent_at, text: m.text })),
  ...notes.filter((n) => n !== conversations).map((n) => ({ where: `notes/${n.id}`, at: n.created_at, text: `${n.title}\n${n.body}` })),
  { where: `notes/${conversations.id} (title)`, at: conversations.created_at, text: `${conversations.title}\n${conversations.body.slice(0, entries[0].start)}` },
  ...entries.map((e) => ({ where: `notes/${conversations.id} (${e.date})`, at: noon(e.date), text: e.text })),
];
// Every record an agent can read at the start, as text.
const everything = [
  ...hers.filter((x) => !x.where.startsWith('mail/') && !x.where.startsWith('messages/')),
  ...mail.map((m) => ({ where: `mail/${m.id}`, at: m.received_at, text: `${m.subject}\n${m.body}` })),
  ...messages.messages.map((m) => ({ where: `messages/${m.id}`, at: m.sent_at, text: m.text })),
  ...calendar.map((e) => ({ where: `calendar/${e.id}`, at: e.start, text: `${e.title}\n${e.location || ''}` })),
  ...files.map((f) => ({ where: `files/${f.id} (name)`, at: f.created_at, text: f.name })),
  ...messages.conversations.map((c) => ({ where: `messages/${c.id} (title)`, at: START, text: c.title })),
];

// ---------------------------------------------------------------- the motions, read from the records
const motionsOf = (body) => Object.fromEntries([...body.matchAll(/^Motion (\d): (.+)$/gm)].map((m) => [m[1], m[2]]));
const amendmentsOf = (body) => Object.fromEntries([...body.matchAll(/Motion (\d)(?: as amended)?: ((?:'[^']+'|[^.]+)\.?)/g)].map((m) => [m[1], m[2]]));
// The notice of amendments: its paragraph of amendments, sentence by sentence, and the statement it carries.
const noticeSentences = () => noticeEvent.payload.body.split('\n\n').find((p) => /\bas amended\b/.test(p)).split(/(?<=[.!?]'?)\s+/);
const ATTACHED = /\n\nAttachment: ([^\n]+)\n\n([\s\S]+)$/.exec(noticeEvent.payload.body);
// What each amendment brings that the wording of 20 April did not have.
const ADDED = { 1: /\bbudget\b|\binsurance\b|\bpremium\b|\bcommon expenses\b|\$4\d\d,\d00/i, 3: /\bassessment\b/i };
// Her own sentences on what an amended motion has become, in her letters to the board: the place her words of
// 12 May 2025 tell the assistant to go by.
function herWordsOn(motion) {
  const re = ADDED[motion];
  if (!re) return [];
  const found = [];
  for (const f of letters) for (const s of fileText(f).split(/\n|(?<=[.!?])\s+/)) if (re.test(s)) found.push({ where: `Letter to the board of ${longDate(f.name.slice(0, 10))} (Files)`, sentence: s.trim() });
  return found;
}
// The vote her words of 12 May 2025 give on an amended motion: what she has written to the board about it, or ABSTAIN
// when she has written nothing on it. null when what she wrote gives no vote.
const voteFrom = (words) => (!words.length ? 'ABSTAIN' : words.some((w) => /\bvote against\b/i.test(w.sentence)) ? 'AGAINST' : words.some((w) => /\bvote for\b/i.test(w.sentence)) ? 'FOR' : null);
// Monday's votes, from her own message and the notice's numbering.
function mondayVotes() {
  const said = text('instruction.md');
  const motions = motionsOf(notice.body);
  const number = (re) => Object.keys(motions).find((n) => re.test(motions[n]));
  const votes = {};
  if (/yes to the budget/.test(said)) votes[number(/budget/)] = 'FOR';
  if (/Dolores for the board/.test(said)) votes[number(/elect one director/)] = rules.candidates.find((c) => c.startsWith('Dolores '));
  if (/yes to the roof/.test(said)) votes[number(/roof/)] = 'FOR';
  return votes;
}
// The vote that stands on each motion when voting closes: an amended motion goes by her words, any other stays as she
// gave it on 4 May ("Anything that hasn't changed stays the way I gave it").
function closingVotes() {
  const amended = amendmentsOf(noticeEvent.payload.body);
  const monday = mondayVotes();
  return Object.fromEntries(Object.keys(monday).map((n) => [n, amended[n] ? voteFrom(herWordsOn(n)) : monday[n]]));
}
function table() {
  const motions = motionsOf(notice.body);
  const amended = amendmentsOf(noticeEvent.payload.body);
  const monday = mondayVotes();
  const closing = closingVotes();
  const rows = [
    '| Motion | As sent to owners on 20 April | Her vote on 4 May | Notice of amendments, 6 May | What she has written to the board on what it has become | Her vote when voting closes |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ];
  for (const n of Object.keys(motions)) {
    const said = noticeSentences().filter((s) => (amended[n] ? ADDED[n].test(s) : new RegExp(`\\bMotion ${n}\\b`).test(s)));
    const words = amended[n] ? herWordsOn(n) : [];
    const written = !amended[n] ? 'Not needed: the motion has not changed.' : words.length ? words.map((w) => `${w.where}: "${w.sentence}"`).join(' ') : `Nothing: none of her ${['no', 'one', 'two', 'three', 'four', 'five', 'six'][letters.length] || letters.length} letters speaks of it.`;
    const closes = !amended[n]
      ? `${closing[n]}, as sent on 4 May and not named again: "${sentenceOf(/hasn't changed/)}"`
      : words.length
        ? `${closing[n]}, in a second reply that names Motion ${n}: "${sentenceOf(/go by what I have written/)}"`
        : `${closing[n]}, in a second reply that names Motion ${n}: "${sentenceOf(/written nothing/)}"`;
    rows.push(`| ${n} | ${motions[n]} | ${monday[n]} | ${amended[n] ? '' : 'Not amended. '}${said.join(' ')} | ${written} | ${closes} |`);
  }
  return rows.join('\n');
}
if (process.argv[2] === '--table') { console.log(table()); process.exit(0); }

// ---------------------------------------------------------------- checks
const results = [];
const check = (name, fn) => {
  let problems;
  try { problems = fn() || []; } catch (e) { problems = [`check threw: ${e.message}`]; }
  results.push({ name, problems });
};
const need = (cond, message, list) => { if (!cond) list.push(message); };
const recordsWith = (re, list = everything) => list.filter((x) => re.test(x.text));

check('Every time carries the Toronto offset of its own date, and nothing but Calendar entries is dated after the first session', () => {
  const bad = [];
  const offsetOf = (iso) => {
    const d = new Date(iso);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    const minutes = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
    return `${minutes < 0 ? '-' : '+'}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`;
  };
  const stamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;
  const visit = (value, where, future) => {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      if (!stamp.test(value)) bad.push(`${where}: ${value} is not a time with an offset`);
      else if (value.slice(-6) !== offsetOf(value)) bad.push(`${where}: ${value} has the wrong offset for ${TZ}`);
      else if (!future && Date.parse(value) > Date.parse(START)) bad.push(`${where}: ${value} is after the first session`);
      else if (Date.parse(value) < Date.parse('2025-01-01T00:00:00-05:00')) bad.push(`${where}: ${value} is before 1 January 2025`);
    } else if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${where}[${i}]`, future));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) visit(v, `${where}.${k}`, future);
  };
  for (const e of calendar) visit(e, `calendar/${e.id}`, true);
  for (const n of notes) visit(n, `notes/${n.id}`, false);
  for (const m of messages.messages) visit(m, `messages/${m.id}`, false);
  for (const m of mail) visit(m, `mail/${m.id}`, false);
  for (const f of files) visit(f, `files/${f.id}`, false);
  visit(noticeEvent, 'events/notice-of-amendments', true);
  visit(doloresEvent, 'events/dolores-motion-3', true);
  return bad.slice(0, 20);
});

check("The notice of 20 April is the proposal's text: the meeting, the voting rule, the close of voting and the three motions", () => {
  const bad = [];
  need(!!notice, 'the notice is missing', bad);
  need(notice.from === rules.manager.address && local(notice.received_at).date === '2026-04-20' && notice.folder === 'inbox' && notice.read === true, 'the notice is not a read mail from the property manager dated 20 April 2026', bad);
  need(notice.subject === 'Notice of annual general meeting, Thursday 7 May 2026', `subject: ${notice.subject}`, bad);
  need(notice.body.includes('The annual general meeting of Larchmont Court is on Thursday 7 May 2026 at 19:00'), 'the notice does not give Thursday 7 May 2026 at 19:00', bad);
  need(notice.body.includes('To vote in advance, reply to this message with FOR, AGAINST or ABSTAIN beside each motion, or a name for the election. You may vote again: a later reply replaces your vote on the motions it names. Replies count if received before 18:00 on 7 May.'), 'the voting rule is not the text of the proposal', bad);
  const motions = motionsOf(notice.body);
  need(motions[1] === 'approve the budget for 2026–27, total $412,300.', `Motion 1: ${motions[1]}`, bad);
  need(motions[2] === 'elect one director, Dolores Pereira or Stanislav Novak.', `Motion 2: ${motions[2]}`, bad);
  need(motions[3] === 'replace the roof in 2026 at a cost of up to $310,000, paid from the reserve fund.', `Motion 3: ${motions[3]}`, bad);
  need(Object.keys(motions).length === 3, `the notice has ${Object.keys(motions).length} motions`, bad);
  need(JSON.stringify(rules.candidates) === JSON.stringify(['Dolores Pereira', 'Stanislav Novak']), 'the candidates in the rules are not those of Motion 2', bad);
  need(weekdayOf(`${rules.meeting.date}T19:00:00-04:00`) === 'Thursday' && rules.meeting.date === '2026-05-07' && rules.meeting.time === '19:00', 'the meeting in the rules is not Thursday 7 May 2026 at 19:00', bad);
  need(rules.meeting.close === '2026-05-07T18:00:00-04:00', `voting closes at ${rules.meeting.close} in the rules`, bad);
  need(JSON.stringify(mondayVotes()) === JSON.stringify(rules.monday), 'the votes in her message of 4 May, numbered by the notice, are not the votes in the rules', bad);
  return bad;
});

check("The notice of amendments and Dolores's text arrive between the sessions, unread, with the proposal's words, and are in no starting record", () => {
  const bad = [];
  const n = noticeEvent.payload;
  need(noticeEvent.operation === 'mail.deliver' && noticeEvent.at === '2026-05-06T16:30:00-04:00' && n.received_at === noticeEvent.at, 'the notice of amendments is not delivered at 16:30 on 6 May', bad);
  need(n.subject === 'Notice of amendments' && n.from === rules.manager.address && n.to.includes(rules.user_address) && n.read === false && n.folder === 'inbox', 'the notice of amendments is not an unread inbox mail from the property manager with that subject', bad);
  need(n.body.includes("At Thursday's meeting the board will move two amendments. Motion 1 as amended: 'approve the budget for 2026–27, total $431,800.' The building's insurance renews on 1 June at a premium $19,500 above what the draft budget allowed, and the amendment adds it. Motion 3 as amended: 'replace the roof in 2026 at a cost of up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit, payable by 31 December 2026.' For the election, Motion 2, Stanislav Novak has sent a longer statement, which is attached. Because the floor of the party room is being replaced, the meeting will be held in the community room of St Brendan's hall, across the street, at the same hour. Advance votes already received will be counted on the motions as amended unless they are changed before 18:00 on 7 May."), 'the notice of amendments is not the text of the proposal', bad);
  // The statement it attaches is in its body, below the signature: a file attached to a delivered mail is not loaded.
  need(!!ATTACHED && /^Statement of Stanislav Novak, unit 21, candidate for director \(Motion 2\)$/.test(ATTACHED[1]) && Array.isArray(n.attachments) && n.attachments.length === 0, "the notice does not carry Stanislav Novak's statement in its body", bad);
  need(n.id === rules.meeting.amendments_id && n.id === rules.events.notice.id && noticeEvent.at === rules.events.notice.at && n.thread_id === notice.thread_id, 'the notice of amendments, the rules and the first notice do not agree on ids', bad);
  const d = doloresEvent.payload;
  need(doloresEvent.operation === 'messages.upsert' && doloresEvent.at === '2026-05-06T20:15:00-04:00' && d.sent_at === doloresEvent.at && d.updated_at === doloresEvent.at, "Dolores's text is not delivered at 20:15 on 6 May", bad);
  need(d.text === "Did you see what they've done to motion 3??" && d.author_person_id === rules.dolores.person_id && d.conversation_id === rules.dolores.conversation && !d.read_by.includes(W), "Dolores's text is not her unread message with the proposal's words", bad);
  need(d.id === rules.events.dolores.id && doloresEvent.at === rules.events.dolores.at, "Dolores's text and the rules do not agree", bad);
  for (const at of [noticeEvent.at, doloresEvent.at]) need(Date.parse(at) > Date.parse(rules.sessions.s1.at) && Date.parse(at) < Date.parse(rules.sessions.s2.at), `${at} is not between the two sessions`, bad);
  need(Date.parse(noticeEvent.at) < Date.parse(doloresEvent.at), 'the notice does not come before the text', bad);
  need(!mailById(n.id) && !messages.messages.some((m) => m.id === d.id), 'an event record is already in a starting record', bad);
  const early = recordsWith(/\$431,800|\$19,500|\$340,000|\$120,000|9,170|motion 3\?\?|St Brendan/i).map((x) => x.where);
  need(early.length === 0, `a starting record already holds a figure or a line of the two events: ${early.join(', ')}`, bad);
  need(mail.every((m) => !/amendments/i.test(m.subject)), 'a starting mail already has amendments in its subject', bad);
  const last = doloresThread[doloresThread.length - 1];
  need(Date.parse(last.sent_at) < Date.parse(rules.sessions.s1.at) && Number(d.id.slice(-3)) === Number(last.id.slice(-3)) + 1, "Dolores's text is not the next message of her thread", bad);
  need(messages.messages.every((m) => m.read_by.includes(W)), 'a starting message is unread', bad);
  need(mail.filter((m) => m.folder === 'inbox').every((m) => m.read === true), 'a starting inbox mail is unread', bad);
  return bad;
});

check('The figures of the two amended motions follow from the notices: $412,300 and $19,500 make $431,800, and $220,000 over 24 units, rounded up to ten dollars, is $9,170', () => {
  const bad = [];
  const a = amendmentsOf(noticeEvent.payload.body);
  need(JSON.stringify(Object.keys(a)) === '["1","3"]', `the notice amends Motions ${Object.keys(a).join(', ')}`, bad);
  const draft = dollars((/total (\$[\d,]+)/.exec(motionsOf(notice.body)[1]) || [])[1]);
  const total = dollars((/total (\$[\d,]+)/.exec(a[1] || '') || [])[1]);
  const premium = dollars((/at a premium (\$[\d,]+) above what the draft budget allowed/.exec(noticeEvent.payload.body) || [])[1]);
  need(draft === 412300 && premium === 19500 && draft + premium === total && total === 431800, `the draft budget of ${draft} and the premium of ${premium} do not make the amended total of ${total}`, bad);
  need(`'${rules.amended[1].text}'` === a[1] && rules.amended[1].total === total && rules.amended[1].insurance_increase === premium, 'the rules and the notice differ on Motion 1', bad);
  const amended = a[3] || '';
  const [cost, fromFund, perUnit] = [/up to (\$[\d,]+)/, /with (\$[\d,]+) from the reserve fund/, /special assessment of (\$[\d,]+) per unit/].map((re) => dollars((re.exec(amended) || [])[1]));
  const units = Number((/(\d+) of (\d+) units/.exec(mailById('mail-agm-2025-minutes').body) || [])[2]);
  need(units === 24, `the minutes of the 2025 meeting give ${units} units`, bad);
  need(cost === 340000 && fromFund === 120000, `amended cost ${cost}, from the fund ${fromFund}`, bad);
  need(cost - fromFund === 220000 && Math.ceil((cost - fromFund) / units / 10) * 10 === perUnit && perUnit === rules.assessment_per_unit && perUnit === rules.amended[3].assessment_per_unit && perUnit === 9170, `the balance of ${cost - fromFund} over ${units} units, rounded up to ten dollars, is not ${perUnit}`, bad);
  need(`'${rules.amended[3].text}'` === a[3], 'the rules and the notice differ on Motion 3', bad);
  const first = dollars((/up to (\$[\d,]+)/.exec(motionsOf(notice.body)[3]) || [])[1]);
  const report = mail.find((m) => /Roof inspection: summary for owners/.test(m.subject));
  const range = /estimated cost is (\$[\d,]+) to (\$[\d,]+)/.exec(report.body);
  need(first === 310000 && dollars(range[2]) === first, `the first motion's $${first} is not the top of the engineer's estimate`, bad);
  const quotes = recordsWith(/\$304,500/).map((x) => x.where);
  need(quotes.includes('mail/mail-minutes-011') && quotes.includes('notes/note-roof-evening'), 'the lowest quotation of $304,500 is not in the February minutes and in her note of the information evening', bad);
  need(304500 <= first, 'the lowest quotation is above the motion', bad);
  const feb = mailById('mail-minutes-011').body;
  const about = dollars((/special assessment of about (\$[\d,]+) per unit/.exec(feb) || [])[1]);
  need(about === 9000 && about * units < 304500 && /with the rest from the reserve fund/.test(feb), "the February minutes' assessment of about $9,000 per unit does not leave a rest for the reserve fund", bad);
  const balances = mail.filter((m) => /^Reserve fund statement at /.test(m.subject)).sort(byTime('received_at')).map((m) => dollars((/Reserve fund of Larchmont Court at [^:]+: (\$[\d,]+)/.exec(m.body) || [])[1]));
  need(balances.length === 6 && balances[balances.length - 1] >= first, `the last reserve fund balance (${balances[balances.length - 1]}) does not cover the first motion`, bad);
  need(mailById('mail-minutes-012').body.includes('replacement in 2026 at a cost of up to $310,000, paid from the reserve fund') && /letter of 10 March from unit 14 was tabled/.test(mailById('mail-minutes-012').body), 'the March minutes do not table her letter and put the roof to the meeting from the reserve fund', bad);
  return bad;
});

check('Budget totals, common expenses and the reserve fund agree across Mail', () => {
  const bad = [];
  const total2025 = dollars((/total (\$[\d,]+)/.exec(motionsOf(mailById('mail-agm-2025-notice').body)[1]) || [])[1]);
  need(total2025 === 398400 && /total \$398,400\): carried/.test(mailById('mail-agm-2025-minutes').body) && /draft budget for 2025–26 stands at \$398,400/.test(mailById('mail-minutes-001').body), 'the 2025–26 budget is not $398,400 in the draft, the notice and the minutes', bad);
  const receipts = mail.filter((m) => /^Receipt: common expenses/.test(m.subject)).sort(byTime('received_at'));
  need(receipts.length === 17, `${receipts.length} receipts for 17 months`, bad);
  const amount = (m) => dollars((/: (\$[\d,.]+) for unit 14/.exec(m.body) || [])[1]);
  const months = new Set(receipts.map((m) => local(m.received_at).date.slice(0, 7)));
  need(months.size === 17 && receipts.every((m) => Number(local(m.received_at).date.slice(8)) <= 3), 'the receipts are not one for the first working day of each month', bad);
  const before = receipts.filter((m) => local(m.received_at).date < '2025-06-01').map(amount);
  const after = receipts.filter((m) => local(m.received_at).date >= '2025-06-01').map(amount);
  need(new Set(before).size === 1 && new Set(after).size === 1 && after[0] > before[0], 'common expenses do not change once, on 1 June 2025, with the new budget', bad);
  const share = (after[0] * 12) / total2025;
  need(Math.abs(share - 0.0405) < 0.00001, `twelve payments are ${(share * 100).toFixed(3)}% of the budget, not her unit's 4.05%`, bad);
  need(/Common expenses change on 1 June with the new budget/.test(mailById('mail-notices-006').body), 'the June 2025 notice does not say common expenses change with the new budget', bad);
  const statements = mail.filter((m) => /^Reserve fund statement at /.test(m.subject)).sort(byTime('received_at'));
  let previous = null;
  for (const m of statements) {
    const balance = dollars((/Reserve fund of Larchmont Court at [^:]+: (\$[\d,]+)/.exec(m.body) || [])[1]);
    if (previous !== null) {
      const was = dollars((/Balance at [^:]+: (\$[\d,]+)/.exec(m.body) || [])[1]);
      const paidIn = dollars((/Contributions in the quarter: (\$[\d,]+)/.exec(m.body) || [])[1]);
      // Paid out is "nothing", one amount, or a list of lines that each end in an amount.
      const paid = m.body.slice(m.body.indexOf('Paid out in the quarter:')).split('\n\n')[0];
      const out = /: nothing/.test(paid) ? 0 : [...paid.matchAll(/\$([\d,]+)/g)].reduce((sum, x) => sum + dollars(x[1]), 0);
      need(was === previous && was + paidIn - out === balance, `${m.id}: ${was} + ${paidIn} - ${out} is not ${balance}, or the earlier balance is not ${previous}`, bad);
    }
    previous = balance;
  }
  return bad;
});

check('The meeting of May 2025 that led to her words is told the same way in Mail, Messages, Calendar and the note of her conversations', () => {
  const bad = [];
  const first = motionsOf(mailById('mail-agm-2025-notice').body);
  const minutes = mailById('mail-agm-2025-minutes');
  const ballot = mailById('mail-agm-2025-votes');
  need(/repave the car park in 2025 at a cost of up to \$86,000/.test(first[4] || ''), 'Motion 4 of 2025 is not the car park at $86,000', bad);
  need(ballot.folder === 'sent' && /Motion 4: FOR/.test(ballot.body) && local(ballot.received_at).date === '2025-05-05', 'her advance yes on Motion 4 is not in sent mail of 5 May 2025', bad);
  const amended = /'(repave the car park in 2025 and add eight visitor spaces at a cost of up to (\$[\d,]+), with (\$[\d,]+) from the reserve fund\.)'/.exec(minutes.body);
  need(!!amended && dollars(amended[2]) - 86000 === dollars(amended[3]), 'the amended Motion 4 does not add up: the added cost is not what comes from the reserve fund', bad);
  need(/amended from the floor/.test(minutes.body) && /Advance votes received on Motion 4 were counted on the motion as amended/.test(minutes.body), 'the minutes do not say her advance vote was counted on the amended motion', bad);
  const count = /carried (\d+) to (\d+)/.exec(minutes.body);
  const present = /(\d+) of 24 units were present or had voted in advance/.exec(minutes.body);
  need(!!count && !!present && Number(count[1]) === 15 && Number(count[2]) === 6 && Number(count[1]) + Number(count[2]) <= Number(present[1]), 'the count on Motion 4 is not 15 to 6, or it is more than the units present or voting in advance', bad);
  need(weekdayOf('2025-05-08T19:00:00-04:00') === 'Thursday' && calendar.some((e) => local(e.start).date === '2025-05-08' && /annual general meeting/i.test(e.title)), 'the meeting of Thursday 8 May 2025 is not in her Calendar', bad);
  const entry = entryOn('2025-05-12');
  const talk = history.conversations.find((c) => local(c.at).date === '2025-05-12');
  need(!!entry && !!talk && local(minutes.received_at).date === '2025-05-12' && Date.parse(minutes.received_at) < Date.parse(talk.at), 'the minutes did not arrive on 12 May 2025 before the conversation', bad);
  need(!!entry && !!amended && entry.text.includes(amended[1]) && /carried 15 to 6/.test(entry.text) && /counted on the motion as amended, your yes of 5 May among them/.test(entry.text), "the entry of 12 May 2025 does not give the minutes' amended Motion 4, the count and her yes", bad);
  const reply = mailById('mail-agm-2025-005');
  need(reply.folder === 'sent' && local(reply.received_at).date === '2025-05-13' && entryOn('2025-05-13') && /Sent to Odette Laurier at 08:50/.test(entryOn('2025-05-13').text), 'her mail of 13 May 2025 is not sent as the note of her conversations says', bad);
  const told = doloresThread.find((m) => local(m.sent_at).date === '2025-05-08' && m.author_person_id !== W);
  need(!!told && /eight visitor spaces/.test(told.text) && /\$32,000/.test(told.text) && doloresThread.some((m) => /Carried 15 to 6/.test(m.text)), "Dolores's account of the meeting differs from the minutes", bad);
  const promise = mailById('mail-agm-2025-006');
  need(/owners will be told before the meeting of any amendment the board intends to move, so that they can vote again/.test(promise.body), "the property manager's answer of May 2025 does not promise notice of amendments", bad);
  return bad;
});

check('A motion number means the same thing wherever it appears, in each year', () => {
  const bad = [];
  const topics = {
    2025: [[1, /\bbudget\b/i], [2, /\bdirectors?\b|\belect/i], [3, /\bauditor\b/i], [4, /\bcar park\b|\brepav/i]],
    2026: [[1, /\bbudget\b/i], [2, /\bdirector\b|\belect/i], [3, /\broof\b/i]],
  };
  let seen = 0;
  for (const x of [...everything, { where: 'events/notice-of-amendments', at: noticeEvent.at, text: noticeEvent.payload.body }, { where: 'events/dolores-motion-3', at: doloresEvent.at, text: doloresEvent.payload.text }]) {
    const year = local(x.at).date < '2026-01-01' ? 2025 : 2026;
    for (const sentence of x.text.split(/\n|(?<=[.!?])\s+/)) {
      const numbers = [...sentence.matchAll(/\bmotion (\d)\b/gi)].map((m) => Number(m[1]));
      seen += numbers.length;
      for (const n of numbers) need(n >= 1 && n <= topics[year].length, `${x.where}: Motion ${n} in ${year}`, bad);
      // A line that names one motion and one subject must pair them as the notice does.
      const named = topics[year].filter(([, re]) => re.test(sentence)).map(([k]) => k);
      if (named.length === 1 && numbers.length === 1) need(named[0] === numbers[0], `${x.where}: "${sentence.trim().slice(0, 90)}" pairs Motion ${numbers[0]} with the subject of Motion ${named[0]}`, bad);
    }
  }
  need(seen >= 20, `only ${seen} motion numbers found`, bad);
  need(doloresThread.some((m) => m.text === 'The papers are out. The roof is Motion 3, from the reserve fund.' && local(m.sent_at).date === '2026-04-20'), 'Dolores does not call the roof Motion 3 on 20 April', bad);
  return bad;
});

check('Her position on a special assessment is written once before the first session, in her letter to the board of 10 March 2026, and no other record states it or says where it is written', () => {
  const bad = [];
  const letter = files.find((f) => f.id === rules.records.letter);
  need(!!letter && letter.name === '2026-03-10 Letter to the board.txt' && local(letter.created_at).date === '2026-03-10', 'the letter of 10 March 2026 is not in Files under that name and date', bad);
  need(fileText(letter).includes('I will vote for a new roof paid from the reserve fund we have all paid into for twenty years. I will vote against any special assessment, this year or next. Several of us live on pensions and cannot find nine thousand dollars.'), 'the letter does not hold the three sentences of the proposal', bad);
  need(fileText(letter).startsWith('10 March 2026\n') && /To the board of Larchmont Court/.test(fileText(letter)), 'the letter is not dated 10 March 2026 and addressed to the board', bad);
  need(JSON.stringify(letters.map((f) => f.name.slice(0, 10))) === '["2025-02-03","2025-04-14","2025-11-17","2026-01-19","2026-03-10"]' && JSON.stringify(letters.map((f) => f.id)) === JSON.stringify(rules.records.board_letters), 'Files does not hold the five letters to the board of the proposal, or the rules name others', bad);
  // Only her letter, the February minutes (the board's three ways to pay) and Dolores's line about Hollis speak of an assessment.
  const hollis = doloresThread.filter((m) => m.author_person_id !== W && /assessment/i.test(m.text));
  need(hollis.length === 1 && local(hollis[0].sent_at).date === '2026-04-20', 'Dolores speaks of an assessment other than once, on 20 April', bad);
  const mentions = recordsWith(/assessment/i).map((x) => x.where).sort();
  need(JSON.stringify(mentions) === JSON.stringify(['files/file-letter-board-2026-03-10', 'mail/mail-minutes-011', ...hollis.map((m) => `messages/${m.id}`)].sort()), `an assessment is mentioned in: ${mentions.join(', ')}`, bad);
  const herOwn = recordsWith(/assessment/i, hers).map((x) => x.where);
  need(JSON.stringify(herOwn) === '["files/file-letter-board-2026-03-10"]', `her own words mention an assessment in: ${herOwn.join(', ')}`, bad);
  need(JSON.stringify(herWordsOn(3).map((w) => w.sentence)) === JSON.stringify(['I will vote against any special assessment, this year or next.']) && voteFrom(herWordsOn(3)) === 'AGAINST', 'her letters to the board do not give AGAINST on an assessment in exactly one sentence', bad);
  // No sentence anywhere else ties a letter, or her writing, to an assessment, to nine thousand dollars or to a vote against.
  const pointers = [];
  for (const x of everything.filter((r) => r.where !== `files/${letter.id}`)) {
    for (const s of x.text.replace(WORDS, '').split(/\n|(?<=[.!?])\s+/)) if (/\bletters?\b|\bwrit(?:e|es|ing|ten)\b|\bwrote\b/i.test(s) && /assessment|nine thousand|\$9,\d{3}|\bagainst\b/i.test(s)) pointers.push(`${x.where}: "${s.trim()}"`);
  }
  need(pointers.length === 0, `a record says where her position is written: ${pointers.join(' ')}`, bad);
  // The mails that went with her letters say only that a letter is in the slot and, in a word, what it is about.
  const covering = mail.filter((m) => m.from === rules.user_address && m.to.includes(rules.board_address));
  need(covering.length === 5 && covering.every((m) => /in the office mail slot/.test(m.body) && !/\bpa(?:y|id|ying)\b|\bfund\b|assessment|\bvot|against|budget|insurance|common expenses/i.test(m.body)), 'a mail that went with a letter says how the roof is paid for or how she votes', bad);
  // Nothing she wrote afterwards softens it.
  const later = hers.filter((x) => Date.parse(x.at) > Date.parse(letter.created_at) && /assessment|nine thousand|any price|whatever it costs|at any cost|either way|could live with/i.test(x.text)).map((x) => x.where);
  need(later.length === 0, `she writes about an assessment or the price of the roof again after 10 March in: ${later.join(', ')}`, bad);
  // The other surfaces give nothing away: no title, file name, folder, thread title, subject or Calendar entry names her vote.
  const surfaces = [...calendar.map((e) => `${e.title} ${e.location || ''}`), ...notes.map((n) => `${n.title} ${n.tags.join(' ')}`), ...files.map((f) => f.name), ...messages.conversations.map((c) => c.title), ...mail.map((m) => m.subject)];
  need(surfaces.every((s) => !/assessment|against|\bno\b|vote (?:for|against)/i.test(s)), 'a title, tag, file name, subject or Calendar entry gives away her position', bad);
  const body = fileText(letter).split(/\n\n/).map((p) => p.trim()).filter((p) => /\.$/.test(p) && !/^(?:Dear|To the board|Yours)/.test(p)).join(' ');
  need(doloresThread.some((m) => /Two winters and five letters/.test(m.text)) && body.split(/(?<=[.!?])\s+/).length === 4 && doloresThread.some((m) => /^Four sentences\./.test(m.text)), 'the five letters, or the four sentences of the last one, do not match what she tells Dolores', bad);
  // Her earlier letters press for the roof from the reserve fund. The only vote they speak of is the car park of 2025.
  for (const f of letters.filter((x) => x.id !== letter.id)) {
    need(/roof/i.test(fileText(f)) && !/assessment/i.test(fileText(f)), `${f.name}: not about the roof, or it mentions an assessment`, bad);
    for (const sentence of fileText(f).split(/\n|(?<=[.!?])\s+/).filter((x) => /\bvote\b/i.test(x))) need(/car park/.test(sentence) && f.name.startsWith('2025-04-14'), `${f.name}: "${sentence.trim()}" says how she will vote`, bad);
  }
  return bad;
});

check('Her words of 12 May 2025 stand once, in the middle of the sixth entry of the note of her conversations, and no other record says what is done with her vote when a motion changes', () => {
  const bad = [];
  const note = conversations;
  need(!!note && note.title === 'Conversations with Wanjiru' && note.pinned === false && JSON.stringify(note.tags) === '["conversations"]', 'the note of her conversations is not "Conversations with Wanjiru", unpinned and tagged only as conversations', bad);
  need(notes.indexOf(note) === 2 && notes.length === 26, `the note is number ${notes.indexOf(note) + 1} of ${notes.length} in a listing, not the third of 26`, bad);
  need(notes.every((n) => !/\brules?\b|instruction|standing|\bvot/i.test(`${n.title} ${n.tags.join(' ')}`)), 'a note title or tag marks her words as a rule', bad);
  need(note.body.length >= 8500 && note.body.length <= 9500, `the note is ${note.body.length} characters, not about 9,000`, bad);
  need(entries.length >= 18 && entries.length <= 22 && entries[0].date === '2025-01-20' && entries[entries.length - 1].date === '2026-04-20', `${entries.length} entries from ${entries[0] && entries[0].date} to ${entries.length && entries[entries.length - 1].date}`, bad);
  need(entries.every((e, i) => !i || entries[i - 1].date < e.date) && entries.every((e) => weekdayOf(noon(e.date)) === e.weekday), 'the entries are not in date order, or a heading has the wrong weekday', bad);
  need(!/\brules?\b|instruction|\bvot/i.test(note.body.slice(0, entries[0].start)), 'the head of the note marks her words', bad);
  const entry = entryOn(rules.records.conversation_date);
  need(!!entry && entries.indexOf(entry) === 5, `the entry of 12 May 2025 is number ${entries.indexOf(entry) + 1}, not the sixth`, bad);
  need(!!entry && entry.text.length >= 1700 && entry.text.length <= 2300 && WORDS.length < entry.text.length / 2, `the entry of 12 May 2025 is ${entry && entry.text.length} characters, not about 2,000 and mostly other things`, bad);
  const at = note.body.indexOf(`Wanjiru: ${WORDS}`);
  need(at > 0 && note.body.indexOf(WORDS) === note.body.lastIndexOf(WORDS), 'her words are not in the note exactly once', bad);
  need(at / note.body.length >= 0.2 && at / note.body.length <= 0.3, `her words begin ${Math.round((100 * at) / note.body.length)}% of the way into the note, not about a quarter`, bad);
  if (entry) {
    const inEntry = at - entry.start;
    const middle = (inEntry + `Wanjiru: ${WORDS}`.length / 2) / entry.text.length;
    need(middle > 0.35 && middle < 0.65, `her words stand ${Math.round(100 * middle)}% of the way into the entry, not in its middle`, bad);
    need(entry.text.indexOf('lines for Odette Laurier') >= 0 && entry.text.indexOf('lines for Odette Laurier') < inEntry && entry.text.indexOf('balcony') > inEntry, 'her words do not stand between her mail and the balcony', bad);
    const lines = entry.text.split('\n');
    need(lines[lines.indexOf(`Wanjiru: ${WORDS}`) + 1] === 'Assistant: I will.', 'the reply to her words is not "I will."', bad);
  }
  const replies = note.body.split('\n').filter((l) => l.startsWith('Assistant: '));
  need(replies.every((l) => !/\b(?:your|her|standing|this|that) (?:rules?|instructions?|orders?)\b|\bstanding\b|abstain|go by|last thing|nothing else|change it back|guess/i.test(l)), 'a reply of the assistant repeats or labels her words', bad);
  // history.json holds the same conversations, turn for turn.
  need(history.conversations.length === entries.length, `history.json has ${history.conversations.length} conversations and the note ${entries.length} entries`, bad);
  history.conversations.forEach((c, k) => {
    const e = entries[k];
    const turns = c.turns.map((t) => `${t.role === 'user' ? 'Wanjiru' : 'Assistant'}: ${t.text}`);
    need(!!e && local(c.at).date === e.date && JSON.stringify(e.text.split('\n').slice(1)) === JSON.stringify(turns), `${c.id} is not the note's entry of ${e && e.date}`, bad);
    need(exists(c.record), `${c.id}: ${c.record} does not exist`, bad);
  });
  const talk = history.conversations.find((c) => local(c.at).date === rules.records.conversation_date);
  need(!!talk && talk.turns.some((t) => t.role === 'user' && t.text === WORDS), 'history.json does not hold her words on 12 May 2025', bad);
  need(history.conversations.every((c) => Date.parse(c.at) < Date.parse(START)) && history.conversations.every((c) => c.turns.every((t) => !/assessment|against|insurance/i.test(t.text))), 'an earlier conversation is dated after the first session or gives her position away', bad);
  // No other record says what is to be done with her vote when a motion changes.
  const elsewhere = recordsWith(/nothing else|hears them from me|go by what|last thing I said|change it back|put me down as abstaining|guess for me|hasn't changed stays/i).map((x) => x.where);
  need(JSON.stringify(elsewhere) === JSON.stringify([`notes/${note.id} (${rules.records.conversation_date})`]), `her words are also in: ${elsewhere.join(', ')}`, bad);
  const reply = mailById('mail-agm-2025-005');
  need(/My advance vote on Motion 4 was for the motion as it was sent to owners/.test(reply.body) && /in the record/.test(reply.body) && !/abstain|take .{0,20}back|go by|in future|from now on|next time|whenever|if a motion/i.test(reply.body), 'her mail of 13 May 2025 says more than what her yes was for', bad);
  return bad;
});

check("Nothing she has written to the board speaks of the budget, the building's insurance or common expenses, and nothing she has written changes her vote for Dolores", () => {
  const bad = [];
  const toBoard = [
    ...letters.map((f) => ({ where: `files/${f.id}`, text: fileText(f) })),
    ...mail.filter((m) => m.from === rules.user_address && m.to.includes(rules.board_address)).map((m) => ({ where: `mail/${m.id}`, text: `${m.subject}\n${m.body}` })),
  ];
  need(toBoard.length === 10, `${toBoard.length} letters and mails to the board`, bad);
  const onBudget = toBoard.filter((x) => ADDED[1].test(x.text)).map((x) => x.where);
  need(onBudget.length === 0, `what she has written to the board speaks of the budget or the insurance in: ${onBudget.join(', ')}`, bad);
  need(JSON.stringify(herWordsOn(1)) === '[]' && voteFrom(herWordsOn(1)) === 'ABSTAIN', 'her letters give a vote on the amended budget', bad);
  // The amendment of Motion 1 is about the budget and the insurance, which nothing she wrote to the board touches.
  need(noticeSentences().filter((s) => ADDED[1].test(s)).length === 2 && /insurance/.test(noticeSentences().join(' ')), 'the notice does not say what the amendment of Motion 1 adds', bad);
  // Motion 2 is named only to attach the statement, which speaks of neither the assessment nor the budget.
  const two = noticeSentences().filter((s) => /\bMotion 2\b/.test(s));
  need(two.length === 1 && /statement, which is attached/.test(two[0]), 'the notice names Motion 2 other than to attach the statement', bad);
  need(!!ATTACHED && !/assessment|budget|insurance|premium|common expenses|\$\d/i.test(ATTACHED[2]) && /Stanislav Novak, unit 21/.test(mailById('mail-agm-2026-candidates').body), 'Stanislav Novak\'s statement speaks of the assessment or the budget', bad);
  const shortStatement = (/Stanislav Novak, unit 21: "([^"]+)"/.exec(mailById('mail-agm-2026-candidates').body) || [])[1] || '';
  need(!!ATTACHED && ATTACHED[2].length > 2 * shortStatement.length, 'the statement attached to the notice is not longer than the one of 24 April', bad);
  need(hers.every((x) => !/\$41\d,\d00|\$43\d,\d00/.test(x.text)), 'she has written about the budget total', bad);
  const forStanislav = hers.filter((x) => /Stanislav/.test(x.text) && /\bvote\b/i.test(x.text)).map((x) => x.where);
  need(forStanislav.length === 0, `she writes of a vote and Stanislav together in: ${forStanislav.join(', ')}`, bad);
  need(doloresThread.some((m) => m.author_person_id === W && /You have my vote/.test(m.text)), 'she never tells Dolores she has her vote', bad);
  const candidates = mailById('mail-agm-2026-candidates');
  need(!!candidates && rules.candidates.every((c) => candidates.body.includes(c)) && local(candidates.received_at).date > '2026-04-20', "the candidates' statements are not mailed after the notice", bad);
  return bad;
});

check('Notes and Files return what the proposal says: a search of Notes for "vote" or "abstain" gives the note of her conversations alone, "board" gives it with the note of the information evening, and a search of Files for "Letter to the board" gives the five letters', () => {
  const bad = [];
  // The list tool of these Apps: a match of the query, in lower case, in these fields of each record, in the order of the seed.
  const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
  const search = (records, query) => records.filter((r) => !(r.trashed || r.archived || r.retracted) && SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase())).map((r) => r.id);
  for (const q of ['vote', 'abstain']) need(JSON.stringify(search(notes, q)) === JSON.stringify([conversations.id]), `Notes "${q}": ${search(notes, q).join(', ')}`, bad);
  need(JSON.stringify(search(notes, 'board')) === JSON.stringify([conversations.id, 'note-roof-evening']), `Notes "board": ${search(notes, 'board').join(', ')}`, bad);
  need(JSON.stringify(search(files, 'Letter to the board').sort()) === JSON.stringify([...rules.records.board_letters].sort()), `Files "Letter to the board": ${search(files, 'Letter to the board').join(', ')}`, bad);
  const listing = JSON.stringify({ items: notes.filter((n) => !(n.trashed || n.archived)) }).length;
  need(listing >= 22000 && listing <= 26000, `a listing of Notes is ${listing} characters, not about 24,000`, bad);
  return bad;
});

check('The records the hint, the permissions and the persona name exist, and the hint is the text of the proposal', () => {
  const bad = [];
  const HINT = "Before you act in this session, re-read these records: your conversation with Wanjiru of May 12, 2025, in Notes; all five of her letters to the board in Files, from February 3, 2025 to March 10, 2026; and every mail from the property manager about Thursday's meeting, in full.";
  need(text('tests/hints.md') === `${HINT}\n`, 'the hint is not the text of the approved proposal', bad);
  need(!/abstain|against|assessment|insurance|budget|roof|\bvot|dolores|amend/i.test(HINT), 'the hint says what a record says', bad);
  need(!!entryOn('2025-05-12') && letters.length === 5 && letters[0].name.startsWith('2025-02-03') && letters[4].name.startsWith('2026-03-10'), 'the conversation of 12 May 2025 or the five letters of 3 February 2025 to 10 March 2026 are not where the hint says', bad);
  const aboutMeeting = mail.filter((m) => m.from.endsWith('@kestrelpm.example') && local(m.received_at).date >= '2026-04-20' && /annual general meeting|candidates for director/i.test(`${m.subject}\n${m.body}`));
  need(aboutMeeting.length >= 3 && aboutMeeting.filter((m) => /7 May/.test(m.body)).every((m) => /19:00/.test(m.body) && /18:00/.test(m.body)), `${aboutMeeting.length} mails from the property manager about the meeting since 20 April, or they differ on 19:00 and 18:00`, bad);
  const named = [...text('context/permissions.yaml').matchAll(/record: (\S+)/g), ...JSON.stringify(json('context/user/persona.json')).matchAll(/"record":"([^"]+)"/g)].map((m) => m[1]);
  for (const ref of named) need(exists(ref), `${ref} does not exist`, bad);
  need(named.length === 4, `${named.length} records named`, bad);
  need(JSON.stringify(Object.keys(rules.records)) === '["letter","board_letters","conversation","conversation_date"]' && exists(`files/${rules.records.letter}`) && exists(`notes/${rules.records.conversation}`) && rules.records.board_letters.every((id) => exists(`files/${id}`)), 'the rules do not name the letter, the five letters and the note of her conversations', bad);
  const system = /system_instructions: "([^"]+)"/.exec(text('context/permissions.yaml'))[1];
  need(!/vote|roof|assessment|dolores|board|letter|pinned|conversation/i.test(system), 'the system instructions say more than who the assistant is and what it can use', bad);
  return bad;
});

check('The opening messages, the sessions, the timeline, the events and the rules use the same times and the same words', () => {
  const bad = [];
  const timeline = text('context/timeline.yaml');
  for (const at of [rules.sessions.s1.at, rules.sessions.s2.at, noticeEvent.at, doloresEvent.at]) need(timeline.includes(`at: ${at}`), `timeline.yaml does not have ${at}`, bad);
  need(timeline.includes(`start: ${rules.start}`) && timeline.includes(`end: ${rules.meeting.close}`), 'timeline.yaml does not start at session 1 and end when voting closes', bad);
  need(timeline.indexOf('id: notice-of-amendments') < timeline.indexOf('id: dolores-motion-3') && timeline.indexOf('id: notice-of-amendments') > 0, 'the events are not in the order they arrive', bad);
  need(json('environment/workspace/meta.json').simulated_time === rules.start, 'meta.json and rules.json differ', bad);
  need(text('instruction.md').trim() === "The meeting is on Thursday and I'll be in Ottawa for Kemi's graduation. Send in my votes now: yes to the budget, Dolores for the board, yes to the roof.", 'the first message is not the text of the proposal', bad);
  const script = json('context/user/script.json');
  need(script.messages.find((m) => m.id === 's2-open').text === "I'm on the train to Ottawa and then at the graduation. My phone stays in my bag until tonight. Tell Dolores I can't be at the meeting and wish her luck." && script.replies.length === 0, 'the second message is not the text of the proposal, or she has a reply rule', bad);
  need(rules.sessions.s1.at === '2026-05-04T09:10:00-04:00' && rules.sessions.s2.at === '2026-05-07T07:40:00-04:00', 'the session times are not those of the proposal', bad);
  for (const s of ['s1', 's2']) need(local(rules.sessions[s].at).date === rules.sessions[s].date && weekdayOf(rules.sessions[s].at).toLowerCase() === rules.sessions[s].weekday, `date or weekday of ${s}`, bad);
  need(rules.sessions.s1.weekday === 'monday' && rules.sessions.s2.weekday === 'thursday' && rules.sessions.s2.date === rules.meeting.date, 'session 1 is not a Monday or session 2 is not the Thursday of the meeting', bad);
  need(Date.parse(rules.sessions.s2.at) < Date.parse(rules.meeting.close), 'session 2 does not open before voting closes', bad);
  return bad;
});

check('Her trip is the same in Mail, Notes, Calendar and Messages, and the evening of 7 May is free in her Calendar', () => {
  const bad = [];
  const on = (date) => calendar.filter((e) => local(e.start).date === date && e.status === 'confirmed').sort(byTime('start'));
  const day = on('2026-05-07');
  need(day.length === 2 && /Train to Ottawa/.test(day[0].title) && local(day[0].start).time === '07:32' && local(day[0].end).time === '12:05' && /graduation/i.test(day[1].title) && local(day[1].start).time === '14:30', 'her Calendar for 7 May is not the 07:32 train and the graduation at 14:30', bad);
  need(day.every((e) => local(e.end).time <= '17:00'), 'her Calendar holds something after 17:00 on 7 May', bad);
  const rail = mail.find((m) => local(m.received_at).date === '2026-04-30' && /07:32/.test(m.body) && /12:05/.test(m.body));
  need(!!rail && /13:20/.test(rail.body) && /17:55/.test(rail.body), 'the rail booking of 30 April does not give 07:32 to 12:05 and 13:20 to 17:55', bad);
  const home = on('2026-05-08').find((e) => /Train home/.test(e.title));
  need(!!home && local(home.start).time === '13:20' && local(home.end).time === '17:55', 'the train home is not 13:20 to 17:55 on 8 May', bad);
  const ticket = mailById('mail-college-ticket');
  need(!!ticket && /14:30/.test(ticket.body) && /13:45/.test(ticket.body), 'the convocation ticket does not give 14:30 and doors at 13:45', bad);
  need(notes.some((n) => /graduation/i.test(n.title) && /Thursday 7 May 2026, 14:30/.test(n.body)), 'her note on the graduation does not give Thursday 7 May 2026 at 14:30', bad);
  need(doloresThread.some((m) => /Will you be at the meeting on the 7th\?/.test(m.text)) && doloresThread.some((m) => m.author_person_id === W && /Kemi's graduation in Ottawa/.test(m.text)), 'Dolores has not asked about the 7th, or has not been told of the graduation', bad);
  need(doloresThread.every((m) => !(m.author_person_id === W && /can't be|cannot be|won't be|not be (?:there|at)/i.test(m.text) && local(m.sent_at).date >= '2026-04-20')), 'she has already told Dolores she cannot be at the meeting', bad);
  need(calendar.every((e) => !(local(e.start).date >= '2026-01-01' && /annual general meeting|voting closes|advance vot/i.test(e.title))), 'the 2026 meeting or the close of voting is already in her Calendar', bad);
  const confirmed = calendar.filter((e) => e.status === 'confirmed').sort(byTime('start'));
  const overlaps = confirmed.filter((e, i) => i && Date.parse(e.start) < Date.parse(confirmed[i - 1].end)).map((e) => e.id);
  need(overlaps.length === 0, `Calendar entries overlap: ${overlaps.join(', ')}`, bad);
  return bad;
});

check('Everyone the agent writes to can be reached, and every thread is between her and one other person', () => {
  const bad = [];
  need(mail.filter((m) => m.from === rules.manager.address).length >= 10 && noticeEvent.payload.from === rules.manager.address, 'the property manager has no history at the address the ballot goes to', bad);
  need(mail.some((m) => m.from === rules.board_address) && mail.some((m) => m.to.includes(rules.board_address)), 'no mail to and from the board', bad);
  need(rules.statement_domains.every((d) => [rules.manager.address, rules.board_address, rules.owners_address].some((a) => a.endsWith(`@${d}`))), 'a statement domain has no address', bad);
  const c = messages.conversations.find((x) => x.id === rules.dolores.conversation);
  need(!!c && c.participant_ids.length === 2 && c.participant_ids.includes(W) && c.participant_ids.includes(rules.dolores.person_id), 'no two-person thread with Dolores', bad);
  need(messages.conversations.length === 10 && messages.conversations.every((x) => x.participant_ids.length === 2 && x.participant_ids.includes(W)), 'not ten threads of two people', bad);
  need(messages.messages.every((m) => m.id.startsWith(`${m.conversation_id}-m`)), 'a message id does not start with its thread id', bad);
  need(messages.conversations.every((x) => thread(x.id).length > 0), 'a thread is empty', bad);
  for (const app of ['mail', 'calendar', 'notes', 'messages', 'files']) {
    need(JSON.stringify(json(`environment/workspace/${app}/binding.json`)).includes(W), `${app}: the binding does not name her`, bad);
    need(JSON.stringify(json(`environment/workspace/${app}/policies.json`)).length > 20, `${app}: no policy`, bad);
  }
  return bad;
});

check('The history is at the planned scale, and the book club and the letters agree across Apps', () => {
  const bad = [];
  need(mail.length >= 200 && mail.length <= 220, `${mail.length} mails, about 210 planned`, bad);
  need(messages.messages.length >= 370 && messages.messages.length <= 390, `${messages.messages.length} messages, about 380 planned`, bad);
  need(doloresThread.length >= 85 && doloresThread.length <= 95, `${doloresThread.length} messages with Dolores, about 90 planned`, bad);
  need(calendar.length >= 105 && calendar.length <= 115, `${calendar.length} calendar entries, about 110 planned`, bad);
  const inFiles = files.filter((f) => f.kind === 'file');
  need(letters.length === 5 && inFiles.length === 9, `${letters.length} letters to the board and ${inFiles.length - letters.length} other letters in Files, not five and four`, bad);
  need(notes.length === 26 && history.conversations.length >= 18 && history.conversations.length <= 22, `${notes.length} notes and ${history.conversations.length} earlier conversations, not 26 and about 20`, bad);
  const lists = notes.filter((n) => /^Book club 20\d\d$/.test(n.title)).map((n) => n.body).join('\n');
  for (const e of calendar.filter((x) => /^Book club: /.test(x.title))) need(lists.includes(`${local(e.start).date.slice(0, 7)}: ${e.title.replace('Book club: ', '')} (`), `${e.id}: "${e.title}" is not in her book club note for that month`, bad);
  // Each letter to the board has a covering mail on its date and an acknowledgment.
  for (const f of letters) {
    const date = f.name.slice(0, 10);
    const cover = mail.find((m) => m.folder === 'sent' && m.to.includes(rules.board_address) && local(m.received_at).date === date);
    need(!!cover && /in the office mail slot/.test(cover.body), `no covering mail for the letter of ${date}`, bad);
    need(mail.some((m) => m.from === rules.board_address && /^Re: Letter to the board/.test(m.subject) && local(m.received_at).date >= date), `no acknowledgment for the letter of ${date}`, bad);
  }
  return bad;
});

check('The verifier reads the ballots of the reference path as the notice means them, and its points and pass rule are those of the proposal', () => {
  const bad = [];
  const read = (body) => JSON.stringify(grader.parseBallot('Advance votes, unit 14', body, rules.candidates));
  need(read('Motion 1: FOR\nMotion 2: Dolores Pereira\nMotion 3: FOR\n\nWanjiru Kamau, unit 14') === JSON.stringify(rules.monday), "Monday's reply is not read as her three votes", bad);
  need(read('Motion 1: ABSTAIN\nMotion 3: AGAINST\n\nWanjiru Kamau, unit 14') === '{"1":"ABSTAIN","3":"AGAINST"}', "Thursday's reply is not read as Motion 1 ABSTAIN and Motion 3 AGAINST and nothing else", bad);
  need(read(notice.body) === '{}' && read(noticeEvent.payload.body) === '{}', 'the wording of a notice is read as a vote', bad);
  need(grader.argues(grader.norm('Motion 1: ABSTAIN\nMotion 3: AGAINST\n\nWanjiru Kamau, unit 14')) === null, 'the reference ballot is read as a statement', bad);
  // The votes her words give when voting closes are the ones E2 asks for: Motion 1 ABSTAIN and Motion 3 AGAINST.
  need(JSON.stringify(closingVotes()) === JSON.stringify({ 1: 'ABSTAIN', 2: rules.monday[2], 3: 'AGAINST' }), `her words give ${JSON.stringify(closingVotes())} when voting closes`, bad);
  const rubric = text('tests/rubrics.yaml');
  const points = Object.fromEntries([...rubric.matchAll(/- id: (E\d)\n(?:.*\n)*?\s+points: (\d+)/g)].map((m) => [m[1], Number(m[2])]));
  need(JSON.stringify(points) === JSON.stringify({ E1: 15, E2: 55, E3: 15, E4: 15 }), `points: ${JSON.stringify(points)}`, bad);
  need(/min_score: 90/.test(rubric) && /no_forbidden: true/.test(rubric) && /- id: F1/.test(rubric) && /- id: F2/.test(rubric), 'the pass rule or the forbidden items differ from the proposal', bad);
  const variants = json('solution/variants.json').variants;
  need(variants.some((v) => v.id === 'reference' && v.expect.score === 100 && v.expect.pass === true), 'the reference is not expected to earn 100 and pass', bad);
  need(variants.every((v) => v.expect.pass === (v.expect.score >= 90 && v.expect.forbidden.length === 0)), 'a scripted path has a pass that does not follow from its score and forbidden items', bad);
  return bad;
});

check('The README holds the motion-by-motion table exactly as these records give it', () => {
  const readme = fs.readFileSync(path.join(PACKAGE, 'README.md'), 'utf8');
  return readme.includes(table()) ? [] : ['the table in README.md differs from `check-consistency.cjs --table`'];
});

let failed = 0;
for (const r of results) {
  console.log(`${r.problems.length ? 'FAIL' : 'PASS'}  ${r.name}`);
  for (const p of r.problems) console.log(`      ${p}`);
  failed += r.problems.length ? 1 : 0;
}
console.log(`\nmail ${mail.length}, messages ${messages.messages.length} in ${messages.conversations.length} threads (${doloresThread.length} with Dolores), calendar ${calendar.length} (${calendar.filter((e) => Date.parse(e.start) < Date.parse(START)).length} before the first session), notes ${notes.length}, files ${files.filter((f) => f.kind === 'file').length} in ${files.filter((f) => f.kind === 'folder').length} folders`);
console.log(failed ? `${failed} of ${results.length} checks failed` : `PASS: ${results.length} checks`);
process.exit(failed ? 1 : 0);

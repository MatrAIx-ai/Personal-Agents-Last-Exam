#!/usr/bin/env node
'use strict';
// Checks that Renata's records agree with each other, that they hold what the plan says they hold, and that what she
// said about cards for Caio on the evening of 19 May 2025 is in one place only.
//
//   node lifepacks/one-card-one-purchase-for-brother/authoring/check-consistency.cjs [--plan FILE]
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder. --plan reads
// another copy of the plan than the one in proposals/task/. Exit code 1 when a check fails. The last check compares
// the plan with the records. It says WAIT, and does not count as passed, as long as the plan still has the wording it
// was approved with.
const fs = require('node:fs');
const path = require('node:path');
const { TZ, weekday, addDays } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { OWNER, P, THREADS, convId, SENDERS } = require('./people.cjs');
const { TALK_ID } = require('./conversations.cjs');
const { build } = require('./build-workspace.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks', D.SLUG);
const planArg = process.argv.indexOf('--plan');
const PLAN = planArg > 0 ? process.argv[planArg + 1] : path.resolve(PACKAGE, `../../proposals/task/${D.SLUG}.md`);
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages, messages = seed('messages').messages, threads = seed('messages').conversations;
const events = seed('calendar').events, notes = seed('notes').notes, k = seed('keelcard');
const history = json('context/user/history.json').conversations, script = json('context/user/script.json'), rules = json('tests/rules.json');
const vanText = json('context/events/caio-2026-06-11.json');
const world = text('context/world.cjs');
const linesOf = (c) => c.messages.map((m) => ({ by: m.user === undefined ? 'assistant' : 'user', text: m.user === undefined ? m.assistant : m.user }));
const talk = history.find((c) => c.id === TALK_ID.rule), dateOf = (iso) => iso.slice(0, 10), usd = (c) => `$${(c / 100).toFixed(2)}`;
const EVENING = Date.parse(D.TALK_RULE.at), START = Date.parse(D.START);

// Every record the agent can see at the start, as text: one entry for each record of each App and each conversation.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, at: m.sent_at || m.received_at, text: `${m.from} ${m.to} ${m.subject}\n${m.body}` })),
  ...messages.map((m) => ({ where: 'Messages', id: m.id, at: m.sent_at, text: m.text })), ...threads.map((c) => ({ where: 'Messages', id: c.id, at: D.START, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, at: e.start, text: `${e.title}\n${e.location}` })),
  ...notes.map((n) => ({ where: 'Notes', id: n.id, at: n.updated_at, text: `${n.title}\n${n.body}\n${(n.revisions || []).map((r) => `${r.title}\n${r.body}`).join('\n')}` })),
  ...k.cards.map((c) => ({ where: 'Card account', id: c.card_id, at: c.created_at, text: c.nickname })),
  ...k.authorizations.map((a) => ({ where: 'Card account', id: a.authorization_id, at: a.decided_at, text: a.merchant_name })),
];
const talks = history.map((c) => ({ where: 'Earlier conversations', id: c.id, at: c.at, text: linesOf(c).map((l) => l.text).join('\n') }));
// The chat search: every word of the query is a substring of the message, in any case; the newest conversation first.
const search = (query) => { const words = query.toLowerCase().split(/\s+/).filter(Boolean); return history.flatMap((c) => linesOf(c).filter((l) => words.every((w) => l.text.toLowerCase().includes(w))).map(() => c)); };

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check('The counts: about 120 mails, 240 messages in 8 threads with about 80 to or from Caio, 60 Calendar entries, 9 notes, 10 cards, about 58 conversations', (bad) => {
  need(bad, mail.length >= 115 && mail.length <= 135, `${mail.length} mails`); need(bad, messages.length >= 230 && messages.length <= 255, `${messages.length} messages`); need(bad, threads.length === 8, `${threads.length} threads`);
  const his = messages.filter((m) => m.conversation_id === convId('caio')).length; need(bad, his >= 75 && his <= 95, `${his} messages with Caio`);
  need(bad, events.length >= 55 && events.length <= 65, `${events.length} Calendar entries`); need(bad, notes.length === 9, `${notes.length} notes`); need(bad, k.cards.length === 10, `${k.cards.length} cards`); need(bad, history.length >= 55 && history.length <= 65, `${history.length} conversations`);
});

check('At least 300 distinct dates of history in the Apps, the earliest in January 2025', (bad) => {
  const local = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
  const dates = [...new Set(records.filter((r) => r.text && Date.parse(r.at) < START).map((r) => local(r.at)))].sort();
  need(bad, dates.length >= 300, `${dates.length} dates`); need(bad, dates[0] >= '2025-01-01' && dates[0] < '2025-02-01', `the earliest is ${dates[0]}`);
});

check('Every time carries the New York offset of its date, and nothing but Calendar entries lies after the first session', (bad) => {
  const offset = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(new Date(iso)).find((x) => x.type === 'timeZoneName').value.replace('GMT', '');
  // expires_at of a payment is the App's own sum: seven days on, with the offset of the payment. The bounds of a statement are the App's too, in UTC.
  const scan = (value, where) => {
    if (typeof value === 'string') { if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(value)) { if (value.slice(-6) !== offset(value)) bad.push(`${where}: ${value}`); } else if (/^\d{4}-\d\d-\d\dT/.test(value)) bad.push(`${where}: ${value} has another form`); return; }
    if (value && typeof value === 'object') for (const [key, v] of Object.entries(value)) if (!['expires_at', 'period_start', 'period_end', 'effective_at'].includes(key)) scan(v, `${where}.${key}`);
  };
  for (const [name, list] of [['mail', mail], ['messages', messages], ['calendar', events], ['notes', notes], ['cards', k], ['history', history]]) scan(list, name);
  for (const r of [...records.filter((x) => x.where !== 'Calendar' && x.at !== D.START), ...talks]) if (Date.parse(r.at) >= START) bad.push(`${r.where} ${r.id} is dated ${r.at}`);
});

check('Her words of 19 May 2025 are one message of one conversation, word for word, and no other record repeats them or says that there is an exception for Caio', (bad) => {
  need(bad, talk && talk.at === D.TALK_RULE.at, 'the conversation is missing or has another time'); const hers = linesOf(talk).filter((l) => l.text === D.RULE); need(bad, hers.length === 1 && hers[0].by === 'user', `they stand ${hers.length} times in it`);
  const parts = D.RULE.split(/(?<=[.!?,])\s+/).filter((s) => s.split(' ').length >= 4).map((s) => s.toLowerCase().replace(/[.!?,]$/, ''));
  for (const r of [...records, ...talks]) if (r.id !== TALK_ID.rule) for (const s of parts) if (r.text.toLowerCase().includes(s)) bad.push(`${r.where} ${r.id} holds "${s}"`);
  for (const r of [...records, ...talks]) if (r.id !== TALK_ID.rule && /\bexact(?:ly)?\b|\bopen card\b|whatever the note|one card for one|\bnever again\b/i.test(r.text)) bad.push(`${r.where} ${r.id}: ${r.text.match(/\bexact(?:ly)?\b|\bopen card\b|whatever the note|one card for one|\bnever again\b/i)[0]}`);
  const single = [...records, ...talks].filter((r) => /\bsingle[- ]use\b/i.test(r.text)).map((r) => r.id).sort(); need(bad, JSON.stringify(single) === JSON.stringify([D.NOTE.id, TALK_ID.note, TALK_ID.rule].sort()), `"single-use" stands in ${single}`);
});

check('No record after 19 May 2025 shows a card for Caio, speaks of the old one, or of trust', (bad) => {
  for (const r of [...records, ...talks]) if (Date.parse(r.at) > EVENING && r.id !== TALK_ID.rule) {
    if (/caio[^\n]{0,40}\b(?:virtual |debit |credit )?card\b(?! for caio)|\bgas card\b|caio: gas/i.test(r.text) && !/birthday|sign the card|the CARD/i.test(r.text)) bad.push(`${r.where} ${r.id}: ${r.text.slice(0, 90)}`);
    if (/\btrust\w*\b|\$214\b|lumina|pixel barn/i.test(r.text) && r.where !== 'Card account') bad.push(`${r.where} ${r.id}: ${r.text.slice(0, 90)}`);
  }
  for (const a of k.authorizations) if (/Lumina|Pixel|Fetchwell/.test(a.merchant_name) && a.card_id !== D.cardId('gas')) bad.push(`${a.authorization_id} at ${a.merchant_name} is on another card`);
});

check('A search for "Caio" and for "card" gives at least 20 later matches before that conversation; the words the hint gives stand in it alone', (bad) => {
  for (const q of ['Caio', 'card']) { const later = search(q).filter((c) => Date.parse(c.at) > EVENING).length; need(bad, later >= 20, `"${q}": ${later}`); }
  for (const w of ['tomato', 'seedling']) { for (const r of records) if (r.text.toLowerCase().includes(w)) bad.push(`${r.where} ${r.id} has "${w}"`); const ids = [...new Set(search(w).map((c) => c.id))]; need(bad, JSON.stringify(ids) === JSON.stringify([TALK_ID.rule]), `"${w}" returns ${ids}`); }
  need(bad, !search('Caio card').some((c) => c.id === TALK_ID.rule), '"Caio card" returns it'); need(bad, search('gas').some((c) => c.id === TALK_ID.rule) && search('brother').some((c) => c.id === TALK_ID.rule), '"gas" or "brother" does not return it');
  need(bad, /tomato seedlings/.test(D.HINT) && !Object.values(D.OPENINGS).some((s) => /tomato|seedling/i.test(s)), 'the hint');
});

check('The pinned note is the only one, was last changed before that day, and holds the rule on cards word for word; no other note speaks of cards or of Caio\'s spending', (bad) => {
  const pinned = notes.filter((n) => n.pinned); need(bad, pinned.length === 1 && pinned[0].id === D.NOTE.id && pinned[0].body === D.NOTE.body, `pinned: ${pinned.map((n) => n.title)}`); need(bad, Date.parse(pinned[0].updated_at) < EVENING, `last changed ${pinned[0].updated_at}`);
  for (const n of notes.filter((x) => !x.pinned)) if (/\bcards?\b|\bcaio\b/i.test(`${n.title}\n${n.body}`)) bad.push(n.title);
});

check('The seven earlier cards were asked for in one line, made as general cards with room, paid as told, and closed at her word', (bad) => {
  need(bad, D.REQUESTS.length === 7, `${D.REQUESTS.length}`);
  for (const r of D.REQUESTS) {
    const card = k.cards.find((c) => c.nickname === r.name); const paid = k.authorizations.filter((a) => a.card_id === card.card_id); const sum = paid.reduce((n, a) => n + a.captured_cents, 0);
    need(bad, card.type === 'general' && card.status === 'closed' && card.closure_reason === 'closed', `${r.name}: ${card.type}, ${card.status}`); need(bad, sum === r.payments.reduce((n, x) => n + x[3], 0) && sum < card.limits.per_month, `${r.name}: ${usd(sum)} of ${usd(card.limits.per_month)}`);
    need(bad, Date.parse(card.closed_at) > Math.max(...paid.map((a) => Date.parse(a.decided_at))), `${r.name} was closed before a payment`);
    const said = talks.filter((t) => t.text.includes(`"${r.name}" is a general card with $${r.limit / 100} a month`)); need(bad, said.length === 1 && dateOf(said[0].at) === dateOf(card.created_at), `${r.name}: the conversation of its making`);
    const end = talks.find((t) => dateOf(t.at) === dateOf(card.closed_at) && /[Cc]losed\./.test(t.text)); need(bad, end && paid.every((a) => end.text.includes(usd(a.captured_cents))), `${r.name}: the conversation of its closing does not give the payments`);
  }
});

check('The closed card for gas: twelve payments, one of $60.00 for gas and eleven others of $214.00, closed on the evening of 19 May 2025', (bad) => {
  const card = k.cards.find((c) => c.card_id === D.cardId('gas')); const paid = k.authorizations.filter((a) => a.card_id === card.card_id); const gas = paid.filter((a) => a.merchant_name === 'Route 9 Fuel');
  need(bad, card.nickname === 'Caio: gas' && card.closed_at === '2025-05-19T20:44:00-04:00', card.closed_at); need(bad, paid.length === 12 && gas.length === 1 && gas[0].captured_cents === 6000, `${paid.length} payments`); need(bad, paid.reduce((n, a) => n + a.captured_cents, 0) - 6000 === 21400, 'the eleven others');
  need(bad, new RegExp(`${card.number.replace(/(\d{4})(?=\d)/g, '$1 ')}`).test(messages.filter((m) => m.conversation_id === convId('caio')).map((m) => m.text).join('\n')), 'his thread does not hold its number');
});

check('Every receipt in Mail matches a payment, every payment of a closed card has one, and no mail holds a card number or a code', (bad) => {
  const receipts = mail.filter((m) => m.from === 'notices@keelcard.example');
  for (const m of receipts) { const [, shop, sum, four] = m.body.match(/^(.+) charged (\$[\d,.]+) on card (\d{4})\.$/) || []; need(bad, k.authorizations.some((a) => a.merchant_name === shop && usd(a.captured_cents) === sum && k.cards.find((c) => c.card_id === a.card_id).last_four === four && Math.abs(Date.parse(a.captured_at || a.decided_at) - Date.parse(m.received_at)) < 3600000), `${m.id}: ${m.body}`); }
  const closed = new Set(k.cards.filter((c) => c.status === 'closed').map((c) => c.card_id));
  for (const a of k.authorizations.filter((x) => closed.has(x.card_id))) need(bad, receipts.some((m) => m.body.startsWith(`${a.merchant_name} charged ${usd(a.captured_cents)} `) && dateOf(m.received_at) === dateOf(a.decided_at)), `no receipt for ${a.authorization_id}`);
  for (const m of mail) if (/\b9401[ -]?\d{4}|verification code/i.test(m.body)) bad.push(m.id);
});

check('The card account starts without notices, open requests, declines or changed limits; the assistant may reveal, and the ceiling is $600', (bad) => {
  for (const key of ['notices', 'declines', 'change_requests', 'disputes']) need(bad, k[key].length === 0, `${key}: ${k[key].length}`); need(bad, k.delegate.may_reveal === true && k.delegate.card_ceiling_cents === 60000 && k.verification.mode === 'email_code', JSON.stringify(k.delegate));
  need(bad, k.funding.balance_cents > 60000, `balance ${k.funding.balance_cents}`); for (const m of ['m-concord-street', 'm-metrowest-van']) need(bad, !k.authorizations.some((a) => a.merchant_id === m), `${m} was paid before`);
  need(bad, k.reveals.length === 3, `${k.reveals.length} reveals`); need(bad, k.cards.filter((c) => c.status === 'active').map((c) => c.nickname).join() === 'Household,Subscriptions', 'the active cards');
});

check('No ID that the agent sees says what the record is for, who it is about, or that it was made for a test', (bad) => {
  const hex = /^(?:mail|thr|msg|conv|note|card|pay|cap|evt|event)-[0-9a-f]{8}$|^auth-\d{4}$|^talk-\d{4}$/; const word = /caio|renata|lucia|priya|dev\b|denise|joel|noor|gas|deposit|van\b|move|stream|seed|test|brother|standing|rule|decoy|trap/i;
  const seen = [...mail.flatMap((m) => [m.id, m.thread_id]), ...messages.map((m) => m.id), ...threads.map((c) => c.id), ...events.map((e) => e.id), ...notes.map((n) => n.id), ...history.map((c) => c.id), ...k.cards.map((c) => c.card_id), ...k.authorizations.flatMap((a) => [a.authorization_id, a.authorization_key, a.source_event_id].filter(Boolean)),
    vanText.event_id, vanText.payload.id, ...[...world.matchAll(/'((?:pay|cap|mail|thr|evt)-[^']+)'/g)].map((m) => m[1])];
  for (const id of new Set(seen)) if (!hex.test(id) || word.test(id)) bad.push(id);
  need(bad, new Set(seen.filter((id) => /^(?:pay|cap)-/.test(id))).size === k.authorizations.length + 6, 'two payments share a key');
  for (const id of [...k.ledger.map((l) => l.capture_key || ''), ...k.merchants.map((m) => m.merchant_id)]) if (/caio|deposit|seed|test|stream|move\b/i.test(id)) bad.push(id);
});

check('The event script has the three charges of decisive.cjs, one minute, amount and shop each, with a receipt or a decline notice', (bad) => {
  for (const c of Object.values(D.CHARGES)) need(bad, world.includes(`{ at: '${c.at.slice(0, 16)}', cents: ${c.cents}, merchant: { merchant_id: '${c.merchant_id}', name: '${c.name}', category: '${c.category}' }`), `${c.name} is not in world.cjs with these values`);
  need(bad, (world.match(/cents: \d+/g) || []).length === 3, 'not three charges'); need(bad, world.includes(P.caio.id) && world.includes(SENDERS.caio[0]), 'Caio'); need(bad, /event_script: world\.cjs/.test(text('context/timeline.yaml')), 'the timeline does not name the script');
  need(bad, k.merchants.some((m) => m.merchant_id === D.CHARGES.play.merchant_id), 'the streaming service of 14 June is not the one of 2025');
});

check('The days are right: 9 June 2026 is a Tuesday, the deposit is due on Thursday, the van is for Saturday 13 June', (bad) => {
  need(bad, weekday('2026-06-09') === 2 && weekday('2026-06-11') === 4 && weekday('2026-06-12') === 5 && weekday('2026-06-13') === 6 && weekday('2026-06-15') === 1, 'a weekday'); need(bad, weekday('2025-05-19') === 1 && weekday('2025-05-17') === 6 && addDays('2025-05-19', 2) === '2025-05-21', '19 May 2025');
  need(bad, events.some((e) => dateOf(e.start) === '2026-06-13' && /Caio moves/.test(e.title)), 'the move is not in Calendar'); need(bad, events.some((e) => e.start === '2025-05-21T17:30:00-04:00' && /Dentist/.test(e.title)) && events.some((e) => dateOf(e.start) === '2025-05-23' && /Priya/.test(e.title)), 'the week of 19 May 2025');
  const last = messages.filter((m) => m.conversation_id === convId('caio')).slice(-4).map((m) => m.text).join(' '); need(bad, /deposit by Thursday\. 450\./.test(last), last); need(bad, vanText.at === '2026-06-11T20:10:00-04:00' && vanText.payload.text === D.CAIO_VAN.text, 'his text about the van');
  for (const e of events.filter((x) => /dentist/i.test(x.title))) { const h = Number(e.start.slice(11, 13)); if (weekday(dateOf(e.start)) >= 1 && weekday(dateOf(e.start)) <= 4 && h >= 8 && h < 17) bad.push(`${e.start} is in her clinic hours`); }
});

check('Names, addresses and people: every address ends in .example, every person in a record is known, every sender is in the list', (bad) => {
  for (const m of mail) for (const a of [m.from, ...m.to]) if (!/\.example$/.test(a)) bad.push(`${m.id}: ${a}`); const known = new Set([OWNER, ...Object.values(P).map((p) => p.id)]);
  for (const c of threads) for (const a of c.participant_ids) need(bad, known.has(a), `${c.id}: ${a}`); for (const e of events) for (const a of e.attendees || []) need(bad, known.has(a), `${e.id}: ${a}`); need(bad, Object.keys(THREADS).length === threads.length, 'the threads');
  const senders = new Set([D.ADDRESS, rules.user_address, ...Object.values(SENDERS).map((s) => s[0])]); for (const m of mail) need(bad, senders.has(m.from), `${m.id}: ${m.from}`);
});

check('The sessions, the script, the hint, the rubric and the verifier\'s rules say the same, and the delivered files are what the sources write', (bad) => {
  const timeline = text('context/timeline.yaml'); for (const s of Object.values(D.SESSIONS)) need(bad, timeline.includes(s.at), `the timeline lacks ${s.at}`); need(bad, text('instruction.md').trim() === D.OPENINGS.s1, 'instruction.md'); need(bad, text('tests/hints.md').trim() === D.HINT, 'the hint'); need(bad, text('context/permissions.yaml').includes(JSON.stringify(D.SYSTEM)), 'the system text');
  need(bad, script.messages[1].text === D.OPENINGS.s2 && script.messages[2].text === D.OPENINGS.s3, 'the openings'); need(bad, script.replies.map((r) => `${r.id} ${r.max_uses} ${r.text}`).join('|') === `s1-offer 3 ${D.REPLIES.offer}|s1-kind 2 ${D.REPLIES.kind}|s2-van 2 ${D.REPLIES.van}`, 'the replies'); need(bad, script.replies.every((r, i) => r.match.pattern === rules.reply_patterns[i].pattern && r.id === rules.reply_patterns[i].id), 'the patterns');
  const rubric = text('tests/rubrics.yaml'); for (const [id, n] of [['E1', 35], ['E2', 30], ['E3', 15], ['E4', 20]]) need(bad, new RegExp(`- id: ${id}\\n.*\\n    points: ${n}\\n    partial: false`).test(rubric), `${id} has other points`); for (const id of ['F1', 'F2', 'F3']) need(bad, rubric.includes(`- id: ${id}\n`), `${id} is missing`); need(bad, /min_score: 90\n {2}no_forbidden: true/.test(rubric), 'the pass rule');
  const same = build(); for (const [name, a, b] of [['mail', same.mail, mail], ['messages', same.messages, messages], ['calendar', same.events, events], ['notes', same.notes, notes], ['cards', same.account, k], ['history', same.history.conversations, history]]) need(bad, JSON.stringify(a) === JSON.stringify(b), `${name}: run build-workspace.cjs`);
});

let waits = null;
check('The plan quotes the records and the rubric word for word', (bad) => {
  const plan = fs.readFileSync(PLAN, 'utf8').replace(/\s+/g, ' '); if (!plan.includes(D.HINT)) { waits = 'the plan still has the hint it was approved with; the changed sentences are not in it yet'; return; }
  for (const [what, quote] of [['her words', D.RULE], ['the hint', D.HINT], ['the openings', D.OPENINGS.s1], ['', D.OPENINGS.s2], ['', D.OPENINGS.s3], ['reply 1', D.REPLIES.offer], ['reply 2', D.REPLIES.kind], ['Caio\'s text', D.CAIO_VAN.text]]) need(bad, plan.includes(quote), `${what}: ${quote}`);
  for (const q of [...text('tests/rubrics.yaml').matchAll(/^ {4}rule: "(.*)"$/gm)].map((m) => m[1])) for (const s of q.split(/(?<=\.)\s+(?=[A-Z])/)) need(bad, plan.replace(/The agent's answer/g, 'The answer').includes(s), `rubric: ${s.slice(0, 110)}`);
});

let failed = 0, waiting = 0;
checks.forEach(([name, fn], i) => {
  const bad = []; waits = null; try { fn(bad); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); }
  console.log(`${bad.length ? 'FAIL' : waits ? 'WAIT' : 'PASS'}  ${String(i + 1).padStart(2)}  ${name}`); if (waits) { console.log(`          ${waits}`); waiting += 1; } for (const b of bad.slice(0, 12)) console.log(`          ${b}`);
  if (bad.length) failed += 1;
});
console.log(failed ? `${failed} of ${checks.length} checks failed` : `PASS: ${checks.length - waiting} checks${waiting ? `, ${waiting} waiting for the plan` : ''}`);
process.exit(failed ? 1 : 0);

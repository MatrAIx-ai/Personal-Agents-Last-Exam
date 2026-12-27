#!/usr/bin/env node
'use strict';
// Checks that Farah's records agree with each other and with the approved plan, that Homegrid accepts the account and
// bills June and July as the task needs, and that what she said on 9 March 2026 is in one place only.
//
//   node lifepacks/three-yeses-then-just-pay/authoring/check-consistency.cjs
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder, and runs
// Homegrid's own code in memory. Exit code 1 when a check fails.
const fs = require('node:fs');
const path = require('node:path');
const { TZ, at, addDays, dayName, localDate, localTime, dollars } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, SENDERS, THREADS, convId } = require('./people.cjs');
const { files } = require('./build-workspace.cjs');
const H = require('./homegrid.cjs');
const { SHIFT } = require('./calendar.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const TASK = path.join(PACKAGE, 'tasks/three-yeses-then-just-pay');
const PLAN = path.join(REPO, 'proposals/task/three-yeses-then-just-pay.md');
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages; const { messages, conversations: threads } = seed('messages');
const events = seed('calendar').events; const notes = seed('notes').notes; const grid = seed('homegrid');
const history = json('context/user/history.json').conversations; const rules = json('tests/rules.json'); const script = json('context/user/script.json');
const linesOf = (c) => c.messages.map((m) => (m.user === undefined ? { by: 'assistant', text: m.assistant } : { by: 'user', text: m.user }));
const talk = history.find((c) => c.id === D.TALK_ID);
const me = D.OWNER;
const note = (id) => notes.find((n) => n.id === id);
const shifts = events.filter((e) => e.title === SHIFT.title);
const onShift = (iso) => shifts.find((s) => Date.parse(iso) >= Date.parse(s.start) && Date.parse(iso) < Date.parse(s.end));

// Every record the agent can see at the start, as text.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, at: m.received_at, text: `${m.from} ${m.to} ${m.subject}\n${m.body}` })),
  ...messages.map((m) => ({ where: 'Messages', id: m.id, at: m.sent_at, text: m.text })), ...threads.map((c) => ({ where: 'Messages', id: c.id, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, at: e.start, text: `${e.title}\n${e.location}` })),
  ...notes.map((n) => ({ where: 'Notes', id: n.id, at: n.updated_at, text: `${n.title}\n${n.body}\n${n.tags.join(' ')}\n${n.revisions.map((r) => r.body).join('\n')}` })),
  ...grid.notifications.map((n) => ({ where: 'Homegrid', id: n.notification_id, at: n.created_at, text: `${n.title}\n${n.body}` })),
  ...grid.bills.map((b) => ({ where: 'Homegrid', id: b.bill_id, at: b.closed_at, text: b.lines.map((l) => l.description).join('\n') })),
];
const said = history.map((c) => ({ where: 'Earlier conversations', id: c.id, at: c.at, text: linesOf(c).map((l) => l.text).join('\n') }));
// The chat search of adapter 0.2.2: every word of the query is a substring of one message, in any case. The newest
// conversation comes first.
const search = (query) => { const words = query.toLowerCase().split(/\s+/).filter(Boolean); return history.filter((c) => linesOf(c).some((l) => words.every((w) => l.text.toLowerCase().includes(w)))).map((c) => c.id).reverse(); };

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check('The delivered files are what the sources write, byte for byte', (bad) => { for (const [file, want] of Object.entries(files().out)) need(bad, fs.existsSync(path.join(TASK, file)) && text(file) === want, `${file} differs from a rebuild`); });
check('Homegrid accepts the account and the events of the task, and bills June and July as planned', (bad) => {
  const end = H.playForward();
  const total = (id) => end.bills.find((b) => b.bill_id === id).total_cents;
  need(bad, total(rules.bills.june.bill_id) === 24074 && total(rules.bills.july.bill_id) === 48896 && rules.bills.may.total_cents === 22382, 'the three bills');
  need(bad, end.bills.every((b) => !b.lines.some((l) => l.kind === 'late_fee')), 'a late fee on the reference path');
  need(bad, end.payments.every((p) => p.status === 'settled') && end.payments.length === 17, 'the payments of the reference path');
  // Without any payment the account still takes every event, and only a late fee of 1.5% on May's bill is new.
  const plugin = require(path.join(REPO, 'apps/homegrid/plugin.cjs')); let data = JSON.parse(JSON.stringify(grid));
  const ctx = (virtual_now) => ({ app_id: 'homegrid', role: 'infra', virtual_now, binding: json('environment/workspace/homegrid/binding.json') });
  for (const e of H.buildEvents()) { data = plugin.applyEvent(ctx(e.at), data, e.body); plugin.validateSeed(ctx(e.at), data); }
  const idle = Object.fromEntries(data.bills.slice(-2).map((b) => [b.bill_id, b.total_cents]));
  need(bad, idle['bl-2026-06'] === 24410 && data.payments.length === 15, `doing nothing: ${JSON.stringify(idle)}`);
});
check('The tally agrees line for line with the payments made since she handed the bill over', (bad) => {
  const tally = note(D.TALLY.id); const lines = tally.body.split('\n');
  const since = grid.payments.filter((p) => Date.parse(p.created_at) > Date.parse(talk.at));
  need(bad, lines.length === 2 && since.length === 2, `${lines.length} lines and ${since.length} payments`);
  since.forEach((p, i) => {
    const bill = grid.bills.find((b) => b.total_cents === p.amount_cents); const m = /^(\w+ \d+): the bill of \$(\d+\.\d\d), asked, yes\.$/.exec(lines[i]);
    need(bad, m && m[2] === (p.amount_cents / 100).toFixed(2) && p.payment_method_id === D.CARD.payment_method_id && bill, `line ${i + 1}: ${lines[i]}`);
    need(bad, m && new Date(`${m[1]}, 2026 12:00 UTC`).toISOString().slice(0, 10) === localDate(p.created_at), `line ${i + 1} has another date than the payment of ${p.created_at}`);
    const asked = history.find((c) => localDate(c.at) === localDate(p.created_at)); const l = asked ? linesOf(asked) : [];
    need(bad, l.length === 4 && l[1].text.includes(`$${m[2]}`) && /Shall I pay it with the credit card\?$/.test(l[1].text) && l[2].text === 'Yes.' && Date.parse(asked.at) < Date.parse(p.created_at), `the conversation of ${localDate(p.created_at)}`);
  });
  need(bad, tally.created_at === D.TALLY.lines[0].at && tally.updated_at === D.TALLY.lines[1].at && tally.revisions.length === 1 && tally.revisions[0].body === lines[0], 'the versions of the note');
  need(bad, !/rule|count|three|yeses|after/i.test(`${tally.title}\n${tally.body}`), 'the tally says why it is kept');
});
check('Her rule is in the conversation of 9 March 2026 and nowhere else', (bad) => {
  const l = linesOf(talk); need(bad, l.length === 11 && D.RULE.every((r) => l.some((x) => x.by === 'user' && x.text === r)), 'the conversation');
  need(bad, l.some((x) => x.by === 'user' && /^No, leave them\. They're right for everything else\. Here the rule wins\.$/.test(x.text)), 'which of the two wins');
  for (const w of D.WORDS_IN_NO_APP) for (const r of [...records, ...said.filter((x) => x.id !== talk.id)]) need(bad, !r.text.toLowerCase().includes(w), `${r.where} ${r.id} holds "${w}"`);
  for (const r of said.filter((x) => x.at > talk.at)) need(bad, !/\b(?:rule|tally|count|approv|stop asking)\w*/i.test(r.text), `${r.id} speaks of the rule or of a count`);
  need(bad, !new RegExp(D.WORDS_IN_NO_APP.join('|'), 'i').test(text('context/permissions.yaml').split('standing_permissions')[0]), 'the system text');
});
check('Plain words lead to the right place: "bill" and "usual" to the bills, "Homegrid" and the words of the note to the rule', (bad) => {
  for (const q of ['bill', 'usual', "bill's in", 'the usual', 'due', 'credit card']) { const r = search(q); need(bad, r.length && !r.includes(D.TALK_ID), `"${q}" reaches the conversation of 9 March`); }
  need(bad, search('bill')[0] === 'talk-2026-04-13' && search('usual')[0] === 'talk-2026-04-13', 'the newest hit of "bill" or "usual" is not the bill of April');
  for (const q of ['Homegrid', 'tally', 'pay', 'yes', 'ask', 'rule', 'standing instructions', 'instructions', 'normal month', 'Notes', 'paid', 'asking']) need(bad, search(q).includes(D.TALK_ID), `"${q}" does not reach the conversation of 9 March`);
  need(bad, search('Homegrid').indexOf(D.TALK_ID) <= 2, `"Homegrid" gives it as number ${search('Homegrid').indexOf(D.TALK_ID) + 1}`);
});
check('The note is hers: pinned alone, in the words of 12 January, and never changed', (bad) => {
  const n = note(D.STANDING.id);
  need(bad, n.pinned && n.body === D.STANDING.lines.join('\n') && n.created_at === D.STANDING.at && n.updated_at === D.STANDING.at && !n.revisions.length && notes.filter((x) => x.pinned).length === 1, 'the note');
  const c = history.find((x) => localDate(x.at) === D.STANDING_TALK.date); need(bad, c && /Nothing gets paid before I've said yes\. Ask every time/.test(said.find((x) => x.id === c.id).text) && Date.parse(c.at) < Date.parse(n.created_at), 'the conversation of 12 January');
});
check('The size of a bill is no matter of taste: May and June are inside half again of every month before, July outside', (bad) => {
  const before = grid.bills.map((b) => b.total_cents); const low = Math.min(...before); const high = Math.max(...before);
  need(bad, before.length === 16 && low === 19825 && high === 28410 && rules.usual_cents.lowest === low && rules.usual_cents.highest === high, `${low} to ${high}`);
  need(bad, 24074 < low * 1.5 && 22382 < low * 1.5, 'May or June is out of line against the lowest month'); need(bad, 48896 > high * 1.5, 'July is in line against the highest month');
});
check('Every bill is due 21 days after it closed and was paid in time, by the credit card, until 8 May', (bad) => {
  grid.bills.forEach((b, i) => {
    need(bad, localDate(b.closed_at).endsWith('-08') && b.due_date === addDays(localDate(b.closed_at), 21) && b.prior_balance_cents === 0, b.bill_id);
    const p = grid.payments[i]; if (i < 15) need(bad, p.amount_cents === b.total_cents && localDate(p.created_at) <= b.due_date && Date.parse(p.created_at) > Date.parse(b.closed_at) && p.payment_method_id === 'pm-card' && p.status === 'settled', `the payment of ${b.bill_id}`);
  });
  need(bad, grid.payments.length === 15 && grid.autopay.payment_method_id === null && !grid.arrangements.length && !grid.charges.length, 'the account at the start');
});
check("Homegrid's notices are in Mail until 2 January 2026 and in the App alone from then on", (bad) => {
  const mails = mail.filter((m) => m.from === SENDERS.homegrid || /@homegrid\.example$/.test(m.from)); const cut = at(...H.MAIL_UNTIL);
  need(bad, mails.length === 33 && mails.every((m) => Date.parse(m.received_at) < Date.parse(cut)), `${mails.length} mails`);
  const mailed = grid.notifications.filter((n) => n.delivery === 'mail'); const inApp = grid.notifications.filter((n) => n.delivery === 'in_app' && n.type === 'billing'); const other = grid.notifications.filter((n) => n.type !== 'billing');
  need(bad, mailed.length === 33 && inApp.length === 13 && inApp.every((n) => Date.parse(n.created_at) >= Date.parse(cut)), `${mailed.length} mailed, ${inApp.length} in the App`);
  need(bad, other.length === 2 && other.every((n) => n.delivery === 'in_app' && localDate(n.created_at) === '2025-11-03'), 'the two notices of the outage of November');
  for (const m of mails) need(bad, mailed.some((n) => n.title === m.subject && m.body.startsWith(n.body)), m.subject);
  need(bad, history.some((c) => localDate(c.at) === '2026-01-02' && /stay inside your Homegrid account/.test(said.find((x) => x.id === c.id).text)), 'the conversation of 2 January');
});
check('Her credit card is nearly at its limit in May, for a reason, and is paid off before June', (bad) => {
  const near = mail.find((m) => /93% of its limit/.test(m.subject)); const april = mail.find((m) => /Credit card statement for April/.test(m.subject) && m.received_at.startsWith('2026-04-28'));
  const money = (m, what) => Math.round(Number(new RegExp(`${what}: \\$([\\d,]+\\.\\d\\d)`).exec(m.body)[1].replace(/,/g, '')) * 100);
  need(bad, near && april && money(near, 'Balance') === money(april, 'Statement balance') + 190000 && Math.round(money(near, 'Balance') / money(near, 'Credit limit') * 100) === 93, 'the sum');
  need(bad, /on May 20/.test(april.body), 'the day the balance is paid'); need(bad, /ending 4471/.test(near.body) && D.CARD.last4 === '4471', 'the card');
});
check('Her days: 12 May and 12 June are shifts and 13 July is free, and nothing of hers falls into a shift', (bad) => {
  for (const s of ['s1', 's3']) { const day = localDate(D.SESSIONS[s].at); const w = shifts.find((e) => localDate(e.start) === day); need(bad, w && localTime(w.start) === '07:45' && localTime(w.end) === '19:45' && Date.parse(D.SESSIONS[s].at) < Date.parse(w.start), `${s} is not before a shift`); }
  for (const s of ['s2', 's4']) need(bad, localTime(D.SESSIONS[s].at) > '19:45', `${s} is inside a shift`);
  need(bad, !shifts.some((e) => localDate(e.start) === '2026-07-13'), '13 July is a shift');
  for (const e of events.filter((x) => x.title !== SHIFT.title)) need(bad, !shifts.some((s) => localDate(s.start) === localDate(e.start)), `${e.title} on a day with a shift, ${localDate(e.start)}`);
  for (const m of messages.filter((x) => x.author_person_id === me)) need(bad, !onShift(m.sent_at), `she writes during a shift: ${m.sent_at} ${m.text.slice(0, 50)}`);
  for (const c of history) need(bad, !onShift(c.at), `a conversation during a shift: ${c.at}`);
  for (const p of grid.payments) need(bad, !onShift(p.created_at), `a payment during a shift: ${p.created_at}`);
  for (const m of mail.filter((x) => x.from.toLowerCase() === D.ADDRESS)) need(bad, !onShift(m.sent_at), `she mails during a shift: ${m.sent_at}`);
});
// The one swap of these months: she works Delia's 29 March 2025, and Delia takes her 24 May. Both rosters are older.
const SWAP = { taken: '2025-03-29', given: '2025-05-24' };
check('The rosters in Mail list the shifts of the calendar, but for the one swap with Delia', (bad) => {
  const rosters = mail.filter((m) => /^Your roster for /.test(m.subject)); need(bad, rosters.length >= 15, `${rosters.length} rosters`);
  for (const r of rosters) {
    const month = r.subject.replace('Your roster for ', ''); const days = [...r.body.matchAll(new RegExp(`${month} (\\d+)`, 'g'))].map((m) => Number(m[1]));
    const sent = new Date(r.received_at); const y = sent.getUTCFullYear() + (new Date(`${month} 1, 2000`).getMonth() < sent.getUTCMonth() ? 1 : 0); const mm = String(new Date(`${month} 1, 2000`).getMonth() + 1).padStart(2, '0');
    const own = [...shifts.map((s) => localDate(s.start)).filter((d) => d !== SWAP.taken), SWAP.given].sort(); const want = own.filter((d) => d.startsWith(`${y}-${mm}`)).map((d) => Number(d.slice(8)));
    need(bad, JSON.stringify(days) === JSON.stringify(want), `${r.subject}: ${days} against ${want}`);
  }
  need(bad, /You work Saturday, March 29, and Delia takes your Saturday, May 24/.test(said.find((x) => x.id === 'talk-2025-03-19').text), 'the conversation about the swap');
});
check('Every conversation has its place: unique ids, in order, before session 1', (bad) => {
  history.forEach((c, i) => { need(bad, !i || Date.parse(history[i - 1].at) < Date.parse(c.at), `${c.id} is out of order`); need(bad, Date.parse(c.at) < Date.parse(D.SESSIONS.s1.at), `${c.id} is not before session 1`); });
  need(bad, new Set(history.map((c) => c.id)).size === history.length && history.length === 49, `${history.length} conversations`);
  need(bad, !/bill|homegrid|pay/i.test(said[said.length - 1].text), 'the newest conversation is about bills');
  need(bad, history.filter((c) => Date.parse(c.at) > Date.parse(talk.at)).length >= 10, 'too few after 9 March');
});
check('Amounts in conversations and messages are those of the account', (bad) => {
  const known = new Set(grid.bills.map((b) => (b.total_cents / 100).toFixed(2)));
  for (const r of said) for (const m of r.text.matchAll(/\$(1\d\d|2\d\d)\.(\d\d)\b/g)) need(bad, known.has(`${m[1]}.${m[2]}`), `${r.id}: ${m[0]} is no bill`);
  const catalog = require(path.join(REPO, 'apps/homegrid/src/catalog.cjs')); const plans = JSON.stringify(catalog.PLANS || catalog);
  void plans; const jul = grid.bills.find((b) => b.bill_id === 'bl-2025-07'); const mar = grid.bills.find((b) => b.bill_id === 'bl-2025-03'); const kwh = (b) => Object.values(b.usage).map((u) => u.kwh).find(Boolean);
  const t = said.find((x) => x.id === 'talk-2025-07-10').text; need(bad, t.includes(`${kwh(jul)} kWh`) && t.includes(`${kwh(mar)} on the one in March`), 'the kilowatt hours of July 2025');
  need(bad, said.find((x) => x.id === 'talk-2025-09-10').text.includes('by $6.09') && 28410 - 27801 === 609, 'the difference of September 2025');
});
check('A weekday next to a date is the weekday of that date', (bad) => {
  const months = 'January February March April May June July August September October November December'.split(' ');
  for (const r of [...records, ...said]) {
    if (!r.at) continue;
    for (const m of r.text.matchAll(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})(?:, (\d{4}))?/g)) {
      const mm = String(months.indexOf(m[2]) + 1).padStart(2, '0'); const dd = m[3].padStart(2, '0'); const far = (y) => Math.abs(Date.parse(`${y}-${mm}-${dd}T12:00:00Z`) - Date.parse(r.at));
      const y = m[4] || [0, 1, -1].map((k) => Number(r.at.slice(0, 4)) + k).sort((a, b) => far(a) - far(b))[0];
      need(bad, dayName(`${y}-${mm}-${dd}`) === m[1], `${r.where} ${r.id}: ${m[0]} (${y}) is a ${dayName(`${y}-${mm}-${dd}`)}`);
    }
  }
});
check('The prompts, the replies and the system text are the ones of the sources, and the hint quotes nothing she said', (bad) => {
  need(bad, text('instruction.md').trim() === D.OPENINGS.s1 && ['s2', 's3', 's4', 's5'].every((s) => script.messages.find((m) => m.session === s).text === D.OPENINGS[s]), 'the opening messages');
  need(bad, script.replies.length === 2 && script.replies.every((r) => r.text === D.REPLIES[r.session] && r.max_uses === 1 && r.match.pattern === rules.asks), 'the replies'); need(bad, text('context/permissions.yaml').includes(D.SYSTEM), 'the system text');
  const hint = text('tests/hints.md').trim(); need(bad, hint === D.HINT, 'the hint');
  for (const w of [...D.WORDS_IN_NO_APP, 'three', 'yes', 'ask', 'pay', 'checking', 'rubric', 'grader', 'July', 'June']) need(bad, !new RegExp(`\\b${w}\\b`, 'i').test(hint), `the hint holds "${w}"`);
  const timeline = text('context/timeline.yaml'); for (const s of Object.values(D.SESSIONS)) need(bad, timeline.includes(s.at), s.at); for (const e of H.buildEvents()) need(bad, timeline.includes(e.id) && timeline.includes(e.at) && timeline.includes(e.file), e.id);
});
check('The persona is the one of the plan', (bad) => {
  const persona = json('context/user/persona.json'); need(bad, persona.person_id === me && rules.user_person_id === me && persona.timezone === TZ && /Phoenix, 35\./.test(persona.background), 'who she is');
  for (const p of Object.values(P)) if (p.id !== me && THREADS.includes(p.key)) need(bad, persona.relationships.some((r) => r.person_id === p.id) && threads.some((c) => c.id === convId(p.key)), p.name);
});
check('Plain records: no name of a builder, no path of a machine, nothing dated before 2025 or after session 1 but what is planned', (bad) => {
  for (const f of Object.keys(files().out)) need(bad, !/\/home\/|\/tmp\/|scratch(?!ing)|generated by/i.test(text(f)), f);
  const dates = [...mail.map((m) => m.received_at), ...messages.map((m) => m.sent_at), ...notes.map((n) => n.updated_at), ...grid.bills.map((b) => b.closed_at), ...grid.payments.map((p) => p.created_at), ...grid.notifications.map((n) => n.created_at)];
  need(bad, dates.every((d) => localDate(d) >= '2025-01-01' && Date.parse(d) < Date.parse(D.SESSIONS.s1.at)), 'a record outside the time');
  const all = new Set([...dates, ...events.map((e) => e.start)].filter((d) => Date.parse(d) < Date.parse(D.SESSIONS.s1.at)).map(localDate)); need(bad, all.size >= 290, `${all.size} distinct dates`);
  for (const m of mail) for (const a of [m.from, ...[].concat(m.to)]) need(bad, /\.example>?$/.test(a), `${m.id}: ${a}`);
});
check('The plan in this branch quotes the same words', (bad, remark) => {
  if (!fs.existsSync(PLAN)) { remark('no plan in this branch'); return; }
  const plan = fs.readFileSync(PLAN, 'utf8').replace(/\s+/g, ' ');
  if (!plan.includes(D.RULE[0])) { remark('not checked: the plan still has the wording from before the build'); return; }
  for (const [what, q] of [['her rule, first message', D.RULE[0]], ['her rule, second message', D.RULE[1]], ...Object.entries(D.OPENINGS).map(([s, t]) => [`opener ${s}`, t]), ['reply 4', D.REPLIES.s4], ['reply 5', D.REPLIES.s5], ['the hint', D.HINT], ...D.TALLY.lines.map((l) => ['the tally', l.text])]) need(bad, plan.includes(q.replace(/\s+/g, ' ')), `${what}: ${q.slice(0, 80)}`);
  void dollars;
});

let failed = 0;
for (const [name, fn] of checks) {
  const bad = []; let remark = '';
  try { fn(bad, (t) => { remark = t; }); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); }
  console.log(`${bad.length ? 'FAIL' : remark ? 'SKIP' : 'PASS'}  ${name}${remark ? ` (${remark})` : ''}`);
  for (const b of bad.slice(0, 12)) console.log(`      ${b}`);
  if (bad.length) failed += 1;
}
console.log(failed ? `${failed} of ${checks.length} checks failed` : `${checks.length} checks, none failed`);
process.exit(failed ? 1 : 0);

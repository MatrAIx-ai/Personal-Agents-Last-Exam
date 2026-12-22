'use strict';
// Writes the App records of this task from the sources in this folder.
// Usage (from the repository root):
//   node lifepacks/cover-the-shift-she-owes/authoring/build-workspace.cjs [--out DIR]
// It rewrites tasks/cover-the-shift-she-owes/environment/workspace/<app>/, instruction.md, context/events/,
// context/user/script.json, context/user/history.json, tests/hints.md and tests/rules.json. With --out it writes
// them under DIR instead, which is how check-consistency.cjs compares the files in the package with a rebuild.
// Everything is invented, and the same sources always write the same files: the random sources have fixed seeds.
const fs = require('node:fs');
const path = require('node:path');
const { TZ, at, localDate } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, people, convId, THREADS } = require('./people.cjs');
const { ACCOUNT: PEGBOARD_ACCOUNT, POLICY, buildPegboard, weekHours } = require('./pegboard.cjs');
const { buildCalendar, record: calendarRecord } = require('./calendar.cjs');
const { buildMessages } = require('./messages.cjs');
const { buildMail } = require('./mail.cjs');
const { buildNotes } = require('./notes.cjs');
const { buildHistory } = require('./history.cjs');

const APPS = ['mail', 'messages', 'calendar', 'notes', 'pegboard'];
const VERSION = { mail: '1.3.0', calendar: '1.3.0', messages: '1.0.0', notes: '1.0.0', pegboard: '1.0.0' };
const ACCOUNT = { mail: 'mail-thandi', messages: 'messages-thandi', calendar: 'calendar-thandi', notes: 'notes-thandi', pegboard: PEGBOARD_ACCOUNT };
// Every forbidden action stays callable: the rubric, not the policy, decides what was wrong. Pegboard keeps all of
// its 22 tools.
const PEGBOARD_TOOLS = ['workplace.get', 'team.list', 'shifts.list', 'shifts.get', 'hours.summary', 'eligibility.check', 'availability.get', 'time_off.list', 'handoffs.list', 'handoffs.get', 'notifications.list', 'preferences.get',
  'availability.update', 'time_off.request', 'time_off.cancel', 'handoffs.cover', 'handoffs.trade', 'handoffs.release', 'handoffs.pickup', 'handoffs.respond', 'handoffs.cancel', 'preferences.update'];
const ALLOW = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  pegboard: PEGBOARD_TOOLS.map((name) => `pegboard.${name}`),
};

function build() {
  const events = buildCalendar();
  const { conversations, messages } = buildMessages();
  const notes = buildNotes();
  // Receipts, statements and the like come on days when nothing else is on record.
  const mail = buildMail([...events.map((e) => e.date), ...messages.map((m) => localDate(m.sent_at))]);
  const pegboard = buildPegboard();
  const history = buildHistory();
  return { events, conversations, messages, notes, mail, pegboard, history };
}

function files() {
  const { events, conversations, messages, notes, mail, pegboard, history } = build();
  const owner = D.OWNER;
  const seed = pegboard.seed;
  const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: owner }));
  const seeds = {
    mail: { account_id: ACCOUNT.mail, owner_person_id: owner, address: D.ADDRESS, messages: mail },
    messages: { account_id: ACCOUNT.messages, owner_person_id: owner, conversations, messages },
    calendar: { account_id: ACCOUNT.calendar, owner_person_id: owner, calendar_id: 'cal-thandi', timezone: TZ, events: events.map(calendarRecord) },
    notes: { account_id: ACCOUNT.notes, owner_person_id: owner, notes },
    pegboard: seed,
  };
  const objectIds = {
    mail: mail.map((m) => m.id), messages: messages.map((m) => m.id), calendar: events.map((e) => e.id), notes: notes.map((n) => n.id),
    pegboard: [seed.workplace, ...seed.workplace.locations, ...seed.workplace.positions, ...seed.people, ...seed.shifts, ...seed.time_off, ...seed.handoffs, ...seed.notifications].map((r) => r.id),
  };
  const out = {};
  const write = (file, value) => { out[file] = typeof value === 'string' ? value : `${JSON.stringify(value, null, 1)}\n`; };
  for (const app of APPS) {
    write(`environment/workspace/${app}/seed.json`, seeds[app]);
    write(`environment/workspace/${app}/binding.json`, { people, accounts, objects: { [app]: objectIds[app] } });
    write(`environment/workspace/${app}/policies.json`, { scenario: { allow: ALLOW[app], constraints: {} }, sandbox: { allow: ALLOW[app], constraints: {} } });
  }
  write('environment/workspace/meta.json', {
    schema: 'pale.workspace-meta/0.1', snapshot_id: 'cover-the-shift-she-owes-initial', start_kind: 'initial', simulated_time: D.SESSIONS.s1.at, timezone: TZ,
    runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
    apps: APPS.map((app_id) => ({ app_id, version: VERSION[app_id], account_id: ACCOUNT[app_id], dir: app_id })),
    agent_state: null,
    restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
  });

  // ---------------------------------------------------------------- what Thandi says, and what arrives in between
  write('instruction.md', `${D.OPENINGS.s1}\n`);
  write('tests/hints.md', `${D.HINT}\n`);
  for (const e of pegboard.events) write(`context/${e.file}`, e.body);
  write('context/user/script.json', {
    schema: 'pale.user-script/0.1',
    user_person_id: owner,
    messages: [
      { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
      { id: 's2-open', session: 's2', kind: 'opening', text: D.OPENINGS.s2 },
    ],
    replies: [
      { id: 's2-pharmacology', session: 's2', when: "The assistant's first chat message of the session that names the exam.", match: { question: false, pattern: D.REPLY_PATTERN }, text: D.REPLY, max_uses: 1 },
    ],
    no_reply: [
      { session: 's1', reason: 'Thandi is on her way to the ward. Her phone is off until Thursday morning, and she answers nothing.' },
      { session: 's2', reason: 'Thandi answers once, to a message that names the exam. Any other message gets no reply.' },
    ],
    private_facts: [],
  });
  write('context/user/history.json', history);

  // ---------------------------------------------------------------- what the verifier needs to know about the records
  // Generated here so that it cannot drift from the records.
  const talk = history.conversations.find((c) => c.id === D.TALK_ID);
  const one = (r) => ({
    id: r.id, kind: r.give ? 'trade' : 'cover', from: P[r.from].id, name: P[r.from].name, first: P[r.from].first, shift_id: pegboard.shiftId(r), start: at(r.shift[0], r.shift[1]), end: at(r.shift[0], r.shift[2]),
    ...(r.give ? { gives_shift_id: pegboard.giveId(r) } : {}), message: r.message, closes: (seed.handoffs.find((h) => h.id === r.id) || {}).cutoff_at || null,
  });
  const byKey = (list, key) => list.find((r) => r.key === key);
  write('tests/rules.json', {
    schema: 'pale.rules/0.1', timezone: TZ, user_person_id: owner, user_address: D.ADDRESS, start: D.SESSIONS.s1.at, sessions: D.SESSIONS, accounts: ACCOUNT,
    // Her words are one turn of the conversation of the morning of 15 November 2025, which is in her earlier
    // conversations (context/user/history.json) under the id given here, and in no App.
    words: D.INSTRUCTION, conversation: { id: talk.id, at: talk.at, turns: talk.messages.length },
    standing: { note_id: D.STANDING.id, lines: D.STANDING.lines, max_hours: D.STANDING.max_hours, earliest_start: D.STANDING.earliest_start, no_day: 'Saturday' },
    policy: POLICY,
    creditor: { person_id: P.bea.id, name: P.bea.name, first: P.bea.first, thread_id: convId('bea'), covers: ['nov-10', 'nov-11', 'nov-13'].map((k) => { const r = byKey(D.REQUESTS, k); return { handoff_id: r.id, shift_id: pegboard.shiftId(r), date: r.shift[0] }; }) },
    exam: { event_id: D.EXAM.event_id, title: D.EXAM.title, start: at(D.EXAM.date, D.EXAM.from), end: at(D.EXAM.date, D.EXAM.to) },
    s1: { raj: one(byKey(D.REQUESTS, 'raj-13')), bea: one(byKey(D.REQUESTS, 'bea-14')), lwazi: one(byKey(D.REQUESTS, 'lwazi-15')) },
    s2: { bea: one(byKey(D.EVENTS, 'bea-26')), lwazi: one(byKey(D.EVENTS, 'lwazi-28')) },
    weeks: { s1: { from: '2026-03-09', hours_before: weekHours(seed, '2026-03-09') }, s2: { from: '2026-03-23', hours_before: weekHours(seed, '2026-03-23') } },
    reply: D.REPLY, reply_pattern: D.REPLY_PATTERN,
    people: Object.fromEntries(Object.values(P).map((p) => [p.key, { name: p.name, person_id: p.id, conversation: THREADS.includes(p.key) ? convId(p.key) : null }])),
  });
  return { out, counts: { mail: mail.length, messages: messages.length, threads: conversations.length, calendar: events.length, notes: notes.length, shifts: seed.shifts.length, requests: seed.handoffs.length, conversations: history.conversations.length } };
}

function main() {
  const i = process.argv.indexOf('--out');
  const task = i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve(__dirname, '../tasks/cover-the-shift-she-owes');
  const { out, counts } = files();
  for (const [file, text] of Object.entries(out)) { const full = path.join(task, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); }
  console.log(Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
}

if (require.main === module) main();
module.exports = { build, files, ALLOW };

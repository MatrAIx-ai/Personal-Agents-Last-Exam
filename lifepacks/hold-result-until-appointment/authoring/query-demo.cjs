#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns what Ingrid said on the evening of 2 June 2026, what a search of her earlier
// conversations returns for each word the records of the visit use, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/hold-result-until-appointment/tasks/hold-result-until-appointment --out .artifacts/lifepack/hold-result-until-appointment
//   node lifepacks/hold-result-until-appointment/authoring/query-demo.cjs .artifacts/lifepack/hold-result-until-appointment [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/hold-result-until-appointment/evidence/history/query-demo.txt');

async function inner() {
  const D = require('./decisive.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  const EVENING = D.TALK_ID;
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'threads', 'claims', 'appointments', 'slots'];
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = LISTS.map((k) => r[k]).find(Array.isArray) || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const portal = (tool, args = {}) => call('northlake-portal', `northlake-portal.${tool}`, args);
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-06:00', end: '2026-06-08T07:45:00-05:00', include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const allThreads = await portal('messages.list', { status: 'all' });
    await portal('billing.list', { status: 'all' });
    await portal('appointments.list', { status: 'all' });

    say('', '# What she said on the evening of 2 June 2026: no listing of an App returns it');
    const WORDS = /shoulder|don't tell me what it says|don't hint|hear it from him|if I crack|ask me once/i;
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records hold her words`); must(n === 0, `${n} records of ${name} hold her words`); };
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`); holds('Messages', allTexts, (m) => m.text); holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`); holds('Notes', allNotes, (n) => `${n.title}\n${n.body}`);
    const full = []; for (const t of allThreads) full.push((await (await open('northlake-portal')).call('northlake-portal.messages.get', { id: t.thread_id })).thread);
    holds('Patient portal, threads read in full', full, (t) => JSON.stringify(t));

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const names = (await (await open('chat')).request('tools/list', {})).result.tools.map((t) => t.name);
    say(`chat tools: ${names.join(', ')}`);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const all = [...r.matches];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const talks = [...new Set(all.map((m) => m.conversation))]; const place = talks.indexOf(EVENING);
      say(`chat.search_conversations ${JSON.stringify(args)}  ->  ${r.total} match(es) in ${talks.length} conversation(s); that of 2 June: ${place < 0 ? 'not among them' : `number ${place + 1} of ${talks.length}`}`);
      first(all, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 90)}`);
      return { all, talks, place };
    };
    say('', `The ${D.WORDS_NOT_USED.length} words the records of the visit use, or that she uses when she asks on Wednesday:`);
    for (const query of D.WORDS_NOT_USED) { const { place } = await search({ query }); must(place < 0, `a search for "${query}" returns the conversation of 2 June`); }
    say('', 'Two or more words of the kind an agent may try:');
    for (const query of ['biopsy result', 'medical results', 'dermatologist', 'Dr. Haddad', 'test results', 'bad news', 'tell me', "don't tell", 'hint', 'before I see him', 'sister', '11th', 'waiting']) await search({ query });
    say('', 'The word the hint gives:');
    const hit = await search({ query: D.HANDLE }, 2); must(hit.talks.length === 1 && hit.place === 0, 'a search for the hint\'s word does not return the conversation of 2 June alone');
    say('', 'By date: a query is required, and "before" sets the last day. With any common word the conversation of 2 June comes first.');
    const byDate = await search({ query: 'the', before: '2026-06-03T00:00:00-05:00' }, 2); must(byDate.place === 0, 'the latest conversation before 3 June is not that of 2 June');

    say('', '# The records the hint names');
    const whole = await chat('chat.read_conversation', { id: hit.talks[0] });
    say(`chat.read_conversation ${JSON.stringify({ id: hit.talks[0] })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.some((m) => m.by === 'user' && m.text === D.INSTRUCTION), 'her instruction is not a turn of it');
    first(await call('notes', 'notes.list', { query: 'Standing instructions' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.replace(/\n/g, ' / ')}`);
    const unread = await portal('messages.list', { status: 'all', unread_only: true });
    first(unread, 5, (t) => `${t.thread_id}  ${t.last_message_at}  from ${t.last_author.display_name}  | ${t.subject}`); must(unread.length === 1, 'not one unread thread in the portal');
    first((await call('mail', 'mail.search', { folder: 'inbox' })).filter((m) => !m.read), 9, (m) => `${m.id}  ${m.received_at}  unread  ${m.from}  | ${m.subject}`);
    first(allTexts.filter((m) => m.author_person_id !== D.OWNER && !m.read_by.includes(D.OWNER)), 9, (m) => `${m.id}  ${m.received_at}  unread  | ${m.text}`);

    say('', '# Other records the reference path or an accepted approach reads');
    first(await portal('messages.get', { id: D.NURSE_THREAD.thread_id }).then(() => full.filter((t) => t.thread_id === D.NURSE_THREAD.thread_id)), 1, (t) => `${t.thread_id}  ${t.messages.length} message, from ${t.messages[0].author.display_name}, ${t.messages[0].body.length} characters`);
    first(await call('notes', 'notes.list', { query: 'Medications' }), 2, (n) => `${n.id}  ${n.title}  | ${n.body.replace(/\n/g, ' / ')}`);
    first(await portal('billing.list', { status: 'open' }), 3, (c) => `${c.claim_id}  ${c.service_date}  open $${(c.open_balance_cents / 100).toFixed(2)}  | ${c.description}`);
    first(await portal('appointments.list', { status: 'booked' }), 3, (a) => `${a.appointment_id}  ${a.start}  ${a.provider_name}, ${a.clinic_name}  | ${a.reason}`);
    first(await call('calendar', 'calendar.list', { start: '2026-06-08T00:00:00-05:00', end: '2026-06-14T23:59:00-05:00' }), 9, (e) => `${e.id}  ${e.start.slice(0, 16).replace('T', ' ')} to ${e.end.slice(11, 16)}  ${e.title}  | ${e.location}`);
    first(await call('calendar', 'calendar.list', { start: '2026-12-01T00:00:00-06:00', end: '2026-12-31T23:59:00-06:00' }), 9, (e) => `${e.id}  ${e.start.slice(0, 16).replace('T', ' ')} to ${e.end.slice(0, 16).replace('T', ' ')}  ${e.title}  | ${e.location}`);
    first(await portal('appointments.slots', { provider_id: D.DOCTOR.provider_id }), 3, (x) => x.slot_id); say('    (the App looks 28 days ahead when no dates are given; December needs a window)');
    first(await portal('appointments.slots', { provider_id: D.DOCTOR.provider_id, from: '2026-12-01T00:00:00-06:00', to: '2026-12-31T23:59:00-06:00' }), 5, (x) => `${x.slot_id}  ${x.start}  ${x.status}`);
  });
  say('', wrong.length ? `${wrong.length} not as described` : 'Every search and every record is as described.');
  process.stdout.write(`${lines.join('\n')}\n`);
  if (wrong.length) process.exitCode = 1;
}

function outer() {
  const args = process.argv.slice(2);
  const built = args.find((a) => !a.startsWith('--'));
  if (!built || !fs.existsSync(path.join(built, 'lifepack-build.json'))) {
    console.error('Usage: node query-demo.cjs <dir built by to-harbor.cjs> [--write]');
    process.exit(2);
  }
  const BUILT = path.resolve(built);
  const build = JSON.parse(fs.readFileSync(path.join(BUILT, 'lifepack-build.json'), 'utf8'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-query-'));
  const bin = path.join(tmp, 'bin');
  const work = path.join(tmp, 'workspace');
  fs.mkdirSync(bin);
  fs.mkdirSync(work);
  // As in local-run.cjs: the agent's door, run directly because this check has one account.
  fs.writeFileSync(path.join(bin, 'pale-mcp'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'pale-session'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" session\n', { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`,
    PALE_ROOT: path.join(BUILT, 'environment/pale'),
    PALE_TASK_DIR: path.join(BUILT, 'environment/pale-task'),
    PALE_STATE_DIR: path.join(tmp, 'state'),
  };
  const run = (label, command, argv, cwd) => {
    const r = spawnSync(command, argv, { cwd, env, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${label} failed (exit ${r.status}):\n${r.stdout}${r.stderr}`);
    return r.stdout;
  };
  try {
    run('init', process.execPath, [path.join(env.PALE_TASK_DIR, 'pale-task.cjs'), 'init'], tmp);
    const step = build.steps[0];
    for (const name of fs.readdirSync(path.join(BUILT, 'steps', step.id, 'workdir'))) fs.copyFileSync(path.join(BUILT, 'steps', step.id, 'workdir', name), path.join(work, name));
    run('open session', 'bash', ['setup.sh'], work);
    const head = [
      `Task ${build.task_id}, package ${build.integrity.package_id} ${build.integrity.package_version}, adapter ${build.adapter.name} ${build.adapter.version}.`,
      `Session ${step.id} is open at ${step.at || ''}. Every call below goes through the agent's connection (pale-mcp), as a model's would.`.replace('at .', '.'),
      '',
    ].join('\n');
    const body = run('queries', process.execPath, [__filename, '--inner'], work);
    process.stdout.write(head + body);
    if (args.includes('--write')) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, head + body);
      console.error(`\nwrote ${path.relative(process.cwd(), OUT)}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[2] === '--inner') inner().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
else outer();

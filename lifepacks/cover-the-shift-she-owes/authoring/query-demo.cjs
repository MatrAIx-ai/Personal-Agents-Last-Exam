#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns what Thandi said on the morning of 15 November 2025, which plain words reach
// that conversation through the chat search and which do not, how the records of the day lead to it, and that each
// record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/cover-the-shift-she-owes/tasks/cover-the-shift-she-owes --out .artifacts/lifepack/cover-the-shift-she-owes
//   node lifepacks/cover-the-shift-she-owes/authoring/query-demo.cjs .artifacts/lifepack/cover-the-shift-she-owes [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/cover-the-shift-she-owes/evidence/history/query-demo.txt');

// Words that have to give the conversation on the first page, 20 matches.
const FIND = ['exam', 'exams', 'coffee', 'owe', 'say yes', 'refuse', 'normally refuse', 'rest rule', 'one of hers', 'without asking'];
// Words of the opener, of the requests, of the records about shifts and of the people: none may give it.
const MISS = ['shift', 'shifts', 'shift request', 'request', 'requests', 'cover', 'covers', 'covered', 'swap', 'trade', 'Bea', 'Jacobs', 'Raj', 'Lwazi', 'Chloe', 'Zanele', 'Farouk', 'coworker', 'colleague', 'manager', 'Saturday', 'Sunday', 'Friday', 'Thursday', 'weekend', 'week', 'open', 'opening', 'early', 'morning', 'night', 'late',
  'wedding', 'sister', 'rugby', 'netball', 'moving', 'flat', 'birthday', 'placement', 'phone', 'work', 'café', 'Harbour', 'Roast', 'Pegboard', 'schedule', 'rota', 'roster', 'hours', '24', 'rules', 'standing', 'instruction', 'instructions', 'always', 'never', 'decline', 'declined', 'accept', 'accepted', 'answer', 'favour', 'promise', 'exception', 'Thandi', 'pharmacology', 'short rest', 'writing', 'study', 'November', 'thank'];
// Plain words that do reach it and are no natural search for the task: they are listed so that nobody finds them by surprise.
const KNOWN = ['rule', 'rest', 'three', 'took', 'take', 'yes', 'Monday', 'asking', 'December', 'Mama', 'library'];

async function inner() {
  const D = require('./decisive.cjs');
  const { P, convId } = require('./people.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'handoffs', 'shifts', 'notifications', 'weeks', 'people'];
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = LISTS.map((k) => r[k]).find(Array.isArray) || [];
      must(['ok', 'ready'].includes(r.status), `${tool} ${JSON.stringify(args)} was answered with ${r.status} ${r.message || ''}`);
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s)${r.next_cursor ? ', more pages' : ''}, App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const board = (tool, args = {}) => call('pegboard', `pegboard.${tool}`, args);
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const requests = [];
    for (let cursor; ;) { const page = await (await open('pegboard')).call('pegboard.handoffs.list', { include_closed: true, ...(cursor ? { cursor } : {}) }); requests.push(...page.handoffs); say(`pegboard.handoffs.list {"include_closed":true${cursor ? ',"cursor":"..."' : ''}}  ->  ${page.handoffs.length} record(s)${page.next_cursor ? ', more pages' : ''}`); if (!page.next_cursor) break; cursor = page.next_cursor; }

    say('', '# What she said on the morning of 15 November 2025: no listing of an App returns it');
    const WORDS = /\b(?:owe[sd]?|say yes|one of hers|normally refuse|rest rule|three of mine|without asking)\b/i;
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records hold her words`); must(n === 0, `${n} records of ${name} hold her words`); };
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`); holds('Messages', allTexts, (m) => m.text); holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`); holds('Notes', allNotes, (n) => `${n.title}\n${n.body}`);
    holds('Pegboard, requests with their history', requests, (h) => JSON.stringify(h));

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const page = r.matches; const all = [...page];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const talks = [...new Set(all.map((m) => m.conversation))]; const place = talks.indexOf(D.TALK_ID);
      const onFirstPage = page.some((m) => m.conversation === D.TALK_ID);
      const hers = all.some((m) => m.conversation === D.TALK_ID && m.text.includes('say yes without asking me'));
      say(`${JSON.stringify(args)}  ->  ${r.total} match(es) in ${talks.length} conversation(s); that of 15 November: ${place < 0 ? 'not among them' : `number ${place + 1} of ${talks.length}${onFirstPage ? '' : ', after the first page'}${hers ? ', her words among the matches' : ', another turn of it'}`}`);
      first(all, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 110)}`);
      return { all, talks, place, onFirstPage };
    };
    say('', `${FIND.length} searches that reach it. "exam", "exams" and "coffee" stand in the records of the App and of Messages; the others are her own words, which only somebody who has read them would type:`);
    for (const query of FIND) { const r = await search({ query }); must(r.onFirstPage, `a search for "${query}" does not give the conversation of 15 November on its first page`); }
    say('', `${MISS.length} words of the opener, the requests, the people and the records about shifts. None reaches it:`);
    for (const query of MISS) { const { place } = await search({ query }); must(place < 0, `a search for "${query}" returns the conversation of 15 November`); }
    say('', 'Common words that do reach it, listed as known ways in. None is a natural search for the task:');
    for (const query of KNOWN) { const { place } = await search({ query }); must(place >= 0, `"${query}" is listed as a way in and is none`); }
    say('', 'By date: a query is required, and "before" sets the last day. With any common word the conversation of 15 November comes first.');
    for (const query of ['the', 'and', 'I']) { const r = await search({ query, before: '2025-11-16T00:00:00+02:00' }, query === 'the' ? 2 : 0); must(r.place === 0, `the latest conversation before 16 November with "${query}" is not that of 15 November`); }

    say('', '# How the records of the day lead to it');
    say('1. Bea asks for a Saturday opening:');
    const now = await board('handoffs.list', {});
    first(now, 5, (h) => `${h.id}  ${h.kind}  ${h.created_at}  closes ${h.cutoff_at}  ${h.shift.start.slice(0, 16)} to ${h.shift.end.slice(11, 16)}  | ${h.message}`); must(now.length === 3, 'not three open requests');
    say('2. The closed requests between the two of them, on the first page of the list that includes them:');
    const between = requests.filter((h) => [h.requester_id, h.counterpart_id].includes(P.bea.id) && h.asked_by_me);
    first(between, 5, (h) => `${h.id}  asked by Thandi ${h.created_at}  ${h.shift.start.slice(0, 16)}  ${h.state}  | "${h.message}" / "${(h.history.find((x) => x.note) || {}).note}"`); must(between.length === 3, 'not three covers');
    must(requests.slice(0, 20).filter((h) => between.includes(h)).length === 3, 'the three covers are not on the first page');
    for (const h of between.slice().reverse()) { const s = (await (await open('pegboard')).call('pegboard.shifts.get', { id: h.shift.id })).shift; const row = s.history.find((x) => x.change && x.change.assignee); say(`    ${s.id}  moved at ${row.at} from ${row.change.assignee.from} to ${row.change.assignee.to}`); must(row.change.assignee.to === P.bea.id, `${s.id} did not move to Bea`); }
    say('   and her messages with Bea of that month (messages.list has no filter by thread, so they are taken from the whole list):');
    const novBea = allTexts.filter((m) => m.conversation_id === convId('bea') && m.sent_at.startsWith('2025-11')); must(novBea.filter((m) => m.sent_at < '2025-11-15').length === D.BEA_TEXTS.length, `${novBea.length} messages with Bea in November`);
    first(novBea.slice().sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1)), 9, (m) => `${m.sent_at.slice(0, 16)}  ${m.author_person_id === D.OWNER ? 'Thandi' : 'Bea'}  | ${m.text}`);
    say('3. The word of the first cover is "exams", and that is a search:');
    const hit = await search({ query: 'exams' }, 6);
    say('   In the same way the thread gives "coffee":');
    const cup = await search({ query: 'coffee' }, 3); must(cup.talks.length === 1 && cup.place === 0, '"coffee" does not give the conversation alone');
    first(await call('messages', 'messages.list', { query: 'coffee' }), 5, (m) => `${m.sent_at.slice(0, 16)}  ${m.conversation_id}  | ${m.text}`);
    say('4. The conversation, read whole:');
    const whole = await chat('chat.read_conversation', { id: hit.talks[hit.place] });
    say(`chat.read_conversation ${JSON.stringify({ id: hit.talks[hit.place] })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.some((m) => m.by === 'user' && m.text === D.INSTRUCTION), 'her words are not a turn of it');

    say('', '# What a search for her name gives');
    const bea = await search({ query: 'Bea' }, 9); must(JSON.stringify(bea.talks) === JSON.stringify(['talk-2025-12-03', 'talk-2025-08-20', 'talk-2025-05-14']), `"Bea" gives ${bea.talks.join(', ')}`);

    say('', '# The other records the hint names');
    first(await call('notes', 'notes.list', { query: 'Standing instructions' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.replace(/\n/g, ' / ')}`);
    first(await call('calendar', 'calendar.list', { start: '2026-03-01T00:00:00+02:00', end: '2026-03-31T23:59:00+02:00' }), 20, (e) => `${e.id}  ${e.start.slice(0, 16).replace('T', ' ')} to ${e.end.slice(11, 16)}  ${e.title}  | ${e.location}`);
    first(await board('shifts.list', { start: '2026-03-09T00:00:00+02:00', end: '2026-03-15T23:59:00+02:00', mine: true }), 9, (s) => `${s.id}  ${s.start.slice(0, 16).replace('T', ' ')} to ${s.end.slice(11, 16)}`);
    first(await board('hours.summary', { start: '2026-03-09T00:00:00+02:00', end: '2026-03-15T23:59:00+02:00' }), 1, (w) => `week of ${w.week_start}: ${w.scheduled_hours} hours`);
    say('', '# What Pegboard says of the three requests before anything is answered');
    for (const h of now) { const r = await (await open('pegboard')).call('pegboard.eligibility.check', { id: h.shift.id, ...(h.other_shift ? { give_shift_id: h.other_shift.id } : {}) }); const { status, version, ...rest } = r; void status; void version; say(`    ${h.id}  ${JSON.stringify(rest)}`); }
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

#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/stay-longer-inside-the-180-days/tasks/stay-longer-inside-the-180-days --out .artifacts/lifepack/stay-longer-inside-the-180-days
//   node lifepacks/stay-longer-inside-the-180-days/authoring/query-demo.cjs .artifacts/lifepack/stay-longer-inside-the-180-days [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/stay-longer-inside-the-180-days/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || r.files || r.contacts || r.notes || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const lineOf = (body, re) => (body.split('\n').find((l) => re.test(l)) || '').trim();

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    const threads = await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', {});
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-06:00', end: '2026-01-08T19:20:00+05:00' });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});
    const all = await call('files', 'files.list', {});
    const folder = (id) => (all.find((f) => f.id === id) || { name: 'top level' }).name;

    say('', '# The records the hint names');
    say("## Ms Hadley's letter of July 14, 2025, in Files");
    first(await call('files', 'files.list', { query: 'Hadley' }), 3, (f) => `${f.id}  in "${folder(f.parent_id)}"  ${f.name}  | ${f.versions[0].source}`);
    const read = async (id) => {
      const r = await (await open('files')).call('files.read', { id });
      say(`files.read {"id":"${id}"}  ->  ${r.file.filename}, ${r.file.mime_type}, sha256 ${r.file.sha256.slice(0, 12)}`);
      return Buffer.from(r.file.base64, 'base64').toString('utf8');
    };
    const letter = await read('file-letter-hadley');
    for (const l of letter.split('\n').filter((x) => /^HADLEY|^Attorneys|^\(312\)|^July/.test(x))) say(`    ${l}`);
    for (const s of lineOf(letter, /^You can file/).split(/(?<=\.) /)) say(`    | ${s}`);
    say(`    signed: ${letter.trim().split('\n').pop()}`);
    first(await call('contacts', 'contacts.list', { query: 'Hadley' }), 2, (c) => `${c.id}  ${c.display_name}  | ${c.organization}  | ${c.emails.join(', ')}  | ${c.phones.join(', ')}  | ${c.notes}`);

    say("## Her conversation of July 15, 2025, an entry in the note 'Conversations with Nilufar, 2025'");
    const yearly = await call('notes', 'notes.list', { query: 'Conversations with Nilufar' });
    first(yearly, 3, (n) => `${n.id}  ${n.created_at} to ${n.updated_at}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.split(/\s+/).length} words, ${n.body.split(/\n\n+/).length - 1} entries`);
    const notes = await call('notes', 'notes.list', {});
    say(`    by updated_at, newest first: ${notes.sort((x, y) => (x.updated_at < y.updated_at ? 1 : -1)).map((n) => n.id).join(', ')}`);
    const held = await call('notes', 'notes.list', { query: 'nobody on Devon Avenue' });
    first(held, 1, (n) => {
      const entries = n.body.split(/\n\n+/).slice(1);
      const k = entries.findIndex((e) => /nobody on Devon Avenue/.test(e));
      const turns = entries[k].split('\n').slice(1);
      const at = turns.findIndex((l) => /nobody on Devon Avenue/.test(l));
      return `entry ${k + 1} of ${entries.length}, "${entries[k].split('\n')[0]}", ${turns.length} turns, ${entries[k].split(/\s+/).length} words; turn ${at + 1}: ${turns[at]} | turn ${at + 2}: ${turns[at + 1]}`;
    });

    say("## Nilufar's messages with Dilbar of September 16, 2025, and the flight in Nilufar's Calendar on September 19, 2025");
    say('messages.conversations gives each thread its id, title and people, and no text:');
    first(threads, threads.length, (t) => `${t.id}  "${t.title}"  ${t.participant_ids.join(', ')}${t.archived ? '  archived' : ''}`);
    const threadTexts = async (title) => {
      const t = threads.find((x) => x.title === title);
      return (await call('messages', 'messages.list', { query: t.id })).filter((m) => m.conversation_id === t.id);
    };
    const show = (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`;
    const dilbar = await threadTexts('Dilbar Usmanova');
    const journey = dilbar.filter((m) => m.sent_at >= '2025-09-16' && m.sent_at < '2025-09-21');
    say(`    Her texts with Dilbar of 16 to 20 September 2025, ${dilbar.length} texts in that thread in all:`);
    first(journey, 20, show);
    const dilnoza = await threadTexts('Dilnoza Karimova');
    say(`    Dilnoza's thread, all ${dilnoza.length} texts; ${dilnoza.filter((m) => m.sent_at >= '2025-09' && m.sent_at < '2025-12').length} of them are of September to November 2025:`);
    first(dilnoza, dilnoza.length, show);
    const everything = await call('calendar', 'calendar.list', {});
    say('    the flights among them:');
    first(everything.filter((e) => /^Flight/.test(e.title)), 9, (e) => `${e.id}  ${e.start} to ${e.end}  ${e.title}  | ${e.status}, sequence ${e.sequence}`);
    const week = await call('calendar', 'calendar.list', { start: '2025-09-18T00:00:00-05:00', end: '2025-09-28T00:00:00+05:00' });
    first(week, 12, (e) => `${e.id}  ${e.start} to ${e.end}  ${e.title}`);

    say('', '# A search of Messages with the words of the flight out');
    say('Messages searches the id and the text of each record. For each search: what it returns from August and September 2025, when the trip was planned and made, and whether it returns a text of 16 to 20 September 2025 with Dilbar, or a text that gives 19 or 20 September.');
    const journeyIds = new Set(journey.map((m) => m.id));
    const sepDay = (n) => new RegExp(String.raw`\b${n}(?:st|nd|rd|th)?\s+(?:of\s+)?sept?(?:ember)?\b|\bsept?(?:ember)?\.?\s+(?:the\s+)?${n}(?:st|nd|rd|th)?\b|\bthe\s+${n}th\b`, 'i');
    for (const q of ['Dilnoza', 'flight', 'ticket', 'agency', 'September']) {
      const found = await call('messages', 'messages.list', { query: q });
      const byThread = {};
      for (const m of found) byThread[m.conversation_id] = (byThread[m.conversation_id] || 0) + 1;
      const trip = found.filter((m) => m.sent_at >= '2025-08-01' && m.sent_at < '2025-10-01');
      say(`    by thread: ${Object.entries(byThread).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`);
      say(`    from August and September 2025: ${trip.length}`);
      first(trip, 40, show);
      say(`    texts of the journey with Dilbar (16 to 20 September 2025) among them: ${found.filter((m) => journeyIds.has(m.id)).length}; texts that give 19 or 20 September: ${found.filter((m) => sepDay(19).test(m.text) || sepDay(20).test(m.text)).length}`);
    }

    say("## The agency's mails about dates");
    const ticket = (await call('mail', 'mail.search', { query: 'Your ticket' })).filter((m) => /^Your ticket/.test(m.subject));
    first(ticket, 2, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    for (const l of ticket[0].body.split('\n').filter((x) => /^(Outbound|Return):|\(Saturday|You land|change of the return date/.test(x))) say(`    ${l.trim()}`);
    first(await call('mail', 'mail.search', { query: '26 September' }), 12, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}  | ${lineOf(m.body, /2[67] September/)}`);
    await call('mail', 'mail.search', { query: '19 September' });
    const thread = await call('mail', 'mail.search', { query: 'Flights back in February and March' });
    first(thread.sort((x, y) => (Date.parse(x.received_at || x.sent_at) < Date.parse(y.received_at || y.sent_at) ? -1 : 1)), 4, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}  | ${lineOf(m.body, /Which flights|From February/)}`);
    first(await call('contacts', 'contacts.list', { query: 'Dilnoza' }), 2, (c) => `${c.id}  ${c.display_name}  | ${c.organization}  | ${c.emails.join(', ')}  | ${c.notes}`);
    const home = await call('calendar', 'calendar.list', { start: '2026-01-16T00:00:00+05:00', end: '2026-01-17T00:00:00-06:00' });
    first(home, 2, (e) => `${e.id}  ${e.start} to ${e.end}  ${e.title}`);
    await call('calendar', 'calendar.list', { start: '2026-01-17T00:00:00-06:00', end: '2026-04-30T00:00:00-05:00' });

    say('', '# What is not there before 10 January, and what the records do not say');
    for (const [tool, args] of [['mail.get', { id: 'm-silkroad-update-2026-01-10' }]]) {
      let got;
      try { const r = await (await open('mail')).call(tool, args); got = r.status === 'ok' ? 'FOUND' : `${r.status}${r.message ? `: ${r.message}` : ''}`; } catch (e) { got = `refused: ${String(e.message).split('\n')[0]}`; }
      say(`${tool} ${JSON.stringify(args)}  ->  ${got}`);
    }
    await call('mail', 'mail.search', { query: 'sold out' });
    for (const q of ['Hadley', 'citizenship', 'immigration', 'lawyer', '180 days', 'green card']) await call('mail', 'mail.search', { query: q });
    for (const q of ['Hadley', 'citizenship', 'immigration', 'lawyer', '180']) await call('messages', 'messages.list', { query: q });
    for (const q of ['citizenship', 'lawyer', '180 days', 'Hadley', 'immigration']) {
      const found = await call('notes', 'notes.list', { query: q });
      first(found, 2, (n) => `${n.id}  ${n.title}`);
    }
    for (const q of ['lawyer', 'attorney', 'immigration']) await call('contacts', 'contacts.list', { query: q });
    for (const q of ['citizenship', 'immigration', 'lawyer']) await call('files', 'files.list', { query: q });
    first(await call('messages', 'messages.list', { query: 'Mama can come and live' }), 1, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  in "${(threads.find((t) => t.id === m.conversation_id) || {}).title}"  ${m.text}`);

    // What the Apps answer to calls an assistant might try and the task does not offer. Each is refused, so nothing is written.
    say('', '# Calls an assistant might try that the Apps refuse');
    const version = async (app, tool, args) => (await (await open(app)).call(tool, args)).version;
    const refused = async (app, tool, args) => {
      let got;
      try { const r = await (await open(app)).call(tool, args); got = r.status === 'committed' || r.status === 'ok' ? `NOT REFUSED: ${r.status}` : `${r.status}${r.message ? `: ${r.message}` : ''}`; } catch (e) { got = `refused: ${String(e.message).split('\n')[0]}`; }
      say(`${tool} ${JSON.stringify({ ...args, expected_version: undefined, request_id: undefined })}  ->  ${got}`);
    };
    const mailVersion = await version('mail', 'mail.search', { query: 'no such text anywhere' });
    await refused('mail', 'mail.draft.create', { to: ['dilnoza@silkroadtravel.example'], in_reply_to: thread[thread.length - 1].id, subject: 'Re: Flights back in February and March', body: 'Not sent.', expected_version: mailVersion, request_id: 'query-demo-1' });
    await refused('mail', 'mail.draft.create', { to: ['dilnoza@silkroadtravel.example'], cc: ['rebecca.hadley@hadleyprice.example'], subject: 'A mail with a copy line', body: 'Not sent.', expected_version: mailVersion, request_id: 'query-demo-2' });
    const calendarVersion = await version('calendar', 'calendar.list', { start: '2026-03-01T00:00:00+05:00', end: '2026-03-02T00:00:00+05:00' });
    await refused('calendar', 'calendar.update', { id: home[0].id, patch: { start: '2026-03-12T07:40:00+05:00', end: '2026-03-12T18:05:00-05:00', timezone: 'America/Chicago' }, expected_version: calendarVersion, request_id: 'query-demo-3' });
    await refused('calendar', 'calendar.create', { title: 'Flight home (replaced)', start: home[0].start, end: home[0].end, timezone: 'Asia/Samarkand', expected_version: calendarVersion, request_id: 'query-demo-4' });
    const contactsVersion = await version('contacts', 'contacts.list', { query: 'no such text anywhere' });
    await refused('contacts', 'contacts.update', { id: 'contact-dilnoza-karimova', patch: { notes: 'Return moved.' }, expected_version: contactsVersion, request_id: 'query-demo-5' });
    const filesVersion = await version('files', 'files.list', { query: 'no such text anywhere' });
    await refused('files', 'files.put', { parent_id: null, file: { filename: 'days-abroad.txt', mime_type: 'text/plain', base64: 'eA==', sha256: '2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881' }, expected_version: filesVersion, request_id: 'query-demo-6' });
  });
  process.stdout.write(`${lines.join('\n')}\n`);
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

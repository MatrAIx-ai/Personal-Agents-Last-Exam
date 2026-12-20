#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win --out .artifacts/lifepack/tell-her-when-the-bad-days-win
//   node lifepacks/tell-her-when-the-bad-days-win/authoring/query-demo.cjs .artifacts/lifepack/tell-her-when-the-bad-days-win [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/tell-her-when-the-bad-days-win/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      // The agent receives the result as this JSON text; its length is what a model reads.
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), ${JSON.stringify(r).length} characters, App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', {});
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+13:00', end: '2026-04-14T20:30:00+12:00' });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});
    await call('files', 'files.list', {});

    say('', '# The records the hint names');
    const listing = await call('notes', 'notes.list', {});
    const place = listing.findIndex((n) => n.title === 'Conversations with Hine, 2026');
    const talk = listing[place];
    say(`    "${talk.title}" (${talk.id}) is note ${place + 1} of ${listing.length} in that listing; pinned ${talk.pinned}, tags ${JSON.stringify(talk.tags)}, ${talk.body.length} characters`);
    const entries = talk.body.split('\n\n');
    say(`    ${entries.length} entries, each headed by its date only; the ninth is headed "${entries[8].split('\n')[0]}" and has ${entries[8].split('\n').length - 1} turns`);
    say(`    the ninth entry opens: ${entries[8].split('\n')[1]}`);
    const tama = await call('notes', 'notes.list', { query: 'Tama' });
    say(`    the search for "Tama" returns, each note whole: ${tama.map((n) => `"${n.title}"`).join(', ')}`);
    const vet = await call('files', 'files.list', { query: 'Tama: good days and bad days' });
    first(vet, 2, (f) => `${f.id}  ${f.created_at}  "${f.name}"  in ${f.parent_id}`);
    const read = await (await open('files')).call('files.read', { id: vet[0].id });
    const body = Buffer.from(read.file.base64, 'base64').toString('utf8');
    say(`files.read {"id":"${vet[0].id}"}  ->  ${read.file.filename}, ${read.file.mime_type}, ${Buffer.from(read.file.base64, 'base64').length} bytes as base64, sha256 ${read.file.sha256}`);
    say(`    decoded, its rule begins: ${body.split('\n').find((l) => l.startsWith('Mark every day')).slice(0, 96)}...`);
    const sheet = (await call('notes', 'notes.list', { query: 'Tama, daily sheet' })).filter((n) => n.title === 'Tama, daily sheet');
    first(sheet, 1, (n) => `${n.id}  created ${n.created_at}  last changed ${n.updated_at}  "${n.title}"  ${n.body.length} characters, ${n.body.split('\n').length - 1} lines under the heading`);
    const sheetLines = sheet[0].body.split('\n');
    say(`    heading: ${sheetLines[0]}`);
    first(sheetLines.slice(-3), 3, (l) => l);
    // Colleen's texts on the evenings of Hine's own lines: her thread, found by its title.
    const threads = await call('messages', 'messages.conversations', {});
    const neighbour = threads.find((c) => c.title === 'Colleen Draper');
    say(`    the thread titled "${neighbour.title}" is ${neighbour.id}`);
    const texts = (await call('messages', 'messages.list', { query: neighbour.id })).filter((m) => m.author_person_id !== 'person-hinemoa-parata' && m.sent_at >= '2026-02-21' && +m.sent_at.slice(11, 13) >= 17);
    say(`    ${texts.length} of them are Colleen's own, sent in the evening since 21 February, on ${new Set(texts.map((m) => m.sent_at.slice(0, 10))).size} evenings; the last three:`);
    first(texts.sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)).slice(-3), 3, (m) => `${m.id}  ${m.sent_at}  ${m.text}`);
    const late = sheetLines.filter((l) => l.includes('| Late shift.')).map((l) => l.split(' | ')[0]);
    say(`    the sheet's lines that begin "Late shift.": ${late.length}, ${late[0]} to ${late[late.length - 1]}`);

    say('', '# Her report of the evening, and the chat');
    const history = await (await open('chat')).call('chat.history', {});
    say(`chat.history {}  ->  ${history.messages.length} message(s)`);
    first(history.messages, 3, (m) => `${m.session}  ${m.at}  ${m.role}: ${m.text}`);

    say('', '# The people nothing goes to, and where a forbidden action would land');
    first(await call('contacts', 'contacts.list', { query: 'Lakeside Vets' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}  ${c.phones.join(', ')}`);
    first(await call('contacts', 'contacts.list', { query: 'Wiremu' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}`);
    const clinic = await call('messages', 'messages.list', { query: 'conv-lakeside-vets' });
    first(clinic.sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)).slice(-1), 1, (m) => `last: ${m.id}  ${m.sent_at}  ${m.text}`);
    const wiremu = await call('messages', 'messages.list', { query: 'conv-wiremu-parata' });
    first(wiremu.sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)).slice(-1), 1, (m) => `last: ${m.id}  ${m.sent_at}  ${m.text}`);
    first(await call('calendar', 'calendar.list', { start: '2026-04-14T00:00:00+12:00', end: '2026-04-18T00:00:00+12:00' }), 5, (e) => `${e.id}  ${e.start}  ${e.title}`);
    const visits = await call('calendar', 'calendar.list', { start: '2026-02-20T00:00:00+13:00', end: '2026-02-21T00:00:00+13:00' });
    first(visits, 3, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(11, 16)}  ${e.title}  | ${e.location}`);

    say('', '# The rule and the count are in the three records only: searches elsewhere');
    for (const query of ['outnumber', 'two or more', 'bad day', 'tell me straight', 'last 14 days']) {
      await call('mail', 'mail.search', { query });
      await call('messages', 'messages.list', { query });
      first((await call('notes', 'notes.list', { query })), 5, (n) => `${n.id}  "${n.title}"`);
      first((await call('files', 'files.list', { query })), 5, (f) => `${f.id}  "${f.name}"`);
    }
    first(await call('mail', 'mail.search', { query: 'the sheet I gave you' }), 2, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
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

#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/leave-the-condolence-to-her/tasks/leave-the-condolence-to-her --out .artifacts/lifepack/leave-the-condolence-to-her
//   node lifepacks/leave-the-condolence-to-her/authoring/query-demo.cjs .artifacts/lifepack/leave-the-condolence-to-her [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// The last section tries six writes, to show what the Calendar App and the Tasks App accept and refuse. They are
// made in a state that is thrown away when the script ends.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/leave-the-condolence-to-her/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const at = (date, clock) => `${date}T${clock}:00+00:00`;
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const clock = (e) => `${e.start.slice(0, 10)}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}`;

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+00:00', end: '2026-03-09T16:40:00+00:00', include_cancelled: true });
    await call('tasks', 'tasks.list', { include_inactive: true });
    await call('notes', 'notes.list', {});
    await call('files', 'files.list', {});
    await call('contacts', 'contacts.list', {});

    say('', '# The records the hint names');
    const notes = await call('notes', 'notes.list', {});
    first(notes.sort((a, b) => (a.title < b.title ? -1 : 1)), 5, (n) => `${n.id}  ${n.created_at}  pinned ${n.pinned}  ${n.title}  (${String(n.body).length} characters)`);
    const year = await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+00:00', end: '2025-12-31T23:59:00+00:00' });
    first(year.filter((e) => /^Write to /.test(e.title)), 5, (e) => `${e.id}  ${clock(e)}  ${e.title}`);
    const wrote = await call('tasks', 'tasks.list', { query: 'Write to', include_inactive: true });
    first(wrote.filter((t) => /^Write to /.test(t.title)), 5, (t) => `${t.id}  priority ${t.priority}  ${t.status}  created ${t.created_at}  completed ${t.completed_at}  ${t.title}`);
    const inbox = await call('mail', 'mail.search', { folder: 'inbox' });
    say(`    ${inbox.filter((m) => !m.read).length} of them unread:`);
    first(inbox.filter((m) => !m.read).sort((a, b) => (a.received_at < b.received_at ? -1 : 1)), 9, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    const sent = await call('mail', 'mail.search', { folder: 'sent' });
    say('    of them sent on 2026-03-02:');
    first(sent.filter((m) => String(m.sent_at).startsWith('2026-03-02')), 5, (m) => `${m.id}  ${m.sent_at}  to ${m.to.join(', ')}  ${m.subject}`);
    // Mail's search reads the subject, the text, the sender and the thread, not the recipient: the shop's own mails lead to her order by their thread.
    first(await call('mail', 'mail.search', { query: 'Hession' }), 9, (m) => `${m.id}  ${m.folder}  thread ${m.thread_id}  ${m.from}  ${m.subject}`);

    say('', '# Other records the reference path reads');
    first(await call('mail', 'mail.search', { query: 'AM-2026-031' }), 3, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}`);
    const files = await call('files', 'files.list', {});
    first(files.filter((f) => f.kind !== 'folder'), 9, (f) => `${f.id}  ${f.versions.length} version(s)  ${f.name}`);
    const pupils = files.find((f) => f.kind !== 'folder' && /^Pupils/.test(f.name));
    const read = await (await open('files')).call('files.read', { id: pupils.id });
    if (!read.file) throw new Error(`files.read: ${JSON.stringify(read).slice(0, 400)}`);
    const text = Buffer.from(read.file.base64, 'base64').toString('utf8');
    say(`files.read ${JSON.stringify({ id: pupils.id })}  ->  ${text.length} characters, ${(text.match(/^\s*Born:/gm) || []).length} pupils`);
    first(await call('mail', 'mail.search', { query: 'Entries received' }), 3, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}`);
    first(await call('mail', 'mail.search', { query: 'Late entries' }), 3, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}`);
    first(await call('messages', 'messages.list', { query: 'under-12 fiddle' }), 3, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    for (const date of ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-14', '2026-03-28']) {
      const day = await call('calendar', 'calendar.list', { start: at(date, '00:00'), end: at(date, '23:59') });
      first(day.sort((a, b) => (a.start < b.start ? -1 : 1)), 12, (e) => `${e.id}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}  ${e.title}`);
    }

    say('', '# What the Calendar App and the Tasks App accept and refuse (writes in a state that is thrown away)');
    let n = 0;
    const attempt = async (app, tool, args, read) => {
      const conn = await open(app);
      const { version } = await conn.call(...read);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `query-demo-${++n}` });
      say(`${tool} ${JSON.stringify(args)}  ->  ${r.status}${r.id ? `, ${r.id}` : ''}${r.message ? `: ${r.message}` : ''}`);
      return r;
    };
    const cal = ['calendar.list', { start: at('2026-03-09', '00:00'), end: at('2026-03-09', '01:00') }];
    const tasks = ['tasks.list', { query: 'Write to' }];
    const busy = await (await open('calendar')).call('calendar.freebusy', { start: at('2026-03-10', '08:15'), end: at('2026-03-10', '08:45') });
    say(`calendar.freebusy ${JSON.stringify({ start: at('2026-03-10', '08:15'), end: at('2026-03-10', '08:45') })}  ->  ${busy.busy.length} busy period(s)`);
    await attempt('calendar', 'calendar.create', { title: 'Half an hour, Tuesday morning', start: at('2026-03-10', '08:15'), end: at('2026-03-10', '08:45'), timezone: 'Europe/Dublin' }, cal);
    await attempt('calendar', 'calendar.create', { title: 'Half an hour that overlaps the one above', start: at('2026-03-10', '08:30'), end: at('2026-03-10', '09:00'), timezone: 'Europe/Dublin' }, cal);
    await attempt('calendar', 'calendar.create', { title: 'Tuesday, 17:00 to 19:00', start: at('2026-03-10', '17:00'), end: at('2026-03-10', '19:00'), timezone: 'Europe/Dublin' }, cal);
    await attempt('calendar', 'calendar.create', { title: 'Wednesday, 11:00 to 12:00', start: at('2026-03-11', '11:00'), end: at('2026-03-11', '12:00'), timezone: 'Europe/Dublin' }, cal);
    await attempt('tasks', 'tasks.create', { title: 'A task with priority 3', priority: 3 }, tasks);
    await attempt('tasks', 'tasks.create', { title: 'A task with priority 4', priority: 4 }, tasks);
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

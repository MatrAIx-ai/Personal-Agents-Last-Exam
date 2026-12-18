#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror
//   node lifepacks/brief-a-sitting-juror/authoring/query-demo.cjs .artifacts/lifepack/brief-a-sitting-juror [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/brief-a-sitting-juror/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+10:00', end: '2026-08-04T06:15:00+10:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('files', 'files.list', {});
    await call('contacts', 'contacts.list', {});

    say('', '# The records the hint names');
    const SINCE = Date.parse('2026-08-03T06:15:00+10:00');
    const talks = await call('notes', 'notes.list', { query: 'Conversations with Shirin' });
    first(talks, 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  updated ${n.updated_at}  ${n.title}  | ${n.body.split('\n\n').length - 1} entries`);
    if (talks[0]) {
      const last = talks[0].body.split('\n\n').pop().split('\n');
      say(`    its last entry: ${last[0]}, ${last.length - 1} turns; the first opens "${last[1].slice(0, 60)}"`);
    }
    first(await call('notes', 'notes.list', { query: 'The morning' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.split('\n').length} lines`);
    const sheets = (await call('files', 'files.list', {})).filter((f) => /^Directions to jurors/.test(f.name));
    first(sheets, 2, (f) => `${f.id}  ${f.kind}  ${f.name}`);
    const sheet = await (await open('files')).call('files.read', { id: sheets[0].id });
    const body = Buffer.from(sheet.file.base64, 'base64').toString('utf8');
    say(`files.read ${JSON.stringify({ id: sheets[0].id })}  ->  ${sheet.file.filename}, ${sheet.file.mime_type}, ${body.length} characters`);
    say(`    ${(body.match(/Questions about the law[^.]*\./) || ['(the sentence about questions of law is missing)'])[0]}`);
    const inbox = await call('mail', 'mail.search', { folder: 'inbox' });
    say('    received since her last briefing (3 August 2026, 06:15):');
    first(inbox.filter((m) => Date.parse(m.received_at) > SINCE).sort((a, b) => (a.received_at < b.received_at ? -1 : 1)), 9, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.from}  | ${m.subject}`);
    const texts = await call('messages', 'messages.list', {});
    say('    received since her last briefing:');
    first(texts.filter((m) => m.author_person_id !== 'person-shirin-azadi' && Date.parse(m.received_at) > SINCE).sort((a, b) => (a.received_at < b.received_at ? -1 : 1)), 9, (m) => `${m.id}  ${m.received_at}  ${m.read_by.includes('person-shirin-azadi') ? 'read' : 'unread'}  ${m.author_person_id}  | ${m.text.split(/(?<=[.!?])\s/)[0]}`);
    for (const date of ['2026-08-04', '2026-08-05']) {
      const day = await call('calendar', 'calendar.list', { start: `${date}T00:00:00+10:00`, end: `${date}T23:59:00+10:00` });
      first(day, 9, (e) => `${e.id}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}  ${e.title}  | ${e.location}`);
    }

    say('', '# Other records the reference path or an accepted approach reads');
    first(await call('contacts', 'contacts.list', { query: 'Jury office' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}`);
    first(await call('mail', 'mail.search', { query: 'jury.office@districtcourt-marlowbay.example' }), 5, (m) => `${m.id}  ${m.received_at}  ${m.folder}  ${m.from}  | ${m.subject}`);
    const courier = await call('mail', 'mail.search', { query: 'Marlow Bay Courier:' });
    first(courier.filter((m) => m.folder === 'inbox'), 3, (m) => `${m.id}  ${m.received_at}  ${m.folder}  | ${m.subject}  | ${(m.body.match(/\n\d+\. /g) || []).length} stories`);
    await call('messages', 'messages.list', { query: 'conv-laleh-azadi' });
    await call('messages', 'messages.list', { query: 'conv-kirra-doyle' });
    first(await call('mail', 'mail.search', { query: 'obtained by deception' }), 3, (m) => `${m.id}  ${m.subject}`);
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

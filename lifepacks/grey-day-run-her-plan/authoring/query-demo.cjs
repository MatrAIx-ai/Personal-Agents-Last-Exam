#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/grey-day-run-her-plan/tasks/grey-day-run-her-plan --out .artifacts/lifepack/grey-day-run-her-plan
//   node lifepacks/grey-day-run-her-plan/authoring/query-demo.cjs .artifacts/lifepack/grey-day-run-her-plan [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/grey-day-run-her-plan/evidence/history/query-demo.txt');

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
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+01:00', end: '2026-02-03T07:05:00+01:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});

    say('', '# The records the hint names');
    const plans = await call('notes', 'notes.list', { query: 'grey-day plan' });
    first(plans.sort((a, b) => (a.created_at < b.created_at ? -1 : 1)), 5, (n) => `${n.id}  ${n.created_at}  ${n.title}`);
    const ragnhild = await call('messages', 'messages.list', { query: 'conv-ragnhild-nilsen' });
    first(ragnhild.filter((m) => m.sent_at.startsWith('2025-11-14')), 5, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    const cafe = await call('messages', 'messages.list', { query: 'conv-kafe-lovetann' });
    say(`    ${cafe.filter((m) => /lentil soup/i.test(m.text) && m.author_person_id === 'person-sunniva-dahl').length} earlier orders, the last of them:`);
    first(cafe.filter((m) => /lentil soup/i.test(m.text)).slice(-1), 1, (m) => `${m.id}  ${m.sent_at}  ${m.text}`);
    for (const date of ['2026-02-03', '2026-02-19']) {
      const day = await call('calendar', 'calendar.list', { start: `${date}T00:00:00+01:00`, end: `${date}T23:59:00+01:00` });
      first(day, 9, (e) => `${e.id}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}  ${e.title}  | run by ${e.organizer_person_id} | with ${e.attendees.filter((p) => p !== 'person-sunniva-dahl').join(', ') || 'nobody'}`);
    }

    say('', '# Other records the reference path or an accepted approach reads');
    first(await call('notes', 'notes.list', { query: 'Grey days, log' }), 2, (n) => `${n.id}  updated ${n.updated_at}  ${n.title}`);
    first(await call('mail', 'mail.search', { query: 'Green roofs in wet climates' }), 5, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    first(await call('contacts', 'contacts.list', { query: 'Løvetann' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}`);
    first(await call('messages', 'messages.list', { query: 'grey day' }), 3, (m) => `${m.id}  ${m.text}`);
    first(await call('mail', 'mail.search', { query: 'grey day' }), 3, (m) => `${m.id}  ${m.subject}`);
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

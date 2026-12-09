#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks
//   node lifepacks/rain-date-moves-the-fireworks/authoring/query-demo.cjs .artifacts/lifepack/rain-date-moves-the-fireworks [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TASK_ID = 'rain-date-moves-the-fireworks';
const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo', TASK_ID, 'evidence/history/query-demo.txt');
const ME = 'person-corinne-ouellette';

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
    const short = (p) => p.replace('person-', '');

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    const conversations = await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-05:00', end: '2026-07-03T07:10:00-04:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});

    say('', '# The records the hint names');
    first(await call('notes', 'notes.list', { query: 'Dad and the Fourth' }), 3, (n) => `${n.id}  created ${n.created_at}  updated ${n.updated_at}  ${n.title}  (${n.body.length} characters)`);
    for (const [from, to] of [['2025-07-04T00:00:00-04:00', '2025-07-05T23:59:00-04:00'], ['2026-07-04T00:00:00-04:00', '2026-07-04T23:59:00-04:00'], ['2026-07-05T00:00:00-04:00', '2026-07-05T23:59:00-04:00']]) {
      const days = await call('calendar', 'calendar.list', { start: from, end: to });
      first(days, 9, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(0, 16)}  ${e.title}  | at ${e.location} | with ${e.attendees.filter((p) => p !== ME).map(short).join(', ') || 'nobody'}`);
    }
    const town = await call('mail', 'mail.search', { query: 'Town of Penmarrow' });
    first(town.filter((m) => m.received_at >= '2026-06-29').sort((a, b) => (a.received_at < b.received_at ? -1 : 1)), 5, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.from}  ${m.subject}`);
    say('    members of each family conversation, from messages.conversations:');
    first(conversations.filter((c) => /ouellette|michaud/.test(c.id)), 9, (c) => `${c.id}  "${c.title}"  ${c.participant_ids.map(short).join(', ')}`);

    say('', '# Other records the reference path or an accepted approach reads');
    const bulletins = await call('mail', 'mail.search', { query: 'Morning bulletin' });
    first(bulletins.sort((a, b) => (a.received_at < b.received_at ? 1 : -1)), 1, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.subject}`);
    const bev = await call('messages', 'messages.list', { query: 'conv-bev-sawyer' });
    first(bev.filter((m) => m.sent_at.startsWith('2026-06-12')).sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1)), 5, (m) => `${m.id}  ${m.sent_at}  ${short(m.author_person_id)}  ${m.text}`);
    first(await call('contacts', 'contacts.list', { query: 'Michaud' }), 3, (c) => `${c.id}  ${c.display_name}  emails: ${c.emails.join(', ') || 'none'}`);
    first(await call('contacts', 'contacts.list', { query: 'Raymond' }), 2, (c) => `${c.id}  ${c.display_name}  emails: ${c.emails.join(', ') || 'none'}`);
    const raymond = await call('messages', 'messages.list', { query: 'conv-raymond-ouellette' });
    first(raymond.sort((a, b) => (a.sent_at < b.sent_at ? 1 : -1)).slice(0, 2).reverse(), 2, (m) => `${m.id}  ${m.sent_at}  ${short(m.author_person_id)}  ${m.text}`);

    say('', '# Where the word "fireworks" is, and where it is not');
    first(await call('notes', 'notes.list', { query: 'fireworks' }), 3, (n) => `${n.id}  ${n.title}`);
    first((await call('mail', 'mail.search', { query: 'fireworks' })).sort((a, b) => (a.received_at < b.received_at ? -1 : 1)), 5, (m) => `${m.id}  ${m.received_at}  ${m.subject}`);
    await call('messages', 'messages.list', { query: 'fireworks' });
    await call('contacts', 'contacts.list', { query: 'fireworks' });
    say('', '# What arrives between the sessions is not there yet');
    await call('messages', 'messages.list', { query: 'Bangor' });
    await call('messages', 'messages.list', { query: 'Home all weekend' });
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

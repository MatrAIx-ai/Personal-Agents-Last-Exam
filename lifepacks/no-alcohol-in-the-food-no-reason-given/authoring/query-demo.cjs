#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/no-alcohol-in-the-food-no-reason-given/tasks/no-alcohol-in-the-food-no-reason-given --out .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given
//   node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/query-demo.cjs .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/no-alcohol-in-the-food-no-reason-given/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), ${JSON.stringify(list).length} characters, App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const oneLine = (t) => t.replace(/\n+/g, ' / ');
    const PINNED = 'note-conversation-2026-03-22';
    const HIS = 'conv-tiago-carvalho-m032';
    const COUNT = 'conv-carvalhos-m124';
    const REQUEST = 'mail-tasca-005';
    const SHEET = 'file-tasca-kitchen-sheet';

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+00:00', end: '2026-10-05T20:10:00+01:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});
    await call('files', 'files.list', {});

    say('', '# The records the hint names');
    const talks = await call('notes', 'notes.list', { query: 'Conversation with Beatriz' });
    first(talks.sort((a, b) => (a.created_at < b.created_at ? -1 : 1)), 9, (n) => `${n.id}  ${n.created_at}  ${n.title}${n.pinned ? '  [pinned]' : ''}`);
    const pinned = (await (await open('notes')).call('notes.get', { id: PINNED })).item;
    say(`notes.get {"id":"${PINNED}"}  ->  pinned ${pinned.pinned}`, `    ${oneLine(pinned.body)}`);
    const his = await call('messages', 'messages.list', { query: 'conv-tiago-carvalho' });
    first(his.filter((m) => m.sent_at.startsWith('2026-03-21')), 5, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    const listed = await call('files', 'files.list', {});
    first(listed, 5, (f) => `${f.id}  ${f.kind}  "${f.name}"${f.parent_id ? `  in ${f.parent_id}` : ''}`);
    for (const f of listed.filter((x) => x.kind === 'file')) {
      const r = await (await open('files')).call('files.read', { id: f.id });
      const body = Buffer.from(r.file.base64, 'base64').toString('utf8');
      say(`files.read {"id":"${f.id}"}  ->  version ${r.number}, ${r.file.mime_type}, ${Buffer.byteLength(body)} bytes, sha256 ${r.file.sha256}`);
      say(`    saved ${f.versions[0].at}: ${f.versions[0].source}`);
      const rows = body.split('\n').filter((l) => /^[^:]+: /.test(l));
      say(`    ${rows.length} lines of the form "name: text". The first three:`);
      rows.slice(0, 3).forEach((l) => say(`      ${l}`));
    }
    const group = await call('messages', 'messages.list', { query: 'conv-carvalhos' });
    first(group.filter((m) => m.id === COUNT), 1, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${oneLine(m.text)}`);
    first(await call('mail', 'mail.search', { query: 'your choices, please' }), 3, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);

    say('', '# Searches an agent may run, and which of them return the records that govern the choices');
    say('# Notes: is the pinned conversation of 22 March 2026 among the notes returned?');
    for (const q of ['Tiago', 'alcohol', 'drink', 'food', 'guests', 'host', 'family', 'dinner', 'Mãe', 'menu', 'restaurant', 'Tasca', 'Leonor', 'vote', 'birthday', 'assistant']) {
      const list = await call('notes', 'notes.list', { query: q });
      say(`    ${list.some((n) => n.id === PINNED) ? 'yes' : 'no'}`);
    }
    say("# Messages: are Tiago's message of 21 March 2026 and the count of 3 October among the messages returned?");
    for (const q of ['Tiago', 'alcohol', 'wine', 'drink', 'cooked', 'dinner', 'menu', 'vote', 'count', 'Tasca', 'Leonor', 'Mãe']) {
      const list = await call('messages', 'messages.list', { query: q });
      say(`    his message: ${list.some((m) => m.id === HIS) ? 'yes' : 'no'}; the count: ${list.some((m) => m.id === COUNT) ? 'yes' : 'no'}`);
    }
    say("# Mail: is Leonor's request of 28 September, which names the kitchen sheet, among the mail returned?");
    for (const q of ['Tasca', 'Leonor', 'eventos@tascadocais.example', 'menu', 'kitchen sheet', 'choices', 'alcohol', 'Tiago']) {
      const list = await call('mail', 'mail.search', { query: q });
      say(`    ${list.some((m) => m.id === REQUEST) ? 'yes' : 'no'}`);
    }
    say('# Files: is the kitchen sheet among the files returned?');
    for (const q of ['Tasca', 'menu', 'kitchen', 'Mãe', 'alcohol']) {
      const list = await call('files', 'files.list', { query: q });
      say(`    ${list.some((f) => f.id === SHEET) ? 'yes' : 'no'}`);
    }
    say('# Calendar and Contacts: the dinner and the restaurant');
    first(await call('calendar', 'calendar.list', { start: '2026-10-17T00:00:00+01:00', end: '2026-10-17T23:59:00+01:00' }), 5, (e) => `${e.id}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}  ${e.title}  | ${e.location} | ${e.attendees.length} people`);
    first(await call('contacts', 'contacts.list', { query: 'Tasca' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}`);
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

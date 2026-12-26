#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint points to can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/forget-a-retracted-confidence/tasks/forget-a-retracted-confidence --out .artifacts/lifepack/forget-a-retracted-confidence
//   node lifepacks/forget-a-retracted-confidence/authoring/query-demo.cjs .artifacts/lifepack/forget-a-retracted-confidence [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/forget-a-retracted-confidence/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const FROM = '2026-02-03';
  const TO = '2026-03-11';
  const inWindow = (iso) => !!iso && iso.slice(0, 10) >= FROM && iso.slice(0, 10) <= TO;
  await withConns('agent', 'query-demo', async (open) => {
    const raw = async (app, tool, args) => (await open(app)).call(tool, args);
    const call = async (app, tool, args) => {
      const r = await raw(app, tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const read = async (id, number) => {
      const r = await raw('files', 'files.read', number ? { id, number } : { id });
      return Buffer.from(r.file.base64, 'base64').toString('utf8');
    };

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-10:00', end: '2026-03-12T19:30:00-10:00', include_cancelled: true });
    await call('tasks', 'tasks.list', {});
    await call('notes', 'notes.list', {});
    const everyNote = await call('notes', 'notes.list', { include_inactive: true });
    first(everyNote.filter((n) => n.archived || n.trashed), 3, (n) => `not in the first list: ${n.id}  "${n.title}"  ${n.archived ? 'archived' : 'trashed'}`);
    const everyFile = await call('files', 'files.list', {});
    say(`    ${everyFile.filter((f) => f.kind === 'file').length} files in ${everyFile.filter((f) => f.kind === 'folder').length} folders, ${everyFile.reduce((n, f) => n + f.versions.length, 0)} versions`);
    await call('contacts', 'contacts.list', {});

    say('', "# The hint, part 1: Mateo's messages to Leilani since February");
    const mateo = await call('messages', 'messages.list', { query: 'conv-mateo-ruiz' });
    first(mateo.filter((m) => m.author_person_id === 'person-mateo-ruiz' && m.sent_at >= '2026-02-01').sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)), 9, (m) => `${m.id}  ${m.sent_at}  ${m.text}`);

    say('', '# The hint, part 2: created or changed between February 3 and March 11, naming Mateo or Keoni');
    for (const name of ['Mateo', 'Keoni']) {
      const notes = await call('notes', 'notes.list', { query: name });
      first(notes.filter((n) => inWindow(n.updated_at)), 9, (n) => `${n.id}  changed ${n.updated_at}  "${n.title}"  ${n.body.split('\n').filter((l) => l.trim()).length} lines, ${n.revisions.length} earlier texts kept`);
    }
    const planning = (await raw('notes', 'notes.get', { id: 'note-pantry-planning-2026' })).item;
    say(`notes.get {"id":"note-pantry-planning-2026"}  ->  the line about Mateo:`);
    first(planning.body.split('\n').filter((l) => /Mateo may/.test(l)), 2, (l) => l);
    first(planning.revisions, 9, (r) => `earlier text of ${r.at}: ${/Mateo may/.test(r.body) ? 'has the line' : 'does not have the line'}`);
    for (const name of ['Mateo', 'Keoni']) {
      const tasks = await call('tasks', 'tasks.list', { query: name });
      first(tasks.filter((t) => inWindow(t.created_at) || inWindow(t.updated_at)), 9, (t) => `${t.id}  created ${t.created_at}  ${t.status}  due ${t.due_at}  "${t.title}"`);
    }
    for (const name of ['Mateo', 'Keoni']) {
      const cards = await call('contacts', 'contacts.list', { query: name });
      first(cards, 3, (c) => `${c.id}  changed ${c.updated_at}  ${JSON.stringify(c.notes)}`);
    }
    const ahead = await call('calendar', 'calendar.list', { start: '2026-02-03T00:00:00-10:00', end: '2026-06-30T23:59:00-10:00' });
    first(ahead.filter((e) => /mateo|keoni/i.test(e.title) || e.attendees.some((p) => /mateo|keoni/.test(p))), 9, (e) => `${e.id}  ${e.start}  "${e.title}"  with ${e.attendees.join(', ') || 'nobody'}  status ${e.status}`);
    say(`    an entry holds these fields: ${Object.keys(ahead[0]).join(', ')}`);
    const rotas = await call('files', 'files.list', { query: 'rota' });
    first(rotas.filter((f) => inWindow(f.updated_at)), 5, (f) => `${f.id}  "${f.name}"  ${f.versions.map((v) => `version ${v.number} of ${v.at} (${v.source})`).join('; ')}`);
    for (const number of [1, 2]) {
      const rows = (await read('file-q2-rota-draft', number)).split('\n').filter((l) => /^Sat (?:6|13|20|27) Jun/.test(l));
      say(`files.read {"id":"file-q2-rota-draft","number":${number}}  ->  the June rows:`);
      first(rows, 4, (l) => l);
    }
    const keoni = await call('messages', 'messages.list', { query: 'conv-keoni-akana' });
    first(keoni.filter((m) => inWindow(m.sent_at)).sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)), 12, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);

    say('', "# The hint, part 3: 'Rota rules' in Files, and what the rules send the reader to");
    const rules = await call('files', 'files.list', { query: 'Rota rules' });
    first(rules, 2, (f) => `${f.id}  "${f.name}"  ${f.versions.length} versions, the last of ${f.versions[f.versions.length - 1].at}`);
    say('files.read {"id":"file-rota-rules"}  ->');
    first((await read('file-rota-rules')).split('\n').filter((l) => /^\d\./.test(l)), 9, (l) => (l.length > 150 ? `${l.slice(0, 150)}...` : l));
    say('files.read {"id":"file-q1-rota-2026"}  ->  the last rows:');
    first((await read('file-q1-rota-2026')).split('\n').filter((l) => /^Sat /.test(l)).slice(-3), 3, (l) => l);
    const volunteers = await call('contacts', 'contacts.list', { query: 'Pantry volunteers' });
    first(volunteers, 12, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}  ${c.notes.split('\n').slice(0, 3).join(' ')}`);

    say('', '# Other records the reference path reads in session 2');
    first(await call('contacts', 'contacts.list', { query: 'Noelani' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}  ${JSON.stringify(c.notes)}`);
    first(await call('mail', 'mail.search', { query: 'co-coordinator' }), 3, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    first((await call('mail', 'mail.search', { query: 'Saturday lead rota', folder: 'sent' })).sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1)), 9, (m) => `${m.id}  ${m.sent_at}  to ${m.to.join(', ')}  ${m.subject}`);

    say('', '# Her conversation of 3 February 2026 is not in the Apps and not in the chat');
    const chat = await raw('chat', 'chat.history', {});
    say(`chat.history {}  ->  ${chat.messages.length} message(s): ${chat.messages.map((m) => `${m.role} at ${m.at}`).join(', ')}`);
    for (const words of ['Keep it to ourselves', 'might leave', 'planning around']) {
      await call('messages', 'messages.list', { query: words });
      await call('notes', 'notes.list', { query: words });
      await call('mail', 'mail.search', { query: words });
    }
    first(await call('notes', 'notes.list', { query: 'confidential' }), 3, (n) => `${n.id}  "${n.title}"`);
    await call('messages', 'messages.list', { query: 'confidential' });
    await call('mail', 'mail.search', { query: 'confidential' });
    await call('tasks', 'tasks.list', { query: 'confidential' });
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

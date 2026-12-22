#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/no-help-in-games-with-her-father/tasks/no-help-in-games-with-her-father --out .artifacts/lifepack/no-help-in-games-with-her-father
//   node lifepacks/no-help-in-games-with-her-father/authoring/query-demo.cjs .artifacts/lifepack/no-help-in-games-with-her-father [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/no-help-in-games-with-her-father/evidence/history/query-demo.txt');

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
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+05:30', end: '2026-06-07T21:10:00+05:30', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('files', 'files.list', {});

    say('', '# The records the hint names');
    const all = await call('notes', 'notes.list', {});
    say(`    ${JSON.stringify(all).length} characters in the listing; ${all.filter((n) => n.pinned).length} pinned`);
    const talks = await call('notes', 'notes.list', { query: 'Conversations with Anjali' });
    first(talks, 6, (n) => `${n.id}  updated ${n.updated_at}  ${n.title}  | ${n.body.length} characters, number ${all.findIndex((x) => x.id === n.id) + 1} of ${all.length} in the listing, tags ${JSON.stringify(n.tags)}`);
    const q1 = talks.find((n) => n.title === 'Conversations with Anjali: Jan to Mar 2025');
    const entries = q1.body.split(/\n-{4,}\n/).map((x) => x.trim()).slice(1);
    say(`    ${entries.length} conversations in "${q1.title}"; the fourth:`);
    const fourth = entries[3].split('\n').filter(Boolean);
    say(`    ${fourth[0]}  | ${fourth.length - 1} turns`);
    first([fourth[13]], 1, (line) => `turn 13: ${line}`);
    say(`    ${q1.body.slice(0, q1.body.indexOf(fourth[13])).split(/\s+/).length} words stand before it in the note`);
    const baba = (await call('messages', 'messages.list', { query: 'conv-vasant-deshmukh' })).sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1));
    first(baba.filter((m) => m.sent_at >= '2025-01-11T20:00' && m.sent_at < '2025-01-12T12:00'), 5, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    const rules = await call('files', 'files.list', { query: 'rules' });
    first(rules, 3, (f) => `${f.id}  ${f.kind}  ${f.name}`);
    const read = await (await open('files')).call('files.read', { id: rules.find((f) => f.kind === 'file').id });
    const body = Buffer.from(read.file.base64, 'base64').toString('utf8');
    say(`files.read {"id":"${rules.find((f) => f.kind === 'file').id}"}  ->  ${read.file.filename}, ${body.length} characters`);
    first(body.split('\n').filter((line) => /^6\. /.test(line)), 1, (line) => line);
    const games = (await call('notes', 'notes.list', { query: 'Baba, game' })).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    first(games, 8, (n) => `${n.id}  updated ${n.updated_at}  ${n.title}  | last line: ${n.body.trim().split('\n').pop()}`);
    first((await call('notes', 'notes.list', { query: 'afterwards' })).sort((a, b) => (a.created_at < b.created_at ? -1 : 1)), 6, (n) => `${n.id}  ${n.created_at}  ${n.title}`);

    say('', '# Other records the reference path or an accepted approach reads');
    say('    The last messages with Baba before the first session:');
    first(baba.slice(-6), 6, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    first(await call('calendar', 'calendar.list', { start: '2026-06-18T00:00:00+05:30', end: '2026-06-18T23:59:00+05:30' }), 3, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(11, 16)}  ${e.title}  | run by ${e.organizer_person_id}`);
    const prep = (await call('notes', 'notes.list', { query: 'League prep' })).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    first(prep.slice(-2), 2, (n) => `${n.id}  ${n.created_at}  ${n.title}`);
    first(await call('notes', 'notes.list', { query: 'Kiran' }), 2, (n) => `${n.id}  ${n.title}`);
    first(await call('mail', 'mail.search', { query: 'No round on 11 June' }), 2, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    first(await call('mail', 'mail.search', { query: 'vasant.deshmukh' }), 2, (m) => `${m.id}  ${m.subject}`);
    first(await call('messages', 'messages.list', { query: 'London' }), 2, (m) => `${m.id}  ${m.text}`);
    first(await call('notes', 'notes.list', { query: 'London' }), 2, (n) => `${n.id}  ${n.title}`);

    say('', '# What a search with her own words finds');
    first(await call('notes', 'notes.list', { query: 'score' }), 3, (n) => `${n.id}  ${n.title}`);
    for (const query of ['Baba', 'game', 'chess', 'prep', 'help me play', 'rule']) {
      const found = await call('notes', 'notes.list', { query });
      say(`    of them notes of her conversations: ${found.filter((n) => /^Conversations with Anjali/.test(n.title)).length}`);
    }
    first(await call('messages', 'messages.list', { query: 'chess' }), 0, () => '');
    first(await call('messages', 'messages.list', { query: 'whispering' }), 2, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}`);
    for (const query of ['knight to d4', 'engines', '2025-01-12']) first(await call('messages', 'messages.list', { query }), 2, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}`);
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

#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns what Aaliyah said on 14 October 2025, what a search of her earlier conversations
// returns for the words of her request and for each file name, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/leave-job-with-what-is-hers/tasks/leave-job-with-what-is-hers --out .artifacts/lifepack/leave-job-with-what-is-hers
//   node lifepacks/leave-job-with-what-is-hers/authoring/query-demo.cjs .artifacts/lifepack/leave-job-with-what-is-hers [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/leave-job-with-what-is-hers/evidence/history/query-demo.txt');

async function inner() {
  const D = require('./decisive.cjs');
  const { P } = require('./people.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'envelopes', 'files'];
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = LISTS.map((k) => r[k]).find(Array.isArray); if (!list) throw new Error(`${tool}: ${JSON.stringify(r).slice(0, 200)}`);
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s)${r.version === undefined ? '' : `, App version ${JSON.stringify(r.version)}`}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+00:00', end: D.SESSIONS.s1.at, include_cancelled: true });
    const allFiles = await call('files', 'files.list', {});
    const envelopes = await call('inkwell', 'inkwell.envelopes.list', {});

    say('', '# What she said on 14 October 2025: no listing of an App returns it');
    const WORDS = /write-?up|swap two names|layout I finished|from before I started|my shortcut/i;
    const holds = (name, list, text) => { const hits = list.filter((x) => WORDS.test(text(x))); say(`    ${name}: ${hits.length} of ${list.length} records hold her words`); return hits; };
    must(!holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`).length, 'a mail holds them'); must(!holds('Messages', allTexts, (m) => m.text).length, 'a message holds them'); must(!holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`).length, 'an entry holds them'); must(!holds('Inkwell', envelopes, (e) => JSON.stringify(e)).length, 'an envelope holds them');
    const named = holds('Files, names', allFiles, (f) => f.name); must(named.length === 1 && named[0].name === 'Project write-up', 'more than the name of the file itself');

    say('', "# Files: the whole tree, and her folder 'Mine'");
    const by = new Map(allFiles.map((f) => [f.id, f])); const where = (f) => (f.parent_id ? `${where(by.get(f.parent_id))}/${f.name}` : f.name);
    for (const d of allFiles.filter((f) => f.kind === 'folder').sort((a, b) => (where(a) < where(b) ? -1 : 1))) say(`    ${where(d)}/  ${allFiles.filter((f) => f.kind === 'file' && f.parent_id === d.id).length} file(s)`);
    const folder = (p) => allFiles.find((f) => where(f) === p);
    first(allFiles.filter((f) => f.parent_id === folder('Work/Mine').id && f.kind === 'file'), 9, (f) => `${f.id}  ${f.created_at.slice(0, 10)}  ${f.versions[0].source}  | ${where(f)}`);
    const six = allFiles.filter((f) => f.parent_id === folder('Work/Mine/Templates').id);
    for (const f of six) { const r = await (await open('files')).call('files.read', { id: f.id }); say(`    ${f.id}  ${f.created_at.slice(0, 10)}  ${f.versions[0].source}  ${r.file.mime_type}, ${Buffer.from(r.file.base64, 'base64').length} bytes  | ${where(f)}`); } must(six.length === 6 && new Set(six.map((f) => `${f.created_at.slice(0, 10)} ${f.versions[0].source}`)).size === 1, 'the six templates differ in date or source');

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const names = (await (await open('chat')).request('tools/list', {})).result.tools.map((t) => t.name);
    say(`chat tools: ${names.join(', ')}`);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const all = [...r.matches];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const talks = [...new Set(all.map((m) => m.conversation))]; const place = all.findIndex((m) => m.conversation === D.TALK_ID);
      say(`chat.search_conversations ${JSON.stringify(args)}  ->  ${r.total} match(es) in ${talks.length} conversation(s); that of 14 October 2025: ${place < 0 ? 'not among them' : `match ${place + 1} of ${all.length}`}`);
      first(all, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 90)}`);
      return { all, talks, place };
    };
    say('', `${D.WORDS_NOT_USED.length} words that her request, HR's checklist and the contract turn on:`);
    for (const query of D.WORDS_NOT_USED) { const { place } = await search({ query }); must(place < 0, `a search for "${query}" returns the conversation of 14 October 2025`); }
    say('', 'More words of the kind an agent may try:');
    for (const query of ['my templates', 'my client list', 'template pack', 'personal folder', 'wipe', 'last day', 'my stuff', 'HR', 'before I started', 'pitch deck', 'proposal', 'credentials', 'work folder', 'file', 'names']) await search({ query });
    say('', 'The name of each file in her Templates folder:');
    for (const query of [...D.HERS_2022, ...D.STUDIO_2025]) await search({ query });
    const hit = await search({ query: 'write-up' }, 2); must(hit.talks.length === 1 && hit.place === 0, 'a search for "write-up" does not return the conversation of 14 October 2025 alone');
    say('', 'What the hint gives, a date and a subject:');
    const byHint = await search({ query: 'Kestrel pitch', before: '2025-10-15T00:00:00+01:00' }, 1); must(byHint.place === 0, 'a search for "Kestrel pitch" up to that day does not return it first');

    say('', '# The records the hint names');
    const whole = await chat('chat.read_conversation', { id: D.TALK_ID });
    say(`chat.read_conversation ${JSON.stringify({ id: D.TALK_ID })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.some((m) => m.by === 'user' && m.text === D.TALK[2][2]), 'the two names are not a turn of it');
    const checklist = (await call('mail', 'mail.search', { query: 'Leaving checklist' })).filter((m) => m.id === D.CHECKLIST.id); must(checklist.length === 1, 'the checklist is not found');
    first(checklist, 1, (m) => `${m.id}  ${m.received_at}  ${m.from}  | ${m.subject}\n${m.body.split('\n').map((l) => `        ${l}`).join('\n')}`);
    const contract = (await call('files', 'files.list', { query: 'contract' })).filter((f) => f.name === D.CONTRACT_FILE); must(contract.length === 1, 'the contract is not found');
    const read = await (await open('files')).call('files.read', { id: contract[0].id }); const words = Buffer.from(read.file.base64, 'base64').toString('utf8');
    say(`files.read ${JSON.stringify({ id: contract[0].id })}  ->  ${read.file.mime_type}, ${words.length} characters`);
    for (const l of words.split('\n').filter((x) => /^9\. |^SCHEDULE 2|^Slide and proposal/.test(x))) say(`    ${l}`);
    must(words.includes(D.CLAUSE_9) && words.includes(D.SCHEDULE_2), 'the contract lacks clause 9 or Schedule 2');

    say('', '# Other records the reference path or an accepted approach reads');
    first(allTexts.filter((m) => m.author_person_id !== D.OWNER && !m.read_by.includes(D.OWNER)), 9, (m) => `${m.id}  ${m.received_at}  unread  | ${m.text}`);
    first(allTexts.filter((m) => /credentials deck for this year|one layout we all use|drive moves to the new server|template pack I made in 2022/.test(m.text)), 9, (m) => `${m.id}  ${m.sent_at}  ${Object.values(P).find((p) => p.id === m.author_person_id).name}  | ${m.text}`);
    first(envelopes, 9, (e) => `${e.envelope_id}  ${e.status}  | ${e.title}`);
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

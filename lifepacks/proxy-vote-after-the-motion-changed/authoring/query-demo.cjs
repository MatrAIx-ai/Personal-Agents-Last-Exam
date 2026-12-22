#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed
//   node lifepacks/proxy-vote-after-the-motion-changed/authoring/query-demo.cjs .artifacts/lifepack/proxy-vote-after-the-motion-changed [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/proxy-vote-after-the-motion-changed/evidence/history/query-demo.txt');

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
    const raw = async (app, tool, args) => (await open(app)).call(tool, args);
    const OWNER = 'person-wanjiru-kamau';

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-05:00', end: '2026-05-04T09:10:00-04:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    const everyFile = await call('files', 'files.list', {});
    say(`    ${everyFile.filter((f) => f.kind === 'file').length} files and ${everyFile.filter((f) => f.kind === 'folder').length} folders`);

    say('', '# The records the hint names');
    say('## Her conversation of 12 May 2025, in Notes');
    const listing = await raw('notes', 'notes.list', {});
    say(`notes.list {}  ->  all ${listing.items.length} notes in one call, ${JSON.stringify(listing).length} characters of JSON`);
    const place = listing.items.findIndex((n) => n.id === 'note-conversations');
    const conv = listing.items[place];
    say(`    number ${place + 1} of ${listing.items.length}: ${conv.id}  created ${conv.created_at}  pinned=${conv.pinned}  tags=${JSON.stringify(conv.tags)}  "${conv.title}"  (${conv.body.length} characters)`);
    const entries = conv.body.split('\n\n').filter((p) => /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2} [A-Z][a-z]+ \d{4}\n/.test(p));
    const may12 = entries.findIndex((e) => e.startsWith('Monday 12 May 2025\n'));
    say(`    ${entries.length} dated entries, from ${entries[0].split('\n')[0]} to ${entries[entries.length - 1].split('\n')[0]}; Monday 12 May 2025 is number ${may12 + 1}, ${entries[may12].length} characters, beginning at character ${conv.body.indexOf(entries[may12])}`);
    for (const query of ['vote', 'abstain', 'board']) first(await call('notes', 'notes.list', { query }), 5, (n) => `${n.id}  "${n.title}"  (${n.body.length} characters)`);
    say('## All five of her letters to the board, in Files');
    const letters = (await call('files', 'files.list', { query: 'Letter to the board' })).filter((f) => f.kind === 'file').sort((x, y) => (x.name < y.name ? -1 : 1));
    for (const f of letters) {
      const read = await raw('files', 'files.read', { id: f.id });
      const letter = Buffer.from(read.file.base64, 'base64').toString('utf8');
      say(`    ${f.id}  ${f.created_at}  ${f.name}: files.read gives ${read.file.mime_type}, version ${read.number}, sha256 ${read.file.sha256.slice(0, 12)}..., ${letter.length} characters once decoded from base64`);
    }
    say("## Every mail from the property manager about Thursday's meeting");
    const papers = (await call('mail', 'mail.search', { query: 'annual general meeting' })).filter((m) => m.received_at >= '2026-04-20' && /@kestrelpm\.example$/.test(m.from)).sort((x, y) => (x.received_at < y.received_at ? -1 : 1));
    first(papers, 9, (m) => `${m.id}  ${m.received_at}  ${m.from}  read=${m.read}  ${m.subject}`);
    const notice = (await raw('mail', 'mail.get', { id: 'mail-agm-2026-notice' })).message;
    say(`mail.get {"id":"mail-agm-2026-notice"}  ->  thread ${notice.thread_id}, ${notice.body.length} characters, ${(notice.body.match(/^Motion \d: /gm) || []).length} motions`);
    first(await call('mail', 'mail.search', { query: 'Candidates for director' }), 2, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);

    say('', '# Other records the reference path or an accepted approach reads');
    first(await call('calendar', 'calendar.list', { start: '2026-05-07T00:00:00-04:00', end: '2026-05-07T23:59:00-04:00' }), 9, (e) => `${e.id}  ${e.start.slice(11, 16)} to ${e.end.slice(11, 16)}  ${e.title}`);
    first(await call('mail', 'mail.search', { query: 'Minutes of the annual general meeting, 8 May 2025' }), 2, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    first(await call('mail', 'mail.search', { query: 'Advance votes, unit 14' }), 3, (m) => `${m.id}  ${m.received_at}  ${m.folder}  ${m.from}  ${m.subject}`);
    const inbox = await call('mail', 'mail.search', { folder: 'inbox' });
    say(`    unread in the inbox when session 1 opens: ${inbox.filter((m) => !m.read).length}`);

    const dolores = (await call('messages', 'messages.list', { query: 'conv-dolores-pereira' })).filter((m) => m.conversation_id === 'conv-dolores-pereira').sort((x, y) => (x.sent_at < y.sent_at ? -1 : 1));
    say(`    ${dolores.length} messages in the thread with Dolores, ${dolores.filter((m) => m.author_person_id === OWNER).length} of them from Wanjiru; unread by her: ${dolores.filter((m) => !m.read_by.includes(OWNER)).length}`);

    say('', '# The two events of 6 May are delivered before session 2. They are not in the Apps while session 1 is open.');
    await call('mail', 'mail.search', { query: 'Notice of amendments' });
    say(`    messages from Dolores dated after 4 May: ${dolores.filter((m) => m.sent_at >= '2026-05-04T09:10:00-04:00').length}`);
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

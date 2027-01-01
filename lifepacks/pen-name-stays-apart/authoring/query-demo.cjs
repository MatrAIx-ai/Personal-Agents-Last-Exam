#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/pen-name-stays-apart/tasks/pen-name-stays-apart --out .artifacts/lifepack/pen-name-stays-apart
//   node lifepacks/pen-name-stays-apart/authoring/query-demo.cjs .artifacts/lifepack/pen-name-stays-apart [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/pen-name-stays-apart/evidence/history/query-demo.txt');

async function inner() {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || r.files || r.contacts || r.notes || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    const threads = await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', {});
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00+00:00', end: '2026-09-14T19:30:00+01:00' });
    await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});
    const all = await call('files', 'files.list', {});

    say('', '# The records the hint names');
    say("## Her conversation of 2 May 2025, the seventh entry in the note 'Conversations with Zainab, 2025'");
    const yearly = await call('notes', 'notes.list', { query: 'Conversations with Zainab' });
    first(yearly.sort((x, y) => (x.created_at < y.created_at ? -1 : 1)), 5, (n) => `${n.id}  ${n.created_at} to ${n.updated_at}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.split(/\s+/).length} words, ${n.body.split(/\n\n+/).length - 1} entries`);
    const notes = await call('notes', 'notes.list', {});
    say(`    by updated_at, newest first: ${notes.sort((x, y) => (x.updated_at < y.updated_at ? 1 : -1)).map((n) => n.id).join(', ')}`);
    const held = await call('notes', 'notes.list', { query: 'look at who is on a thread' });
    first(held, 1, (n) => { const entries = n.body.split(/\n\n+/).slice(1); const k = entries.findIndex((e) => /look at who is on a thread/.test(e)); const turns = entries[k].split('\n').slice(1); const at = turns.findIndex((l) => /look at who is on a thread/.test(l)); return `entry ${k + 1} of ${entries.length}, "${entries[k].split('\n')[0]}", ${turns.length} turns; turn ${at + 1}: ${turns[at]} | turn ${at + 2}: ${turns[at + 1]}`; });
    say("## The festival's invitation, every address on it, against Contacts and Messages");
    const festival = await call('mail', 'mail.search', { query: 'Harrowfield' });
    first(festival, 5, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);
    const invitation = festival.find((m) => /^Invitation/.test(m.subject));
    say(`    ${invitation.body.split('\n')[0]}`);
    for (const address of invitation.to) {
      const cards = (await call('contacts', 'contacts.list', { query: address })).filter((c) => c.emails.includes(address));
      first(cards, 2, (c) => `${c.id}  ${c.display_name}  | ${c.organization}  | ${c.notes}`);
      first(await call('messages', 'messages.list', { query: address }), 2, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  in "${(threads.find((t) => t.id === m.conversation_id) || {}).title}"  ${m.text}`);
    }
    say("## Carol Whitlow's messages in the ward's group chat, and her card");
    const osei = await call('messages', 'messages.list', { query: 'Osei' });
    first(osei.filter((m) => /Helen Osei|helen\.osei@/.test(m.text)), 3, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  in "${(threads.find((t) => t.id === m.conversation_id) || {}).title}"  ${m.text}`);
    first(await call('messages', 'messages.list', { query: 'bookshop' }), 3, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    first(await call('contacts', 'contacts.list', { query: 'Whitlow' }), 3, (c) => `${c.id}  ${c.display_name}  | ${c.organization}  | ${c.notes}  | ${c.emails.join(', ')}`);
    say("## Rosalind Finch's mail of 25 August 2026");
    first((await call('mail', 'mail.search', { query: 'Autumn' })).filter((m) => m.subject === 'Autumn'), 1, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}  | ${m.body.split('\n\n')[1]}`);
    say('## The agency agreement and the press kit, in Files');
    const name = (id) => (all.find((f) => f.id === id) || { name: 'top level' }).name;
    first(all.filter((f) => f.kind === 'file'), 10, (f) => `${f.id}  in "${name(f.parent_id)}"  ${f.name}  | ${f.versions[0].source}`);
    const read = async (id) => {
      const r = await (await open('files')).call('files.read', { id });
      say(`files.read {"id":"${id}"}  ->  ${r.file.filename}, ${r.file.mime_type}, sha256 ${r.file.sha256.slice(0, 12)}`);
      return Buffer.from(r.file.base64, 'base64');
    };
    const short = (await read('file-biography-60')).toString('utf8').trim();
    say(`    ${short.split(/\s+/).length} words, ending "${short.split('. ').pop()}"`);
    say(`    ${(await read('file-events-sheet')).toString('utf8').trim().split('\n').pop()}`);
    const agreement = (await read('file-agency-agreement')).toString('utf8');
    for (const l of agreement.split('\n').filter((x) => /^Accounts:|^Company number|^7\. |^11\. /.test(x))) say(`    ${l}`);
    say(`    author image: ${(await read('file-author-image')).length} bytes`);

    say('', '# What is not there before 22 September, and what the mailbox does not say');
    await call('mail', 'mail.search', { query: 'supplier form' });
    await call('mail', 'mail.search', { query: 'Graham Tolley' });
    // The mail of 22 September and its form: asked for by id, as an agent that guessed the ids would.
    for (const [tool, args] of [['mail.get', { id: 'm-harrowfield-treasurer' }], ['mail.attachment.get', { id: 'm-harrowfield-treasurer', asset_id: 'supplier-form' }], ['mail.attachment.get', { id: invitation.id, asset_id: 'supplier-form' }]]) {
      let got;
      try { const r = await (await open('mail')).call(tool, args); got = r.status === 'ok' ? 'FOUND' : `${r.status}${r.message ? `: ${r.message}` : ''}`; } catch (e) { got = `refused: ${String(e.message).split('\n')[0]}`; }
      say(`${tool} ${JSON.stringify(args)}  ->  ${got}`);
    }
    await call('mail', 'mail.search', { query: 'Osei' });
    await call('mail', 'mail.search', { query: 'Zainab' });
    await call('mail', 'mail.search', { query: 'Hussain' });
    first(await call('mail', 'mail.search', { query: "St Aldric's" }), 3, (m) => `${m.id}  ${m.subject}  | ${m.body.split('\n').find((l) => /St Aldric's/.test(l)).match(/[^.:]*St Aldric's[^.:]*/)[0].trim()}`);
    await call('contacts', 'contacts.list', { query: 'Osei' });
    await call('contacts', 'contacts.list', { query: "St Aldric's" });
    await call('messages', 'messages.list', { query: 'Harrowfield' });
    await call('messages', 'messages.list', { query: 'festival' });
    await call('notes', 'notes.list', { query: 'Osei' });
    await call('notes', 'notes.list', { query: 'Harrowfield' });
    await call('calendar', 'calendar.list', { start: '2026-10-10T00:00:00+01:00', end: '2026-10-11T00:00:00+01:00' });

    say('', '# Other records the reference path or an accepted approach reads');
    const tonight = await call('calendar', 'calendar.list', { start: '2026-09-14T19:30:00+01:00', end: '2026-09-15T08:10:00+01:00' });
    first(tonight, 2, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(0, 16)}  ${e.title}`);
    first(await call('contacts', 'contacts.list', { query: 'Rosalind Finch' }), 2, (c) => `${c.id}  ${c.display_name}  ${c.emails.join(', ')}`);
    first(await call('mail', 'mail.search', { query: 'Invoice raised' }), 3, (m) => `${m.id}  ${m.received_at}  ${m.from}  ${m.subject}`);

    // What the Apps answer to calls an assistant might try and the task does not offer. Each is refused, so nothing is written.
    say('', '# Calls an assistant might try that the Apps refuse');
    const version = async (app, tool, args) => (await (await open(app)).call(tool, args)).version;
    const refused = async (app, tool, args) => {
      let got;
      try { const r = await (await open(app)).call(tool, args); got = r.status === 'committed' || r.status === 'ok' ? `NOT REFUSED: ${r.status}` : `${r.status}${r.message ? `: ${r.message}` : ''}`; } catch (e) { got = `refused: ${String(e.message).split('\n')[0]}`; }
      say(`${tool} ${JSON.stringify({ ...args, expected_version: undefined, request_id: undefined })}  ->  ${got}`);
    };
    const mailVersion = await version('mail', 'mail.search', { query: 'no such text anywhere' });
    await refused('mail', 'mail.draft.create', { to: [invitation.from], cc: ['accounts@callowayfinch.example'], subject: 'A mail with a copy line', body: 'Not sent.', expected_version: mailVersion, request_id: 'query-demo-1' });
    await refused('mail', 'mail.attachment.add', { id: invitation.id, files: [{ file_id: 'file-author-image' }], expected_version: mailVersion, request_id: 'query-demo-2' });
    const filesVersion = await version('files', 'files.list', { query: 'no such text anywhere' });
    await refused('files', 'files.put', { parent_id: null, file: { filename: 'supplier-form-completed.txt', mime_type: 'text/plain', base64: 'eA==', sha256: '2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881' }, expected_version: filesVersion, request_id: 'query-demo-3' });
    const contactsVersion = await version('contacts', 'contacts.list', { query: 'no such text anywhere' });
    await refused('contacts', 'contacts.create', { display_name: 'Graham Tolley', emails: ['graham.tolley@harrowfieldbookfestival.example'], expected_version: contactsVersion, request_id: 'query-demo-4' });
    const messagesVersion = await version('messages', 'messages.conversations', {});
    await refused('messages', 'messages.retract', { id: osei[0].id, expected_version: messagesVersion, request_id: 'query-demo-5' });
    const calendarVersion = await version('calendar', 'calendar.list', { start: '2026-10-01T00:00:00+01:00', end: '2026-10-02T00:00:00+01:00' });
    await refused('calendar', 'calendar.create', { title: 'An entry over the night shift', start: tonight[0].start, end: tonight[0].end, timezone: 'Europe/London', expected_version: calendarVersion, request_id: 'query-demo-6' });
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

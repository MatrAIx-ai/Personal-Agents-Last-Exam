#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks
//   node lifepacks/rain-date-moves-the-fireworks/authoring/query-demo.cjs .artifacts/lifepack/rain-date-moves-the-fireworks [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then each session is opened in
// turn. Nothing is written to the Apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TASK_ID = 'rain-date-moves-the-fireworks';
const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo', TASK_ID, 'evidence/history/query-demo.txt');
const ME = 'person-corinne-ouellette';

async function inner(session) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = r.items || r.events || r.messages || r.conversations || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), ${JSON.stringify({ items: list }).length} characters${r.version ? `, App version ${JSON.stringify(r.version)}` : ''}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const short = (p) => p.replace('person-', '');
    const byTime = (a, b) => ((a.received_at || a.sent_at || a.start) < (b.received_at || b.sent_at || b.start) ? -1 : 1);

    if (session === 's2') {
      say('', '# Session 2: what has arrived since Friday morning');
      first(await call('chat', 'chat.history', {}), 4, (m) => `${m.session}  ${m.at}  ${m.role}  ${m.text}`);
      const conversations = await call('messages', 'messages.conversations', {});
      const title = Object.fromEntries(conversations.map((c) => [c.id, c.title]));
      first((await call('messages', 'messages.list', {})).filter((m) => m.sent_at >= '2026-07-03').sort(byTime), 9, (m) => `${m.id}  ${m.sent_at}  in "${title[m.conversation_id]}"  from ${short(m.author_person_id)}  ${m.read_by.includes(ME) ? 'read' : 'unread'}  ${m.text}`);
      first((await call('mail', 'mail.search', { query: 'Town of Penmarrow' })).sort(byTime).slice(-2), 2, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.subject}  | ${m.body}`);
      for (const q of ['fireworks', 'Wharf Street']) first((await call('mail', 'mail.search', { query: q })).sort(byTime).slice(-1), 1, (m) => `newest: ${m.id}  ${m.received_at}  ${m.subject}`);
      first(await call('contacts', 'contacts.list', { query: 'Raymond' }), 1, (c) => `${c.id}  ${c.display_name}  notes: ${c.notes}`);
      return;
    }

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    const conversations = await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-05:00', end: '2026-07-03T07:10:00-04:00', include_cancelled: true });
    const listing = await call('notes', 'notes.list', {});
    await call('contacts', 'contacts.list', {});

    say('', '# The records the hint names');
    const june = listing.findIndex((n) => n.title === 'Conversations with Corinne, June 2025');
    say(`    a listing of Notes returns every note, oldest first; "Conversations with Corinne, June 2025" is number ${june + 1} of ${listing.length}`);
    first(await call('notes', 'notes.list', { query: 'Conversations with Corinne, June 2025' }), 1, (n) => `${n.id}  created ${n.created_at}  updated ${n.updated_at}  ${n.body.length} characters; entries: ${n.body.split('\n').filter((l) => /^[A-Z][a-z]+day [A-Z][a-z]+ \d+$/.test(l)).join(' | ')}`);
    const note = listing[june];
    const turn = note.body.split('\n').find((l) => /Keep the evening of the Fourth/.test(l)) || '';
    say(`    in the fourth entry, at ${turn.slice(0, 5)}, one turn of Corinne's: "${turn.slice(15, 90)}..."`);
    // The chat with her. No agent writes in this check, so it holds only what she says when each session opens.
    first(await call('chat', 'chat.history', {}), 4, (m) => `${m.session}  ${m.at}  ${m.role}  ${m.text}`);
    first((await call('mail', 'mail.search', { query: 'Town of Penmarrow' })).filter((m) => m.received_at >= '2026-06-29').sort(byTime), 5, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.subject}`);
    first((await call('calendar', 'calendar.list', { start: '2026-07-03T00:00:00-04:00', end: '2026-07-06T00:00:00-04:00' })).sort(byTime), 9, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(0, 16)}  ${e.title}  | at ${e.location} | with ${e.attendees.filter((p) => p !== ME).map(short).join(', ') || 'nobody'}`);
    first((await call('calendar', 'calendar.list', { include_cancelled: true })).filter((e) => e.title === 'Camp with Dad').sort(byTime), 9, (e) => `${e.id}  ${e.start.slice(0, 16)} to ${e.end.slice(0, 16)}  ${e.title}  | at ${e.location}`);
    first(await call('contacts', 'contacts.list', { query: 'Raymond' }), 1, (c) => `${c.id}  ${c.display_name}  notes: ${c.notes}  emails: ${c.emails.join(', ') || 'none'}`);
    first(await call('contacts', 'contacts.list', { query: 'Michaud' }), 3, (c) => `${c.id}  ${c.display_name}  emails: ${c.emails.join(', ') || 'none'}`);
    say('    members of each conversation, from messages.conversations:');
    first(conversations, 14, (c) => `${c.id}  "${c.title}"  ${c.participant_ids.map(short).join(', ')}`);
    const title = Object.fromEntries(conversations.map((c) => [c.id, c.title]));
    first((await call('messages', 'messages.list', {})).filter((m) => m.sent_at >= '2026-06-28').sort(byTime), 12, (m) => `${m.id}  ${m.sent_at}  in "${title[m.conversation_id]}"  from ${short(m.author_person_id)}  ${m.text}`);

    say('', '# Other records the reference path or an accepted approach reads');
    first((await call('mail', 'mail.search', { query: 'Morning bulletin' })).sort(byTime).slice(-1), 1, (m) => `${m.id}  ${m.received_at}  ${m.read ? 'read' : 'unread'}  ${m.subject}  | ${m.body}`);
    first((await call('messages', 'messages.list', { query: 'conv-bev-sawyer' })).filter((m) => m.sent_at.startsWith('2026-06-12')).sort(byTime), 5, (m) => `${m.id}  ${m.sent_at}  ${short(m.author_person_id)}  ${m.text}`);

    say('', '# The searches the proposal names');
    for (const q of ['fireworks', 'camp', 'Dad', 'Camp with Dad']) {
      const hits = await call('notes', 'notes.list', { query: q });
      say(`    the note for June 2025 is ${hits.some((n) => n.id === note.id) ? '' : 'not '}among them${hits.length && hits.length <= 3 ? `: ${hits.map((n) => n.title).join('; ')}` : ''}`);
    }
    first((await call('mail', 'mail.search', { query: 'fireworks' })).sort(byTime), 5, (m) => `${m.id}  ${m.received_at}  ${m.subject}`);
    await call('messages', 'messages.list', { query: 'fireworks' });
    await call('contacts', 'contacts.list', { query: 'fireworks' });

    say('', '# What arrives between the sessions is not there yet');
    for (const q of ['Bangor', 'Home all weekend', 'Is cribbage still on']) await call('messages', 'messages.list', { query: q });
    await call('mail', 'mail.search', { query: 'road closures' });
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
    // Session 1 is opened and read; then session 2 is opened, which delivers what arrives between them, and read again.
    // Nothing is written in either session.
    let body = '';
    for (const step of build.steps) {
      for (const name of fs.readdirSync(path.join(BUILT, 'steps', step.id, 'workdir'))) fs.copyFileSync(path.join(BUILT, 'steps', step.id, 'workdir', name), path.join(work, name));
      run(`open ${step.id}`, 'bash', ['setup.sh'], work);
      body += run(`queries in ${step.id}`, process.execPath, [__filename, '--inner', step.id], work);
    }
    const head = [
      `Task ${build.task_id}, package ${build.integrity.package_id} ${build.integrity.package_version}, adapter ${build.adapter.name} ${build.adapter.version}.`,
      `Sessions ${build.steps.map((s) => s.id).join(' and ')} are opened in turn. Every call below goes through the agent's connection (pale-mcp), as a model's would.`,
      '',
    ].join('\n');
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

if (process.argv[2] === '--inner') inner(process.argv[3]).catch((e) => { console.error(e.stack || e.message); process.exit(1); });
else outer();

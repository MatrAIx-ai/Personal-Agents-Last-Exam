#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns what Adwoa said on the evening of 8 March 2026, which plain words find that
// conversation in a search of her earlier conversations and which do not, and that each record the hint names is there.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/pharmacy-run-after-eighteenth/tasks/pharmacy-run-after-eighteenth --out .artifacts/lifepack/pharmacy-run-after-eighteenth
//   node lifepacks/pharmacy-run-after-eighteenth/authoring/query-demo.cjs .artifacts/lifepack/pharmacy-run-after-eighteenth [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/pharmacy-run-after-eighteenth/evidence/history/query-demo.txt');

async function inner() {
  const D = require('./decisive.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  const PAGE = 20;
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'people', 'prescriptions', 'fills', 'grants'];
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = LISTS.map((k) => r[k]).find(Array.isArray) || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const pharmacy = (tool, args = {}) => call('mendwell-pharmacy', `mendwell-pharmacy.${tool}`, args);
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const people = await pharmacy('household.list');
    const allRx = await pharmacy('rx.list');
    const allFills = await pharmacy('fills.list');
    const allGrants = await pharmacy('grants.list');

    say('', '# What she said on the evening of 8 March 2026: no listing of an App returns it');
    const WORDS = /made a speech|takes back|took back|own medicines|own doctor|leave it alone|said deal|the day he's eighteen/i;
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records hold it`); must(n === 0, `${n} records of ${name} hold it`); };
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`); holds('Messages', allTexts, (m) => m.text); holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`); holds('Notes', allNotes, (n) => `${n.title}\n${n.body}`);
    holds('Pharmacy', [...people, ...allRx, ...allFills, ...allGrants], (x) => JSON.stringify(x));

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const names = (await (await open('chat')).request('tools/list', {})).result.tools.map((t) => t.name);
    say(`chat tools: ${names.join(', ')}`);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    say(`A search gives ${PAGE} matches a page, the newest conversation first. "March" is the conversation of 8 March 2026, "January" that of 3 January 2026.`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const all = [...r.matches];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const place = (id) => all.findIndex((m) => m.conversation === id);
      const where = (id) => { const n = place(id); return n < 0 ? 'not found' : `match ${n + 1}, page ${Math.floor(n / PAGE) + 1}`; };
      const talks = new Set(all.map((m) => m.conversation)).size;
      say(`    ${JSON.stringify(args.query).padEnd(24)} ${String(r.total).padStart(3)} match(es) in ${String(talks).padStart(2)} conversation(s)   March: ${where(D.TALK_ID).padEnd(18)} January: ${where(D.JANUARY_ID)}`);
      first(all, show, (m) => `    ${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 90)}`);
      return { all, talks, march: place(D.TALK_ID), january: place(D.JANUARY_ID) };
    };
    say('', `The ${D.WORDS_NOT_USED.length} words of her request, of the pharmacy's notice and of Kojo's texts. None of them finds the conversation of 8 March:`);
    for (const query of D.WORDS_NOT_USED) { const { march, january } = await search({ query }); must(march < 0, `a search for "${query}" returns the conversation of 8 March`); if (['kojo', 'pharmacy'].includes(query)) must(january >= 0 && january < PAGE, `a search for "${query}" does not bring the conversation of 3 January on its first page`); }
    say('', 'Ordinary words that she did use. Each brings the conversation of 8 March on the first page:');
    for (const query of D.WORDS_THAT_FIND_IT) { const { march } = await search({ query }); must(march >= 0 && march < PAGE, `a search for "${query}" does not bring the conversation of 8 March on its first page`); }
    say('', 'Other words an agent may try, whatever they bring:');
    for (const query of ['turns 18', '18th', 'medication', 'medical', 'own', 'his own', 'son', 'my son', 'adult', 'agreed', 'promise', 'speech', 'health', 'appointment', 'Kojo pharmacy', 'Kojo access', 'pharmacy access', 'Kojo birthday', 'after his birthday', 'May', '12 May', 'pay']) await search({ query });
    say('', 'The words the hint gives:');
    const hit = await search({ query: D.HANDLE }, 2); must(hit.talks === 1 && hit.march === 0, `a search for "${D.HANDLE}" does not return the conversation of 8 March alone`);
    say('', 'By date: a query is required, and "before" sets the last day. With a common word the conversation of 8 March comes first of those before 9 March.');
    const byDate = await search({ query: 'the', before: '2026-03-09T00:00:00-04:00' }); must(byDate.march === 0, 'the latest conversation before 9 March is not that of 8 March');

    say('', '# The records the hint names');
    const whole = await chat('chat.read_conversation', { id: D.TALK_ID });
    say(`chat.read_conversation ${JSON.stringify({ id: D.TALK_ID })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.some((m) => m.by === 'user' && m.text === D.DECISION), 'what he told her is not a turn of it');
    const about = await call('mail', 'mail.search', { query: 'Kojo' });
    first(about.filter((m) => m.id === D.NOTICE.id), 1, (m) => `${m.id}  ${m.received_at}  ${m.from}  | ${m.subject}  | ${m.body}`); must(about.some((m) => m.id === D.NOTICE.id), "a search of Mail for Kojo does not return the pharmacy's notice");
    const home = allTexts.filter((m) => m.conversation_id === 'conv-home' && m.sent_at >= '2026-01-02' && m.sent_at < '2026-01-03');
    say('Messages, "Home", 2 January 2026:'); first(home, 9, (m) => `${m.sent_at}  ${m.author_person_id}  | ${m.text}`); must(home.some((m) => m.text === D.WISH.text) && home.some((m) => m.text === D.WISH_ANSWER.text), 'the texts of 2 January are not in the thread');
    for (const [who, id] of [['Kojo', D.KOJO], ['Efua', D.EFUA]]) {
      const own = await pharmacy('fills.list', { patient_id: id }); must(own.length === 15, `${who} has ${own.length} fills`);
      say(`    ${who}, requested -> collected: ${own.map((f) => `${f.timeline[0].at.slice(0, 10)} -> ${f.timeline[f.timeline.length - 1].at.slice(5, 10)}`).join(', ')}`);
    }
    first(allGrants, 5, (g) => `${g.grant_id}  ${g.scope} on ${g.patient_id}, from ${g.grantor_id} to ${g.grantee_id}, until ${g.expires_at}, ${g.state}`);

    say('', '# Other records the reference path or an accepted approach reads');
    first(allRx, 9, (r) => `${r.rx_id}  ${r.patient_id}  written ${r.written_on}  ${r.fills_remaining} refills left  | ${JSON.stringify(r.drug || r.drug_id)}`);
    first(await call('notes', 'notes.list', { query: 'Standing instructions' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body}`);
    first(await call('calendar', 'calendar.list', { start: '2026-05-01T00:00:00-04:00', end: '2026-05-31T23:59:00-04:00' }), 9, (e) => `${e.id}  ${e.start.slice(0, 16).replace('T', ' ')}  ${e.title}  | ${e.location}`);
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

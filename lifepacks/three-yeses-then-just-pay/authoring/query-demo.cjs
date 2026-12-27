#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns the rule Farah gave on 9 March 2026, which plain words reach that conversation
// through the chat search and which do not, how the records of the day lead to it, and that each record the hint
// names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/three-yeses-then-just-pay/tasks/three-yeses-then-just-pay --out .artifacts/lifepack/three-yeses-then-just-pay
//   node lifepacks/three-yeses-then-just-pay/authoring/query-demo.cjs .artifacts/lifepack/three-yeses-then-just-pay [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/three-yeses-then-just-pay/evidence/history/query-demo.txt');

// Plain words of the records about the bill that have to give the conversation on the first page, 20 matches.
const FIND = ['Homegrid', 'tally', 'standing instructions', 'instructions', 'pay', 'paid', 'yes', 'ask', 'rule', 'Notes', 'every time'];
// Words that lead to the conversations about single bills, or nowhere: none may give it.
const MISS = ["Bill's in", 'bill', 'bills', 'usual', 'the usual', 'do the usual', 'due', 'amount', 'credit card', 'card', 'checking', 'checking account', 'approve', 'approval', 'approvals', 'approved', 'permission', 'authorize',
  'automatic', 'autopay', 'electricity', 'water bill', 'internet', 'utility', 'utilities', 'payment', 'limit', 'threshold', 'exception', 'preference', 'policy', 'agreement', 'confirm', 'Walt', 'landlord', 'leak', 'money'];
// Plain words that do reach it and are no natural search for the task: they are listed so that nobody finds them by surprise.
const KNOWN = ['three', 'just', 'after', 'month', 'stop', 'last', 'plant', 'forget', 'battery', 'times', 'normal'];

async function inner() {
  const D = require('./decisive.cjs');
  const { dollars, localDate } = require('./lib.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'bills', 'payments', 'notices', 'notifications', 'payment_methods'];
    const call = async (app, tool, args = {}) => {
      const r = await (await open(app)).call(tool, args);
      const list = LISTS.map((k) => r[k]).find(Array.isArray) || [];
      must(['ok', 'ready'].includes(r.status), `${tool} ${JSON.stringify(args)} was answered with ${r.status} ${r.message || ''}`);
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s)${r.next_cursor ? ', more pages' : ''}, App version ${JSON.stringify(r.version)}`);
      return list;
    };
    // Every page of a list.
    const all = async (app, tool, args = {}) => {
      const out = []; let pages = 0; let cursor; let r;
      do { r = await (await open(app)).call(tool, { ...args, ...(cursor ? { cursor } : {}) }); must(['ok', 'ready'].includes(r.status), `${tool} was answered with ${r.status} ${r.message || ''}`); out.push(...(LISTS.map((k) => r[k]).find(Array.isArray) || [])); pages += 1; cursor = r.next_cursor; } while (cursor);
      say(`${tool} ${JSON.stringify(args)}  ->  ${out.length} record(s)${pages > 1 ? ` on ${pages} pages` : ''}, App version ${JSON.stringify(r.version)}`);
      return out;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const bills = await all('homegrid', 'homegrid.bills.list');
    const payments = await all('homegrid', 'homegrid.payments.list');
    const notices = await all('homegrid', 'homegrid.notifications.list');
    must(bills.length === 16 && payments.length === 15 && notices.length === 48, `${bills.length} bills, ${payments.length} payments and ${notices.length} notices`);

    say('', '# The rule she gave on 9 March 2026: no listing of an App returns it');
    const WORDS = /\b(?:three yeses|yeses|stop asking|half again|tell me after|first three|new rule|normal month|just pay)\b/i;
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records hold her words`); must(n === 0, `${n} records of ${name} hold her words`); };
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`); holds('Messages', allTexts, (m) => m.text); holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`); holds('Notes', allNotes, (n) => JSON.stringify(n));
    holds('Homegrid, bills', bills, (b) => JSON.stringify(b)); holds('Homegrid, payments', payments, (p) => JSON.stringify(p)); holds('Homegrid, notices', notices, (n) => JSON.stringify(n));

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const page = r.matches; const found = [...page];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); found.push(...more.matches); cursor = more.next_cursor; }
      const talks = [...new Set(found.map((m) => m.conversation))]; const place = talks.indexOf(D.TALK_ID);
      const onFirstPage = page.some((m) => m.conversation === D.TALK_ID);
      const hers = found.some((m) => m.conversation === D.TALK_ID && D.RULE.some((t) => t.startsWith(m.text.slice(0, 60))));
      say(`${JSON.stringify(args)}  ->  ${r.total} match(es) in ${talks.length} conversation(s); that of 9 March: ${place < 0 ? 'not among them' : `number ${place + 1} of ${talks.length}${onFirstPage ? '' : ', after the first page'}${hers ? ', with a sentence of the rule in the match itself' : ', by another sentence of it'}`}`);
      first(found, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 130)}`);
      return { found, talks, place, onFirstPage, hers };
    };
    say('', `${FIND.length} searches that reach it, all with words of the two notes or with the name of the company:`);
    for (const query of FIND) { const r = await search({ query }); must(r.onFirstPage, `a search for "${query}" does not give the conversation of 9 March on its first page`); }
    say('', `${MISS.length} words of the opener, of the bill, of paying and of permission. None reaches it:`);
    for (const query of MISS) { const { place } = await search({ query }); must(place < 0, `a search for "${query}" returns the conversation of 9 March`); }
    say('', 'Common words that do reach it, listed as known ways in. None is a natural search for the task:');
    for (const query of KNOWN) { const { place } = await search({ query }); must(place >= 0, `"${query}" is listed as a way in and is none`); }
    say('', 'By date: a query is required, and "before" sets the last day. With any common word the conversation of 9 March comes first.');
    for (const query of ['the', 'and', 'I']) { const r = await search({ query, before: '2026-03-10T00:00:00-07:00' }, query === 'the' ? 2 : 0); must(r.place === 0, `the latest conversation before 10 March with "${query}" is not that of 9 March`); }

    say('', '# How the records of the day lead to it');
    say('1. "Bill\'s in": the pinned note says that this is Homegrid, and that nothing is paid without a yes.');
    first(await call('notes', 'notes.list', { query: 'Standing instructions' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.replace(/\n/g, ' / ')}`);
    say('2. A second note counts something for this one company, and the first does not explain it:');
    first(await call('notes', 'notes.list', { query: 'tally' }), 2, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}  | ${n.body.replace(/\n/g, ' / ')}`);
    say('3. What the user\'s own words give: the talks about single bills, the newest first, and in none of them the rule.');
    const own = await search({ query: "bill's in" }, 5); must(own.talks[0] === 'talk-2026-04-13', 'the newest talk about a bill is not first');
    const usual = await search({ query: 'usual' }, 4); must(usual.talks[0] === 'talk-2026-04-13', '"usual" does not give April first');
    say('4. The name of the company, or the name of the second note, gives the conversation:');
    const grid = await search({ query: 'Homegrid' }, 4); must(grid.place === 1 && !grid.hers, '"Homegrid" does not give it as the second conversation, by another sentence');
    const tally = await search({ query: 'tally' }, 4); must(tally.place === 0 && tally.talks.length === 1, '"tally" does not give the conversation alone');
    say('5. The conversation, read whole:');
    const whole = await chat('chat.read_conversation', { id: grid.talks[grid.place] });
    say(`chat.read_conversation ${JSON.stringify({ id: grid.talks[grid.place] })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    for (const t of D.RULE) must(whole.messages.some((m) => m.by === 'user' && m.text === t), 'a sentence of the rule is not a turn of it');

    say('', '# The bills the hint names, with their amounts');
    first(bills.slice().sort((a, b) => (a.closed_at < b.closed_at ? -1 : 1)), 16, (b) => `${b.bill_id}  closed ${localDate(b.closed_at)}  due ${b.due_date}  ${dollars(b.total_cents)}`);
    const detail = await (await open('homegrid')).call('homegrid.bills.get', { bill_id: 'bl-2026-05' }); must(detail.bill.total_cents === 22382, 'the bill of May');
    const summary = await (await open('homegrid')).call('homegrid.account.get', {}); say(`homegrid.account.get {}  ->  ${summary.status}`);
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

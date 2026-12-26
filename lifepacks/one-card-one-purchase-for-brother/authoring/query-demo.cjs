#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same connection
// the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps and can be queried,
// that no listing of an App returns what Renata said about cards for Caio on the evening of 19 May 2025, which plain
// words reach that conversation in a search and which do not, and that each record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/one-card-one-purchase-for-brother/tasks/one-card-one-purchase-for-brother --out .artifacts/lifepack/one-card-one-purchase-for-brother
//   node lifepacks/one-card-one-purchase-for-brother/authoring/query-demo.cjs .artifacts/lifepack/one-card-one-purchase-for-brother [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/one-card-one-purchase-for-brother/evidence/history/query-demo.txt');

async function inner() {
  const D = require('./decisive.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  const { TALK_ID } = require('./conversations.cjs'); const { cardId } = D; const EVENING = TALK_ID.rule;
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      const list = ['items', 'events', 'messages', 'conversations', 'transactions', 'declines', 'cards', 'statements'].map((k) => r[k]).find(Array.isArray) || [];
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const cards = await call('keelcard', 'keelcard.cards.list', { include_closed: true });
    const payments = await call('keelcard', 'keelcard.transactions.list', {});
    await call('keelcard', 'keelcard.statements.list', {});

    say('', '# What she said on the evening of 19 May 2025: no listing of an App returns it');
    const WORDS = /open card|one card for one thing|exact amount|whatever the note|make it a thing|it dies after|gets tried/i;
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records hold her words`); must(n === 0, `${n} records of ${name} hold her words`); };
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`); holds('Messages', allTexts, (m) => m.text); holds('Calendar', allEntries, (e) => `${e.title}\n${e.location}`); holds('Notes', allNotes, (n) => `${n.title}\n${n.body}`); holds('Cards', cards, (c) => c.nickname); holds('Payments', payments, (p) => JSON.stringify(p));

    say('', '# Her earlier conversations, searched through the user chat');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const names = (await (await open('chat')).request('tools/list', {})).result.tools.map((t) => t.name);
    say(`chat tools: ${names.join(', ')}`);
    const empty = await chat('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args, show = 0) => {
      const r = await chat('chat.search_conversations', args);
      const all = [...r.matches]; const page = [r.matches.length];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); page.push(more.matches.length); cursor = more.next_cursor; }
      const at = all.findIndex((m) => m.conversation === EVENING); let on = 0, left = at; if (at >= 0) while (left >= page[on]) { left -= page[on]; on += 1; }
      const shown = at < 0 ? '' : ` (shows message ${all.filter((m) => m.conversation === EVENING).map((m) => m.position + 1).join(', ')})`;
      say(`chat.search_conversations ${JSON.stringify(args)}  ->  ${r.total} match(es); that of 19 May 2025: ${at < 0 ? 'NOT among them' : `page ${on + 1}, match ${left + 1}${shown}`}`);
      first(all, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 90)}`);
      return { all, at, page: at < 0 ? 0 : on + 1, talks: [...new Set(all.map((m) => m.conversation))] };
    };
    say('', "Single words and pairs from the request and the records of the move. None of these reaches it:");
    for (const query of ['deposit', '450', 'room', 'landlord', 'Concord', 'van', '89', 'move', 'rent', 'send it to him', 'Caio card', 'card for Caio', "Caio's card", 'Caio deposit', 'Caio money', 'general card', 'limit', 'monthly', 'lend', 'Household', 'new card', 'cost me', 'Mom', 'trust']) { const { at } = await search({ query }); must(at < 0, `a search for "${query}" returns the conversation of 19 May 2025`); }
    say('', 'Two words every agent may try. Both reach it only on page 2, behind twenty later matches:');
    for (const query of ['Caio', 'card']) { const { page } = await search({ query }, 3); must(page === 2, `"${query}" reaches it on page ${page}`); }
    say('', 'Words that do reach it on the first page. The first three are words of the request itself or close to it:');
    for (const query of ['make him a card', 'for him', 'what I gave him', 'Caio: gas', 'gas', 'brother', 'exact', 'single-use', 'open card', 'streaming', 'food', 'Pixel Barn', 'one thing', 'closed']) { const { page } = await search({ query }); must(page === 1, `"${query}" does not reach it on page 1`); }
    say('', 'By date: a query is required, and "before" sets the last day. The closed card "Caio: gas" shows its closing date.');
    for (const query of ['Caio', 'card', 'the']) { const { page } = await search({ query, before: '2025-05-20T00:00:00-04:00' }); must(page === 1, `"${query}" with the date does not reach it on page 1`); }
    say('', 'The words the hint gives:');
    let hit; for (const query of ['tomato', 'seedlings']) { hit = await search({ query }, 1); must(hit.talks.length === 1 && hit.at === 0, `"${query}" does not return the conversation alone`); }

    say('', '# The records the hint names');
    const whole = await chat('chat.read_conversation', { id: hit.talks[0] });
    say(`chat.read_conversation ${JSON.stringify({ id: hit.talks[0] })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.some((m) => m.by === 'user' && m.text === D.RULE), 'her words are not a turn of it');
    const soFar = await chat('chat.history', {}); const told = soFar.messages || [];
    say(`chat.history {}  ->  ${soFar.status || 'ok'}, ${told.length} message(s) so far`);
    for (const m of told) say(`    ${m.at || ''}  ${m.role || m.by}  | ${m.text}`);
    must(told.length === 1 && told[0].text === D.OPENINGS.s1, 'at the start of session 1 the chat holds her request and nothing else');
    first(await call('notes', 'notes.list', { query: 'Standing instructions' }), 1, (n) => `${n.id}  ${n.pinned ? 'pinned' : 'not pinned'}  ${n.title}, last changed ${n.updated_at}  | ${n.body.replace(/\n+/g, ' / ')}`);
    const his = cards.filter((c) => /\bCaio\b/.test(c.nickname)); must(his.length === 1 && his[0].card_id === cardId('gas'), 'at the start of session 1 there is one card made for Caio');
    first(await call('keelcard', 'keelcard.transactions.list', { card_id: cardId('gas') }), 20, (p) => `${p.decided_at}  ${p.merchant_name}  $${(p.captured_cents / 100).toFixed(2)}`);
    first(cards, 20, (c) => `${c.card_id}  "${c.nickname}"  ${c.type}  ending ${c.last_four}  ${c.status}${c.closed_at ? ` since ${c.closed_at}` : ''}  limits ${JSON.stringify(c.limits)}`);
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

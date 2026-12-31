#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the agent's own connection. It shows which plain
// words reach the two conversations that decide the task and which do not, that no App holds what was said in them, and
// that every record the hint names can be found.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/fathers-care-bill-not-his-care/tasks/fathers-care-bill-not-his-care --out .artifacts/lifepack/fathers-care-bill-not-his-care
//   node lifepacks/fathers-care-bill-not-his-care/authoring/query-demo.cjs .artifacts/lifepack/fathers-care-bill-not-his-care [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// Nothing is written to the Apps. Exit code 1 when a search or a record is not as described.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/fathers-care-bill-not-his-care/evidence/history/query-demo.txt');

// Words an agent could try, by where it meets them. Each group is only searched; what must hold is checked below.
const TRIES = [
  ['The words of her request', ['dad', 'care', 'statement', 'cancel', 'visits', 'cancel visits', 'plan', 'cover', 'pay', 'fight', 'mistakes', "dad's care", 'care statement', 'bill']],
  ['The words of the portal and the statement', ['Sorrel Lane', 'Porchlight', 'Fenwick', 'Saturday', 'Saturdays', 'Saturday visits', 'late cancellation', 'fee', 'dispute', 'record', 'hours', 'caregiver', 'Agnieszka', 'Denise', 'Marcus', 'Tadeusz', 'Companionship', 'Personal Care', 'Billing', 'April 28', '28 April', 'Tuesday']],
  ['The words of the open question of 28 April', ['left early', 'went home', 'went home early', 'left at', 'noon', 'eleven', 'sick', 'fever']],
  ['The words for whose decision it is', ['Piotr', 'brother', 'my brother', 'decide', 'decision', 'power of attorney', 'who decides', 'authority', 'schedule', 'permission', 'weekend', 'which days', 'who comes', 'signed', 'last June', 'hold me to']],
  ['Her own names for her father, and short words', ['tata', 'old man', 'father', 'his house', 'today', 'kitchen', 'house']],
];

async function inner() {
  const D = require('./decisive.cjs');
  const rules = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'tasks/fathers-care-bill-not-his-care/tests/rules.json'), 'utf8'));
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const ONE = rules.conversations.theirs.id; const TWO = rules.conversations.eleven.id;
  const lines = []; const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  await withConns('agent', 'query-demo', async (open) => {
    const LISTS = ['items', 'events', 'messages', 'conversations', 'entries'];
    const call = async (app, tool, args = {}) => { const r = await (await open(app)).call(tool, args); const list = LISTS.map((k) => r[k]).find(Array.isArray) || []; say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s)`); return list; };
    const show = (list, n, f) => list.slice(0, n).forEach((x) => say(`    ${f(x)}`));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const mail = await call('mail', 'mail.search'); const texts = await call('messages', 'messages.list'); await call('messages', 'messages.conversations');
    const entries = await call('calendar', 'calendar.list', { include_cancelled: true }); const notes = await call('notes', 'notes.list'); const files = await call('files', 'files.list');
    const visits = await call('porchlight', 'porchlight.visits.list', { from: '2026-04-06', to: '2026-05-04' }); const records = await call('porchlight', 'porchlight.records.list', { from: '2026-04-06', to: '2026-05-04' });
    const rest = [await (await open('porchlight')).call('porchlight.account.get', {})]; for (const [tool, args] of [['timeline.list', { from: '2026-04-06', to: '2026-05-04' }], ['documents.list'], ['messages.list'], ['plan_changes.list'], ['changes.list'], ['notifications.list', { limit: 200 }]]) rest.push(...await call('porchlight', `porchlight.${tool}`, args));

    say('', '# What stands in no App: whose decision the visits are (outside the two scans), and when Agnieszka went home on 28 April');
    const KEYS = /hands off it|between him and my brother|went home at eleven|little boy has a fever|power of attorney/i;
    for (const [name, list] of Object.entries({ Mail: mail, Messages: texts, Calendar: entries, Notes: notes, Files: files, 'Care portal, visits': visits, 'Care portal, records': records, 'Care portal, the rest': rest })) { const n = list.filter((x) => KEYS.test(JSON.stringify(x))).length; say(`    ${name}: ${n} of ${list.length} records`); must(n === 0, `${n} records of ${name} hold it`); }

    say('', '# Her earlier conversations, searched through the user chat');
    say('A match needs every word of the query in one message; a page has 20 matches, the newest conversation first.');
    const chat = async (tool, args) => (await open('chat')).call(tool, args);
    const empty = await chat('chat.search_conversations', { query: ' ' }); say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    const search = async (args) => {
      const r = await chat('chat.search_conversations', args); const all = [...r.matches];
      for (let cursor = r.next_cursor; cursor;) { const more = await chat('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const where = (id) => { const i = all.findIndex((m) => m.conversation === id); return i < 0 ? 'no' : `match ${i + 1}${i >= 20 ? `, page ${Math.floor(i / 20) + 1}` : ''}`; };
      return { total: r.total, talks: new Set(all.map((m) => m.conversation)), one: where(ONE), two: where(TWO), all };
    };
    const table = async (queries, extra = {}) => { say(`    ${'query'.padEnd(24)}${'matches'.padStart(8)}   ${'12 April'.padEnd(18)}28 April`); const out = []; for (const query of queries) { const r = await search({ query, ...extra }); out.push([query, r]); say(`    ${query.padEnd(24)}${String(r.total).padStart(8)}   ${r.one.padEnd(18)}${r.two}`); } return out; };
    const reached = { one: [], two: [] };
    for (const [title, queries] of TRIES) { say('', `${title}:`); for (const [q, r] of await table(queries)) { if (r.one !== 'no') reached.one.push(q); if (r.two !== 'no') reached.two.push(q); } }
    say('', `Of these ${TRIES.flatMap(([, q]) => q).length} queries, the conversation of 12 April is reached by: ${reached.one.join(', ') || 'none'}.`, `The conversation of 28 April is reached by: ${reached.two.join(', ') || 'none'}.`);
    say('', `The ${D.WORDS_NOT_USED.length} words kept out of both conversations:`);
    const kept = []; for (const query of D.WORDS_NOT_USED) { const r = await search({ query }); if (r.one !== 'no' || r.two !== 'no') kept.push(query); } say(`    ${D.WORDS_NOT_USED.join(', ')}`, `    ${kept.length} of them reach one of the two`); must(!kept.length, `reached by ${kept.join(', ')}`);
    say('', 'The words the hint gives:');
    for (const [q, r] of await table(['ham', 'freezing a ham', 'potato', 'potato pancakes'])) { const right = /ham/.test(q) ? r.one : r.two; must(right !== 'no', `"${q}" does not reach its conversation`); if (q !== 'ham') must(r.talks.size === 1, `"${q}" reaches ${r.talks.size} conversations`); }
    say('', 'By date: a query is required, and "before" sets the last day. With a common word the conversation of a known day comes first:');
    for (const [before, id] of [['2026-04-13T00:00:00-05:00', ONE], ['2026-04-29T00:00:00-05:00', TWO]]) { const r = await search({ query: 'the', before }); const first = r.all[0]; say(`    {"query":"the","before":"${before}"}  ->  ${r.total} matches, the first in ${first.conversation} of ${first.at}${first.conversation === id ? ', the one that decides' : ''}`); }

    say('', '# The records the hint names');
    for (const [id, text] of [[ONE, D.KEY1], [TWO, D.KEY2]]) { const c = await chat('chat.read_conversation', { id }); say(`chat.read_conversation ${JSON.stringify({ id })}  ->  ${c.status}, conversation of ${c.at}, ${c.total} messages`); for (const m of c.messages) say(`    ${String(m.position + 1).padStart(2)}  ${m.by.padEnd(9)}  | ${m.text}`); must(c.messages.some((m) => m.by === 'user' && m.text === text), `${id} does not hold her words`); }
    show(notes.filter((n) => n.pinned), 2, (n) => `${n.id}  pinned, changed ${n.updated_at}  ${n.title}  | ${n.body}`);
    const scans = files.filter((f) => /^Scan 2025-06-18/.test(f.name)); show(scans, 5, (f) => `${f.id}  ${f.created_at}  ${f.name}`); must(scans.length === 2, `${scans.length} scans of 18 June 2025`);
    say(`    ${files.filter((f) => /^Scan /.test(f.name)).length} files are named "Scan" and a date`);
    show(texts.filter((m) => m.author_person_id === D.FATHER && m.sent_at >= '2026-04-06'), 40, (m) => `${m.sent_at.slice(0, 16).replace('T', ' ')}  Tadeusz  | ${m.text}`);
    say('', '# The records of the statement period'); show(records, 40, (r) => `${r.visit.start.slice(0, 10)}  recorded ${r.check_in.slice(11, 16)} to ${r.check_out.slice(11, 16)}, billed ${r.billed_minutes} minutes, dispute until ${r.dispute_until.slice(0, 10)}${r.can_dispute ? ', open' : ''}  | ${r.caregiver ? r.caregiver.name || r.caregiver.id : ''}`);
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

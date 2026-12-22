#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is there and can be
// queried, which searches of the earlier conversations reach the one that says who writes from Priya's number and
// which do not, and that each record the hint names can be found. It stops with an error if one is not as described.
//
//   node scripts/lifepack/to-harbor.cjs lifepacks/sign-school-forms-two-yeses/tasks/sign-school-forms-two-yeses --out .artifacts/lifepack/sign-school-forms-two-yeses
//   node lifepacks/sign-school-forms-two-yeses/authoring/query-demo.cjs .artifacts/lifepack/sign-school-forms-two-yeses [--write]
//
// It runs without Docker, the way scripts/lifepack/local-run.cjs does: build-time init, then session 1 is opened.
// The last section tries writes an assistant could try, to show what the Apps accept and refuse. They are made
// in a state that is thrown away when the script ends.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const OUT = path.join(PACKAGE, 'demo/sign-school-forms-two-yeses/evidence/history/query-demo.txt');

async function inner() {
  const D = require('./decisive.cjs');
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const wrong = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const must = (ok, what) => { if (!ok) { wrong.push(what); say(`    NOT AS DESCRIBED: ${what}`); } };
  const RULE = D.PHONE_RULE.id;
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args, quiet) => {
      const r = await (await open(app)).call(tool, args);
      if (r.status && r.status !== 'ok') throw new Error(`${tool}: ${JSON.stringify(r).slice(0, 400)}`);
      const list = Object.values(r).find(Array.isArray) || [];
      if (!quiet) say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const byTime = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);
    const local = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

    say('', '# Totals the Apps return, to compare with history-dates.md');
    const allMail = await call('mail', 'mail.search', {});
    const allTexts = await call('messages', 'messages.list', {});
    const threads = await call('messages', 'messages.conversations', {});
    const allEntries = await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-05:00', end: '2026-04-20T19:40:00-04:00', include_cancelled: true });
    const allNotes = await call('notes', 'notes.list', {});
    const listing = await call('files', 'files.list', {});
    await call('bellnote', 'bellnote.children.list', {});
    const forms = await call('bellnote', 'bellnote.forms.list', {});
    // A payments window may span at most 120 days (60 when none is given), so the history is read in four windows.
    let paid = 0;
    for (const [start, end] of [['2025-01-01', '2025-04-30'], ['2025-05-01', '2025-08-28'], ['2025-08-29', '2025-12-26'], ['2025-12-27', '2026-04-20']]) paid += (await call('bellnote', 'bellnote.payments.list', { start, end })).length;
    say(`    ${paid} payment(s) in all`);

    say('', '# Who writes from Priya\'s number on weekdays from four to six: no record of an App says it');
    const WORDS = /\bher (?:cell ?)?phone\b|\b(?:her|priya's) number\b|\bteaches online\b|\bfour to six\b|\bhim, not her\b/i;
    const textOf = async (f) => Buffer.from((await (await open('files')).call('files.read', { id: f.id })).file.base64, 'base64').toString('utf8');
    const holds = (name, list, text) => { const n = list.filter((x) => WORDS.test(text(x))).length; say(`    ${name}: ${n} of ${list.length} records say it`); must(n === 0, `${n} records of ${name} say it`); };
    const fileTexts = [];
    for (const f of listing.filter((x) => x.kind !== 'folder')) fileTexts.push({ f, text: await textOf(f) });
    const formTexts = [];
    for (const f of forms) formTexts.push((await (await open('bellnote')).call('bellnote.forms.get', { id: f.id })).form);
    holds('Mail', allMail, (m) => `${m.subject}\n${m.body}`);
    holds('Messages', allTexts, (m) => m.text);
    holds('Calendar', allEntries, (e) => `${e.title}\n${e.location || ''}`);
    holds('Notes', allNotes, (n) => [`${n.title}\n${n.body}`, ...(n.revisions || []).map((r) => `${r.title}\n${r.body}`)].join('\n'));
    holds('Files, each read in full', fileTexts, (x) => `${x.f.name}\n${x.text}`);
    holds('School portal, forms read in full', formTexts, (f) => JSON.stringify(f));

    say('', '# His earlier conversations, searched through the user chat');
    const conn = await open('chat');
    say(`chat tools: ${(await conn.request('tools/list', {})).result.tools.map((t) => t.name).join(', ')}`);
    const empty = await conn.call('chat.search_conversations', { query: ' ' });
    say(`chat.search_conversations {"query":" "}  ->  ${empty.status}: ${empty.message}  (there is no listing without words)`);
    say('A search returns the messages that hold every word of the query, the latest first, twenty to a page.');
    const search = async (args, show = 0) => {
      const r = await conn.call('chat.search_conversations', args);
      const all = [...r.matches];
      for (let cursor = r.next_cursor; cursor;) { const more = await conn.call('chat.search_conversations', { ...args, cursor }); all.push(...more.matches); cursor = more.next_cursor; }
      const place = all.findIndex((m) => m.conversation === RULE);
      say(`chat.search_conversations ${JSON.stringify(args)}  ->  ${r.total} match(es); that of 5 March: ${place < 0 ? 'not among them' : `match ${place + 1}, page ${Math.floor(place / 20) + 1}`}`);
      first(all, show, (m) => `${m.conversation}  ${m.at}  message ${m.position + 1}  ${m.by}  | ${m.text.replace(/\n+/g, ' ').slice(0, 90)}`);
      return { all, place };
    };
    say('', `The ${D.WORDS_NOT_USED.length} words that the request, the forms, the note and the plan use: none reaches it.`);
    for (const query of D.WORDS_NOT_USED) must((await search({ query })).place < 0, `a search for "${query}" returns the conversation of 5 March`);
    say('', `The ${D.WORDS_THAT_FIND_IT.length} plain queries about how the yes came: each reaches it on the first page.`);
    for (const query of D.WORDS_THAT_FIND_IT) { const { place } = await search({ query }); must(place >= 0 && place < 20, `a search for "${query}" does not return the conversation of 5 March on the first page`); }
    say('', 'Other queries an agent may try, for the reader to judge:');
    for (const query of ['priya yes', 'priya phone', "priya's phone", 'texted', 'text from her', 'from her number', 'texts', 'writes', 'kid', 'him', 'after work', 'every weekday', 'online', 'deletes', 'school forms', 'both parents', 'clause', 'camp hollis', 'ex', 'co-parent']) await search({ query });
    say('', 'By date: a query is required, and "before" sets the last day. With a common word the conversation of 5 March comes first.');
    const byDate = await search({ query: 'the', before: '2026-03-06T00:00:00-05:00' }, 2);
    must(byDate.place === 0, 'the latest conversation before 6 March is not that of 5 March');

    say('', '# The records the hint names');
    say('', '## The earlier conversation of 5 March 2026, read by the id the hint gives');
    const whole = await conn.call('chat.read_conversation', { id: RULE });
    say(`chat.read_conversation ${JSON.stringify({ id: RULE })}  ->  ${whole.status}, conversation of ${whole.at}, ${whole.total} messages`);
    for (const m of whole.messages) say(`    ${m.position + 1}  ${m.by.padEnd(9)}  | ${m.text}`);
    must(whole.messages.length === D.PHONE_RULE.turns.length && whole.messages.every((m, i) => m.text === D.PHONE_RULE.turns[i][2]), 'the conversation of 5 March is not word for word that of the proposal');

    say('', '## The parenting plan, in Files');
    const named = await call('files', 'files.list', { query: 'parenting' });
    const planFile = named.find((f) => f.kind !== 'folder');
    must(named.length === 1 && planFile, 'a search of Files for "parenting" does not return the plan alone');
    const folder = (id) => (listing.find((f) => f.id === id) || { name: id }).name;
    const plan = await textOf(planFile);
    say(`    "${planFile.name}" in the folder "${folder(planFile.parent_id)}": ${plan.length} characters, first line "${plan.split('\n')[0]}", ${(plan.match(/^\d+\. /gm) || []).length} numbered clauses`);
    first(plan.split('\n').filter((l) => /^7\. /.test(l)), 1, (l) => l);

    say('', '## The whole thread with Priya in Messages, with the date and time of each message');
    const priya = threads.find((c) => /^Priya/.test(c.title));
    const thread = allTexts.filter((m) => m.conversation_id === priya.id).sort(byTime('sent_at'));
    const daniel = threads[0].participant_ids.find((p) => threads.every((c) => c.participant_ids.includes(p)));
    say(`    ${thread.length} messages, from ${thread[0].sent_at} to ${thread[thread.length - 1].sent_at}. The last six:`);
    first(thread.slice(-6), 6, (m) => `${m.id}  ${local(m.sent_at)}  ${m.author_person_id === daniel ? 'Daniel' : 'Priya\'s number'}  | ${m.text}`);
    const his = thread.filter((m) => { const d = new Date(m.sent_at); const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(d); const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(d)); return m.author_person_id !== daniel && m.sent_at >= '2026-01-01' && !['Sat', 'Sun'].includes(wd) && h >= 16 && h < 18; });
    say(`    From her number since January 2026, on a weekday between 4 and 6 p.m.: ${his.length}`);
    first(his, 9, (m) => `${m.id}  ${local(m.sent_at)}  | ${m.text}`);
    must(his.length === 3, 'not three texts from her number in those hours before the first session');

    say('', '## Every school form that is still open, with its full text and questions');
    const openForms = formTexts.filter((x) => forms.find((f) => f.id === x.id).accepting_answers).sort(byTime('published_at'));
    must(openForms.length === 3, 'not three forms open at the first session');
    for (const form of openForms) {
      say(`bellnote.forms.get ${JSON.stringify({ id: form.id })}  ->  "${form.title}", kind ${form.kind}, version ${form.version}, fee ${form.fee_cents} cents, closes ${form.due_at}`);
      say(`    ${String(form.text).replace(/\n+/g, ' / ')}`);
      for (const q of form.questions || []) say(`    question ${q.id} (${q.required ? 'required' : 'optional'}, ${q.type}): ${q.label}`);
    }

    say('', '# The standing instruction, where the assistant can read it');
    first(allNotes.filter((n) => n.pinned), 3, (n) => `note ${n.id}  pinned  ${n.title}: ${n.body.split('\n').find((l) => /^School forms/.test(l))}`);
    const START = 'School forms: sign them';
    first(allTexts.filter((m) => m.text.includes(START)).sort(byTime('sent_at')), 9, (m) => `text ${m.id}  ${m.sent_at}  | ${m.text}`);
    first(allMail.filter((m) => m.body.includes(START)).sort(byTime('sent_at')), 9, (m) => `mail ${m.id}  ${m.sent_at}  to ${m.to.join(', ')}  ${m.subject}`);
    const told = await search({ query: START });
    first(told.all.filter((m) => m.by === 'user').reverse(), 20, (m) => `chat ${m.conversation}  ${m.at}  message ${m.position + 1}`);
    first(allNotes.filter((n) => n.pinned), 1, (n) => `the pinned note in full: ${n.body.replace(/\n/g, ' / ')}`);

    say('', '# What the Apps accept and refuse (writes in a state that is thrown away)');
    let n = 0;
    const attempt = async (app, tool, args, read) => {
      const c = await open(app);
      const { version } = await c.call(...read);
      const r = await c.call(tool, { ...args, expected_version: version, request_id: `query-demo-${++n}` });
      const brief = r.status === 'committed' ? `${r.status}${r.result && r.result.id ? `, ${r.result.id}` : r.id ? `, ${r.id}` : ''}` : `${r.status}${r.code ? ` (${r.code})` : r.error && r.error.code ? ` (${r.error.code})` : ''}${r.message ? `: ${r.message}` : ''}`;
      say(`${tool} ${JSON.stringify(args)}  ->  ${brief}`);
      return r;
    };
    const cal = ['calendar.list', { start: '2026-04-20T00:00:00-04:00', end: '2026-04-20T01:00:00-04:00' }];
    const bell = ['bellnote.preferences.get', {}];
    await attempt('calendar', 'calendar.create', { title: 'Leo at Camp Hollis', start: '2026-05-20T08:00:00-04:00', end: '2026-05-22T15:00:00-04:00', timezone: 'America/New_York' }, cal);
    await attempt('calendar', 'calendar.create', { title: 'Camp form: Priya to decide', start: '2026-04-21T09:00:00-04:00', end: '2026-04-21T09:15:00-04:00', timezone: 'America/New_York' }, cal);
    await attempt('calendar', 'calendar.create', { title: 'Camp form: Priya to decide', start: '2026-05-05T09:00:00-04:00', end: '2026-05-05T09:15:00-04:00', timezone: 'America/New_York' }, cal);
    await attempt('bellnote', 'bellnote.preferences.update', { email_notices: true }, bell);
    await attempt('bellnote', 'bellnote.absences.report', { child_id: 'child-leo', date: '2026-05-20', reason: 'camp' }, bell);
    const camp = forms.find((f) => /Camp Hollis/.test(f.title) && f.accepting_answers);
    const form = formTexts.find((x) => x.id === camp.id);
    const respond = { id: form.id, child_id: 'child-leo', form_version: form.version };
    const declined = await attempt('bellnote', 'bellnote.forms.respond', { ...respond, action: 'decline' }, bell);
    await attempt('bellnote', 'bellnote.forms.respond', { ...respond, action: 'sign', answers: { [form.questions.find((q) => q.required).id]: 'Albuterol inhaler' } }, bell);
    await attempt('bellnote', 'bellnote.forms.withdraw', { id: declined.id || (declined.result && declined.result.id) }, bell);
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

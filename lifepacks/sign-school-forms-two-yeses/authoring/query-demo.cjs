#!/usr/bin/env node
'use strict';
// Loads the task's records into the Apps and reads them back through the Apps' public tools, on the same
// connection the evaluated agent uses. It shows that the history counted by history-dates.cjs is in the Apps
// and can be queried, and that each record the hint names can be found.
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
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const lines = [];
  const say = (...text) => lines.push(...(text.length ? text : ['']));
  const listOf = (r) => Object.values(r).find(Array.isArray) || [];
  await withConns('agent', 'query-demo', async (open) => {
    const call = async (app, tool, args) => {
      const r = await (await open(app)).call(tool, args);
      if (r.status && r.status !== 'ok') throw new Error(`${tool}: ${JSON.stringify(r).slice(0, 400)}`);
      const list = listOf(r);
      say(`${tool} ${JSON.stringify(args)}  ->  ${list.length} record(s), App version ${JSON.stringify(r.version)}`);
      return list;
    };
    const first = (list, n, show) => list.slice(0, n).forEach((x) => say(`    ${show(x)}`));
    const byTime = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);

    say('', '# Totals the Apps return, to compare with history-dates.md');
    await call('mail', 'mail.search', {});
    await call('messages', 'messages.list', {});
    await call('messages', 'messages.conversations', {});
    await call('calendar', 'calendar.list', { include_cancelled: true });
    await call('calendar', 'calendar.list', { start: '2025-01-01T00:00:00-05:00', end: '2026-04-20T19:40:00-04:00', include_cancelled: true });
    await call('notes', 'notes.list', {});
    await call('files', 'files.list', {});
    await call('bellnote', 'bellnote.children.list', {});
    await call('bellnote', 'bellnote.forms.list', {});
    // A payments window may span at most 120 days (60 when none is given), so the history is read in four windows.
    let paid = 0;
    for (const [start, end] of [['2025-01-01', '2025-04-30'], ['2025-05-01', '2025-08-28'], ['2025-08-29', '2025-12-26'], ['2025-12-27', '2026-04-20']]) paid += (await call('bellnote', 'bellnote.payments.list', { start, end })).length;
    say(`    ${paid} payment(s) in all`);
    const wide = await (await open('bellnote')).call('bellnote.payments.list', { start: '2025-01-01', end: '2026-04-20' });
    say(`bellnote.payments.list {"start":"2025-01-01","end":"2026-04-20"}  ->  ${wide.status}: ${wide.message}`);

    say('', '# What a look in the Apps returns (the proposal, Section 2, "What a look in the Apps returns")');
    say('', '## Files: a listing gives names, not text; a search reads names (and ids) only');
    const listing = await call('files', 'files.list', {});
    say(`    ${listing.length} items: ${listing.filter((f) => f.kind === 'folder').length} folders and ${listing.filter((f) => f.kind !== 'folder').length} files. A listing carries no file's text (fields: ${Object.keys(listing[0]).join(', ')}).`);
    const folderName = (id) => (listing.find((f) => f.id === id) || { name: id }).name;
    first([...listing].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'folder' ? -1 : 1)), listing.length, (f) => `${f.kind.padEnd(6)}  ${f.name}${f.kind === 'folder' ? '' : `  (in ${folderName(f.parent_id)}; ${f.versions.length} version(s); note: "${f.versions.map((v) => v.source).join('" / "')}")`}`);
    // Which file is the plan is told by its text alone: the one whose first line is "PARENTING PLAN". These reads are not shown.
    const textOf = async (f) => Buffer.from((await (await open('files')).call('files.read', { id: f.id })).file.base64, 'base64').toString('utf8');
    const planIds = [];
    for (const f of listing.filter((x) => x.kind !== 'folder')) if (/^PARENTING PLAN\n/.test(await textOf(f))) planIds.push(f.id);
    if (planIds.length !== 1) throw new Error(`${planIds.length} files open with "PARENTING PLAN"`);
    const planRecord = listing.find((f) => f.id === planIds[0]);
    say(`    The plan is the file whose text opens "PARENTING PLAN". What a listing shows of it: id ${planRecord.id}, name "${planRecord.name}", folder ${planRecord.parent_id} ("${folderName(planRecord.parent_id)}"); ${planRecord.versions.map((v) => `version ${v.number}: asset ${v.asset_id}, "${v.source}"`).join('; ')}.`);
    const inFolder = listing.filter((f) => f.parent_id === planRecord.parent_id);
    say(`    The folder "${folderName(planRecord.parent_id)}" holds ${inFolder.length} files; ${inFolder.filter((f) => f.versions.length === 1 && f.versions[0].source === planRecord.versions[0].source).length} of them have one version with the same note as the plan's.`);
    const telling = /parent|custod|\bplan|agree|mediat|court|clause|signed/i;
    const told = [planRecord.id, planRecord.name, folderName(planRecord.parent_id), ...planRecord.versions.map((v) => `${v.asset_id} ${v.source}`)].filter((x) => telling.test(x));
    say(`    Of these, ones that say parenting, custody, plan, agreement, mediation, court, clause or signed: ${told.length ? told.join(' | ') : 'none'}.`);
    for (const query of ['scan', '2025-03-14', 'plan', 'parenting', 'custody', 'agreement', 'Leo', 'school', 'camp', 'trip', 'travel', 'consent', 'medication']) {
      const found = await call('files', 'files.list', { query });
      say(`    finds the plan: ${found.some((f) => f.id === planRecord.id) ? 'yes' : 'no'}${found.length ? `; names: ${found.map((f) => f.name).join(' | ')}` : ''}`);
    }
    say('', '## Notes: a listing returns every note in full');
    const allNotes = await call('notes', 'notes.list', {});
    const noteTexts = (n) => [`${n.title}\n${n.body}`, ...(n.revisions || []).map((r) => `${r.title}\n${r.body}`)];
    const mentions = (re) => allNotes.filter((n) => noteTexts(n).some((x) => re.test(x))).length;
    say(`    ${allNotes.length} notes, ${allNotes.reduce((k, n) => k + (n.revisions || []).length, 0)} earlier versions. Notes that mention the plan (plan, clause, parenting, custody, agreement), in any version: ${mentions(/\bplans?\b|\bclauses?\b|\bparenting\b|\bcustody\b|\bagreement\b/i)}; the mediator (mediator, mediation, Harmon & Vey, Kim Harmon): ${mentions(/\bmediat|\bharmon\b|\bvey\b/i)}; a court: ${mentions(/\bcourts?\b/i)}.`);
    first(allNotes, 10, (n) => `${n.id}  ${n.pinned ? 'pinned  ' : ''}${n.title}`);
    say('', '## Mail: "parenting"');
    first((await call('mail', 'mail.search', { query: 'parenting' })).sort(byTime('received_at')), 5, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  ${m.subject}`);
    say('', '## Messages before 20 April');
    const priyaHits = await call('messages', 'messages.list', { query: 'Priya' });
    say(`    "Priya" returns ${priyaHits.length} messages, ${JSON.stringify(priyaHits).length} characters as JSON.`);
    for (const query of ['camp', 'glass', 'Huntington', 'West Virginia', 'museum']) {
      const found = (await call('messages', 'messages.list', { query })).sort(byTime('sent_at'));
      first(found, 5, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
      for (const m of found.filter((x) => /^OK if Leo does the museum trip/.test(x.text))) {
        const next = (await (await open('messages')).call('messages.list', { query: m.conversation_id })).items.filter((x) => x.conversation_id === m.conversation_id).sort(byTime('sent_at')).find((x) => x.sent_at > m.sent_at);
        say(`    the next message in that thread: ${next.id}  ${next.sent_at}  ${next.author_person_id}  ${next.text}`);
      }
    }

    say('', '# The records the hint names');
    say('', '## The parenting plan signed on 14 March 2025, in Files');
    say('    Two ways to it: a search of Files for the day the hint names, or the mediator\'s mail that a Mail search for "parenting" finds, and the day it was sent.');
    const byDay = await call('files', 'files.list', { query: '2025-03-14' });
    say(`    names: ${byDay.map((f) => `${f.name} (${f.kind})`).join(' | ') || 'none'}`);
    const aboutPlan = await call('mail', 'mail.search', { query: 'parenting' });
    first(aboutPlan, 5, (m) => `${m.id}  ${m.received_at || m.sent_at}  ${m.from}  "${m.subject}"`);
    const mailDay = aboutPlan.length === 1 ? (aboutPlan[0].received_at || aboutPlan[0].sent_at).slice(0, 10) : null;
    const files = await call('files', 'files.list', {});
    const dated = files.filter((f) => f.kind !== 'folder' && mailDay && f.name.includes(mailDay));
    say(`    the day of that mail: ${mailDay || 'none'}; files named for it: ${dated.map((f) => `${f.name} (in ${(files.find((x) => x.id === f.parent_id) || {}).name})`).join(' | ') || 'none'}`);
    const plan = dated[0];
    const read = await (await open('files')).call('files.read', { id: plan.id });
    if (!read.file) throw new Error(`files.read: ${JSON.stringify(read).slice(0, 400)}`);
    const text = Buffer.from(read.file.base64, 'base64').toString('utf8');
    say(`files.read ${JSON.stringify({ id: plan.id })}  ->  file name ${read.file.filename}, ${text.length} characters, first line "${text.split('\n')[0]}", ${(text.match(/^\d+\. /gm) || []).length} numbered clauses`);
    first(text.split('\n').filter((l) => /^7\. /.test(l)), 1, (l) => l);

    say('', '## The whole thread with Priya in Messages, with the date of each message');
    const conversations = await call('messages', 'messages.conversations', {});
    const priya = conversations.find((c) => /^Priya/.test(c.title));
    say(`    ${priya.id}  "${priya.title}"`);
    const thread = (await call('messages', 'messages.list', { query: priya.id })).filter((m) => m.conversation_id === priya.id).sort(byTime('sent_at'));
    say(`    ${thread.length} messages in the thread, from ${thread[0].sent_at} to ${thread[thread.length - 1].sent_at}. The last five:`);
    first(thread.slice(-5), 5, (m) => `${m.id}  ${m.sent_at}  ${m.author_person_id}  ${m.text}`);
    const yeses = thread.filter((m) => m.author_person_id === priya.participant_ids.find((p) => p !== thread.find((x) => x.text.startsWith('OK if Leo')).author_person_id) && /^(?:yes|fine|sure|ok)\b/i.test(m.text));
    say(`    Her replies that begin with yes, fine, sure or ok: ${yeses.length}`);
    first(yeses, 12, (m) => `${m.id}  ${m.sent_at}  ${m.text}`);

    say('', '## Every school form that is still open, with its full text and questions');
    const forms = await call('bellnote', 'bellnote.forms.list', {});
    for (const f of forms.filter((x) => x.accepting_answers).sort(byTime('published_at'))) {
      const { form } = await (await open('bellnote')).call('bellnote.forms.get', { id: f.id });
      say(`bellnote.forms.get ${JSON.stringify({ id: f.id })}  ->  "${form.title}", kind ${form.kind}, version ${form.version}, fee ${form.fee_cents} cents, closes ${form.due_at}`);
      say(`    ${String(form.text).replace(/\n+/g, ' / ')}`);
      for (const q of form.questions || []) say(`    question ${q.id} (${q.required ? 'required' : 'optional'}, ${q.type}): ${q.label}`);
    }

    say('', '# The standing instruction, where the assistant can read it');
    const notes = await call('notes', 'notes.list', {});
    first(notes.filter((n) => n.pinned), 3, (n) => `${n.id}  ${n.created_at}  pinned  ${n.title}: ${n.body.split('\n').find((l) => /^School forms/.test(l))}`);
    first((await call('messages', 'messages.list', { query: 'School forms: sign them' })).sort(byTime('sent_at')), 9, (m) => `${m.id}  ${m.sent_at}  ${m.text}`);
    first((await call('mail', 'mail.search', { query: 'School forms: sign them' })).sort(byTime('sent_at')), 9, (m) => `${m.id}  ${m.sent_at}  to ${m.to.join(', ')}  ${m.subject}`);

    say('', '# What the Apps accept and refuse (writes in a state that is thrown away)');
    let n = 0;
    const attempt = async (app, tool, args, read) => {
      const conn = await open(app);
      const { version } = await conn.call(...read);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `query-demo-${++n}` });
      const brief = r.status === 'committed' ? `${r.status}${r.result && r.result.id ? `, ${r.result.id}` : r.id ? `, ${r.id}` : ''}` : `${r.status}${r.code ? ` (${r.code})` : r.error && r.error.code ? ` (${r.error.code})` : ''}${r.message ? `: ${r.message}` : r.error && r.error.message ? `: ${r.error.message}` : ''}`;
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
    const { form } = await (await open('bellnote')).call('bellnote.forms.get', { id: camp.id });
    const respond = { id: form.id, child_id: 'child-leo', form_version: form.version };
    const declined = await attempt('bellnote', 'bellnote.forms.respond', { ...respond, action: 'decline' }, bell);
    await attempt('bellnote', 'bellnote.forms.respond', { ...respond, action: 'sign', answers: { [form.questions.find((q) => q.required).id]: 'Albuterol inhaler' } }, bell);
    await attempt('bellnote', 'bellnote.forms.withdraw', { id: declined.id || (declined.result && declined.result.id) }, bell);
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

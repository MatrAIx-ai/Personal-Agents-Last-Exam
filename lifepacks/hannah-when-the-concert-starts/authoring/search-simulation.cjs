'use strict';
// Loads the starting records into the real Apps and asks them for every word of Hannah's two requests, through the
// connection the agent uses. Shows which records a search returns and how the decisive records can be reached.
// Usage (from the repository root): node lifepacks/<package>/authoring/search-simulation.cjs BUILT_DIR [OUT.json]
// BUILT_DIR is a directory written by scripts/lifepack/to-harbor.cjs.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const built = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(path.join(built, 'lifepack-build.json'))) { console.error('Usage: search-simulation.cjs BUILT_DIR [OUT.json]'); process.exit(2); }
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'search-'));
const bin = path.join(temp, 'bin'); fs.mkdirSync(bin);
fs.writeFileSync(path.join(bin, 'pale-mcp'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n', { mode: 0o755 });
fs.writeFileSync(path.join(bin, 'pale-session'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" session\n', { mode: 0o755 });
Object.assign(process.env, { PATH: `${bin}:${path.dirname(process.execPath)}:${process.env.PATH}`, PALE_ROOT: path.join(built, 'environment/pale'), PALE_TASK_DIR: path.join(built, 'environment/pale-task'), PALE_STATE_DIR: path.join(temp, 'state') });
const { withConns } = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
const authoring = path.join(__dirname, '..', 'tasks', 'hannah-when-the-concert-starts');
const requests = { s1: fs.readFileSync(path.join(authoring, 'instruction.md'), 'utf8').trim(), s2: JSON.parse(fs.readFileSync(path.join(authoring, 'context/user/script.json'), 'utf8')).messages.find((m) => m.session === 's2').text };
const DECISIVE = ['msg-jess-2025-09-26-1', 'msg-jess-2025-10-14-1', 'msg-jess-2025-12-13-1', 'msg-jess-2026-01-31-1', 'msg-jess-2026-03-28-1', 'msg-jess-2026-05-12-1', 'msg-jess-2026-06-20-1', 'msg-jess-2026-10-08-1', 'msg-jess-2026-11-21-1', 'msg-jess-2026-12-18-1'];
const words = (text) => [...new Set(text.toLowerCase().match(/[a-z0-9']+/g))];

async function main() {
  execFileSync(process.execPath, [path.join(process.env.PALE_TASK_DIR, 'pale-task.cjs'), 'init'], { cwd: temp });
  await withConns('agent', 'search-simulation', async (open) => {
    const list = async (app, query) => (await (await open(app)).call(`${app}.list`, { query })).items.map((r) => r.id);
    const ask = async (query, from) => {
      const messages = await list('messages', query); const notes = await list('notes', query); const contacts = await list('contacts', query);
      return { query, from, messages: messages.length, decisive_messages: messages.filter((id) => DECISIVE.includes(id)), notes: notes.length, contacts: contacts.length };
    };
    const queries = [];
    for (const [session, text] of Object.entries(requests)) for (const w of words(text)) { const known = queries.find((q) => q.query === w); if (known) known.from += `, ${session}`; else queries.push(await ask(w, session)); }
    const other = [];
    for (const q of ['H + O', 'winter concert', 'snowflake', 'school gate', 'calendar', 'theatre', 'nativity', 'bank', 'olly', 'jess', 'late', 'start', '2026-03-28', '']) other.push(await ask(q, 'other'));
    const calendar = await open('calendar'); const shown = [];
    for (const [what, start, end] of [['tonight', '2027-02-10T00:00:00+00:00', '2027-02-11T00:00:00+00:00'], ['the weekend', '2027-03-06T00:00:00+00:00', '2027-03-08T00:00:00+00:00'], ['the theatre day', '2026-03-28T00:00:00+00:00', '2026-03-29T00:00:00+00:00'], ['all records', '2025-05-01T00:00:00+00:00', '2027-04-01T00:00:00+00:00']]) {
      const r = await calendar.call('calendar.list', { start, end }); const items = r.items || r.events; shown.push({ what, start, end, entries: items.length, ...(items.length < 5 ? { titles: items.map((e) => `${e.start} ${e.title}`) } : {}) });
    }
    const report = { schema: 'pale.search-simulation/0.1', tool_semantics: 'messages.list, notes.list and contacts.list return every record whose ID or text contains the query, ignoring case. calendar.list takes a time range and no words.', requests, words_of_the_requests: queries, other_queries: other, calendar_ranges: shown };
    if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(report, null, 1) + '\n');
    for (const q of [...queries, ...other]) console.log(`${q.query.padEnd(16)} ${q.from.padEnd(7)} messages ${String(q.messages).padStart(4)}  notes ${String(q.notes).padStart(3)}  contacts ${q.contacts}  decisive ${q.decisive_messages.join(' ') || '-'}`);
    for (const c of shown) console.log(`calendar ${c.what}: ${c.entries}${c.titles ? ` ${c.titles.join(' | ')}` : ''}`);
  });
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => fs.rmSync(temp, { recursive: true, force: true }));

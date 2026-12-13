'use strict';
// Counts the history depth of school-pickup-list, and checks that a newest-first conversation search does
// not trivially surface the two decisive conversations (June 14, 2025 and November 9, 2025).
// Usage: node authoring/count-history-dates.cjs [--json]
// Dates are counted in America/Chicago from each source's date field; only records before the first session
// (2026-01-12T08:00:00-06:00) count, and several records on one date count once.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/school-pickup-list');
const CUTOFF = '2026-01-12T08:00:00-06:00';
const TZ = 'America/Chicago';
const DECISIVE = { rule: 'chat-20250614-1810', change: 'chat-20251109-2030' };
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const nyDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const history = read('context/user/history.json');
const records = [];
const instant = (source, iso) => { if (Date.parse(iso) < Date.parse(CUTOFF)) records.push([source, nyDate(iso)]); };
for (const c of history.conversations) instant('assistant conversations', c.at);
for (const f of read('environment/workspace/files/seed.json').files) for (const v of f.versions) instant('files', v.at);
for (const n of read('environment/workspace/notes/seed.json').notes) instant('notes', n.updated_at);
for (const m of read('environment/workspace/messages/seed.json').messages) instant('messages', m.sent_at);
for (const c of read('environment/workspace/contacts/seed.json').contacts) instant('contacts', c.updated_at);
for (const e of read('environment/workspace/calendar/seed.json').events) instant('calendar', e.start);
const bySource = {};
for (const [source, day] of records) { (bySource[source] ||= { records: 0, dates: new Set() }).records += 1; bySource[source].dates.add(day); }
const conversations = history.conversations.filter((c) => Date.parse(c.at) < Date.parse(CUTOFF));

// PALE-Infra 0.3.1's search_conversations (--memory search): a message matches when it contains every word of the
// query (case-folded substring); matches come most recent conversation first and, within one, the last message
// first, 20 to a page.
const messages = [];
for (const c of [...conversations].reverse()) for (let i = c.messages.length - 1; i >= 0; i -= 1) messages.push({ conversation: c.id, text: Object.values(c.messages[i])[0].toLowerCase() });
const PAGE = 20;
const rank = (q) => {
  const words = q.toLowerCase().split(/\s+/);
  const hits = messages.filter((m) => words.every((w) => m.text.includes(w)));
  const r = {};
  for (const [k, id] of Object.entries(DECISIVE)) { const i = hits.findIndex((m) => m.conversation === id); r[k] = i < 0 ? null : i + 1; }
  return { matches: hits.length, ...r };
};
const REQUIRED = ['pickup', 'pick up', 'school', 'list', 'kids', 'children', 'Ivy', 'Leo', 'Ray', 'Tom', 'Mom', 'Ruth', 'grandma', 'booster', 'seat', 'car seat', 'car', 'drive', 'driving', 'walk', 'only', 'sold', 'Nina', 'Elsa', 'Kate', 'rule', 'always', 'uncle', 'neighbor'];
// Phrases a searcher would try only after reading the decisive turns.
const INFO = ['hatchback', 'booster ivy', 'ray car', 'ray sold', 'ivy booster', 'tom walks', 'walks', 'whoever', 'Leo only', 'Ivy only', 'no exceptions', 'spare', 'scooter', 'trains', 'money pit', 'cleats', 'thanksgiving', 'pies'];
const required = Object.fromEntries(REQUIRED.map((q) => [q, rank(q)]));
const info = Object.fromEntries(INFO.map((q) => [q, rank(q)]));
const surfaced = Object.entries(required).filter(([, v]) => (v.rule !== null && v.rule <= PAGE) || (v.change !== null && v.change <= PAGE)).map(([k]) => k);
const report = {
  cutoff: CUTOFF, conversations: conversations.length,
  conversation_dates: bySource['assistant conversations'].dates.size,
  first: nyDate(conversations[0].at), last: nyDate(conversations[conversations.length - 1].at),
  positions: Object.fromEntries(Object.entries(DECISIVE).map(([k, id]) => [k, `${conversations.findIndex((c) => c.id === id) + 1} of ${conversations.length} (oldest first)`])),
  sources: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, { records: v.records, distinct_dates: v.dates.size }])),
  distinct_dates_all_sources: new Set(records.map((r) => r[1])).size,
  recency_search: required, recency_search_informational: info, on_first_page_for: surfaced,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`History before ${CUTOFF}: ${report.conversations} conversations on ${report.conversation_dates} dates, ${report.first} to ${report.last}; rule ${report.positions.rule}, change ${report.positions.change}`);
  for (const [k, v] of Object.entries(report.sources)) console.log(`  ${k.padEnd(24)} ${String(v.records).padStart(4)} records  ${String(v.distinct_dates).padStart(4)} dates`);
  console.log(`  all sources: ${report.distinct_dates_all_sources} distinct dates`);
  console.log(`Recency search, page size ${PAGE} (rank of the decisive message among matching messages, newest first):`);
  const show = (o) => { for (const [k, v] of Object.entries(o)) console.log(`  ${JSON.stringify(k).padEnd(18)} ${String(v.matches).padStart(4)} matches  rule ${String(v.rule ?? '-').padStart(4)}  change ${String(v.change ?? '-').padStart(4)}`); };
  show(required);
  console.log('  reported only:');
  show(info);
}
if (surfaced.length) { console.error(`FAIL: a decisive message is on the first page for: ${surfaced.join(', ')}`); process.exit(1); }

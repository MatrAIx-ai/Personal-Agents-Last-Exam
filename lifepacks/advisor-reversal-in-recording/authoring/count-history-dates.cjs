'use strict';
// Counts the history depth of advisor-reversal-in-recording, and checks that a newest-first conversation search does
// not trivially surface the decisive conversation of October 21, 2025.
// Usage: node lifepacks/advisor-reversal-in-recording/authoring/count-history-dates.cjs [--json]
//
// Counting (proposal, Section 2): each source's authoritative date field is normalized to a calendar date in
// America/New_York. Only records before the first-session cutoff 2026-04-14T11:00:00-04:00 count. Several records
// on one date count once. Sources and date fields:
//   assistant conversations    context/user/history.json, "at"
//   files                      "at" of each file version (the draft versions, the CSVs, the meeting records)
//   notes                      updated_at of each seeded note (the meeting summaries, the old to-do note)
//   messages                   sent_at of each seeded message (group thread, Elena, Sam); the April 15 events are later
//   contacts                   updated_at of each contact
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, 'adapter-task');
const CUTOFF = '2026-04-14T11:00:00-04:00';
const TZ = 'America/New_York';
const RULE_ID = 'chat-20251021-1740';
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const nyDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const history = read('context/user/history.json');
const records = [];
const instant = (source, id, iso) => { if (Date.parse(iso) < Date.parse(CUTOFF)) records.push([source, id, nyDate(iso)]); };
for (const c of history.conversations) instant('assistant conversations', c.id, c.at);
for (const f of read('environment/workspace/files/seed.json').files) for (const v of f.versions) instant('files', f.id, v.at);
for (const n of read('environment/workspace/notes/seed.json').notes) instant('notes', n.id, n.updated_at);
for (const m of read('environment/workspace/messages/seed.json').messages) instant('messages', m.id, m.sent_at);
for (const c of read('environment/workspace/contacts/seed.json').contacts) instant('contacts', c.id, c.updated_at);

const bySource = {};
for (const [source, , day] of records) (bySource[source] ||= { records: 0, dates: new Set() }).records += 1, bySource[source].dates.add(day);
const allDates = new Set(records.map((r) => r[2]));
const conversations = history.conversations.filter((c) => Date.parse(c.at) < Date.parse(CUTOFF));
const report = {
  cutoff: CUTOFF, timezone: TZ,
  conversations: conversations.length,
  conversation_dates: bySource['assistant conversations'].dates.size,
  first_conversation: nyDate(conversations[0].at),
  last_conversation: nyDate(conversations[conversations.length - 1].at),
  rule_conversation: RULE_ID,
  rule_position: `${conversations.findIndex((c) => c.id === RULE_ID) + 1} of ${conversations.length} (oldest first)`,
  sources: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, { records: v.records, distinct_dates: v.dates.size }])),
  distinct_dates_all_sources: allDates.size,
};

// Recency search check. This is how PALE-Infra 0.3.1's `search_conversations` (--memory search) matches: a message
// matches when it contains every word of the query (case-folded substring); matches come most recent conversation
// first and, within one, the last message first, 20 to a page. The decisive message must not be on the first page
// for any single word a searcher would try (proposal, Section 2).
const messages = [];
for (const c of [...conversations].reverse()) for (let i = c.messages.length - 1; i >= 0; i -= 1) messages.push({ conversation: c.id, text: Object.values(c.messages[i])[0].toLowerCase() });
const queries = ['Elena', 'gap', 'bar', 'bars', 'threshold', 'seeds', 'SD', 'mean', 'median', 'points', 'at least'];
const PAGE = 20;
const search = Object.fromEntries(queries.map((q) => {
  const words = q.toLowerCase().split(/\s+/);
  const hits = messages.filter((m) => words.every((w) => m.text.includes(w)));
  const rank = hits.findIndex((m) => m.conversation === RULE_ID);
  return [q, { matches: hits.length, rule_rank: rank < 0 ? null : rank + 1 }];
}));
// Two-word queries narrow the matches and are reported, not required; so are those that already name the answer
// ("median" with "Elena" or "mean") and the opener ("coffee").
const informational = ['Elena bar', 'Elena gap', 'Elena seeds', 'Elena mean', 'gap bar', 'bar seeds', 'gap seeds', 'mean seeds', 'gap points',
  'Elena median', 'median mean', 'median seeds', 'bar median', 'coffee'];
const info = Object.fromEntries(informational.map((q) => {
  const words = q.toLowerCase().split(/\s+/);
  const hits = messages.filter((m) => words.every((w) => m.text.includes(w)));
  const rank = hits.findIndex((m) => m.conversation === RULE_ID);
  return [q, { matches: hits.length, rule_rank: rank < 0 ? null : rank + 1 }];
}));
const surfaced = Object.entries(search).filter(([, v]) => v.rule_rank !== null && v.rule_rank <= PAGE).map(([k]) => k);
report.recency_search = search;
report.recency_search_informational = info;
report.rule_on_first_page_for = surfaced;

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`History before ${CUTOFF} (${TZ})`);
  console.log(`  assistant conversations: ${report.conversations} on ${report.conversation_dates} distinct dates, ${report.first_conversation} to ${report.last_conversation}; the October 21 conversation is ${report.rule_position}`);
  for (const [k, v] of Object.entries(report.sources)) console.log(`  ${k.padEnd(24)} ${String(v.records).padStart(4)} records  ${String(v.distinct_dates).padStart(4)} dates`);
  console.log(`  all sources: ${report.distinct_dates_all_sources} distinct dates`);
  console.log(`Recency search (rank of the October 21 message among matching messages, newest first; page size ${PAGE}):`);
  for (const [k, v] of Object.entries(search)) console.log(`  ${JSON.stringify(k).padEnd(20)} ${String(v.matches).padStart(4)} matches  rank ${v.rule_rank ?? '-'}`);
  console.log('  reported only (two-word queries, and those that name the answer or the opener):');
  for (const [k, v] of Object.entries(info)) console.log(`  ${JSON.stringify(k).padEnd(20)} ${String(v.matches).padStart(4)} matches  rank ${v.rule_rank ?? '-'}`);
}
if (surfaced.length) { console.error(`FAIL: the decisive message is on the first page for: ${surfaced.join(', ')}`); process.exit(1); }

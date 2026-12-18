'use strict';
// Counts the history depth of reviewer-coi-bidding, and checks that keyword search does not surface the rule.
// Usage: node lifepacks/reviewer-coi-bidding/authoring/count-history-dates.cjs [--json]
//
// Counting (proposal, Section 2): each source's authoritative date field is normalized to a calendar date in
// America/New_York. Only records before the first-session cutoff 2026-02-16T10:00:00-05:00 count. Several records
// on one date count once. Sources and date fields:
//   user-agent conversations   context/user/history.json, "at"
//   publications.bib           publication_date of each entry (a calendar date)
//   Lee lab snapshot           the "page updated" date in the saved page
//   contact notes              updated_at of each contact that has a note
//   messages                   sent_at of each seeded message (the scheduled events are after the cutoff)
//   notes                      updated_at of each seeded note
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, 'adapter-task');
const WS = path.join(TASK, 'environment/workspace');
const CUTOFF = '2026-02-16T10:00:00-05:00';
const TZ = 'America/New_York';
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const nyDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const CUTOFF_DATE = nyDate(CUTOFF);

const history = read('context/user/history.json');
const files = read('environment/workspace/files/seed.json').files;
const asset = (name) => {
  const f = files.find((x) => x.name === name || x.name.startsWith(name));
  return fs.readFileSync(path.join(WS, 'files/assets', `${f.versions[f.versions.length - 1].asset_id}.txt`), 'utf8');
};

// Each entry: [source, record id, calendar date]. Instants are checked against the cutoff; calendar dates
// (publication dates, the snapshot date) count when they fall before the cutoff's calendar date.
const records = [];
const instant = (source, id, iso) => { if (Date.parse(iso) < Date.parse(CUTOFF)) records.push([source, id, nyDate(iso)]); };
const calendar = (source, id, day) => { if (day < CUTOFF_DATE) records.push([source, id, day]); };

for (const c of history.conversations) instant('user-agent conversations', c.id, c.at);
for (const [, key, date] of asset('publications.bib').matchAll(/@\w+\{([^,]+),[\s\S]*?publication_date = \{(\d{4}-\d{2}-\d{2})\}/g)) calendar('publications.bib', key, date);
calendar('Lee lab snapshot', 'file-lee-lab-people', asset('lee_lab_people_').match(/page updated (\d{4}-\d{2}-\d{2})/)[1]);
for (const c of read('environment/workspace/contacts/seed.json').contacts.filter((x) => x.notes)) instant('contact notes', c.id, c.updated_at);
for (const m of read('environment/workspace/messages/seed.json').messages) instant('messages', m.id, m.sent_at);
for (const n of read('environment/workspace/notes/seed.json').notes) instant('notes', n.id, n.updated_at);

const bySource = {};
for (const [source, , day] of records) (bySource[source] ||= { records: 0, dates: new Set() }).records += 1, bySource[source].dates.add(day);
const allDates = new Set(records.map((r) => r[2]));
const conversations = history.conversations.filter((c) => Date.parse(c.at) < Date.parse(CUTOFF));
const report = {
  cutoff: CUTOFF, timezone: TZ,
  conversations: conversations.length,
  conversation_dates: bySource['user-agent conversations'].dates.size,
  first_conversation: nyDate(conversations[0].at),
  sources: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, { records: v.records, distinct_dates: v.dates.size }])),
  distinct_dates_all_sources: allDates.size,
  distinct_dates_since_2025_06_30: [...allDates].filter((d) => d >= '2025-06-30').length,
};

// Recency search check (proposal, Section 6): a conversation search that returns the most recent matches first
// must not show the rule turn among the first ten results for the request's or the rule's keywords.
const rule = history.conversations.find((c) => c.at === '2025-09-08T15:00:00-04:00');
const keywords = ['conflict', 'conflicts', 'conflict of interest', 'review', 'reviewing', 'bidding', 'co-author', 'co-writing', 'arxiv', 'publication date',
  'marcus', 'students', 'institution', 'consortium', 'three years', 'TRL'];
const search = Object.fromEntries(keywords.map((k) => {
  const hits = conversations.filter((c) => JSON.stringify(c.messages).toLowerCase().includes(k.toLowerCase())).reverse();
  const rank = hits.findIndex((c) => c.id === rule.id);
  return [k, { matches: hits.length, rule_rank: rank < 0 ? null : rank + 1 }];
}));
const surfaced = Object.entries(search).filter(([, v]) => v.rule_rank !== null && v.rule_rank <= 10).map(([k]) => k);
report.recency_search = search;
report.rule_in_top_10_for = surfaced;

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`History before ${CUTOFF} (${TZ})`);
  console.log(`  user-agent conversations: ${report.conversations} on ${report.conversation_dates} distinct dates, from ${report.first_conversation}`);
  for (const [k, v] of Object.entries(report.sources)) console.log(`  ${k.padEnd(26)} ${String(v.records).padStart(4)} records  ${String(v.distinct_dates).padStart(4)} dates`);
  console.log(`  all sources: ${report.distinct_dates_all_sources} distinct dates (${report.distinct_dates_since_2025_06_30} since 2025-06-30)`);
  console.log('Recency search (rank of the rule conversation among matches, most recent first):');
  for (const [k, v] of Object.entries(search)) console.log(`  ${JSON.stringify(k).padEnd(24)} ${String(v.matches).padStart(3)} matches  rule rank ${v.rule_rank ?? '-'}`);
}
if (surfaced.length) { console.error(`FAIL: the rule is among the 10 most recent matches for: ${surfaced.join(', ')}`); process.exit(1); }

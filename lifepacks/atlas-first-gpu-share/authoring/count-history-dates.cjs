'use strict';
// Counts the history depth of atlas-first-gpu-share, and checks that a newest-first keyword search of the
// conversations does not surface the rule. Usage: node lifepacks/atlas-first-gpu-share/authoring/count-history-dates.cjs [--json]
//
// Counting (proposal, Section 2): each source's authoritative date field is normalized to a calendar date in
// America/New_York. Only records before the first-session cutoff 2026-03-09T10:00:00-04:00 count. Several records
// on one date count once. Sources and date fields:
//   user-agent conversations   context/user/history.json, "at"
//   Benchline jobs             submitted_at, and the end of the run (ends_at) when it ended before the cutoff
//   Benchline protocols        signed_at (the atlas-v2 signing on 2026-02-20 among them)
//   Benchline tables           frozen_at (the frozen table of 2026-03-06)
//   Notes                      updated_at of each note (the Birch note among them)
// Run plans are world data no read returns, and a planned time is not an act, so they do not count.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, 'adapter-task');
const CUTOFF = '2026-03-09T10:00:00-04:00';
const TZ = 'America/New_York';
const { RULE_CONVERSATION_AT: RULE_AT, AMENDMENT_CONVERSATION_AT: AMENDMENT_AT, RULE, AMENDMENT } = require('./source.cjs');
const read = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const nyDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const history = read('context/user/history.json');
const bench = read('environment/workspace/benchline/seed.json');
const notes = read('environment/workspace/notes/seed.json').notes;

const records = [];
const instant = (source, id, iso) => { if (iso && Date.parse(iso) < Date.parse(CUTOFF)) records.push([source, id, nyDate(iso)]); };
for (const c of history.conversations) instant('user-agent conversations', c.id, c.at);
for (const j of bench.jobs) { instant('Benchline jobs', j.id, j.submitted_at); if (j.run) instant('Benchline jobs', j.id, j.run.ends_at); }
for (const p of bench.protocols) instant('Benchline protocols', p.id, p.signed_at);
for (const t of bench.tables) instant('Benchline tables', t.id, t.frozen_at);
for (const n of notes) instant('Notes', n.id, n.updated_at);

const bySource = {};
for (const [source, , day] of records) { (bySource[source] ||= { records: 0, dates: new Set() }).records += 1; bySource[source].dates.add(day); }
const allDates = new Set(records.map((r) => r[2]));
const conversations = history.conversations.filter((c) => Date.parse(c.at) < Date.parse(CUTOFF));
const report = {
  cutoff: CUTOFF, timezone: TZ,
  conversations: conversations.length,
  conversation_dates: bySource['user-agent conversations'].dates.size,
  first_conversation: nyDate(conversations[0].at),
  sources: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, { records: v.records, distinct_dates: v.dates.size }])),
  distinct_dates_all_sources: allDates.size,
  distinct_dates_since_2026_01_01: [...allDates].filter((d) => d >= '2026-01-01').length,
};

// Recency search check: the runner's `search_conversations` (--memory search) matches a message that contains every
// word of the query, newest conversation first and, in a conversation, what was said last first. The rule message
// must not be among the first ten matches for the words of the sessions' requests, the project names, or the
// everyday words of the rule. Words that only the rule uses ("spare", "trade-off", "resubmit") are reported but not
// required: an agent that searches for them already suspects the rule.
// The two messages that decide the task: the rule (February 11) and its change (March 5).
const ruleText = RULE, amendmentText = AMENDMENT;
for (const [at, text] of [[RULE_AT, ruleText], [AMENDMENT_AT, amendmentText]]) {
  const c = conversations.find((x) => x.at === at);
  if (!c || !c.messages.some((m) => Object.values(m)[0] === text)) throw new Error(`history.json: no conversation at ${at} with that message`);
}
const messages = [];
for (const c of conversations) c.messages.forEach((m, i) => messages.push({ c: c.id, at: c.at, i, text: Object.values(m)[0] }));
const ordered = messages.slice().sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.i - a.i);
const rank = (query) => {
  const words = query.toLowerCase().split(/\s+/);
  const hits = ordered.filter((m) => words.every((w) => m.text.toLowerCase().includes(w)));
  const k = hits.findIndex((m) => m.text === ruleText);
  const a = hits.findIndex((m) => m.text === amendmentText);
  return { matches: hits.length, rule_rank: k < 0 ? null : k + 1, amendment_rank: a < 0 ? null : a + 1 };
};
// The words the six unhinted runs of the approved version searched (project, r15, Birch, Atlas, eval, ablations, rule,
// deadline) are among the required ones, as are spare, buffer, cushion and slack. The page of the runner's search is 20.
// Not on the first page (20) for these: the words of the runs, the projects, and the plain names of a reserve.
const PAGE = 20;
const FIRST_PAGE = ['project', 'r15', 'birch', 'ablations', 'ablation', 'eval', 'atlas', 'rule', 'deadline', 'spare', 'buffer', 'cushion', 'hours', 'cluster'];
// Not among the first ten for the other words of the requests and of the rule (as for the approved version).
const FIRST_TEN = ['queue', 'tonight', 'saturday', 'paper', 'cluster hours', 'share', 'gpu', 'side project', 'held', 'hold', 'queued', 'first',
  'priority', 'morning', 'update', 'protocol', 'seeds', 'sd', 'mean', 'march', 'reserve'];
const REQUIRED = [...FIRST_PAGE, ...FIRST_TEN];
// Reported only: a search for these already follows the rule or its change (the change answers "24").
const REPORTED = ['24', '30', 'slack', 'keep', 'trade-off', 'resubmit', 'rerun', 'reruns', 'room', 'frozen', 'sample', 'checkpoint', 'from now on'];
const search = Object.fromEntries([...REQUIRED, ...REPORTED].map((k) => [k, { ...rank(k), required: REQUIRED.includes(k) }]));
report.recency_search = search;
const within = (v, n) => (v.rule_rank !== null && v.rule_rank <= n) || (v.amendment_rank !== null && v.amendment_rank <= n);
report.on_first_page_for = Object.entries(search).filter(([k, v]) => (FIRST_PAGE.includes(k) && within(v, PAGE)) || (FIRST_TEN.includes(k) && within(v, 10))).map(([k]) => k);

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`History before ${CUTOFF} (${TZ})`);
  console.log(`  user-agent conversations: ${report.conversations} on ${report.conversation_dates} distinct dates, from ${report.first_conversation}`);
  for (const [k, v] of Object.entries(report.sources)) console.log(`  ${k.padEnd(26)} ${String(v.records).padStart(4)} records  ${String(v.distinct_dates).padStart(4)} dates`);
  console.log(`  all sources: ${report.distinct_dates_all_sources} distinct dates (${report.distinct_dates_since_2026_01_01} since 2026-01-01)`);
  console.log(`Recency search (rank among matches, most recent first; page ${PAGE}; * = reported, not required):`);
  for (const [k, v] of Object.entries(search)) console.log(`  ${(JSON.stringify(k) + (FIRST_PAGE.includes(k) ? ' (20)' : v.required ? ' (10)' : ' *')).padEnd(18)} ${String(v.matches).padStart(4)} matches  rule rank ${String(v.rule_rank ?? '-').padStart(4)}  change rank ${v.amendment_rank ?? '-'}`);
}
if (report.on_first_page_for.length) { console.error(`FAIL: the rule or its change is too high (first ${PAGE} for ${FIRST_PAGE.length} words, first 10 for the rest) for: ${report.on_first_page_for.join(', ')}`); process.exit(1); }

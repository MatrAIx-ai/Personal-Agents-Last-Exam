#!/usr/bin/env node
'use strict';
// Coverage report for the Kitewatch evaluation dataset (docs/submission-evidence.md, section 3). Counts the records in a
// delivered seed, as delivered, on the calendar date of each record's own date field in one IANA time zone, by source and
// by month, with real versus synthetic provenance (the dataset is fully synthetic), gaps, the proposal's planned sizes
// against the delivered ones, and text repetition. Usage, from the package directory:
//   node dev/coverage-report.cjs                    Markdown report for Ines Calder's account (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --account joss     the same for Joss Amari's account (data/evaluation/joss/seed.json)
//   node dev/coverage-report.cjs --json             the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {textStats, LIMITS, namePatterns} = require('../tests/realism.cjs');
const pkg = path.resolve(__dirname, '..');
const account = process.argv.includes('--account') ? process.argv[process.argv.indexOf('--account') + 1] : 'ines';
const dir = path.join(pkg, 'data/evaluation', account === 'joss' ? 'joss' : '');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const fixture = JSON.parse(fs.readFileSync(path.join(pkg, account === 'joss' ? 'examples/task-data/seed.json' : 'fixtures/minimal.json'), 'utf8'));
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json'];
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
const authored = new Set(['videos', 'history', 'subscriptions', 'notices', 'feedback', 'comments'].flatMap(k => fixture[k].map(x => JSON.stringify(x))));
const authoredRows = new Set(fixture.supervised.flatMap(s => s.rows.map(r => r.row_id)));
const authoredItems = new Set(fixture.playlists.flatMap(p => p.items.map(i => p.playlist_id + '|' + i.video_id + '|' + i.added_at)));

// Each source names the field its date comes from.
const SOURCES = [
  ['videos', 'published_at', seed.videos.map(v => ({id: v.video_id, at: v.published_at, authored: authored.has(JSON.stringify(v))}))],
  ['history rows (owner)', 'watched_at', seed.history.map(r => ({id: r.row_id, at: r.watched_at, authored: authored.has(JSON.stringify(r))}))],
  ['history rows (supervised)', 'watched_at', seed.supervised.flatMap(s => s.rows).map(r => ({id: r.row_id, at: r.watched_at, authored: authoredRows.has(r.row_id)}))],
  ['notices', 'created_at', seed.notices.map(n => ({id: n.notice_id, at: n.created_at, authored: authored.has(JSON.stringify(n))}))],
  ['subscriptions', 'subscribed_at', seed.subscriptions.map(s => ({id: s.subscription_id, at: s.subscribed_at, authored: authored.has(JSON.stringify(s))}))],
  ['feedback', 'created_at', seed.feedback.map(f => ({id: f.feedback_id, at: f.created_at, authored: authored.has(JSON.stringify(f))}))],
  ['playlist items', 'added_at', seed.playlists.flatMap(p => p.items.map(i => ({id: p.playlist_id + ' ' + i.video_id, at: i.added_at, authored: authoredItems.has(p.playlist_id + '|' + i.video_id + '|' + i.added_at)})))],
  ['comments', 'posted_at', seed.comments.map(c => ({id: c.comment_id, at: c.posted_at, authored: authored.has(JSON.stringify(c))}))],
].filter(([, , list]) => list.length);

const counted = [], excluded = [];
for (const [source, field, list] of SOURCES) {
  for (const r of list) {
    const date = dateOf(r.at), row = {...r, source, field, date};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'before the window' : 'after the window'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const clockMs = Date.parse(clock), clockDate = dateOf(clock);
const bySource = SOURCES.map(([source, field]) => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field, records: list.length, distinct_dates: dates.length, earliest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    after_clock: list.filter(r => Date.parse(r.at) > clockMs).length, authored: list.filter(r => r.authored).length};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), row = {month};
  for (const [source] of SOURCES) row[source] = list.filter(r => r.source === source).length;
  return {...row, distinct_dates: new Set(list.map(r => r.date)).size, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length};
});
const addDay = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
let gap = {days: 0, from: null, to: null}, prev = null, emptyDays = 0;
for (const d of [...allDates, addDay(WINDOW[1])]) {
  const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
  emptyDays += Math.max(0, span);
  if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
  prev = d;
}
// Transcripts: count, text size and speech rate over the captioned seconds.
const transcribed = seed.videos.filter(v => v.transcript), fxVideos = new Set(fixture.videos.map(v => v.video_id));
const words = v => v.transcript.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0), spoken = v => v.transcript.reduce((n, s) => n + s.end_s - s.start_s, 0);
const generatedT = transcribed.filter(v => !fxVideos.has(v.video_id));
const rates = generatedT.map(v => words(v) / spoken(v) * 60);
const textBytes = transcribed.reduce((n, v) => n + v.transcript.reduce((m, s) => m + Buffer.byteLength(s.text), 0), 0);
const owner = seed.comments.filter(c => c.author_person_id === seed.owner_person_id), ownIds = new Set(owner.map(c => c.comment_id));
const child = seed.supervised.flatMap(s => s.rows);
const stats = textStats(seed);
const ines = account !== 'joss';
const size = ines ? [
  ['Channels', seed.channels.length, '40 across 9 topics', new Set(seed.channels.map(c => c.topics[0])).size + ' first topics'],
  ['Videos (through 2026-12-31)', seed.videos.length, 'about 700', seed.videos.filter(v => Date.parse(v.published_at) > clockMs).length + ' after the dataset clock'],
  ['Videos with chapters', seed.videos.filter(v => v.chapters.length).length, 'about 450', ''],
  ['Videos with transcripts', transcribed.length, '70', `${fixture.videos.filter(v => v.transcript).length} hand-written in the fixture`],
  ['Transcript text (bytes)', textBytes, 'about 350 KB', 'captions only while someone speaks'],
  ['Owner history rows', seed.history.length, 'about 1,600', ''],
  ['Subscriptions', seed.subscriptions.length, '19 across the three levels', ['all', 'personalized', 'none'].map(l => seed.subscriptions.filter(s => s.notify_level === l).length + ' ' + l).join(', ')],
  ['Notices', seed.notices.length, 'about 80', seed.notices.filter(n => n.kind === 'comment_reply').length + ' comment_reply'],
  ['Feedback rows', seed.feedback.length, '6', ''],
  ['Watch Later items', seed.playlists.find(p => p.system).items.length, '23', ''],
  ['Named playlists', seed.playlists.filter(p => !p.system).length, '5', ''],
  ['Owner comments / replies to them', owner.length + ' / ' + seed.comments.filter(c => ownIds.has(c.parent_id)).length, '14 with 11 replies', ''],
  ['Supervised rows / blocked', child.length + ' / ' + child.filter(r => r.outcome === 'blocked').length, 'about 260 from 2026-03-01, 12 blocked', 'earliest ' + (child.map(r => dateOf(r.watched_at)).sort()[0] ?? '-')],
] : [
  ['Owner history rows', seed.history.length, 'about 400 from 2025-06-01 to 2026-09-30', 'earliest ' + seed.history.map(r => dateOf(r.watched_at)).sort()[0] + ', latest ' + seed.history.map(r => dateOf(r.watched_at)).sort().at(-1)],
  ['History paused since', seed.account.paused_since, '2026-10-01', ''],
  ['Auto-delete period (months)', seed.account.auto_delete_months, '18', ''],
  ['Supervised accounts', seed.supervised.length, 'none', ''],
];
const report = {
  scope: 'Kitewatch evaluation dataset as delivered in apps/kitewatch/' + path.relative(pkg, path.join(dir, 'seed.json')),
  account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), sha256, matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText)},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its own date field in America/Los_Angeles; several records on one date count once in the global figure.',
  totals: {records: counted.length + excluded.length, counted: counted.length, excluded: excluded.length, global_distinct_dates: allDates.length,
    distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length, months_with_records: monthly.filter(m => m.distinct_dates > 0).length,
    days_without_records: emptyDays, longest_gap: gap},
  provenance: {fully_synthetic: true, real: 0, synthetic_authored: counted.filter(r => r.authored).length, synthetic_generated: counted.filter(r => !r.authored).length},
  size_against_proposal: size.map(([item, delivered, planned, note]) => ({item, delivered, planned, note})),
  transcripts: {videos: transcribed.length, generated: generatedT.length, text_bytes: textBytes,
    generated_speech_rate_words_per_minute: rates.length ? {min: Math.round(Math.min(...rates)), max: Math.round(Math.max(...rates))} : null,
    generated_spoken_share: generatedT.length ? Math.round(generatedT.reduce((n, v) => n + spoken(v) / v.duration_s, 0) / generatedT.length * 100) / 100 : null},
  text: {sentence_share_limit: LIMITS.sentence_share, descriptions: {texts: stats.descriptions.texts, limit: stats.descriptions.limit, top: stats.descriptions.top},
    comments: {texts: stats.comments.texts, limit: stats.comments.limit, top: stats.comments.top},
    transcripts: {texts: stats.transcripts.texts, limit: stats.transcripts.limit, top: stats.transcripts.top}, near_duplicates: stats.near_duplicates,
    // Lesson 2's measures of authored text: shared openings, endings, frames and word runs (none may exceed 2), chapter
    // labels, names and commenters.
    authored: {titles: Object.fromEntries(Object.entries(stats.titles).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])),
      descriptions: Object.fromEntries(Object.entries(stats.descriptions_authored).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])),
      chapter_labels: {videos: stats.chapters.videos, distinct: stats.chapters.labels, limit: stats.chapters.limit, most: stats.chapters.top[0]?.n ?? 0, over: stats.chapters.over.length},
      names: (n => ({names: n.names, shared_words: n.words.length, shared_prefixes: n.prefixes.length}))(namePatterns([...seed.channels.map(c => c.name),
        ...new Set(seed.comments.filter(c => !c.author_is_creator).map(c => c.author_name)), ...seed.playlists.filter(p => p.name).map(p => p.name)])),
      commenters: {comments: seed.comments.length, authors: new Set(seed.comments.map(c => c.author_name)).size,
        most_by_one_viewer: Math.max(...[...new Set(seed.comments.filter(c => !c.author_is_creator && !c.author_person_id).map(c => c.author_name))].map(a => seed.comments.filter(c => c.author_name === a).length))}}},
  by_source: bySource, monthly,
  not_counted: ['channels and devices (no date field)', 'account and supervised settings (current state)', 'a premiere\'s premiere_at (a scheduled time; the video counts at published_at)'],
  excluded: excluded.map(({id, source, field, at, reason}) => ({id, source, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const row = cells => '| ' + cells.join(' | ') + ' |', t = report.totals, tr = report.transcripts, nd = report.text.near_duplicates;
  const out = [`# Kitewatch evaluation dataset coverage (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes} bytes, sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
    `- **Fully synthetic.** Every record is invented: ${report.provenance.synthetic_authored} copied from the hand-written fixture, ${report.provenance.synthetic_generated} built by \`dev/build-dataset.cjs\` (video text written by hand per entry; times, viewing and other activity generated), 0 real.`,
    `- ${t.records} dated records: ${t.counted} counted, ${t.excluded} outside the window.`,
    `- **${t.global_distinct_dates} distinct dates** in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} on or before the dataset clock. ${t.days_without_records} days have no record; the longest stretch without one is ${gap.days} days (${gap.from} to ${gap.to}).`,
    ...(tr.videos ? [`- Transcripts: ${tr.videos} videos, ${tr.text_bytes} bytes of text. The ${tr.generated} generated ones run at ${tr.generated_speech_rate_words_per_minute.min}-${tr.generated_speech_rate_words_per_minute.max} words a minute over their captioned seconds, which cover ${Math.round(tr.generated_spoken_share * 100)}% of each video on average.`] : []),
    `- Repetition: the most repeated description sentence is in ${report.text.descriptions.top[0]?.n ?? 0} of ${report.text.descriptions.texts} descriptions (limit ${report.text.descriptions.limit}); the most repeated comment sentence in ${report.text.comments.top[0]?.n ?? 0} of ${report.text.comments.texts} comments (limit ${report.text.comments.limit}).`,
    `- Transcripts: the most repeated sentence is in ${report.text.transcripts.top[0]?.n ?? 0} of ${report.text.transcripts.texts} transcripts (limit ${report.text.transcripts.limit}).`,
    `- Authored text (titles and descriptions written per video): ${report.text.authored.titles.openings} two-word title openings, ${report.text.authored.titles.endings} endings, ${report.text.authored.titles.frames} first-and-last-word frames and ${report.text.authored.titles.trigrams} word 3-grams are shared by more than 2 of ${report.text.authored.titles.titles} titles; the first alphabetical page's longest run of one opening is ${report.text.authored.titles.first_page_run}. ${report.text.authored.descriptions.openings} three-word description openings, ${report.text.authored.descriptions.sentences} sentences and ${report.text.authored.descriptions.trigrams} content 3-grams are shared by more than 2 of ${report.text.authored.descriptions.texts} descriptions.`,
    `- Chapters: ${report.text.authored.chapter_labels.distinct} distinct labels on ${report.text.authored.chapter_labels.videos} videos; the most used is on ${report.text.authored.chapter_labels.most} (limit ${report.text.authored.chapter_labels.limit}). Names: ${report.text.authored.names.shared_words} words and ${report.text.authored.names.shared_prefixes} five-letter prefixes shared by more than 2 of ${report.text.authored.names.names} channel, commenter and playlist names. Commenters: ${report.text.authored.commenters.authors} authors for ${report.text.authored.commenters.comments} comments; the busiest viewer wrote ${report.text.authored.commenters.most_by_one_viewer}.`,
    `- Word 5-gram near-duplicates (Jaccard ${nd.jaccard} or more): ${nd.descriptions.close} of ${nd.descriptions.pairs} description pairs, ${nd.comments.close} of ${nd.comments.pairs} comment pairs, ${nd.transcripts.close} of ${nd.transcripts.pairs} transcript pairs (highest transcript overlap ${nd.transcripts.max}).`, '',
    '## Size against the proposal', '', row(['Item', 'Delivered', 'Proposal (line 89)', 'Note']), row(['---', '---:', '---', '---']),
    ...report.size_against_proposal.map(s => row([s.item, s.delivered, s.planned, s.note])), '',
    '## By source', '', row(['Source', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest', 'After the clock', 'From the fixture']), row(['---', '---', '---:', '---:', '---', '---', '---:', '---:']),
    ...bySource.map(s => row([s.source, '`' + s.field + '`', s.records, s.distinct_dates, s.earliest, s.latest, s.after_clock, s.authored])),
    row(['**All sources, deduplicated**', '', t.counted, t.global_distinct_dates, allDates[0], allDates.at(-1), counted.filter(r => Date.parse(r.at) > clockMs).length, report.provenance.synthetic_authored]), '',
    '## By month', '', row(['Month', ...SOURCES.map(([s]) => s), 'Distinct dates', 'After the clock']), row(['---', ...SOURCES.map(() => '---:'), '---:', '---:']),
    ...monthly.map(m => row([m.month, ...SOURCES.map(([s]) => m[s]), m.distinct_dates, m.after_clock])), '',
    '## Exclusions', '', ...(report.excluded.length ? report.excluded.map(e => `- ${e.id} (${e.source}, \`${e.field}\` ${e.at}): ${e.reason}.`) : ['None.']), '',
    'Records after the dataset clock are videos only. Kitewatch shows each when the run clock reaches its date; personal records end at the clock.', ''];
  process.stdout.write(out.join('\n'));
}

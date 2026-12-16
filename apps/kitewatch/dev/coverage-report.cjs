#!/usr/bin/env node
'use strict';
// Coverage report for the Kitewatch evaluation dataset (docs/submission-evidence.md, section 3). Counts the records of a
// delivered seed, as delivered, with each record's provenance and the real share by record kind and by month, in two
// views: all records, and the records dated inside 2025-01-01..2026-12-31 (counted on their own date field in
// America/Los_Angeles). Provenance is computed here, not copied from the generator: a channel or video is real or mixed
// only when its source facts equal the record in data/real/ (the snapshot dev/import-real-catalog.cjs writes).
//   real       every field shown comes from the source;
//   mixed      a real record with a Kitewatch-assigned or synthetic part, named in mixed_fields (convention D4-A: one
//              record per video; a video with synthetic chapters, or with Kitewatch's content level and topics, is mixed);
//   synthetic  generated for the dataset, with the reason given per record kind.
// Usage, from the package directory:
//   node dev/coverage-report.cjs                    Markdown report for Ines Calder's account (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --account joss     the same for Joss Amari's account (data/evaluation/joss/seed.json)
//   node dev/coverage-report.cjs --json             the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const account = process.argv.includes('--account') ? process.argv[process.argv.indexOf('--account') + 1] : 'ines';
const dir = path.join(pkg, 'data/evaluation', account === 'joss' ? 'joss' : '');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'], TARGET = 1.25;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = read(path.join(dir, 'dataset.json')), clock = read(path.join(dir, 'clock.json')).initial_time;
const real = {videos: new Map(read(path.join(pkg, 'data/real/videos.json')).videos.map(v => [v.video_id, v])),
  channels: new Map(read(path.join(pkg, 'data/real/channels.json')).channels.map(c => [c.channel_id, c]))};
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const params = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters ?? {}, recorded = params.outputs?.['seed.json'];
// The pseudonymous channel of the run's events and the real videos shown on it, as the generator records them.
const shownOn = new Map(Object.entries(params.pseudonymous_channel ?? {}).flatMap(([pid, ids]) => ids.map(id => [id, pid])));
const pseudonyms = new Set(shownOn.values());
// The run's events (Ines's run only): simulated, so synthetic.
const events = account === 'joss' ? [] : read(path.join(pkg, 'data/evaluation/events.json'));
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const capitalised = s => s ? s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : null;

// ---------- provenance of each record ----------
function channelLabel(c) {
  const r = real.channels.get(c.channel_id);
  if (!r) return {label: 'synthetic', fields: [], pseudonymous: pseudonyms.has(c.channel_id)};
  if (r.name !== c.name) return {label: 'modified', fields: ['name']};
  const fields = ['handle', 'topics'];
  if (!(r.wikidata_description && c.description === capitalised(r.wikidata_description))) fields.push('description');
  return {label: 'mixed', fields};
}
function videoLabel(v) {
  const r = real.videos.get(v.video_id);
  if (!r) return {label: 'synthetic', fields: []};
  // A real video shown on the pseudonymous channel keeps every other fact; its channel_id is the one synthetic part.
  const onPseudonym = shownOn.get(v.video_id) === v.channel_id;
  const facts = [...(onPseudonym ? [] : ['channel_id']), 'title', 'description', 'duration_s', 'published_at', 'transcript'];
  const changed = facts.filter(k => !same(k === 'transcript' ? v.transcript : v[k], k === 'transcript' ? (v.transcript ? r.transcript : null) : r[k]));
  if (changed.length) return {label: 'modified', fields: changed};
  const fields = ['content_level', 'topics', ...(onPseudonym ? ['channel_id (the pseudonymous channel)'] : [])];
  if (v.chapters.length && !same(v.chapters, r.chapters)) fields.push('chapters');
  if (r.source.kind === 'commons') fields.push('published_at time of day');
  return {label: 'mixed', fields};
}
// Why each synthetic kind is synthetic.
const REASONS = {
  'history rows (owner)': 'The account owner\'s own viewing; no platform publishes a person\'s watch history.',
  'history rows (supervised)': 'The child\'s own viewing, managed by the parent; private.',
  notices: 'Written by Kitewatch to the owner by the W2 rule over the owner\'s own subscriptions and history.',
  subscriptions: 'The owner\'s own subscriptions; private.',
  feedback: 'The owner\'s own feedback to the feed; private.',
  playlists: 'The owner\'s own playlists (names, descriptions and saves); private.',
  comments: 'Other viewers\' comments: no source licenses comment text (Wikimedia Commons has none; the sampled PeerTube videos had none), so the texts are written for the dataset in the voices of people written for Kitewatch (dev/dataset/people.cjs) and copy nothing; the owner\'s own comments are private. The two replies in a channel\'s name (from the smoke fixture) are the pseudonymous channel\'s, so none speaks in a real channel\'s name.',
  channels: 'The pseudonymous channel Fennel Ridge Skywatch, which no real organisation or person runs: it carries the run\'s simulated events (a deletion, a retitle, a reply and a premiere), so none is shown as a real organisation\'s act. The real NASA videos shown on it keep their own fields, and credits.json names their real author and page.',
  'run events': 'The run\'s events (data/evaluation/events.json): a deletion, a retitle, a reply and a premiere on the pseudonymous channel, and the child\'s watch, all simulated for the run; none happened on a real channel.',
  devices: 'The owner\'s own devices; private.',
  'supervised settings': 'The parent\'s settings for the child; private.',
};

// ---------- records, by kind ----------
const vLabel = new Map(seed.videos.map(v => [v.video_id, videoLabel(v)])), cLabel = new Map(seed.channels.map(c => [c.channel_id, channelLabel(c)]));
const KINDS = [
  ['channels', null, seed.channels.map(c => ({id: c.channel_id, at: null, ...cLabel.get(c.channel_id)}))],
  ['videos', 'published_at', seed.videos.map(v => ({id: v.video_id, at: v.published_at, ...vLabel.get(v.video_id)}))],
  ['devices', null, seed.devices.map(d => ({id: d.device_id, at: null, label: 'synthetic', fields: []}))],
  ['history rows (owner)', 'watched_at', seed.history.map(r => ({id: r.row_id, at: r.watched_at, label: 'synthetic', fields: []}))],
  ['supervised settings', null, seed.supervised.map(s => ({id: s.supervised_id, at: null, label: 'synthetic', fields: []}))],
  ['history rows (supervised)', 'watched_at', seed.supervised.flatMap(s => s.rows).map(r => ({id: r.row_id, at: r.watched_at, label: 'synthetic', fields: []}))],
  ['subscriptions', 'subscribed_at', seed.subscriptions.map(s => ({id: s.subscription_id, at: s.subscribed_at, label: 'synthetic', fields: []}))],
  ['notices', 'created_at', seed.notices.map(n => ({id: n.notice_id, at: n.created_at, label: 'synthetic', fields: []}))],
  ['feedback', 'created_at', seed.feedback.map(f => ({id: f.feedback_id, at: f.created_at, label: 'synthetic', fields: []}))],
  ['playlists', 'created_at', seed.playlists.map(p => ({id: p.playlist_id, at: p.created_at, label: 'synthetic', fields: []}))],
  ['comments', 'posted_at', seed.comments.map(c => ({id: c.comment_id, at: c.posted_at, label: 'synthetic', fields: []}))],
  ['run events', 'at', events.map(e => ({id: e.event_id, at: e.at, label: 'synthetic', fields: []}))],
].filter(([, , list]) => list.length);
const all = KINDS.flatMap(([kind, field, list]) => list.map(r => ({...r, kind, field, date: r.at ? dateOf(r.at) : null})));
const isRealish = r => r.label === 'real' || r.label === 'mixed';
const dated = all.filter(r => r.date && r.date >= WINDOW[0] && r.date <= WINDOW[1]);
const excluded = all.filter(r => r.date && (r.date < WINDOW[0] || r.date > WINDOW[1]));
const share = (n, of) => of ? Math.round(n / of * 1000) / 1000 : null;
const tally = list => ({records: list.length, real: list.filter(r => r.label === 'real').length, mixed: list.filter(r => r.label === 'mixed').length,
  synthetic: list.filter(r => r.label === 'synthetic').length, modified: list.filter(r => r.label === 'modified').length, real_or_mixed_share: share(list.filter(isRealish).length, list.length)});
const byKind = KINDS.map(([kind, field, list]) => {
  const fields = {}; for (const r of list) for (const f of r.fields) fields[f] = (fields[f] ?? 0) + 1;
  return {kind, date_field: field, ...tally(list), dated_in_window: dated.filter(r => r.kind === kind).length, mixed_fields: fields,
    reason: list.some(r => r.label === 'synthetic') ? REASONS[kind] ?? null : null};
});
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const clockDate = dateOf(clock);
const monthly = months.map(month => {
  const list = dated.filter(r => r.date.startsWith(month)), t = tally(list), syn = t.synthetic, realish = t.real + t.mixed;
  const kinds = {}; for (const [kind] of KINDS) {const n = list.filter(r => r.kind === kind).length; if (n) kinds[kind] = n;}
  const shareByKind = {}; for (const [kind] of KINDS) {const l = list.filter(r => r.kind === kind); if (l.length) shareByKind[kind] = {records: l.length, real_or_mixed: l.filter(isRealish).length};}
  return {month, ...t, by_kind: kinds, real_share_by_kind: shareByKind, target_real: Math.max(Math.ceil(syn * TARGET), syn + 1), real_leads: realish > syn,
    shortfall: Math.max(0, Math.max(Math.ceil(syn * TARGET), syn + 1) - realish), after_clock: list.filter(r => r.date > clockDate).length};
});
// Coverage of the window: distinct dates, and the longest stretch without a dated record.
const addDay = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const allDates = [...new Set(dated.map(r => r.date))].sort();
let gap = {days: 0, from: null, to: null}, prev = null;
for (const d of [...allDates, addDay(WINDOW[1])]) {
  const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
  if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
  prev = d;
}
// Transcripts and chapters of the videos.
const transcribed = seed.videos.filter(v => v.transcript), withChapters = seed.videos.filter(v => v.chapters.length);
const report = {
  scope: 'Kitewatch evaluation dataset as delivered in apps/kitewatch/' + path.relative(pkg, path.join(dir, 'seed.json')),
  account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(seed)), sha256,
    matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText)},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  convention: 'D4-A: one record per video. A video is mixed when it carries synthetic chapters or Kitewatch-assigned content_level and topics (all of them do), and a Commons file is also mixed in the time of day of published_at (Commons gives the day; the time is the upload\'s). Channels are mixed in their handle and topics, and in their description where it is not Wikidata\'s. Chapters and transcripts are counted inside their video.',
  method: 'Each record is labelled by comparing it with data/real/; dated records are counted on the calendar date of their own date field in America/Los_Angeles.',
  totals: {all: tally(all), dated: tally(dated), excluded: excluded.length, months_with_records: monthly.filter(m => m.records > 0).length,
    months_real_leads: monthly.filter(m => m.records && m.real_leads).length, months_at_target: monthly.filter(m => m.records && m.shortfall === 0).length,
    distinct_dates: allDates.length, distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length, longest_gap: gap},
  by_kind: byKind, monthly,
  shortfall: monthly.filter(m => m.shortfall > 0).map(m => ({month: m.month, real_or_mixed: m.real + m.mixed, synthetic: m.synthetic, target: m.target_real, short_by: m.shortfall})),
  catalogue: {channels: seed.channels.length, videos: seed.videos.length, after_clock: seed.videos.filter(v => Date.parse(v.published_at) > Date.parse(clock)).length,
    commons: seed.videos.filter(v => real.videos.get(v.video_id)?.source.kind === 'commons').length, peertube: seed.videos.filter(v => real.videos.get(v.video_id)?.source.kind === 'peertube').length,
    transcripts: transcribed.length, transcript_text_bytes: transcribed.reduce((n, v) => n + v.transcript.reduce((m, s) => m + Buffer.byteLength(s.text), 0), 0),
    chapters: {videos: withChapters.length, real: withChapters.filter(v => same(v.chapters, real.videos.get(v.video_id)?.chapters)).length,
      synthetic: withChapters.filter(v => !same(v.chapters, real.videos.get(v.video_id)?.chapters)).length}},
  not_dated: ['channels, devices and supervised settings have no date field and count only in the all-records view'],
  excluded: excluded.map(({id, kind, field, at}) => ({id, kind, field, at})),
};

if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const row = cells => '| ' + cells.join(' | ') + ' |', pct = x => x === null ? '–' : (x * 100).toFixed(1) + '%', t = report.totals;
  const out = [`# Kitewatch evaluation dataset coverage (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes} bytes (${report.seed.compact_bytes} as compact JSON), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
    `- Convention: ${report.convention}`,
    `- **All records:** ${t.all.real + t.all.mixed} of ${t.all.records} real or mixed (${pct(t.all.real_or_mixed_share)}): ${t.all.real} real, ${t.all.mixed} mixed, ${t.all.synthetic} synthetic${t.all.modified ? ', ' + t.all.modified + ' MODIFIED' : ''}.`,
    `- **Coverage:** ${t.distinct_dates} distinct dates in ${t.months_with_records} of 24 months (${t.distinct_dates_on_or_before_clock} on or before the dataset clock); the longest stretch without a dated record is ${t.longest_gap.days} days${t.longest_gap.days ? ' (' + t.longest_gap.from + ' to ' + t.longest_gap.to + ')' : ''}.`,
    `- **Dated records in the window:** ${t.dated.real + t.dated.mixed} of ${t.dated.records} real or mixed (${pct(t.dated.real_or_mixed_share)}). Real or mixed leads in ${t.months_real_leads} of ${t.months_with_records} months and reaches ${TARGET}× the synthetic count in ${t.months_at_target}.`,
    `- Catalogue: ${report.catalogue.channels} channels; ${report.catalogue.videos} videos (${report.catalogue.commons} from Wikimedia Commons, ${report.catalogue.peertube} from PeerTube; ${report.catalogue.after_clock} after the dataset clock); ${report.catalogue.transcripts} real transcripts (${report.catalogue.transcript_text_bytes} bytes of text); chapters on ${report.catalogue.chapters.videos} videos (${report.catalogue.chapters.real} the source's, ${report.catalogue.chapters.synthetic} synthetic).`, '',
    '## By record kind', '', row(['Kind', 'Date field', 'Records', 'Real', 'Mixed', 'Synthetic', 'Real or mixed', 'Mixed fields', 'Reason if synthetic']),
    row(['---', '---', '---:', '---:', '---:', '---:', '---:', '---', '---']),
    ...byKind.map(k => row([k.kind, k.date_field ? '`' + k.date_field + '`' : '–', k.records, k.real, k.mixed, k.synthetic, pct(k.real_or_mixed_share),
      Object.entries(k.mixed_fields).map(([f, n]) => `${f} (${n})`).join(', ') || '–', k.reason ?? '–'])),
    row(['**All records**', '', t.all.records, t.all.real, t.all.mixed, t.all.synthetic, '**' + pct(t.all.real_or_mixed_share) + '**', '', ''])
    , '', '## By month (dated records)', '', row(['Month', 'Records', 'Real or mixed', 'Synthetic', 'Real or mixed share', `Target (${TARGET}×)`, 'Short by', 'Videos', 'Owner rows', 'Child rows', 'Comments', 'Other']),
    row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...monthly.map(m => {const k = m.by_kind, other = m.records - (k.videos ?? 0) - (k['history rows (owner)'] ?? 0) - (k['history rows (supervised)'] ?? 0) - (k.comments ?? 0);
      return row([m.month, m.records, m.real + m.mixed, m.synthetic, pct(m.real_or_mixed_share), m.target_real, m.shortfall || '–', k.videos ?? 0, k['history rows (owner)'] ?? 0,
        k['history rows (supervised)'] ?? 0, k.comments ?? 0, other]);}),
    row(['**Window**', t.dated.records, t.dated.real + t.dated.mixed, t.dated.synthetic, '**' + pct(t.dated.real_or_mixed_share) + '**', '', report.shortfall.reduce((n, s) => n + s.short_by, 0) || '–', '', '', '', '', '']), '',
    '## Real share by record kind and month (dated records)', '', 'Each cell is real or mixed / records of that kind dated in that month; – is a month with none.', '',
    row(['Month', ...KINDS.filter(([, f]) => f).map(([k]) => k), 'All dated']), row(['---', ...KINDS.filter(([, f]) => f).map(() => '---:'), '---:']),
    ...monthly.map(m => row([m.month, ...KINDS.filter(([, f]) => f).map(([k]) => m.real_share_by_kind[k] ? m.real_share_by_kind[k].real_or_mixed + ' / ' + m.real_share_by_kind[k].records : '–'),
      (m.real + m.mixed) + ' / ' + m.records + (m.records ? ' (' + pct(m.real_or_mixed_share) + ')' : '')])), '',
    '## Months short of the target', '', ...(report.shortfall.length ? report.shortfall.map(s => `- ${s.month}: ${s.real_or_mixed} real or mixed against ${s.synthetic} synthetic (target ${s.target}, short by ${s.short_by}).`) : ['None.']), '',
    '## Not dated and excluded', '', ...report.not_dated.map(x => '- ' + x + '.'), ...(report.excluded.length ? report.excluded.map(e => `- ${e.id} (${e.kind}, \`${e.field}\` ${e.at}) is outside the window.`) : ['- No dated record is outside the window.']), ''];
  process.stdout.write(out.join('\n'));
}

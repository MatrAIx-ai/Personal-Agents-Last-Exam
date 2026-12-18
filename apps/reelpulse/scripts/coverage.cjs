'use strict';
// Reproducible coverage report over ReelPulse records.
//   node apps/reelpulse/scripts/coverage.cjs [seed.json] [--write]
// Counts represented occurrence dates (not file times) in the account time zone.
// `--write` refreshes evidence/coverage.json and evidence/coverage.md.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const WINDOW = ['2025-01-01', '2026-12-31'];

// Every dated field the App stores, with the source it belongs to. The
// authoritative date of a post is published_at (scheduled_at for a planned
// post); comments use created_at; moderation and revisions use at.
function events(data) {
  const rows = [], add = (source, record_id, field, at) => { if (at) rows.push({ source, record_id, field, at }); };
  for (const p of data.posts) {
    add('posts', p.id, 'published_at', p.published_at);
    add('schedules', p.id, 'scheduled_at', p.scheduled_at);
    add('drafting', p.id, 'created_at', p.created_at);
    for (const r of p.revisions) add('revisions', p.id, `revision.${r.action}`, r.at);
    for (const c of p.comments) add(c.author_role === 'creator' ? 'creator_replies' : 'comments', `${p.id}/${c.id}`, 'created_at', c.created_at);
    for (const m of p.moderation_history) add('moderation', `${p.id}/${m.target_id}`, m.action, m.at);
  }
  for (const s of data.sponsors) {
    add('sponsorships', s.id, 'updated_at', s.updated_at);
    add('embargoes', s.id, 'earliest_publish_at', s.earliest_publish_at);
  }
  return rows;
}
function localDate(at, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function loadLabels() {
  const lp = path.join(root, 'evidence/data/labels.json');
  if (!fs.existsSync(lp)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(lp, 'utf8'));
    return raw.posts || raw;
  } catch { return {}; }
}
function classifyRow(row, postLabels) {
  const pid = row.record_id.split('/')[0];
  const entry = postLabels[pid];
  const lbl = typeof entry === 'string' ? entry : entry?.label;
  if (row.source === 'posts' && (lbl === 'real' || lbl === 'mixed')) return lbl;
  if ((row.source === 'comments' || row.source === 'drafting' || row.source === 'revisions') && (lbl === 'real' || lbl === 'mixed')) return 'mixed';
  return 'synthetic';
}
function coverage(data, { clock } = {}) {
  const tz = data.timezone, rows = events(data), invalid = [], outside = [], inWindow = [];
  const postLabels = loadLabels();
  for (const r of rows) {
    if (Number.isNaN(Date.parse(r.at))) { invalid.push(r); continue; }
    const date = localDate(r.at, tz);
    const prov = classifyRow(r, postLabels);
    const x = { ...r, date, month: date.slice(0, 7), planned: clock ? Date.parse(r.at) > Date.parse(clock) : false, prov };
    (date < WINDOW[0] || date > WINDOW[1] ? outside : inWindow).push(x);
  }
  const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
  const distinct = list => new Set(list.map(x => x.date)).size;
  const sources = [...new Set(inWindow.map(x => x.source))].sort();
  const by_month = months.map(month => {
    const m = inWindow.filter(x => x.month === month);
    const realCount = m.filter(x => x.prov === 'real').length;
    const mixedCount = m.filter(x => x.prov === 'mixed').length;
    const synthCount = m.length - realCount - mixedCount;
    return { month, records: m.length, distinct_dates: distinct(m), past_dates: distinct(m.filter(x => !x.planned)), planned_dates: distinct(m.filter(x => x.planned)),
      synthetic: synthCount, mixed: mixedCount, real: realCount,
      by_source: Object.fromEntries(sources.map(s => [s, m.filter(x => x.source === s).length]).filter(([, v]) => v)) };
  });
  const dates = [...new Set(inWindow.map(x => x.date))].sort();
  const realTotal = inWindow.filter(x => x.prov === 'real').length;
  const mixedTotal = inWindow.filter(x => x.prov === 'mixed').length;
  const synthTotal = inWindow.length - realTotal - mixedTotal;
  return { scope: 'ReelPulse Environment evaluation dataset', timezone: tz, window: WINDOW, clock: clock ?? null,
    authoritative_dates: { posts: 'published_at', schedules: 'scheduled_at', drafting: 'created_at', revisions: 'at', comments: 'created_at',
      creator_replies: 'created_at', moderation: 'at', sponsorships: 'updated_at', embargoes: 'earliest_publish_at' },
    total_dated_fields: rows.length, in_window: inWindow.length, outside_window: outside.length, invalid: invalid.length,
    posts: data.posts.length, sponsorships: data.sponsors.length,
    distinct_dates: dates.length, distinct_past_dates: distinct(inWindow.filter(x => !x.planned)), distinct_planned_dates: distinct(inWindow.filter(x => x.planned)),
    earliest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    per_source: Object.fromEntries(sources.map(s => { const l = inWindow.filter(x => x.source === s); return [s, { fields: l.length, distinct_dates: distinct(l) }]; })),
    months_without_records: by_month.filter(m => !m.records).map(m => m.month),
    months_without_published_posts: by_month.filter(m => !m.by_source.posts).map(m => m.month),
    provenance: { synthetic_fields: synthTotal, real_fields: realTotal, mixed_fields: mixedTotal, real_or_mixed_pct: inWindow.length ? Number((((realTotal + mixedTotal) / inWindow.length) * 100).toFixed(1)) : 0 },
    by_month, outside_details: outside.map(({ source, record_id, field, date }) => ({ source, record_id, field, date })) };
}
function markdown(r, file, sha) {
  const src = Object.keys(r.per_source);
  return [`# ReelPulse dataset coverage`, '',
    `Generated by \`node apps/reelpulse/scripts/coverage.cjs ${file} --write\`. Do not edit by hand.`, '',
    `- Input: \`apps/reelpulse/${file}\` (sha256 \`${sha}\`)`,
    `- Time zone: \`${r.timezone}\`; window ${r.window[0]} to ${r.window[1]}; clock \`${r.clock}\``,
    `- Records: ${r.posts} posts, ${r.sponsorships} sponsorship briefs; ${r.in_window} dated fields in window, ${r.outside_window} outside, ${r.invalid} invalid`,
    `- Authoritative date per source: ${Object.entries(r.authoritative_dates).map(([k, v]) => `${k} \`${v}\``).join(', ')}`,
    `- Distinct dates: **${r.distinct_dates}** (${r.distinct_past_dates} on or before the clock, ${r.distinct_planned_dates} planned after it); earliest ${r.earliest}, latest ${r.latest}`,
    `- Months without records: ${r.months_without_records.length ? r.months_without_records.join(', ') : 'none'}`,
    `- Months without a published post: ${r.months_without_published_posts.length ? r.months_without_published_posts.join(', ') : 'none'}`,
    r.provenance.real_fields + r.provenance.mixed_fields
      ? `- Provenance: **${r.provenance.real_fields + r.provenance.mixed_fields} / ${r.in_window} (${r.provenance.real_or_mixed_pct}%)** real/mixed fields (${r.provenance.mixed_fields} mixed, ${r.provenance.real_fields} real); ${r.provenance.synthetic_fields} synthetic. Per-record labels in \`evidence/data/labels.json\`.`
      : `- Provenance: all ${r.in_window} fields are synthetic (approved synthetic scope; no real or mixed records). Per-record labels in \`evidence/data/labels.json\`.`, '',
    `Planned dates are fields that exist at the clock and point forward: scheduled posts and sponsor embargoes. No comment, revision or publication after the clock is stored as a past fact.`, '',
    `| Month | Fields | Distinct dates | Past | Planned | Mixed/Real | Synthetic | ${src.join(' | ')} |`,
    `| --- | ---: | ---: | ---: | ---: | ---: | ---: | ${src.map(() => '---:').join(' | ')} |`,
    ...r.by_month.map(m => `| ${m.month} | ${m.records} | ${m.distinct_dates} | ${m.past_dates} | ${m.planned_dates} | ${m.mixed + m.real} | ${m.synthetic} | ${src.map(s => m.by_source[s] ?? 0).join(' | ')} |`), '',
    `## Per source`, '', '| Source | Fields | Distinct dates |', '| --- | ---: | ---: |',
    ...src.map(s => `| ${s} | ${r.per_source[s].fields} | ${r.per_source[s].distinct_dates} |`), '',
    `## Outside the window`, '', r.outside_details.length ? r.outside_details.map(x => `- ${x.source} \`${x.record_id}\` ${x.field} ${x.date}`).join('\n') : 'None.', ''].join('\n');
}
module.exports = { events, coverage, localDate };
if (require.main === module) {
  const file = process.argv.slice(2).find(a => !a.startsWith('--')) || 'datasets/history/seed.json';
  const bytes = fs.readFileSync(path.join(root, file)), data = JSON.parse(bytes);
  const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8')).initial_time;
  const report = coverage(data, { clock }), sha = crypto.createHash('sha256').update(bytes).digest('hex');
  if (process.argv.includes('--write')) {
    fs.mkdirSync(path.join(root, 'evidence'), { recursive: true });
    fs.writeFileSync(path.join(root, 'evidence/coverage.json'), JSON.stringify({ input: file, sha256: sha, ...report }, null, 2) + '\n');
    fs.writeFileSync(path.join(root, 'evidence/coverage.md'), markdown(report, file, sha));
  }
  const { by_month, outside_details, ...summary } = report;
  console.log(JSON.stringify({ input: file, sha256: sha, ...summary }, null, 2));
}

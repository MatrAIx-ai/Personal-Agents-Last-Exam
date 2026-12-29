'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

function read(name) {
  return JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
}

const pacificDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});

function calendarDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return null;
  return pacificDate.format(parsed);
}

function monthOf(value) {
  const date = calendarDate(value);
  return date ? date.slice(0, 7) : null;
}

function collect(seed, source) {
  const rows = [];
  function push(kind, at) {
    const date = calendarDate(at);
    rows.push({source, kind, at: at || null, month: date ? date.slice(0, 7) : null, date});
  }
  for (const post of seed.posts || []) push('post', post.published_at);
  for (const note of seed.notes || []) push('note', note.published_at);
  for (const edge of seed.follows || []) {
    push('follow', edge.at);
    if (edge.ended_at) push('unfollow', edge.ended_at);
  }
  return rows;
}

function summarize(rows) {
  const months = [];
  for (let year = 2025; year <= 2026; year += 1) {
    for (let month = 1; month <= 12; month += 1) months.push(year + '-' + String(month).padStart(2, '0'));
  }
  const byMonth = Object.fromEntries(months.map(month => [month, {post: 0, note: 0, follow: 0, unfollow: 0, sources: {}}]));
  const included = [];
  const excluded = [];
  const sources = {};
  for (const row of rows) {
    const date = row.date || calendarDate(row.at);
    const month = date ? date.slice(0, 7) : null;
    const bucket = month && byMonth[month];
    const entry = sources[row.source] || (sources[row.source] = {rows: 0, dates: new Set(), excluded: 0});
    if (!date || !bucket) {
      excluded.push(row);
      entry.excluded += 1;
      continue;
    }
    included.push({...row, date, month});
    entry.rows += 1;
    entry.dates.add(date);
    bucket[row.kind] += 1;
    const source = bucket.sources[row.source] || (bucket.sources[row.source] = {post: 0, note: 0, follow: 0, unfollow: 0, dates: new Set()});
    source[row.kind] += 1;
    source.dates.add(date);
  }
  const dates = [...new Set(included.map(row => row.date))].sort();
  for (const month of months) {
    for (const source of Object.values(byMonth[month].sources)) source.distinct_dates = source.dates.size;
    for (const source of Object.values(byMonth[month].sources)) delete source.dates;
  }
  const source_totals = Object.fromEntries(Object.entries(sources).map(([name, item]) => [name, {rows: item.rows, distinct_dates: item.dates.size, excluded: item.excluded}]));
  return {
    months: byMonth,
    empty_months: months.filter(month => byMonth[month].post + byMonth[month].note + byMonth[month].follow + byMonth[month].unfollow === 0),
    source_totals,
    row_count: included.length,
    excluded_count: excluded.length,
    earliest: dates[0] || null,
    latest: dates[dates.length - 1] || null,
    distinct_dates: dates.length
  };
}

function sourceHash(file) {
  const bytes = fs.readFileSync(path.join(root, file));
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function partitionCoverage(file, monthNames) {
  const seed = read(file);
  const manifest = read(path.join(path.dirname(file), 'provenance.json'));
  const origins = new Map(manifest.records.map(row => [row.id, row.provenance]));
  const counts = () => ({real: 0, synthetic: 0});
  const months = Object.fromEntries(monthNames.map(month => [month, counts()]));
  const totals = counts();
  for (const row of [...seed.posts, ...seed.notes]) {
    const origin = origins.get(row.id);
    if (!Object.hasOwn(totals, origin)) throw Error('Missing provenance for ' + row.id);
    months[monthOf(row.published_at || row.created_at)][origin]++;
    totals[origin]++;
  }
  for (const bucket of [...Object.values(months), totals]) {
    bucket.total = bucket.real + bucket.synthetic;
    bucket.real_share = bucket.total ? bucket.real / bucket.total : null;
  }
  return {months, totals, article_figures: figureCoverage(manifest.records)};
}

// Pictures in the bodies of imported originals, and how many of them the shown text includes.
function figureCoverage(records) {
  const empty = () => ({originals_with_figures: 0, figures_in_originals: 0, articles_showing_figures: 0,
    figures_in_body: 0, figures_as_header: 0});
  const totals = empty();
  const sources = {};
  for (const row of records) {
    if (!row.source_figures) continue;
    const source = sources[row.source_id] || (sources[row.source_id] = empty());
    for (const bucket of [totals, source]) {
      bucket.originals_with_figures++;
      bucket.figures_in_originals += row.source_figures;
      if (row.figures.length) bucket.articles_showing_figures++;
      for (const figure of row.figures) bucket[figure.placement === 'header' ? 'figures_as_header' : 'figures_in_body']++;
    }
  }
  return {totals, sources: Object.fromEntries(Object.entries(sources).sort(([a], [b]) => a.localeCompare(b)))};
}

function reportFor(files) {
  const bySource = files.map(item => summarize(collect(read(item.file), item.name)));
  const full = files.findIndex(item => item.name === 'later-2026');
  const summary = bySource[full];
  return {
    ...summary,
    source_totals: Object.assign({}, ...bySource.map(report => report.source_totals)),
    timezone: 'America/Los_Angeles',
    coverage: '2025-01-01 through 2026-12-31',
    provenance: 'mixed',
    partitions: Object.fromEntries(files.filter(item => item.name !== 'smoke').map(({file}) =>
      [path.basename(path.dirname(file)), partitionCoverage(file, Object.keys(summary.months))])),
    anchor: 'The collection closes on 2026-12-09. The latest imported publication is dated 2026-12-08. All records dated after collection are synthetic.',
    layout: 'Monthly and overall totals count the full December ledger once. Source totals describe each seed independently. Partition shares count posts and notes by Pacific publication month, using creation month for records awaiting publication. Empty months have a null share.',
    source_hashes: Object.fromEntries(files.map(item => [item.name, sourceHash(item.file)]))

  };
}

const FILES = [
  {name: 'fixture-a', file: 'examples/task-data/rejected-pr/seed.json'},
  {name: 'fixture-b', file: 'examples/task-data/embargo/seed.json'},
  {name: 'later-2026', file: 'examples/dataset/later-2026/seed.json'},
  {name: 'gui-demo', file: 'examples/gui-demo/seed.json'},
  {name: 'smoke', file: 'fixtures/minimal.json'}
];

function evaluationSource() {
  const script = 'scripts/build-fixtures.cjs';
  return {
    source_id: 'evaluation-history', kind: 'synthetic', description: 'Seeded publishing history with authored articles and discussions.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {
      method: 'scripted', tool: script, tool_version: sourceHash(script), seed: 33774,
      parameters: {
        input_sha256: Object.fromEntries(['scripts/demo-stories.cjs', 'scripts/demo-field-notes.cjs', 'src/common.cjs',
          'src/store.cjs', 'src/images.cjs', 'scripts/publication-feeds.cjs', 'scripts/generate-gui-demo.cjs',
          'scripts/collect-real-posts.py', 'scripts/article_figures.py', 'data/real/posts.json'].map(file => [file, sourceHash(file)])),
        partitions: FILES.filter(item => item.name !== 'smoke').map(({file}) => {
          const data = read(file);
          return {name: path.basename(path.dirname(file)), file, sha256: sourceHash(file),
            provenance_sha256: sourceHash(path.join(path.dirname(file), 'provenance.json')),
            records: data.posts.length + data.notes.length, posts: data.posts.length, notes: data.notes.length,
            accounts: data.accounts.length, follows: data.follows.length, receipts: data.receipts.length};
        })
      }
    }
  };
}

function outputPath(argv) {
  const flag = argv.indexOf('--output');
  if (flag >= 0 && argv[flag + 1]) return path.resolve(argv[flag + 1]);
  return path.join(root, 'contribution/coverage.json');
}

if (require.main === module) {
  if (process.argv.includes('--update-dataset')) {
    const dataset = read('contribution/dataset.json');
    dataset.sources = [...dataset.sources.filter(source => source.source_id !== 'evaluation-history'), evaluationSource()];
    fs.writeFileSync(path.join(root, 'contribution/dataset.json'), JSON.stringify(dataset, null, 2) + '\n');
  }
  require('node:assert/strict').deepEqual(read('contribution/dataset.json').sources.find(source =>
    source.source_id === 'evaluation-history'), evaluationSource(), 'Evaluation hashes or counts differ; regenerate with --update-dataset.');
  const report = reportFor(FILES);
  const out = outputPath(process.argv);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({rows: report.row_count, excluded: report.excluded_count, empty: report.empty_months, output: out}, null, 2));
}

module.exports = {collect, summarize, reportFor, monthOf, calendarDate};

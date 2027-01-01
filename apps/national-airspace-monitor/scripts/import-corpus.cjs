#!/usr/bin/env node
'use strict';
// National Airspace Monitor importer: the one step that turns the collected materials into the package dataset
// dataset/corpus.json, the single source of truth the App tools and the GUI read. Raw captures stay with the data
// owner; only trimmed records go into the package.
//
// Usage: node scripts/import-corpus.cjs --materials <dir> [--materials <dir> ...] [--out <file>] [--check]
//   --materials  a directory (searched recursively) holding the collected files; give it more than once (or list the
//                directories in NAM_MATERIALS, separated by the platform's path delimiter) to merge deliveries:
//                *.json advisory lists ({ days: [...] }), *.jsonl advisory records (one per line, { date, n, title,
//                full, send, sig, msg, source_url, captured_at, sha256 }), *.jsonl status feed poll indexes
//                ({ polled_at, feed_update_time, sha256, bytes }), *.json status snapshots ({ updated, airports, events }),
//                *.json collection counts ({ unique, per_day }), *.xml raw status feed captures (AIRPORT_STATUS_INFORMATION).
//                Other files are listed and skipped.
//   --check      rebuild in memory and fail if dataset/corpus.json differs (byte-identical rebuild), without writing.
// Settings (window, fill window, generator seed and limits) are in scripts/import-config.json.
const fs = require('node:fs'), path = require('node:path');
const { sha256, ms, iso, DAY_MS } = require('../src/util.cjs');
const A = require('./importer/advisories.cjs');
const S = require('./importer/snapshots.cjs');
const { derive } = require('./importer/derive.cjs');
const R = require('./importer/airportsdata.cjs');
const B = require('./importer/backfill.cjs');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = require('./import-config.json');

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}
// A collector summary that starts with a log line before its JSON object ("<time> dedupe: ...\n{ ... }").
function parseJson(text) {
  try { return { json: JSON.parse(text), leading: null }; } catch { /* try after a leading log line */ }
  const i = text.indexOf('\n{');
  if (i < 0 || /^\s*[{[]/.test(text)) return null;
  try { return { json: JSON.parse(text.slice(i + 1)), leading: text.slice(0, i).trim() }; } catch { return null; }
}
// Materials: one directory or a list of directories, each read recursively. File names are relative to the directory;
// with more than one directory they start with the directory's own name ("nam-materials/advisories.json").
function materialFiles(materials) {
  const roots = (Array.isArray(materials) ? materials : [materials]).map(m => path.resolve(m));
  const files = [], seen = new Set();
  for (const root of roots) for (const file of walk(root)) {
    const rel = path.relative(root, file).split(path.sep).join('/'), name = roots.length > 1 ? path.basename(root) + '/' + rel : rel;
    if (seen.has(name)) throw Error(`Two materials directories give the same file name ${name}; rename one directory.`);
    seen.add(name); files.push({ file, name });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}
// options.airports: an unpacked airportsdata wheel (with options.retrieved); without it the committed extract is used.
function build(materials, config = CONFIG, options = {}) {
  const warnings = [], sources = [], realAdvisories = [], captures = [], skipped = [], feedPolls = [], counts = [], recordLinesPerDay = {}, droppedIds = [];
  for (const { file, name } of materialFiles(materials)) {
    const bytes = fs.readFileSync(file);
    if (/\.jsonl$/i.test(file)) {
      const text = bytes.toString('utf8'), first = text.split('\n').find(l => l.trim());
      let head = null;
      try { head = JSON.parse(first); } catch { /* not JSONL */ }
      if (head && head.date && head.n !== undefined) {
        const { records, skipped: dropped } = A.normalizeJsonl(name, text, warnings), source_id = 'adv-' + sha256(bytes).slice(0, 12);
        droppedIds.push(...dropped.parse_error, ...dropped.no_text);
        for (const r of records) r.provenance.source_id = source_id;
        realAdvisories.push(...records);
        const all = text.split('\n').filter(l => l.trim()), lines = all.length;
        for (const l of all) { try { const d = JSON.parse(l).date; recordLinesPerDay[d] = (recordLinesPerDay[d] || 0) + 1; } catch { /* counted as a bad line by the reader */ } }
        sources.push({ source_id, kind: 'advisory_records', file: name, file_sha256: sha256(bytes), label: null, note: [...new Set(records.map(r => r.provenance.source_note))].join(', ') || null, records: records.length, lines });
      } else if (head && head.polled_at) {
        const source_id = 'feed-' + sha256(bytes).slice(0, 12);
        const polls = text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
        for (const p of polls) feedPolls.push({ polled_at: iso(ms(p.polled_at)), feed_update_time: S.feedTime(p.feed_update_time), feed_update_text: p.feed_update_time || null,
          source_url: p.source_url || S.FEED_URL, source_note: p.source || null, file_name: (String(p.saved_file || '').split(/[\\/]/).pop()) || null, file_sha256: p.sha256 || null, bytes: p.bytes ?? null, source_id });
        sources.push({ source_id, kind: 'status_feed_index', file: name, file_sha256: sha256(bytes), label: null, note: 'Index of live feed polls (poll time, feed update time, SHA-256 and size of each saved response); the responses themselves are not in the materials.', records: polls.length });
      } else skipped.push({ file: name, reason: 'JSONL of unknown shape' });
      continue;
    }
    if (/\.json$/i.test(file)) {
      const parsed = parseJson(bytes.toString('utf8'));
      if (!parsed) { skipped.push({ file: name, reason: 'not valid JSON' }); continue; }
      const json = parsed.json;
      if (json && typeof json.per_day === 'object' && json.per_day && json.unique !== undefined) {
        counts.push({ file: name, per_day: json.per_day, unique: json.unique });
        sources.push({ source_id: 'cnt-' + sha256(bytes).slice(0, 12), kind: 'collection_counts', file: name, file_sha256: sha256(bytes), label: null, note: parsed.leading, records: Object.keys(json.per_day).length });
        continue;
      }
      if (Array.isArray(json.days)) {
        const records = A.normalizeFile(name, json, warnings), source_id = 'adv-' + sha256(bytes).slice(0, 12);
        for (const r of records) r.provenance.source_id = source_id;
        realAdvisories.push(...records);
        sources.push({ source_id, kind: 'advisory_list', file: name, file_sha256: sha256(bytes), label: json.label || null, note: json.source || null, records: records.length });
      } else if (json.updated && Array.isArray(json.events)) {
        const c = S.fromJson(name, json, bytes, warnings);
        captures.push(c);
        sources.push({ source_id: 'cap-' + c.file_sha256.slice(0, 12), kind: 'status_snapshot', file: name, file_sha256: c.file_sha256, label: json.label || null, note: json.source || null, records: c.entries.length });
      } else skipped.push({ file: name, reason: 'JSON of unknown shape' });
    } else if (/\.xml$/i.test(file)) {
      const c = S.fromXml(name, bytes.toString('utf8'), warnings);
      captures.push(c);
      sources.push({ source_id: 'cap-' + c.file_sha256.slice(0, 12), kind: 'status_feed_xml', file: name, file_sha256: c.file_sha256, label: null, note: null, records: c.entries.length });
    } else skipped.push({ file: name, reason: 'not an importable capture (only .json and .xml are read)' });
  }
  if (!realAdvisories.length && !captures.length) throw Error('No advisory list or status capture found under --materials.');
  const merged = A.merge(realAdvisories, warnings);
  // Records of a delivery that carry no advisory (and that no other capture supplies), per UTC day.
  const mergedIds = new Set(merged.map(a => a.advisory_id)), notImported = {};
  for (const id of new Set(droppedIds)) if (!mergedIds.has(id)) { const d = `${id.slice(8, 12)}-${id.slice(12, 14)}-${id.slice(14, 16)}`; notImported[d] = (notImported[d] || 0) + 1; }
  // Real records dated after the window (the collection loop ran a few hours past its last day) are real but outside
  // the dataset window: they are listed in outside_window with their source and hash, and not served.
  const inWindow = a => a.date >= config.window.from && a.date <= config.window.to;
  const real = merged.filter(inWindow);
  const outside = merged.filter(a => !inWindow(a)).map(a => ({ advisory_id: a.advisory_id, date: a.date, issued_at: a.issued_at, title: a.title,
    source_id: a.provenance.source_id, source_url: a.provenance.source_url, captured_at: a.provenance.captured_at, raw_sha256: a.provenance.raw_sha256 || null, record_sha256: a.provenance.record_sha256 }));
  if (outside.length) warnings.push(`${outside.length} real advisories are dated outside the window ${config.window.from} to ${config.window.to} (${[...new Set(outside.map(a => a.date))].join(', ')}); listed in outside_window, not served.`);
  // Collection counts reported with the materials, compared per UTC day with the advisory records of the same delivery.
  for (const c of counts) {
    const differ = Object.keys({ ...c.per_day, ...recordLinesPerDay }).sort().filter(d => (c.per_day[d] || 0) !== (recordLinesPerDay[d] || 0));
    warnings.push(differ.length ? `${c.file}: reported per-day counts differ from the advisory records on ${differ.join(', ')}.`
      : `${c.file}: reported per-day counts (${Object.keys(c.per_day).length} days, ${c.unique} unique) match the advisory record lines of every day.`);
  }
  // Captures: one per capture time (a repeated capture time keeps the first file in path order).
  const capByTime = new Map();
  for (const c of captures) { if (capByTime.has(c.captured_at)) warnings.push(`two captures at ${c.captured_at}; kept the first.`); else capByTime.set(c.captured_at, c); }
  const caps = [...capByTime.values()].sort((a, b) => a.captured_at.localeCompare(b.captured_at));

  const generated = B.generate(real, { ...config.generator, fill: config.fill });
  const advisories = [...real, ...generated].sort((a, b) => a.issued_at.localeCompare(b.issued_at) || a.advisory_id.localeCompare(b.advisory_id));
  const ids = new Set();
  for (const a of advisories) { if (ids.has(a.advisory_id)) throw Error(`duplicate advisory id ${a.advisory_id} (a generated day overlaps a real one)`); ids.add(a.advisory_id); }
  A.link(advisories);
  const derived = derive({ advisories, captures: caps, warnings });
  const { events, planned } = derived;
  let reference;
  if (options.airports) {
    const pkg = R.readPackage(options.airports, options.retrieved);
    reference = R.extract(pkg, derived.airports.map(a => ({ code: a.code, canadian: a.country === 'CA' })));
    options.writeReference = () => R.writeExtract(pkg, reference);
  } else reference = R.loadExtract();
  if (!reference) warnings.push('no airport reference extract; only status capture coordinates are used.');
  const airports = R.apply(derived.airports, reference, warnings);

  // ---- checks that stop the import
  const problems = [];
  const codes = new Set(airports.map(a => a.code));
  for (const e of events) if (e.airport && !codes.has(e.airport)) problems.push(`event ${e.event_id} names airport ${e.airport} outside the catalog`);
  for (const a of advisories) for (const id of [...a.links.replaces, ...a.links.cancels]) if (!ids.has(id)) problems.push(`advisory ${a.advisory_id} links to unknown ${id}`);
  for (const e of events) if (e.provenance.kind === 'generated' && ['ground_stop', 'closure', 'deicing'].includes(e.kind)) problems.push(`generated ${e.kind} ${e.event_id}`);
  for (const a of real) if (a.date < config.window.from || a.date > config.window.to) problems.push(`real advisory ${a.advisory_id} outside the window ${config.window.from} to ${config.window.to}`);
  const rep = B.repetition(generated);
  if (generated.length > config.limits.max_generated_advisories) problems.push(`generated set has ${generated.length} advisories (limit ${config.limits.max_generated_advisories})`);
  // A set in which no masked text repeats passes whatever its size (four distinct texts are each a quarter of the set).
  if ((rep.top_masked_share > config.limits.max_top_masked_share && rep.distinct_masked_texts < rep.records) || rep.exact_duplicates) problems.push(`generated texts repeat a template too often: ${JSON.stringify(rep)}`);
  if (problems.length) throw Error('Import checks failed:\n- ' + problems.join('\n- '));

  // ---- coverage per UTC day of the window
  const days = [];
  for (let t = ms(config.window.from + 'T00:00:00Z'); t <= ms(config.window.to + 'T00:00:00Z'); t += DAY_MS) {
    const d = iso(t).slice(0, 10);
    const ra = real.filter(a => a.date === d).length, ga = generated.filter(a => a.date === d).length;
    const cs = caps.filter(c => c.captured_at.slice(0, 10) === d).length;
    const ev = events.filter(e => e.start.slice(0, 10) === d);
    const zero = (config.source_zero_days || {})[d];
    const reported = counts.length ? counts[0].per_day[d] ?? 0 : null;
    days.push({ date: d, real_advisories: ra, generated_advisories: ga, captures: cs, feed_polls_indexed: feedPolls.filter(p => p.polled_at.slice(0, 10) === d).length,
      real_events: ev.filter(e => e.provenance.kind === 'real').length,
      generated_events: ev.filter(e => e.provenance.kind === 'generated').length,
      status: ra || cs ? 'real' : ga ? 'generated_fill' : d > config.fill.to ? 'not_collected_yet' : 'missing',
      ...(reported !== null ? { final_collection_advisories: reported, final_collection_not_imported: notImported[d] || 0 } : {}),
      ...(zero ? { source_zero_return: true, source_note: zero } : {}) });
  }
  // Feed polls: each indexed poll is matched with a delivered XML capture by the SHA-256 of the saved response.
  const xmlByHash = new Set(caps.filter(c => c.format === 'feed-xml').map(c => c.file_sha256));
  const feed_index = feedPolls.sort((a, b) => a.polled_at.localeCompare(b.polled_at)).map(p => ({ ...p, xml_delivered: xmlByHash.has(p.file_sha256) }));
  return {
    schema: 'nam.corpus.v1', dataset_id: config.dataset_id, window: config.window,
    note: 'Real records keep their source; generated records carry provenance.kind generated with generator, version and seed. See dataset/README.md.',
    sources, skipped,
    captures: caps.map(c => ({ capture_id: 'cap-' + c.captured_at.replace(/[-:]/g, '').replace(/\.\d+/, ''), captured_at: c.captured_at, format: c.format, source_url: c.source_url,
      source_note: c.source_note, file_sha256: c.file_sha256, entries: c.entries.length, en_route_active: c.en_route_active, afp_active: c.afp_active, announcements: c.announcements })),
    generation: { generator: B.GENERATOR, version: config.generator.version, seed: config.generator.seed, fill: config.fill, per_day: config.generator.per_day,
      days_filled: [...new Set(generated.map(a => a.date))].length, advisories: generated.length, repetition: rep },
    coverage: { time_basis: 'UTC calendar day (advisory dates are UTC)', days },
    airport_reference: reference ? { ...reference.source, matched: Object.values(reference.airports).filter(Boolean).length,
      not_found: Object.entries(reference.airports).filter(([, v]) => !v).map(([k]) => k), max_delta_deg: R.MAX_DELTA_DEG } : null,
    import_notes: warnings,
    feed_index, outside_window: outside,
    airports, advisories, events, planned
  };
}
// One record per line, so a changed record shows as a one-line diff.
function serialize(corpus) {
  const parts = Object.entries(corpus).map(([k, v]) => Array.isArray(v) && ['advisories', 'events', 'planned', 'airports', 'import_notes', 'captures', 'sources', 'feed_index', 'outside_window'].includes(k)
    ? `${JSON.stringify(k)}: [\n${v.map(x => JSON.stringify(x)).join(',\n')}\n]` : `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return `{\n${parts.join(',\n')}\n}\n`;
}
function main() {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const given = process.argv.flatMap((a, i) => (a === '--materials' && process.argv[i + 1] ? [process.argv[i + 1]] : []));
  const materials = given.length ? given : materialsFromEnv();
  const out = path.resolve(arg('--out') || path.join(ROOT, 'dataset/corpus.json'));
  if (!materials.length || !materials.every(m => fs.existsSync(m))) { console.error('Give the collected materials directories with --materials (or NAM_MATERIALS).'); process.exit(2); }
  let corpus;
  const options = { airports: arg('--airports') && path.resolve(arg('--airports')), retrieved: arg('--airports-retrieved') };
  if (options.airports && process.argv.includes('--check')) { console.error('--airports writes the reference extract; run it without --check.'); process.exit(2); }
  try { corpus = build(materials.map(m => path.resolve(m)), CONFIG, options); } catch (e) { console.error(e.message); process.exit(1); }
  const text = serialize(corpus);
  const summary = `${corpus.advisories.length} advisories (${corpus.advisories.filter(a => a.provenance.kind === 'real').length} real, ${corpus.generation.advisories} generated), ` +
    `${corpus.events.length} events, ${corpus.planned.length} planned, ${corpus.airports.length} airports (${corpus.airports.filter(a => a.lat !== null).length} with coordinates), ${corpus.captures.length} captures, ${corpus.feed_index.length} indexed feed polls, ${corpus.outside_window.length} outside the window, ${corpus.import_notes.length} import notes, ${corpus.skipped.length} files skipped`;
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === text;
    console.log((same ? 'Dataset is up to date: ' : 'Dataset differs from a rebuild: ') + summary);
    process.exit(same ? 0 : 1);
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  if (options.writeReference) { options.writeReference(); console.log(`Wrote ${path.relative(process.cwd(), R.EXTRACT)} from ${corpus.airport_reference.package} ${corpus.airport_reference.version}`); }
  console.log(`Wrote ${path.relative(process.cwd(), out)}: ${summary}`);
}
// NAM_MATERIALS: one directory, or several separated by the platform's path delimiter.
function materialsFromEnv() { return (process.env.NAM_MATERIALS || '').split(path.delimiter).filter(Boolean); }
if (require.main === module) main();
module.exports = { build, serialize, materialsFromEnv };

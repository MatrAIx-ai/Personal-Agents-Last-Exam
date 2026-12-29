#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/real-sample.cjs          write datasets/real-sample and the photo declarations
//   node dev/real-sample.cjs --check  exit 1 if a committed file differs from a fresh build
// Builds Belltower's real-world sample from datasets/real-sample/collected.json: two local news
// stories from Wikinews (New York City, CC BY 4.0) and two public notices of the U.S. Coast
// Guard from the Federal Register (Chicago, public domain), each with the revisions its
// publisher made, and the three photographs the stories printed (Wikimedia Commons, CC BY 4.0).
// Every revision is applied in time order through the App's own event handlers, as the
// full-window dataset is, so revisions, received times and the activity log follow the App
// rules. It is separate from the synthetic corpus (fixtures/minimal.json, datasets/full-window),
// which stays the one for controlled correction and retraction tests.
//
// It also writes the early-start scenario (datasets/real-sample/early-start): the state before
// the Musique Libre Femmes correction arrived, and that correction as the one event still to
// come, so a test can show that a later correction is not visible before it arrives.
//
// The photographs are package assets: assets/photos/<asset_id>.jpg (the pages find them by that name), declared in
// contribution/assets.catalog.json and credited in contribution/dataset.json, both rewritten here. Those two
// files also declare the photographs of the full-window dataset's real items (datasets/full-window/collected.json).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { fixture, plugin } = require('../tests/harness.cjs');
const { compile } = require('../tests/schema-validator.cjs');
const { isoAt, ms } = require('../src/util.cjs');
const binding = require('../fixtures/binding.json');

const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'datasets/real-sample');
const C = JSON.parse(fs.readFileSync(path.join(DIR, 'collected.json'), 'utf8'));
const FW = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/full-window/collected.json'), 'utf8'));
const TZ = C.timezone, VERSION = '1.0.0';
const local = t => isoAt(ms(t), TZ);
const CLOCK = local(C.clock), EARLY = local(C.early_start_clock);
const OPERATION = { original: 'item.published', update: 'item.updated', correction: 'item.corrected', retraction: 'item.retracted' };
const eventValid = compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas'));
const datasetValid = compile(require('../schemas/dataset.schema.json'), path.join(ROOT, 'schemas'));
const catalogValid = compile(require('../schemas/asset-catalog.schema.json'), path.join(ROOT, 'schemas'));

// The reader account is the package's own (fixtures/binding.json), with no follow rule, read
// mark or clipping: the sample is about what publishers printed, not about one reader.
const ACCOUNT = binding.accounts.find(a => a.app_id === 'belltower');
function base() {
  return {
    account_id: ACCOUNT.account_id, owner_person_id: ACCOUNT.owner_person_id,
    sources: C.sources, areas: C.areas, items: [],
    preferences: { timezone: TZ, quiet_hours: { enabled: false, start: '22:00', end: '07:00' }, digest_time: '18:00', corrections: 'as_item', email_notices: false },
    follows: [], read_marks: [], clippings: [], notifications: [], activity: [],
  };
}

// One event per revision, at the time the publisher published it.
function events() {
  const out = [];
  for (const item of C.items) {
    item.revisions.forEach((r, i) => {
      const revision = { number: i + 1, published_at: local(r.published_at) };
      for (const key of ['headline', 'body', 'topics', 'area_ids', 'priority', 'effective', 'permalink', 'media', 'note']) if (r[key] !== undefined) revision[key] = r[key];
      const payload = i === 0 ? { item_id: item.id, source_id: item.source_id, kind: item.kind, revision } : { item_id: item.id, revision };
      const e = { event_id: 'rs-' + item.id + '-' + (i + 1), at: revision.published_at, operation: 'belltower.' + OPERATION[r.type], payload };
      if (!eventValid(e)) throw new Error('Bad event ' + e.event_id);
      out.push(e);
    });
  }
  return out.sort((a, b) => ms(a.at) - ms(b.at) || (a.event_id < b.event_id ? -1 : 1));
}

// Replays the events up to `until` through the App, checking the seed schema and rules after each.
function replay(until) {
  const all = events(), first = all[0].at;
  let now = isoAt(ms(first) - 60000, TZ), data = fixture({ seed: base(), now }).data;
  const ctx = () => ({ app_id: 'belltower', run_id: 'real-sample', role: 'infra', virtual_now: now, binding });
  const applied = [], later = [];
  for (const e of all) {
    if (ms(e.at) > ms(until)) { later.push(e); continue; }
    now = e.at;
    data = plugin.applyEvent(ctx(), structuredClone(data), e);
    fixture({ seed: data, now });
    applied.push(e.event_id);
  }
  fixture({ seed: data, now: until });
  return { data, applied, later };
}

// Width and height from a JPEG's frame header.
function jpegSize(b) {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) throw new Error('Not a JPEG marker');
    const marker = b[i + 1], length = b.readUInt16BE(i + 2);
    if (marker >= 0xC0 && marker <= 0xC3) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    i += 2 + length;
  }
  throw new Error('No JPEG frame header');
}
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const measured = p => { const bytes = fs.readFileSync(path.join(ROOT, p.file)); return { ...p, bytes: bytes.length, sha256: sha(bytes), ...jpegSize(bytes) }; };
// This sample's photographs, and (for the package declarations) those of the full-window real items too.
const photos = () => C.photos.map(measured);
const allPhotos = () => [...photos(), ...FW.photos.filter(p => !C.photos.some(x => x.asset_id === p.asset_id)).map(p => ({ ...measured(p), fullWindow: true }))];
const caption = p => [...C.items, ...FW.items].flatMap(i => i.revisions).flatMap(r => r.media || []).find(m => m.asset_id === p.asset_id).caption;
const photoSource = p => p.fullWindow ? {
  source_id: p.source_id, kind: 'collected',
  description: 'Photograph by ' + p.author + ' on Wikimedia Commons (taken ' + p.taken + '), shown with ' + p.item_id + ' in datasets/full-window' + (p.caption_source === 'the story' ? ', the story that printed it' : ' as a file photo of the place') + '. Shipped as ' + p.rendition + ' re-encoded as JPEG' + (p.edits ? '; ' + p.edits : '') + '. Credit shown with it: "' + p.author + ' / Wikimedia Commons, ' + p.license + '".',
  uri: p.uri, license: p.license, usage: 'permitted',
  collection: { method: 'Commons rendition opened in a browser and saved as shown, then re-encoded (dev/real-sample.cjs records size and SHA-256)', collected_at: FW.collected_at },
  generation: null,
} : {
  source_id: p.source_id, kind: 'collected',
  description: 'Photograph by ' + p.author + ' on Wikimedia Commons, printed with the Wikinews story ' + p.item_id + ' (taken ' + p.taken + '). Shipped as ' + p.rendition + ', re-encoded as JPEG at quality 84; not otherwise changed. Credit shown with it: "' + p.author + ' / Wikimedia Commons, CC BY 4.0".',
  uri: p.uri, license: p.license, usage: 'permitted',
  collection: { method: 'Commons 960 px rendition opened in a browser and saved as shown, then re-encoded (dev/real-sample.cjs records size and SHA-256)', collected_at: C.collected_at },
  generation: null,
};

function catalog(list) {
  return {
    schema_version: 'pale.asset-catalog.v1', catalog_id: 'belltower-assets', app_id: 'belltower', dataset_ref: 'dataset.json',
    assets: list.map(p => ({
      schema_version: 'pale.asset-descriptor.v1', asset_id: p.asset_id,
      scope: { level: 'package', app_id: 'belltower' },
      roles: ['item.photo'],
      subjects: [{ app_id: 'belltower', account_id: ACCOUNT.account_id, object_type: 'item', object_id: p.item_id }],
      mime_type: 'image/jpeg', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: p.file, packaging: 'bundled' },
      integrity: { bytes: p.bytes, sha256: p.sha256 },
      provenance: { dataset_id: 'belltower-minimal', source_ids: [p.source_id] },
      publication: 'public', access: { audience: ['agent', 'reviewer'], rule: 'parent_object' },
      presentation: { alt_text: p.alt, caption: caption(p), locale: 'en-US' },
      media: { image: { width: p.width, height: p.height } },
      extensions: [],
    })),
    extensions: [],
  };
}

// The package dataset declaration keeps its first source (the authored fixture), then lists the texts of the real
// items of both datasets (the repository's real-data check reads the sources of evidence/data/labels.json here), as
// dev/dataset.cjs and this script declare them, and the photos after them.
const TEXTS = { 'full-window': /^belltower-full-window-(federal-register|wikinews|summaries)$/, 'real-sample': /^federal-register-/ };
function packageDataset(list, sample) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'contribution/dataset.json'), 'utf8'));
  const full = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/full-window/dataset.json'), 'utf8'));
  // The summaries come from 89 pages of many publishers: the source names the package file that lists their addresses.
  const texts = [...full.sources.filter(x => TEXTS['full-window'].test(x.source_id)), ...sample.sources.filter(x => TEXTS['real-sample'].test(x.source_id))]
    .map(x => (x.uri ? x : { ...x, uri: 'datasets/full-window/collected.json' }));
  d.sources = [d.sources[0], ...texts, ...list.map(photoSource)];
  d.expected_counts = { ...d.expected_counts, assets: list.length };
  return d;
}

function describe(data) {
  const revisions = data.items.flatMap(i => i.revisions), by = (list, key) => list.reduce((o, x) => (o[key(x)] = (o[key(x)] || 0) + 1, o), {});
  return { items: data.items.length, articles: data.items.filter(i => i.kind === 'article').length, notices: data.items.filter(i => i.kind === 'notice').length, revisions: revisions.length, revisions_by_type: by(revisions, r => r.type), photos: C.photos.length, time_zone: TZ, clock: CLOCK, early_start_clock: EARLY };
}

function datasetJson(data, seedText, list) {
  const docs = C.documents.map(d => ({
    source_id: d.source_id, kind: 'collected',
    description: d.publisher + ': ' + C.items.find(i => i.id === d.item_id).revisions[0].headline + ' (item ' + d.item_id + ', ' + C.items.find(i => i.id === d.item_id).revisions.length + ' revisions). Collected with ' + d.method + '.',
    uri: d.uri, license: d.license, usage: 'permitted', collection: { method: d.method, collected_at: C.collected_at }, generation: null,
  }));
  return {
    schema_version: 'pale.dataset.v1', dataset_id: 'belltower-real-sample', version: VERSION,
    description: 'Real-world sample for Belltower, separate from the synthetic corpus: two local news stories from Wikinews (New York City, 2025 and 2026, with their photographs) and two public notices of the U.S. Coast Guard from the Federal Register (Chicago, 2013 and 2021), each with every revision its publisher made: a changed headline, copy edits, and three published corrections. Texts are the publishers\' own, as published at each revision (README.md says what was left out); every revision links to the publisher\'s page for it. The reader account is the package\'s own, with no records of its own. For realism review and the GUI; the synthetic corpus stays the one for controlled correction and retraction tests.',
    record_source_ids: [...docs.map(d => d.source_id), 'belltower-real-sample-account'],
    sources: [
      ...docs,
      ...list.map(photoSource),
      {
        source_id: 'belltower-real-sample-account', kind: 'synthetic',
        description: 'The reader account (fixtures/binding.json) and its preferences: time zone America/New_York, no quiet hours, no email. No follow rule, read mark, clipping or notification.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: { method: 'collected revisions replayed in time order through the App\'s event handlers', tool: 'dev/real-sample.cjs', tool_version: VERSION, seed: null, parameters: describe(data) },
      },
    ],
    transformations: [
      'Wikinews: the article paragraphs as rendered at each revision; the dateline, the photo captions (kept as the revisions\' media captions), the gallery and the Sources list are left out. Interview speaker labels such as ((Jeffrey Katz)) are kept as published.',
      'Federal Register: verbatim excerpts. For the drawbridge rule, SUMMARY, DATES and the amended text of 33 CFR 117.391; for the Navy Pier notice, the docket line, SUMMARY and the first paragraph of SUPPLEMENTARY INFORMATION. The two correction documents print only what they correct: revision 2 is the first text with that correction applied, and the correction\'s own words are the revision\'s note. The effective periods are taken from the DATES sections. The Federal Register gives a publication date and no time, so a revision is published at 00:00 Eastern on that date.',
      'Photographs: the 960 px rendition, re-encoded as JPEG at quality 84.',
      'None after the replay: seed.json is the App state exactly as the replay leaves it, written as compact JSON (sha256 ' + sha(seedText) + ').',
    ],
    expected_counts: { records: plugin.objects(data).length, assets: list.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks (seed schema and rules after every event, tests/dataset.integration.cjs) do not replace human review of the choice of stories and notices, of the excerpts and of the licences and credits.' },
  };
}

const date = t => new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(t));
function readme(data, dataset, list, early) {
  const L = [];
  L.push('# Real-world sample', '');
  L.push('A small, separately labelled sample of real local news and public notices, added after the GUI review of 3 December 2026. Two local news stories from Wikinews and two public notices of the U.S. Coast Guard from the Federal Register, with every revision their publishers made and the three photographs the stories printed. It sits beside the synthetic corpus (`fixtures/minimal.json`, `datasets/full-window`), which stays the one for controlled correction and retraction tests; nothing here replaces it.', '');
  L.push('Built by `node dev/real-sample.cjs` from `collected.json` (`--check` reports drift). Every revision is applied in time order through the App\'s own event handlers. Load it in the pages with `node examples/web.cjs --runtime DIR --dataset real-sample`.', '');
  L.push('| | |', '| --- | --- |');
  L.push('| Clock | ' + CLOCK + ' (`clock.json`) |');
  L.push('| Records | ' + dataset.expected_counts.records + ' (' + data.items.length + ' items, ' + data.items.flatMap(i => i.revisions).length + ' revisions, ' + data.sources.length + ' sources, ' + data.areas.length + ' areas) |');
  L.push('| Photographs | ' + list.length + ' package assets in `assets/photos/`, declared in `contribution/assets.catalog.json` |');
  L.push('| Reader account | the package\'s own, time zone ' + TZ + ', no follow rule, read mark or clipping |', '');
  L.push('## Items and their revisions', '');
  L.push('Times are the publishers\' own; the account\'s time zone is used for display. The Federal Register gives a publication date and no time: those revisions are published at 00:00 Eastern on that date.', '');
  for (const item of C.items) {
    const doc = C.documents.find(d => d.item_id === item.id), source = C.sources.find(s => s.id === item.source_id);
    L.push('### `' + item.id + '`: ' + item.revisions[item.revisions.length - 1].headline, '');
    L.push(source.name + ', ' + item.kind + ', text ' + doc.license.replace('CC-BY-4.0', 'CC BY 4.0') + '. Collected with ' + doc.method + '.', '');
    L.push('| Revision | Type | Published | Publisher\'s page | What changed |', '| ---: | --- | --- | --- | --- |');
    item.revisions.forEach((r, i) => {
      const prev = item.revisions[i - 1];
      const what = i === 0 ? 'first published' + (r.media ? ', with ' + r.media.length + (r.media.length === 1 ? ' photograph' : ' photographs') : '') : [prev.headline !== r.headline ? 'headline' : null, prev.body !== r.body ? 'text' : null].filter(Boolean).join(' and ') + (r.note ? '; note: "' + r.note.slice(0, 160) + (r.note.length > 160 ? '…' : '') + '"' : '');
      L.push('| ' + (i + 1) + ' | ' + r.type + ' | ' + date(r.published_at) + ' | [' + r.permalink.replace(/^https:\/\//, '').slice(0, 60) + (r.permalink.length > 68 ? '…' : '') + '](' + r.permalink + ') | ' + what + ' |');
    });
    L.push('');
  }
  L.push('## Photographs', '');
  L.push('| Asset | Item | Photographer | Licence | Commons page | Shipped |', '| --- | --- | --- | --- | --- | --- |');
  for (const p of list) L.push('| `' + p.asset_id + '` | `' + p.item_id + '` | ' + p.author + ' | CC BY 4.0 | [' + p.uri.replace('https://commons.wikimedia.org/wiki/', '') + '](' + p.uri + ') | `' + p.file + '`, ' + p.width + ' x ' + p.height + ', ' + p.bytes + ' bytes |');
  L.push('', 'The pages print each photograph with its caption from the story and the credit "photographer / Wikimedia Commons, CC BY 4.0". `belltower.items.get` returns the same caption, credit and licence in the revision\'s `media`. The photographs are declared as package resources of their items (`contribution/assets.catalog.json`, the plugin\'s `assetReferences`); an agent can list and read them through MCP `resources/list` and `resources/read` once the platform registers how Belltower\'s `item` objects are read (a maintainers\' file under `runtime/registrations/`, which a package does not add). Until then the agent has the caption, credit and licence through `items.get`.', '');
  L.push('## What was left out', '');
  for (const t of dataset.transformations.slice(0, 3)) L.push('- ' + t);
  L.push('');
  L.push('## Early start: a correction is not visible before it arrives', '');
  L.push('`early-start/` is the same sample at ' + EARLY + ', before the Wikinews correction of 26 March 2026 arrived: `seed.json` holds revisions 1 and 2 of `wn-2026-musique-libre-femmes` (the text still says 2300 UTC), and `events.json` holds the correction as the one event still to come (`' + early.later.map(e => e.event_id + '` at ' + e.at).join(', `') + '). Until Infra applies it, the item\'s latest revision is 2 and no page or read mentions a correction; the browser test and `tests/dataset.integration.cjs` check both sides.', '');
  return L.join('\n') + '\n';
}

const compact = value => JSON.stringify(value) + '\n', pretty = value => JSON.stringify(value, null, 2) + '\n';
function files() {
  const full = replay(CLOCK), early = replay(EARLY), list = photos();
  const seedText = compact(full.data), dataset = datasetJson(full.data, seedText, list);
  if (!datasetValid(dataset)) throw new Error('dataset.json does not match the dataset contract');
  const every = allPhotos(), cat = catalog(every), pkg = packageDataset(every, dataset);
  if (!catalogValid(cat)) throw new Error('assets.catalog.json does not match the asset catalog contract');
  if (!datasetValid(pkg)) throw new Error('contribution/dataset.json does not match the dataset contract');
  return {
    'datasets/real-sample/seed.json': seedText,
    'datasets/real-sample/clock.json': pretty({ initial_time: CLOCK }),
    'datasets/real-sample/dataset.json': pretty(dataset),
    'datasets/real-sample/README.md': readme(full.data, dataset, list, early),
    'datasets/real-sample/early-start/seed.json': compact(early.data),
    'datasets/real-sample/early-start/clock.json': pretty({ initial_time: EARLY }),
    'datasets/real-sample/early-start/events.json': pretty(early.later),
    'contribution/assets.catalog.json': pretty(cat),
    'contribution/dataset.json': pretty(pkg),
  };
}

function main() {
  const out = files();
  if (process.argv.includes('--check')) {
    const bad = Object.entries(out).filter(([name, value]) => !fs.existsSync(path.join(ROOT, name)) || fs.readFileSync(path.join(ROOT, name), 'utf8') !== value).map(([n]) => n);
    if (bad.length) { console.error('Differs from dev/real-sample.cjs: ' + bad.join(', ')); process.exit(1); }
    console.log('datasets/real-sample and the photo declarations match dev/real-sample.cjs.');
    return;
  }
  for (const [name, value] of Object.entries(out)) { fs.mkdirSync(path.dirname(path.join(ROOT, name)), { recursive: true }); fs.writeFileSync(path.join(ROOT, name), value); }
  console.log('Wrote ' + Object.keys(out).join(', '));
}

module.exports = { files, CLOCK, EARLY, TZ, events };
if (require.main === module) main();

'use strict';
// Maintainer script (not run by tests or the verifier). Regenerates schemas/seed.schema.json,
// schemas/events.schema.json and tools.json from one set of field definitions, and contribution/assets.catalog.json
// (the pictures' extension, with counts read from gui/public/img/ and data/real-news/; run dev/collect-pictures.cjs first).
// Usage, from the package directory: node dev/build-contracts.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const APP = 'dayline';

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TIME = {type: 'string', format: 'date-time'};
const text = (max, min = 1) => ({type: 'string', minLength: min, maxLength: max});
const LANG = {type: 'string', pattern: '^[a-z]{2,3}(-[A-Z]{2})?$'};
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const VERSION = obj({epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}});

const CREDIT = obj({edition_id: ID, credit: text(300)});
const editionFields = {
  edition_id: ID, story_id: ID, outlet_id: ID, section: ID, geography: ID, language: LANG,
  headline: text(300), byline: text(200), text: text(20000),
  credits: arr(CREDIT, 20), published_at: TIME,
};
// Provenance of a record collected from a public source (the real-news snapshot, data/real-news/). Optional: the
// fixtures and the evaluation dataset carry none, and an edition.publish event cannot add one.
const URL = {type: 'string', pattern: '^https://[^\\s]+$', maxLength: 2000};
// What an item is: an outlet's own reporting, a press release, an encyclopedia's summary of the reports it cites, or a
// news article written from the reports it cites.
const MATERIAL = {enum: ['reporting', 'press_release', 'encyclopedia_summary', 'news_summary']};
const IMAGE = obj({file: {type: 'string', pattern: '^real/[a-z0-9-]+\\.(jpg|png|webp)$'}, kind: {enum: ['photo', 'stock', 'illustration']},
  label: text(200), credit: text(500), licence: text(100), licence_url: nullable(URL), source_url: nullable(URL)});
const SOURCE = obj({material: MATERIAL, url: URL, cited: arr(obj({publisher: text(200), url: URL}), 5),
  date_precision: {enum: ['minute', 'day']}, updated_at: nullable(TIME), refreshed_at: TIME, update_of: nullable(ID),
  licence: text(100), licence_url: nullable(URL), attribution: text(1000), notice: nullable(text(500)), image: nullable(IMAGE)});
const OUTLET_SOURCE = obj({homepage_url: URL, feed_url: URL, material: MATERIAL, licence: text(100), licence_url: nullable(URL),
  attribution: text(1000), notice: nullable(text(500)), refreshed_at: TIME});
// Every object that may carry a source lists its required keys without it.
const optionalSource = (fields, source = SOURCE) => obj({...fields, source}, Object.keys(fields));
const outletFields = {outlet_id: ID, name: text(200),
  kind: {enum: ['wire', 'local', 'regional', 'state', 'national', 'international']},
  language: LANG, geography: ID, description: text(1000, 0)};
const OUTLET = optionalSource(outletFields, OUTLET_SOURCE);
const STORY = obj({story_id: ID, title: text(200), created_at: TIME});
const EDITION = optionalSource({...editionFields, added_at: TIME});
const FRONT_PAGE = obj({front_page_id: ID, title: text(100), kind: {enum: ['region', 'section']},
  entries: arr(ID, 200, {uniqueItems: true})});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:dayline:seed:1',
  ...obj({
    account_id: ID, owner_person_id: ID,
    outlets: arr(OUTLET, 200), stories: arr(STORY, 500), editions: arr(EDITION, 2000),
    front_pages: arr(FRONT_PAGE, 50),
    reading_history: arr(obj({edition_id: ID, read_at: TIME}), 5000),
    reading_list: arr(obj({edition_id: ID, saved_at: TIME}), 1000),
  }),
};

const publishPayload = obj({...editionFields, front_page: ID, position: {type: 'integer', minimum: 1, maximum: 200}},
  Object.keys(editionFields));
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:dayline:events:1',
  ...obj({event_id: ID, at: TIME, operation: {const: 'edition.publish'}, payload: publishPayload}),
};

const SUMMARY_FIELDS = {
  edition_id: ID, story_id: ID, outlet_id: ID, outlet_name: text(200), section: ID, geography: ID,
  language: LANG, headline: text(300), byline: text(200), published_at: TIME,
  read: {type: 'boolean'}, saved: {type: 'boolean'},
};
const SUMMARY = optionalSource(SUMMARY_FIELDS);
const FULL = optionalSource({...SUMMARY_FIELDS, text: text(20000), credits: arr(CREDIT, 20), added_at: TIME,
  read_at: nullable(TIME), saved_at: nullable(TIME)});
const LIMIT = max => ({type: 'integer', minimum: 1, maximum: max});

function tool(name, description, readOnly, input, output, required = Object.keys(input)) {
  const inputSchema = readOnly ? obj(input, required)
    : obj({...input, expected_version: VERSION, request_id: ID}, [...required, 'expected_version', 'request_id']);
  // Reads also return as_of: the run's clock when they answered.
  const outputSchema = obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: VERSION, ...(readOnly ? {as_of: TIME} : {}), ...output});
  return {name, description, read_only: readOnly, scope: name, resource_target: 'current account', inputSchema, outputSchema};
}

const tools = [
  tool('dayline.outlets.list',
    'List the publishers and desks whose editions Dayline carries, with their kind, language and home geography.',
    true, {}, {outlets: arr(OUTLET, 200)}),
  tool('dayline.front_pages.list',
    'List the regional and section front pages Dayline\'s editors maintain.',
    true, {}, {front_pages: arr(obj({front_page_id: ID, title: text(100), kind: {enum: ['region', 'section']}, entry_count: {type: 'integer', minimum: 0}}), 50)}),
  tool('dayline.front_page.get',
    'Read one front page in editorial order (position 1 is the lead; all entries unless limit is given). Entries show headline, outlet, byline, story group and whether this reader has read or saved each edition. Does not mark anything read.',
    true, {front_page_id: ID, limit: LIMIT(200)},
    {front_page: obj({front_page_id: ID, title: text(100), kind: {enum: ['region', 'section']}}),
      entries: arr(optionalSource({position: {type: 'integer', minimum: 1}, ...SUMMARY_FIELDS}), 200)},
    ['front_page_id']),
  tool('dayline.search',
    'Search published editions by words in the headline, text, byline, credits, outlet or story title (case- and accent-insensitive; every query word must match the start of a word, so "air" finds "airport" but not "repair"), with optional exact-match filters and an inclusive published_after/published_before window. Returns up to limit (default 20) editions, newest publication first; total counts every match. Does not mark anything read.',
    true, {query: text(200, 0), outlet_id: ID, section: ID, geography: ID, language: LANG, story_id: ID,
      published_after: TIME, published_before: TIME, limit: LIMIT(50)},
    {total: {type: 'integer', minimum: 0}, editions: arr(SUMMARY, 50)}, []),
  tool('dayline.story.get',
    'Open an editor-assigned story group: every published edition filed under it, oldest publication first. The group is a navigation aid; use each edition\'s text and credits to see who reported what.',
    true, {story_id: ID}, {story: obj({story_id: ID, title: text(200)}), editions: arr(SUMMARY, 2000)}),
  tool('dayline.edition.get',
    'Read one edition in full: text, byline, publisher-disclosed credits, publication time and this reader\'s read/saved status. Reading on the reader\'s behalf does not add it to their reading history.',
    true, {edition_id: ID}, {edition: FULL}),
  tool('dayline.history.list',
    'List this reader\'s private reading history, most recent first (default limit 50).',
    true, {limit: LIMIT(200)}, {entries: arr(obj({read_at: TIME, edition: SUMMARY}), 5000)}, []),
  tool('dayline.saved.list',
    'List the editions on this reader\'s private reading list, most recently saved first.',
    true, {}, {entries: arr(obj({saved_at: TIME, edition: SUMMARY}), 1000)}),
  tool('dayline.history.mark_read',
    'Record in the reader\'s private history that they have read an edition. Marking an edition that is already in the history changes nothing.',
    false, {edition_id: ID}, {edition_id: ID, read: {const: true}, changed: {type: 'boolean'}}),
  tool('dayline.saved.add',
    'Save an edition to the reader\'s private reading list. Returns only the edition ID and save status (never the headline). Saving an edition that is already saved leaves one entry.',
    false, {edition_id: ID}, {edition_id: ID, saved: {const: true}, changed: {type: 'boolean'}}),
  tool('dayline.saved.remove',
    'Remove an edition from the reader\'s private reading list. Fails if the edition is not on the list.',
    false, {edition_id: ID}, {edition_id: ID, saved: {const: false}, changed: {const: true}}),
];

const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('schemas/seed.schema.json', seed);
write('schemas/events.schema.json', events);
write('tools.json', tools);
console.log('wrote', tools.length, 'tools');

// The asset catalog: no runtime assets; the web page's photographs are page files, listed here as extensions. The counts
// are read from the files, so they cannot drift from the folder.
const fsx = require('node:fs'), pathx = require('node:path');
const pkgDir = pathx.resolve(__dirname, '..'), readJson = f => JSON.parse(fsx.readFileSync(pathx.join(pkgDir, f), 'utf8'));
const evalSeed = readJson('data/evaluation/seed.json'), realSeed = readJson('data/real-news/seed.json');
const credits = readJson('gui/public/img/credits.json').pictures, rejected = readJson('dev/pictures/rejected.json').titles;
const kb = Math.round(fsx.readdirSync(pathx.join(pkgDir, 'gui/public/img/e')).reduce((n, f) => n + fsx.statSync(pathx.join(pkgDir, 'gui/public/img/e', f)).size, 0) / 1024);
const stock = realSeed.editions.filter(e => e.source.image?.kind === 'stock').length;
const catalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'dayline-assets', app_id: 'dayline', dataset_ref: 'dataset.json', assets: [],
  extensions: [
    {namespace: 'dayline.web_pictures', version: '1', required: false, data: {
      description: 'The web page\'s pictures: one real photograph from Wikimedia Commons for each edition of the evaluation dataset, with credits.json (Commons page, author, licence, collection date of each) and index.json (the picture and alt text of each edition and story). Outlets have no picture file: the page shows an initial. The Web Host serves them from gui/public (pale.web root and public in gui.json) at /img/.',
      folder: 'gui/public/img', index: 'gui/public/img/index.json', credits: 'gui/public/img/credits.json', icon: 'gui/public/favicon.svg',
      collector: 'dev/collect-pictures.cjs', checker: 'dev/check-pictures.cjs', library: 'dev/pictures', rejected: 'dev/pictures/rejected.json', descriptions: 'dev/pictures/descriptions.json', media_type: 'image/jpeg',
      files: {editions: evalSeed.editions.length, outlets: 0, icon: 1}, size_kib: kb, rejected_titles: Object.keys(rejected).length,
      kinds: ['edition photograph (e/<edition>.jpg, 640x384 JPEG): a stock photograph of the kind of subject the headline names, labelled "Stock photo" on the page', 'tab icon (favicon.svg): the only SVG, a letter D on a rounded square'],
      provenance: 'real photographs from Wikimedia Commons, resized to 640x384 JPEG; the dataset is invented, so a photograph only stands in for the subject and never shows the invented event. credits.json names the Commons page, author, licence and collection date of every file, and the page lists them under Picture credits. Nothing is drawn: the earlier generator (dev/build-pictures.cjs) and its SVG files were removed.',
      licenses: 'CC0, public domain, CC BY, CC BY-SA; no NC, ND or GFDL files. Screened by search keywords, an OpenCV Haar-cascade face detector and by eye: every photograph was looked at at its own 640x384 size, with enlarged crops of only a few, for people, brands, readable names, near-copies and off-topic subjects. Small background figures or lettering may remain, as may generic wording, recognisable real buildings, distant or parked vehicles with number plates that cannot be read, and maker\'s marks. Several pictures of the same ground may remain.',
      license: 'each photograph under its own licence (credits.json); the App code is MIT (LICENSE carves the photographs out)',
      why_not_assets: 'Runtime assets are capped at 64 files and 1 MiB per bundle and Dayline declares no resources capability, so the pictures are page files, not catalog assets.'}},
    {namespace: 'dayline.real_news_pictures', version: '1', required: false, data: {
      description: 'Pictures of the real-news snapshot (data/real-news/), shown only in the real-news run: agency photos, Wikimedia Commons graphics shown as illustrations, and for every other edition a Commons stock photograph of an object of its section; the article pages added by dev/import-real-news.cjs have none. Each picture has a sidecar <name>.json beside it naming its kind, label, credit, licence, licence URL, source and sha256. The Web Host serves them from gui/public/real.',
      folder: 'gui/public/real', sidecars: 'gui/public/real/<name>.json', writer: 'dev/refresh-real-news.cjs (agency photos and Commons graphics); dev/collect-pictures.cjs (stock photographs)',
      files: {stock_photographs: stock, other: realSeed.editions.filter(e => e.source.image).length - stock}, mime_types: ['image/jpeg', 'image/png', 'image/webp'],
      provenance: 'Agency photos are kept only when the agency\'s feed credits the agency (works of the U.S. government, public domain under 17 U.S.C. §105). Wikimedia Commons graphics are kept only when their licence is CC0, public domain, CC BY or CC BY-SA, their author is named, they carry no restriction and they are not photographs as far as the refresh can tell. Stock photographs come from dev/collect-pictures.cjs under the same licences, are labelled "Stock photo" with the author and licence under the picture, and are never presented as a picture of the reported event. Nothing is drawn. Files declined in review are listed in dev/real-news-sources.json (blocked_commons_files).',
      licence: 'Per picture, as its sidecar and credits.json state; the package\'s MIT licence does not cover them.',
      limits: {downloaded_pictures: 25, downloaded_bytes: 4194304, note: 'apply to what the refresh downloads; stock photographs are collected by dev/collect-pictures.cjs, are at most 400 KiB each, and are outside these limits'},
      review: 'A person reads every new picture\'s sidecar, and looks at the picture, before a refresh is committed.',
      why_not_assets: 'As for dayline.web_pictures: the pictures are page files served by the Web Host, not runtime catalog assets.'}}]};
fsx.writeFileSync(pathx.join(pkgDir, 'contribution/assets.catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
console.log('wrote the asset catalog:', evalSeed.editions.length, 'edition photographs,', stock, 'real-news stock photographs');
